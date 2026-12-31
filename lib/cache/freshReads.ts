import { AsyncLocalStorage } from "async_hooks";

const freshReads = new AsyncLocalStorage<true>();

/**
 * Runs `fn` with lib/db.ts's in-memory query cache switched off for its reads. That cache is per server
 * instance and lasts up to 45 seconds, so a change made on another instance can be missed; use this where
 * acting on an old copy would be wrong (for example, whether a school has just paid for its plan).
 */
export function withFreshReads<T>(fn: () => Promise<T>): Promise<T> {
  return freshReads.run(true, fn);
}

export function wantsFreshReads(): boolean {
  return freshReads.getStore() === true;
}
