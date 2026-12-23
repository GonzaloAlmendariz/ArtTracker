import { DropdownMenu } from '@astryxdesign/core/DropdownMenu';
import { IconMas } from '../../lib/icons.js';

// "Más acciones" de una persona o de un grupo.
export default function MenuEquipo({ label, items }) {
  return (
    <DropdownMenu
      className="app-dropdown-menu"
      button={{ label, isLabelHidden: true, isIconOnly: true, tooltip: 'Más acciones', variant: 'ghost', size: 'sm', icon: <IconMas aria-hidden="true" /> }}
      hasChevron={false}
      menuWidth="var(--popover-menu-width)"
      items={items}
    />
  );
}
