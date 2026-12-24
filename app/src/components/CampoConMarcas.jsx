// Un cuadro de texto donde se ve qué se entendió de cada parte: detrás de lo
// escrito va el mismo texto, invisible, con un fondo por tramo. Al compartir
// celda, el de atrás también le da el alto al cuadro.
import './campo-con-marcas.css';

export default function CampoConMarcas({ etiqueta, value, marcas, campoRef, ...resto }) {
  const partes = [];
  let u = 0;
  for (const m of marcas) {
    if (m.ini > u) partes.push(value.slice(u, m.ini));
    partes.push(<mark key={m.ini} data-tipo={m.tipo}>{value.slice(m.ini, m.fin)}</mark>);
    u = m.fin;
  }
  partes.push(value.slice(u));
  return (
    <div className="campo-con-marcas">
      <div aria-hidden="true">{value ? partes : resto.placeholder}{'\u200b'}</div>
      <textarea ref={campoRef} aria-label={etiqueta} value={value} rows={1} {...resto} />
    </div>
  );
}
