import { apiRequest } from "./client.js";

function filterQuery(filters) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value != null && value !== "") query.set(key, String(value));
  }
  return query.toString() ? `?${query}` : "";
}

export function fetchAdminAnalyticsSummary(filters = {}) {
  return apiRequest(`/api/admin/analytics/summary${filterQuery(filters)}`);
}

export function fetchModerationOwners() {
  return apiRequest("/api/admin/moderation/owners");
}

export function updateModerationOwner(username, payload) {
  return apiRequest(`/api/admin/moderation/owners/${encodeURIComponent(username)}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function fetchAdminOpsHealth() {
  return apiRequest("/api/admin/ops/health");
}

export function fetchAdminBackup(filters = {}) {
  return apiRequest(`/api/admin/ops/backup${filterQuery(filters)}`);
}
