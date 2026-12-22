// Identidad del proyecto: su icono lucide en su color, sin caja (dueño, 22 dic).
// Con `enCaja` lleva el tinte del proyecto detrás: es la cara de un canal del
// chat. Sin icono elegido → punto redondo del color.
import { useEffect, useState } from 'react';
import { cargarCatalogoIconos } from '../lib/iconos-proyecto.js';
import { ICONOS_PROYECTO_BASE } from '../lib/iconos-proyecto-base.js';
import './icono-proyecto.css';
import { colorPintado } from '../lib/colorProyecto.js';
import { iconoDeProyecto } from '../lib/icono-sugerido.js';

const TAMANOS = new Set(['micro', 'compacto', 'estandar', 'proyecto', 'grande', 'hero']);
// Los más chicos engrosan el trazo para no verse tenues junto al texto.
const TAMANOS_CHICOS = new Set(['micro', 'compacto']);

export default function IconoProyecto({ proyecto, size = 'grande', enCaja = false }) {
  const tamano = TAMANOS.has(size) ? size : 'grande';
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
  const clase = ['icono-proyecto', `icono-proyecto--${tamano}`, enCaja ? 'en-caja' : '', Icono ? '' : 'es-punto']
    .filter(Boolean).join(' ');
  return (
    <span
      className={clase}
      style={{ '--p-color': colorPintado(proyecto.color ?? 'var(--primary)') }}
      aria-hidden="true"
    >
      {Icono && <Icono strokeWidth={TAMANOS_CHICOS.has(tamano) ? 2 : 1.75} />}
    </span>
  );
}
