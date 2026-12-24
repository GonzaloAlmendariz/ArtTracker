// La cabecera del cronograma en su propia ventana (lib/entre-ventanas.js): qué
// proyecto es, con un menú para pasar a otro, y la reunión en la que queda lo
// que se mueva.
import { useContext, useState } from 'react';
import { DropdownMenu } from '@astryxdesign/core/DropdownMenu';
import { ProyectosContext } from '../../components/CambiarProyecto.jsx';
import IconoProyecto from '../../components/IconoProyecto.jsx';
import { cambiarDeProyecto } from '../../lib/barra-telefono.js';
import { colorPintado } from '../../lib/colorProyecto.js';
import { useReunionAbierta } from '../../lib/entre-ventanas.js';
import { IconSecReuniones } from '../../lib/icons.js';
import { conDia, deIso } from '../../lib/notas-plan/dias.js';

export default function CabeceraDeVentana({ proyecto }) {
  const objeto = useContext(ProyectosContext);
  const reunion = useReunionAbierta();
  // Al terminarla se dice: lo que se mueva desde ahí ya no queda en ella.
  const [hubo, setHubo] = useState(false);
  if (reunion && !hubo) setHubo(true);
  const { otros } = cambiarDeProyecto({ ...objeto, proyecto });
  return (
    <header className="page-frame-header ventana-cabeza" style={{ '--p-color': colorPintado(proyecto.color) }}>
      <h1 className="sr-only">Cronograma de {proyecto.nombre}</h1>
      <DropdownMenu
        className="app-dropdown-menu"
        placement="below"
        button={{ label: proyecto.nombre, variant: 'ghost', icon: <IconoProyecto proyecto={proyecto} size="estandar" />, tooltip: 'Cambiar de proyecto' }}
        items={otros.map((p) => ({ label: p.nombre, icon: <IconoProyecto proyecto={p} size="estandar" />, onClick: () => objeto.onSeleccionar(p.id) }))}
      />
      {reunion && <span className="ventana-reunion"><IconSecReuniones aria-hidden="true" />{reunion.titulo || `Reunión del ${conDia(deIso(reunion.fecha))}`}</span>}
      {!reunion && hubo && <span className="ventana-reunion" role="status"><IconSecReuniones aria-hidden="true" />Reunión terminada</span>}
    </header>
  );
}
