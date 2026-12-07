// Match literal regions before legacy math delimiters, retaining the author's
// Markdown exactly inside code and existing math.
const linePrefix = String.raw`^(?: {0,3}>[ \t]?)* {0,3}`;
const endOfInput = "(?![\\s\\S])";
function fence(marker: string, group: string) {
  const opener = linePrefix + `(?<${group}>${marker}{3,})[^\\n]*\\n`;
  const closer = linePrefix + `\\k<${group}>${marker}*[\\t ]*(?=\\r?$)`;
  return opener + `[\\s\\S]*?(?:${closer}|${endOfInput})`;
}
const regions = new RegExp(
  [
    fence("~", "tilde"),
    fence("\x60", "backtick"),
    String.raw`^(?: {4}|\t)[^\n]*`,
    String.raw`<pre\b[^>]*>[\s\S]*?(?:<\/pre>|(?![\s\S]))`,
    "(?<ticks>`+)[\\s\\S]*?\\k<ticks>(?!`)",
    String.raw`\$\$[\s\S]*?\$\$|\$[^\n$]+\$`,
    String.raw`(?<!\\)\\\[(?<display>[\s\S]*?)\\\]`,
    String.raw`(?<!\\)\\\((?<inline>[^\n]*?)\\\)`,
  ].join("|"),
  "gim",
);

export function normalizeMathDelimiters(source: string) {
  if (!source.includes("\\[") && !source.includes("\\(")) return source;
  return source.replace(regions, (raw, ...args) => {
    const { display, inline } = args[args.length - 1];
    if (display !== undefined) return "$$" + display + "$$";
    return inline !== undefined ? "$" + inline + "$" : raw;
  });
}
export function markdownExcerpt(markdown: string, maxLength = 160): string {
  if (!markdown) return "";

  const text = markdown
    .replace(/^\s*---[\S\s]*?---/, " ") // frontmatter
    .replace(/```[\S\s]*?```/g, " ") // code fences
    .replace(/<(script|style)[\S\s]*?<\/\1>/gi, " ") // script/style incl. content
    .replace(/<[^>]+>/g, " ") // raw html tags
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ") // images
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1") // links -> label
    .replace(/\$\$[\S\s]*?\$\$|\$[^$\n]*\$/g, " ") // math
    .replace(/^[#>\-*+\s]+/gm, "") // heading/quote/list markers
    .replace(/[`*_~]/g, "") // emphasis/inline-code markers
    .replace(/\s+/g, " ")
    .trim();

  return text.length > maxLength
    ? `${text.slice(0, maxLength - 1).trimEnd()}…`
    : text;
}
