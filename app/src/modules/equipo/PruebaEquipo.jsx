// Prueba con el equipo (tanda 7; plan v1 › «Cómo saber si la prueba
// funcionó»). Solo coordinación. Las medidas se fijaron antes de empezar y se
// leen solas del registro de actividad y de los datos: si entran por su
// cuenta, si envían por la app, si atienden a tiempo y cuánto tardan tus
// revisiones. Sin rojo: lo que no se cumple dice «Todavía no».
import { useEffect, useMemo, useState } from 'react';
import { Selector } from '@astryxdesign/core/Selector';
import { useStore } from '../../lib/store.jsx';
import { addDays, hoyISO } from '../../lib/domain.js';
import { fraseDeMedida, medidasDePrueba, META_DIAS_POR_SEMANA, personasEnPrueba } from '../../lib/medidas-prueba.js';
import { Cifras, EmptyState, PageHeader, ViewRegion } from '../../components/ui.jsx';
import { IconEquipo } from '../../lib/icons.js';
import { AnilloDistribucion } from '../../components/graficos.jsx';
import '../puerto/hoy.css';
import './prueba-equipo.css';

const EN_LA_NUBE = import.meta.env.VITE_BACKEND === 'nube';
const EN_LA_DEMO = Boolean(import.meta.env.DEV) && typeof window !== 'undefined' && !window.arttracker
  && new URLSearchParams(window.location.search).has('demo');
const RANGOS = [
  { value: '14', label: 'Últimas 2 semanas' },
  { value: '28', label: 'Últimas 4 semanas' },
  { value: '56', label: 'Últimas 8 semanas' },
];

// Visitas de ejemplo para la demo: días fijos por persona, nunca datos reales.
function visitasDeDemo(data, desde, hasta) {
  const salida = [];
  personasEnPrueba(data).forEach((persona, i) => {
    for (let dia = desde, n = 0; dia <= hasta; dia = addDays(dia, 1), n += 1) {
      if ((n + i) % 7 < (i === 0 ? 4 : 2)) salida.push({ en: `${dia}T15:00:00.000Z`, accion: 'visita', quien: { personaId: persona.id } });
    }
  });
  return salida;
}

