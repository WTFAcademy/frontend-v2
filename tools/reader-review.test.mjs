import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import Markdown from "react-markdown";
import raw from "rehype-raw";
import sanitize from "rehype-sanitize";
import remarkGfm from "remark-gfm";
import {
  footnoteOptions,
  markdownUrlTransform,
  markdownSchema,
  resolveSnapshotUrl,
  snapshotUrlTransform,
} from "../features/mdx/schema.ts";
import { normalizeMathDelimiters } from "../features/mdx/utils.ts";
import {
  donationWei,
  parseMintQuote,
  mintConfirmed,
} from "../features/sbt/mint-amount.ts";
import { completeMint } from "../features/sbt/mint-transaction.ts";
import { githubPopup } from "../features/auth/github-popup.ts";

test("unchecked donation always sends zero, checked ETH is exact to a wei", () => {
  assert.equal(donationWei(false, "2"), 0n);
  assert.equal(donationWei(true, "0.000000000000000001"), 1n);
  for (const s of ["-1", "1e-8", "0.0000000000000000001", ""])
    assert.throws(() => donationWei(true, s));
  assert.equal(
    parseMintQuote('{"mint_price":10000000000000001}').mint_price,
    "10000000000000001"
  );
});
test("a reverted, cancelled or differently replaced mint cannot report success", () => {
  for (const status of ["reverted", "success"])
    for (const r of [undefined, "repriced", "cancelled", "replaced"])
      assert.equal(
        mintConfirmed(status, r),
        status === "success" && (!r || r === "repriced")
      );
});
test("Markdown retains safe markup, code and math without embedded frames", () => {
  const html = renderToStaticMarkup(
    React.createElement(
      Markdown,
      { rehypePlugins: [raw, [sanitize, markdownSchema]] },
      '<details><summary>More</summary>Text</details>\n\n<iframe title="embedded"></iframe>\n\n```solidity\ncontract C {}\n```'
    )
  );
  assert.match(html, /<details>/);
  assert.match(html, /language-solidity/);
  assert.doesNotMatch(html, /<iframe/);
  for (const region of [
    "~~~ts\n\\(x\\) **\n~~~",
    "<pre>\\(y\\) **</pre>",
    "`\\(z\\)`",
    "$$x**y$$",
  ])
    assert.equal(
      normalizeMathDelimiters(region + "\n\\(outside\\)"),
      region + "\n$outside$"
    );
});
test("each OAuth attempt binds its own callback and releases timers and listeners", async () => {
  const origin = "https://academy.example";
  const listeners = new Map(),
    timers = new Map();
  let currentURL,
    popup,
    seq = 0;
  globalThis.window = {
    location: { origin },
    open(url) {
      currentURL = new URL(url);
      popup = {
        closed: false,
        close() {
          this.closed = true;
        },
      };
      return popup;
    },
    addEventListener(k, v) {
      listeners.set(k, v);
    },
    removeEventListener(k, v) {
      if (listeners.get(k) === v) listeners.delete(k);
    },
    setInterval(fn) {
      timers.set(++seq, fn);
      return seq;
    },
    setTimeout(fn) {
      timers.set(++seq, fn);
      return seq;
    },
  };
  const oldInterval = globalThis.clearInterval,
    oldTimeout = globalThis.clearTimeout;
  globalThis.clearInterval = globalThis.clearTimeout = (id) =>
    timers.delete(id);
  try {
    const first = githubPopup(new AbortController().signal);
    const state = currentURL.searchParams.get("state");
    assert.ok(state);
    assert.equal(
      currentURL.searchParams.get("redirect_uri"),
      origin + "/redirect"
    );
    const callback = listeners.get("message"),
      data = { type: "github-oauth", code: "fixture", state };
    callback({
      origin,
      source: popup,
      data: { ...data, state: "different-attempt" },
    });
    callback({ origin, source: {}, data });
    assert.equal(listeners.size, 1);
    callback({ origin, source: popup, data });
    assert.equal(await first, "fixture");
    assert.equal(listeners.size, 0);
    assert.equal(timers.size, 0);
    const retry = githubPopup(new AbortController().signal);
    assert.notEqual(currentURL.searchParams.get("state"), state);
    popup.closed = true;
    [...timers.values()][0]();
    await assert.rejects(retry);
    assert.equal(listeners.size, 0);
    assert.equal(timers.size, 0);
  } finally {
    delete globalThis.window;
    globalThis.clearInterval = oldInterval;
    globalThis.clearTimeout = oldTimeout;
  }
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
      })
  );
  assert.equal(
    await completeMint("test", storage, send, async () => true),
    undefined
  );
  assert.equal(sends, 1);
  fail(new Error("offline"));
  await assert.rejects(first, /offline/);
  const value = await completeMint(
    "test",
    storage,
    send,
    async (hash) => hash === "fixture-hash"
  );
  assert.equal(value, 42n);
  assert.equal(sends, 1);
  assert.equal(records.size, 0);
});

