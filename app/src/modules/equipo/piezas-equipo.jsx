// Lo común de Equipo (23 dic 2026): Personas, Carga y Funciones nombran a la
// gente, su semana y su grupo con las mismas piezas, para leerse como un solo
// lugar. Tocar a alguien abre su ficha desde cualquiera de las tres.
import { useIrA } from '../../app/ir-a.jsx';
import MedidorCarga from '../../components/MedidorCarga.jsx';
import { Avatar } from '../../components/ui.jsx';
import { fmtCorto, ROL_LABEL } from '../../lib/domain.js';
import { IconAusencia, IconEstudio, IconVacaciones } from '../../lib/icons.js';
import { rutaPersona } from '../../lib/que-te-toca.js';
import './piezas-equipo.css';

export { rutaPersona };
export const fmtDias = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(1).replace('.', ','));
export const cargoDe = (persona) => (persona.rol && persona.rol !== 'sin_definir' ? ROL_LABEL[persona.rol] : null);

// El dibujo y la palabra de una ausencia. El motivo entero no cabe en una celda.
export const iconoDeAusencia = (motivo = '') => (/vacacion/i.test(motivo) ? IconVacaciones : /estudi|ex[aá]men|clase|universidad/i.test(motivo) ? IconEstudio : IconAusencia);
export const palabraDeAusencia = (motivo = '') => (/vacacion/i.test(motivo) ? 'Vacaciones' : /ex[aá]men/i.test(motivo) ? 'Exámenes' : 'No está');

export const MarcaTu = ({ children = 'Tú' }) => <em className="equipo-marca-tu">{children}</em>;

// La cara, el nombre y el cargo. `detalle` reemplaza al cargo; `fijo` la deja
// como lectura, sin abrir la ficha.
export function QuienEs({ persona, esYo = false, detalle, fijo = false, className = '' }) {
  const irA = useIrA();
  const segunda = detalle ?? cargoDe(persona);
  const Etiqueta = fijo ? 'span' : 'button';
  return (
    <Etiqueta
      className={`quien-es ${className}`.trim()}
      {...(fijo ? {} : { type: 'button', title: `Ver la ficha de ${persona.nombre}`, onClick: () => irA(rutaPersona(persona.id), { destacar: false }) })}
    >
      <Avatar resp={persona} title="" />
      <span className="quien-es-texto">
        <strong>{persona.nombre}{esYo && <MarcaTu />}</strong>
        {segunda && <small>{segunda}</small>}
      </span>
    </Etiqueta>
  );
}

// "2 de 5 días" con su barra por proyecto, la misma de Carga; sin nada, "Libre".
// La línea roja marca hasta dónde cabe. Quien no está esa semana no sale libre,
// ni quien tiene algo vencido sin terminar.
export const regresa = ({ vuelve }) => (vuelve ? `Vuelve el ${fmtCorto(vuelve)}` : null);
export const asignados = (dias) => `${fmtDias(dias)} ${dias === 1 ? 'día asignado' : 'días asignados'}`;
// `queda`: desde el martes la cifra es de hoy al viernes: "3 en 1 día".
export const enDias = (capacidad, queda) => `${queda ? 'en' : 'de'} ${fmtDias(capacidad)} ${queda && capacidad === 1 ? 'día' : 'días'}`;
export function MedidorDias({ dias, capacidad, queda = false, partes, sinTerminar = 0, ausencia = null, sobraBoton = null, className = '', ...resto }) {
  const sobra = Math.round((dias - capacidad) * 10) / 10;
  if (ausencia) {
    return (
      <span className={`medidor-dias tnum ${className}`.trim()} {...resto}>
        <span className="medidor-dias-cifra"><strong>{ausencia.motivo}</strong></span>
        {regresa(ausencia) && <span>{regresa(ausencia)}</span>}
        {dias > 0 && <span className="medidor-dias-cifra"><em>{asignados(dias)}</em></span>}
      </span>
    );
  }
  return (
    <span className={`medidor-dias tnum ${className}`.trim()} data-sobre={sobra > 0 ? '' : undefined} {...resto}>
      <span className="medidor-dias-cifra">
        {dias > 0 ? <><strong>{fmtDias(dias)}</strong> {enDias(capacidad, queda)}</> : sinTerminar > 0 ? <strong className="medidor-dias-vencido">{sinTerminar} sin terminar</strong> : <strong>{capacidad > 0 ? 'Libre' : queda ? 'Semana terminada' : 'No trabaja'}</strong>}
        {sobra > 0 && (sobraBoton ? sobraBoton(`${fmtDias(sobra)} de más`) : <em>{fmtDias(sobra)} de más</em>)}
      </span>
      <MedidorCarga partes={partes} dias={dias} capacidad={capacidad} />
    </span>
  );
}

// El grupo como título de su gente. `children`: sus acciones.
export function CabezaGrupo({ nombre, cuenta, esMio = false, children }) {
  return (
    <header className="cabeza-grupo">
      <h2>{nombre}</h2>
      {cuenta > 0 && <span className="tnum">{cuenta}</span>}
      {esMio && <MarcaTu>Tu equipo</MarcaTu>}
      {children}
    </header>
  );
}
