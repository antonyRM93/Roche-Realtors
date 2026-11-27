import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  ARTICULOS,
  ESTILO_DE_VIDA,
  VIDEOS_TERMOMETRO,
  type Articulo,
  type Bloque,
  type RecursoEstiloVida,
  type VideoTermometro,
} from "@/content/textos";
import {
  DESARROLLO_DEMO,
  PROPIEDADES_DEMO,
  type Desarrollo,
  type Propiedad,
} from "@/content/fichas";

/**
 * Lectura pública de los catálogos administrables (artículos, videos,
 * tarjetas de estilo de vida, propiedades y desarrollos).
 * Mientras la base de datos no responde, se usan los valores iniciales del
 * sitio para que la página no cambie durante la carga.
 */

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** Convierte 2026-07-27 en "27 jul 2026". */
export function fechaES(iso?: string | null): string {
  if (!iso) return "";
  const [a, m, d] = iso.split("-").map(Number);
  if (!a || !m || !d) return "";
  return `${d} ${MESES[m - 1]} ${a}`;
}

const CATEGORIA_PUBLICA: Record<string, string> = {
  noticias: "Noticias",
  ley: "Ley y normatividad",
};

/** Devuelve undefined para URLs que solo existen en dev o en el CDN legacy de Lovable. */
function sanitizeImg(url: string | null | undefined): string | undefined {
  if (!url) return undefined;
  if (url.includes("/__l5e/assets-v1/")) return undefined;
  if (url.startsWith("/src/assets/")) return undefined;
  return url;
}

function textoABloques(texto?: string): Bloque[] {
  if (!texto) return [];
  return texto
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => (p.startsWith("## ") ? { h: p.slice(3).trim() } : { p }));
}

type FilaArticulo = {
  slug: string;
  titulo: string;
  categoria: string;
  fecha: string | null;
  data: Record<string, unknown>;
};

export function aArticulo(f: FilaArticulo): Articulo & { fecha?: string } {
  const d = f.data ?? {};
  return {
    slug: f.slug,
    categoria: CATEGORIA_PUBLICA[f.categoria] ?? f.categoria,
    titulo: f.titulo,
    entradilla: String(d['entradilla'] ?? d['resumen'] ?? ""),
    imagen: sanitizeImg(d['imagen'] as string),
    bloques: (d['bloques'] as Bloque[]) ?? textoABloques(d['cuerpo'] as string),
    referencias: d['referencias'] as string[] | undefined,
    fecha: f.fecha ? fechaES(f.fecha) : "",
  };
}

export function useArticulos(): (Articulo & { fecha?: string })[] {
  const { data } = useQuery({
    queryKey: ["pub", "articulos"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("articulos")
        .select("slug,titulo,categoria,fecha,data")
        .eq("estado", "publicado")
        .eq("archivado", false)
        .order("orden");
      if (error) throw error;
      return (data ?? []) as unknown as FilaArticulo[];
    },
    staleTime:
      typeof window !== "undefined" && (window as unknown as Record<string, unknown>).__E2E_TEST
        ? 0
        : 30_000,
  });
  if (!data || data.length === 0) return ARTICULOS;
  return data.map(aArticulo);
}

/**
 * Lectura de un artículo por slug, usable desde el `loader` de la ruta
 * `/recursos/$slug` (que corre en el servidor), para que el título y la
 * descripción de la ficha lleguen con el dato real en el HTML.
 */
export async function fetchArticuloPorSlug(slug: string): Promise<FilaArticulo | null> {
  const { data, error } = await supabase
    .from("articulos")
    .select("slug,titulo,categoria,fecha,data")
    .eq("slug", slug)
    .eq("estado", "publicado")
    .eq("archivado", false)
    .maybeSingle();
  if (error) throw error;
  return (data ?? null) as unknown as FilaArticulo | null;
}

/**
 * `categoriaClave` filtra por la clave interna de la categoría (p. ej.
 * "noticias", "ley" — las mismas que `CATEGORIA_PUBLICA`), no por el nombre
 * visible. Sin ella, trae los más recientes de cualquier categoría.
 */
export function useArticulosRecientes(
  limit = 3,
  categoriaClave?: string,
): (Articulo & { fecha?: string })[] {
  const { data } = useQuery({
    queryKey: ["pub", "articulos-recientes", limit, categoriaClave],
    queryFn: async () => {
      let query = supabase
        .from("articulos")
        .select("slug,titulo,categoria,fecha,data")
        .eq("estado", "publicado")
        .eq("archivado", false);
      if (categoriaClave) query = query.eq("categoria", categoriaClave);
      const { data, error } = await query
        .order("fecha", { ascending: false, nullsFirst: false })
        .limit(limit);
      if (error) throw error;
      return (data ?? []) as unknown as FilaArticulo[];
    },
    staleTime:
      typeof window !== "undefined" && (window as unknown as Record<string, unknown>).__E2E_TEST
        ? 0
        : 30_000,
  });
  const base = categoriaClave
    ? ARTICULOS.filter((a) => a.categoria === CATEGORIA_PUBLICA[categoriaClave])
    : ARTICULOS;
  if (!data || data.length === 0) return base.slice(0, limit);
  return data.map(aArticulo);
}

