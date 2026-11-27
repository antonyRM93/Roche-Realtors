import { SITE_URL } from "./site-url";
import { precioANumero } from "./precio";

/**
 * Helpers para generar bloques `<script type="application/ld+json">` (schema.org)
 * desde los `head()` de las rutas. Cada función arma un objeto JSON-LD a partir
 * de datos ya reales (CMS/Supabase) — ninguna inventa campos que el sitio no
 * tenga: cuando el dato no existe, la propiedad se omite en vez de fabricarse.
 */

type JsonLd = Record<string, unknown>;
type ScriptEntry = { type: string; children: string };

/** Envuelve un objeto JSON-LD como entrada para `head().scripts`. */
export function ldScript(obj: JsonLd): ScriptEntry {
  return { type: "application/ld+json", children: JSON.stringify(obj) };
}

/** Antepone `SITE_URL` solo si el valor no es ya un URL absoluto (p. ej. de Supabase Storage). */
export function absoluteUrl(url?: string | null): string | undefined {
  if (!url) return undefined;
  return /^https?:\/\//.test(url) ? url : `${SITE_URL}${url}`;
}

export const ORGANIZATION_ID = `${SITE_URL}/#organization`;
export const ROGER_ROCHE_ID = `${SITE_URL}/empresa#roger-roche`;

/**
 * Un URL cuenta como "real" solo si, además del dominio, tiene una ruta/handle.
 * De paso quita parámetros de idioma/sesión (p. ej. `locale` de Facebook) que
 * no aportan nada a un `sameAs` y varían según cómo se copió el enlace.
 */
function urlConHandle(url: string | undefined | null): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (!u.pathname.replace(/\/+$/, "")) return null;
    u.searchParams.delete("locale");
    return u.toString();
  } catch {
    return null;
  }
}

const DIA_A_ABREVIATURA: Record<string, string> = {
  lun: "Mo",
  mar: "Tu",
  mie: "We",
  mié: "We",
  jue: "Th",
  vie: "Fr",
  sab: "Sa",
  sáb: "Sa",
  dom: "Su",
};

/**
 * Convierte un horario en texto libre del CMS (p. ej. "Lun–Vie · 9:00–18:00")
 * al formato de rango que exige `openingHours` de schema.org
 * ("Mo-Fr 09:00-18:00"). Si el texto no coincide con el patrón esperado,
 * devuelve `undefined` en vez de inventar un horario.
 */
export function openingHoursValido(horario: string): string | undefined {
  const m = horario.match(
    /^(\p{L}+)\s*[–-]\s*(\p{L}+)\s*(?:[·|])?\s*(\d{1,2}):(\d{2})\s*[–-]\s*(\d{1,2}):(\d{2})$/u,
  );
  if (!m) return undefined;
  const [, diaIni, diaFin, h1, m1, h2, m2] = m;
  const d1 = DIA_A_ABREVIATURA[diaIni.toLowerCase()];
  const d2 = DIA_A_ABREVIATURA[diaFin.toLowerCase()];
  if (!d1 || !d2) return undefined;
  const pad = (s: string) => s.padStart(2, "0");
  return `${d1}-${d2} ${pad(h1)}:${m1}-${pad(h2)}:${m2}`;
}

/**
 * `RealEstateAgent` sitewide. Diferencia a "Roche Realtors Yucatán" de otras
 * empresas con nombre similar (p. ej. Roche Realty Group, New Hampshire) con
 * dirección, teléfono y redes reales — nunca con datos inventados: si una red
 * social no tiene un handle real (URL genérica de CMS sin editar), se omite.
 */
export function organizationSchema(opts: {
  direccion: string;
  telefono: string;
  email: string;
  horario: string;
  redes: { instagram?: string; facebook?: string; youtube?: string; linkedin?: string };
  logoUrl: string;
  imageUrl: string;
}): JsonLd {
  const sameAs = [opts.redes.instagram, opts.redes.facebook, opts.redes.youtube, opts.redes.linkedin]
    .map(urlConHandle)
    .filter((u): u is string => u !== null);
  const openingHours = openingHoursValido(opts.horario);
  return {
    "@context": "https://schema.org",
    "@type": "RealEstateAgent",
    "@id": ORGANIZATION_ID,
    name: "Roche Realtors Yucatán",
    alternateName: "Roche Realtors",
    url: SITE_URL,
    logo: opts.logoUrl,
    image: opts.imageUrl,
    address: opts.direccion,
    areaServed: "Mérida y Yucatán, México",
    telephone: opts.telefono,
    email: opts.email,
    ...(openingHours ? { openingHours } : {}),
    ...(sameAs.length > 0 ? { sameAs } : {}),
  };
}

