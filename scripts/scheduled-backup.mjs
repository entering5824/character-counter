#!/usr/bin/env node
import fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";

function readOption(name, fallback = "") {
  const prefix = `--${name}=`;
  const inline = process.argv.find((arg) => arg.startsWith(prefix));
  if (inline) return inline.slice(prefix.length);
  const index = process.argv.indexOf(`--${name}`);
  if (index >= 0) return process.argv[index + 1] || fallback;
  return fallback;
}

function requireOption(name, value) {
  if (!value) throw new Error(`--${name} is required`);
}

function buildQuery(params) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) query.set(key, value);
  }
  const text = query.toString();
  return text ? `?${text}` : "";
}

async function api(pathname, options = {}) {
  const { apiBase, ...requestOptions } = options;
  const response = await fetch(`${apiBase}${pathname}`, requestOptions);
  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`HTTP ${response.status} ${pathname}: ${body.slice(0, 500)}`);
  }
  return response.json();
}

async function main() {
  const apiBase = String(readOption("base-url")).replace(/\/$/, "");
  const username = readOption("username");
  const password = readOption("password");
  const outputDir = readOption("out-dir", "backups");
  const uploadUrl = readOption("upload-url");
  const uploadMethod = readOption("upload-method", "PUT");
  const uploadToken = readOption("upload-token");
  const game = readOption("game");
  const owner = readOption("owner");

  requireOption("base-url", apiBase);
  requireOption("username", username);
  requireOption("password", password);

  const login = await api("/api/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username, password }),
    apiBase,
  });
  if (!login?.token) throw new Error("Login succeeded without a token");

  const backup = await api(`/api/admin/ops/backup${buildQuery({ game, owner })}`, {
    headers: { authorization: `Bearer ${login.token}` },
    apiBase,
  });

  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const scopeSuffix = [backup.scope?.owner, backup.scope?.game].filter(Boolean).join("-") || "all";
  const filename = `character-counter-backup-${scopeSuffix}-${stamp}.json`;
  await fs.mkdir(outputDir, { recursive: true });
  const filePath = path.join(outputDir, filename);
  const body = `${JSON.stringify(backup, null, 2)}\n`;
  await fs.writeFile(filePath, body, "utf8");

  if (uploadUrl) {
    const uploadResponse = await fetch(uploadUrl, {
      method: uploadMethod,
      headers: {
        "content-type": "application/json",
        ...(uploadToken ? { authorization: `Bearer ${uploadToken}` } : {}),
      },
      body,
    });
    if (!uploadResponse.ok) throw new Error(`Backup upload failed: HTTP ${uploadResponse.status}`);
  }

  console.log(JSON.stringify({ ok: true, filePath, checksum: backup.checksum, counts: backup.counts }, null, 2));
}

main().catch((error) => {
  console.error(`[scheduled-backup] ${error.stack || error.message}`);
  process.exit(1);
});
