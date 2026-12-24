import test from 'node:test';
import assert from 'node:assert/strict';
import { documentoATexto, documentoVacio, textoADocumento } from './bitacora-richtext.js';
import {
  alternarCompromiso, bloquesBitacora, PLANTILLA_REUNION, PLANTILLA_REUNION_PROYECTO, textoPlano,
} from './bitacora-format.js';

// El editor visual solo es seguro si guardar sin tocar nada devuelve el mismo
// texto. Todo lo demás de esta suite cuelga de esa propiedad.
const ida = (texto) => documentoATexto(textoADocumento(texto));

test('las plantillas sobreviven intactas al viaje por el editor', () => {
  assert.equal(ida(PLANTILLA_REUNION), PLANTILLA_REUNION);
  assert.equal(ida(PLANTILLA_REUNION_PROYECTO), PLANTILLA_REUNION_PROYECTO);
});

test('cada bloque del vocabulario vuelve idéntico', () => {
  const casos = [
    '# Título de primer nivel',
    '## Título',
    '### Subtítulo',
    'Un párrafo cualquiera.',
    '- Primera viñeta\n- Segunda viñeta',
    '1. Primer paso\n2. Segundo paso',
    '- [ ] Compromiso abierto\n- [x] Compromiso cumplido',
    '> Una cita del acta',
    '---',
    'Texto con **negrita** y con ==resaltado== en la misma línea.',
    '**Decisión:** ampliar la muestra, la lleva @[Kamila Ruiz](persona:r-3) al @[20 ago 2026](fecha:2026-08-20)',
    '- **Decisión:** como viñeta',
  ];
  for (const caso of casos) assert.equal(ida(caso), caso, `no sobrevivió: ${caso}`);
});

test('una nota completa conserva el orden y la separación de bloques', () => {
  const nota = [
    '## Estado',
    '',
    'El trabajo de campo avanza según lo previsto.',
    '',
    '- Piloto cerrado',
    '- Encuestadores capacitados',
    '',
    '### Acuerdos',
    '',
    '> Se aprueba ampliar la muestra',
    '',
    '- [ ] Enviar el informe — Kamila — 14/08',
    '- [x] Confirmar el presupuesto',
  ].join('\n');
  assert.equal(ida(nota), nota);
});

test('el viaje es estable: repetirlo no vuelve a alterar el texto', () => {
  // El texto suelto que un usuario pega no está normalizado (líneas en blanco
  // de más, viñetas con `*`). La primera pasada normaliza; a partir de ahí no
  // puede seguir moviéndose, o cada guardado ensuciaría la nota.
  const crudo = '## Objetivo\n\n\n\nRevisar el avance\n* viñeta con asterisco\n\n\n- [ ] tarea';
  const primera = ida(crudo);
  assert.equal(ida(primera), primera);
  assert.equal(ida(ida(primera)), primera);
});

test('un párrafo de varias líneas conserva sus saltos', () => {
  const texto = 'Primera línea\nSegunda línea\nTercera línea';
  assert.equal(ida(texto), texto);
  const documento = textoADocumento(texto);
  const parrafo = documento.content[0];
  assert.equal(parrafo.type, 'paragraph');
  assert.equal(parrafo.content.filter((nodo) => nodo.type === 'hardBreak').length, 2);
});

test('una cita de varias líneas no se parte en dos bloques', () => {
  const texto = '> Primera línea de la cita\n> Segunda línea de la cita';
  assert.equal(ida(texto), texto);
  assert.equal(bloquesBitacora(ida(texto)).length, 1);
});

test('las marcas se cierran y reabren alrededor de un salto de línea', () => {
  // `**a\nb**` no es negrita para el parser: la marca tiene que partirse.
  const documento = {
    type: 'doc',
    content: [{
      type: 'paragraph',
      content: [
        { type: 'text', text: 'arriba', marks: [{ type: 'bold' }] },
        { type: 'hardBreak' },
        { type: 'text', text: 'abajo', marks: [{ type: 'bold' }] },
      ],
    }],
  };
  const texto = documentoATexto(documento);
  assert.equal(texto, '**arriba**\n**abajo**');
  assert.equal(ida(texto), texto);
});

test('negrita y resaltado juntos se guardan como negrita, sin delimitadores sueltos', () => {
  const documento = {
    type: 'doc',
    content: [{
      type: 'paragraph',
      content: [{ type: 'text', text: 'dato', marks: [{ type: 'bold' }, { type: 'highlight' }] }],
    }],
  };
  assert.equal(documentoATexto(documento), '**dato**');
});

