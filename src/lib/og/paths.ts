export function ogPath(lang: "en" | "es", slug: string): string {
  return lang === "es" ? `/og/es/${slug}.png` : `/og/${slug}.png`;
}
