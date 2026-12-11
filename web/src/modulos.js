// Punto de montaje de los módulos del frente C (operaciones, API abierta y
// MCP). Cada módulo es un manejador `(request, contexto) => Response`:
//
//   contexto = {
//     env,
//     leer: () => Promise<{ datos, etag } | null>,
//     escribir: (datos, etag) => Promise<{ ok, etag?, estado?, error? }>,
//   }
//
// Estas rutas NO pasan por el login de Access (los agentes no pueden): cada
// módulo autentica con claves revocables. Cuando el PR del frente C
// (operaciones/http.js y mcp.js) esté en main, se adapta `contexto` a su
// `almacen` y se asignan aquí. Mientras tanto responden 501.
export const modulos = {
  apiV1: null, // /api/v1/*
  mcp: null, // /mcp
};
