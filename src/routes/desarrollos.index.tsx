import { PageHero } from "@/components/wireframe/PageHero";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useRef, useState } from "react";
import {
  BtnPH,
  ImagePH,
  SectionBand,
  SectionHeader,
} from "@/components/wireframe/primitives";
import { AgendaCita } from "@/components/wireframe/AgendaCita";
import { useSiteContent } from "@/lib/site-content";
import { fetchDesarrollosPublicados, useDesarrollos } from "@/lib/catalogos";
import { DESARROLLO_DEMO, textoPrecioDesde, type Desarrollo } from "@/content/fichas";
import { precioANumero } from "@/lib/precio";

function sanitizeImg(url: string | null | undefined): string | undefined {
  if (!url) return undefined;
  if (url.includes("/__l5e/assets-v1/")) return undefined;
  if (url.startsWith("/src/assets/")) return undefined;
  return url;
}

export const Route = createFileRoute("/desarrollos/")({
  loader: async () => ({ desarrollos: await fetchDesarrollosPublicados().catch(() => []) }),
  head: () => ({
    meta: [
      { title: "Desarrollos — Roche Realtors" },
      { name: "description", content: "Vitrina curada de desarrollos inmobiliarios en Yucatán." },
      { property: "og:title", content: "Desarrollos — Roche Realtors" },
      { property: "og:description", content: "Desarrollos seleccionados y curados en Yucatán." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Desarrollos,
});

type Ficha = {
  id: string;
  nombre: string;
  categoria: string;
  zona: string;
  productos: string;
  precio: string;
  imagen?: string;
};

function DevCard({ f }: { f: Ficha }) {
  return (
    <Link
      to="/desarrollos/$id"
      params={{ id: f.id }}
      className="group block overflow-hidden rounded-3xl border border-border bg-card transition-all duration-300 hover:border-gold-soft/50 hover:-translate-y-1 hover:shadow-[0_24px_60px_-30px_oklch(0_0_0/0.35)]"
    >
      {f.imagen ? (
        <img
          src={f.imagen}
          alt={f.nombre}
          className="w-full object-cover"
          style={{ aspectRatio: "16 / 9" }}
          loading="lazy"
        />
      ) : (
        <ImagePH label="Imagen desarrollo" aspect="16 / 9" />
      )}
      <div className="p-5 space-y-2">
        <h3 className="text-lg font-semibold text-foreground">{f.nombre}</h3>
        <div className="text-[11px] uppercase tracking-[0.22em] text-gold-soft">{f.categoria}</div>
        <div className="text-xs text-muted-foreground">{f.zona}</div>
        <div className="text-xs text-muted-foreground">{f.productos}</div>
        {f.precio && (
          <div className="flex flex-wrap gap-2 text-[11px] text-muted-foreground pt-1">
            <span>Desde {f.precio}</span>
          </div>
        )}
        <div className="pt-3">
          <BtnPH label="Ver desarrollo" variant="outline" size="sm" />
        </div>
      </div>
    </Link>
  );
}

const PLACEHOLDERS: Ficha[] = [1, 2, 3, 4, 5, 6].map((i) => ({
  id: String(i),
  nombre: "Nombre del desarrollo",
  categoria: ["Residencial", "Comercial", "Mixto", "Industrial"][i % 4],
  zona: "Zona / Municipio",
  productos: "Lotes · Casas · Departamentos",
  precio: "$000,000 MXN",
}));

function Desarrollos() {
  const c = useSiteContent("desarrollos");
  const { desarrollos: desarrollosSSR } = Route.useLoaderData();
  const filas = useDesarrollos({ initialData: desarrollosSSR });
  const [showList, setShowList] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  const fichas: Ficha[] =
    filas.length > 0
      ? filas
          .map((f) => {
            const d: Desarrollo = {
              ...DESARROLLO_DEMO,
              ...(f.data as Partial<Desarrollo>),
              nombre: f.nombre,
            };
            return {
              id: f.slug,
              nombre: d.nombre,
              categoria: d.tipoDesarrollo,
              zona: d.ubicacion,
              productos: d.ofertas.map((o) => o.tipo).join(" · "),
              precio: textoPrecioDesde(d.desde),
              imagen: sanitizeImg(d.imagen),
            };
          })
          .sort((a, b) => precioANumero(a.precio) - precioANumero(b.precio))
      : PLACEHOLDERS;

  return (
    <>
      <PageHero
        image={c.portada.imagen}
        alt={c.portada.imagenAlt}
        eyebrow={c.portada.eyebrow}
        title={c.portada.titulo}
        subtitle={c.portada.subtitulo}
      />

      <SectionBand>
        <div className="max-w-3xl mx-auto text-center">
          <div>
            <button
              onClick={() => {
                setShowList(true);
                requestAnimationFrame(() =>
                  listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
                );
              }}
            >
              <BtnPH label={c.portada.textoBoton} size="lg" />
            </button>
          </div>
        </div>
      </SectionBand>

      {/* Nivel 2 — Listado */}
      {showList && (
        <div ref={listRef}>
          <SectionBand bg="gray">
            <SectionHeader title={c.portada.tituloListado} />
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {fichas.map((f) => (
                <DevCard key={f.id} f={f} />
              ))}
            </div>
          </SectionBand>
        </div>
      )}

      {/* Catálogo completo para buscadores: visualmente oculto (el listado de
          verdad solo aparece tras pulsar "Ver desarrollos"), pero con
          enlaces reales en el HTML del servidor a cada desarrollo publicado.
          Va después del listado visible para no competir con él por los
          enlaces. */}
      {filas.length > 0 && (
        <nav aria-label="Catálogo completo de desarrollos" className="sr-only">
          <ul>
            {fichas.map((f) => (
              <li key={f.id}>
                <Link to="/desarrollos/$id" params={{ id: f.id }}>
                  {f.nombre}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}

      <AgendaCita />
    </>
  );
}
