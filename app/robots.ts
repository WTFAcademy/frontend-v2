import type { MetadataRoute } from "next";
import { headers } from "next/headers";

export default function robots(): MetadataRoute.Robots {
  const host = headers().get("host")?.split(":")[0].toLowerCase();
  const publicSite = host === "wtf.academy" || host === "www.wtf.academy";
  return {
    rules: publicSite
      ? {
          userAgent: "*",
          allow: "/",
          disallow: [
            "/zh/personal",
            "/en/personal",
            "/zh/settings",
            "/en/settings",
          ],
        }
      : { userAgent: "*", disallow: "/" },
  };
}
