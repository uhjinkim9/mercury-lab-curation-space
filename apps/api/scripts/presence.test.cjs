require("reflect-metadata");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { PresenceController } = require("../dist/presence.controller");

test("presence connects with PKCE, denies missing role, refreshes, and disconnects", async (t) => {
  Object.assign(process.env, {
    WEB_ORIGIN: "http://localhost:3000", SESSION_SECRET: "test".repeat(16),
    PRESENCE_OIDC_ISSUER: "https://oidc.example", MERCURY_IDENTITY_API_URL: "https://identity.example",
  });
  let row;
  const db = { async query(sql, args) {
    if (sql.startsWith("INSERT")) row = { verifier: args[2] };
    if (sql.startsWith("WITH")) { const verifier = row.verifier; row.verifier = null; return [{ verifier }]; }
    if (sql.startsWith("UPDATE")) row.tokens = args.at(-1);
    if (sql.startsWith("SELECT")) return row ? [row] : [];
    if (sql.includes("WHERE session_id") && sql.startsWith("DELETE")) row = undefined;
  }, transaction(run) { return run(this); } };
  const controller = new PresenceController({ getAdmin: async () => ({ id: "test" }) }, db);
  const request = { cookies: { mercury_admin_session: "session" }, get: () => process.env.WEB_ORIGIN };
  const response = { cookie(name, value) { request.cookies[name] = value; }, clearCookie() {}, redirect(_, url) { return url; } };
  const location = new URL(await controller.connect(request, response));
  assert.equal(location.searchParams.get("code_challenge_method"), "S256");
  let status = 403;
  let exchanges = 0;
  t.mock.method(globalThis, "fetch", async (url) => {
    if (String(url).endsWith("/token")) {
      exchanges++;
      if (exchanges === 2) status = 200;
      return Response.json({ access_token: "test-token", refresh_token: "test-refresh" });
    }
    return status === 200 ? Response.json({ activeUsers: 2, byService: [] }) : new Response(null, { status });
  });
  await controller.callback(request, response, location.searchParams.get("state"), "code");
  assert.ok(!row.tokens.includes("test-token"));
  assert.deepEqual(await controller.summary(request), { status: "forbidden" });
  status = 401;
  assert.equal((await controller.summary(request)).activeUsers, 2);
  assert.equal(exchanges, 2);
  await controller.disconnect(request);
  assert.deepEqual(await controller.summary(request), { status: "disconnected" });
});
