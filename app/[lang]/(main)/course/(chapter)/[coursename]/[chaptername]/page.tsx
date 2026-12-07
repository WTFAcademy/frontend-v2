import type { Metadata } from "next";
import {
  getOutline,
  localizedEdition,
  type EditionParams,
} from "@/features/course/api/published";
import { markdownExcerpt } from "@/features/mdx/utils";
import { SITE_URL, LOCALES } from "@/lib/site";
import ChapterReader from "./chapter-reader";

export async function generateMetadata({
  params,
}: {
  params: EditionParams;
}): Promise<Metadata> {
  const { course, chapter, path, published } = await localizedEdition(params);
  const canonical = SITE_URL + "/" + chapter.lang + path;
  const languages: Record<string, string> = { [chapter.lang]: canonical };
  const other = LOCALES.find((l) => l !== chapter.lang)!;
  if (
    published &&
    (await getOutline(course.path, other)).some(
      (ch) =>
        ch.path === chapter.path &&
        ch.lang === other &&
        ch.status === "published",
    )
  )
    languages[other] = SITE_URL + "/" + other + path;
  const title = chapter.title + " – " + course.title;
  const description = markdownExcerpt(chapter.content) || course.description;
  const images = course.cover ? [course.cover] : undefined;
  return {
    metadataBase: new URL(SITE_URL),
    title,
    description,
    robots: published ? undefined : { index: false },
    alternates: {
      canonical,
      languages,
      types: published ? { "text/markdown": canonical + "/source" } : undefined,
    },
    openGraph: { type: "article", url: canonical, title, description, images },
    twitter: { card: "summary", title, description, images },
  };
}

export default async function ChapterPage({
  params,
}: {
  params: EditionParams;
}) {
  await localizedEdition(params);
  return <ChapterReader params={params} />;
}
