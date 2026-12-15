// Any origin works here: the path is resolved against it only to see where a
// browser would end up.
const BASE = "https://uphotox.invalid";

// Browsers drop tabs and line breaks from URLs, so "/\t/evil.com" would
// become "//evil.com" (another site); backslashes count as slashes.
// biome-ignore lint/suspicious/noControlCharactersInRegex: control characters are exactly what this removes
const UNSAFE = /[\u0000-\u001f\u007f\\]/;

/**
 * Only allow same-origin relative paths as post-auth redirects, so `?next=`
 * can't be used as an open redirect. Returns the path as the browser would
 * read it, or `fallback`.
 */
export const safeRedirectPath = (
  path: string | null | undefined,
  fallback = "/"
) => {
  if (!path?.startsWith("/") || UNSAFE.test(path)) {
    return fallback;
  }

  let url: URL;

  try {
    url = new URL(path, BASE);
  } catch {
    return fallback;
  }

  // "/.//evil.com" stays on the origin but normalises to "//evil.com",
  // which is another site again once it is used as a redirect.
  if (url.origin !== BASE || url.pathname.startsWith("//")) {
    return fallback;
  }

  return `${url.pathname}${url.search}${url.hash}`;
};
