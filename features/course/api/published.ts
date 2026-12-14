import "server-only";
import { unstable_cache } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { LOCALES, type TLocale } from "@/lib/site";

type CatalogItem = {
  path: string;
  lang: string;
  title: string;
  status: string;
  updated_at?: string;
  description?: string;
};
type Course = CatalogItem & { description: string; cover: string };
type Chapter = CatalogItem & {
  content: string;
  content_url?: string;
  study_time: number;
};
export type EditionParams = {
  lang: string;
  coursename: string;
  chaptername: string;
};

const unavailable = new Set([
  "Course not found",
  "Chapter not found",
  "Course is under construction",
  "Chapter is under construction",
]);

// Public API only. The authenticated request client also serves learner progress.
async function readPublic<T>(path: string, lang: string): Promise<T> {
  const base = process.env.NEXT_PUBLIC_API_URL!;
  const response = await fetch(
    base.replace(/\/$/, "") +
      "/public/" +
      path +
      "?lang=" +
      encodeURIComponent(lang),
    {
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    },
  );
  if (response.status === 404) notFound();
  if (!response.ok)
    throw Error("Could not load public course content: " + response.status);
  const result = await response.json();
  if (result.code !== 0 && unavailable.has(result.msg)) notFound();
  if (result.code !== 0 || !result.data)
    throw Error("Public course service unavailable");
  return result.data;
}

export const getOutline = unstable_cache(
  async (slug: string, lang: string) =>
    (
      await readPublic<{ list: CatalogItem[] }>(
        "course/" + encodeURIComponent(slug) + "/chapters",
        lang,
      )
    ).list,
  ["discovery-outline"],
  { revalidate: 60 },
);
export const getCatalog = (lang: TLocale) =>
  readPublic<{ published: CatalogItem[] }>("courses", lang);

export const loadEdition = cache(
  async (courseSlug: string, chapterSlug: string, lang: string) => {
    if (
      !LOCALES.some((l) => l === lang) ||
      [courseSlug, chapterSlug].some(
        (s) => !s || s === "." || s === ".." || /[/\\]/.test(s),
      )
    )
      notFound();
    // Recheck publication on every request. A withdrawn submission must not
    // reappear through a stale copy of its Markdown.
    const base = "course/" + encodeURIComponent(courseSlug);
    const [course, chapter] = await Promise.all([
      readPublic<Course>(base, lang),
      readPublic<Chapter>(
        base + "/chapter/" + encodeURIComponent(chapterSlug),
        lang,
      ),
    ]);
    if (!LOCALES.some((l) => l === chapter.lang)) notFound();
    const path =
      "/course/" +
      encodeURIComponent(course.path) +
      "/" +
      encodeURIComponent(chapter.path);
    return {
      course,
      chapter,
      path,
      published:
        course.status === "published" && chapter.status === "published",
    };
  },
);

export async function localizedEdition(params: EditionParams, source = false) {
  const edition = await loadEdition(
    params.coursename,
    params.chaptername,
    params.lang,
  );
  if (source && !edition.published) notFound();
  if (
    params.lang !== edition.chapter.lang ||
    params.coursename !== edition.course.path ||
    params.chaptername !== edition.chapter.path
  )
    redirect(
      "/" + edition.chapter.lang + edition.path + (source ? "/source" : ""),
    );
  return edition;
}
