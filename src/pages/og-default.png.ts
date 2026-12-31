import type { APIRoute } from "astro";
import { SITE } from "../config";
import { renderOgImage } from "../lib/og/render";

export const prerender = true;

export const GET: APIRoute = async () => {
  const body = await renderOgImage({ seed: "og-default", title: `${SITE.name} — ${SITE.title}`, brand: "marianoguillaume.com" });
  return new Response(new Uint8Array(body), { headers: { "Content-Type": "image/png" } });
};
