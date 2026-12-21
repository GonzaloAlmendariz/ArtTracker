import test from 'node:test';
import assert from 'node:assert/strict';
import {
  actaComoTexto, arrastrarCompromisos, compromisosDeNota, pendientesDeNota,
  cronogramaDicho, enviosPorConfirmar, haySesionEnLaSemana, reunionesPorAgendar, lecturaDeProyecto, notasPreviasPorProyecto,
  lineasDelActa, proyectosSinCubrir, resumenReuniones, rolesPorAsignar, sesionesDeReunion,
} from './reuniones.js';
import { addEntradasReunion, addEntrada, agendarReunionAcordada, updEntrada } from './mutators.js';
import { compromisosDeCartera, compromisosDelArea } from './compromisos.js';

const base = () => ({
  proyectos: [
    { id: 'p-1', codigo: 'P-01', nombre: 'Uno', estado: 'activo', fechaAprobacion: '2026-06-01', riesgos: [], controles: [], controlHistorial: [] },
    { id: 'p-2', codigo: 'P-02', nombre: 'Dos', estado: 'activo', fechaAprobacion: '2026-06-01', riesgos: [], controles: [], controlHistorial: [] },
    { id: 'p-3', codigo: 'P-03', nombre: 'Tres', estado: 'activo', fechaAprobacion: '2026-06-01', riesgos: [], controles: [], controlHistorial: [] },
  ],
  responsables: [{ id: 'r-1', nombre: 'Ana', estado: 'activo' }],
  macros: [], micros: [], bitacora: [], eventos: [],
});

const registrar = (estado, fecha, proyectoIds) => addEntradasReunion({
  fecha,
  autorId: 'r-1',
  notas: proyectoIds.map((proyectoId) => ({ proyectoId, texto: `Nota de ${proyectoId}` })),
})(estado);

test('las notas de una sesión se leen como una sola reunión, ordenadas de la más reciente', () => {
  let estado = registrar(base(), '2026-07-27', ['p-1', 'p-2']);
  estado = registrar(estado, '2026-08-03', ['p-1', 'p-2', 'p-3']);

  const sesiones = sesionesDeReunion(estado);
  assert.equal(sesiones.length, 2);
  assert.deepEqual(sesiones.map((sesion) => sesion.fecha), ['2026-08-03', '2026-07-27']);
  assert.deepEqual(sesiones[0].proyectoIds, ['p-1', 'p-2', 'p-3']);
  assert.equal(sesiones[0].notas.length, 3);
  assert.equal(sesiones[0].autorId, 'r-1');
  // Cada sesión tiene identidad propia, no se funden por compartir fecha.
  assert.notEqual(sesiones[0].id, sesiones[1].id);
});

test('dos reuniones el mismo día siguen siendo dos sesiones distintas', () => {
  let estado = registrar(base(), '2026-08-03', ['p-1']);
  estado = registrar(estado, '2026-08-03', ['p-2']);
  assert.equal(sesionesDeReunion(estado).length, 2);
});

test('una entrada suelta tipo reunión no inventa una sesión del área', () => {
  const estado = addEntrada({
    proyectoId: 'p-1', tipo: 'reunion', texto: 'Reunión con el cliente', autorId: 'r-1', fecha: '2026-08-03',
  })(base());
  assert.deepEqual(sesionesDeReunion(estado), []);
  assert.equal(resumenReuniones(estado).total, 0);
});

test('editar una nota conserva su vínculo con la reunión y no mueve la fecha de la sesión', () => {
  const estado = registrar(base(), '2026-08-03', ['p-1', 'p-2']);
  const nota = estado.bitacora[1];
  const editado = updEntrada(nota.id, { texto: 'Nota corregida', fecha: '2026-08-05' })(estado);

  const sesiones = sesionesDeReunion(editado);
  assert.equal(sesiones.length, 1);
  assert.equal(sesiones[0].fecha, '2026-08-03');
  assert.equal(sesiones[0].notas.length, 2);
  assert.equal(editado.bitacora[1].reunionId, nota.reunionId);
  assert.equal(editado.bitacora[1].texto, 'Nota corregida');
});

test('el resumen mide la cobertura de la última sesión sobre los proyectos en marcha', () => {
  let estado = registrar(base(), '2026-07-27', ['p-1', 'p-2', 'p-3']);
  estado = registrar(estado, '2026-08-03', ['p-1', 'p-2']);

  const resumen = resumenReuniones(estado);
  assert.equal(resumen.total, 2);
  assert.equal(resumen.notasTotales, 5);
  assert.equal(resumen.proyectosEnMarcha, 3);
  assert.equal(resumen.cubiertosUltima, 2);
  assert.equal(resumen.coberturaUltima, 67);
  assert.deepEqual(proyectosSinCubrir(estado).map((proyecto) => proyecto.id), ['p-3']);
});

test('sin reuniones registradas toda la cartera activa figura como pendiente', () => {
  const vacio = base();
  const resumen = resumenReuniones(vacio);
  assert.equal(resumen.total, 0);
  assert.equal(resumen.ultima, null);
  assert.equal(resumen.coberturaUltima, 0);
  assert.deepEqual(proyectosSinCubrir(vacio).map((proyecto) => proyecto.id), ['p-1', 'p-2', 'p-3']);
});

