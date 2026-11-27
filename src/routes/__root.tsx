import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import logo from "../assets/logo-navbar.png";
import heroImage from "../assets/roche-realtors-bienes-raices-yucatan-og.jpg";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { Header } from "../components/wireframe/Header";
import { Footer } from "../components/wireframe/Footer";
import { SITE_URL } from "../lib/site-url";
import { fetchContent, mergeContent, CONTENT_DEFAULTS } from "../lib/site-content";
import { absoluteUrl, ldScript, organizationSchema } from "../lib/schema";

const HERO_IMAGE_URL = absoluteUrl(heroImage)!;

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Página no encontrada</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          La página que busca no existe o cambió de dirección.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Volver al inicio
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: unknown; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(
      error instanceof Error ? error : new Error(String(error)),
      { boundary: "tanstack_root_error_component" },
    );
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          Esta página no cargó
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Algo salió mal de nuestro lado. Puede intentar de nuevo o volver al inicio.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Intentar de nuevo
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
          >
            Volver al inicio
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  loader: async () => {
    const contactoGuardado = await fetchContent("contacto").catch(() => null);
    return { contacto: mergeContent(CONTENT_DEFAULTS.contacto, contactoGuardado) };
  },
  head: ({ matches, loaderData }) => {
    const rawPathname = matches[matches.length - 1]?.pathname ?? "/";
    // Las rutas índice (p. ej. "/propiedades/") resuelven con diagonal final,
    // pero esa URL redirige a la versión sin diagonal: la canónica debe
    // apuntar a la URL final, no a una que a su vez redirige.
    const pathname = rawPathname.length > 1 ? rawPathname.replace(/\/+$/, "") : rawPathname;
    const canonical = `${SITE_URL}${pathname}`;
    const esNotFound = matches.some((m) => (m as { _notFound?: boolean })._notFound);
    const contacto = loaderData?.contacto ?? CONTENT_DEFAULTS.contacto;
    return {
      meta: [
        { charSet: "utf-8" },
        { name: "viewport", content: "width=device-width, initial-scale=1" },
        { title: "Inicio — Roche Realtors" },
        { name: "description", content: "Inmobiliaria boutique en Yucatán. Asesoría e inteligencia de mercado." },
        { property: "og:title", content: "Inicio — Roche Realtors" },
        { property: "og:description", content: "Inmobiliaria boutique en Yucatán. Asesoría e inteligencia de mercado." },
        { property: "og:type", content: "website" },
        { property: "og:url", content: canonical },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: "Inicio — Roche Realtors" },
        { name: "twitter:description", content: "Inmobiliaria boutique en Yucatán. Asesoría e inteligencia de mercado." },
        { property: "og:image", content: HERO_IMAGE_URL },
        { name: "twitter:image", content: HERO_IMAGE_URL },
        ...(esNotFound
          ? [
              { title: "Página no encontrada — Roche Realtors" },
              { name: "robots", content: "noindex" },
            ]
          : []),
      ],
      scripts: [
        ldScript(
          organizationSchema({
            direccion: contacto.datos.direccion,
            telefono: contacto.datos.telefono,
            email: contacto.datos.email,
            horario: contacto.datos.horario,
            redes: contacto.redes,
            logoUrl: absoluteUrl(logo)!,
            imageUrl: HERO_IMAGE_URL,
          }),
        ),
      ],
      links: [
        {
          rel: "stylesheet",
          href: appCss,
        },
        { rel: "icon", href: "/favicon.png", type: "image/png" },
        { rel: "preconnect", href: "https://fonts.googleapis.com" },
        { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
        {
          rel: "stylesheet",
          href: "https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700&family=Figtree:wght@300;400;500;600&family=Cormorant+Garamond:wght@300;400;500;600&display=swap",
        },
        // Una página 404 no tiene una URL "canónica" propia: la diagonal
        // solicitada no es una copia de ninguna página real del sitio.
        ...(esNotFound ? [] : [{ rel: "canonical", href: canonical }]),
      ],
    };
  },
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

const GA_ID = "G-8HKDG417SF";

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="es-MX">
      <head>
        <HeadContent />
        <script async src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} />
        <script
          dangerouslySetInnerHTML={{
            __html: `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${GA_ID}');`,
          }}
        />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      <div className="min-h-screen flex flex-col bg-background text-foreground font-sans antialiased">
        <Header />
        <main className="flex-1">
          <Outlet />
        </main>
        <Footer />
      </div>
    </QueryClientProvider>
  );
}
