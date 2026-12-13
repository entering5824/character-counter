// Let race tests release a pending fixture response in a deterministic order.
export function deferred() {
  /** @type {() => void} */
  let resolve;
  const promise = new Promise(done => { resolve = () => done(undefined); });
  return { promise, resolve };
}
