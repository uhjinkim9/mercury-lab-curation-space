import { Controller, ForbiddenException, Get, Header, Inject, Post, Query, Req, Res, UnauthorizedException } from "@nestjs/common";
import { InjectDataSource } from "@nestjs/typeorm";
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from "node:crypto";
import type { Request, Response } from "express";
import { DataSource } from "typeorm";
import { AuthService } from "./auth/auth.service";

type Tokens = { access_token: string; refresh_token?: string };
const hash = (value: string) => createHash("sha256").update(value).digest("base64url");
const back = "/admin";

@Controller("admin/presence")
export class PresenceController {
  constructor(@Inject(AuthService) private readonly auth: AuthService, @InjectDataSource() private readonly db: DataSource) {}

  private async session(request: Request) {
    if (!(await this.auth.getAdmin(request))) throw new UnauthorizedException();
    return hash(request.cookies.mercury_admin_session);
  }

  private config() {
    const issuer = process.env.PRESENCE_OIDC_ISSUER?.replace(/\/$/, "");
    const origin = process.env.WEB_ORIGIN ?? "http://localhost:3000";
    return { issuer, redirect: new URL("/api/admin/presence/callback", origin).href };
  }

  private verifyOrigin(request: Request) {
    if (request.get("origin") !== new URL(this.config().redirect).origin) throw new ForbiddenException();
  }

  private key(session: string) {
    return createHmac("sha256", process.env.SESSION_SECRET!).update("presence:" + session).digest();
  }

  private seal(session: string, tokens: Tokens) {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", this.key(session), iv);
    return Buffer.concat([iv, cipher.update(JSON.stringify(tokens)), cipher.final(), cipher.getAuthTag()]).toString("base64");
  }

  private open(session: string, value: string): Tokens {
    const bytes = Buffer.from(value, "base64");
    const decipher = createDecipheriv("aes-256-gcm", this.key(session), bytes.subarray(0, 12));
    decipher.setAuthTag(bytes.subarray(-16));
    return JSON.parse(Buffer.concat([decipher.update(bytes.subarray(12, -16)), decipher.final()]).toString());
  }

  private async exchange(parameters: Record<string, string>): Promise<Tokens> {
    const response = await fetch(this.config().issuer + "/protocol/openid-connect/token", {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(5000),
      body: new URLSearchParams({ client_id: "curation-web", ...parameters }),
    });
    const result = await response.json() as Partial<Tokens>;
    if (!response.ok || typeof result?.access_token !== "string") throw new Error("OIDC exchange failed");
    return { access_token: result.access_token, refresh_token: typeof result.refresh_token === "string" ? result.refresh_token : undefined };
  }

  @Post("connect")
  @Header("Cache-Control", "no-store")
  async connect(@Req() request: Request, @Res() response: Response) {
    this.verifyOrigin(request);
    const session = await this.session(request);
    const { issuer, redirect } = this.config();
    if (!issuer) return response.redirect(303, back + "?presence=unavailable");
    const verifier = randomBytes(32).toString("base64url");
    const state = randomBytes(32).toString("base64url");
    await this.db.query("DELETE FROM presence_connections WHERE expires_at <= now()");
    await this.db.query(
      `INSERT INTO presence_connections (session_id, state, verifier, expires_at)
       VALUES ($1,$2,$3,now()+interval '10 minutes')
       ON CONFLICT (session_id) DO UPDATE SET state=$2, verifier=$3, expires_at=EXCLUDED.expires_at, tokens=NULL`,
      [session, hash(state), verifier],
    );
    const url = new URL(issuer + "/protocol/openid-connect/auth");
    response.cookie("mercury_presence_callback", session, {
      httpOnly: true, secure: process.env.NODE_ENV === "production",
      sameSite: "lax", path: "/api/admin/presence/callback", maxAge: 600_000,
    });
    url.search = new URLSearchParams({ client_id: "curation-web", response_type: "code", scope: "openid profile email roles",
      redirect_uri: redirect, state, code_challenge: hash(verifier), code_challenge_method: "S256" }).toString();
    return response.redirect(303, url.href);
  }

