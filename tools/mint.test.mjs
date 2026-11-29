import assert from "node:assert/strict";
import test from "node:test";
import {donationWei,parseMintQuote,mintConfirmed} from "../features/sbt/mint-amount.ts";
import {completeMint} from "../features/sbt/mint-transaction.ts";
test("unchecked donation always sends zero, checked ETH is exact to a wei", () => {
  assert.equal(donationWei(false, "2"), 0n);
  assert.equal(donationWei(true, "0.000000000000000001"), 1n);
  for (const s of ["-1", "1e-8", "0.0000000000000000001", ""])
    assert.throws(() => donationWei(true, s));
  assert.equal(
    parseMintQuote('{"mint_price":10000000000000001}').mint_price,
    "10000000000000001",
  );
});
test("a reverted, cancelled or differently replaced mint cannot report success", () => {
  for (const status of ["reverted", "success"])
    for (const r of [undefined, "repriced", "cancelled", "replaced"])
      assert.equal(
        mintConfirmed(status, r),
        status === "success" && (!r || r === "repriced"),
      );
});
test("a second click and a receipt retry reuse a single wallet submission", async () => {
  const records = new Map();
  const storage = {
    getItem: (k) => records.get(k),
    setItem: (k, v) => records.set(k, v),
    removeItem: (k) => records.delete(k),
  };
  let sends = 0,
    fail;
  const send = async () => {
    sends++;
    return { hash: "fixture-hash", value: "42" };
  };
  const first = completeMint(
    "test",
    storage,
    send,
    () =>
      new Promise((_, reject) => {
        fail = reject;
      }),
  );
  assert.equal(
    await completeMint("test", storage, send, async () => true),
    undefined,
  );
  assert.equal(sends, 1);
  fail(new Error("offline"));
  await assert.rejects(first, /offline/);
  const value = await completeMint(
    "test",
    storage,
    send,
    async (hash) => hash === "fixture-hash",
  );
  assert.equal(value, 42n);
  assert.equal(sends, 1);
  assert.equal(records.size, 0);
});

test("legacy JSON int64 prices keep their digits without a source-aware JSON.parse", () => {
  const raw = '{"code":0,"data":{"nonce":2,"mint_price":9223372036854775807}}';
  assert.deepEqual(parseMintQuote(raw), {code:0,data:{nonce:2,mint_price:"9223372036854775807"}});
  assert.equal(parseMintQuote('{"mint_price":"42"}').mint_price, "42");
  for (const value of ["-1","1e2","0.5","null"]) assert.throws(() => parseMintQuote('{"mint_price":'+value+'}'));
});
