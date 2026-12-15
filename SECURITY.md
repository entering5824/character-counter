# Security

Do not include credentials, session tokens, private database dumps or account-specific overlay URLs in public issues, logs or screenshots.

For suspected vulnerabilities, use the repository's private vulnerability reporting feature if enabled. Otherwise contact the maintainer through a private channel; do not publish exploitable details in a public issue. Include reproduction steps, affected revision and impact, using redacted evidence.

Keep `.env` local, generate a unique random session secret, and keep MongoDB and Supabase server keys out of client-side `VITE_` variables. Use isolated test databases and rotate exposed credentials immediately. Removing a secret from Git history is not a substitute for rotation.

No response-time SLA or supported-version commitment is implied by this document.
