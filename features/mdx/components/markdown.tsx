"use client";

import { memo, useMemo } from "react";
import ReactMarkdown from "react-markdown";
import rehypeKatex from "rehype-katex";
import rehypeSanitize from "rehype-sanitize";
import rehypeRaw from "rehype-raw";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import { footnoteOptions, markdownSchema, snapshotUrlTransform } from "../schema";
import { normalizeMathDelimiters } from "../utils";
import { PhotoProvider, PhotoView } from "react-photo-view";
import Image from "../../../components/image";
import "react-photo-view/dist/react-photo-view.css";
import CodeBlock from "./code/code-block";
import PreSingleLine from "./code/pre-single-line";
import { cn } from "@/lib/utils";

function Markdown({
  children,
  mode = "normal",
  source,
}: {
  children: string;
  mode?: "normal" | "quiz";
  /** The chapter's stored Markdown URL; relative links resolve against it. */
  source?: string;
}) {
  const urlTransform = useMemo(() => snapshotUrlTransform(source), [source]);
  const escapedContent = useMemo(() => {
    return normalizeMathDelimiters(children || "");
  }, [children]);

  const components = useMemo(() => {
    return {
      a: (props: any) => (
        <a
          {...props}
          className="text-wtf-function-link relative inline-block break-all hover:after:w-full after:absolute after:left-0 after:bottom-0 after:h-[1px] after:w-0 after:bg-current after:transition-all after:duration-200"
        >
          {props.children}
        </a>
      ),
      img: (props: any) =>
        // next/image rejects relative paths and throws, taking the whole
        // chapter down; let the browser resolve any it cannot handle.
        typeof props.src !== "string" || !/^(?:https?:\/\/|\/(?!\/))/i.test(props.src) ? (
          // eslint-disable-next-line @next/next/no-img-element
          props.src ? <img src={props.src} alt={props.alt || ""} className="my-4 mx-auto max-h-[500px]" /> : null
        ) : (
        <PhotoProvider>
          <PhotoView key={props.src} src={props.src}>
            {/* Markdown images sit inside <p>, which cannot contain a <div>:
                the browser would move it and break hydration. */}
            <span className="flex justify-center items-center cursor-zoom-in my-4">
              <Image
                src={props.src}
                alt={props.alt || ""}
                width={1200}
                height={800}
                className="object-contain w-full h-auto max-h-[500px] rounded overflow-hidden"
                priority={false}
                quality={75}
                sizes="100vw"
              />
            </span>
          </PhotoView>
        </PhotoProvider>
        ),
      pre: (props: any) => <CodeBlock highlight={true} {...props} />,
      code: (props: any) => <PreSingleLine {...props} />,
    };
  }, []);

  return (
    <article className={cn(mode === "normal" ? "wtf-mdx" : "wtf-quiz-mdx")}>
      <ReactMarkdown
        rehypePlugins={[rehypeRaw, [rehypeSanitize, markdownSchema], [rehypeKatex, { output: "mathml" }]]}
        remarkRehypeOptions={footnoteOptions}
        urlTransform={urlTransform}
        remarkPlugins={[remarkMath, remarkGfm]}
        components={components}
      >
        {escapedContent}
      </ReactMarkdown>
    </article>
  );
}

export default memo(Markdown);