test('la reunión de estatus cuenta sobre proyectos en marcha; los que no empiezan no quedan «por conversar»', () => {
  const data = base();
  data.proyectos.push({ id: 'p-4', codigo: 'P-04', nombre: 'Cuatro', estado: 'planificacion', riesgos: [], controles: [], controlHistorial: [] });
  // Sin reuniones: lo pendiente son solo los que están en marcha.
  assert.deepEqual(proyectosSinCubrir(data).map((proyecto) => proyecto.id), ['p-1', 'p-2', 'p-3']);
  // Conversar uno por empezar se registra, pero no sube ni baja la cobertura.
  const estado = registrar(data, '2026-09-28', ['p-1', 'p-4']);
  const resumen = resumenReuniones(estado);
  assert.equal(resumen.proyectosEnMarcha, 3);
  assert.equal(resumen.cubiertosUltima, 1);
  assert.equal(resumen.coberturaUltima, 33);
  assert.deepEqual(proyectosSinCubrir(estado).map((proyecto) => proyecto.id), ['p-2', 'p-3']);
  assert.deepEqual(sesionesDeReunion(estado)[0].proyectoIds, ['p-1', 'p-4']);
});

test('sin proyectos en marcha la cobertura queda indefinida', () => {
  const data = base();
  data.proyectos = data.proyectos.map((proyecto) => ({ ...proyecto, estado: 'planificacion', fechaAprobacion: '' }));
  assert.equal(resumenReuniones(data).coberturaUltima, null);
  assert.deepEqual(proyectosSinCubrir(data), []);
});

test('completar una sesión suma los proyectos que faltaban sin duplicar los ya cubiertos', () => {
  const estado = registrar(base(), '2026-08-03', ['p-1']);
  const sesion = sesionesDeReunion(estado)[0];

  const completada = addEntradasReunion({
    fecha: sesion.fecha,
    autorId: 'r-1',
    reunionId: sesion.id,
    notas: [
      { proyectoId: 'p-1', texto: 'Intento de duplicar' },
      { proyectoId: 'p-2', texto: 'Nota que faltaba' },
    ],
  })(estado);

  const sesiones = sesionesDeReunion(completada);
  assert.equal(sesiones.length, 1, 'completar no crea una sesión nueva');
  assert.deepEqual(sesiones[0].proyectoIds, ['p-1', 'p-2']);
  assert.equal(sesiones[0].notas.filter((nota) => nota.proyectoId === 'p-1').length, 1);
  assert.equal(sesiones[0].notas.find((nota) => nota.proyectoId === 'p-1').texto, 'Nota de p-1');
});

test('la nota previa de cada proyecto viene de la sesión anterior, no de la que se completa', () => {
  let estado = registrar(base(), '2026-07-27', ['p-1', 'p-2']);
  estado = registrar(estado, '2026-08-03', ['p-1']);
  const [actual, anterior] = sesionesDeReunion(estado);

  const previas = notasPreviasPorProyecto(estado);
  assert.equal(previas.get('p-1').fecha, '2026-08-03');
  assert.equal(previas.get('p-2').fecha, '2026-07-27');
  assert.equal(previas.has('p-3'), false);

  // Al completar la sesión actual, su propio texto no debe presentarse como
  // antecedente: para p-1 hay que retroceder a la sesión anterior.
  const alCompletar = notasPreviasPorProyecto(estado, { excluyendo: actual.id });
  assert.equal(alCompletar.get('p-1').sesionId, anterior.id);
  assert.equal(alCompletar.get('p-1').fecha, '2026-07-27');
});

test('el ritmo semanal se mide contra la semana en curso, no contra los últimos 7 días', () => {
  const estado = registrar(base(), '2026-08-03', ['p-1']); // lunes
  assert.equal(haySesionEnLaSemana(estado, '2026-08-07'), true, 'mismo lunes, viernes de esa semana');
  assert.equal(haySesionEnLaSemana(estado, '2026-08-10'), false, 'lunes siguiente');
  assert.equal(haySesionEnLaSemana(estado, '2026-07-31'), false, 'viernes anterior');
  assert.equal(haySesionEnLaSemana(base(), '2026-08-03'), false);
});

test('el acta se copia como texto legible con encabezado y una sección por proyecto', () => {
  const estado = registrar(base(), '2026-08-03', ['p-1', 'p-2']);
  const acta = actaComoTexto(sesionesDeReunion(estado)[0], estado);

  assert.match(acta, /^Reunión de estatus, /);
  assert.match(acta, /Registró: Ana/);
  assert.match(acta, /2 proyectos/);
  assert.match(acta, /Uno \(P-01\)/);
  assert.match(acta, /Dos \(P-02\)/);
  assert.match(acta, /Nota de p-1/);
  assert.equal(actaComoTexto(null, estado), '');
});

