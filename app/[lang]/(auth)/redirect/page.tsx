"use client";

import { useEffect } from "react";

export default function RedirectPage() {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    window.history.replaceState(null, "", window.location.pathname);
    if (window.opener && params.has("state")) {
      window.opener.postMessage(
        {
          type: "github-oauth",
          state: params.get("state"),
          code: params.get("code"),
        },
        window.location.origin,
      );
    }
  }, []);
  return <p>GitHub · WTF Academy</p>;
}
