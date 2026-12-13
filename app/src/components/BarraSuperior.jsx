import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MobileNav } from '@astryxdesign/core/MobileNav';
import { SideNavItem, SideNavSection } from '@astryxdesign/core/SideNav';
import { IconAjustes, IconBuscar, IconPanelLateral } from '../lib/icons.js';
import { seccionesDelPanel } from '../lib/barra-telefono.js';

// Arriba en el teléfono, como Drive (dueño, 13 dic 2026): el botón del panel
// lateral, el buscador como una barra («Buscar en ArtTracker») y Ajustes.
// El panel lista los lugares de cada grupo (lo que en escritorio muestra la
// C del riel). Bajo 768 px; en escritorio no se dibuja (CSS).
export default function BarraSuperior({ grupos, seccionActivaId, onBuscar, onAjustes }) {
  const navigate = useNavigate();
  const [abierto, setAbierto] = useState(false);
  const panel = seccionesDelPanel(grupos, seccionActivaId);
  const ir = (to) => (e) => {
    e?.preventDefault?.();
    setAbierto(false);
    navigate(to);
  };

  return (
    <div className="barra-superior">
      <button type="button" className="barra-superior-boton" aria-label="Abrir el panel" onClick={() => setAbierto(true)}>
        <IconPanelLateral aria-hidden="true" />
      </button>
      <button type="button" className="barra-superior-buscar" onClick={onBuscar}>
        <IconBuscar aria-hidden="true" />
        <span>Buscar en ArtTracker</span>
      </button>
      <button type="button" className="barra-superior-boton" aria-label="Ajustes" onClick={onAjustes}>
        <IconAjustes aria-hidden="true" />
      </button>
      <MobileNav isOpen={abierto} onOpenChange={setAbierto} side="start" header="ArtTracker">
        {panel.map((g) => (
          <SideNavSection key={g.id} title={g.titulo}>
            {g.items.map((i) => (
              <SideNavItem key={i.id} label={i.titulo} href={i.to} isSelected={i.activo} onClick={ir(i.to)} />
            ))}
          </SideNavSection>
        ))}
        <SideNavSection title="Más">
          <SideNavItem label="Ajustes" onClick={(e) => { e?.preventDefault?.(); setAbierto(false); onAjustes(); }} />
        </SideNavSection>
      </MobileNav>
    </div>
  );
}
