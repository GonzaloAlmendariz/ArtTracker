// Chip de identidad del proyecto: su icono lucide teñido con su color,
// sobre fondo suave (alphas de la identidad). Sin icono → punto de color.
import { useEffect, useState } from 'react';
import { cargarCatalogoIconos } from '../lib/iconos-proyecto.js';
import { ICONOS_PROYECTO_BASE } from '../lib/iconos-proyecto-base.js';
import './icono-proyecto.css';
import { colorPintado } from '../lib/colorProyecto.js';

const TAMANOS = new Set(['micro', 'compacto', 'estandar', 'proyecto', 'grande', 'hero']);
const CHICOS = new Set(['micro', 'compacto', 'estandar']);

export default function IconoProyecto({ proyecto, size = 'grande', sinFondo = false }) {
  const tamano = TAMANOS.has(size) ? size : 'grande';
  const claseTamano = `icono-proyecto--${tamano}`;
  const nombre = proyecto.icono ?? null;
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
  const color = proyecto.color ?? 'var(--primary)';
  if (!Icono) {
    return (
      <span
        className={`icono-proyecto es-punto ${claseTamano}`}
        style={{ '--p-color': colorPintado(color) }}
        aria-hidden="true"
      />
    );
  }
  if (sinFondo) {
    return <Icono aria-hidden="true" className={`icono-proyecto-glyph ${claseTamano}`} style={{ color }} strokeWidth={1.5} />;
  }
  return (
    <span
      className={`icono-proyecto ${claseTamano}`}
      style={{ '--p-color': colorPintado(color) }}
      aria-hidden="true"
    >
      {/* En tamaños chicos el trazo engrosa para no verse tenue. */}
      <Icono strokeWidth={CHICOS.has(tamano) ? 2 : 1.75} />
    </span>
  );
}