// El registro de actividad del rango: en la web, GET /api/actividad; en la
// demo, visitas de ejemplo; en la app de escritorio, nada (se dice).
function useActividad(data, desde, hasta) {
  const [estado, setEstado] = useState({ actividad: [], fuente: EN_LA_NUBE ? 'cargando' : (EN_LA_DEMO ? 'demo' : 'sin_servidor') });
  useEffect(() => {
    if (!EN_LA_NUBE) {
      setEstado({ actividad: EN_LA_DEMO ? visitasDeDemo(data, desde, hasta) : [], fuente: EN_LA_DEMO ? 'demo' : 'sin_servidor' });
      return undefined;
    }
    let vivo = true;
    setEstado((e) => ({ ...e, fuente: 'cargando' }));
    const q = new URLSearchParams({ desde, hasta, limite: '1000' });
    fetch(`/api/actividad?${q}`, { credentials: 'same-origin', cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((r) => { if (vivo) setEstado({ actividad: r?.actividad ?? [], fuente: r ? 'servidor' : 'error', truncado: Boolean(r?.truncado) }); })
      .catch(() => { if (vivo) setEstado({ actividad: [], fuente: 'error' }); });
    return () => { vivo = false; };
  }, [data, desde, hasta]);
  return estado;
}

const PALABRA = (cumple) => (cumple === null ? 'Por ver' : cumple ? 'Se cumple' : 'Todavía no');
const TONO = (cumple) => (cumple === null ? 'pendiente' : cumple ? 'hecho' : 'espera');

function Medida({ titulo, meta, valor, total, frase, cumple }) {
  return (
    <li className="prueba-medida" data-tono={TONO(cumple)}>
      <AnilloDistribucion
        titulo={`${titulo}: ${total ? `${valor} de ${total}` : 'sin datos todavía'}`}
        size={64}
        partes={total ? [
          { valor, nombre: 'Sí', color: cumple ? 'var(--success)' : 'var(--primary)' },
          { valor: total - valor, nombre: 'Todavía no', color: 'var(--surface-deep)' },
        ] : []}
        centro={total ? valor : '—'}
        centroEtiqueta={total ? `de ${total}` : null}
      />
      <span className="prueba-medida-texto">
        <strong>{titulo}</strong>
        <span>{frase}</span>
        <small>Meta: {meta}</small>
      </span>
      <span className="prueba-medida-estado">{PALABRA(cumple)}</span>
    </li>
  );
}

function Persona({ medida }) {
  const { persona, visitas, versiones, observaciones, conTrabajo } = medida;
  const juzgadas = visitas.porSemana.filter((s) => s.completa);
  const buenas = juzgadas.filter((s) => s.dias >= visitas.meta).length;
  return (
    <section className="panel prueba-persona" aria-labelledby={`prueba-${persona.id}`}>
      <h2 id={`prueba-${persona.id}`} className="hoy-grupo-titulo">{persona.nombre}</h2>
      {!conTrabajo && <p className="prueba-nota">Todavía no tiene productos ni actividades a su cargo.</p>}
      <ul className="prueba-medidas">
        <Medida titulo="Entra por su cuenta" meta={`${META_DIAS_POR_SEMANA} días o más cada semana`}
          valor={buenas} total={juzgadas.length} frase={fraseDeMedida(visitas, 'visitas')} cumple={visitas.cumple} />
        <Medida titulo="Envía por la app" meta="8 de cada 10 versiones, o más"
          valor={versiones.porApp} total={versiones.total} frase={fraseDeMedida(versiones, 'versiones')} cumple={versiones.cumple} />
        <Medida titulo="Atiende a tiempo" meta="8 de cada 10 observaciones dentro del plazo, o más"
          valor={observaciones.aTiempo} total={observaciones.aTiempo + observaciones.fuera}
          frase={fraseDeMedida(observaciones, 'observaciones')} cumple={observaciones.cumple} />
      </ul>
      {visitas.porSemana.length > 0 && (
        <p className="prueba-nota">
          Días que entró: {visitas.porSemana.map((s) => `${s.dias} la semana del ${Number(s.desde.slice(8))}/${Number(s.desde.slice(5, 7))}${s.completa ? '' : s.enCurso ? ' (en curso)' : ' (solo una parte)'}`).join(', ')}.
        </p>
      )}
    </section>
  );
}

const diasEnPalabras = (n) => (n === null ? null : n < 1 ? 'menos de un día' : n === 1 ? 'un día' : `${String(n).replace('.', ',')} días`);

export default function PruebaEquipo() {
  const { data } = useStore();
  const hoy = hoyISO();
  const [rango, setRango] = useState('14');
  const hasta = hoy;
  const desde = addDays(hoy, -(Number(rango) - 1));
  const { actividad, fuente, truncado } = useActividad(data, desde, hasta);
  const medidas = useMemo(() => medidasDePrueba({ data, actividad, desde, hasta, hoy }), [data, actividad, desde, hasta, hoy]);
  const { personas, revisiones } = medidas;
  const cumplen = personas.filter((p) => [p.visitas.cumple, p.versiones.cumple, p.observaciones.cumple].every((c) => c !== false)).length;

  return (
    <div className="page-frame prueba-equipo-frame">
      <PageHeader
        eyebrow="Equipo"
        title="Prueba con el equipo"
        meta={<Cifras items={[
          personas.length > 0 && { valor: personas.length, etiqueta: personas.length === 1 ? 'persona en prueba' : 'personas en prueba' },
          personas.length > 0 && { valor: cumplen, etiqueta: cumplen === 1 ? 'va bien en todo' : 'van bien en todo' },
        ]} />}
        action={<Selector label="Periodo" isLabelHidden options={RANGOS} value={rango} onChange={(v) => setRango(v || '14')} />}
      />
      <div className="page-frame-body es-workbench">
        <div className="prueba-equipo hoy-lectura">
          {fuente === 'sin_servidor' && (
            <p className="prueba-aviso">Las visitas se leen del servidor: ábrelo en la app web para ver si entran por su cuenta.</p>
          )}
          {fuente === 'error' && <p className="prueba-aviso">No se pudo leer el registro de actividad. Las demás medidas salen de los datos.</p>}
          {fuente === 'demo' && personas.length > 0 && <p className="prueba-aviso">Demo: las visitas son de ejemplo.</p>}
          {truncado && <p className="prueba-aviso">El periodo tiene mucha actividad y se leyó solo una parte: elige uno más corto.</p>}
          {personas.length === 0 ? (
            // Sin nadie en prueba no hay «lo suyo» que revisar: un vacío que
            // dice qué es esto y cómo empezar, sin cifras en 0 ni cajas sueltas.
            // En su región, como las pestañas hermanas de Equipo (18 dic):
            // suelto sobre el fondo era la única vista sin marco.
            <ViewRegion center label="Nadie en prueba" className="prueba-equipo-vacio">
              <EmptyState
                Icon={IconEquipo}
                title="Todavía nadie está en prueba"
                description="Aquí ves si las personas que prueban primero entran a la app, envían versiones y anotan observaciones. Elígelas en Ajustes del espacio › «Quiénes prueban primero»; la sugerencia es dos personas durante dos semanas."
              />
            </ViewRegion>
          ) : (
            <>
              {personas.map((m) => <Persona key={m.persona.id} medida={m} />)}
              <section className="panel prueba-persona" aria-labelledby="prueba-revisiones">
                <h2 id="prueba-revisiones" className="hoy-grupo-titulo">Tus revisiones</h2>
                <p className="prueba-nota">
                  {revisiones.cerradas
                    ? `Cerraste ${revisiones.cerradas} ${revisiones.cerradas === 1 ? 'revisión' : 'revisiones'} de lo suyo; la mitad tardó ${diasEnPalabras(revisiones.medianaDias)} o menos desde que llegó la versión.`
                    : 'Todavía no cierras revisiones de lo suyo en este periodo.'}
                </p>
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