test('el acta no arrastra la sintaxis del formato: se pega legible en un correo', () => {
  const estado = registrar(base(), '2026-08-03', ['p-1']);
  const conFormato = [
    '## Estado',
    '',
    '**Cobertura** al ==90 %==.',
    '',
    '- Piloto cerrado',
    '',
    '- [ ] Enviar el informe',
    '- [x] Confirmar presupuesto',
  ].join('\n');
  estado.bitacora = estado.bitacora.map((entrada) => ({ ...entrada, texto: conFormato }));
  const acta = actaComoTexto(sesionesDeReunion(estado)[0], estado);

  assert.ok(!acta.includes('**'), 'el acta no debe contener asteriscos de negrita');
  assert.ok(!acta.includes('=='), 'el acta no debe contener marcas de resaltado');
  assert.ok(!acta.includes('- [ ]'), 'el acta no debe contener casillas en sintaxis');
  assert.match(acta, /Cobertura al 90 %\./);
  assert.match(acta, /• Piloto cerrado/);
  assert.match(acta, /☐ Enviar el informe/);
  assert.match(acta, /☑ Confirmar presupuesto/);
});

test('los compromisos de una nota se leen aparte del texto y distinguen hechos de abiertos', () => {
  const nota = [
    '**Estado:** en curso.',
    '',
    '- [ ] Armar la base — Renzo — miércoles',
    '- [x] Enviar el instrumento — Camila — hoy',
    '- Esto es una viñeta, no un compromiso',
  ].join('\n');

  assert.deepEqual(compromisosDeNota(nota), [
    { completada: false, texto: 'Armar la base — Renzo — miércoles' },
    { completada: true, texto: 'Enviar el instrumento — Camila — hoy' },
  ]);
  assert.deepEqual(compromisosDeNota(''), []);
});

test('Reuniones cuenta los compromisos con un solo criterio: abiertos de toda la bitácora y, entre ellos, los vencidos', () => {
  let estado = addEntradasReunion({
    fecha: '2026-07-20',
    autorId: 'r-1',
    notas: [{ proyectoId: 'p-2', texto: '- [ ] Pedir la base @[22 jul](fecha:2026-07-22)' }],
  })(base());
  estado = addEntradasReunion({
    fecha: '2026-07-27',
    autorId: 'r-1',
    notas: [
      { proyectoId: 'p-1', texto: '- [ ] Armar la base — Renzo\n- [x] Ya cerrado — Ana' },
      { proyectoId: 'p-2', texto: '**Estado:** sin pendientes nuevos.' },
    ],
  })(estado);
  estado.proyectos[2] = { ...estado.proyectos[2], estado: 'finalizado' };
  estado = addEntradasReunion({
    fecha: '2026-07-27', autorId: 'r-1',
    notas: [{ proyectoId: 'p-3', texto: '- [ ] Cerrar informe @[1 jul](fecha:2026-07-01)' }],
  })(estado);

  const { abiertos, vencidos } = compromisosDelArea(estado, '2026-07-28');
  // El de p-2 sigue abierto aunque su última nota no lo repita; el de un
  // proyecto finalizado no cuenta; el cumplido tampoco.
  assert.deepEqual(abiertos.map((c) => c.etiqueta).sort(), ['Armar la base — Renzo', 'Pedir la base 22 jul']);
  assert.deepEqual(vencidos.map((c) => c.etiqueta), ['Pedir la base 22 jul']);
  assert.ok(vencidos.every((v) => abiertos.includes(v)), 'los vencidos son parte del total');
});

test('arrastrar compromisos los suma a la nota nueva sin repetir los ya escritos', () => {
  const pendientes = ['Armar la base — Renzo', 'Enviar el acta — Camila'];

  const desdeVacio = arrastrarCompromisos('', pendientes);
  assert.equal(desdeVacio, '- [ ] Armar la base — Renzo\n- [ ] Enviar el acta — Camila');

  const conTexto = arrastrarCompromisos('**Estado:** seguimos.\n', pendientes);
  assert.equal(conTexto, '**Estado:** seguimos.\n\n- [ ] Armar la base — Renzo\n- [ ] Enviar el acta — Camila');

  // El que ya se escribió a mano no se duplica, venga marcado o no.
  const yaEscrito = arrastrarCompromisos('- [ ] Armar la base — Renzo', pendientes);
  assert.equal(yaEscrito, '- [ ] Armar la base — Renzo\n\n- [ ] Enviar el acta — Camila');
  const yaCumplido = arrastrarCompromisos('- [x] Armar la base — Renzo', ['Armar la base — Renzo']);
  assert.equal(yaCumplido, '- [x] Armar la base — Renzo', 'sin nada que sumar, el texto no cambia');
});

test('sin proyectos activos la cobertura queda indefinida en vez de fingir 0 %', () => {
  const estado = registrar(base(), '2026-08-03', ['p-1']);
  const sinActivos = { ...estado, proyectos: estado.proyectos.map((p) => ({ ...p, estado: 'cerrado' })) };
  assert.equal(resumenReuniones(sinActivos).coberturaUltima, null);
});

