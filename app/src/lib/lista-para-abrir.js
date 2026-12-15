// Antes de abrir la app al equipo (tanda 7): lo que tiene que estar listo,
// leído de los datos y de lo que dice el servidor en GET /api/equipo/preparacion.
//
// `servidor`: { accesoAbierto, google, googleEquipo } o null si no se sabe
// (app de escritorio o demo): entonces esos puntos quedan «por confirmar».
// Cada punto: { id, estado: 'listo' | 'falta' | 'por_confirmar', texto, ayuda,
// bloquea }. `bloquea`: abrir con ese punto en falta es un error.
import { leerEspacio } from './espacio.js';

const lista = (v) => (Array.isArray(v) ? v : []);
const activa = (r) => r && r.estado !== 'retirado';
const conCorreo = (r) => typeof r?.correo === 'string' && r.correo.includes('@');
const conRol = (r) => typeof r?.rol === 'string' && r.rol && r.rol !== 'sin_definir';

export function listaParaAbrir(data, servidor = null) {
  const espacio = leerEspacio(data);
  const personas = lista(data?.responsables).filter(activa);
  const enPrueba = personas.filter((r) => espacio.personasPrueba.includes(r.id));
  const sinCorreo = enPrueba.filter((r) => !conCorreo(r) || !conRol(r));
  const sabe = Boolean(servidor);
  const puntos = [
    {
      id: 'acceso',
      estado: !sabe ? 'por_confirmar' : servidor.accesoAbierto ? 'falta' : 'listo',
      texto: 'La dirección de la web pide iniciar sesión',
      ayuda: sabe && servidor.accesoAbierto
        ? 'Hoy la web está abierta: cualquiera con la dirección entra y edita. Para cerrarla, crea la variable del repositorio ACCESO_ABIERTO con el valor «no» y vuelve a publicar.'
        : 'Con la web cerrada, cada persona entra con su cuenta y ve solo lo del equipo.',
      bloquea: true,
    },
    {
      id: 'google',
      estado: !sabe ? 'por_confirmar' : servidor.google ? 'listo' : 'falta',
      texto: '«Entrar con Google» está configurado',
      ayuda: 'Hace falta el identificador de la app en Google Cloud (variable GOOGLE_CLIENT_ID del repositorio).',
      bloquea: true,
    },
    {
      id: 'google-equipo',
      estado: !sabe ? 'por_confirmar' : servidor.googleEquipo ? 'listo' : 'falta',
      texto: 'El equipo puede entrar con Google',
      ayuda: 'Se enciende con la variable del repositorio GOOGLE_EQUIPO con el valor «si». Sin ella, solo entra coordinación.',
      bloquea: true,
    },
    {
      id: 'prueba',
      estado: enPrueba.length ? 'listo' : 'falta',
      texto: enPrueba.length
        ? `${enPrueba.length === 1 ? 'Prueba primero 1 persona' : `Prueban primero ${enPrueba.length} personas`}`
        : 'Quiénes prueban primero',
      ayuda: 'Marca abajo a las personas que usan la app primero. Sugerencia: dos personas durante dos semanas.',
      bloquea: false,
    },
    {
      id: 'correos',
      estado: !enPrueba.length ? 'por_confirmar' : sinCorreo.length ? 'falta' : 'listo',
      texto: 'Cada persona que prueba tiene correo y rol',
      ayuda: sinCorreo.length
        ? `Falta en: ${sinCorreo.map((r) => r.nombre).join(', ')}. Se completa en Equipo › Personas; el correo es con el que entra a Google.`
        : 'El correo une la cuenta de Google con su persona del equipo.',
      bloquea: true,
    },
  ];
  const faltaBloqueante = puntos.some((p) => p.bloquea && p.estado === 'falta');
  return { puntos, listo: puntos.every((p) => p.estado === 'listo'), faltaBloqueante };
}

// Lo que dice GET /api/equipo/preparacion, como lo lee la lista. null si no
// hay respuesta.
export function servidorDePreparacion(r) {
  if (!r || typeof r !== 'object' || r.ok === false) return null;
  return { accesoAbierto: r.accesoAbierto === true, google: r.google === true, googleEquipo: r.googleEquipo === true };
}
