import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import { normalizeMathDelimiters } from "@/features/mdx/utils";

// Draft references can be private or relative to an uploaded ZIP. Only the
// API-supplied gallery URLs should make image requests from the review page.
export default function Manuscript({ text }: { text: string }) {
  return (
    <article className="ed-manuscript wtf-mdx">
      <ReactMarkdown
        skipHtml
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[[rehypeKatex, { output: "mathml" }]]}
        components={{
          img: ({ alt }) => <span className="ed-image-ref">{alt || "▧"}</span>,
          a: ({ children }) => <span className="ed-reference">{children}</span>,
        }}
      >
        {normalizeMathDelimiters(text)}
      </ReactMarkdown>
    </article>
  );
}
