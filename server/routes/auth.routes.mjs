export function registerAuthRoutes({ app, runtime, asyncRoute, requireUser, authRateLimit, registerRateLimit }) {
  app.post("/api/auth/login", authRateLimit, asyncRoute(async (req, res) => res.json(await runtime.authService.login(req.body || {}))));
  app.post("/api/auth/register", registerRateLimit, (_req, res) => res.status(403).json({ error: "Public registration is disabled. Contact an administrator." }));
  app.get("/api/auth/session", requireUser, asyncRoute(async (req, res) => res.json({ user: req.user })));
  app.post("/api/auth/password", requireUser, asyncRoute(async (req, res) => res.json(await runtime.authService.changePassword(req.user.username, req.body || {}))));
  app.post("/api/auth/logout", requireUser, asyncRoute(async (req, res) => { await runtime.authService.logout(req.user.username); res.status(204).end(); }));
}
