import { LOCAL_STORAGE_TOKEN_KEY } from "@/features/auth/constants";
import axios from "axios";

export type TResponse<T> = { data: T; code: number; msg: string };
export type TListResponse<T> = TResponse<{ list: T }>;
export const request = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
});

request.interceptors.request.use((config) => {
  let locale: string | undefined, token: string | undefined;
  if (typeof window !== "undefined") {
    const cookie = (name: string) =>
      document.cookie
        .split(/;\s*/)
        .find((row) => row.startsWith(name + "="))
        ?.slice(name.length + 1);
    const routeLang = window.location.pathname.split("/")[1];
    locale = ["zh", "en"].includes(routeLang)
      ? routeLang
      : cookie("NEXT_LOCALE");
    token = cookie(LOCAL_STORAGE_TOKEN_KEY);
  } else {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { cookies, headers } = require("next/headers");
    locale =
      headers().get("x-current-lang") || cookies().get("NEXT_LOCALE")?.value;
    token = cookies().get(LOCAL_STORAGE_TOKEN_KEY)?.value;
  }
  if (!config.headers.get("Language") && locale)
    config.headers.set("Language", locale);
  config.headers.Authorization = token ? `Bearer ${token}` : undefined;
  return config;
});
export default request;
