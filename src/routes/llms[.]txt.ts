import { createFileRoute } from "@tanstack/react-router";
import { SITE_URL } from "@/lib/site-url";

export const Route = createFileRoute("/llms.txt")({
  server: {
    handlers: {
      GET: async () => {
        const body = `# Roche Realtors Yucatán

> Inmobiliaria boutique en Mérida y Yucatán, México, con más de 30 años de experiencia en bienes raíces e inversión inmobiliaria. Asesoría a familias, inversionistas y compradores, incluyendo clientes internacionales.

## Páginas principales

- [Propiedades](${SITE_URL}/propiedades): catálogo de casas, departamentos, terrenos, haciendas e inmuebles comerciales/industriales en venta o renta.
- [Desarrollos](${SITE_URL}/desarrollos): desarrollos inmobiliarios y preventas en Mérida y Yucatán.
- [Empresa](${SITE_URL}/empresa): historia, equipo y por qué elegir Roche Realtors.
- [Por qué Yucatán](${SITE_URL}/por-que-yucatan): contexto económico, cultural y de seguridad de la región.
- [Inteligencia de mercado](${SITE_URL}/inteligencia-de-mercado): datos y tendencias del mercado inmobiliario (precios por m², absorción, proyectos por municipio).
- [Recursos](${SITE_URL}/recursos): artículos, noticias, Termómetro Inmobiliario y preguntas frecuentes.
- [Contacto](${SITE_URL}/contacto): WhatsApp, videollamada, correo y formulario de contacto.
`;

        return new Response(body, {
          headers: { "Content-Type": "text/plain; charset=utf-8" },
        });
      },
    },
  },
});
