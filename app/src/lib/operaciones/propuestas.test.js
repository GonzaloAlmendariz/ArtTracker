import test from 'node:test';
import assert from 'node:assert/strict';
import { migrarDatos } from '../domain.js';
import { aplicar, aplicarLote, listarOperaciones, previsualizar } from './index.js';
import { propuestasPendientes } from './propuestas.js';
import { pedidosParaBandeja, propuestasDeCorreo } from './correo.js';

// Cartera ficticia.
const datos = () => migrarDatos({
  version: 2,
  responsables: [{ id: 'r-1', nombre: 'Persona Uno', rol: 'analista' }],
  proyectos: [
    { id: 'p-1', nombre: 'Encuesta de movilidad urbana', codigo: 'MOV-26', estado: 'activo', etapas: [], insumos: [], entregables: [
      { id: 'd-inf', nombre: 'Informe preliminar', fecha: '2026-12-05', estado: 'en_revision' },
      { id: 'd-base', nombre: 'Base de datos', fecha: '2026-12-01', estado: 'entregado' },
    ] },
    { id: 'p-2', nombre: 'Estudio de lectores jóvenes', codigo: 'LEC-26', estado: 'activo', etapas: [], insumos: [], entregables: [] },
  ],
  macros: [], micros: [], bitacora: [], eventos: [],
});
const api = { canal: 'api', autor: 'clave-agente', hoy: '2026-12-12', ahora: '2026-12-12T15:00:00.000Z' };
const app = { ...api, canal: 'interfaz', autor: null };
const crear = (args) => ({ op: 'propuestas.crear', args });

test('un agente deja una propuesta; nada se aplica hasta aceptarla', () => {
  const d = datos();
  assert.ok(listarOperaciones().some((o) => o.nombre === 'propuestas.crear'));
  assert.ok(!listarOperaciones().some((o) => o.nombre === 'propuestas.aceptar'), 'aceptar es solo de la app');
  const pedido = crear({
    origen: 'agente', resumen: 'Mover el informe preliminar al 19 dic', proyectoId: 'p-1',
    operaciones: [{ op: 'entregable.mover_fecha', args: { proyectoId: 'p-1', entregableId: 'd-inf', fecha: '2026-12-19', motivo: 'Pedido del cliente' } }],
    evidencia: { asunto: 'Nuevo plazo', fecha: '2026-12-11' },
  });
  const r = aplicar(d, pedido, api);
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(r.datos.proyectos[0].entregables[0].fecha, '2026-12-05', 'no se aplicó');
  const [p] = propuestasPendientes(r.datos);
  assert.deepEqual([p.origen, p.estado, p.autor, p.canal, p.proyecto], ['agente', 'pendiente', 'clave-agente', 'api', 'Encuesta de movilidad urbana']);

  // Aceptar: solo la app, con vista previa por operación.
  assert.equal(previsualizar(r.datos, { op: 'propuestas.aceptar', args: { id: p.id } }, api).codigo, 'no_permitida');
  const vista = previsualizar(r.datos, { op: 'propuestas.aceptar', args: { id: p.id } }, app);
  assert.equal(vista.ok, true, JSON.stringify(vista));
  assert.deepEqual(vista.detalle, ['"Informe preliminar" al 2026-12-19 (Pedido del cliente)']);
  const ok = aplicar(r.datos, { op: 'propuestas.aceptar', args: { id: p.id } }, app);
  assert.equal(ok.datos.proyectos[0].entregables[0].fecha, '2026-12-19');
  assert.equal(ok.datos.propuestas[0].estado, 'aceptada');
  assert.deepEqual(propuestasPendientes(ok.datos), []);
  assert.equal(aplicar(ok.datos, { op: 'propuestas.aceptar', args: { id: p.id } }, app).codigo, 'conflicto');
});

test('la propuesta se valida al crearla y descartarla no aplica nada', () => {
  const d = datos();
  const mala = aplicar(d, crear({ resumen: 'Borrar', operaciones: [{ op: 'actividad.eliminar', args: { tipo: 'macro', id: 'x' } }] }), api);
  assert.equal(mala.codigo, 'invalida');
  assert.match(mala.errores.join(' '), /solo se puede hacer desde la app/);
  assert.equal(aplicar(d, crear({ resumen: 'x', operaciones: [{ op: 'nota.registrar', args: { texto: 'sin proyecto' } }] }), api).codigo, 'invalida');
  assert.equal(aplicar(d, crear({ resumen: 'Sin nada' }), api).codigo, 'invalida');

  const r = aplicar(d, crear({ resumen: 'Nota de prueba', operaciones: [{ op: 'nota.registrar', args: { proyectoId: 'p-2', texto: 'Hola' } }] }), api);
  const id = r.datos.propuestas[0].id;
  const fuera = aplicar(r.datos, { op: 'propuestas.descartar', args: { id, motivo: 'No corresponde' } }, app);
  assert.deepEqual([fuera.datos.propuestas[0].estado, fuera.datos.propuestas[0].motivo], ['descartada', 'No corresponde']);
  assert.equal(fuera.datos.bitacora.length, 0);
  // Sobrevive a guardar y abrir.
  assert.equal(migrarDatos(JSON.parse(JSON.stringify(fuera.datos))).propuestas.length, 1);
});

