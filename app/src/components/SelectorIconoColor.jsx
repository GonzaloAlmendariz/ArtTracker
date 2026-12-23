// Selector reutilizable de icono + color de proyecto. Lo comparten el diálogo
// de creación («Nuevo proyecto») y la personalización posterior, para que la
// elección del icono esté disponible desde el primer momento.
import { useEffect, useMemo, useState } from 'react';
import { TextInput } from '@astryxdesign/core/TextInput';
import { PALETA_ASIGNABLE } from '../lib/domain.js';
import { colorPintado } from '../lib/colorProyecto.js';
import { cargarCatalogoIconos, TOTAL_ICONOS, buscarIconos, nombreDeIcono } from '../lib/iconos-proyecto.js';
import './personalizar.css';

export default function SelectorIconoColor({ icono, color, onCambiar }) {
  const [query, setQuery] = useState('');
  const [catalogo, setCatalogo] = useState(null);
  useEffect(() => {
    let vigente = true;
    cargarCatalogoIconos().then((iconos) => vigente && setCatalogo(iconos));
    return () => { vigente = false; };
  }, []);
  // El icono elegido va primero aunque no esté entre los sugeridos: sin eso
  // el diálogo abría sin ninguno marcado y no se sabía cuál quedaría.
  // Es el de la apertura: si siguiera al elegido, la grilla se correría a cada clic.
  const [iconoInicial] = useState(icono);
  const resultados = useMemo(() => {
    if (!catalogo) return [];
    const hallados = buscarIconos(catalogo, query);
    const fijo = !query && iconoInicial && catalogo[iconoInicial] && !hallados.includes(iconoInicial);
    return fijo ? [iconoInicial, ...hallados] : hallados;
  }, [catalogo, query, iconoInicial]);

  return (
    <>
      <section aria-label="Color del proyecto">
        <h3 className="micro-label pers-titulo">Color</h3>
        <div className="pers-colores" role="radiogroup" aria-label="Color del proyecto">
          {PALETA_ASIGNABLE.map((c) => (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={color === c.hex}
              aria-label={c.nombre}
              title={c.nombre}
              className={`pers-swatch ${color === c.hex ? 'is-activo' : ''}`}
              style={{ '--p-color': colorPintado(c.hex) }}
              onClick={() => onCambiar({ color: c.hex })}
            />
          ))}
        </div>
      </section>

      <section aria-label="Icono del proyecto">
        <h3 className="micro-label pers-titulo">Icono</h3>
        <TextInput
          label="Buscar icono"
          isLabelHidden
          placeholder={`Busca entre ${TOTAL_ICONOS.toLocaleString('es-PE')} iconos, por ejemplo: teléfono, escuela o mapa`}
          value={query}
          onChange={setQuery}
        />
        <div className="pers-iconos" role="listbox" aria-label="Iconos disponibles" style={{ '--p-color': colorPintado(color ?? 'var(--primary)') }}>
          <button
            type="button"
            role="option"
            aria-selected={!icono}
            className={`pers-icono ${!icono ? 'is-activo' : ''}`}
            title="Sin icono (punto de color)"
            onClick={() => onCambiar({ icono: null })}
          >
            <span className="pers-punto" />
          </button>
          {resultados.map((nombre) => {
            const Icono = catalogo[nombre];
            return (
              <button
                key={nombre}
                type="button"
                role="option"
                aria-selected={icono === nombre}
                className={`pers-icono ${icono === nombre ? 'is-activo' : ''}`}
                title={nombreDeIcono(nombre)}
                aria-label={nombreDeIcono(nombre)}
                onClick={() => onCambiar({ icono: nombre })}
              >
                <Icono strokeWidth={1.75} />
              </button>
            );
          })}
        </div>
        {!catalogo && <p className="pers-vacio" role="status">Preparando el catálogo de iconos…</p>}
        {catalogo && query && resultados.length === 0 && (
          <p className="pers-vacio">Nada con "{query}". Prueba con otro término, también en inglés.</p>
        )}
      </section>
    </>
  );
}
