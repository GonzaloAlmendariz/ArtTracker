import test from 'node:test';
import assert from 'node:assert/strict';
import {
  alternarCompromiso, bloquesBitacora, expandirSecciones, seccionDeEncabezado, fragmentosInline, PLANTILLA_REUNION,
  referenciasDeTexto, textoPlano, PLANTILLA_REUNION_PROYECTO, sinCompromisoDeRelleno, TIPOS_DE_LINEA,
} from './bitacora-format.js';

test('alternarCompromiso invierte solo el compromiso indicado y respeta el resto del texto', () => {
  const nota = [
    '**Estado:** en curso.',
    '',
    '- [ ] Armar la base — Renzo',
    '- [x] Enviar el instrumento — Camila',
    '',
    'Una línea suelta con [corchetes] que no es tarea.',
    '',
    '* [ ] Con asterisco — Ana',
  ].join('\n');

  const primera = alternarCompromiso(nota, 0);
  assert.match(primera, /- \[x\] Armar la base — Renzo/);
  assert.match(primera, /- \[x\] Enviar el instrumento — Camila/, 'la segunda no se toca');
  assert.match(primera, /Una línea suelta con \[corchetes\]/);

  // Desmarcar también funciona, y el índice cuenta a lo largo de todo el texto.
  assert.match(alternarCompromiso(nota, 1), /- \[ \] Enviar el instrumento — Camila/);
  assert.match(alternarCompromiso(nota, 2), /\* \[x\] Con asterisco — Ana/);

  // Índices inexistentes devuelven el texto intacto, sin normalizarlo.
  assert.strictEqual(alternarCompromiso(nota, 3), nota);
  assert.strictEqual(alternarCompromiso(nota, -1), nota);
  assert.strictEqual(alternarCompromiso('Sin tareas', 0), 'Sin tareas');
});

test('convierte notas de reunión en bloques legibles sin interpretar HTML', () => {
  const bloques = bloquesBitacora(`${PLANTILLA_REUNION}\n\n> <script>alert(1)</script>`);
  assert.deepEqual(bloques.map((bloque) => bloque.tipo), [
    'titulo', 'parrafo', 'titulo', 'lista', 'titulo', 'lista', 'titulo', 'tareas', 'cita',
  ]);
  assert.equal(bloques.at(-1).texto, '<script>alert(1)</script>');
  assert.deepEqual(fragmentosInline('Un **acuerdo** y un ==dato==').map((item) => item.tipo), [
    'texto', 'negrita', 'texto', 'resaltado',
  ]);
});

test('las referencias se leen como fragmento propio y se proyectan legibles', () => {
  const nota = 'Coordinar con @[Kamila Ruiz](persona:r-3) para el @[20 ago 2026](fecha:2026-08-20).';

  assert.deepEqual(fragmentosInline(nota).map((item) => item.tipo), [
    'texto', 'referencia', 'texto', 'referencia', 'texto',
  ]);
  assert.deepEqual(referenciasDeTexto(nota).map((item) => [item.clase, item.valor, item.texto]), [
    ['persona', 'r-3', 'Kamila Ruiz'],
    ['fecha', '2026-08-20', '20 ago 2026'],
  ]);
  // Nadie debería leer el token: ni en pantalla, ni en el acta, ni un lector.
  assert.equal(textoPlano(nota), 'Coordinar con Kamila Ruiz para el 20 ago 2026.');
});

test('en una línea la nota se lee como un párrafo corrido, sin punto medio ni casillas', () => {
  // Lo que mostraba «Asuntos de la bitácora»: «… precisión. · ☐ Enviar …».
  const asunto = [
    'Se aprueba ampliar la muestra a 1200 casos para mayor precisión.',
    '',
    '- [ ] Enviar la base corregida — @[Kamila](persona:r-2) — @[3 oct 2026](fecha:2026-10-03)',
  ].join('\n');
  assert.equal(
    textoPlano(asunto, { unaLinea: true }),
    'Se aprueba ampliar la muestra a 1200 casos para mayor precisión. Enviar la base corregida — Kamila — 3 oct 2026',
  );

  // Cada bloque cierra con punto salvo que ya cierre con su propia puntuación;
  // la última frase queda como se escribió.
  const acuerdos = '**Acuerdos:**\n- revisar la base\n- ¿Se amplía la muestra?\n- [x] Enviar el informe';
  assert.equal(textoPlano(acuerdos, { unaLinea: true }), 'Acuerdos: revisar la base. ¿Se amplía la muestra? Enviar el informe');

  // Un título presenta lo suyo con dos puntos; uno sin contenido se cierra con punto.
  const secciones = '## Estado\n\nCampo al 80 %\n\n## Riesgos\n\n## Próximos pasos\n\n1. Enviar informe';
  assert.equal(textoPlano(secciones, { unaLinea: true }), 'Estado: Campo al 80 %. Riesgos. Próximos pasos: Enviar informe');

  // Un renglón en minúscula sigue la frase anterior; uno en mayúscula es otra.
  const renglones = 'Se revisó la base\ncon el cliente\nQueda enviar el informe';
  assert.equal(textoPlano(renglones, { unaLinea: true }), 'Se revisó la base con el cliente. Queda enviar el informe');

  // Una sola línea sale igual que antes: sin punto agregado al final.
  assert.equal(
    textoPlano('ampliar la muestra, la lleva @[Kamila Ruiz](persona:r-3)', { unaLinea: true }),
    'ampliar la muestra, la lleva Kamila Ruiz',
  );
  assert.equal(textoPlano('', { unaLinea: true }), '');
});

