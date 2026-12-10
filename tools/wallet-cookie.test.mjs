import assert from "node:assert/strict";
import test from "node:test";
import { hasWalletConnection } from "../features/auth/wallet-cookie.ts";

const store = (current, connections = []) =>
  JSON.stringify({
    state: { connections: { __type: "Map", value: connections }, chainId: 8453, current },
    version: 2,
  });

test("sign-out loads the wallet stack only while a wallet is connected", () => {
  const connected = store("abc", [["abc", { accounts: ["0x1"], chainId: 8453 }]]);
  assert.equal(hasWalletConnection("a=1; wagmi.store=" + connected + "; b=2"), true);
  assert.equal(hasWalletConnection("wagmi.store=" + encodeURIComponent(connected)), true);
  assert.equal(hasWalletConnection("wagmi.store=" + store(null)), false);
  assert.equal(hasWalletConnection("wagmi.recentConnectorId=%22injected%22"), false);
  assert.equal(hasWalletConnection("wagmi.store=not-json"), false);
  assert.equal(hasWalletConnection(""), false);
});
