import type { Hash } from "viem";

type SubmittedMint = { hash: Hash; value: string };
const active = new Set<string>();
const submitted = new Map<string, SubmittedMint>();

// Keyed by chain, wallet and course. An RPC timeout leaves the hash available
// for another receipt check, including after navigation in the same tab.
export async function completeMint(
  key: string,
  storage: Pick<Storage, "getItem" | "setItem" | "removeItem">,
  send: () => Promise<SubmittedMint | undefined>,
  confirm: (hash: Hash) => Promise<boolean>,
) {
  if (active.has(key)) return;
  active.add(key);
  try {
    let pending = submitted.get(key);
    if (!pending) {
      const saved = storage.getItem(key);
      pending = saved ? JSON.parse(saved) : await send();
      if (!pending) return;
      submitted.set(key, pending);
      storage.setItem(key, JSON.stringify(pending));
    }
    const success = await confirm(pending.hash);
    storage.removeItem(key);
    submitted.delete(key);
    if (!success) throw new Error("Mint did not complete");
    return BigInt(pending.value);
  } finally {
    active.delete(key);
  }
}
