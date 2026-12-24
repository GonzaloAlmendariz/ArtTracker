// Equipo › Personas: una tarjeta por persona con lo que se quiere saber de un
// vistazo: su semana, su próxima entrega y en qué proyectos está. La tarjeta
// entera abre su ficha; ahí están el resto y sus acciones.
import { useMemo } from 'react';
import { useIrA } from '../../app/ir-a.jsx';
import { MarcaEstado } from '../../components/Estado.jsx';
import { Avatar, EmptyState, IconButton } from '../../components/ui.jsx';
import { cuandoCorto } from '../../lib/chat-panel.js';
import { hoyISO } from '../../lib/domain.js';
import { proximaEntregaDe, semanasDePersona } from '../../lib/equipo-semanas.js';
import { IconActual, IconAgregar, IconEditar, IconEliminar, IconEquipo, IconPendiente, IconVolver } from '../../lib/icons.js';
import { miDia } from '../../lib/que-te-toca.js';
import MenuEquipo from './MenuEquipo.jsx';
import { CabezaGrupo, cargoDe, MarcaTu, MedidorDias, rutaPersona } from './piezas-equipo.jsx';
import SemanasPersona, { feriadosDeSemanas, Rombo, SEMANAS } from './SemanasPersona.jsx';
import './personas.css';

const TOPE_PROYECTOS = 4;

function Tarjeta({ data, persona, hoy, sombras, carga, esYo }) {
  const irA = useIrA();
  const linea = useMemo(() => semanasDePersona(data, persona.id, { hoy, semanas: SEMANAS }), [data, persona.id, hoy]);
  const entrega = useMemo(() => proximaEntregaDe(data, persona.id, hoy), [data, persona.id, hoy]);
  const atrasadas = useMemo(() => miDia(data, persona.id, hoy).grupos.atrasado.length, [data, persona.id, hoy]);
  const cargo = cargoDe(persona);
  const verCarga = Boolean(carga && (carga.dias > 0 || carga.ausencia || linea.filas.length > 0));
  // Sin días esta semana, el medidor ya dice lo que sigue sin terminar.
  const yaDicho = verCarga && !carga.ausencia && !(carga.dias > 0) && carga.sinTerminar > 0;
  return (
    <li>
      <button type="button" className="per-tarjeta" data-destacable={`persona:${persona.id}`} onClick={() => irA(rutaPersona(persona.id), { destacar: false })}>
        <span className="per-quien">
          <Avatar resp={persona} title="" />
          <span>
            <strong>{persona.nombre}{esYo && <MarcaTu />}</strong>
            {cargo && <small>{cargo}</small>}
          </span>
          {atrasadas > 0 && !yaDicho && <MarcaEstado tono="por-vencer">{atrasadas} con atraso</MarcaEstado>}
        </span>
        {/* Sin nada en las cuatro semanas, la línea ya dice que está libre. */}
        <span className="per-datos">
          {verCarga && (
            <span className="per-dato">
              <small>Esta semana</small>
              <MedidorDias {...carga} />
            </span>
          )}
          {entrega && (
            <span className="per-dato">
              <small><Rombo proyecto={entrega.proyecto} />Próxima entrega</small>
              <strong className="tnum">{cuandoCorto(entrega.fecha, hoy)}</strong>
              <span>{entrega.nombre}</span>
            </span>
          )}
        </span>
        <SemanasPersona linea={linea} sombras={sombras} hoy={hoy} tope={TOPE_PROYECTOS} />
      </button>
    </li>
  );
}

export default function Personas({ data, cargas, activos, retirados, perfil, onReactivar, onMiEquipo, nuevoGrupoRef, onNuevoGrupo, onEditarGrupo, onEliminarGrupo }) {
  const hoy = hoyISO();
  const sombras = useMemo(() => feriadosDeSemanas(data, hoy), [data, hoy]);
  const enGrupo = new Set((data.gruposEquipo ?? []).map((g) => g.id));
  const grupos = [
    ...(data.gruposEquipo ?? []).map((g) => ({ grupo: g, id: g.id, nombre: g.nombre, personas: activos.filter((p) => p.grupoId === g.id) })),
    { id: 'sin-grupo', nombre: 'Sin grupo', personas: activos.filter((p) => !enGrupo.has(p.grupoId)) },
  ].filter((g) => g.grupo || g.personas.length);

  return (
    <div className="per-tablero">
      {activos.length === 0 && <EmptyState variant="compact" Icon={IconEquipo} title="Sin integrantes activos" />}
      {grupos.map(({ grupo, id, nombre, personas }) => {
        const esMio = perfil.grupo?.id === id;
        return (
          <section key={id} className="per-grupo" aria-label={nombre}>
            <CabezaGrupo nombre={nombre} cuenta={personas.length} esMio={esMio}>
              {grupo && (
                <MenuEquipo label={`Más acciones de ${nombre}`} items={[
                  { label: esMio ? 'Ya no es mi equipo' : 'Es mi equipo', icon: esMio ? <IconPendiente aria-hidden="true" /> : <IconActual aria-hidden="true" />, onClick: () => onMiEquipo(esMio ? null : grupo) },
                  { label: 'Cambiar nombre', icon: <IconEditar aria-hidden="true" />, onClick: () => onEditarGrupo(grupo) },
                  { type: 'divider' },
                  { label: 'Eliminar grupo', icon: <IconEliminar aria-hidden="true" />, onClick: () => onEliminarGrupo({ grupo, integrantes: personas }) },
                ]} />
              )}
            </CabezaGrupo>
            {personas.length === 0 ? <p className="per-grupo-vacio">Sin integrantes</p> : (
              <ul className="per-tarjetas se-arma">
                {personas.map((p) => (
                  <Tarjeta key={p.id} data={data} persona={p} hoy={hoy} sombras={sombras} carga={cargas.get(p.id)} esYo={perfil.yo?.id === p.id} />
                ))}
              </ul>
            )}
          </section>
        );
      })}
      <footer className="per-pie">
        <button ref={nuevoGrupoRef} type="button" className="btn-ghost" onClick={onNuevoGrupo}><IconAgregar aria-hidden="true" /> Nuevo grupo</button>
        {retirados.length > 0 && (
          <details className="per-retirados">
            <summary>Retirados <span className="tnum">{retirados.length}</span></summary>
            <ul>
              {retirados.map((p) => (
                <li key={p.id}>
                  <Avatar resp={p} title="" /><strong>{p.nombre}</strong>
                  <IconButton label={`Reactivar a ${p.nombre}`} tooltip="Reactivar" Icon={IconVolver} onClick={() => onReactivar(p)} />
                </li>
              ))}
            </ul>
          </details>
        )}
      </footer>
    </div>
  );
}
