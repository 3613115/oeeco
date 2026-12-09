export const siteUrl = normalizeSiteUrl(process.env.NEXT_PUBLIC_SITE_URL || "https://oeeco.com");

export const siteName = "oeeco";

export const siteTitle = "OEECO Arcade | Free Browser Games";

export const siteDescription =
  "Discover and play free browser games on OEECO. Explore new releases, find your next game and jump back into your last session.";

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
