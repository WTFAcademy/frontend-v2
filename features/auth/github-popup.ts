export function githubPopup(signal: AbortSignal) {
  const state = crypto.randomUUID();
  const origin = window.location.origin;
  const url = new URL("https://github.com/login/oauth/authorize");
  url.search = new URLSearchParams({
    client_id: process.env.NEXT_PUBLIC_GITHUB_CLIENT_ID || "",
    redirect_uri: origin + "/redirect",
    scope: "read:user user:email",
    state,
  }).toString();
  const popup = window.open(url.toString(), "_blank", "width=600,height=600");
  if (!popup)
    return Promise.reject(new Error("GitHub sign-in window was blocked"));
  return new Promise<string>((resolve, reject) => {
    function cleanup() {
      window.removeEventListener("message", message);
      signal.removeEventListener("abort", cancel);
      clearInterval(poll);
      clearTimeout(timeout);
      popup?.close();
    }
    function cancel() {
      cleanup();
      reject(new Error("GitHub sign-in was cancelled"));
    }
    function message(event: MessageEvent) {
      if (
        event.origin !== origin ||
        event.source !== popup ||
        event.data?.type !== "github-oauth" ||
        event.data.state !== state
      )
        return;
      cleanup();
      if (typeof event.data.code !== "string" || !event.data.code) {
        reject(new Error("GitHub authorization was declined"));
        return;
      }
      resolve(event.data.code);
    }
    const poll = window.setInterval(() => {
      if (popup.closed) cancel();
    }, 400);
    const timeout = window.setTimeout(cancel, 300_000);
    window.addEventListener("message", message);
    signal.addEventListener("abort", cancel, { once: true });
  });
}
