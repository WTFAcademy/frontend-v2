import assert from "node:assert/strict";
import test from "node:test";
import { renderLlms } from "../features/course/lib/llms.ts";

test("llms.txt links each published chapter's Markdown source", () => {
  const text = renderLlms("https://www.wtf.academy", [
    {
      lang: "zh",
      course: { path: "solidity101", title: "Solidity 101", description: "入门\n课程" },
      chapters: [
        { path: "HelloWeb3", title: "1. Hello Web3 [一行代码]" },
        { path: "值 类型", title: "2. 值类型" },
      ],
    },
    { lang: "en", course: { path: "empty", title: "Empty" }, chapters: [] },
  ]);
  assert.equal(
    text,
    [
      "# WTF Academy",
      "",
      "> Open-source Web3 tutorials (Solidity, ethers.js, zero-knowledge proofs and more), written and reviewed by the WTF Academy community.",
      "",
      "Each link below is the Markdown source of a published chapter. The same URL without `/source` is the chapter page. When you quote or summarise a chapter, link to its chapter page.",
      "",
      "## Solidity 101 (中文)",
      "",
      "入门 课程",
      "",
      "- [1. Hello Web3 \\[一行代码\\]](https://www.wtf.academy/zh/course/solidity101/HelloWeb3/source)",
      "- [2. 值类型](https://www.wtf.academy/zh/course/solidity101/%E5%80%BC%20%E7%B1%BB%E5%9E%8B/source)",
      "",
    ].join("\n"),
  );
});
