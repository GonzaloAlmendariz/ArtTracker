// El reporte escrito en una frase: qué tarea, qué estado y qué se pregunta.
import test from 'node:test';
import assert from 'node:assert/strict';
import { esperaDicha, estadoDicho, leerReporteEnFrase, notaDeEspera, partesDeEspera, SOLO_NOTA } from './reporte-en-frase.js';

const proyectos = [{ id: 'sat', nombre: 'Encuesta de satisfacción ciudadana' }, { id: 'hab', nombre: 'Estudio de hábitos digitales' }];
const personas = [{ id: 'b', nombre: 'Bruno' }, { id: 'h', nombre: 'Hugo' }, { id: 'c', nombre: 'Carla' }];
const tareas = [
  { clave: 'base', titulo: 'Base limpia y codificada', proyectoId: 'sat', propuesta: { avance: 'terminada' } },
  { clave: 'ajuste', titulo: 'Ajuste de preguntas filtro', proyectoId: 'sat' },
  { clave: 'sup', titulo: 'Supervisión de campo', proyectoId: 'sat' },
  { clave: 'final', titulo: 'Base de datos final', proyectoId: 'hab' },
];
const otras = [{ titulo: 'Piloto de campo', proyectoId: 'hab', responsableIds: ['h'] }, { titulo: 'Diseño de la muestra', proyectoId: 'hab', responsableIds: ['b'] }];
const leer = (texto, elegidos) => leerReporteEnFrase(texto, { tareas, proyectos, personas, otras, elegidos });
const de = (texto, elegidos) => Object.fromEntries([...leer(texto, elegidos).respuestas].map(([k, r]) => [k, [r.avance, r.nota]]));

test('la frase de la propuesta llega entera a sus tareas', () => {
  const r = leer('Terminé el ajuste de las preguntas filtro. La supervisión va por la mitad, falta que Bruno mande el listado de zonas. Ayudé a Hugo con el piloto');
  assert.deepEqual(Object.fromEntries(r.respuestas), {
    ajuste: { avance: 'terminada', nota: '' },
    sup: { avance: 'trabada', nota: 'Por la mitad. Falta el listado de zonas, de Bruno' },
  });
  assert.deepEqual(r.extras.map(({ nota, proyectoId }) => [nota, proyectoId]), [['Piloto de campo: apoyo a Hugo', 'hab']]);
  assert.deepEqual(r.marcas.map((m) => m.tipo), ['tarea', 'tarea', 'espera', 'extra']);
  assert.deepEqual(r.dudas, []);
});

test('si calzan dos tareas se pregunta una vez, y primero la que tiene algo registrado', () => {
  const r = leer('La base quedó lista, supervisión sin novedades');
  assert.equal(r.dudas.length, 1);
  assert.equal(r.dudas[0].pregunta, '¿Qué base quedó lista?');
  assert.deepEqual(r.dudas[0].opciones.map((o) => o.clave), ['base', 'final']);
  assert.deepEqual(Object.fromEntries(r.respuestas), { sup: { avance: 'avance', nota: 'Sin novedades' } });
  assert.deepEqual(de('La base quedó lista', { 'La base quedó lista': 'final' }), { final: ['terminada', ''] });
  const nota = leer('La base quedó lista', { 'La base quedó lista': SOLO_NOTA });
  assert.deepEqual([nota.notas, nota.respuestas.size, nota.dudas.length], [['La base quedó lista'], 0, 0]);
});

test('más palabras del nombre o el proyecto resuelven la duda', () => {
  assert.deepEqual(de('terminé la limpieza'), { base: ['terminada', ''] });
  assert.deepEqual(de('la base final está lista'), { final: ['terminada', ''] });
  assert.deepEqual(de('la base de hábitos quedó lista'), { final: ['terminada', ''] });
});

test('lo que no terminó nunca queda como completado', () => {
  for (const t of ['no terminé la supervisión', 'casi termino la supervisión', 'la supervisión la termino mañana', 'voy a terminar la supervisión', 'terminé la mitad de la supervisión',
    'terminé 40 encuestas de la supervisión', 'supervisión al 80%', 'la supervisión está por terminar', 'aún no está lista la supervisión', 'falta terminar la supervisión', 'terminé la primera parte de la supervisión', 'supervisión lista el viernes']) {
    assert.equal(leer(t).respuestas.get('sup')?.avance, 'avance', t);
  }
  for (const t of ['no pude con la supervisión', 'no avancé la supervisión', 'supervisión sin avance', 'no llegué a la supervisión', 'no he empezado la supervisión']) assert.equal(leer(t).respuestas.get('sup')?.avance, 'nada', t);
});

test('formas de decir que se terminó y que se avanza', () => {
  for (const t of ['terminé la supervisión', 'supervisión: lista', 'ya está hecha la supervisión', 'cerré la supervisión', 'supervisión al 100%', 'Envié la supervisión']) assert.equal(estadoDicho(t, /Envié/.test(t)), 'terminada', t);
  assert.equal(leer('subí la base final').respuestas.get('final').avance, 'terminada');
  // Enviar algo sobre la tarea no es entregarla.
  assert.notEqual(leer('envié un correo sobre la supervisión').respuestas.get('sup')?.avance, 'terminada');
  for (const t of ['avancé con la supervisión', 'sigo con la supervisión', 'la supervisión va bien', 'estuve en la supervisión', 'supervisión, 12 de 30']) assert.equal(leer(t).respuestas.get('sup')?.avance, 'avance', t);
});

