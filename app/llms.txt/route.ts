import { unstable_cache } from "next/cache";
import { getCatalog, getOutline } from "@/features/course/api/published";
import { renderLlms, type LlmsEdition } from "@/features/course/lib/llms";
import { LOCALES, SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";

// Same sources and refresh interval as the sitemap. A failed fetch rejects the
// whole index, so a partial one is never cached.
const index = unstable_cache(
  async () => {
    const editions = await Promise.all(
      LOCALES.map(async (lang) => {
        const courses = (await getCatalog(lang)).published.filter(
          (course) => course.lang === lang,
        );
        const outlines = await Promise.all(
          courses.map((course) => getOutline(course.path, lang)),
        );
        return courses.map(
          (course, i): LlmsEdition => ({
            lang,
            course,
            chapters: outlines[i].filter(
              (chapter) =>
                chapter.lang === lang && chapter.status === "published",
            ),
          }),
        );
      }),
    );
    // Chinese first: it is the original language of most courses.
    const order = (lang: string) => (lang === "zh" ? 0 : 1);
    return renderLlms(
      SITE_URL,
      editions.flat().sort((a, b) => order(a.lang) - order(b.lang)),
    );
  },
  ["published-course-llms"],
  { revalidate: 300 },
);

export async function GET() {
  return new Response(await index(), {
    headers: {
      "Cache-Control": "public, max-age=300",
      "Content-Type": "text/plain; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
