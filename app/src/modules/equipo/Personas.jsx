// Equipo › Personas: una tarjeta por persona con lo que se quiere saber de un
// vistazo: su semana, su próxima entrega y en qué proyectos está. La tarjeta
// entera abre su ficha; ahí están el resto y sus acciones.
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useIrA } from '../../app/ir-a.jsx';
import { MarcaEstado } from '../../components/Estado.jsx';
import Reacomodo from '../../components/Reacomodo.jsx';
import { Avatar, EmptyState, IconButton } from '../../components/ui.jsx';
import { cuandoCorto } from '../../lib/chat-panel.js';
import { hoyISO } from '../../lib/domain.js';
import { proximaEntregaDe, semanasDePersona } from '../../lib/equipo-semanas.js';
import { cifrasDePersonas, enRevisionDe } from '../../lib/ficha-persona.js';
import { IconActual, IconAgregar, IconEditar, IconEliminar, IconEquipo, IconOrganigrama, IconPendiente, IconVolver } from '../../lib/icons.js';
import { miDia } from '../../lib/que-te-toca.js';
import MenuEquipo from './MenuEquipo.jsx';
import { CabezaGrupo, cargoDe, MarcaTu, MedidorDias, rutaPersona } from './piezas-equipo.jsx';
import SemanasPersona, { feriadosDeSemanas, Rombo, SEMANAS } from './SemanasPersona.jsx';
import { llegarCara, recordarAltura, recordarCaras, volverAAltura } from './viaje-ficha.js';
import './personas.css';

const TOPE_PROYECTOS = 4;