test("legacy JSON int64 prices keep their digits without a source-aware JSON.parse", () => {
  const raw = '{"code":0,"data":{"nonce":2,"mint_price":9223372036854775807}}';
  assert.deepEqual(parseMintQuote(raw), {
    code: 0,
    data: { nonce: 2, mint_price: "9223372036854775807" },
  });
  assert.equal(parseMintQuote('{"mint_price":"42"}').mint_price, "42");
  for (const value of ["-1", "1e2", "0.5", "null"])
    assert.throws(() => parseMintQuote('{"mint_price":' + value + "}"));
});

test("sanitized GFM footnotes navigate to the note and both references", () => {
  const html = renderToStaticMarkup(
    React.createElement(
      Markdown,
      {
        remarkPlugins: [remarkGfm],
        remarkRehypeOptions: footnoteOptions,
        rehypePlugins: [raw, [sanitize, markdownSchema]],
        urlTransform: markdownUrlTransform,
      },
      'One[^1] twice[^1].\n\n[^1]: Footnote.\n\n<span id="example">HTML</span>'
    )
  );
  const targets = new Set([...html.matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
  const links = [...html.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]);
  assert.equal(links.length, 4);
  for (const id of [
    ...links,
    ...[...html.matchAll(/aria-describedby="([^"]+)"/g)].map((m) => m[1]),
  ])
    assert.ok(targets.has(id), id);
  assert.ok(targets.has("user-content-example"));
});

test("submitted chapters load relative images and attachments from their snapshot", () => {
  const root =
    "https://cdn.academy.test/v1/material/7/" + "ab".repeat(32) + "/";
  const source = root + "chapters/01-intro/zh.md";
  const html = renderToStaticMarkup(
    React.createElement(
      Markdown,
      {
        remarkPlugins: [remarkGfm],
        remarkRehypeOptions: footnoteOptions,
        rehypePlugins: [raw, [sanitize, markdownSchema]],
        urlTransform: snapshotUrlTransform(source),
      },
      "![p](img/p.png) [code](./Hello.sol) ![root](/assets/logo.png) " +
        '<img src="img/raw.png"> [site](https://wtf.academy) [up](../../../../x.png) ' +
        "[top](#intro) [bad](javascript:alert(1)) Note[^1]\n\n[^1]: N"
    )
  );
  const urls = [...html.matchAll(/(?:src|href)="([^"]*)"/g)].map((m) => m[1]);
  assert.deepEqual(urls.slice(0, 7), [
    root + "chapters/01-intro/img/p.png",
    root + "chapters/01-intro/Hello.sol",
    root + "assets/logo.png",
    root + "chapters/01-intro/img/raw.png",
    "https://wtf.academy",
    "../../../../x.png",
    "#intro",
  ]);
  assert.doesNotMatch(html, /javascript:/, "unsafe protocols are still dropped");
  assert.ok(urls.includes("#user-content-fn-1"), "footnotes still resolve");
  // Chapters without a snapshot (manual or legacy content) are unchanged.
  for (const plain of [undefined, "", "https://raw.githubusercontent.com/a/b/main/zh.md"])
    assert.equal(resolveSnapshotUrl("img/p.png", plain), "img/p.png");
  assert.equal(snapshotUrlTransform(undefined), markdownUrlTransform);
});