test('la ficha lee lo último que se dijo del proyecto y lo que quedó comprometido', () => {
  const data = {
    ...base(),
    bitacora: [
      { id: 'b-1', proyectoId: 'p-1', tipo: 'reunion', reunionId: 'reu-1', fecha: '2026-08-10',
        texto: '**Estado:** instrumento en revisión.\n\n- [x] Enviar la base @[Ana](persona:r-1)' },
      { id: 'b-2', proyectoId: 'p-1', tipo: 'reunion', reunionId: 'reu-2', fecha: '2026-08-17',
        texto: [
          '**Estado:** informe del año entregado; comparativo en curso.',
          '',
          '**Acuerdos:** subir los productos a la carpeta compartida.',
          '',
          '- [ ] Mapeo del comparativo @[Ana](persona:r-1) @[17 ago](fecha:2026-08-17)',
          '- [ ] Conclusiones cuanti y cuali @[Equipo](responsable:equipo) @[Esta semana](plazo:esta-semana)',
          '- [ ] Presentación a la facultad',
        ].join('\n') },
      // Una nota posterior sin «Estado:» no borra el último estado dicho.
      { id: 'b-3', proyectoId: 'p-1', tipo: 'avance', fecha: '2026-08-18', texto: 'Se subió la base.' },
      { id: 'b-4', proyectoId: 'p-2', tipo: 'reunion', fecha: '2026-08-17', texto: '**Estado:**' },
    ],
  };
  const lectura = lecturaDeProyecto(data, 'p-1');
  assert.deepEqual(lectura.estado, {
    texto: 'informe del año entregado; comparativo en curso.', fecha: '2026-08-17', entradaId: 'b-2', reunionId: 'reu-2',
  });
  assert.equal(lectura.compromisosAbiertos.length, 3);
  assert.deepEqual(lectura.sueltos.map((item) => item.etiqueta), ['Presentación a la facultad']);

  // Un «Estado:» vacío de la plantilla no cuenta como estado dicho.
  assert.equal(lecturaDeProyecto(data, 'p-2').estado, null);
  assert.deepEqual(lecturaDeProyecto(data, 'p-3'), { estado: null, compromisosAbiertos: [], sueltos: [] });
});

test('lo dicho como enviado en una nota queda por confirmar en su entregable', () => {
  const data = {
    ...base(),
    proyectos: [{
      ...base().proyectos[0],
      entregables: [
        { id: 'en-1', nombre: 'Base codificada', fecha: '2026-08-14', estado: 'en_revision' },
        { id: 'en-2', nombre: 'Libro de códigos', fecha: '2026-08-14', estado: 'entregado' },
        { id: 'en-3', nombre: 'Informe final', fecha: '2026-09-01', estado: 'pendiente' },
      ],
    }, ...base().proyectos.slice(1)],
    bitacora: [
      { id: 'b-1', proyectoId: 'p-1', tipo: 'reunion', fecha: '2026-08-10',
        texto: '**Enviado:** @[Base codificada](entregable:en-1) (primera versión)' },
      { id: 'b-2', proyectoId: 'p-1', tipo: 'reunion', fecha: '2026-08-17',
        texto: [
          '**Enviado (viernes 14):** @[Base codificada](entregable:en-1) y @[Libro de códigos](entregable:en-2)',
          '',
          '- [ ] Terminar @[Informe final](entregable:en-3)',
        ].join('\n') },
    ],
  };
  const envios = enviosPorConfirmar(data, 'p-1');
  // El ya entregado no se ofrece; el informe solo se nombró como tarea, no como enviado.
  assert.deepEqual(envios.map((envio) => envio.entregableId), ['en-1']);
  // La mención que vale es la más reciente.
  assert.deepEqual(envios[0], {
    entregableId: 'en-1', nombre: 'Base codificada', estado: 'en_revision', fecha: '2026-08-17', entradaId: 'b-2',
  });
});

test('una reunión acordada en el acta se ofrece para agendar, una sola vez', () => {
  const data = {
    ...base(),
    bitacora: [{
      id: 'b-1', proyectoId: 'p-1', tipo: 'reunion', fecha: '2026-08-17',
      texto: [
        '**Reunión acordada:** con el área de campo — conteo de aplicadores @[Ana](persona:r-1) @[17 ago](fecha:2026-08-17)',
        '',
        '**Reunión acordada:** con Ulises — materiales de capacitación @[Esta semana](plazo:esta-semana)',
        '',
        '**Reunión acordada:** entre Ulises y Kamila — criterios de aulas',
      ].join('\n'),
    }],
  };
  const [campo, capacitacion, criterios] = reunionesPorAgendar(data, 'p-1');
  // El título va con mayúscula inicial: es el nombre del evento (1 oct).
  assert.deepEqual(campo, {
    clave: 'b-1:0', entradaId: 'b-1', titulo: 'Con el área de campo — conteo de aplicadores',
    fecha: '2026-08-17', responsableIds: ['r-1'],
  });
  // «Esta semana» dicho el lunes 17 es hasta el viernes 21.
  assert.equal(capacitacion.fecha, '2026-08-21');
  // Sin cuándo no se inventa una fecha.
  assert.equal(criterios.fecha, null);

  const agendado = agendarReunionAcordada({ proyectoId: 'p-1', ...campo })(data);
  const evento = agendado.eventos.at(-1);
  assert.equal(evento.tipo, 'reunion');
  assert.equal(evento.fecha, '2026-08-17');
  assert.equal(evento.proyectoId, 'p-1');
  assert.deepEqual(evento.responsableIds, ['r-1']);
  assert.match(evento.titulo, /área de campo/);
  assert.deepEqual(evento.origenReunion, { entradaId: 'b-1', clave: 'b-1:0' });
  // Ya agendada, deja de ofrecerse y no se puede duplicar.
  assert.deepEqual(reunionesPorAgendar(agendado, 'p-1').map((item) => item.clave), ['b-1:2', 'b-1:4']);
  assert.strictEqual(agendarReunionAcordada({ proyectoId: 'p-1', ...campo })(agendado), agendado);
  // Sin fecha, o sin nota que la respalde, no se agenda.
  assert.strictEqual(agendarReunionAcordada({ proyectoId: 'p-1', ...criterios })(data), data);
  assert.strictEqual(agendarReunionAcordada({ proyectoId: 'p-1', ...campo, entradaId: 'b-x' })(data), data);
});

