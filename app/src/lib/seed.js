// Una instalación nueva de ArtTracker arranca vacía: cada usuario construye su
// propia cartera y sus datos viven solo en su copia local (userData de
// Electron), nunca en el repositorio. El dataset de referencia de PULSO se
// conserva únicamente como fixture de pruebas (ver pulsoReferenceData en
// pulso-reference.js), no como semilla de la aplicación.
//
// version 7 es deliberado: evita que migrarDatos reinyecte las referencias
// canónicas de PULSO, migración que solo aplica a datasets version < 3.
export function seedData() {
  return {
    version: 7,
    responsables: [],
    proyectos: [],
    macros: [],
    micros: [],
    bitacora: [],
    lecciones: [],
    eventos: [],
    oportunidades: [],
    gruposEquipo: [],
    disponibilidades: [],
    catalogos: { categorias: [], estadosProyecto: [] },
  };
}
