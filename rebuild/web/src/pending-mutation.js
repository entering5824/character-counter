import { ApiError } from "./api.js";

const keyFor = (owner, game) => `rebuild:mutation:${encodeURIComponent(owner.toLowerCase())}:${game}`;

export function readPending(storage, owner, game) {
  const raw = storage.getItem(keyFor(owner, game));
  if (!raw) return null;
  const item = JSON.parse(raw);
  const isReset = item?.kind === "reset" && ["summary", "all"].includes(item.scope) && Number.isInteger(item.expectedRevision) && item.expectedRevision >= 0;
  const isMutation = (item?.kind === undefined || item?.kind === "mutation") && typeof item?.key === "string" && Number.isInteger(item.delta) && item.delta !== 0;
  if (!item || typeof item.clientMutationId !== "string" || (!isReset && !isMutation) || item.owner !== owner) throw new Error("Không thể đọc thay đổi đang chờ. Dữ liệu chưa được gửi lại.");
  return item;
}

// Persist before sending so an uncertain network response can be retried with
// the same id; never create a second operation while one is unresolved.
export async function sendMutation({ storage, owner, game, item, send }) {
  const storageKey = keyFor(owner, game);
  const pending = readPending(storage, owner, game);
  if (pending && pending.clientMutationId !== item.clientMutationId) throw new Error("Hãy xử lý thay đổi đang chờ trước.");
  storage.setItem(storageKey, JSON.stringify(item));
  try {
    const response = await send(item);
    storage.removeItem(storageKey);
    return response;
  } catch (error) {
    // Keep authentication, rate-limit, network and 5xx failures for retry: an
    // earlier attempt may already have committed before its response was lost.
    if (error instanceof ApiError && [400, 404, 409, 422].includes(error.status)) storage.removeItem(storageKey);
    throw error;
  }
}