test('un título con salto de línea se aplana en vez de romperse en dos bloques', () => {
  const documento = {
    type: 'doc',
    content: [{
      type: 'heading',
      attrs: { level: 2 },
      content: [
        { type: 'text', text: 'Estado' },
        { type: 'hardBreak' },
        { type: 'text', text: 'del proyecto' },
      ],
    }],
  };
  const texto = documentoATexto(documento);
  assert.equal(texto, '## Estado del proyecto');
  assert.equal(bloquesBitacora(texto).length, 1);
});

test('un item de lista con salto de línea se aplana y sigue siendo un solo item', () => {
  const documento = {
    type: 'doc',
    content: [{
      type: 'bulletList',
      content: [{
        type: 'listItem',
        content: [{
          type: 'paragraph',
          content: [
            { type: 'text', text: 'primera' },
            { type: 'hardBreak' },
            { type: 'text', text: 'segunda' },
          ],
        }],
      }],
    }],
  };
  assert.equal(documentoATexto(documento), '- primera segunda');
});

test('las listas numeradas se renumeran desde uno al guardar', () => {
  const documento = {
    type: 'doc',
    content: [{
      type: 'orderedList',
      content: ['uno', 'dos', 'tres'].map((texto) => ({
        type: 'listItem',
        content: [{ type: 'paragraph', content: [{ type: 'text', text: texto }] }],
      })),
    }],
  };
  assert.equal(documentoATexto(documento), '1. uno\n2. dos\n3. tres');
});

test('el estado de cada compromiso viaja en ambos sentidos', () => {
  const documento = textoADocumento('- [ ] abierto\n- [x] cumplido');
  const lista = documento.content[0];
  assert.equal(lista.type, 'taskList');
  assert.deepEqual(lista.content.map((item) => item.attrs.checked), [false, true]);
  assert.equal(documentoATexto(documento), '- [ ] abierto\n- [x] cumplido');
});

test('un documento vacío o de párrafos vacíos guarda texto vacío', () => {
  assert.equal(documentoATexto(documentoVacio()), '');
  assert.equal(documentoATexto({ type: 'doc', content: [{ type: 'paragraph' }, { type: 'paragraph' }] }), '');
  assert.equal(textoADocumento('').content.length, 1);
  assert.equal(textoADocumento('   ').content[0].type, 'paragraph');
});

// --- Casillas y viñetas sin texto -----------------------------------------
// Estados normales mientras se escribe. Antes colgaban el render en un bucle
// infinito porque el parser exigía contenido y no avanzaba el índice.

test('una casilla sin texto se lee sin colgar el parser y sigue siendo casilla', () => {
  assert.deepEqual(bloquesBitacora('- [ ] '), [{ tipo: 'tareas', items: [{ completada: false, texto: '' }] }]);
  assert.deepEqual(bloquesBitacora('- [x]'), [{ tipo: 'tareas', items: [{ completada: true, texto: '' }] }]);
});

test('una viñeta y un item numerado sin texto tampoco cuelgan el parser', () => {
  assert.deepEqual(bloquesBitacora('- '), [{ tipo: 'lista', items: [''] }]);
  assert.deepEqual(bloquesBitacora('1. '), [{ tipo: 'lista-ordenada', items: [''] }]);
});

test('una casilla vacía sobrevive al editor y se puede marcar sin desalinear el resto', () => {
  assert.equal(ida('- [ ] \n- [ ] con texto'), '- [ ]\n- [ ] con texto');
  // El compromiso vacío cuenta como compromiso: marcar el índice 1 tiene que
  // caer en «con texto», no en el vacío.
  assert.equal(alternarCompromiso('- [ ]\n- [ ] con texto', 1), '- [ ]\n- [x] con texto');
  assert.equal(alternarCompromiso('- [ ]\n- [ ] con texto', 0), '- [x]\n- [ ] con texto');
});

