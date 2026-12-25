// El buscador de las notas: lo escrito y, como cápsulas, la actividad, la persona
// o el mes con que se filtra. El que calza con lo que se escribe se ofrece al
// lado: se pone con Tab o con un toque, y se quita con su X o con la tecla de borrar.
import { useRef } from 'react';
import { Avatar, IconButton } from '../../../components/ui.jsx';
import { IconActividades, IconBuscar, IconCerrar, IconSecCalendario } from '../../../lib/icons.js';

const mayuscula = (texto) => `${texto.charAt(0).toLocaleUpperCase('es')}${texto.slice(1)}`;
export function Filtro({ filtro }) {
  return (
    <>
      {filtro.tipo === 'persona' ? <Avatar resp={filtro.persona} title="" /> : filtro.tipo === 'mes' ? <IconSecCalendario aria-hidden="true" /> : <IconActividades aria-hidden="true" />}
      <span>{mayuscula(filtro.texto)}</span>
    </>
  );
}

export default function Buscar({ valor, alCambiar, dice, filtros = [], alFiltrar = () => {}, oferta = null }) {
  const campo = useRef(null);
  const poner = () => {
    const { deja, ...filtro } = oferta;
    alFiltrar([...filtros, filtro]);
    alCambiar(deja);
    campo.current.focus();
  };
  const quitar = (filtro) => { alFiltrar(filtros.filter((f) => f !== filtro)); campo.current.focus(); };
  const tecla = (e) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'Tab' && !e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey && oferta) { e.preventDefault(); poner(); }
    if (e.key === 'Backspace' && !valor && filtros.length) { e.preventDefault(); quitar(filtros.at(-1)); }
  };
  return (
    <div className="nt-buscar" role="search" onMouseDown={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); campo.current.focus(); } }}>
      <IconBuscar aria-hidden="true" />
      {filtros.map((f) => (
        <button key={f.id} type="button" className="nt-filtro" aria-label={`Quitar ${f.texto}`} title="Quitar" onClick={() => quitar(f)}><Filtro filtro={f} /><IconCerrar aria-hidden="true" /></button>
      ))}
      <input ref={campo} type="search" value={valor} onChange={(e) => alCambiar(e.target.value)} onKeyDown={tecla} placeholder={filtros.length ? '' : dice} aria-label={dice} aria-describedby={oferta ? 'nt-oferta' : undefined} />
      {oferta && <button key={oferta.id} id="nt-oferta" type="button" className="nt-filtro es-oferta" aria-label={`Filtrar por ${oferta.texto}, con Tab`} onMouseDown={(e) => e.preventDefault()} onClick={poner}><Filtro filtro={oferta} /><kbd aria-hidden="true">Tab</kbd></button>}
      {(valor || filtros.length > 0) && <span className="nt-borrar"><IconButton label="Borrar lo buscado" Icon={IconCerrar} onClick={() => { alCambiar(''); alFiltrar([]); campo.current.focus(); }} /></span>}
    </div>
  );
}
