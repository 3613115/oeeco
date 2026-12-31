export const siteUrl = normalizeSiteUrl(process.env.NEXT_PUBLIC_SITE_URL || "https://oeeco.com");

export const siteName = "oeeco";

export const siteTitle = "OEECO Arcade | Free Browser Games";

export const siteDescription =
  "Free browser games from OEECO and independent creators. Instant play, no downloads and no sign-up needed. Try mini golf, tower defense or multiplayer snake.";

export const defaultOgImage = "/assets/hopscape/cover.webp";

export const googleSiteVerification = process.env.GOOGLE_SITE_VERIFICATION || undefined;

export const googleAdSenseClient = "ca-pub-5608004759418063";

export function absoluteUrl(path = "/") {
  const nextPath = path.startsWith("/") ? path : `/${path}`;
  return `${siteUrl}${nextPath}`;
}

export function toAbsoluteUrl(url: string) {
  if (/^https?:\/\//i.test(url)) return url;
  return absoluteUrl(url);
}

function normalizeSiteUrl(url: string) {
  return url.replace(/\/+$/, "");
}