function Tarjeta({ persona, ficha, hoy, sombras, carga, esYo, apagada }) {
  const irA = useIrA();
  const { linea, entrega, atrasadas, enRevision, enEspera, libre } = ficha;
  const cargo = cargoDe(persona);
  const verCarga = Boolean(carga && (carga.dias > 0 || carga.ausencia || linea.filas.length > 0));
  // Sin días esta semana, el medidor ya dice lo que sigue sin terminar.
  const yaDicho = verCarga && !carga.ausencia && !(carga.dias > 0) && carga.sinTerminar > 0;
  return (
    <li data-pieza={persona.id} data-apagada={apagada ? '' : undefined}>
      <button type="button" className={`per-tarjeta${libre ? ' per-tarjeta--libre' : ''}`} data-persona={persona.id} data-destacable={`persona:${persona.id}`} onClick={() => irA(rutaPersona(persona.id), { destacar: false })}>
        <span className="per-quien">
          <Avatar resp={persona} title="" />
          <span>
            <strong>{persona.nombre}{esYo && <MarcaTu />}</strong>
            {cargo && <small>{cargo}</small>}
          </span>
          {((atrasadas > 0 && !yaDicho) || enRevision > 0 || enEspera > 0) && (
            <span className="per-marcas">
              {atrasadas > 0 && !yaDicho && <MarcaEstado tono="por-vencer">{atrasadas} con atraso</MarcaEstado>}
              {enRevision > 0 && <MarcaEstado tono="revision">{enRevision} en revisión</MarcaEstado>}
              {enEspera > 0 && <MarcaEstado tono="espera">{enEspera} en espera</MarcaEstado>}
            </span>
          )}
        </span>
        {/* Sin nada en las cuatro semanas, la línea ya dice que está libre. */}
        {!libre && <span className="per-datos">
          {verCarga && (
            <span className="per-dato">
              <small>{carga.queda && !carga.ausencia ? 'Queda esta semana' : 'Esta semana'}</small>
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
        </span>}
        <SemanasPersona linea={linea} sombras={sombras} hoy={hoy} tope={TOPE_PROYECTOS} />
      </button>
    </li>
  );
}

// Las cifras de arriba: al tocar una, su gente pasa adelante y el resto se
// atenúa sin irse. Otra vez, y vuelve el orden de siempre.
function Cifras({ cifras, elegida, onElegir }) {
  if (!cifras.length) return null;
  return (
    <div className="per-cifras" role="group" aria-label="Filtrar personas">
      {cifras.map((c) => (
        <button key={c.id} type="button" aria-pressed={elegida === c.id} data-tono={c.tono} onClick={() => onElegir(elegida === c.id ? null : c.id)}>
          <strong className="tnum">{c.ids.size}</strong> {c.etiqueta}
        </button>
      ))}
    </div>
  );
}

export default function Personas({ data, cargas, activos, retirados, perfil, onReactivar, onMiEquipo, nuevoGrupoRef, onNuevoGrupo, onEditarGrupo, onEliminarGrupo, enTelefono = false, agregarRef = null, onAgregar, onEstructura }) {
  const hoy = hoyISO();
  const sombras = useMemo(() => new Map(activos.map((p) => [p.id, feriadosDeSemanas(data, hoy, p.id)])), [activos, data, hoy]);
  const enGrupo = new Set((data.gruposEquipo ?? []).map((g) => g.id));
  const grupos = [
    ...(data.gruposEquipo ?? []).map((g) => ({ grupo: g, id: g.id, nombre: g.nombre, personas: activos.filter((p) => p.grupoId === g.id) })),
    { id: 'sin-grupo', nombre: 'Sin grupo', personas: activos.filter((p) => !enGrupo.has(p.grupoId)) },
  ].filter((g) => g.grupo || g.personas.length);

  const fichas = useMemo(() => new Map(activos.map((p) => {
    const linea = semanasDePersona(data, p.id, { hoy, semanas: SEMANAS });
    const entrega = proximaEntregaDe(data, p.id, hoy);
    const dia = miDia(data, p.id, hoy);
    const atrasadas = dia.grupos.atrasado.length;
    const enRevision = enRevisionDe(dia);
    const enEspera = dia.grupos.espera.length;
    return [p.id, { linea, entrega, dia, atrasadas, enRevision, enEspera, libre: !linea.filas.length && !entrega && !atrasadas && !enRevision && !enEspera && !linea.vencidas.length }];
  })), [data, activos, hoy]);
  const cifras = useMemo(() => cifrasDePersonas(activos, { cargas, dias: new Map([...fichas].map(([id, f]) => [id, f.dia])) }), [activos, cargas, fichas]);
  const [cifra, setCifra] = useState(null);
  const elegida = cifras.find((c) => c.id === cifra) ?? null;
  const enOrden = (personas) => (elegida ? [...personas].sort((a, b) => elegida.ids.has(b.id) - elegida.ids.has(a.id)) : personas);

  // La cara viaja entre la tarjeta y la ficha, y la lista vuelve a su altura.
  const raiz = useRef(null);
  const [vuelve, setVuelve] = useState(false);
  useLayoutEffect(() => {
    const el = raiz.current;
    const caras = () => [...el.querySelectorAll('[data-persona]')].map((b) => [b.dataset.persona, b.querySelector('.avatar')]);
    volverAAltura(el);
    if (caras().map(([id, cara]) => llegarCara(id, cara)).some(Boolean)) setVuelve(true);
    return () => { recordarCaras(caras()); recordarAltura(el); };
  }, []);

  return (
    <div className="per-tablero" ref={raiz}>
      <Reacomodo clave={cifra ?? ''} raiz={raiz} piezas="[data-pieza]" />
      {activos.length > 1 && <Cifras cifras={cifras} elegida={elegida?.id} onElegir={setCifra} />}
      {activos.length === 0 && <EmptyState variant="compact" Icon={IconEquipo} title="Sin integrantes activos" />}
      {grupos.map(({ grupo, id, nombre, personas }, indice) => {
        const esMio = perfil.grupo?.id === id;
        const ocupadas = enOrden(personas.filter((p) => !fichas.get(p.id).libre));
        const libres = enOrden(personas.filter((p) => fichas.get(p.id).libre));
        const tarjetas = (gente) => gente.map((p) => (
          <Tarjeta key={p.id} persona={p} ficha={fichas.get(p.id)} hoy={hoy} sombras={sombras.get(p.id)} carga={cargas.get(p.id)} esYo={perfil.yo?.id === p.id} apagada={Boolean(elegida) && !elegida.ids.has(p.id)} />
        ));
        return (
          <section key={id} className="per-grupo" aria-label={nombre}>
            <CabezaGrupo nombre={nombre} cuenta={personas.length} esMio={esMio}>
              {grupo && (
                <MenuEquipo label={`Más acciones de ${nombre}`} items={[
                  ...(enTelefono ? [{ label: 'Estructura del equipo', icon: <IconOrganigrama aria-hidden="true" />, onClick: onEstructura }] : []),
                  { label: esMio ? 'Ya no es mi equipo' : 'Es mi equipo', icon: esMio ? <IconPendiente aria-hidden="true" /> : <IconActual aria-hidden="true" />, onClick: () => onMiEquipo(esMio ? null : grupo) },
                  { label: 'Cambiar nombre', icon: <IconEditar aria-hidden="true" />, onClick: () => onEditarGrupo(grupo) },
                  { type: 'divider' },
                  { label: 'Eliminar grupo', icon: <IconEliminar aria-hidden="true" />, onClick: () => onEliminarGrupo({ grupo, integrantes: personas }) },
                ]} />
              )}
              {enTelefono && indice === 0 && (
                <span className="per-agregar">
                  {!grupo && <IconButton label="Estructura del equipo" Icon={IconOrganigrama} onClick={onEstructura} />}
                  <button ref={agregarRef} type="button" className="btn-cta" aria-label="Agregar integrante" onClick={onAgregar}><IconAgregar aria-hidden="true" /></button>
                </span>
              )}
            </CabezaGrupo>
            {personas.length === 0 && <p className="per-grupo-vacio">Sin integrantes</p>}
            {ocupadas.length > 0 && <ul className={`per-tarjetas${vuelve ? '' : ' se-arma'}`}>{tarjetas(ocupadas)}</ul>}
            {libres.length > 0 && <ul className={`per-tarjetas per-libres${vuelve ? '' : ' se-arma'}`}>{tarjetas(libres)}</ul>}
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
