import type { APIRoute, GetStaticPaths } from "astro";
import { SITE } from "../../../config";
import { getPublishedNotes, noteSlug } from "../../../lib/notes";
import { renderOgImage } from "../../../lib/og/render";

export const prerender = true;

export const getStaticPaths = (async () => {
  const entries = await getPublishedNotes("es");
  return entries.map((entry) => ({
    params: { slug: noteSlug(entry) },
    props: { title: entry.data.title },
  }));
}) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ params, props }) => {
  const body = await renderOgImage({ seed: `es/${params.slug}`, title: props.title, brand: SITE.name });
  return new Response(new Uint8Array(body), { headers: { "Content-Type": "image/png" } });
};