test('qué se espera y de quién', () => {
  const e = (t) => { const r = esperaDicha(t, personas); return r && [r.que, r.de]; };
  assert.deepEqual(e('la supervisión espera el diccionario'), ['el diccionario', null]);
  assert.deepEqual(e('falta que el cliente confirme la muestra'), ['confirmación de la muestra', 'el cliente']);
  assert.deepEqual(e('espero la base de Bruno'), ['la base', 'Bruno']);
  assert.deepEqual(e('trabada por el diccionario del cliente'), ['el diccionario', 'el cliente']);
  assert.deepEqual(e('Bruno no me manda el listado'), ['el listado', 'Bruno']);
  assert.deepEqual(e('el cliente no responde'), ['la respuesta', 'el cliente']);
  assert.deepEqual(e('esperando al cliente'), ['la respuesta', 'el cliente']);
  assert.equal(e('falta el gráfico 3'), null);
  assert.equal(e('pendiente de revisar'), null);
  assert.equal(notaDeEspera({ que: 'la respuesta', de: 'el cliente' }), 'Falta la respuesta del cliente');
});

test('la espera va a la tarea que la dice, a la anterior o se pregunta', () => {
  assert.deepEqual(de('la supervisión espera el diccionario'), { sup: ['trabada', 'Falta el diccionario'] });
  assert.deepEqual(de('Terminé la limpieza, falta que Bruno la revise'), { base: ['terminada', 'Falta la revisión de Bruno'] });
  const r = leer('Terminé el ajuste. Espero el listado de Bruno');
  assert.equal(r.dudas[0].pregunta, '¿Qué tarea espera el listado?');
  assert.deepEqual(r.dudas[0].opciones.map((o) => o.clave), ['sup', 'final']);
  assert.equal(r.respuestas.get('ajuste').nota, '');
});

test('varias tareas en una lista comparten lo dicho, y un detalle no se separa', () => {
  assert.deepEqual(de('Terminé la limpieza y la supervisión'), { base: ['terminada', ''], sup: ['terminada', ''] });
  assert.deepEqual(de('Terminé la base limpia y codificada'), { base: ['terminada', ''] });
  assert.deepEqual(de('La supervisión va en 40 encuestas, 12 con errores y 3 incompletas'), { sup: ['avance', 'En 40 encuestas, 12 con errores y 3 incompletas'] });
});

test('lo que no es de la hoja va como otro trabajo o como nota', () => {
  const r = leer('Llamé al cliente por la muestra. Se cayó el internet en la tarde');
  assert.deepEqual(r.extras.map((x) => x.nota), ['Llamé al cliente por la muestra']);
  assert.deepEqual(r.notas, ['Se cayó el internet en la tarde']);
  assert.equal(r.respuestas.size, 0);
  assert.deepEqual(leer('').marcas, []);
});

test('las marcas cubren justo lo escrito, también con horas y tildes', () => {
  const texto = 'Terminé la supervisión a las 5 p. m. y ayudé a Hugo con las encuestas.';
  const r = leer(texto);
  assert.deepEqual(r.marcas.map((m) => texto.slice(m.ini, m.fin)), ['Terminé la supervisión a las 5 p. m.', 'ayudé a Hugo con las encuestas']);
  assert.equal(r.extras[0].nota, 'Apoyo a Hugo con las encuestas');
});

test('la nota guardada se vuelve a leer en partes', () => {
  assert.deepEqual(partesDeEspera('Por la mitad. Falta el listado de zonas, de Bruno', personas), { avance: 'Por la mitad', falta: 'Listado de zonas, de Bruno', que: 'el listado de zonas', persona: personas[0] });
  assert.deepEqual(partesDeEspera('Pendiente la muestra', personas), { avance: 'Pendiente la muestra', falta: null, que: null, persona: null });
});

test('un "pero falta" deja la tarea en avance, y "ni" separa tareas', () => {
  assert.deepEqual(de('Envié la base final pero falta corregir los gráficos'), { final: ['avance', 'Falta corregir los gráficos'] });
  assert.equal(leer('terminé la supervisión menos los anexos').respuestas.get('sup').avance, 'avance');
  assert.deepEqual(de('No avancé la supervisión ni la limpieza'), { sup: ['nada', ''], base: ['nada', ''] });
  assert.deepEqual(de('Empecé la supervisión. Mañana la termino'), { sup: ['avance', 'Mañana la termino'] });
});

test('"en la mañana" no es "mañana", y lo contestado sigue valiendo al escribir más', () => {
  assert.equal(leer('terminé la supervisión en la mañana').respuestas.get('sup').avance, 'terminada');
  assert.equal(leer('la supervisión termina mañana').respuestas.get('sup').avance, 'avance');
  assert.equal(leer('La base quedó lista, con 12 variables nuevas', { 'La base quedó lista': 'final' }).dudas.length, 0);
});

test('una actividad que no está en la hoja no se carga a la anterior', () => {
  const r = leer('La limpieza quedó lista, tabulación sin novedades');
  assert.deepEqual([[...r.respuestas.keys()], r.respuestas.get('base').nota, r.notas], [['base'], '', ['Tabulación sin novedades']]);
});

test('la tarea que espera también se reconoce después de "para"', () => {
  assert.deepEqual(de('Falta que Bruno mande el listado de zonas para la supervisión'), { sup: ['trabada', 'Falta el listado de zonas, de Bruno'] });
  assert.deepEqual(de('Terminé el ajuste. Espero el listado para seguir con la supervisión').sup, ['trabada', 'Falta el listado']);
  // Sin una tarea en ese tramo, el texto queda entero.
  assert.deepEqual(de('La supervisión espera el listado para el viernes').sup, ['trabada', 'Falta el listado para el viernes']);
});
