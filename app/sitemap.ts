import type { MetadataRoute } from "next";
import { unstable_cache } from "next/cache";
import { getCatalog, getOutline } from "@/features/course/api/published";
import { LOCALES, SITE_URL, type TLocale } from "@/lib/site";

export const dynamic = "force-dynamic";

const catalog = unstable_cache(
  async (): Promise<MetadataRoute.Sitemap> => {
    const editions = new Map<string, Map<TLocale, string | undefined>>();
    function add(path: string, lang: TLocale, updated?: string) {
      const languages = editions.get(path) ?? new Map();
      languages.set(lang, updated?.match(/^\d{4}-\d{2}-\d{2}/)?.[0]);
      editions.set(path, languages);
    }
    await Promise.all(
      LOCALES.map(async (lang) => {
        add("", lang);
        add("/course", lang);
        const courses = (await getCatalog(lang)).published;
        // Fetch outlines in parallel. Any failure still rejects the whole
        // sitemap, so a partial one is never cached.
        const outlines = await Promise.all(
          courses.map((course) => getOutline(course.path, lang)),
        );
        courses.forEach((course, i) => {
          const path = "/course/" + encodeURIComponent(course.path);
          if (course.lang === lang) add(path, lang, course.updated_at);
          for (const chapter of outlines[i]) {
            if (chapter.lang === lang && chapter.status === "published")
              add(
                path + "/" + encodeURIComponent(chapter.path),
                lang,
                chapter.updated_at,
              );
          }
        });
      }),
    );
    return [...editions]
      .sort(([a], [b]) => a.localeCompare(b))
      .flatMap(([path, langs]) => {
        const languages = Object.fromEntries(
          LOCALES.filter((lang) => langs.has(lang)).map((lang) => [
            lang,
            SITE_URL + "/" + lang + path,
          ]),
        );
        return Object.entries(languages).map(([lang, url]) => ({
          url,
          lastModified: langs.get(lang as TLocale),
          alternates: { languages },
        }));
      });
  },
  ["published-course-sitemap"],
  { revalidate: 300 },
);

export default function sitemap() {
  return catalog();
}