/** `Person` de Roger Roche, con referencia a la organización (`worksFor`). */
export function personSchema(opts: { nombre: string; cargo: string; bio: string; fotoUrl?: string }): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    "@id": ROGER_ROCHE_ID,
    name: opts.nombre,
    jobTitle: opts.cargo,
    description: opts.bio,
    url: `${SITE_URL}/empresa`,
    worksFor: { "@id": ORGANIZATION_ID },
    ...(opts.fotoUrl ? { image: opts.fotoUrl } : {}),
  };
}

/** `BreadcrumbList`: reusa las mismas etiquetas que ya recibe `<Breadcrumb>`. */
export function breadcrumbSchema(items: { name: string; path?: string }[]): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      ...(item.path ? { item: `${SITE_URL}${item.path}` } : {}),
    })),
  };
}

/** `FAQPage` a partir de pares pregunta/respuesta ya existentes en el sitio. */
export function faqPageSchema(items: { q: string; a: string }[]): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
}

/** `Article` para /recursos/$slug. `fechaIso` es la fecha cruda de la BD (YYYY-MM-DD). */
export function articleSchema(opts: {
  titulo: string;
  descripcion: string;
  slug: string;
  fechaIso?: string | null;
  imagenUrl?: string;
}): JsonLd {
  const url = `${SITE_URL}/recursos/${opts.slug}`;
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: opts.titulo,
    description: opts.descripcion,
    url,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    author: { "@id": ROGER_ROCHE_ID },
    publisher: { "@id": ORGANIZATION_ID },
    ...(opts.fechaIso ? { datePublished: opts.fechaIso } : {}),
    ...(opts.imagenUrl ? { image: opts.imagenUrl } : {}),
  };
}

/**
 * Extrae monto y moneda de un precio preformateado del sitio (p. ej.
 * "$8,950,000 MXN"), reusando el mismo parser que ya ordena las tarjetas de
 * /desarrollos por precio (`precioANumero`). Todos los precios del sitio
 * están en pesos mexicanos (el sufijo "MXN" está fijo en el código, nunca es
 * un dato administrable), así que `priceCurrency` siempre es "MXN". Si el
 * texto no trae un monto capturable, devuelve `null` en vez de inventarlo.
 */
export function precioDesdeTexto(texto?: string | null): { price: number; priceCurrency: "MXN" } | null {
  const n = precioANumero(texto ?? undefined);
  return Number.isFinite(n) ? { price: n, priceCurrency: "MXN" } : null;
}

/**
 * Esquema de listado para una ficha de propiedad o desarrollo.
 * `address` queda como texto libre (la ubicación capturada en el CMS no tiene
 * componentes separados de calle/código postal) y `availability` se omite
 * salvo que se pase un valor de `CATALOGOS.disponibilidadDesarrollo` ya
 * reconocido — un texto libre no garantiza que el estado real sea ese.
 */
export function listingSchema(opts: {
  nombre: string;
  descripcion: string;
  url: string;
  address?: string;
  images: string[];
  precio: { price: number; priceCurrency: "MXN" } | null;
  availability?: "https://schema.org/InStock" | "https://schema.org/SoldOut" | "https://schema.org/Reserved";
}): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: opts.nombre,
    description: opts.descripcion,
    url: opts.url,
    ...(opts.address ? { address: opts.address } : {}),
    ...(opts.images.length > 0 ? { image: opts.images } : {}),
    ...(opts.precio
      ? {
          offers: {
            "@type": "Offer",
            price: opts.precio.price,
            priceCurrency: opts.precio.priceCurrency,
            url: opts.url,
            ...(opts.availability ? { availability: opts.availability } : {}),
          },
        }
      : {}),
  };
}

/** Mapea `disponibilidad` de un Desarrollo (enum acotado) a `availability` de Offer. */
export function availabilityDesarrollo(
  disponibilidad: string,
): "https://schema.org/InStock" | "https://schema.org/SoldOut" | "https://schema.org/Reserved" | undefined {
  switch (disponibilidad) {
    case "Disponible":
      return "https://schema.org/InStock";
    case "Vendido":
    case "Rentado":
      return "https://schema.org/SoldOut";
    case "Apartado(a)":
      return "https://schema.org/Reserved";
    default:
      return undefined;
  }
}
