// Lo que se abre en la fila de un proyecto (Todos los proyectos): qué se movió,
// qué viene y qué falta. Solo lectura. Sin frases de relleno ni conteos en
// cero (dueño, 18 dic).
import { fmtCorto } from '../../lib/domain.js';
import { fechaCercana } from '../../lib/resumen-operativo.js';
import { useIrA } from '../../app/ir-a.jsx';
import { IconPasaA } from '../../lib/icons.js';
import './detalle-proyecto.css';

function Bloque({ titulo, vacio, mas = 0, children }) {
  return (
    <section className="resumen-bloque">
      <h3>{titulo}</h3>
      {children ?? <p className="resumen-bloque-vacio">{vacio}</p>}
      {mas > 0 && <p className="resumen-bloque-mas">Y {mas} más</p>}
    </section>
  );
}

export default function DetalleProyecto({ id, proyecto, referenciaTexto, hoy }) {
  // Estos enlaces llevan a un lugar concreto: guardan el retorno.
  const irA = useIrA();
  const { salud, paso, viene, necesita } = proyecto;
  // La salud ya está en la fila: el bloque sale si agrega el corrimiento de la
  // fecha final o el siguiente paso.
  const conComoVa = necesita.items.length === 0 || (proyecto.fechaFinal.actual && proyecto.fechaFinal.dias !== 0);
  return (
    <div className="resumen-detalle" id={id}>
      {conComoVa && <Bloque titulo="Estado">
        <dl className="resumen-como-va">
          <div><dt>Salud</dt><dd><b>{salud.label}</b><span className="tnum">{salud.puntaje} de 100</span></dd></div>
          {/* La fecha final ya está en la fila: aquí solo si se movió frente al plan aprobado. */}
          {proyecto.fechaFinal.actual && proyecto.fechaFinal.dias !== 0 && (
            <div><dt>Fecha final</dt><dd>
              <span className="tnum" data-movida={proyecto.fechaFinal.dias > 0 ? 'postergada' : 'adelantada'}>
                {proyecto.fechaFinal.dias > 0 ? 'Se postergó' : 'Se adelantó'} {Math.abs(proyecto.fechaFinal.dias)} {Math.abs(proyecto.fechaFinal.dias) === 1 ? 'día' : 'días'}. Plan aprobado: {fmtCorto(proyecto.fechaFinal.aprobada)}
              </span>
            </dd></div>
          )}
          {/* Con alertas, «Pendientes» ya dice qué hacer; sin ellas, esta es la guía. */}
          {necesita.items.length === 0 && (
            <div><dt>Siguiente paso</dt><dd><span>{salud.accionSiguiente}</span></dd></div>
          )}
        </dl>
      </Bloque>}
      <Bloque titulo={`Movimientos ${referenciaTexto}`} vacio="Sin movimientos en este periodo" mas={paso.mas}>
        {(paso.items.length > 0 || paso.conversado) ? (
          <>
            {paso.conversado && (
              <blockquote className="resumen-conversado">
                <small>Registrado {['Hoy', 'Ayer'].includes(fechaCercana(paso.conversado.fecha, hoy))
                  ? fechaCercana(paso.conversado.fecha, hoy).toLocaleLowerCase('es')
                  : `el ${fmtCorto(paso.conversado.fecha)}`}</small>
                <span>{paso.conversado.texto}</span>
              </blockquote>
            )}
            {paso.items.length > 0 && (
              <ul className="resumen-lista">
                {paso.items.map((hecho, indice) => (
                  <li key={`${hecho.fecha}-${indice}`} data-tipo={hecho.tipo}>
                    <time className="tnum" dateTime={hecho.fecha}>{fechaCercana(hecho.fecha, hoy)}</time>
                    <span>{hecho.texto}{hecho.detalle && <small>{hecho.detalle}</small>}</span>
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : null}
      </Bloque>
      <Bloque titulo="Próximas dos semanas" vacio="Nada programado" mas={viene.mas}>
        {viene.items.length > 0 ? (
          <ul className="resumen-lista">
            {viene.items.map((item, indice) => (
              <li key={`${item.fecha}-${indice}`}>
                <time className="tnum" dateTime={item.fecha}>{fechaCercana(item.fecha, hoy)}</time>
                <span>{item.texto}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </Bloque>
      <Bloque titulo="Pendientes" vacio="Nada pendiente" mas={necesita.mas}>
        {necesita.items.length > 0 ? (
          <ul className="resumen-lista resumen-necesita">
            {necesita.items.map((item, indice) => (
              <li key={indice} data-prioridad={item.prioridad}>
                <i aria-hidden="true" />
                <span>
                  {item.texto}
                  {item.detalle && <small>{item.detalle}</small>}
                  {item.destino && irA && (
                    <button type="button" className="resumen-ir" onClick={() => irA(item.destino.ruta, { destacar: item.destino.destacar })}>
                      {item.destino.etiqueta}<IconPasaA aria-hidden="true" />
                    </button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </Bloque>
    </div>
  );
}
