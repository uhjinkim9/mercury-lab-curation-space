import {
    Controller,
    ForbiddenException,
    Get,
    Header,
    Inject,
    Post,
    Query,
    Req,
    Res,
    UnauthorizedException,
} from "@nestjs/common";
import {InjectDataSource} from "@nestjs/typeorm";
import {
    createCipheriv,
    createDecipheriv,
    createHash,
    createHmac,
    randomBytes,
} from "node:crypto";
import type {Request, Response} from "express";
import {DataSource} from "typeorm";
import {AuthService} from "./auth/auth.service";

type Tokens = {access_token: string; refresh_token?: string; owner?: string; sub?: string; maskedEmail?: string};
const hash = (value: string) =>
    createHash("sha256").update(value).digest("base64url");
const back = "/admin";
type Failure =
    | "authorization_error"
    | "state_invalid"
    | "token_exchange_failed"
    | "token_store_failed"
    | "callback_session_missing"
    | "redirect_uri_mismatch"
    | "account_mismatch"
    | "email_unverified"
    | "userinfo_failed"
    | "userinfo_claims_missing";

class AccountVerificationError extends Error {
    constructor(readonly reason: "email_unverified" | "userinfo_failed" | "userinfo_claims_missing") {
        super(reason);
    }
}
const keycloakError = (value: unknown) =>
    [
        "access_denied",
        "invalid_request",
        "invalid_grant",
        "invalid_client",
        "unauthorized_client",
        "invalid_scope",
        "login_required",
        "interaction_required",
        "server_error",
        "temporarily_unavailable",
    ].find((code) => code === value);
class TokenExchangeError extends Error {
    constructor(
        readonly status: number,
        readonly code?: string,
    ) {
        super("OIDC exchange failed");
    }
}

@Controller("admin/presence")
export class PresenceController {
    constructor(
        @Inject(AuthService) private readonly auth: AuthService,
        @InjectDataSource() private readonly db: DataSource,
    ) {}

    private async session(request: Request) {
        const admin = await this.auth.getAdmin(request);
        if (!admin)
            throw new UnauthorizedException();
        return hash(JSON.stringify([admin.id, request.cookies.mercury_admin_session]));
    }

    private config() {
        const issuer = process.env.PRESENCE_OIDC_ISSUER?.replace(/\/$/, "");
        const origin = process.env.WEB_ORIGIN ?? "http://localhost:3000";
        return {
            issuer,
            redirect: new URL("/api/admin/presence/callback", origin).href,
        };
    }

    private owner(session: string, email: string) {
        return createHmac("sha256", this.key(session)).update(email.trim().toLowerCase()).digest("hex");
    }

    private async verifiedAccount(token: string) {
        const response = await fetch(this.config().issuer + "/protocol/openid-connect/userinfo", {
            headers: { Authorization: "Bearer " + token },
            redirect: "error", signal: AbortSignal.timeout(5000),
        });
        if (!response.ok) throw new AccountVerificationError("userinfo_failed");
        const data = await response.json() as { sub?: unknown; email?: unknown; email_verified?: unknown };
        if (typeof data?.sub !== "string" || !data.sub.trim() ||
            typeof data.email !== "string" || !/^[^\s@]+@[^\s@]+$/.test(data.email.trim()) ||
            typeof data.email_verified !== "boolean") throw new AccountVerificationError("userinfo_claims_missing");
        if (!data.email_verified) throw new AccountVerificationError("email_unverified");
        return { sub: data.sub, email: data.email.trim().toLowerCase() };
    }

    private verifyOrigin(request: Request) {
        if (request.get("origin") !== new URL(this.config().redirect).origin)
            throw new ForbiddenException();
    }

    private fail(
        response: Response,
        stage: string,
        code: Failure,
        details?: {
            httpStatus?: number;
            statePresent?: boolean;
            verifierPresent?: boolean;
            adminSessionPresent?: boolean;
            keycloakError?: string;
        },
    ) {
        if (process.env.PRESENCE_OIDC_DIAGNOSTICS === "true") {
            console.warn("Presence OIDC failure", {
                stage,
                code,
                httpStatus: 303,
                ...details,
            });
        }
        return response.redirect(303, back + "?presence=failed");
    }

