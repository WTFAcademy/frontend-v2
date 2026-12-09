import type { Metadata } from "next";
import {
  getOutline,
  localizedEdition,
  type EditionParams,
} from "@/features/course/api/published";
import { readerChapterSeed, readerOutlineSeed } from "@/features/course/api/public-outline.server";
import { markdownExcerpt } from "@/features/mdx/utils";
import { SITE_URL, LOCALES } from "@/lib/site";
import ChapterReader from "./chapter-reader";
import ChapterSkeleton from "./chapter-skeleton";
import { Suspense } from "react";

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
  // Authorize the edition before streaming; load the reader data in parallel.
  const seed = readerChapterSeed(
    params.coursename,
    params.chaptername,
    params.lang,
  );
  const outline = readerOutlineSeed(params.coursename, params.lang);
  // Settle 404s and language redirects before streaming starts, so crawlers
  // get the real HTTP status. A route-level loading.tsx would stream first.
  await localizedEdition(params);
  // The reader suspends on its client queries while hydrating. Without a
  // boundary here the suspension reaches the root: the providers never commit,
  // each retry creates a new query client, and the page refetches forever
  // without becoming interactive.
  return (
    <Suspense fallback={<ChapterSkeleton />}>
      <SeededChapter params={params} seed={seed} outline={outline} />
    </Suspense>
  );
}

async function SeededChapter({
  params,
  seed,
  outline,
}: {
  params: EditionParams;
  seed: ReturnType<typeof readerChapterSeed>;
  outline: ReturnType<typeof readerOutlineSeed>;
}) {
  return <ChapterReader params={params} initial={await seed} outline={outline} />;
}
