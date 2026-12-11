import { useMemo } from 'react';
import { EmptyState, QuietAction, ViewGrid, ViewRegion } from '../../components/ui.jsx';
import ProyectoIdentidad from '../../components/ProyectoIdentidad.jsx';
import { resumenDeHoy } from '../../lib/hoy.js';
import { diaEnFrase } from '../../lib/revision.js';
import { IconSecReporte } from '../../lib/icons.js';
import './hoy.css';

// Hoy (núcleo simple, dic 2026): el inicio de la app. Una frase con lo que
// hay que atender y tres listas cortas: por revisar, esperas y entregas de la
// semana. Cada fila lleva a su lugar, donde están los botones de siempre
// (Devolver, Dar visto bueno, Llegó la respuesta…).
const MAXIMO = 6;
const conMayuscula = (texto) => (texto ? texto[0].toUpperCase() + texto.slice(1) : texto);

export default function Hoy({ data, hoy, navegar }) {
  const r = useMemo(() => resumenDeHoy(data, hoy), [data, hoy]);
  const irA = (ruta) => navegar?.(ruta);
  const proyectoDe = (id) => data.proyectos.find((p) => p.id === id) ?? null;

  return (
    <ViewGrid template="rows-band-main" className="hoy">
      <section className="panel hoy-frase" aria-label="Resumen del día">
        <p>{r.frase}</p>
        <button type="button" className="btn-ghost" onClick={() => irA('/gestion-area/reporte')}>
          <IconSecReporte aria-hidden="true" /> Escribir el reporte del día
        </button>
      </section>

      <ViewGrid template="cols-thirds" className="hoy-columnas">
        <ViewRegion eyebrow="Tu revisión" title="Por revisar" meta={`${r.porRevisar.length + r.correccionesVencidas.length}`} flush bodyClassName="hoy-lista">
          {r.porRevisar.length + r.correccionesVencidas.length === 0 ? (
            <EmptyState variant="compact" title="Nada por revisar" description="Cuando te envíen un producto aparece aquí." />
          ) : (
            <ul>
              {[...r.porRevisar, ...r.correccionesVencidas].slice(0, MAXIMO).map((item) => (
                <li key={item.id}>
                  <button type="button" className="hoy-fila" onClick={() => irA('/panorama/revisiones')}>
                    <ProyectoIdentidad proyecto={proyectoDe(item.proyecto.id) ?? item.proyecto} mostrarCodigo={false} />
                    <strong>{item.entregable.nombre}</strong>
                    <small>{item.ciclo.fase === 'comentarios' ? 'Corrección con plazo vencido' : item.ciclo.fase === 'listo' ? 'Espera tu revisión' : 'En tu revisión'}</small>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <QuietAction onClick={() => irA('/panorama/revisiones')}>Abrir Por revisar</QuietAction>
        </ViewRegion>

        <ViewRegion eyebrow="De otros" title="Esperas" meta={r.esperasVencidas.length ? `${r.esperasVencidas.length} sin respuesta a tiempo` : `${r.esperas.length}`} flush bodyClassName="hoy-lista">
          {r.esperas.length === 0 ? (
            <EmptyState variant="compact" title="No esperas nada de nadie" description="Lo que pides a otros y aún no llega aparece aquí." />
          ) : (
            <ul>
              {r.esperas.slice(0, MAXIMO).map((item) => (
                <li key={item.id}>
                  <button type="button" className="hoy-fila" data-tono={item.vencida ? 'atraso' : undefined} onClick={() => irA('/panorama/esperas')}>
                    <ProyectoIdentidad proyecto={proyectoDe(item.proyectoId)} mostrarCodigo={false} />
                    <strong>{item.que ?? item.destraba ?? 'Respuesta pendiente'}</strong>
                    <small>
                      {item.de ? `De ${item.de}` : 'Sin indicar de quién'}
                      {item.hasta ? ` · ${item.vencida ? 'debía llegar' : 'hasta'} ${diaEnFrase(item.hasta, hoy)}` : ''}
                    </small>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <QuietAction onClick={() => irA('/panorama/esperas')}>Abrir Esperas</QuietAction>
        </ViewRegion>

        <ViewRegion eyebrow="Próximos 7 días" title="Entregas" meta={`${r.entregas.length}`} flush bodyClassName="hoy-lista">
          {r.entregas.length === 0 ? (
            <EmptyState variant="compact" title="Sin entregas esta semana" description="Los entregables al cliente con fecha cercana aparecen aquí." />
          ) : (
            <ul>
              {r.entregas.slice(0, MAXIMO).map((item) => (
                <li key={item.id}>
                  <button type="button" className="hoy-fila" data-tono={item.vencida ? 'atraso' : undefined}
                    onClick={() => irA(`/proyectos/${encodeURIComponent(item.proyecto.id)}/insumos-entregables?entregable=${encodeURIComponent(item.entregableId)}`)}>
                    <ProyectoIdentidad proyecto={proyectoDe(item.proyecto.id) ?? item.proyecto} mostrarCodigo={false} />
                    <strong>{item.nombre}</strong>
                    <small>{item.vencida ? `Atrasada, era ${diaEnFrase(item.fecha, hoy)}` : conMayuscula(diaEnFrase(item.fecha, hoy))}</small>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <QuietAction onClick={() => irA('/panorama/vista-general')}>Ver la cartera</QuietAction>
        </ViewRegion>
      </ViewGrid>
    </ViewGrid>
  );
}