    private key(session: string) {
        return createHmac("sha256", process.env.SESSION_SECRET!)
            .update("presence:" + session)
            .digest();
    }

    private seal(session: string, tokens: Tokens) {
        const iv = randomBytes(12);
        const cipher = createCipheriv("aes-256-gcm", this.key(session), iv);
        return Buffer.concat([
            iv,
            cipher.update(JSON.stringify(tokens)),
            cipher.final(),
            cipher.getAuthTag(),
        ]).toString("base64");
    }

    private open(session: string, value: string): Tokens {
        const bytes = Buffer.from(value, "base64");
        const decipher = createDecipheriv(
            "aes-256-gcm",
            this.key(session),
            bytes.subarray(0, 12),
        );
        decipher.setAuthTag(bytes.subarray(-16));
        return JSON.parse(
            Buffer.concat([
                decipher.update(bytes.subarray(12, -16)),
                decipher.final(),
            ]).toString(),
        );
    }

    private async exchange(
        parameters: Record<string, string>,
    ): Promise<Tokens> {
        const response = await fetch(
            this.config().issuer + "/protocol/openid-connect/token",
            {
                method: "POST",
                redirect: "error",
                signal: AbortSignal.timeout(5000),
                body: new URLSearchParams({
                    client_id: "curation-web",
                    ...parameters,
                }),
            },
        );
        const result = (await response.json().catch(() => null)) as
            | (Partial<Tokens> & {error?: unknown})
            | null;
        if (!response.ok || typeof result?.access_token !== "string")
            throw new TokenExchangeError(
                response.status,
                keycloakError(result?.error),
            );
        return {
            access_token: result.access_token,
            refresh_token:
                typeof result.refresh_token === "string"
                    ? result.refresh_token
                    : undefined,
        };
    }

