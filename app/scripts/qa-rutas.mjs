// Piezas comunes de los barridos de QA: las rutas que se recorren (todas las
// secciones de navigation.js y sus modos de vista por URL), el navegador y
// la preparación de una página con datos de demostración en tema claro.
import process from 'node:process';
import { NAVIGATION_MODULES } from '../src/app/navigation.js';

// Modos de vista que viven en la URL: cada uno es otra composición.
export const MODOS = {
  '/panorama/vista-general': ['?enfoque=etapas'],
  '/panorama/indicadores': ['?panel=oportunidades'],
  '/panorama/estado-alertas': ['?modo=proyecto'],
  '/equipo/proyeccion-carga': ['?modo=aliviar'],
  '/gestion-area/bitacora': ['?modo=pendientes'],
};

export function rutas(proyectoId, filtro = '') {
  const lista = [];
  for (const modulo of NAVIGATION_MODULES) {
    const secciones = modulo.items.flatMap((item) => (item.kind === 'group' ? item.items : [item]));
    for (const seccion of secciones) {
      const ruta = seccion.pathTemplate.replace(':projectId', proyectoId);
      lista.push(ruta);
      for (const modo of MODOS[ruta] ?? []) lista.push(`${ruta}${modo}`);
    }
  }
  return lista.filter((ruta) => !filtro || ruta.startsWith(filtro));
}

export function opcion(args, nombre, defecto) {
  const i = args.indexOf(nombre);
  return i >= 0 && args[i + 1] ? args[i + 1] : defecto;
}

export async function abrirNavegador() {
  let chromium;
  try {
    ({ chromium } = await import('playwright-core'));
  } catch {
    console.error('Falta playwright-core: ejecuta npm ci en app/.');
    process.exit(2);
  }
  return chromium.launch(process.env.RUMBO_QA_CHROME
    ? { executablePath: process.env.RUMBO_QA_CHROME }
    : { channel: 'chrome' });
}

// Deja la página en ?demo, tema claro, y devuelve el id del primer proyecto.
export async function prepararPagina(pagina, base) {
  await pagina.goto(`${base}/?demo`);
  await pagina.evaluate(() => localStorage.setItem('rumbo:tema', 'light'));
  await pagina.goto(`${base}/?demo#/proyectos`);
  await pagina.waitForTimeout(1500);
  return pagina.evaluate(() => location.hash.match(/proyectos\/([^/?]+)/)?.[1]);
}
