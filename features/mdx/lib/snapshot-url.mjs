// A submitted chapter keeps the author's repository-relative links. Resolve
// them against the chapter's stored snapshot URL, as they resolve in the
// repository; "/x" means the package root. Links outside the snapshot, and
// chapters that do not come from a snapshot, are left untouched.
const snapshotRoot = /^https?:\/\/[^/?#]+\/v1\/material\/\d+\/[0-9a-f]{64}\//;
const githubRoot =
  /^https:\/\/raw\.githubusercontent\.com\/[\w.-]+\/[\w.-]+\/[a-f\d]{40}\//i;
/** @param {string} url @param {string} [source] */
export function resolveSnapshotUrl(url, source) {
  const root =
    source && (snapshotRoot.exec(source)?.[0] || githubRoot.exec(source)?.[0]);
  if (
    !root ||
    !url ||
    url.startsWith("#") ||
    url.startsWith("//") ||
    /^[a-z][a-z\d+.-]*:/i.test(url)
  )
    return url;
  try {
    const resolved = url.startsWith("/")
      ? new URL(url.slice(1), root)
      : new URL(url, source);
    return resolved.href.startsWith(root) ? resolved.href : url;
  } catch {
    return url;
  }
}
