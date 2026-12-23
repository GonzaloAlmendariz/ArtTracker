// Lo común de Equipo (23 dic 2026): Personas, Carga y Funciones nombran a la
// gente, su semana y su grupo con las mismas piezas, para leerse como un solo
// lugar. Tocar a alguien abre su ficha desde cualquiera de las tres.
import { useIrA } from '../../app/ir-a.jsx';
import { Avatar } from '../../components/ui.jsx';
import { ROL_LABEL } from '../../lib/domain.js';
import { rutaPersona } from '../../lib/que-te-toca.js';
import './piezas-equipo.css';

export { rutaPersona };
export const fmtDias = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(1).replace('.', ','));
export const cargoDe = (persona) => (persona.rol && persona.rol !== 'sin_definir' ? ROL_LABEL[persona.rol] : null);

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

// "2 de 5 días" con su barra; sin nada, "Libre"; pasado de lo que cabe, la barra
// entera es lo que tiene y lo que no cabe en la semana va en rojo.
export function MedidorDias({ dias, capacidad, className = '', ...resto }) {
  const sobra = Math.round((dias - capacidad) * 10) / 10;
  const entera = Math.max(dias, capacidad) || 1;
  return (
    <span className={`medidor-dias tnum ${className}`.trim()} data-sobre={sobra > 0 ? '' : undefined} {...resto}>
      <span className="medidor-dias-cifra">
        {dias > 0 ? <><strong>{fmtDias(dias)}</strong> de {fmtDias(capacidad)} días</> : <strong>Libre</strong>}
        {sobra > 0 && <em>{fmtDias(sobra)} de más</em>}
      </span>
      <i aria-hidden="true">
        <b style={{ width: `${(Math.min(dias, capacidad) / entera) * 100}%` }} />
        {sobra > 0 && <b data-sobra="" style={{ width: `${(sobra / entera) * 100}%` }} />}
      </i>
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
