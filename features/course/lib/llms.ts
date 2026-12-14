// Renders /llms.txt (https://llmstxt.org): an index that points agents at the
// Markdown source of every published chapter.

export type LlmsEdition = {
  lang: string;
  course: { path: string; title: string; description?: string };
  chapters: { path: string; title: string }[];
};

const LANGUAGE: Record<string, string> = { zh: "中文", en: "English" };

const inline = (text: string) =>
  text.replace(/\s+/g, " ").trim().replace(/([\\[\]])/g, "\\$1");

export function renderLlms(site: string, editions: LlmsEdition[]) {
  const lines = [
    "# WTF Academy",
    "",
    "> Open-source Web3 tutorials (Solidity, ethers.js, zero-knowledge proofs and more), written and reviewed by the WTF Academy community.",
    "",
    "Each link below is the Markdown source of a published chapter. The same URL without `/source` is the chapter page. When you quote or summarise a chapter, link to its chapter page.",
  ];
  for (const { lang, course, chapters } of editions) {
    if (!chapters.length) continue;
    const base = `${site}/${lang}/course/${encodeURIComponent(course.path)}`;
    lines.push("", `## ${inline(course.title)} (${LANGUAGE[lang] ?? lang})`, "");
    if (course.description) lines.push(inline(course.description), "");
    for (const chapter of chapters)
      lines.push(
        `- [${inline(chapter.title)}](${base}/${encodeURIComponent(chapter.path)}/source)`,
      );
  }
  return lines.join("\n") + "\n";
}
