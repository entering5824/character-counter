import test from "node:test";
import assert from "node:assert/strict";
import { subscribeObsChanges } from "./obsStream.js";

test("OBS uses a scoped stream, falls back after missed heartbeats, reconnects and closes", () => {
  /** @type {{url: string, closed: boolean, ready(): void, heartbeat(): void, changed(): void, onerror(): void}} */
  let stream;
  const timers = new Map();
  const events = [];
  const runtime = {
    EventSource: class {
      constructor(url) {
        this.url = url;
        this.closed = false;
        this.ready = this.changed = this.heartbeat = this.onerror = () => {};
        stream = this;
      }
      addEventListener(type, fn) { this[type] = fn; }
      close() { this.closed = true; }
    },
    setTimeout(fn, ms) { timers.set(ms, fn); return ms; },
    clearTimeout(ms) { timers.delete(ms); },
  };
  const stop = subscribeObsChanges("gi", "a&b", () => events.push("sync"), () => events.push("poll"), /** @type {typeof window} */ (/** @type {unknown} */ (runtime)));
  assert.equal(stream.url, "/api/obs/events?game=gi&owner=a%26b");
  stream.ready();
  stream.heartbeat();
  stream.changed();
  const first = stream;
  timers.get(40000)();
  assert.equal(first.closed, true);
  timers.get(30000)();
  first.changed();
  stream.ready();
  stream.onerror();
  stop();
  assert.deepEqual(events, ["sync", "sync", "poll", "sync", "poll"]);
  assert.equal(timers.size, 0);
});
