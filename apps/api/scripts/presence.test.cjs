require("reflect-metadata");
const {test} = require("node:test");
const assert = require("node:assert/strict");
const {PresenceController} = require("../dist/presence.controller");

test("presence connects with PKCE, denies missing role, refreshes, and disconnects", async (t) => {
    Object.assign(process.env, {
        WEB_ORIGIN: "http://localhost:3000",
        SESSION_SECRET: "test".repeat(16),
        PRESENCE_OIDC_ISSUER: "https://oidc.example",
        MERCURY_IDENTITY_API_URL: "https://identity.example",
    });
    let row;
    let pending;
    const db = {
        async query(sql, args) {
            if (sql.startsWith("INSERT INTO presence_authorizations"))
                pending = {
                    state: args[1],
                    verifier: args[2],
                    redirect_uri: args[3],
                    owner: args[4],
                };
            if (sql.startsWith("SELECT verifier"))
                return pending ? [pending] : [];
            if (
                sql.startsWith(
                    "DELETE FROM presence_authorizations WHERE session_id",
                )
            ) {
                if (args.length > 1 && pending?.state !== args[1]) return [];
                pending = undefined;
                return [{}];
            }
            if (sql.startsWith("INSERT INTO presence_connections"))
                row = {session: args[0], tokens: args[1]};
            if (sql.startsWith("UPDATE")) row.tokens = args.at(-1);
            if (sql.startsWith("SELECT")) return row?.session === args[0] ? [row] : [];
            if (
                sql.startsWith(
                    "DELETE FROM presence_connections WHERE session_id",
                )
            )
                row = undefined;
        },
        transaction(run) {
            return run(this);
        },
    };
    let admin = {id: "test", email: "admin@example.test"};
    const controller = new PresenceController(
        {getAdmin: async () => admin},
        db,
    );
    const request = {
        cookies: {mercury_admin_session: "session"},
        get: () => process.env.WEB_ORIGIN,
    };
    const response = {
        cookie(name, value) {
            request.cookies[name] = value;
        },
        clearCookie() {},
        redirect(_, url) {
            return url;
        },
    };
    const location = new URL(await controller.connect(request, response));
    assert.equal(location.searchParams.get("code_challenge_method"), "S256");
    assert.equal(location.searchParams.get("scope"), "openid");
    assert.equal(location.searchParams.get("prompt"), "login");
    assert.equal(location.searchParams.get("login_hint"), "admin@example.test");
    let status = 403;
    let exchanges = 0;
    let exchangeFails = false;
    let account = { sub: "test-sub", email: " ADMIN@example.test ", email_verified: true };
    t.mock.method(globalThis, "fetch", async (url) => {
        if (String(url).endsWith("/userinfo")) return Response.json(account);
        if (String(url).endsWith("/token")) {
            if (exchangeFails) return Response.json({}, {status: 400});
            exchanges++;
            if (exchanges === 2) status = 200;
            return Response.json({
                access_token: "test-token",
                refresh_token: "test-refresh",
            });
        }
        return status === 200
            ? Response.json({activeUsers: 2, byService: []})
            : new Response(null, {status});
    });
    await controller.callback(
        request,
        response,
        location.searchParams.get("state"),
        "code",
    );
    assert.ok(!row.tokens.includes("test-token"));
    admin = {id: "other", email: "other@example.test"};
    assert.deepEqual(await controller.summary(request), {status: "disconnected"});
    admin = {id: "test", email: "admin@example.test"};
    assert.deepEqual(await controller.summary(request), {status: "forbidden", maskedEmail: "a***@***"});
    status = 401;
    assert.equal((await controller.summary(request)).activeUsers, 2);
    assert.equal(exchanges, 2);
    await controller.disconnect(request);
    assert.deepEqual(await controller.summary(request), {
        status: "disconnected",
    });
    const retry = async () =>
        new URL(await controller.connect(request, response)).searchParams.get(
            "state",
        );
    const callback = (state) =>
        controller.callback(request, response, state, "code");
    account = { ...account, email: "other@example.test" };
    assert.equal(await callback(await retry()), "/admin?presence=account_mismatch");
    assert.equal(row, undefined);
    account = { ...account, email: "admin@example.test", email_verified: false };
    assert.equal(await callback(await retry()), "/admin?presence=email_unverified");
    assert.equal(row, undefined);
    account = { sub: "test-sub" };
    assert.equal(await callback(await retry()), "/admin?presence=userinfo_claims_missing");
    assert.equal(row, undefined);
    account = { ...account, email: "admin@example.test", email_verified: true };
    const logs = t.mock.method(console, "warn", () => {});
    process.env.PRESENCE_OIDC_DIAGNOSTICS = "false";
    await retry();
    assert.equal(await callback("wrong"), "/admin?presence=failed");
    assert.equal(logs.mock.callCount(), 0);
    process.env.PRESENCE_OIDC_DIAGNOSTICS = "true";
    const expectFailure = async (state, reason) => {
        assert.equal(await callback(state), "/admin?presence=failed");
        assert.equal(logs.mock.calls.at(-1).arguments[1].code, reason);
        assert.equal(row, undefined);
    };
    await retry();
    await expectFailure("wrong", "state_invalid");
    let state = await retry();
    pending.redirect_uri = "https://wrong.example/callback";
    await expectFailure(state, "redirect_uri_mismatch");
    state = await retry();
    exchangeFails = true;
    await expectFailure(state, "token_exchange_failed");
    state = await retry();
    pending = undefined;
    await expectFailure(state, "callback_session_missing");
    exchangeFails = false;
    assert.equal(await callback(await retry()), "/admin");
    assert.equal((await controller.summary(request)).status, "ready");
});
