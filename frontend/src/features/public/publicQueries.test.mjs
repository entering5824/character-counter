import assert from "node:assert/strict";
import test from "node:test";
import { profileQuery, publicClient, statsQuery } from "./publicQueries.js";

test("public queries deduplicate stats, isolate profiles and only retry transient failures once", async t => {
  t.after(() => publicClient.clear());
  let calls = 0;
  const query = { ...statsQuery, queryFn: async () => ++calls };
  assert.deepEqual(await Promise.all([publicClient.fetchQuery(query), publicClient.fetchQuery(query)]), [1, 1]);
  assert.equal(await publicClient.fetchQuery(query), 1);
  assert.notDeepEqual(profileQuery("one", "gi").queryKey, profileQuery("two", "gi").queryKey);
  assert.notDeepEqual(profileQuery("one", "gi").queryKey, profileQuery("one", "ww").queryKey);
  for (const status of [404, 503]) {
    calls = 0;
    await assert.rejects(publicClient.fetchQuery({ ...profileQuery("one", "gi"), retryDelay: 0,
      queryFn: async () => { calls++; throw Object.assign(new Error(), { status }); },
    }));
    assert.equal(calls, status === 404 ? 1 : 2);
  }
});