  @Get("callback")
  @Header("Cache-Control", "no-store")
  async callback(@Req() request: Request, @Res() response: Response, @Query("state") state: unknown, @Query("code") code: unknown) {
    const session = request.cookies?.mercury_presence_callback;
    response.clearCookie("mercury_presence_callback", { path: "/api/admin/presence/callback" });
    if (typeof session !== "string" || typeof state !== "string" || typeof code !== "string") return response.redirect(303, back + "?presence=failed");
    const [pending] = await this.db.query(
      `WITH pending AS (
         SELECT verifier FROM presence_connections WHERE session_id=$1 AND state=$2 AND expires_at>now() FOR UPDATE
       ), consumed AS (
         UPDATE presence_connections SET verifier=NULL WHERE session_id=$1 AND EXISTS (SELECT 1 FROM pending)
         RETURNING session_id
       ) SELECT verifier FROM pending, consumed`, [session, hash(state)],
    );
    if (!pending?.verifier) return response.redirect(303, back + "?presence=failed");
    try {
      const tokens = await this.exchange({ grant_type: "authorization_code", code,
        code_verifier: pending.verifier, redirect_uri: this.config().redirect });
      await this.db.query("UPDATE presence_connections SET tokens=$3,state=NULL,expires_at=now()+interval '12 hours' WHERE session_id=$1 AND state=$2",
        [session, hash(state), this.seal(session, tokens)]);
      return response.redirect(303, back);
    } catch {
      return response.redirect(303, back + "?presence=failed");
    }
  }

  @Post("disconnect")
  @Header("Cache-Control", "no-store")
  async disconnect(@Req() request: Request) {
    this.verifyOrigin(request);
    await this.db.query("DELETE FROM presence_connections WHERE session_id=$1", [await this.session(request)]);
    return { status: "disconnected" };
  }

  @Get("summary")
  @Header("Cache-Control", "no-store")
  async summary(@Req() request: Request) {
    const session = await this.session(request);
    const origin = process.env.MERCURY_IDENTITY_API_URL;
    if (!origin) return { status: "unavailable" };
    return this.db.transaction(async (manager) => {
      const [row] = await manager.query("SELECT tokens FROM presence_connections WHERE session_id=$1 AND expires_at>now() FOR UPDATE", [session]);
      if (!row?.tokens) return { status: "disconnected" };
      let tokens: Tokens;
      const get = (token: string) => fetch(new URL("/v1/admin/presence/summary?activeWithinMinutes=5", origin), {
        headers: { Authorization: "Bearer " + token }, redirect: "error", signal: AbortSignal.timeout(5000),
      });
      const reset = async () => {
        await manager.query("DELETE FROM presence_connections WHERE session_id=$1", [session]);
        return { status: "disconnected" };
      };
      try { tokens = this.open(session, row.tokens); } catch { return reset(); }
      try {
        let response = await get(tokens.access_token);
        if (response.status === 401) {
          if (!tokens.refresh_token) return reset();
          try {
            const renewed = await this.exchange({ grant_type: "refresh_token", refresh_token: tokens.refresh_token });
            tokens = { ...renewed, refresh_token: renewed.refresh_token ?? tokens.refresh_token };
            await manager.query("UPDATE presence_connections SET tokens=$2 WHERE session_id=$1", [session, this.seal(session, tokens)]);
          } catch { return reset(); }
          response = await get(tokens.access_token);
          if (response.status === 401) return reset();
        }
        if (response.status === 403) {
          if (process.env.PRESENCE_ROLE_DIAGNOSTICS === "true") {
            try {
              const claims = JSON.parse(Buffer.from(tokens.access_token.split(".")[1], "base64url").toString());
              console.warn("Presence Identity 403", JSON.stringify({
                subHash: typeof claims.sub === "string" ? hash(claims.sub) : undefined,
                azp: claims.azp, aud: claims.aud,
                realm_access: { roles: claims.realm_access?.roles ?? [] },
                exp: claims.exp,
              }));
            } catch { console.warn("Presence Identity 403: claims unavailable"); }
          }
          return { status: "forbidden" };
        }
        if (!response.ok) return { status: "unavailable" };
        const data = await response.json() as { activeUsers: number; byService: { serviceCode: string; activeUsers: number; timeZones: Record<string, number> }[] };
        return { status: "ready", refreshedAt: new Date().toISOString(), activeUsers: data.activeUsers, byService: data.byService.map(({serviceCode, activeUsers, timeZones}) => ({serviceCode, activeUsers, timeZones})) };
      } catch { return { status: "unavailable" }; }
    });
  }
}