test('aceptar solo algunas operaciones; si una falla no se aplica ninguna', () => {
  const d = datos();
  const r = aplicar(d, crear({ resumen: 'Dos cosas', proyectoId: 'p-1', operaciones: [
    { op: 'nota.registrar', args: { proyectoId: 'p-1', texto: 'Primera' } },
    { op: 'entregable.registrar_conformidad', args: { proyectoId: 'p-1', entregableId: 'd-inf' } },
  ] }), api);
  const id = r.datos.propuestas[0].id;
  const todo = aplicar(r.datos, { op: 'propuestas.aceptar', args: { id } }, app);
  assert.equal(todo.codigo, 'conflicto', 'conformidad sin entrega');
  const una = aplicar(r.datos, { op: 'propuestas.aceptar', args: { id, elegidas: [0] } }, app);
  assert.equal(una.ok, true, JSON.stringify(una));
  assert.equal(una.datos.bitacora.length, 1);
  assert.deepEqual(una.datos.propuestas[0].aplicadas, [0]);
});

test('correo → propuestas: entrega, conformidad y proyecto nuevo, con evidencia', () => {
  const d = datos();
  const correo = {
    texto: `De: Equipo <equipo@ejemplo.org>
Asunto: RE: MOV-26 informe y base

Estimados:
Les hacemos llegar el informe preliminar con los ajustes.
Además, confirmamos que el cliente dio conformidad a la base de datos.

Saludos,
Equipo`,
    fecha: '2026-12-10', enlace: 'https://correo.ejemplo/hilo/1',
  };
  const props = propuestasDeCorreo(d, correo, api);
  assert.equal(props.length, 2);
  const entrega = props.find((p) => p.resumen.includes('se entregó'));
  assert.deepEqual(entrega.operaciones, [{ op: 'entregable.cambiar_estado', args: { proyectoId: 'p-1', entregableId: 'd-inf', estado: 'entregado' } }]);
  assert.deepEqual([entrega.evidencia.asunto, entrega.evidencia.fecha, entrega.evidencia.enlace], ['MOV-26 informe y base', '2026-12-10', 'https://correo.ejemplo/hilo/1']);
  const conformidad = props.find((p) => p.resumen.startsWith('Conformidad'));
  assert.equal(conformidad.operaciones[0].op, 'entregable.registrar_conformidad');
  assert.equal(conformidad.operaciones[0].args.fecha, '2026-12-10');

  // A la bandeja, sin tocar los entregables.
  const lote = aplicarLote(d, pedidosParaBandeja(props), api);
  assert.equal(lote.ok, true, JSON.stringify(lote));
  assert.equal(propuestasPendientes(lote.datos).length, 2);
  assert.equal(lote.datos.proyectos[0].entregables[0].estado, 'en_revision');

  const nuevo = propuestasDeCorreo(d, { texto: 'Asunto: Invitación a cotización: estudio de turismo\n\nAdjuntamos los TDR.', fecha: '2026-12-09' }, api);
  assert.deepEqual([nuevo.length, nuevo[0].tipo, nuevo[0].operaciones.length], [1, 'nuevo_proyecto', 0]);
  assert.equal(aplicar(d, crear(nuevo[0]), api).ok, true);
  // Un correo que no nombra ningún proyecto ni trae nada nuevo no propone.
  assert.deepEqual(propuestasDeCorreo(d, { texto: 'Asunto: Almuerzo\n\nNos vemos el viernes.' }, api), []);
});

