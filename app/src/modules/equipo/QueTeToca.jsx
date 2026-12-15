import ProyectoIdentidad from '../../components/ProyectoIdentidad.jsx';
import { MarcaEstado } from '../../components/Estado.jsx';
import { GRUPOS_QUE_TE_TOCA } from '../../lib/que-te-toca.js';
import { IconEstadoRevision, IconEstadoPorVencer, IconActualizar } from '../../lib/icons.js';

// «Qué te toca hoy» (tanda 6): arriba en el espacio de cada persona, en frases
// cortas que se leen en el celular entre reuniones. Tocar una abre su lugar.
const ICONO = { revision: IconEstadoRevision, atraso: IconEstadoPorVencer, cambios: IconActualizar };
const TONO = { atraso: 'por-vencer' };
const TOPE = 5;

export default function QueTeToca({ lectura, proyectoDe, navegar, grupos = GRUPOS_QUE_TE_TOCA, titulo = 'Qué te toca hoy', sinCabeza = false }) {
  if (sinCabeza && !grupos.some((g) => lectura.grupos[g.id]?.length)) return null;
  return (
    <section className="que-te-toca" aria-labelledby={sinCabeza ? undefined : 'que-te-toca-titulo'} aria-label={sinCabeza ? titulo : undefined}>
      {!sinCabeza && (
        <header className="que-te-toca-cabeza">
          <h2 id="que-te-toca-titulo" className="que-te-toca-titulo">{titulo}</h2>
          <p className="que-te-toca-frase">{lectura.frase}</p>
        </header>
      )}
      {grupos.map((g) => {
        const items = lectura.grupos[g.id] ?? [];
        if (!items.length) return null;
        const Icono = ICONO[g.id];
        return (
          <section key={g.id} className="hoy-grupo" data-grupo={`toca-${g.id}`} aria-label={g.titulo}>
            <div className="hoy-grupo-cabeza">
              <h3 className="hoy-grupo-titulo">{g.titulo} <span className="tnum">{items.length}</span></h3>
            </div>
            <ul>
              {items.slice(0, TOPE).map((item) => (
                <li key={item.clave}>
                  <button type="button" className="hoy-fila" onClick={() => navegar?.(item.ruta)}>
                    <Icono className="hoy-fila-icono" aria-hidden="true" />
                    <span className="hoy-fila-texto">
                      <strong>{item.texto}</strong>
                      <span className="hoy-fila-linea">
                        <ProyectoIdentidad proyecto={proyectoDe(item.proyectoId)} mostrarCodigo={false} />
                      </span>
                    </span>
                    {TONO[g.id]
                      ? <MarcaEstado tono={TONO[g.id]} className="hoy-fila-plazo">{item.detalle}</MarcaEstado>
                      : <span className="hoy-fila-plazo hoy-fila-fecha">{item.detalle}</span>}
                  </button>
                </li>
              ))}
            </ul>
            {items.length > TOPE && <p className="hoy-grupo-mas">y {items.length - TOPE} más</p>}
          </section>
        );
      })}
    </section>
  );
}