test('arrastrar un pendiente a la sesión siguiente deja el original marcado y no lo cuenta dos veces', () => {
  let estado = addEntradasReunion({
    fecha: '2026-08-17', autorId: 'r-1',
    notas: [{ proyectoId: 'p-1', texto: [
      '- [ ] Mapeo del comparativo @[Ana](persona:r-1)',
      '- [ ] Revisar la base',
      '- [ ] Verificar comunicados @[Listo · 17 ago](estado:listo@2026-08-17)',
    ].join('\n') }],
  })(base());
  const original = estado.bitacora[0];

  // Lo que se ofrece arrastrar: lo abierto de verdad, no lo cerrado en la línea.
  assert.deepEqual(pendientesDeNota(original.texto).map((item) => item.texto), ['Mapeo del comparativo @[Ana](persona:r-1)', 'Revisar la base']);
  assert.equal(notasPreviasPorProyecto(estado).get('p-1').entradaId, original.id);

  // Se arrastran los dos, pero en la nota nueva solo queda el primero.
  estado = addEntradasReunion({
    fecha: '2026-08-24', autorId: 'r-1',
    notas: [{ proyectoId: 'p-1', texto: '- [ ] Mapeo del comparativo @[Ana](persona:r-1)' }],
    arrastres: [
      { entradaId: original.id, indice: 0, texto: 'Mapeo del comparativo @[Ana](persona:r-1)' },
      { entradaId: original.id, indice: 1, texto: 'Revisar la base' },
    ],
  })(estado);
  const [viejo, nuevo] = estado.bitacora;
  assert.equal(
    viejo.texto.split('\n')[0],
    '- [ ] Mapeo del comparativo @[Ana](persona:r-1) @[Arrastrado · 24 ago](estado:arrastrado@2026-08-24)',
  );
  // El que se borró de la nota nueva no se marca: sigue abierto donde estaba.
  assert.equal(viejo.texto.split('\n')[1], '- [ ] Revisar la base');

  const abiertosAna = compromisosDeCartera(estado, { soloAbiertos: true })
    .filter((compromiso) => compromiso.responsableIds.includes('r-1'));
  assert.deepEqual(abiertosAna.map((compromiso) => compromiso.entradaId), [nuevo.id]);
  const arrastrado = compromisosDeCartera(estado).find((compromiso) => compromiso.entradaId === viejo.id && compromiso.indice === 0);
  assert.equal(arrastrado.arrastrado, true);
  // Arrastrado no es cumplido: se movió, no se hizo.
  assert.equal(arrastrado.completada, false);
});

test('hitos y dependencias dichos en el acta se comparan con el cronograma sin moverlo', () => {
  const data = {
    ...base(),
    macros: [{ id: 'm-cap', proyectoId: 'p-1', nombre: 'Capacitación de aplicadores', inicio: '2026-09-15', fin: '2026-09-18', estado: 'pendiente' }],
    micros: [{ id: 'mi-apr', proyectoId: 'p-1', macroId: 'm-cap', nombre: 'Aprobación de instrumentos', fecha: '2026-08-28', dias: 1, estado: 'pendiente' }],
    bitacora: [
      { id: 'b-1', proyectoId: 'p-1', tipo: 'reunion', fecha: '2026-08-10',
        texto: '**Hito:** @[Aprobación de instrumentos](micro:mi-apr) @[25 ago](fecha:2026-08-25)' },
      { id: 'b-2', proyectoId: 'p-1', tipo: 'reunion', fecha: '2026-08-17',
        texto: [
          '**Hito:** @[Aprobación de instrumentos](micro:mi-apr) a fines de mes @[31 ago](fecha:2026-08-31)',
          '',
          '**Dependencia:** el comunicado de la Oficina de Género @[19 set](fecha:2026-09-19) condiciona @[Capacitación de aplicadores](macro:m-cap)',
          '',
          '**Hito:** capacitación primera semana de septiembre',
        ].join('\n') },
    ],
  };
  const { hitos, dependencias } = cronogramaDicho(data, 'p-1');
  // Vale lo último que se dijo del hito; el que no nombra actividad no se compara.
  assert.deepEqual(hitos, [{
    actividadId: 'mi-apr', clase: 'micro', nombre: 'Aprobación de instrumentos',
    fechaDicha: '2026-08-31', fechaPlan: '2026-08-28', diferencia: 3, entradaId: 'b-2', fecha: '2026-08-17',
  }]);
  assert.equal(dependencias.length, 1);
  assert.deepEqual(dependencias[0], {
    actividadId: 'm-cap', clase: 'macro', nombre: 'Capacitación de aplicadores',
    texto: 'el comunicado de la Oficina de Género condiciona',
    fechaExterna: '2026-09-19', inicioPlan: '2026-09-15', llegaTarde: true, dias: 4,
    entradaId: 'b-2', fecha: '2026-08-17',
  });
  // El cronograma no se tocó.
  assert.equal(data.macros[0].inicio, '2026-09-15');
});

