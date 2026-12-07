import {
  localizedEdition,
  type EditionParams,
} from "@/features/course/api/published";
import { portableMarkdown } from "@/features/mdx/lib/portable-markdown";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: EditionParams },
) {
  const { chapter, path } = await localizedEdition(params, true);
  return new Response(portableMarkdown(chapter.content, chapter.content_url), {
    headers: {
      "Cache-Control": "no-store",
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Language": chapter.lang,
      Link: `<${SITE_URL}/${chapter.lang}${path}>; rel="canonical"`,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
