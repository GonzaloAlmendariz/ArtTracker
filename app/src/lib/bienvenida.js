// Pantalla de bienvenida (pedido del dueño, 18 dic): al entrar a la app,
// un saludo con el avatar de la persona y lo que le toca hoy. Sale una vez
// al día en cada equipo (no en cada recarga) y se puede apagar.

export const CLAVE_BIENVENIDA = 'arttracker.bienvenida.vista';

// «Buenos días» hasta el mediodía, «Buenas tardes» hasta las siete y
// «Buenas noches» después (y de madrugada).
export function saludoPorHora(hora) {
  if (hora >= 5 && hora < 12) return 'Buenos días';
  if (hora >= 12 && hora < 19) return 'Buenas tardes';
  return 'Buenas noches';
}

export const primerNombre = (nombre) => String(nombre ?? '').trim().split(/\s+/)[0] ?? '';

// Cuándo sale: solo si nunca salió en este equipo. Un navegador automático
// (las pruebas de pantalla) no la ve, salvo que se pida con ?bienvenida.
export function debeMostrarBienvenida({ vista = false, automatico = false, forzada = false } = {}) {
  if (forzada) return true;
  if (automatico) return false;
  return !vista;
}

// Lo que toca hoy, con las cuentas de Mi día: cifras con su rótulo, no una frase.
export function cifrasBienvenida(dia) {
  const cuenta = (id) => dia?.grupos?.[id]?.length ?? 0;
  return [
    { valor: cuenta('atrasado'), etiqueta: 'Atrasado', tono: 'danger' },
    { valor: cuenta('hoy'), etiqueta: 'Hoy' },
    { valor: cuenta('curso'), etiqueta: 'En curso' },
  ].filter((c) => c.valor > 0);
}

// «Viernes, 18 de diciembre».
export function fechaLarga(iso) {
  const texto = new Date(`${iso}T12:00:00`).toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long' });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}