export function useVideos(): VideoTermometro[] {
  const { data } = useQuery({
    queryKey: ["pub", "videos"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("videos")
        .select("youtube_id,titulo,duracion,fecha,orden")
        .eq("archivado", false)
        .order("fecha", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
    staleTime:
      typeof window !== "undefined" && (window as unknown as Record<string, unknown>).__E2E_TEST
        ? 0
        : 30_000,
  });
  if (!data || data.length === 0) return VIDEOS_TERMOMETRO;
  return data.map((v) => ({
    id: v.youtube_id,
    titulo: v.titulo,
    url: `https://www.youtube.com/watch?v=${v.youtube_id}`,
    duracion: v.duracion ?? "",
    fecha: fechaES(v.fecha),
  }));
}

export function useEstiloVida(): RecursoEstiloVida[] {
  const { data } = useQuery({
    queryKey: ["pub", "estilo_vida"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("estilo_vida")
        .select("id,titulo,texto,url,fuente,imagen,orden")
        .eq("archivado", false)
        .order("orden");
      if (error) throw error;
      return data ?? [];
    },
    staleTime:
      typeof window !== "undefined" && (window as unknown as Record<string, unknown>).__E2E_TEST
        ? 0
        : 30_000,
  });
  if (!data || data.length === 0) return ESTILO_DE_VIDA;
  return data.map((r) => ({
    id: r.id,
    titulo: r.titulo,
    texto: r.texto ?? "",
    url: r.url,
    fuente: r.fuente ?? "",
    imagen: sanitizeImg(r.imagen) ?? "",
  }));
}

/** El recurso de Estilo de vida agregado más recientemente (para el Home). */
export function useEstiloVidaReciente(): RecursoEstiloVida | undefined {
  const { data } = useQuery({
    queryKey: ["pub", "estilo_vida_reciente"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("estilo_vida")
        .select("id,titulo,texto,url,fuente,imagen,created_at")
        .eq("archivado", false)
        .order("created_at", { ascending: false })
        .limit(1);
      if (error) throw error;
      return data ?? [];
    },
    staleTime:
      typeof window !== "undefined" && (window as unknown as Record<string, unknown>).__E2E_TEST
        ? 0
        : 30_000,
  });
  if (!data || data.length === 0) return ESTILO_DE_VIDA[0];
  const r = data[0];
  return {
    id: r.id,
    titulo: r.titulo,
    texto: r.texto ?? "",
    url: r.url,
    fuente: r.fuente ?? "",
    imagen: sanitizeImg(r.imagen) ?? "",
  };
}

export type FilaPropiedad = {
  id: string;
  slug: string;
  nombre: string;
  categoria: string;
  destacada: boolean;
  orden_destacada: number;
  data: Record<string, unknown>;
};

/**
 * Lectura de todas las propiedades publicadas, usable tanto desde el hook
 * público como desde el `loader` de una ruta de listado (que corre en el
 * servidor), para que las tarjetas y sus enlaces lleguen ya armados en el
 * HTML en vez de depender de que el navegador las vuelva a pedir.
 */
export async function fetchPropiedadesPublicadas(): Promise<FilaPropiedad[]> {
  const { data, error } = await supabase
    .from("propiedades")
    .select("id,slug,nombre,categoria,destacada,orden_destacada,data")
    .eq("estado", "publicada")
    .eq("archivada", false)
    .order("orden");
  if (error) throw error;
  return (data ?? []) as unknown as FilaPropiedad[];
}

export function usePropiedades(
  categoria?: string,
  opciones?: { initialData?: FilaPropiedad[] },
): FilaPropiedad[] {
  const { data } = useQuery({
    queryKey: ["pub", "propiedades"],
    queryFn: fetchPropiedadesPublicadas,
    initialData: opciones?.initialData,
    staleTime:
      typeof window !== "undefined" && (window as unknown as Record<string, unknown>).__E2E_TEST
        ? 0
        : 30_000,
  });
  const filas = data ?? [];
  return categoria ? filas.filter((p) => p.categoria === categoria) : filas;
}

/**
 * Lectura de una propiedad por slug, usable tanto desde el hook público como
 * desde el `loader` de la ruta (que corre en el servidor), para que la ficha
 * llegue con el dato real en el HTML en lugar de la plantilla vacía.
 * `preview: true` omite los filtros de publicación (estado/archivada) para que
 * el admin pueda ver cómo se vería una propiedad sin publicar todavía.
 */
export async function fetchPropiedadPorSlug(
  slug: string,
  opciones?: { preview?: boolean },
): Promise<FilaPropiedad | null> {
  const preview = opciones?.preview ?? false;
  let query = supabase
    .from("propiedades")
    .select("id,slug,nombre,categoria,destacada,data")
    .eq("slug", slug);
  if (!preview) {
    query = query.eq("estado", "publicada").eq("archivada", false);
  }
  const { data, error } = await query.maybeSingle();
  if (error) throw error;
  return (data ?? null) as unknown as FilaPropiedad | null;
}

export function usePropiedad(
  slug: string,
  opciones?: { preview?: boolean; initialData?: FilaPropiedad | null },
): FilaPropiedad | null {
  const preview = opciones?.preview ?? false;
  const { data } = useQuery({
    queryKey: ["pub", "propiedad", slug, preview],
    queryFn: () => fetchPropiedadPorSlug(slug, { preview }),
    initialData: opciones?.initialData,
    staleTime:
      typeof window !== "undefined" && (window as unknown as Record<string, unknown>).__E2E_TEST
        ? 0
        : 30_000,
  });
  return data ?? null;
}

/** Arma la ficha completa para mostrar: plantilla base por categoría + datos guardados. */
export function armarPropiedad(fila: FilaPropiedad | null): Propiedad {
  if (!fila) return PROPIEDADES_DEMO["casa"]!;
  const base = PROPIEDADES_DEMO[fila.categoria] ?? PROPIEDADES_DEMO["casa"]!;
  return { ...base, ...(fila.data as Partial<Propiedad>), nombre: fila.nombre } as Propiedad;
}

export type FilaDesarrollo = {
  id: string;
  slug: string;
  nombre: string;
  destacado: boolean;
  orden_destacada: number;
  data: Record<string, unknown>;
};

/**
 * Lectura de todos los desarrollos publicados, usable tanto desde el hook
 * público como desde el `loader` de una ruta de listado (que corre en el
 * servidor), por la misma razón que `fetchPropiedadesPublicadas`.
 */
export async function fetchDesarrollosPublicados(): Promise<FilaDesarrollo[]> {
  const { data, error } = await supabase
    .from("desarrollos")
    .select("id,slug,nombre,destacado,orden_destacada,data")
    .eq("estado", "publicado")
    .eq("archivado", false)
    .order("orden");
  if (error) throw error;
  return (data ?? []) as unknown as FilaDesarrollo[];
}

export function useDesarrollos(opciones?: { initialData?: FilaDesarrollo[] }): FilaDesarrollo[] {
  const { data } = useQuery({
    queryKey: ["pub", "desarrollos"],
    queryFn: fetchDesarrollosPublicados,
    initialData: opciones?.initialData,
    staleTime:
      typeof window !== "undefined" && (window as unknown as Record<string, unknown>).__E2E_TEST
        ? 0
        : 30_000,
  });
  return data ?? [];
}

/**
 * Lectura de un desarrollo por slug, usable tanto desde el hook público como
 * desde el `loader` de la ruta (que corre en el servidor).
 * `preview: true` omite los filtros de publicación (estado/archivado) para que
 * el admin pueda ver cómo se vería un desarrollo sin publicar todavía.
 */
export async function fetchDesarrolloPorSlug(
  slug: string,
  opciones?: { preview?: boolean },
): Promise<FilaDesarrollo | null> {
  const preview = opciones?.preview ?? false;
  let query = supabase
    .from("desarrollos")
    .select("id,slug,nombre,destacado,data")
    .eq("slug", slug);
  if (!preview) {
    query = query.eq("estado", "publicado").eq("archivado", false);
  }
  const { data, error } = await query.maybeSingle();
  if (error) throw error;
  return (data ?? null) as unknown as FilaDesarrollo | null;
}

export function useDesarrollo(
  slug: string,
  opciones?: { preview?: boolean; initialData?: FilaDesarrollo | null },
): FilaDesarrollo | null {
  const preview = opciones?.preview ?? false;
  const { data } = useQuery({
    queryKey: ["pub", "desarrollo", slug, preview],
    queryFn: () => fetchDesarrolloPorSlug(slug, { preview }),
    initialData: opciones?.initialData,
    staleTime:
      typeof window !== "undefined" && (window as unknown as Record<string, unknown>).__E2E_TEST
        ? 0
        : 30_000,
  });
  return data ?? null;
}

/** Arma el micrositio completo para mostrar: plantilla base + datos guardados. */
export function armarDesarrollo(fila: FilaDesarrollo | null): Desarrollo {
  if (!fila) return DESARROLLO_DEMO;
  return { ...DESARROLLO_DEMO, ...(fila.data as Partial<Desarrollo>), nombre: fila.nombre } as Desarrollo;
}
