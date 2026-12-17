import { useEffect, useState } from 'react';
import { pedirYo } from './como-equipo.js';
import { autorDeSesion } from './mutators.js';
import { personaDelEspacio } from './que-te-toca.js';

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

// En la demo de desarrollo (?demo=equipo, sin sesión) la persona elegida en
// Mi día se recuerda para que Mis proyectos y la lista de proyectos muestren
// a la misma persona.
const CLAVE_DEMO = 'arttracker:demo-persona';
const enDesarrollo = () => Boolean(import.meta.env?.DEV);

export function recordarPersonaDemo(id) {
  if (!enDesarrollo()) return;
  try { if (id) sessionStorage.setItem(CLAVE_DEMO, id); else sessionStorage.removeItem(CLAVE_DEMO); } catch { /* sin almacenamiento */ }
}

export function personaDemoRecordada() {
  if (!enDesarrollo()) return null;
  try { return sessionStorage.getItem(CLAVE_DEMO); } catch { return null; }
}

// La persona de la vista del equipo: la de la sesión; en la demo, la
// recordada o la primera activa, para poder ver la pantalla.
export function usePersonaDelEquipo(data) {
  const sesion = usePersonaSesion();
  const demo = enDesarrollo();
  const id = personaDelEspacio(data, { elegida: demo && !sesion ? personaDemoRecordada() : null, sesion, demo });
  if (id || !demo || sesion) return id;
  return (data?.responsables ?? []).find((r) => r.estado !== 'retirado')?.id ?? null;
}