    @Post("connect")
    @Header("Cache-Control", "no-store")
    async connect(@Req() request: Request, @Res() response: Response) {
        this.verifyOrigin(request);
        const session = await this.session(request);
        const admin = await this.auth.getAdmin(request);
        if (!admin) throw new UnauthorizedException();
        const {issuer, redirect} = this.config();
        if (!issuer)
            return this.fail(response, "connect", "authorization_error");
        const verifier = randomBytes(32).toString("base64url");
        const state = randomBytes(32).toString("base64url");
        try {
            await this.db.query(
                "DELETE FROM presence_authorizations WHERE expires_at <= now()",
            );
            await this.db.query(
                "DELETE FROM presence_connections WHERE expires_at <= now()",
            );
            await this.db.query(
                `INSERT INTO presence_authorizations (session_id, state, verifier, redirect_uri, owner, expires_at)
         VALUES ($1,$2,$3,$4,$5,now()+interval '10 minutes')
         ON CONFLICT (session_id) DO UPDATE SET state=$2, verifier=$3, redirect_uri=$4, owner=$5, expires_at=EXCLUDED.expires_at`,
                [session, hash(state), verifier, redirect, this.owner(session, admin.email)],
            );
            await this.db.query("DELETE FROM presence_connections WHERE session_id=$1", [session]);
        } catch {
            return this.fail(response, "connect", "token_store_failed");
        }
        const url = new URL(issuer + "/protocol/openid-connect/auth");
        response.cookie("mercury_presence_callback", session, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            path: "/api/admin/presence/callback",
            maxAge: 600_000,
        });
        url.search = new URLSearchParams({
            client_id: "curation-web",
            response_type: "code",
            scope: "openid",
            prompt: "login",
            login_hint: admin.email,
            redirect_uri: redirect,
            state,
            code_challenge: hash(verifier),
            code_challenge_method: "S256",
        }).toString();
        return response.redirect(303, url.href);
    }

    @Get("callback")
    @Header("Cache-Control", "no-store")
    async callback(
        @Req() request: Request,
        @Res() response: Response,
        @Query("state") state: unknown,
        @Query("code") code: unknown,
        @Query("error") error?: unknown,
    ) {
        const session = request.cookies?.mercury_presence_callback;
        const details = {
            statePresent: typeof state === "string" && state.length > 0,
            verifierPresent: false,
            adminSessionPresent: Boolean(
                request.cookies?.mercury_admin_session,
            ),
            httpStatus: 303,
            keycloakError: keycloakError(error),
        };
        let stage = "callback_session_lookup";
        const fail = (failure: Failure) =>
            this.fail(response, stage, failure, details);
        response.clearCookie("mercury_presence_callback", {
            path: "/api/admin/presence/callback",
        });
        if (
            typeof session !== "string" ||
        (details.adminSessionPresent &&
            await this.session(request).catch(() => null) !== session)
        )
            return fail("callback_session_missing");
        stage = "state_validation";
        if (error !== undefined || typeof code !== "string")
            return fail("authorization_error");
        if (typeof state !== "string" || !details.statePresent)
            return fail("state_invalid");
        try {
            const failure = await this.db.transaction(
                async (manager): Promise<Failure | undefined> => {
                    stage = "pkce_verifier_lookup";
                    const [pending] = await manager.query(
                        "SELECT verifier, redirect_uri, owner FROM presence_authorizations WHERE session_id=$1 AND expires_at>now() FOR UPDATE",
                        [session],
                    );
                    details.verifierPresent = Boolean(pending?.verifier);
                    if (!pending?.verifier) return "callback_session_missing";
                    stage = "state_validation";
                    const [matched] = await manager.query(
                        "DELETE FROM presence_authorizations WHERE session_id=$1 AND state=$2 RETURNING session_id",
                        [session, hash(state)],
                    );
                    if (!matched) return "state_invalid";
                    stage = "token_exchange";
                    if (pending.redirect_uri !== this.config().redirect)
                        return "redirect_uri_mismatch";
                    let tokens: Tokens;
                    try {
                        tokens = await this.exchange({
                            grant_type: "authorization_code",
                            code,
                            code_verifier: pending.verifier,
                            redirect_uri: pending.redirect_uri,
                        });
                    } catch (error) {
                        if (error instanceof TokenExchangeError) {
                            details.httpStatus = error.status;
                            details.keycloakError = error.code;
                        }
                        return "token_exchange_failed";
                    }
                    stage = "account_verification";
                    let account: Awaited<ReturnType<PresenceController["verifiedAccount"]>>;
                    try {
                        account = await this.verifiedAccount(tokens.access_token);
                    } catch (error) {
                        return error instanceof AccountVerificationError ? error.reason : "userinfo_failed";
                    }
                    if (pending.owner !== this.owner(session, account.email)) return "account_mismatch";
                    tokens = { ...tokens, owner: pending.owner, sub: account.sub, maskedEmail: account.email[0] + "***@***" };
                    stage = "encrypted_token_store";
                    await manager.query(
                        `INSERT INTO presence_connections (session_id,tokens,expires_at)
           VALUES ($1,$2,now()+interval '12 hours')
           ON CONFLICT (session_id) DO UPDATE SET tokens=$2,expires_at=EXCLUDED.expires_at`,
                        [session, this.seal(session, tokens)],
                    );
                },
            );
            if (failure === "account_mismatch" || failure === "email_unverified" ||
                failure === "userinfo_claims_missing" || failure === "userinfo_failed") {
                if (process.env.PRESENCE_OIDC_DIAGNOSTICS === "true") console.warn("Presence OIDC failure", { stage, code: failure });
                return response.redirect(303, back + "?presence=" + failure);
            }
            if (failure) return fail(failure);
            stage = "dashboard_redirect";
            return response.redirect(303, back);
        } catch {
            return fail("token_store_failed");
        }
    }

    @Post("disconnect")
    @Header("Cache-Control", "no-store")
    async disconnect(@Req() request: Request) {
        this.verifyOrigin(request);
        const session = await this.session(request);
        await this.db.transaction(async (manager) => {
            await manager.query(
                "DELETE FROM presence_authorizations WHERE session_id=$1",
                [session],
            );
            await manager.query(
                "DELETE FROM presence_connections WHERE session_id=$1",
                [session],
            );
        });
        return {status: "disconnected"};
    }

    @Get("summary")
    @Header("Cache-Control", "no-store")
    async summary(@Req() request: Request) {
        const session = await this.session(request);
        const origin = process.env.MERCURY_IDENTITY_API_URL;
        if (!origin) return {status: "unavailable"};
        return this.db.transaction(async (manager) => {
            const [row] = await manager.query(
                "SELECT tokens FROM presence_connections WHERE session_id=$1 AND expires_at>now() FOR UPDATE",
                [session],
            );
            if (!row?.tokens) return {status: "disconnected"};
            let tokens: Tokens;
            const get = (token: string) =>
                fetch(
                    new URL(
                        "/v1/admin/presence/summary?activeWithinMinutes=5",
                        origin,
                    ),
                    {
                        headers: {Authorization: "Bearer " + token},
                        redirect: "error",
                        signal: AbortSignal.timeout(5000),
                    },
                );
            const reset = async () => {
                await manager.query(
                    "DELETE FROM presence_connections WHERE session_id=$1",
                    [session],
                );
                return {status: "disconnected"};
            };
            try {
                tokens = this.open(session, row.tokens);
                const admin = await this.auth.getAdmin(request);
                if (!admin || !tokens.sub || tokens.owner !== this.owner(session, admin.email)) return reset();
            } catch {
                return reset();
            }
            try {
                let response = await get(tokens.access_token);
                if (response.status === 401) {
                    if (!tokens.refresh_token) return reset();
                    try {
                        const renewed = await this.exchange({
                            grant_type: "refresh_token",
                            refresh_token: tokens.refresh_token,
                        });
                        const account = await this.verifiedAccount(renewed.access_token);
                        if (!account || account.sub !== tokens.sub || this.owner(session, account.email) !== tokens.owner) return reset();
                        tokens = {
                            ...tokens,
                            ...renewed,
                            refresh_token:
                                renewed.refresh_token ?? tokens.refresh_token,
                        };
                        await manager.query(
                            "UPDATE presence_connections SET tokens=$2 WHERE session_id=$1",
                            [session, this.seal(session, tokens)],
                        );
                    } catch {
                        return reset();
                    }
                    response = await get(tokens.access_token);
                    if (response.status === 401) return reset();
                }
                if (response.status === 403) {
                    if (process.env.PRESENCE_ROLE_DIAGNOSTICS === "true") {
                        try {
                            const claims = JSON.parse(
                                Buffer.from(
                                    tokens.access_token.split(".")[1],
                                    "base64url",
                                ).toString(),
                            );
                            console.warn(
                                "Presence Identity 403",
                                JSON.stringify({
                                    subHash:
                                        typeof claims.sub === "string"
                                            ? hash(claims.sub)
                                            : undefined,
                                    azp: claims.azp,
                                    aud: claims.aud,
                                    realm_access: {
                                        roles: claims.realm_access?.roles ?? [],
                                    },
                                    exp: claims.exp,
                                }),
                            );
                        } catch {
                            console.warn(
                                "Presence Identity 403: claims unavailable",
                            );
                        }
                    }
                    return {status: "forbidden", maskedEmail: tokens.maskedEmail};
                }
                if (!response.ok) return {status: "unavailable"};
                const data = (await response.json()) as {
                    activeUsers: number;
                    byService: {
                        serviceCode: string;
                        activeUsers: number;
                        timeZones: Record<string, number>;
                    }[];
                };
                return {
                    status: "ready",
                    maskedEmail: tokens.maskedEmail,
                    refreshedAt: new Date().toISOString(),
                    activeUsers: data.activeUsers,
                    byService: data.byService.map(
                        ({serviceCode, activeUsers, timeZones}) => ({
                            serviceCode,
                            activeUsers,
                            timeZones,
                        }),
                    ),
                };
            } catch {
                return {status: "unavailable"};
            }
        });
    }
}
