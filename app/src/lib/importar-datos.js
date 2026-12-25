// Importar datos reemplaza todo lo que hay, para todo el equipo. Antes se
// aceptaba cualquier .json: uno ajeno dejaba la app vacía, sin preguntar y sin
// vuelta atrás (25 dic 2026). Aquí se rechaza lo que no es una exportación y se
// prepara el cambio para poder deshacerlo.
import { aplicarCambios, calcularCambios } from './cambios.js';
import { cambioDeshacible } from './deshacer.js';
import { migrarDatos } from './domain.js';
import { conservarSecretos } from './secretos.js';

const esObjeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const LISTAS = ['responsables', 'macros', 'micros', 'bitacora', 'eventos'];

// Toda exportación, también las antiguas, trae la lista de proyectos y varias
// de las otras. `proyectos` puede venir vacía: la confirmación lo muestra.
export function esExportacion(valor) {
  return esObjeto(valor) && Array.isArray(valor.proyectos)
    && LISTAS.every((k) => valor[k] === undefined || Array.isArray(valor[k]))
    && LISTAS.filter((k) => Array.isArray(valor[k])).length >= 2
    && ['proyectos', ...LISTAS].every((k) => (valor[k] ?? []).every((x) => esObjeto(x) && x.id != null));
}

// Una actividad sin ninguna fecha impide abrir la app a todo el equipo: el Plan
// siempre pone una, así que un archivo que trae alguna está dañado.
const conFecha = (d) => (d.micros ?? []).every((m) => typeof m.fecha === 'string')
  && (d.macros ?? []).every((m) => Boolean(m.inicio || m.fin));

// Lo que trae el archivo, al día, o un error si no es de ArtTracker.
export function datosDeExportacion(valor) {
  if (!esExportacion(valor)) throw new Error('No es una exportación de ArtTracker.');
  const datos = migrarDatos(valor);
  if (!conFecha(datos)) throw new Error('El archivo trae actividades sin fecha.');
  return datos;
}

// Cuánto hay ahora y cuánto trae el archivo.
export function comparacionDeImportacion(actuales, nuevos) {
  const actividades = (d) => (d?.macros?.length ?? 0) + (d?.micros?.length ?? 0);
  return [
    ['Proyectos', (d) => d?.proyectos?.length ?? 0], ['Actividades', actividades], ['Notas', (d) => d?.bitacora?.length ?? 0],
    ['Eventos', (d) => d?.eventos?.length ?? 0], ['Personas', (d) => d?.responsables?.length ?? 0],
  ].map(([label, cuantos]) => ({ label, ahora: cuantos(actuales), archivo: cuantos(nuevos) }));
}

// Deshacer devuelve todo lo que la importación cambió o quitó. Lo que alguien
// agregó después se conserva.
export function cambioDeImportacion(nuevos) {
  let hecho = null;
  return cambioDeshacible((antes) => {
    const despues = conservarSecretos(nuevos, antes);
    hecho = { antes, despues };
    return despues;
  }, { siCambioDespues: (d) => aplicarCambios(d, calcularCambios(hecho.despues, hecho.antes)).datos });
}
