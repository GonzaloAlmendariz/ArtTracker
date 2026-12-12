// «Soy yo» junto a «Quién registra» (revisión del 12 dic). La app la usa una
// sola persona: antes el aviso mandaba a Equipo › Integrantes, un módulo que
// nace apagado, así que la pregunta volvía en cada reporte. Un toque guarda a
// la persona elegida como el perfil propio y el campo deja de aparecer.
import { actualizarMiPerfil } from '../lib/mutators.js';

export default function BotonSoyYo({ autorId, mutate }) {
  if (!autorId || !mutate) return null;
  return (
    <button type="button" className="boton-soy-yo"
      onClick={() => mutate(actualizarMiPerfil({ responsableId: autorId }))}>
      Soy yo, no volver a preguntar
    </button>
  );
}
