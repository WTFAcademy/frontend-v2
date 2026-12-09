import "server-only";
import { unstable_cache } from "next/cache";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import { readerCredential } from "@/features/auth/constants";
import type { TCourse } from "./use-courses-api";
import type { TChapter, TChapterDetail } from "./use-chapters-api";
import type { TResponse } from "@/lib/request";

// This loader deliberately does not use the API client that forwards session cookies.
async function fetchPublic<T>(
  base: string,
  path: string,
  language: string
): Promise<T> {
  const response = await fetch(base + path, {
    headers: { Language: language },
    cache: "no-store",
  });
  if (!response.ok) throw Error("Could not load public course content");
  const result: TResponse<T> = await response.json();
  if (result.code !== 0 || !result.data)
    throw Error(result.msg || "Course content unavailable");
  return result.data;
}

export const publicCourse = cache(
  unstable_cache(
    (base: string, course: string, lang: string) =>
      fetchPublic<TCourse>(base, "/course/" + encodeURIComponent(course), lang),
    ["public-course-overview"],
    { revalidate: 60 }
  )
);
export const publicOutline = unstable_cache(
  async (base: string, course: string, lang: string) =>
    (
      await fetchPublic<{ list: TChapter[] }>(
        base,
        "/course/" + encodeURIComponent(course) + "/chapters",
        lang
      )
    ).list,
  ["public-chapter-outline"],
  { revalidate: 60 }
);

export type ReaderSeed = {
  course: { path: string; title: string; status: TCourse["status"] };
  chapters: TChapter[];
};

// Seed the reader's query cache with the exact reads a signed-out browser would
// make (same endpoints, no credentials), so hydration does not repeat them.
// Members get per-user progress from the proxy, so they are never seeded.
// Client navigations already have the cache warm, so only document requests
// pay for this. Failures fall back to client fetching.
const guestReaderOutline = cache(
  async (course: string, lang: string): Promise<ReaderSeed | undefined> => {
    try {
      const base = process.env.NEXT_PUBLIC_API_URL!;
      const [detail, chapters] = await Promise.all([
        publicCourse(base, course, lang),
        publicOutline(base, course, lang),
      ]);
      return {
        course: { path: detail.path, title: detail.title, status: detail.status },
        chapters,
      };
    } catch {
      return undefined;
    }
  }
);

function seedsReader() {
  // Next hides the RSC header from pages, so tell client navigations and
  // prefetches (fetch(): Sec-Fetch-Dest "empty") from document loads. Without
  // the header we seed, which only costs payload, never correctness.
  const navigation = headers().get("sec-fetch-dest") !== "empty";
  return navigation && !readerCredential(cookies());
}

export async function readerOutlineSeed(course: string, lang: string) {
  return seedsReader() ? guestReaderOutline(course, lang) : undefined;
}

export async function readerChapterSeed(
  course: string,
  chapter: string,
  lang: string
) {
  if (!seedsReader()) return undefined;
  try {
    const base = process.env.NEXT_PUBLIC_API_URL!;
    const [detail, chapterDetail] = await Promise.all([
      publicCourse(base, course, lang),
      // Not cached: publication is rechecked on every request.
      fetchPublic<TChapterDetail>(
        base,
        "/course/" +
          encodeURIComponent(course) +
          "/chapter/" +
          encodeURIComponent(chapter),
        lang
      ),
    ]);
    return {
      course: { path: detail.path, title: detail.title, status: detail.status },
      chapter: chapterDetail,
    };
  } catch {
    return undefined;
  }
}
