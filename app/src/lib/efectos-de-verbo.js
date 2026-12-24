// Efectos de los verbos de acción (dueño, 29 sep: «cada verbo debe significar
// algo»). Nada se aplica solo: estas funciones devuelven propuestas que la
// interfaz ofrece y el dueño confirma.
//
// Al registrar una reunión (la línea cita algo del plan con #):
//   elaborar (iniciar)  → pasar lo citado a En curso
//   revisar             → pasar el entregable citado a En revisión
//   coordinar           → dejar a la persona a cargo de la macro o micro citada
// Al cumplir el compromiso:
//   finalizar (cerrar)  → marcar la macro o micro Hecha, o el entregable Entregado
//   enviar              → dejar la espera de la respuesta en la misma nota
//   evaluar             → anotar la decisión que salió
import { faltaParaEnviar } from './antes-de-enviar.js';
import { referenciaComoTexto } from './bitacora-format.js';
import * as mut from './mutators.js';

const actividad = (data, clase, id) => (data?.[clase === 'macro' ? 'macros' : 'micros'] ?? []).find((item) => item.id === id) ?? null;
const entregable = (data, proyectoId, id) => (data?.proyectos ?? []).find((p) => p.id === proyectoId)?.entregables?.find((e) => e.id === id) ?? null;

// Una línea para seguir (de lineasParaSeguir) → lo que el verbo propone hacer
// en el plan al registrarla. `id` estable por línea y cita.
export function efectosAlRegistrar(linea, data) {
  const efecto = linea?.accion?.efecto;
  if (!efecto || !linea.citas?.length) return [];
  const salida = [];
  for (const cita of linea.citas) {
    const id = `${linea.id}:${cita.clase}:${cita.valor}`;
    if (cita.clase === 'macro' || cita.clase === 'micro') {
      const item = actividad(data, cita.clase, cita.valor);
      if (!item || item.estado === 'hecha') continue;
      if (efecto === 'iniciar' && item.estado !== 'en_curso') {
        salida.push({ id, texto: `Pasar "${item.nombre}" a En curso`, aplicar: mut.cambiarEstadoActividadAbierta({ kind: cita.clase, id: item.id, estado: 'en_curso' }) });
      }
      if (efecto === 'coordinar' && linea.personas[0]) {
        const ya = (item.responsableIds ?? []).includes(linea.personas[0]) || item.responsableId === linea.personas[0];
        const persona = (data?.responsables ?? []).find((r) => r.id === linea.personas[0]);
        if (!ya && persona) {
          const cambiar = cita.clase === 'macro' ? mut.updMacro : mut.updMicro;
          salida.push({ id, texto: `Dejar a ${persona.nombre} a cargo de "${item.nombre}"`, aplicar: cambiar(item.id, { responsableIds: [persona.id] }) });
        }
      }
    }
    if (cita.clase === 'entregable') {
      const item = entregable(data, linea.proyectoId, cita.valor);
      if (!item || item.noAplica || ['entregado', 'aprobado'].includes(item.estado)) continue;
      if (efecto === 'iniciar' && item.estado === 'pendiente') {
        salida.push({ id, texto: `Pasar "${item.nombre}" a En curso`, aplicar: mut.updSub(linea.proyectoId, 'entregables', item.id, { estado: 'en_curso' }) });
      }
      if (efecto === 'revisar' && item.estado !== 'en_revision') {
        salida.push({ id, texto: `Pasar "${item.nombre}" a En revisión`, aplicar: mut.updSub(linea.proyectoId, 'entregables', item.id, { estado: 'en_revision' }) });
      }
    }
  }
  return salida;
}

// Un compromiso recién cumplido → lo que su verbo propone a continuación, o
// null. `tipo`: 'aplicar' (un cambio de datos) o 'decision' (abrir una nota).
export function efectoAlCumplir(compromiso, data, { hoy, ahora = new Date().toISOString() } = {}) {
  const efecto = compromiso?.accion?.efecto;
  if (!efecto) return null;
  if (efecto === 'cerrar') {
    for (const cita of compromiso.citas ?? []) {
      if (cita.clase === 'macro' || cita.clase === 'micro') {
        const item = actividad(data, cita.clase, cita.valor);
        if (!item || item.estado === 'hecha') continue;
        // Quién lo hizo: las personas del compromiso que están en el equipo; si
        // no hay, quien tiene la actividad a cargo.
        const equipo = new Set((data?.responsables ?? []).filter((r) => r.estado !== 'retirado').map((r) => r.id));
        const delCompromiso = (compromiso.responsableIds ?? []).filter((id) => equipo.has(id));
        const responsableIds = delCompromiso.length ? delCompromiso : (item.responsableIds ?? []).filter((id) => equipo.has(id));
        if (!responsableIds.length) continue;
        return {
          tipo: 'aplicar', etiqueta: `Marcar "${item.nombre}" como hecha`,
          aplicar: mut.confirmarActividadRealizada({ kind: cita.clase, id: item.id, ejecutor: 'pulso', responsableIds, confirmadoEn: ahora }),
        };
      }
      if (cita.clase === 'entregable') {
        const item = entregable(data, compromiso.proyectoId, cita.valor);
        if (!item || item.noAplica || item.estado === 'entregado' || faltaParaEnviar(data, compromiso.proyectoId, item).length) continue;
        return { tipo: 'aplicar', etiqueta: `Marcar "${item.nombre}" como entregado`, aplicar: mut.updSub(compromiso.proyectoId, 'entregables', item.id, { estado: 'entregado' }) };
      }
    }
    return null;
  }
  if (efecto === 'enviar') {
    const titulo = compromiso.titulo || compromiso.etiqueta || 'lo enviado';
    const linea = `- [ ] Respuesta a: ${titulo} ${referenciaComoTexto('estado', `esperando@${hoy}`, 'esperando')}`;
    return {
      tipo: 'aplicar', etiqueta: 'Esperar la respuesta',
      aplicar: (d) => {
        const entrada = (d.bitacora ?? []).find((item) => item.id === compromiso.entradaId);
        // Sin duplicar: si la espera ya está en la nota, no se agrega otra.
        if (!entrada || String(entrada.texto).includes(`Respuesta a: ${titulo}`)) return d;
        return mut.updEntrada(entrada.id, { texto: `${String(entrada.texto).replace(/\s+$/, '')}\n${linea}` })(d);
      },
    };
  }
  if (efecto === 'evaluar') {
    return { tipo: 'decision', etiqueta: 'Anotar la decisión', texto: `**Decisión:** sobre "${compromiso.titulo || compromiso.etiqueta}": ` };
  }
  return null;
}
