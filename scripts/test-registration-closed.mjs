import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { registerAuthRoutes } from "../server/routes/auth.routes.mjs";

test("public registration cannot create a user", async () => {
  const app = express();
  let registered = false;
  const pass = (_req, _res, next) => next();
  registerAuthRoutes({ app, runtime: { authService: { register() { registered = true; } } }, asyncRoute: (fn) => fn, requireUser: pass, authRateLimit: pass, registerRateLimit: pass });
  const server = await new Promise((resolve) => { const listener = app.listen(0, "127.0.0.1", () => resolve(listener)); });
  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/auth/register`, { method: "POST" });
    assert.equal(response.status, 403);
    assert.equal(registered, false);
  } finally { await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())); }
});
