// Una instalación nueva de ArtTracker arranca vacía: cada usuario construye su
// propia cartera y sus datos viven solo en su copia local (userData de
// Electron), nunca en el repositorio. Las pruebas usan una cartera ficticia
// (fixtures/cartera-ficticia.js), nunca datos reales.
//
// version 7: una instalación nueva ya nace con el esquema vigente y no pasa
// por migraciones antiguas.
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
