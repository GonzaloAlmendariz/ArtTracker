// Pantalla de bienvenida (pedido del dueño, 18 dic): al entrar a la app,
// un saludo con el avatar de la persona y lo que le toca hoy. Sale una vez
// al día en cada equipo (no en cada recarga) y se puede apagar.

export const CLAVE_BIENVENIDA_DIA = 'arttracker.bienvenida.dia';
export const CLAVE_BIENVENIDA_APAGADA = 'arttracker.bienvenida.apagada';

// «Buenos días» hasta el mediodía, «Buenas tardes» hasta las siete y
// «Buenas noches» después (y de madrugada).
export function saludoPorHora(hora) {
  if (hora >= 5 && hora < 12) return 'Buenos días';
  if (hora >= 12 && hora < 19) return 'Buenas tardes';
  return 'Buenas noches';
}

export const primerNombre = (nombre) => String(nombre ?? '').trim().split(/\s+/)[0] ?? '';

// Cuándo sale: no si se apagó ni si ya salió hoy en este equipo. Un
// navegador automático (las pruebas de pantalla) no la ve, salvo que se
// pida con ?bienvenida.
export function debeMostrarBienvenida({ hoy, vistaEl = null, apagada = false, automatico = false, forzada = false }) {
  if (forzada) return true;
  if (automatico || apagada) return false;
  return vistaEl !== hoy;
}

// La frase de lo que toca hoy, con las cuentas de Mi día.
export function fraseBienvenida(dia) {
  const a = dia?.grupos?.atrasado?.length ?? 0;
  const h = dia?.grupos?.hoy?.length ?? 0;
  const c = dia?.grupos?.curso?.length ?? 0;
  const partes = [a && `${a} con atraso`, h && `${h} para hoy`, c && `${c} en curso`].filter(Boolean);
  if (!partes.length) return dia?.total ? 'Hoy no vence nada tuyo.' : 'No tienes pendientes por ahora.';
  const lista = partes.length > 1 ? `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}` : partes[0];
  return `Tienes ${lista}.`;
}

// «Viernes, 18 de diciembre».
export function fechaLarga(iso) {
  const texto = new Date(`${iso}T12:00:00`).toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long' });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}
