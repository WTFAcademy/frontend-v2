import { parse, postprocess, preprocess } from "micromark";
import { gfm } from "micromark-extension-gfm";
import { math } from "micromark-extension-math";
import { decodeString } from "micromark-util-decode-string";
import { parseFragment, type DefaultTreeAdapterTypes } from "parse5";
import { resolveSnapshotUrl } from "./snapshot-url.mjs";

// Replace only URL spans. Re-serializing the document can change LaTeX,
// code indentation and other source text that agents download verbatim.
export function portableMarkdown(body: string, source?: string): string {
  if (!source || resolveSnapshotUrl("asset", source) === "asset") return body;
  const edits: { start: number; end: number; value: string }[] = [];
  function htmlLinks(node: DefaultTreeAdapterTypes.ChildNode, offset: number) {
    if (
      !("tagName" in node) ||
      node.tagName === "pre" ||
      node.tagName === "code"
    )
      return;
    const name =
      node.tagName === "img"
        ? "src"
        : node.tagName === "a"
          ? "href"
          : undefined;
    const attr = node.attrs.find((a) => a.name === name);
    const span = attr && node.sourceCodeLocation?.attrs?.[attr.name];
    if (attr && span) {
      const url = resolveSnapshotUrl(attr.value, source);
      if (url !== attr.value)
        edits.push({
          start: offset + span.startOffset,
          end: offset + span.endOffset,
          value:
            attr.name +
            '="' +
            url.replaceAll("&", "&amp;").replaceAll('"', "&quot;") +
            '"',
        });
    }
    for (const child of node.childNodes) htmlLinks(child, offset);
  }
  const parser = parse({ extensions: [gfm(), math()] });
  for (const [event, token] of postprocess(
    parser.document().write(preprocess()(body, undefined, true)),
  )) {
    if (event !== "enter") continue;
    const start = token.start.offset;
    const end = token.end.offset;
    if (
      token.type === "resourceDestinationString" ||
      token.type === "definitionDestinationString"
    ) {
      const original = decodeString(body.slice(start, end));
      const url = resolveSnapshotUrl(original, source);
      if (url !== original)
        edits.push({
          start,
          end,
          value: url
            .replaceAll("(", "%28")
            .replaceAll(")", "%29")
            .replaceAll("&", "&amp;"),
        });
    } else if (token.type === "htmlFlow" || token.type === "htmlText") {
      const fragment = parseFragment(body.slice(start, end), {
        sourceCodeLocationInfo: true,
      });
      for (const child of fragment.childNodes) htmlLinks(child, start);
    }
  }
  const chunks: string[] = [];
  let cursor = 0;
  for (const edit of edits) {
    chunks.push(body.slice(cursor, edit.start), edit.value);
    cursor = edit.end;
  }
  return chunks.join("") + body.slice(cursor);
}
