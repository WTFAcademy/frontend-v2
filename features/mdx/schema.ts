import { resolveSnapshotUrl } from "./lib/snapshot-url.mjs";
export { resolveSnapshotUrl } from "./lib/snapshot-url.mjs";
import { defaultUrlTransform, type UrlTransform } from "react-markdown";
import { defaultSchema } from "rehype-sanitize";

export const markdownSchema = {
  ...defaultSchema,
  attributes: {
    ...defaultSchema.attributes,
    code: [["className", /^language-/, "math-inline", "math-display"]],
  },
};

// remark emits unprefixed footnote identifiers. Sanitization namespaces every
// ID, including the ARIA label. Match those IDs in GFM's fragment links.
export const footnoteOptions = { clobberPrefix: "" };
export const markdownUrlTransform: UrlTransform = (url, key, node) => {
  if (
    key === "href" &&
    url.startsWith("#") &&
    node.tagName === "a" &&
    ("dataFootnoteRef" in node.properties ||
      "dataFootnoteBackref" in node.properties)
  ) {
    return "#" + defaultSchema.clobberPrefix + url.slice(1);
  }
  return defaultUrlTransform(url);
};

export function snapshotUrlTransform(source?: string): UrlTransform {
  if (!source) return markdownUrlTransform;
  return (url, key, node) => {
    const safe = markdownUrlTransform(url, key, node);
    return safe && (key === "src" || key === "href")
      ? resolveSnapshotUrl(safe, source)
      : safe;
  };
}