test('por la API: leer un correo y dejar la propuesta con una clave de escritura', async () => {
  const { crearManejadorApi } = await import('./http.js');
  let doc = { datos: datos(), version: '1' };
  const almacen = { leer: async () => doc, escribir: async ({ datos: nuevos }) => { doc = { datos: nuevos, version: String(Number(doc.version) + 1) }; return { version: doc.version }; } };
  const claves = { at_lee: ['leer'], at_escribe: ['leer', 'escribir'] };
  const api = crearManejadorApi({ almacen, reloj: () => new Date('2026-12-12T15:00:00.000Z'), autenticar: async (req) => {
    const clave = req.headers.get('authorization')?.replace('Bearer ', '');
    return claves[clave] ? { id: clave, nombre: clave, alcance: claves[clave] } : null;
  } });
  const post = (ruta, clave, cuerpo) => api(new Request(`https://x/api/v1${ruta}`, { method: 'POST', headers: { authorization: `Bearer ${clave}`, 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) }));
  const leido = await (await post('/correo', 'at_lee', { texto: 'Asunto: MOV-26\n\nLes hacemos llegar el informe preliminar.', fecha: '2026-12-10' })).json();
  assert.equal(leido.propuestas.length, 1);
  assert.equal((await post('/operaciones/propuestas.crear', 'at_lee', { args: leido.propuestas[0] })).status, 403);
  const creada = await post('/operaciones/propuestas.crear', 'at_escribe', { args: leido.propuestas[0] });
  assert.equal(creada.status, 200, await creada.clone().text());
  assert.equal(doc.datos.propuestas.length, 1);
  assert.equal(doc.datos.proyectos[0].entregables[0].estado, 'en_revision', 'sigue sin aplicarse');
  const lista = await (await api(new Request('https://x/api/v1/propuestas', { headers: { authorization: 'Bearer at_lee' } }))).json();
  assert.equal(lista.length, 1);
});

test('lector programado: pista de proyecto e idExterno sin duplicados', () => {
  const d = datos();
  // El asunto no nombra el proyecto: la pista (la etiqueta) manda.
  const correo = { asunto: 'Re: envío', texto: 'Les hacemos llegar el informe preliminar.', fecha: '2026-12-10', idExterno: 'msg-001', proyectoId: 'p-1' };
  const [p] = propuestasDeCorreo(d, correo, api);
  assert.equal(p.proyectoId, 'p-1');
  assert.equal(p.evidencia.idExterno, 'msg-001');
  assert.deepEqual(propuestasDeCorreo(d, { ...correo, proyectoId: undefined }, api), [], 'sin pista no adivina');
  assert.deepEqual(propuestasDeCorreo(d, { ...correo, proyectoId: 'no-existe' }, api), [], 'una pista mala no adivina');

  const una = aplicar(d, crear(p), api);
  assert.equal(una.ok, true, JSON.stringify(una));
  // Releer el buzón no duplica, aunque ya se haya descartado.
  assert.equal(aplicar(una.datos, crear(p), api).codigo, 'sin_efecto');
  const id = una.datos.propuestas[0].id;
  const descartada = aplicar(una.datos, { op: 'propuestas.descartar', args: { id } }, app).datos;
  assert.equal(aplicar(descartada, crear(p), api).codigo, 'sin_efecto');
  // Otra propuesta del mismo correo, o la misma de otro correo, sí entra.
  const otra = { ...p, operaciones: [{ op: 'entregable.cambiar_estado', args: { proyectoId: 'p-1', entregableId: 'd-inf', estado: 'aprobado' } }] };
  assert.equal(aplicar(una.datos, crear(otra), api).ok, true);
  assert.equal(aplicar(una.datos, crear({ ...p, evidencia: { ...p.evidencia, idExterno: 'msg-002' } }), api).ok, true);

  // Etiqueta «nuevo»: posible proyecto aunque el asunto no lo diga.
  const [nuevo] = propuestasDeCorreo(d, { asunto: 'Consulta', texto: 'Quisiéramos conversar sobre un estudio.', nuevo: true, idExterno: 'msg-003' }, api);
  assert.equal(nuevo.tipo, 'nuevo_proyecto');
  assert.equal(nuevo.evidencia.idExterno, 'msg-003');
});

test('aceptar desde la sesión web firma las notas con la persona de la sesión, no con "Mi perfil"', () => {
  const d = { ...datos(), responsables: [
    { id: 'r-1', nombre: 'Persona Uno', rol: 'analista' },
    { id: 'r-2', nombre: 'Persona Dos', rol: 'analista' },
  ], ajustes: { miResponsableId: 'r-1' } };
  const r = aplicar(d, crear({
    origen: 'agente', resumen: 'Anotar el acuerdo', proyectoId: 'p-1',
    operaciones: [{ op: 'nota.registrar', args: { proyectoId: 'p-1', texto: 'Acuerdo con el cliente' } }],
  }), api);
  assert.equal(r.ok, true, JSON.stringify(r));
  const id = r.datos.propuestas[0].id;
  const autor = (ctx) => {
    const ok = aplicar(r.datos, { op: 'propuestas.aceptar', args: { id } }, ctx);
    assert.equal(ok.ok, true, JSON.stringify(ok));
    return ok.datos.bitacora.find((n) => n.texto === 'Acuerdo con el cliente').autorId;
  };
  assert.equal(autor(app), 'r-1', 'en la app local firma "Mi perfil"');
  assert.equal(autor({ ...api, canal: 'sesion', autorId: 'r-2' }), 'r-2');
  assert.equal(autor({ ...api, canal: 'sesion' }), null, 'sin persona en la sesión, sin autor');
});
