// Punto de montaje de los módulos del frente C (operaciones, API abierta y
// MCP). Cada módulo es un manejador `(request, contexto) => Response`:
//
//   contexto = {
//     usuario: { correo, editor },
//     leer: () => Promise<{ datos, etag } | null>,
//     escribir: (datos, etag) => Promise<{ ok, etag?, estado?, error? }>,
//   }
//
// Cuando C entregue app/src/lib/operaciones/http.js y mcp.js, se importan aquí
// y se asignan. Mientras tanto las rutas responden 501.
export const modulos = {
  apiV1: null, // /api/v1/*
  mcp: null, // /mcp
};
