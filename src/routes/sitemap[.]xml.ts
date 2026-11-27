import { createFileRoute } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { SITE_URL } from "@/lib/site-url";

const PAGINAS_FIJAS = [
  "/",
  "/propiedades",
  "/desarrollos",
  "/empresa",
  "/por-que-yucatan",
  "/inteligencia-de-mercado",
  "/recursos",
  "/contacto",
];

function loc(path: string): string {
  return `  <url><loc>${SITE_URL}${path}</loc></url>`;
}

/** Slugs publicados de las tablas administrables. Si Supabase no responde, el
 * sitemap sale solo con las páginas fijas en lugar de fallar por completo. */
async function slugsPublicados(): Promise<{
  propiedades: string[];
  desarrollos: string[];
  articulos: string[];
}> {
  try {
    const [propiedades, desarrollos, articulos] = await Promise.all([
      supabase.from("propiedades").select("slug").eq("estado", "publicada").eq("archivada", false),
      supabase.from("desarrollos").select("slug").eq("estado", "publicado").eq("archivado", false),
      supabase.from("articulos").select("slug").eq("estado", "publicado").eq("archivado", false),
    ]);
    return {
      propiedades: (propiedades.data ?? []).map((r) => r.slug),
      desarrollos: (desarrollos.data ?? []).map((r) => r.slug),
      articulos: (articulos.data ?? []).map((r) => r.slug),
    };
  } catch {
    return { propiedades: [], desarrollos: [], articulos: [] };
  }
}

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const { propiedades, desarrollos, articulos } = await slugsPublicados();

        const urls = [
          ...PAGINAS_FIJAS.map(loc),
          ...propiedades.map((slug) => loc(`/propiedades/${slug}`)),
          ...desarrollos.map((slug) => loc(`/desarrollos/${slug}`)),
          ...articulos.map((slug) => loc(`/recursos/${slug}`)),
        ];

        const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;

        return new Response(xml, {
          headers: { "Content-Type": "application/xml; charset=utf-8" },
        });
      },
    },
  },
});
