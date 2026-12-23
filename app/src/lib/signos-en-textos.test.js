// Criterio de redacción (23 dic 2026): ningún texto de la app une dos ideas con
// punto y coma, y los rótulos no terminan en puntos suspensivos (sí los estados en
// curso, como «Guardando…», y un texto largo recortado).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parse } from '@babel/parser';

const SRC = fileURLToPath(new URL('../', import.meta.url));
const FUERA = new RegExp([
  /\.test\.js$/, /^modules\/kit\//, /demo/, /seed/, /fixtures/, /-ingreso|reporte-banco/,
  // Lo leen quienes conectan un agente, no el equipo.
  /^lib\/operaciones\//,
  // Los cambia el hilo que rehace el flujo de notas (diciembre de 2026):
  // al publicarse, salen de esta lista.
  /^lib\/notas-plan\//, /^lib\/store\.jsx$/, /^app\/App\.jsx$/,
  /^modules\/proyectos\/(Gantt|GanttScheduleDialogs|Proyectos)\.jsx$/,
  /^modules\/bitacora\/escribir\/EscribirConPlan\.jsx$/,
].map((r) => r.source).join('|'));
const PALABRAS = /[a-záéíóúñ)"}\]%]; ¿?[a-záéíóúñ]{1,}/i;
const EN_CURSO = /^\s*(\S+ndo\b.*|https?:\/\/.*)…\s*$/;

function textosDe(codigo) {
  const textos = [];
  const recorrer = (nodo) => {
    if (!nodo || typeof nodo !== 'object') return;
    if (nodo.type === 'StringLiteral' || nodo.type === 'JSXText') textos.push([nodo.loc.start.line, nodo.value]);
    // Cada «${…}» cuenta como una palabra: «${n} días; ${m}» también es una frase.
    if (nodo.type === 'TemplateLiteral') textos.push([nodo.loc.start.line, nodo.quasis.map((q) => q.value.cooked).join('dato')]);
    for (const [clave, valor] of Object.entries(nodo)) {
      if (!/^(loc|errors|.*[cC]omments)$/.test(clave)) recorrer(valor);
    }
  };
  recorrer(parse(codigo, { sourceType: 'module', plugins: ['jsx'] }).program);
  return textos;
}

test('los textos no llevan punto y coma, y los rótulos no llevan puntos suspensivos', () => {
  const hallazgos = [];
  for (const archivo of readdirSync(SRC, { recursive: true })) {
    if (FUERA.test(archivo) || !/\.jsx?$/.test(archivo)) continue;
    for (const [linea, bruto] of textosDe(readFileSync(SRC + archivo, 'utf8'))) {
      // En HTML y CSS el punto y coma es sintaxis: se miran solo las frases.
      const texto = bruto.replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]*>/g, ' ');
      if (/:[^;]*;.*:/.test(texto) && /px|var\(|color|nonce|charset/.test(texto)) continue;
      if (PALABRAS.test(texto) && / /.test(texto.trim())) hallazgos.push(`${archivo}:${linea} ${texto.trim().slice(0, 90)}`);
      if (/[a-záéíóú]…\s*$/.test(texto) && !/dato…\s*$/.test(texto) && !EN_CURSO.test(texto)) hallazgos.push(`${archivo}:${linea} ${texto.trim().slice(0, 90)}`);
    }
  }
  assert.deepEqual(hallazgos, []);
});