test('un rol dicho a una persona sin asignación en el proyecto se ofrece, sin mapearlo a una función', () => {
  const data = {
    ...base(),
    responsables: [
      { id: 'r-1', nombre: 'Ana', estado: 'activo' },
      { id: 'r-2', nombre: 'Beto', estado: 'activo' },
      { id: 'r-3', nombre: 'Carla', estado: 'retirado' },
    ],
    bitacora: [
      { id: 'b-1', proyectoId: 'p-1', tipo: 'reunion', fecha: '2026-08-10',
        texto: '**Rol:** @[Beto](persona:r-2) apoya el campo' },
      { id: 'b-2', proyectoId: 'p-1', tipo: 'reunion', fecha: '2026-08-17',
        texto: [
          '**Rol:** @[Beto](persona:r-2) coordina con el cliente',
          '**Rol:** @[Ana](persona:r-1) procesa la base',
          '**Rol:** @[Carla](persona:r-3) revisa',
          '**Rol:** @[Equipo](responsable:equipo) sin persona',
        ].join('\n') },
      { id: 'b-3', proyectoId: 'p-2', tipo: 'reunion', fecha: '2026-08-17',
        texto: '**Rol:** @[Beto](persona:r-2) en otro proyecto' },
    ],
  };
  data.proyectos[0] = { ...data.proyectos[0], asignaciones: [{ responsableId: 'r-1', responsabilidad: 'ejecuta' }] };

  const roles = rolesPorAsignar(data, 'p-1');
  // Ana ya está asignada, Carla está retirada y «Equipo» no es una persona.
  assert.deepEqual(roles, [{
    responsableId: 'r-2', nombre: 'Beto', texto: 'coordina con el cliente', entradaId: 'b-2', fecha: '2026-08-17',
  }]);
  // Leer no cambia las asignaciones del proyecto.
  assert.deepEqual(data.proyectos[0].asignaciones, [{ responsableId: 'r-1', responsabilidad: 'ejecuta' }]);
  assert.deepEqual(rolesPorAsignar(data, 'p-x'), []);
});

test('los acuerdos y las coordinaciones del acta se leen tal cual, del más reciente al más antiguo', () => {
  const data = {
    ...base(),
    responsables: [{ id: 'r-1', nombre: 'Ana', estado: 'activo' }],
    bitacora: [
      { id: 'b-1', proyectoId: 'p-1', tipo: 'reunion', fecha: '2026-08-10',
        texto: '**Acuerdo:** se trabaja con la muestra ampliada' },
      { id: 'b-2', proyectoId: 'p-1', tipo: 'reunion', fecha: '2026-08-17',
        texto: [
          '**Acuerdos:**',
          '**Acuerdo:** el piloto va antes de la réplica',
          '**Coordinación:** con la municipalidad por los permisos @[Ana](persona:r-1) @[21 ago](fecha:2026-08-21)',
        ].join('\n') },
      { id: 'b-3', proyectoId: 'p-2', tipo: 'reunion', fecha: '2026-08-17', texto: '**Acuerdo:** otro proyecto' },
    ],
  };
  const acuerdos = lineasDelActa(data, 'p-1', 'acuerdo');
  // El encabezado vacío de la plantilla («Acuerdos:») no cuenta.
  assert.deepEqual(acuerdos.map((a) => a.texto), ['el piloto va antes de la réplica', 'se trabaja con la muestra ampliada']);
  const [coordinacion] = lineasDelActa(data, 'p-1', 'coordinacion');
  assert.equal(coordinacion.texto, 'con la municipalidad por los permisos Ana 21 ago');
  assert.deepEqual(coordinacion.responsableIds, ['r-1']);
  assert.equal(coordinacion.fechaDicha, '2026-08-21');
  assert.deepEqual(lineasDelActa(data, 'p-1', 'otro'), []);
});

