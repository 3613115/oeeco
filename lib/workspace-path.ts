const destinations = new Set([
  "/account",
  "/admin",
  "/creator",
  "/creator/profile",
  "/creator/submissions",
  "/upload",
]);
export function workspacePath(value: string | null): string {
  if (!value) return "/account";
  const base = "https://oeeco.com";
  try {
    const url = new URL(value, base);
    if (url.origin !== base || !destinations.has(url.pathname))
      return "/account";
    const submitted = url.searchParams.get("submitted");
    const query =
      submitted && /^[a-f0-9-]{36}$/i.test(submitted)
        ? "?submitted=" + submitted
        : "";
    const fragment = /^#work-[a-f0-9-]{36}$/i.test(url.hash) ? url.hash : "";
    return url.pathname + query + fragment;
  } catch {
    return "/account";
  }
}
