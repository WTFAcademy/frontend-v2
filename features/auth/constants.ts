type CookieReader = { get(name: string): { value: string } | undefined };

export function readerCredential(cookies: CookieReader) {
  const active = cookies.get("__Host-wtf_current");
  if (active) {
    if (!/^s2\.[0-9a-f]{32}$/.test(active.value)) return;
    const token = cookies.get("__Host-wtf_credential_" + active.value)?.value;
    if (token) return { token, session: active.value };
    return;
  }
  const token = cookies.get("__Host-wtf_session")?.value;
  if (token) return { token, session: undefined };
}
