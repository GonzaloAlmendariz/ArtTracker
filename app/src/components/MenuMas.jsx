// "…": las acciones de una fila que no hace falta tener siempre a la vista.
import { DropdownMenu } from '@astryxdesign/core/DropdownMenu';
import { IconMas } from '../lib/icons.js';

export default function MenuMas({ label, items }) {
  if (!items.length) return null;
  return (
    <DropdownMenu
      className="app-dropdown-menu"
      button={{ label, isIconOnly: true, tooltip: 'Más acciones', variant: 'ghost', size: 'sm', icon: <IconMas aria-hidden="true" /> }}
      hasChevron={false}
      menuWidth="var(--popover-menu-width)"
      items={items}
    />
  );
}
