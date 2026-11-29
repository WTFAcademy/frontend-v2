import { readerCredential } from "@/features/auth/constants";
import axios from "axios";

export type TResponse<T> = { data: T; code: number; msg: string };
export type TListResponse<T> = TResponse<{ list: T }>;
export const request = axios.create({ baseURL: process.env.NEXT_PUBLIC_API_URL });

request.interceptors.request.use((config) => {
  const url = config.url || "";
  if (/^(?:[a-z][a-z\d+.-]*:|\/\/)|\\/i.test(url)) throw Error("Expected an Academy API path");
  const path = url.split("?")[0].replace(/^\//, "");
  const publicRead = config.method === "get" && /^(courses|category|stats(?:\/contributors)?)$/.test(path);
  const readerGet = config.method === "get" && path.startsWith("course/");
  let locale: string | undefined;
  if (typeof window !== "undefined") {
    locale = window.location.pathname.split("/")[1];
    const member = !!document.documentElement.dataset.academySession;
    if (!publicRead && !(readerGet && !member)) {
      config.baseURL = "/api/academy";
      config.headers.set("X-Academy-Browser", "1");
    }
  } else {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { cookies, headers } = require("next/headers");
    locale = headers().get("x-current-lang") || cookies().get("NEXT_LOCALE")?.value;
    const token = readerCredential(cookies())?.token;
    if (token && !publicRead) config.headers.Authorization = "Bearer " + token;
    config.maxRedirects = 0;
  }
  if (!config.headers.has("Language") && (locale === "en" || locale === "zh"))
    config.headers.set("Language", locale);
  return config;
});
export default request;
