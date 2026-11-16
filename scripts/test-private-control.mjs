import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  getPrivateCapabilities,
  hasPrivateCapability as hasServerPrivateCapability,
  hasPrivateControlAccess as hasServerPrivateAccess,
  PRIVATE_CAPABILITIES as SERVER_CAPABILITIES,
  PRIVATE_CONTROL_USERNAME as SERVER_OWNER,
} from "../server/private-access.mjs";
import {
  hasPrivateCapability as hasClientPrivateCapability,
  hasPrivateControlAccess as hasClientPrivateAccess,
  PRIVATE_CAPABILITIES as CLIENT_CAPABILITIES,
  PRIVATE_CONTROL_USERNAME as CLIENT_OWNER,
} from "../src/shared/lib/privateAccess.js";

const ownerSerialized = {
  username: SERVER_OWNER,
  privateCapabilities: getPrivateCapabilities({ username: SERVER_OWNER }),
};
const otherSerialized = {
  username: "other-user",
  privateCapabilities: getPrivateCapabilities({ username: "other-user" }),
};

test("private capabilities are exact, owner-only and consistent across client/server", () => {
  assert.equal(SERVER_OWNER, "hxrmtgenter");
  assert.equal(CLIENT_OWNER, SERVER_OWNER);
  assert.deepEqual(CLIENT_CAPABILITIES, SERVER_CAPABILITIES);

  for (const capability of Object.values(SERVER_CAPABILITIES)) {
    assert.equal(hasServerPrivateCapability({ username: SERVER_OWNER }, capability), true, `${capability} should belong to owner`);
    assert.equal(hasServerPrivateCapability({ username: "other-user" }, capability), false, `${capability} should reject other user`);
    assert.equal(hasClientPrivateCapability(ownerSerialized, capability), true, `${capability} should be exposed by verified owner payload`);
    assert.equal(hasClientPrivateCapability(otherSerialized, capability), false, `${capability} should be absent from normal payload`);
  }

  assert.equal(hasServerPrivateAccess({ username: SERVER_OWNER }), true);
  assert.equal(hasServerPrivateAccess({ username: "HXRMTGENTER" }), false);
  assert.equal(hasClientPrivateAccess(ownerSerialized), true);
  assert.equal(hasClientPrivateAccess({ username: SERVER_OWNER }), false, "client must not trust username without server capabilities");
});

test("every admin/settings API route uses an explicit private capability guard", () => {
  const routeFiles = fs.readdirSync(new URL("../server/routes", import.meta.url))
    .filter((name) => name.endsWith(".routes.mjs"));

  for (const name of routeFiles) {
    const source = fs.readFileSync(new URL(`../server/routes/${name}`, import.meta.url), "utf8");
    const privateRouteStarts = [...source.matchAll(/app\.(?:get|post|patch|put|delete)\("(\/api\/(?:admin|settings)[^"]*)"([^\n]*)/g)];
    for (const match of privateRouteStarts) {
      assert.match(match[2], /require(?:Control|Settings|Analytics|Catalog|Operations)/, `${name}: ${match[1]} must require an explicit private capability`);
    }
  }
});

test("shared pool selection and private UI depend on server-verified capabilities", () => {
  const stateSource = fs.readFileSync(new URL("../server/routes/state.routes.mjs", import.meta.url), "utf8");
  const routesSource = fs.readFileSync(new URL("../src/app/AppRoutes.jsx", import.meta.url), "utf8");
  const authProviderSource = fs.readFileSync(new URL("../src/features/auth/AuthProvider.jsx", import.meta.url), "utf8");
  const authRoutesSource = fs.readFileSync(new URL("../server/routes/auth.routes.mjs", import.meta.url), "utf8");
  const authSource = fs.readFileSync(new URL("../server/auth.mjs", import.meta.url), "utf8");

  assert.match(stateSource, /hasPrivateCapability\(req\.user, PRIVATE_CAPABILITIES\.SETTINGS\)/);
  assert.match(routesSource, /function RequirePrivateCapability\(/);
  assert.match(routesSource, /PRIVATE_CAPABILITIES\.SETTINGS/);
  assert.match(routesSource, /PRIVATE_CAPABILITIES\.ANALYTICS/);
  assert.match(routesSource, /PRIVATE_CAPABILITIES\.CATALOG/);
  assert.match(authProviderSource, /sessionApi\(stored\.token\)/);
  assert.match(authProviderSource, /userHasPrivateCapability\(user, capability\)/);
  assert.match(authRoutesSource, /app\.get\("\/api\/auth\/session", requireUser/);
  assert.match(authSource, /privateCapabilities: getPrivateCapabilities\(user\)/);
});
