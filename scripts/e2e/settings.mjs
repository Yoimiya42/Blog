/** Shared by the smoke-test server, its configuration, and the tests. */
export const PORT = 8790;
export const CONFIG = "dist/server/wrangler.json";
/** Wiped at every start. */
export const STATE = ".wrangler/e2e";
export const OWNER_EMAIL = "owner@example.test";
export const OWNER_SESSION = `${STATE}/owner-session.json`;
