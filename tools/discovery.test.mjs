import test from "node:test";
import assert from "node:assert/strict";
import { portableMarkdown } from "../features/mdx/lib/portable-markdown.ts";

test("portable source rewrites links and HTML images and preserves the manuscript", () => {
  const root =
    "https://materials.wtf.academy/v1/material/24/" + "ab".repeat(32) + "/";
  const source = root + "chapters/group/zh.md";
  const body = [
    "# 群\r\n",
    "![图](img/p.png)  [例][sample]",
    "[sample]: </src/index.sol> 'code'",
    '<img alt="图" src="a.png">',
    "`![x](img/p.png)`",
    "~~~md\n![x](img/p.png)\n~~~",
    "$x+[foo](sample)$",
    "[目录](#top)",
    "[外部](https://example.com/doc)",
    "",
  ].join("\r\n\r\n");
  const expected = body
    .replace(
      "](img/p.png)  [例]",
      "](" + root + "chapters/group/img/p.png)  [例]",
    )
    .replace("</src/index.sol>", "<" + root + "src/index.sol>")
    .replace('src="a.png"', 'src="' + root + 'chapters/group/a.png"');
  assert.equal(portableMarkdown(body, source), expected);
  assert.equal(portableMarkdown(body), body);
  const github =
    "https://raw.githubusercontent.com/WTFAcademy/WTF-zk/" +
    "a".repeat(40) +
    "/";
  assert.equal(
    portableMarkdown("[a](./a.md)", github + "lesson/readme.md"),
    "[a](" + github + "lesson/a.md)",
  );
});
