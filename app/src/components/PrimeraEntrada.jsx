import { useState } from 'react';
import { IconCerrar } from '../lib/icons.js';
import './primera-entrada.css';

// Primera entrada guiada (tanda 6 del plan del equipo): tres pasos cortos la
// primera vez que alguien abre su espacio. Va dentro de la página, no en un
// diálogo, y se puede saltar. Al terminar o saltar no vuelve a salir en ese
// navegador.
export const CLAVE_PRIMERA_ENTRADA = 'arttracker.primera-entrada.v1';

export const PASOS_PRIMERA_ENTRADA = Object.freeze([
  {
    titulo: 'Este es tu día',
    texto: 'Arriba, tu reporte del día. Debajo, tus actividades y productos en una sola lista: primero lo atrasado, luego lo de hoy y lo que viene.',
  },
  {
    titulo: 'Cómo enviar una versión',
    texto: 'Abre el producto desde la lista, elige el archivo de su carpeta y envíalo con una nota. Coordinación recibe el aviso.',
  },
  {
    titulo: 'Dónde ver las observaciones',
    texto: 'Cuando una versión vuelve con observaciones, aparece en "Hoy" y en Novedades; dentro del producto, punto por punto.',
  },
]);

const leer = () => {
  try { return globalThis.localStorage?.getItem(CLAVE_PRIMERA_ENTRADA) === 'vista'; } catch { return false; }
};
const guardar = () => {
  try { globalThis.localStorage?.setItem(CLAVE_PRIMERA_ENTRADA, 'vista'); } catch { /* sin almacenamiento: vuelve a salir */ }
};

export default function PrimeraEntrada() {
  const [vista, setVista] = useState(leer);
  const [paso, setPaso] = useState(0);
  if (vista) return null;
  const cerrar = () => { guardar(); setVista(true); };
  const actual = PASOS_PRIMERA_ENTRADA[paso];
  const ultimo = paso === PASOS_PRIMERA_ENTRADA.length - 1;
  return (
    <section className="primera-entrada" aria-labelledby="primera-entrada-titulo" aria-live="polite">
      <div className="primera-entrada-cuerpo">
        <p className="primera-entrada-paso tnum">Paso {paso + 1} de {PASOS_PRIMERA_ENTRADA.length}</p>
        <h2 id="primera-entrada-titulo" className="primera-entrada-titulo">{actual.titulo}</h2>
        <p className="primera-entrada-texto">{actual.texto}</p>
      </div>
      <div className="primera-entrada-acciones">
        {paso > 0 && <button type="button" className="btn-ghost" onClick={() => setPaso(paso - 1)}>Anterior</button>}
        {ultimo
          ? <button type="button" className="btn-cta" onClick={cerrar}>Empezar</button>
          : <button type="button" className="btn-cta" onClick={() => setPaso(paso + 1)}>Siguiente</button>}
      </div>
      <button type="button" className="btn-quiet primera-entrada-saltar" onClick={cerrar} aria-label="Saltar la guía">
        <IconCerrar aria-hidden="true" />
      </button>
    </section>
  );
}