test('propuestasDeAcuerdos: micro si nombra el plan, macro si no, y dice qué falta', async () => {
  const { propuestasDeAcuerdos } = await import('./reuniones.js');
  const data = {
    macros: [{ id: 'ma-1', nombre: 'Trabajo de campo', etapaId: 'et-2' }],
    micros: [{ id: 'mi-1', nombre: 'Piloto', macroId: 'ma-1' }],
  };
  const texto = [
    '**Estado:** campo al 60%',
    '**Acuerdos:**',
    '- [ ] @[Revisar](accion:revisar) instrumento @[Kamila](persona:r-2) @[viernes 2 oct](fecha:2026-10-02) @[Piloto](micro:mi-1)',
    '@[Preparar](accion:preparar) informe final — @[Ulises](persona:r-3)',
    '**Decisión:** se amplía la muestra',
  ].join('\n');
  const propuestas = propuestasDeAcuerdos(texto, data, '2026-09-25');
  assert.equal(propuestas.length, 2);
  assert.deepEqual(propuestas[0], {
    id: 'linea-2', linea: 2, nombre: 'Revisar instrumento', tipo: 'micro', macroId: 'ma-1', etapaId: 'et-2',
    responsableId: 'r-2', inicio: '2026-10-02', fin: '2026-10-02', dias: 1, faltan: [],
  });
  assert.equal(propuestas[1].nombre, 'Elaborar informe final');
  assert.equal(propuestas[1].tipo, 'macro');
  assert.equal(propuestas[1].inicio, '2026-09-25');
  assert.deepEqual(propuestas[1].faltan, ['fecha', 'fase']);
});

test('propuestasDeAcuerdos: una fecha pasada no deja la macro al revés', async () => {
  const { propuestasDeAcuerdos } = await import('./reuniones.js');
  const [propuesta] = propuestasDeAcuerdos('Enviar base @[1 set](fecha:2026-09-01)', {}, '2026-09-25');
  assert.equal(propuesta.inicio, '2026-09-01');
  assert.equal(propuesta.fin, '2026-09-01');
  assert.deepEqual(propuesta.faltan, ['responsable', 'fase']);
});

test('propuestasDeAcuerdos: el día dicho antes de la fecha no queda en el nombre', async () => {
  const { propuestasDeAcuerdos } = await import('./reuniones.js');
  const [propuesta] = propuestasDeAcuerdos('- [ ] Revisar instrumento el viernes @[2 oct 2026](fecha:2026-10-02)', {}, '2026-09-25');
  assert.equal(propuesta.nombre, 'Revisar instrumento');
});

test('propuestasDeAcuerdos: el nombre no arrastra las palabras que unían a la persona o la fecha', async () => {
  const { propuestasDeAcuerdos } = await import('./reuniones.js');
  const texto = [
    '- [ ] Revisar la base con @[Kamila](persona:r-2) para el @[2 oct](fecha:2026-10-02)',
    '- [ ] @[Enviar](accion:enviar) el informe de campo a @[Ulises](persona:r-3) y @[Renzo](persona:r-1)',
  ].join('\n');
  const [base, informe] = propuestasDeAcuerdos(texto, {}, '2026-09-25');
  assert.equal(base.nombre, 'Revisar la base');
  assert.equal(informe.nombre, 'Enviar el informe de campo');
});

test('propuestasDeAcuerdos: solo propone lo que compromete a alguien y sigue abierto', async () => {
  const { propuestasDeAcuerdos } = await import('./reuniones.js');
  const texto = [
    '**Rol:** @[Kamila](persona:r-2) lleva el campo',
    '**Reunión acordada:** con el cliente @[2 oct](fecha:2026-10-02)',
    '**Hito:** entrega del informe @[9 oct](fecha:2026-10-09)',
    '**Estado:** @[Renzo](persona:r-1) cerró el piloto',
    '**Decisión:** ampliar la muestra @[Renzo](persona:r-1)',
    '**Decisión:** @[Preparar](accion:preparar) la muestra nueva @[Renzo](persona:r-1)',
    '- [x] Revisar guía @[Kamila](persona:r-2)',
    '- [ ] Revisar base @[Kamila](persona:r-2) @[Listo · 26 set](estado:listo@2026-09-26)',
    '- [ ] Revisar tabla @[Kamila](persona:r-2) @[Arrastrado · 26 set](estado:arrastrado@2026-09-26)',
    '- [ ] Codificar abiertas @[Kamila](persona:r-2) @[Esperando](estado:esperando)',
  ].join('\n');
  const nombres = propuestasDeAcuerdos(texto, {}, '2026-09-25').map((propuesta) => propuesta.nombre);
  assert.deepEqual(nombres, ['Elaborar la muestra nueva', 'Codificar abiertas']);
});

test('propuestasDeAcuerdos: «esta semana» es el viernes de la reunión y «Equipo» cuenta como dueño', async () => {
  const { propuestasDeAcuerdos } = await import('./reuniones.js');
  const texto = '- [ ] Cerrar la base @[Equipo](responsable:equipo) @[Esta semana](plazo:esta-semana)';
  const [propuesta] = propuestasDeAcuerdos(texto, {}, '2026-09-28', { fechaNota: '2026-09-28' });
  assert.equal(propuesta.fin, '2026-10-02');
  assert.equal(propuesta.responsableColectivo, 'equipo');
  assert.deepEqual(propuesta.faltan, ['fase']);
  const [otra] = propuestasDeAcuerdos('- [ ] Cerrar la base @[Tras la reunión](plazo:tras-reunion)', {}, '2026-09-28');
  assert.equal(otra.fin, null);
});

