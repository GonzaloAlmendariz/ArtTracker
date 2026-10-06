import test from 'node:test';
import assert from 'node:assert/strict';
import { lineasCandidatas } from './transcripcion.js';
import { DATOS_BANCO_5OCT, FECHA_BANCO_5OCT, REPORTE_BANCO_5OCT, medirReporte } from './reporte-banco-5oct.js';

// Piso del loop del reporte del día: cada unidad lo sube, ninguna lo baja.
// Historia: U0 (5 oct) 10 de 24 en su proyecto, 2 perdidas; U1 20 (el
// título con «:» abre su sección; «PerfilCCEE» ya calza por prefijo).
const PISO = 20;
const PERDIDAS_MAX = 2;

const leer = (texto = REPORTE_BANCO_5OCT) => lineasCandidatas(texto, DATOS_BANCO_5OCT, {
  proyectoIds: DATOS_BANCO_5OCT.proyectos.map((p) => p.id), fechaReunion: FECHA_BANCO_5OCT,
});

test('el reporte del 5 oct deja cada viñeta en su proyecto al menos como en la última unidad', () => {
  const { enSuProyecto, perdidas, total } = medirReporte(leer());
  assert.ok(enSuProyecto >= PISO, `bajó a ${enSuProyecto} de ${total} (piso ${PISO})`);
  assert.ok(perdidas <= PERDIDAS_MAX, `${perdidas} viñetas perdidas (máximo ${PERDIDAS_MAX})`);
});

// El mismo reporte con el encabezado escrito de otras formas (U2): solo el
// código, en minúsculas, o como título del editor («## …», «**…**»). Antes
// de U2 la forma con «##» dejaba 4 de 24: el proyecto del primer «##» se
// quedaba pegado a todo lo que seguía.
const VARIANTES = {
  codigos: [['Convivencia USUR:', 'USUR26:'], ['Convivencia UNORTE:', 'UNOR26'], ['Ser Joven:', 'SJOV26:'], ['PerfilCCEE:', 'CCEE26:'], ['AGORA CBT:', 'CBT26:'], ['Acredita Institucional', 'ACRED26']],
  minusculas: [['Convivencia USUR:', 'convivencia usur'], ['PerfilCCEE:', 'perfil ccee:'], ['AGORA CBT:', 'Agora:']],
  editor: [['Convivencia USUR:', '## Convivencia USUR'], ['Convivencia UNORTE:', '**Convivencia UNORTE**'], ['Ser Joven:', '**Ser Joven:**']],
};
for (const [nombre, cambios] of Object.entries(VARIANTES)) {
  test(`el reporte con encabezados en forma «${nombre}» se lee igual que el original`, () => {
    const texto = cambios.reduce((acc, [de, a]) => acc.replace(de, a), REPORTE_BANCO_5OCT);
    const { enSuProyecto, total } = medirReporte(leer(texto));
    assert.ok(enSuProyecto >= PISO, `${nombre}: ${enSuProyecto} de ${total} (piso ${PISO})`);
  });
}
