// "Por fecha" o "Por fase": se recuerda en este equipo, para todos los proyectos.
import { useState } from 'react';

const CLAVE = 'arttracker:entregables-orden';
const guardado = () => { try { return localStorage.getItem(CLAVE) === 'fase' ? 'fase' : 'fecha'; } catch { return 'fecha'; } };

export function useOrdenDeEntregables() {
  const [orden, setOrden] = useState(guardado);
  return [orden, (nuevo) => {
    setOrden(nuevo);
    try { localStorage.setItem(CLAVE, nuevo); } catch { /* sin almacenamiento: vale hasta salir */ }
  }];
}
