// Identidad del proyecto: su icono lucide teñido con su color. Desde 24 px va
// en una caja con el tinte del proyecto; bajo 24 px (micro, compacto) o con
// `sinFondo`, va solo. Sin icono elegido → punto redondo del color.
import { useEffect, useState } from 'react';
import { cargarCatalogoIconos } from '../lib/iconos-proyecto.js';
import { ICONOS_PROYECTO_BASE } from '../lib/iconos-proyecto-base.js';
import './icono-proyecto.css';
import { colorPintado } from '../lib/colorProyecto.js';
import { iconoDeProyecto } from '../lib/icono-sugerido.js';

const TAMANOS = new Set(['micro', 'compacto', 'estandar', 'proyecto', 'grande', 'hero']);
// Bajo 24 px una caja con un glifo de 12 se lee como una mota: van sin caja.
export const TAMANOS_SIN_CAJA = new Set(['micro', 'compacto']);

export default function IconoProyecto({ proyecto, size = 'grande', sinFondo = false }) {
  const tamano = TAMANOS.has(size) ? size : 'grande';
  const solo = sinFondo || TAMANOS_SIN_CAJA.has(tamano);
  // Sin icono elegido (o con la carpeta genérica), el sugerido por su tema.
  const nombre = iconoDeProyecto(proyecto);
  const [IconoDinamico, setIconoDinamico] = useState(null);
  const IconoBase = nombre ? ICONOS_PROYECTO_BASE[nombre] : null;
  useEffect(() => {
    let vigente = true;
    if (!nombre || IconoBase) {
      setIconoDinamico(null);
      return () => { vigente = false; };
    }
    cargarCatalogoIconos().then((catalogo) => {
      if (vigente) setIconoDinamico(() => catalogo[nombre] ?? null);
    });
    return () => { vigente = false; };
  }, [nombre, IconoBase]);
  const Icono = IconoBase ?? IconoDinamico;
  const clase = ['icono-proyecto', `icono-proyecto--${tamano}`, solo ? 'es-solo' : '', Icono ? '' : 'es-punto']
    .filter(Boolean).join(' ');
  return (
    <span
      className={clase}
      style={{ '--p-color': colorPintado(proyecto.color ?? 'var(--primary)') }}
      aria-hidden="true"
    >
      {/* Solo, el glifo engrosa para no verse tenue junto al texto. */}
      {Icono && <Icono strokeWidth={solo ? 2 : 1.75} />}
    </span>
  );
}
