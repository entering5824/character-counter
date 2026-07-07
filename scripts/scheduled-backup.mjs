#!/usr/bin/env node
import fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";

const API_BASE = String(process.env.BACKUP_API_BASE || process.env.VITE_API_BASE || "").replace(/\/$/, "");
const USERNAME = process.env.BACKUP_ADMIN_USERNAME || process.env.ADMIN_USERNAME;
const PASSWORD = process.env.BACKUP_ADMIN_PASSWORD || process.env.ADMIN_PASSWORD;
const OUTPUT_DIR = process.env.BACKUP_OUTPUT_DIR || "backups";
const UPLOAD_URL = process.env.BACKUP_UPLOAD_URL || "";
const GAME = process.env.BACKUP_GAME || "";
const OWNER = process.env.BACKUP_OWNER || "";

function requireEnv(name, value) {
  if (!value) throw new Error(`${name} is required`);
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
  const response = await fetch(`${API_BASE}${pathname}`, options);
  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`HTTP ${response.status} ${pathname}: ${body.slice(0, 500)}`);
  }
  return response.json();
}

async function main() {
  requireEnv("BACKUP_API_BASE", API_BASE);
  requireEnv("BACKUP_ADMIN_USERNAME", USERNAME);
  requireEnv("BACKUP_ADMIN_PASSWORD", PASSWORD);

  const login = await api("/api/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: USERNAME, password: PASSWORD }),
  });
  if (!login?.token) throw new Error("Login succeeded without a token");

  const backup = await api(`/api/admin/ops/backup${buildQuery({ game: GAME, owner: OWNER })}`, {
    headers: { authorization: `Bearer ${login.token}` },
  });

  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const scopeSuffix = [backup.scope?.owner, backup.scope?.game].filter(Boolean).join("-") || "all";
  const filename = `character-counter-backup-${scopeSuffix}-${stamp}.json`;
  await fs.mkdir(OUTPUT_DIR, { recursive: true });
  const filePath = path.join(OUTPUT_DIR, filename);
  const body = `${JSON.stringify(backup, null, 2)}\n`;
  await fs.writeFile(filePath, body, "utf8");

  if (UPLOAD_URL) {
    const uploadResponse = await fetch(UPLOAD_URL, {
      method: process.env.BACKUP_UPLOAD_METHOD || "PUT",
      headers: {
        "content-type": "application/json",
        ...(process.env.BACKUP_UPLOAD_TOKEN ? { authorization: `Bearer ${process.env.BACKUP_UPLOAD_TOKEN}` } : {}),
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
