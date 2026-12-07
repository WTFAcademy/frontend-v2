export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://www.wtf.academy"
).replace(/\/+$/, "");

export const LOCALES = ["en", "zh"] as const;

export type TLocale = (typeof LOCALES)[number];