test('en secciones, las decisiones no se vuelven tareas y los pendientes sí', async () => {
  const { propuestasDeAcuerdos } = await import('./reuniones.js');
  const nota = [
    '### Decisiones', '', '- muestra a 400 casos @[Kamila](persona:r-2)', '',
    '### Pendientes', '', '- [ ] enviar la base @[Kamila](persona:r-2) @[2 oct](fecha:2026-10-02)',
  ].join('\n');
  const propuestas = propuestasDeAcuerdos(nota, {}, '2026-09-27');
  assert.deepEqual(propuestas.map((item) => item.nombre), ['Enviar la base']);
});

test('una reunión acordada con hora escrita se agenda a esa hora', async () => {
  const { agendarReunionAcordada } = await import('./mutators.js');
  const data = {
    proyectos: [{ id: 'p-1', estado: 'ejecucion', etapas: [], entregables: [] }],
    responsables: [], eventos: [],
    bitacora: [{ id: 'e-1', proyectoId: 'p-1', fecha: '2026-09-29', tipo: 'reunion', texto: '**Reunión acordada:** Mañana @[30 set](fecha:2026-09-30) retroalimentación del piloto a las 3pm.' }],
  };
  const [reunion] = reunionesPorAgendar(data, 'p-1');
  assert.equal(reunion.hora, '15:00');
  const siguiente = agendarReunionAcordada({ proyectoId: 'p-1', ...reunion })(data);
  assert.equal(siguiente.eventos.length, 1);
  assert.equal(siguiente.eventos[0].horaInicio, '15:00');
  assert.equal(siguiente.eventos[0].horaFin, '16:00');
});

test('nombre limpio: lo que se escribió para fijar fecha o persona no queda en el nombre (dueño, 1 oct)', async () => {
  const { propuestasDeAcuerdos, nombreLimpio } = await import('./reuniones.js');
  const texto = [
    '- [ ] @[Gonzalo](persona:r-1) Enviar el correo a CCSS 30sept',
    '- [ ] Para el 30 set a @[Kamila](persona:r-2) queda pendiente tener la codificación de la BBDD',
    '- [ ] @[Ulises](persona:r-3) Finalizar bitácora de campo.',
    '- [ ] Hay que revisar la base para el viernes',
    'La reunión fue el 28 set con el cliente',
  ].join('\n');
  const [correo, codificacion, bitacora, base, ...resto] = propuestasDeAcuerdos(texto, {}, '2026-10-01', { fechaNota: '2026-09-29' });
  assert.equal(correo.nombre, 'Enviar el correo a CCSS');
  assert.equal(correo.fin, '2026-09-30');
  assert.equal(codificacion.nombre, 'Tener la codificación de la BBDD');
  assert.equal(codificacion.fin, '2026-09-30');
  assert.equal(codificacion.responsableId, 'r-2');
  assert.equal(bitacora.nombre, 'Finalizar bitácora de campo');
  // Un pendiente con solo una fecha escrita también se propone, con esa fecha.
  assert.equal(base.nombre, 'Revisar la base');
  assert.equal(base.fin, '2026-10-02');
  // Una línea que solo cuenta algo con fecha no es un pendiente.
  assert.deepEqual(resto, []);
  assert.equal(nombreLimpio('Mañana retroalimentación del piloto a las 3pm.', { fechaNota: '2026-09-29', quitarHora: true }), 'Retroalimentación del piloto');
  assert.equal(nombreLimpio('Revisar el informe (si CCSS autoriza).'), 'Revisar el informe (si CCSS autoriza)');
});

test('una reunión acordada con la fecha y la hora escritas a mano se agenda con un título limpio', () => {
  const data = {
    ...base(),
    bitacora: [{
      id: 'b-1', proyectoId: 'p-1', tipo: 'reunion', fecha: '2026-09-29',
      texto: [
        '**Reunión acordada:** Mañana @[30 set](fecha:2026-09-30) retroalimentación del piloto a las 3pm.',
        '**Reunión acordada:** revisión de tablas con el cliente el 2 oct a las 10 am',
      ].join('\n'),
    }],
  };
  const [piloto, tablas] = reunionesPorAgendar(data, 'p-1');
  assert.equal(piloto.titulo, 'Retroalimentación del piloto');
  assert.equal(piloto.fecha, '2026-09-30');
  assert.equal(piloto.hora, '15:00');
  assert.equal(tablas.titulo, 'Revisión de tablas con el cliente');
  assert.equal(tablas.fecha, '2026-10-02');
  assert.equal(tablas.hora, '10:00');
});

// Un paréntesis que da el plazo sale entero del nombre del plan (U30 del loop
// del reporte del día); antes quedaba «… aulas (debería estar lista )».
test('el paréntesis con el plazo no queda colgando en el nombre del plan', async () => {
  const { nombreLimpio } = await import('./reuniones.js');
  assert.equal(
    nombreLimpio('Coordinar el cálculo de la muestra y selección de aulas (debería estar lista para el 15 de octubre)', { fechaNota: '2026-10-05' }),
    'Coordinar el cálculo de la muestra y selección de aulas',
  );
  assert.equal(nombreLimpio('Preparar material para las capacitaciones (3 PPTs)', { fechaNota: '2026-10-05' }), 'Preparar material para las capacitaciones (3 PPTs)');
});