test('el cierre de un pendiente arrastrado se lee sin punto medio', () => {
  const linea = '- [ ] Mapeo del comparativo @[Arrastrado · 24 ago](estado:arrastrado@2026-08-24)';
  assert.equal(textoPlano(linea, { unaLinea: true }), 'Mapeo del comparativo Arrastrado 24 ago');
  assert.equal(textoPlano(linea), '☐ Mapeo del comparativo Arrastrado 24 ago');
});

test('la línea de ejemplo de la plantilla no se guarda como compromiso', () => {
  assert.equal(sinCompromisoDeRelleno(PLANTILLA_REUNION_PROYECTO), '**Estado:**\n\n**Acuerdos:**');
  const escrito = `${PLANTILLA_REUNION_PROYECTO}\n- [ ] Enviar la base @[Kamila](persona:r-2)`;
  assert.equal(
    sinCompromisoDeRelleno(escrito),
    '**Estado:**\n\n**Acuerdos:**\n\n- [ ] Enviar la base @[Kamila](persona:r-2)',
  );
  // Una casilla que quedó vacía tampoco es un compromiso.
  assert.equal(sinCompromisoDeRelleno('**Decisión:** ampliar\n\n- [ ]\n- [ ] Enviar'), '**Decisión:** ampliar\n\n- [ ] Enviar');
});

test('«Decisión» es un tipo de línea y se lee como las demás líneas tipadas', () => {
  const decision = TIPOS_DE_LINEA.find((tipo) => tipo.tipo === 'decision');
  assert.equal(decision?.etiqueta, 'Decisión');
  // «Acuerdo» deja de describirse como decisión para no confundir los dos.
  assert.doesNotMatch(TIPOS_DE_LINEA.find((tipo) => tipo.tipo === 'acuerdo').detalle, /decisi/i);
  const linea = '**Decisión:** ampliar la muestra, la lleva @[Kamila Ruiz](persona:r-3) al @[20 ago 2026](fecha:2026-08-20)';
  assert.deepEqual(bloquesBitacora(linea).map((bloque) => bloque.tipo), ['parrafo']);
  assert.deepEqual(fragmentosInline(linea).slice(0, 2).map((f) => [f.tipo, f.texto]), [
    ['negrita', 'Decisión:'], ['texto', ' ampliar la muestra, la lleva '],
  ]);
  assert.equal(textoPlano(linea), 'Decisión: ampliar la muestra, la lleva Kamila Ruiz al 20 ago 2026');
});

test('los ítems de una sección se leen como líneas de su tipo sin repetir la etiqueta', () => {
  const nota = [
    '### Muestra con el cliente', '', 'nota libre', '',
    '### Decisiones', '', '- muestra a 400 casos', '- **Acuerdo:** ya tipada', '', 'libre otra vez', '',
    '### Pendientes', '', '- [ ] @[Ana](persona:r-1) revisa', '- sin casilla', '',
    '- una viñeta suelta',
  ].join('\n');
  const lineas = expandirSecciones(nota).split('\n');
  assert.equal(lineas.length, nota.split('\n').length);
  assert.equal(lineas[2], 'nota libre');
  assert.equal(lineas[6], '- **Decisión:** muestra a 400 casos');
  assert.equal(lineas[7], '- **Acuerdo:** ya tipada');
  assert.equal(lineas[9], 'libre otra vez');
  assert.equal(lineas[13], '- [ ] @[Ana](persona:r-1) revisa');
  assert.equal(lineas[14], '- [ ] sin casilla');
  assert.equal(lineas[16], '- una viñeta suelta');
  assert.equal(seccionDeEncabezado('### Decisión'), 'decision');
  assert.equal(seccionDeEncabezado('### Muestra con el cliente'), null);
});

test('los verbos de acción parten de la lista armada con las notas y se pueden editar sin romper las notas viejas', async () => {
  const { normalizarAccionesNota, accionesDeNota, grupoDeAccion, ACCIONES_POR_DEFECTO } = await import('./bitacora-format.js');
  assert.equal(accionesDeNota({}), ACCIONES_POR_DEFECTO);
  assert.equal(normalizarAccionesNota([]), ACCIONES_POR_DEFECTO);
  const lista = normalizarAccionesNota([
    { etiqueta: 'Llamar a campo', grupo: 'desconocido' },
    { valor: 'preparar', etiqueta: 'Preparar' },
    { valor: 'preparar', etiqueta: 'Repetido' },
    { etiqueta: '   ' },
    { valor: 'mencionar', etiqueta: 'Mencionar', grupo: 'conversar' },
  ]);
  assert.deepEqual(lista.map((a) => `${a.valor}:${a.grupo}`), ['llamar-a-campo:hacer', 'preparar:hacer', 'mencionar:conversar']);
  assert.equal(grupoDeAccion('mencionar', lista), 'conversar');
  // Un verbo quitado de la lista sigue leyéndose con su grupo de partida o como «hacer».
  assert.equal(grupoDeAccion('confirmar', lista), 'esperar');
  assert.equal(grupoDeAccion('inventado', lista), 'hacer');
});
