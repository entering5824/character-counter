import test from "node:test";
import assert from "node:assert/strict";
import { createPublicService } from "./public.mjs";

test("public stats share pending reads, expire after 30 seconds and retry failures", async () => {
  let time = 0;
  let calls = 0;
  const repository = {
    async publicStats() {
      calls++;
      if (calls === 2) throw new Error("unavailable");
      return { users: { total: calls } };
    },
  };
  const service = createPublicService({ repository, now: () => new Date(time) });
  await Promise.all([service.stats(), service.stats()]);
  time = 29999;
  assert.equal((await service.stats()).totalUniqueStreamers, 1);
  assert.equal(calls, 1);
  time = 30000;
  await assert.rejects(service.stats(), /unavailable/);
  assert.equal((await service.stats()).totalUniqueStreamers, 3);
});
