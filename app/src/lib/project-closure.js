import { conservarDesconocidos } from './campos-desconocidos.js';
import { diaDelRegistro } from './momento-dia.js';
// El cierre amplía la ficha de desempeño existente. No introduce una entidad
// paralela: la integración futura aplicará esta transacción al proyecto y solo
// entonces su estado pasará a cerrado.
export const VERSION_CONTRATO_CIERRE_PROYECTO = 1;
export const ESTADO_PROYECTO_TRAS_APLICAR_CIERRE = 'finalizado';

export const CAMPOS_CIERRE_EN_DESEMPENO = Object.freeze({
  resultado: 'cierreResultado',
  desviaciones: 'cierreDesviaciones',
  aprendizajes: 'cierreAprendizajes',
  formalizadoEn: 'cierreFormalizadoEn',
  versionContrato: 'cierreVersionContrato',
  historial: 'cierreHistorial',
});

const normalizarTexto = (valor) => {
  if (typeof valor !== 'string') return '';
  return valor
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((linea) => linea.trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
};

const desempenoDe = (proyecto) => (
  proyecto?.desempeno && typeof proyecto.desempeno === 'object' && !Array.isArray(proyecto.desempeno)
    ? proyecto.desempeno
    : {}
);

const timestampValido = (valor) => (
  typeof valor === 'string'
  && valor.trim() !== ''
  && Number.isFinite(Date.parse(valor))
);

const normalizarTimestamp = (valor) => {
  if (!timestampValido(valor)) throw new TypeError('La fecha y hora del cierre no son válidas.');
  return new Date(valor).toISOString();
};

export function normalizarBorradorCierreProyecto(borrador = {}) {
  return {
    resultado: normalizarTexto(borrador?.resultado),
    desviaciones: normalizarTexto(borrador?.desviaciones),
    aprendizajes: normalizarTexto(borrador?.aprendizajes),
  };
}

export function crearBorradorCierreProyecto(proyecto = {}) {
  const cierre = leerCierreFormalizadoProyecto(proyecto);
  const desempeno = desempenoDe(proyecto);
  return normalizarBorradorCierreProyecto({
    resultado: cierre?.resultado ?? desempeno[CAMPOS_CIERRE_EN_DESEMPENO.resultado],
    desviaciones: cierre?.desviaciones ?? desempeno[CAMPOS_CIERRE_EN_DESEMPENO.desviaciones],
    aprendizajes: cierre?.aprendizajes ?? desempeno[CAMPOS_CIERRE_EN_DESEMPENO.aprendizajes],
  });
}

export function validarBorradorCierreProyecto(borrador = {}) {
  const valor = normalizarBorradorCierreProyecto(borrador);
  const errores = {};
  if (!valor.resultado) errores.resultado = 'Describe el resultado alcanzado antes de registrar el cierre.';
  if (!valor.aprendizajes) errores.aprendizajes = 'Escribe al menos un aprendizaje antes de registrar el cierre.';
  return { valido: Object.keys(errores).length === 0, errores, valor };
}

const leerCierrePlano = (proyecto = {}) => {
  const desempeno = desempenoDe(proyecto);
  const versionContrato = desempeno[CAMPOS_CIERRE_EN_DESEMPENO.versionContrato];
  const formalizadoEn = desempeno[CAMPOS_CIERRE_EN_DESEMPENO.formalizadoEn];
  if (versionContrato !== VERSION_CONTRATO_CIERRE_PROYECTO || !timestampValido(formalizadoEn)) return null;
  const validacion = validarBorradorCierreProyecto({
    resultado: desempeno[CAMPOS_CIERRE_EN_DESEMPENO.resultado],
    desviaciones: desempeno[CAMPOS_CIERRE_EN_DESEMPENO.desviaciones],
    aprendizajes: desempeno[CAMPOS_CIERRE_EN_DESEMPENO.aprendizajes],
  });
  if (!validacion.valido) return null;
  return {
    ...validacion.valor,
    revision: 1,
    formalizadoEn: new Date(formalizadoEn).toISOString(),
    versionContrato,
  };
};

const normalizarRegistroHistorial = (registro) => {
  if (
    !registro || typeof registro !== 'object' || Array.isArray(registro)
    || !Number.isInteger(registro.revision) || registro.revision < 1
    || registro.versionContrato !== VERSION_CONTRATO_CIERRE_PROYECTO
    || !timestampValido(registro.formalizadoEn)
  ) return null;
  const validacion = validarBorradorCierreProyecto(registro);
  if (!validacion.valido) return null;
  // Un registro válido conserva lo que esta versión no conoce; uno inválido
  // se descarta como siempre.
  return conservarDesconocidos(registro, ['revision', 'versionContrato', 'formalizadoEn', ...Object.keys(validacion.valor)], {
    revision: registro.revision,
    versionContrato: VERSION_CONTRATO_CIERRE_PROYECTO,
    formalizadoEn: new Date(registro.formalizadoEn).toISOString(),
    ...validacion.valor,
  });
};

export function listarCierresFormalizadosProyecto(proyecto = {}) {
  const desempeno = desempenoDe(proyecto);
  const vistos = new Set();
  const historial = (Array.isArray(desempeno[CAMPOS_CIERRE_EN_DESEMPENO.historial])
    ? desempeno[CAMPOS_CIERRE_EN_DESEMPENO.historial] : [])
    .map(normalizarRegistroHistorial)
    .filter((registro) => registro && !vistos.has(registro.revision) && vistos.add(registro.revision))
    .sort((a, b) => a.revision - b.revision);
  if (historial.length) return historial;
  const plano = leerCierrePlano(proyecto);
  return plano ? [plano] : [];
}

export function leerCierreFormalizadoProyecto(proyecto = {}) {
  return listarCierresFormalizadosProyecto(proyecto).at(-1) ?? null;
}

// Los proyectos de "Actas del año": terminan ese año o su acta se registró en él.
// Sin el año del acta, las de años anteriores seguirían contando en el siguiente.
export const proyectosDelAnioDeCierre = (proyectos, anio) => (Array.isArray(proyectos) ? proyectos : [])
  .filter((proyecto) => {
    const acta = leerCierreFormalizadoProyecto(proyecto);
    return String(proyecto.deadline ?? '').startsWith(anio) || Boolean(acta && diaDelRegistro(acta.formalizadoEn).startsWith(anio));
  })
  .sort((a, b) => (b.deadline ?? '').localeCompare(a.deadline ?? ''));

export function migrarHistorialCierreProyecto(proyecto = {}) {
  const historial = listarCierresFormalizadosProyecto(proyecto);
  if (!historial.length) return proyecto;
  const desempeno = desempenoDe(proyecto);
  const ultimo = historial.at(-1);
  return {
    ...proyecto,
    desempeno: {
      ...desempeno,
      [CAMPOS_CIERRE_EN_DESEMPENO.historial]: historial,
      [CAMPOS_CIERRE_EN_DESEMPENO.resultado]: ultimo.resultado,
      [CAMPOS_CIERRE_EN_DESEMPENO.desviaciones]: ultimo.desviaciones,
      [CAMPOS_CIERRE_EN_DESEMPENO.aprendizajes]: ultimo.aprendizajes,
      [CAMPOS_CIERRE_EN_DESEMPENO.formalizadoEn]: ultimo.formalizadoEn,
      [CAMPOS_CIERRE_EN_DESEMPENO.versionContrato]: ultimo.versionContrato,
    },
  };
}

const cierreFormalizadoIdentico = (actual, valor) => {
  if (!actual) return false;
  return actual.resultado === valor.resultado
    && actual.desviaciones === valor.desviaciones
    && actual.aprendizajes === valor.aprendizajes;
};

// Función pura: devuelve el proyecto que una integración futura deberá
// persistir. Invocarla por sí sola no modifica el proyecto ni el store.
export function formalizarCierreProyecto(proyecto, borrador, formalizadoEn) {
  if (!proyecto || typeof proyecto !== 'object' || Array.isArray(proyecto)) {
    throw new TypeError('El proyecto a cerrar no es válido.');
  }
  const validacion = validarBorradorCierreProyecto(borrador);
  if (!validacion.valido) {
    throw new TypeError(`No se puede registrar el cierre: ${Object.values(validacion.errores).join(' ')}`);
  }

  const desempeno = desempenoDe(proyecto);
  const historial = listarCierresFormalizadosProyecto(proyecto);
  const actual = historial.at(-1) ?? null;
  const esIdentico = cierreFormalizadoIdentico(actual, validacion.valor);
  if (esIdentico && proyecto.estado === ESTADO_PROYECTO_TRAS_APLICAR_CIERRE) return proyecto;

  if (esIdentico) {
    return { ...proyecto, estado: ESTADO_PROYECTO_TRAS_APLICAR_CIERRE };
  }

  const timestamp = normalizarTimestamp(formalizadoEn);
  const cierre = {
    revision: (actual?.revision ?? 0) + 1,
    versionContrato: VERSION_CONTRATO_CIERRE_PROYECTO,
    formalizadoEn: timestamp,
    ...validacion.valor,
  };
  return {
    ...proyecto,
    estado: ESTADO_PROYECTO_TRAS_APLICAR_CIERRE,
    desempeno: {
      ...desempeno,
      [CAMPOS_CIERRE_EN_DESEMPENO.historial]: [...historial, cierre],
      [CAMPOS_CIERRE_EN_DESEMPENO.resultado]: validacion.valor.resultado,
      [CAMPOS_CIERRE_EN_DESEMPENO.desviaciones]: validacion.valor.desviaciones,
      [CAMPOS_CIERRE_EN_DESEMPENO.aprendizajes]: validacion.valor.aprendizajes,
      [CAMPOS_CIERRE_EN_DESEMPENO.formalizadoEn]: timestamp,
      [CAMPOS_CIERRE_EN_DESEMPENO.versionContrato]: VERSION_CONTRATO_CIERRE_PROYECTO,
    },
  };
}