test('la proyección legible no deja ni una marca de sintaxis a la vista', () => {
  const nota = '## Estado\n\n**Cobertura** al ==90 %==.\n\n- Piloto cerrado\n\n- [ ] Enviar informe\n- [x] Confirmar';
  const plano = textoPlano(nota);
  assert.ok(!/[*=]|- \[/.test(plano), `quedó sintaxis a la vista: ${plano}`);
  assert.equal(plano, 'Estado\nCobertura al 90 %.\n• Piloto cerrado\n☐ Enviar informe\n☑ Confirmar');
  assert.equal(
    textoPlano(nota, { unaLinea: true }),
    'Estado: Cobertura al 90 %. Piloto cerrado. Enviar informe. Confirmar',
  );
  assert.equal(textoPlano(''), '');
});

// --- Referencias: personas y fechas ---------------------------------------

test('una referencia sobrevive intacta al viaje por el editor', () => {
  const casos = [
    'Coordinado con @[Kamila Ruiz](persona:r-3).',
    'Entrega el @[14 ago 2026](fecha:2026-08-14).',
    '- [ ] Enviar el informe — @[Renzo Paz](persona:r-1) — @[20 ago 2026](fecha:2026-08-20)',
    '## Acordado con @[Ulises Vera](persona:r-2)',
    '**@[Kamila Ruiz](persona:r-3)** revisa el instrumento',
  ];
  for (const caso of casos) assert.equal(ida(caso), caso, `no sobrevivió: ${caso}`);
});

test('la referencia entra al documento como pieza indivisible, no como texto', () => {
  const documento = textoADocumento('Avisar a @[Kamila Ruiz](persona:r-3) hoy');
  const contenido = documento.content[0].content;
  const referencia = contenido.find((nodo) => nodo.type === 'referencia');
  assert.deepEqual(referencia.attrs, { clase: 'persona', valor: 'r-3', etiqueta: 'Kamila Ruiz' });
  // El texto de alrededor sigue siendo texto y no se lo traga el token.
  assert.deepEqual(
    contenido.filter((nodo) => nodo.type === 'text').map((nodo) => nodo.text),
    ['Avisar a ', ' hoy'],
  );
});

test('una referencia sin ancla se degrada a texto en vez de guardar un token roto', () => {
  const documento = {
    type: 'doc',
    content: [{
      type: 'paragraph',
      content: [{ type: 'referencia', attrs: { clase: 'persona', valor: '', etiqueta: 'Alguien' } }],
    }],
  };
  assert.equal(documentoATexto(documento), 'Alguien');
});

test('la etiqueta de una referencia no puede romper su propio token', () => {
  // Un nombre con `]` partiría el token al releerlo; se sanea al escribirlo.
  const documento = {
    type: 'doc',
    content: [{
      type: 'paragraph',
      content: [{ type: 'referencia', attrs: { clase: 'persona', valor: 'r-9', etiqueta: 'Ana ] Paz' } }],
    }],
  };
  const texto = documentoATexto(documento);
  assert.equal(texto, '@[Ana   Paz](persona:r-9)');
  assert.equal(ida(texto), texto, 'y lo saneado sigue siendo estable');
});

test('el texto que solo se parece a una referencia se queda como texto', () => {
  const casos = [
    'Escribir a ana@correo.com antes del lunes',
    'Ver el punto @[3] del acta',
    'Pendiente @[Kamila](otracosa:r-3) sin clase conocida',
  ];
  for (const caso of casos) {
    assert.equal(ida(caso), caso);
    assert.equal(textoADocumento(caso).content[0].content.every((n) => n.type !== 'referencia'), true, caso);
  }
});

test('responsables colectivos, plazos sin día y cierres viajan intactos por el editor', () => {
  const texto = [
    '- [ ] Testear saltos @[Equipo](responsable:equipo) @[Esta semana](plazo:esta-semana)',
    '- [ ] Revisar @[Sin asignar](responsable:sin-asignar) @[Tras la reunión](plazo:tras-reunion)',
    '- [ ] Verificar comunicados @[Listo · 25 ago](estado:listo@2026-08-25)',
  ].join('\n');
  assert.equal(documentoATexto(textoADocumento(texto)), texto);
  const piezas = textoADocumento(texto).content[0].content
    .flatMap((item) => item.content[0].content)
    .filter((nodo) => nodo.type === 'referencia')
    .map((nodo) => nodo.attrs.clase);
  assert.deepEqual(piezas, ['responsable', 'plazo', 'responsable', 'plazo', 'estado']);
});

test('la viñeta vacía que deja el último Enter no se guarda como un guion suelto', () => {
  const documento = {
    type: 'doc',
    content: [{
      type: 'bulletList',
      content: [
        { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'llamar al cliente' }] }] },
        { type: 'listItem', content: [{ type: 'paragraph' }] },
      ],
    }],
  };
  assert.equal(documentoATexto(documento), '- llamar al cliente');
});

test('una lista numerada con un párrafo en medio sigue en su número', () => {
  const nota = '1. Muestra\n\nSe revisó el marco.\n\n2. Campo\n3. Informe';
  assert.equal(documentoATexto(textoADocumento(nota)), nota);
});
