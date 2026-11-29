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

// A submitted chapter keeps the author's repository-relative links. Resolve
// them against the chapter's stored snapshot URL, as they resolve in the
// repository; "/x" means the package root. Links outside the snapshot, and
// chapters that do not come from a snapshot, are left untouched.
const snapshotRoot = /^https?:\/\/[^/?#]+\/v1\/material\/\d+\/[0-9a-f]{64}\//;
export function resolveSnapshotUrl(url: string, source?: string) {
  const root = source && snapshotRoot.exec(source)?.[0];
  if (
    !root ||
    !url ||
    url.startsWith("#") ||
    url.startsWith("//") ||
    /^[a-z][a-z\d+.-]*:/i.test(url)
  )
    return url;
  try {
    const resolved = url.startsWith("/")
      ? new URL(url.slice(1), root)
      : new URL(url, source);
    return resolved.href.startsWith(root) ? resolved.href : url;
  } catch {
    return url;
  }
}
export function snapshotUrlTransform(source?: string): UrlTransform {
  if (!source) return markdownUrlTransform;
  return (url, key, node) => {
    const safe = markdownUrlTransform(url, key, node);
    return safe && (key === "src" || key === "href")
      ? resolveSnapshotUrl(safe, source)
      : safe;
  };
}
