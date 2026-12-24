import { useMemo } from 'react';
import { Selector } from '@astryxdesign/core/Selector';
import { useStore } from '../../lib/store.jsx';
import { hoyISO } from '../../lib/domain.js';
import { personaDelEspacio, trabajoDelEquipo } from '../../lib/que-te-toca.js';
import { Cifras, PageHeader } from '../../components/ui.jsx';
import ProyectoIdentidad from '../../components/ProyectoIdentidad.jsx';
import { MarcaEstado } from '../../components/Estado.jsx';
import { IconEntregable } from '../../lib/icons.js';
import { usePersonaSesion } from './TuEspacio.jsx';
import { esVistaDelEquipo } from '../../lib/como-equipo.js';
import { CargaEquipo, RitmoSemanal } from '../../components/graficos-trabajo.jsx';
import { cargaDelEquipo, ritmoSemanal } from '../../lib/graficos-trabajo.js';
import '../puerto/hoy.css';
import './tu-espacio.css';

const TODAS = '';

// Trabajo del equipo (tanda 6): los proyectos en marcha y los productos
// abiertos de todos, para ver en qué va cada uno. Lo tuyo se marca con tono de
// fondo. Cada fila abre el producto, donde se comenta.
export default function TrabajoEquipo({ navegar, persona: filtro = null, onPersona }) {
  const { data } = useStore();
  const hoy = hoyISO();
  const sesion = usePersonaSesion();
  const yo = personaDelEspacio(data, { sesion });
  const activas = useMemo(() => (data.responsables ?? []).filter((r) => r.estado !== 'retirado'), [data.responsables]);
  const soloDe = activas.some((r) => r.id === filtro) ? filtro : null;
  const grupos = useMemo(() => trabajoDelEquipo(data, hoy, { personaId: yo, soloDe }), [data, hoy, yo, soloDe]);
  // Solo coordinación ve la carga del equipo y el ritmo de cada persona.
  const coordinacion = !esVistaDelEquipo(data);
  const carga = useMemo(() => (coordinacion ? cargaDelEquipo(data, hoy) : null), [coordinacion, data, hoy]);
  const ritmo = useMemo(() => (coordinacion && soloDe ? ritmoSemanal(data, soloDe, hoy) : null), [coordinacion, data, hoy, soloDe]);
  const conProductos = grupos.filter((g) => g.productos.length > 0);
  const vacios = grupos.filter((g) => g.productos.length === 0);
  const productos = grupos.reduce((n, g) => n + g.productos.length, 0);
  const conAtraso = grupos.reduce((n, g) => n + g.conAtraso, 0);
  const miNombre = activas.find((r) => r.id === yo)?.nombre ?? null;
  const quienes = (x) => {
    if (!x.tuyo) return x.personas.length ? x.personas.join(', ') : 'Sin responsable';
    const otros = x.personas.filter((n) => n !== miNombre);
    return otros.length ? `Tuyo, con ${otros.join(', ')}` : 'Tuyo';
  };

  return (
    <div className="page-frame trabajo-equipo-frame">
      <PageHeader
        eyebrow="Equipo"
        title="Trabajo del equipo"
        meta={<Cifras items={[
          grupos.length > 0 && { valor: grupos.length, etiqueta: grupos.length === 1 ? 'proyecto' : 'proyectos' },
          productos > 0 && { valor: productos, etiqueta: productos === 1 ? 'producto abierto' : 'productos abiertos' },
          conAtraso > 0 && { valor: conAtraso, etiqueta: 'con atraso' },
        ]} />}
        action={onPersona && activas.length > 1 ? (
          <Selector
            label="Persona"
            isLabelHidden
            options={[{ value: TODAS, label: 'Todas las personas' }, ...activas.map((r) => ({ value: r.id, label: r.id === yo ? `${r.nombre} (tú)` : r.nombre }))]}
            value={soloDe ?? TODAS}
            onChange={(v) => onPersona(v || null)}
          />
        ) : null}
      />
      <div className="page-frame-body es-workbench">
        <div className="trabajo-equipo hoy-lectura">
          {coordinacion && (
            <section className="panel hoy-principal trabajo-equipo-graficos" aria-label="Carga y trabajo terminado del equipo">
              <CargaEquipo carga={carga} onPersona={onPersona ? (id) => onPersona(id === soloDe ? null : id) : null} />
              {ritmo && (
                <RitmoSemanal ritmo={ritmo} quien={activas.find((r) => r.id === soloDe)?.nombre}
                  titulo={`Versiones y actividades por semana de ${activas.find((r) => r.id === soloDe)?.nombre ?? 'esta persona'}`} />
              )}
            </section>
          )}
          {grupos.length === 0 && (
            <section className="panel hoy-principal"><p className="hoy-vacio">{soloDe ? 'Esta persona no tiene productos abiertos.' : 'No hay proyectos en marcha.'}</p></section>
          )}
          {conProductos.map((g) => (
            <section key={g.proyecto.id} className="panel hoy-principal hoy-grupo trabajo-equipo-proyecto" aria-label={g.proyecto.nombre}>
              <div className="hoy-grupo-cabeza">
                <h2 className="hoy-grupo-titulo">
                  <ProyectoIdentidad proyecto={g.proyecto} mostrarCodigo={false} />
                  <span className="tnum">{g.productos.length}</span>
                </h2>
                <button type="button" className="btn-quiet hoy-grupo-accion" onClick={() => navegar?.(`/proyectos/${encodeURIComponent(g.proyecto.id)}/plan-trabajo`)}>
                  Ver el cronograma
                </button>
              </div>
              <ul>
                {g.productos.map((x) => (
                  <li key={x.id} data-tuyo={x.tuyo || undefined}>
                    <button type="button" className="hoy-fila" onClick={() => navegar?.(x.ruta)}>
                      <IconEntregable className="hoy-fila-icono" aria-hidden="true" />
                      <span className="hoy-fila-texto">
                        <strong>{x.nombre}</strong>
                        <span className="hoy-fila-linea trabajo-equipo-personas">{quienes(x)}</span>
                      </span>
                      <MarcaEstado tono={x.estado.tono} className="hoy-fila-plazo">{x.estado.texto}</MarcaEstado>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {vacios.length > 0 && (
            <section className="panel hoy-principal hoy-grupo" aria-labelledby="trabajo-sin-productos">
              <h2 id="trabajo-sin-productos" className="hoy-grupo-titulo">Sin productos abiertos <span className="tnum">{vacios.length}</span></h2>
              <ul>
                {vacios.map((g) => (
                  <li key={g.proyecto.id}>
                    <button type="button" className="hoy-fila trabajo-sin-productos-fila" onClick={() => navegar?.(`/proyectos/${encodeURIComponent(g.proyecto.id)}/plan-trabajo`)}>
                      <span className="hoy-fila-texto"><strong><ProyectoIdentidad proyecto={g.proyecto} mostrarCodigo={false} /></strong></span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
