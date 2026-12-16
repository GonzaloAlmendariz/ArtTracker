import { useEffect, useState } from 'react';
import { pedirYo } from './como-equipo.js';
import { autorDeSesion } from './mutators.js';

// La persona de la sesión (app web): /api/yo una vez; mientras llega, la que
// ya firmó el historial, si hay.
export function usePersonaSesion() {
  const [persona, setPersona] = useState(() => autorDeSesion());
  useEffect(() => {
    let vivo = true;
    pedirYo().then((yo) => { if (vivo && yo?.personaId) setPersona(yo.personaId); });
    return () => { vivo = false; };
  }, []);
  return persona;
}
