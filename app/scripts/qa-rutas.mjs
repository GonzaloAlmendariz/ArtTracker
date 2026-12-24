// Piezas comunes de los barridos de QA: las rutas que se recorren (todas las
// secciones de navigation.js y sus modos de vista por URL), el navegador y
// la preparación de una página con datos de demostración en tema claro.
import process from 'node:process';
import { NAVIGATION_MODULES } from '../src/app/navigation.js';

// Modos de vista que viven en la URL: cada uno es otra composición.
export const MODOS = {
  '/panorama/vista-general': ['?enfoque=etapas'],
  '/panorama/indicadores': ['?panel=oportunidades'],
  '/panorama/estado-alertas': ['?modo=proyecto', '?alcance=yo', '?alcance=mi-equipo&aprobados=1'],
  '/panorama/coordinacion': ['?alcance=yo&aprobados=1'],
  '/panorama/resumen-operativo': ['?modo=mio', '?modo=etapa', '?modo=fecha'],
  '/equipo/proyeccion-carga': ['?modo=aliviar'],
  '/gestion-area/bitacora': ['?modo=diario', '?modo=diario&ver=decisiones', '?modo=pendientes', '?modo=lecciones'],
};

export function rutas(proyectoId, filtro = '') {
  const lista = [];
  for (const modulo of NAVIGATION_MODULES) {
    const secciones = modulo.items.flatMap((item) => (item.kind === 'group' ? item.items : [item]));
    for (const seccion of secciones) {
      const ruta = seccion.pathTemplate.replace(':projectId', proyectoId);
      lista.push(ruta);
      for (const modo of MODOS[ruta] ?? []) lista.push(`${ruta}${modo}`);
    }
  }
  return lista.filter((ruta) => !filtro || ruta.startsWith(filtro));
}

// Estados que ninguna ruta muestra con el ?demo recién cargado: se arman
// desde la interfaz al final del barrido (los datos viven en memoria y se
// descartan al cerrar la página). Hoy: una nota con una línea «Decisión:»
// escrita con el «/» del editor (se guarda sin medir el diálogo), el Registro de decisiones que la recoge y la
// nota abierta desde el registro. (Antes se programaba la reunión de estatus
// desde Decisiones; ese botón ya no existe en ninguna vista.)
// `toca`: rutas que el escenario recorre, para que un filtro lo alcance.
const ESCENARIOS = [
  {
    // Vista explícita: la app recuerda la última vista de cada sección (U7).
    ruta: '/gestion-area/bitacora?modo=escribir',
    toca: ['/gestion-area/bitacora', '/gestion-area/decisiones'],
    async *pasos(pagina) {
      // Escribir (22 dic 2026): la nota con el plan al lado. Se mide con lo
      // leído a la vista y, guardada, con las notas de una actividad abiertas.
      const hoja = pagina.locator('.np-hoja');
      await hoja.locator('.ProseMirror').click({ timeout: 5000 });
      await pagina.keyboard.type('El trabajo de campo se atrasa cinco días porque falta la autorización.', { delay: 3 });
      await pagina.keyboard.press('Enter');
      await pagina.keyboard.type('Carla prepara la guía de campo para el viernes.', { delay: 3 });
      await pagina.keyboard.press('Enter');
      await pagina.keyboard.type('Decisión: ampliar el piloto a tres distritos.', { delay: 3 });
      await pagina.waitForTimeout(1200);
      yield '/gestion-area/bitacora · nota con cambios en el plan';
      await hoja.getByRole('button', { name: 'Guardar', exact: true }).click({ timeout: 5000 });
      // Si ese viernes es feriado, la nota pregunta la fecha antes de guardar.
      const sinConfirmar = hoja.getByRole('button', { name: 'Guardar sin confirmar' });
      await pagina.waitForTimeout(400);
      if (await sinConfirmar.isVisible()) await sinConfirmar.click({ timeout: 5000 });
      await pagina.waitForTimeout(1200);
      await pagina.locator('.np-fila--macro', { hasText: 'Trabajo de campo' }).locator('.np-fila-toque').click({ position: { x: 120, y: 12 }, timeout: 5000 });
      await pagina.waitForTimeout(900);
      yield '/gestion-area/bitacora · notas que movieron una actividad';
      await pagina.evaluate((h) => { location.hash = h; }, '/gestion-area/bitacora?modo=diario&ver=decisiones');
      await pagina.locator('.nt-decision').first().waitFor({ timeout: 5000 });
      await pagina.waitForTimeout(500);
      yield '/gestion-area/bitacora · decisiones con la nueva';
      await pagina.getByRole('button', { name: /Más acciones de la decisión: ampliar/i }).first().click({ timeout: 5000 });
      await pagina.getByRole('menuitem', { name: 'Ver la nota' }).click({ timeout: 5000 });
      await pagina.locator('.nt-nota[aria-current="true"]').waitFor({ timeout: 5000 });
      await pagina.waitForTimeout(500);
      yield '/gestion-area/bitacora · nota abierta desde la decisión';
    },
  },
  {
    // D24: el Calendario tiene cuatro vistas y las rutas solo abrían el Mes;
    // Semana, Día y Agenda (con sus bloques con hora y la etiqueta «Hoy») no las
    // medía ningún gate. Vuelve a «Mes» al final: la app recuerda la vista.
    ruta: '/calendario/calendario',
    toca: ['/calendario/calendario'],
    async *pasos(pagina) {
      for (const vista of ['Semana', 'Día', 'Agenda']) {
        await pagina.getByRole('tab', { name: vista, exact: true }).click({ timeout: 5000 });
        await pagina.waitForTimeout(500);
        yield `/calendario/calendario · vista ${vista.toLowerCase()}`;
      }
      await pagina.getByRole('tab', { name: 'Mes', exact: true }).click({ timeout: 5000 });
    },
  },
  {
    // D25: modos que no pasan por la URL. Línea de tiempo: niveles Resumen y
    // Fases y escalas Semanas y Días; Proyección de carga: 4 y 12 semanas.
    // Cada uno vuelve al de partida para no cambiar lo que miden las rutas.
    ruta: '/panorama/linea-tiempo',
    toca: ['/panorama/linea-tiempo', '/equipo/proyeccion-carga'],
    async *pasos(pagina) {
      // Algunos segmentados son botones y no pestañas (Proyección de carga).
      const pulsar = (nombre) => pagina.getByRole('tab', { name: nombre, exact: true })
        .or(pagina.getByRole('button', { name: nombre, exact: true })).first().click({ timeout: 15000 });
      for (const nivel of ['Macros', 'Fases']) {
        await pulsar(nivel);
        await pagina.waitForTimeout(500);
        yield `/panorama/linea-tiempo · nivel ${nivel.toLowerCase()}`;
      }
      await pulsar('Detalle');
      for (const escala of ['Semanas', 'Meses']) {
        await pulsar(escala);
        await pagina.waitForTimeout(500);
        yield `/panorama/linea-tiempo · escala ${escala.toLowerCase()}`;
      }
      await pulsar('Días');
      await pagina.evaluate(() => { location.hash = '#/equipo/proyeccion-carga'; });
      await pagina.waitForTimeout(900);
      for (const horizonte of ['4 semanas', '12 semanas']) {
        await pulsar(horizonte);
        await pagina.waitForTimeout(500);
        yield `/equipo/proyeccion-carga · ${horizonte}`;
      }
      await pulsar('8 semanas');
    },
  },
  {
    // Cierre del día: una tarea marcada «No va bien» abre su «¿Qué pasa?» con
    // el porqué escrito, y otra queda «Va bien». Mide la tarjeta ya revisada.
    ruta: '/panorama/cierre-dia',
    toca: ['/panorama/cierre-dia'],
    async *pasos(pagina) {
      await pagina.getByRole('button', { name: 'No va bien', exact: true }).first().click({ timeout: 5000 });
      await pagina.keyboard.type('Faltan dos encuestadores por confirmar la visita al distrito', { delay: 5 });
      await pagina.keyboard.press('Enter');
      await pagina.getByRole('button', { name: 'Va bien', exact: true }).nth(1).click({ timeout: 5000 });
      await pagina.mouse.move(0, 0);
      await pagina.waitForTimeout(500);
      yield '/panorama/cierre-dia · una tarea con problema y otra al día';
      // Una tarea diaria fija para quien no tenía tareas: su tarjeta aparece.
      await pagina.getByRole('button', { name: 'Tareas diarias', exact: true }).click({ timeout: 5000 });
      const dialogo = pagina.locator('dialog[open]');
      await dialogo.getByLabel('Tarea', { exact: true }).fill('Pasar las fichas del día anterior a la base');
      await dialogo.getByRole('button', { name: 'Agregar tarea', exact: true }).click({ timeout: 5000 });
      // El diálogo abierto lo mide qa:dialogos; aquí se mide lo que queda.
      await pagina.waitForTimeout(300);
      await dialogo.getByRole('button', { name: 'Cerrar', exact: true }).click({ timeout: 5000 });
      await pagina.mouse.move(0, 0);
      await pagina.waitForTimeout(500);
      yield '/panorama/cierre-dia · con una tarea diaria fija';
    },
  },
  {
    // Reporte del día en una sola hoja (23 dic 2026): pegado como lo escribe el
    // dueño, con el título de cada proyecto y viñetas, y lo que no tiene
    // proyecto al final. Se mide con el plan de un proyecto al lado y con todos.
    ruta: '/gestion-area/reporte',
    toca: ['/gestion-area/reporte'],
    async *pasos(pagina) {
      const texto = [
        'Satisfacción ciudadana:', '', '- Coordinar con Carla la base limpia hoy.', '', '- El piloto en Lima Norte se atrasa dos días porque falta un supervisor.', '',
        'Hábitos digitales:', '', '- Cerrar campo el martes.', '', '- Preguntarle a Jorge del Río por el envío de la nueva base.', '',
        'Clima laboral', '', '- Revisar el informe de Bruno sobre el envío de correos', '',
        'Adicionales:', '', '- Revisar consultas de estudio (Paola)',
      ].join('\n');
      await pagina.evaluate(() => { location.hash = '#/gestion-area/reporte'; });
      const hoja = pagina.locator('.es-reporte .np-hoja .ProseMirror');
      await hoja.click({ timeout: 8000 });
      await hoja.evaluate((nodo, t) => {
        const datos = new DataTransfer();
        datos.setData('text/plain', t);
        nodo.dispatchEvent(new ClipboardEvent('paste', { clipboardData: datos, bubbles: true, cancelable: true }));
      }, texto);
      await pagina.mouse.move(0, 0);
      await pagina.waitForTimeout(1200);
      yield '/gestion-area/reporte · reporte pegado, con lo que dice de cada proyecto';
      const proyectos = pagina.locator('.np-proyectos');
      await proyectos.getByRole('button', { name: /SAT-2026/ }).click({ timeout: 5000 });
      await pagina.locator('.np-plan').first().waitFor({ timeout: 5000 });
      await pagina.mouse.move(0, 0);
      await pagina.waitForTimeout(1200);
      yield '/gestion-area/reporte · con el plan de un proyecto al lado';
      await proyectos.getByRole('button', { name: 'Todos', exact: true }).click({ timeout: 5000 });
      await pagina.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('arttracker:borrador')).forEach((k) => localStorage.removeItem(k)));
    },
  },
  {
    // ?demo=reporte: reportes del equipo de hoy, un producto al cliente con
    // dos rondas y un evento reprogramado. Mide la bandeja con productos, el
    // Cierre del día con lo que contó cada persona y la cinta del cronograma
    // con la ventana de revisión. Recarga los datos y deja la página en ?demo.
    ruta: '/panorama/revisiones',
    toca: ['/panorama/revisiones', '/panorama/cierre-dia', '/panorama/linea-tiempo'],
    async *pasos(pagina) {
      const origen = new URL(pagina.url()).origin;
      const reposo = async () => { await pagina.mouse.move(0, 0); await pagina.waitForTimeout(400); };
      await pagina.goto(`${origen}/?demo=reporte#/panorama/revisiones`);
      await pagina.waitForTimeout(1500);
      // Datos nuevos: los módulos opcionales (Cierre del día) vuelven a apagarse.
      await encenderModulos(pagina);
      await pagina.evaluate(() => { location.hash = '#/panorama/revisiones'; });
      await pagina.locator('.revision-fila').first().waitFor({ timeout: 8000 });
      await reposo();
      yield '/panorama/revisiones · con productos por revisar';
      await pagina.evaluate(() => { location.hash = '#/panorama/cierre-dia'; });
      await pagina.locator('.cierre-contado').first().waitFor({ timeout: 8000 });
      await reposo();
      yield '/panorama/cierre-dia · con los reportes del equipo';
      await pagina.evaluate(() => { location.hash = '#/panorama/linea-tiempo'; });
      await pagina.locator('.gantt-ventana-revision').first().waitFor({ timeout: 8000 });
      await reposo();
      yield '/panorama/linea-tiempo · con la ventana de revisión';
      await pagina.goto(`${origen}/?demo#/proyectos`);
      await pagina.waitForTimeout(1500);
      await encenderModulos(pagina);
    },
  },
  {
    // Mover una barra pide escribir la decisión: recién movida, con la frase y
    // sus porqués, y con otra fecha. Luego, el cronograma en su propia ventana.
    // Se vuelve atrás con "No mover": los datos quedan como estaban.
    ruta: '/proyectos/x/cronograma',
    toca: ['/proyectos'],
    async *pasos(pagina) {
      await pagina.getByRole('button', { name: 'Entendido', exact: true }).click({ timeout: 1500 }).catch(() => {});
      const barra = pagina.locator('.gantt-barra[aria-label^="Piloto de campo"]').first();
      await barra.focus({ timeout: 8000 });
      await pagina.keyboard.press('Alt+ArrowRight');
      const ventana = pagina.locator('.exp-cambio[data-lista]');
      await ventana.waitFor({ timeout: 5000 });
      const enReposo = async () => { await pagina.mouse.move(0, 0); await pagina.waitForTimeout(1200); };
      await enReposo();
      yield '/proyectos · cronograma, una barra recién movida';
      const hoja = ventana.locator('.ProseMirror');
      const frase = (await ventana.locator('.np-lo-que-sigue span, .np-rapidas button').first().textContent()).trim();
      await hoja.click();
      await pagina.keyboard.type(frase);
      await enReposo();
      yield '/proyectos · cronograma, la decisión escrita y sus porqués';
      await hoja.click();
      await pagina.keyboard.press('ControlOrMeta+a');
      await pagina.keyboard.type('El piloto de campo termina el 15 de enero porque llueve');
      await enReposo();
      yield '/proyectos · cronograma, la nota con otra fecha';
      await ventana.getByRole('button', { name: 'No mover', exact: true }).click({ timeout: 5000 });
      await ventana.waitFor({ state: 'detached', timeout: 5000 });
      // En el teléfono no hay ventana aparte.
      if (pagina.viewportSize().width < 768) return;
      await pagina.evaluate(() => { window.name = 'arttracker-cronograma'; location.reload(); });
      await pagina.locator('.ventana-cabeza').waitFor({ timeout: 15000 });
      await enReposo();
      yield '/proyectos · cronograma en su propia ventana';
      await pagina.evaluate(() => { window.name = ''; location.hash = '#/proyectos'; location.reload(); });
      await pagina.waitForTimeout(1500);
      await encenderModulos(pagina);
    },
  },
  {
    // La demo no trae reuniones de estatus: ?demo=reunion agrega una hace 5
    // días para medir «Lo conversado» y «Desde la última reunión» (U67). Va
    // al final porque recarga los datos; deja la página otra vez en ?demo.
    ruta: '/panorama/resumen-operativo',
    toca: ['/panorama/resumen-operativo'],
    async *pasos(pagina) {
      const origen = new URL(pagina.url()).origin;
      await pagina.goto(`${origen}/?demo=reunion#/panorama/resumen-operativo`);
      await pagina.locator('.resumen-periodo').waitFor({ timeout: 8000 });
      await pagina.getByRole('button', { name: 'Abrir todos', exact: true }).click({ timeout: 5000 });
      await pagina.locator('.resumen-conversado').first().waitFor({ timeout: 5000 });
      // Sin el puntero encima del botón: se mide la vista en reposo, no el hover.
      await pagina.mouse.move(0, 0);
      await pagina.waitForTimeout(400);
      yield '/panorama/resumen-operativo · con reunión de estatus, todo abierto';
      await pagina.goto(`${origen}/?demo#/proyectos`);
      await pagina.waitForTimeout(1500);
      await encenderModulos(pagina);
    },
  },
  {
    // La reunión de estatus proyecto por proyecto: con lo que cambió desde la
    // anterior, con una nota escrita y la sesión abierta en la lista. También
    // recarga los datos y deja la página otra vez en ?demo.
    ruta: '/gestion-area/reuniones',
    toca: ['/gestion-area/reuniones'],
    async *pasos(pagina) {
      const origen = new URL(pagina.url()).origin;
      await pagina.goto(`${origen}/?demo=reunion#/gestion-area/reuniones`);
      const abrir = pagina.getByRole('button', { name: 'Empezar reunión', exact: true });
      await abrir.waitFor({ timeout: 15000 });
      yield '/gestion-area/reuniones · con una reunión anterior';
      await abrir.click({ timeout: 5000 });
      await pagina.locator('.np-gantt').waitFor({ timeout: 5000 });
      await pagina.waitForTimeout(2200);
      yield '/gestion-area/reuniones · la reunión, con el plan al lado';
      await pagina.locator('.np-hoja .editor-rico-superficie').click();
      await pagina.keyboard.type('El trabajo de campo se atrasa cinco días porque falta la autorización.');
      await pagina.waitForTimeout(900);
      yield '/gestion-area/reuniones · la reunión, con una nota que mueve el plan';
      await pagina.getByRole('button', { name: 'Guardar y seguir', exact: true }).click({ timeout: 5000 });
      await pagina.waitForTimeout(1500);
      await pagina.locator('.reu-encabezado').getByRole('button', { name: 'Terminar', exact: true }).click({ timeout: 5000 });
      await pagina.locator('.reu-sesion-cuerpo').waitFor({ timeout: 5000 });
      await pagina.waitForTimeout(500);
      await pagina.mouse.move(0, 0);
      await pagina.waitForTimeout(400);
      yield '/gestion-area/reuniones · la reunión de hoy, abierta';
      await pagina.goto(`${origen}/?demo#/proyectos`);
      await pagina.waitForTimeout(1500);
      await encenderModulos(pagina);
    },
  },
];

// Espera a que terminen las animaciones finitas (entrada de ruta, aparición
// de paneles): medir a media opacidad da contrastes y posiciones que la
// persona nunca ve en reposo. Una ruta pesada arranca su animación tarde, así
// que esperar un tiempo fijo no basta. Las infinitas (indicadores de carga)
// no se esperan; el tope evita colgarse.
export async function esperarReposo(pagina, tope = 3000) {
  await pagina.evaluate((ms) => Promise.race([
    Promise.all(document.getAnimations()
      .filter((a) => a.playState === 'running' && Number.isFinite(a.effect?.getComputedTiming?.().endTime))
      .map((a) => a.finished.catch(() => {}))),
    new Promise((listo) => { setTimeout(listo, ms); }),
  ]), tope);
}

// Recorre las rutas (navegando por hash) y luego los escenarios; entrega el
// nombre de lo que quedó en pantalla para que cada gate lo mida.
export async function* recorrer(pagina, proyectoId, filtro = '') {
  for (const ruta of rutas(proyectoId, filtro)) {
    await pagina.evaluate((h) => { location.hash = h; }, ruta);
    await pagina.waitForTimeout(700);
    await esperarReposo(pagina);
    yield ruta;
  }
  for (const escenario of ESCENARIOS) {
    const rutasDelEscenario = escenario.toca ?? [escenario.ruta.split('?')[0]];
    if (filtro && !rutasDelEscenario.some((ruta) => ruta.startsWith(filtro) || filtro.startsWith(ruta))) continue;
    await pagina.evaluate((h) => { location.hash = h; }, escenario.ruta);
    await pagina.waitForTimeout(700);
    await esperarReposo(pagina);
    for await (const paso of escenario.pasos(pagina)) {
      await esperarReposo(pagina);
      yield paso;
    }
  }
}

export function opcion(args, nombre, defecto) {
  const i = args.indexOf(nombre);
  return i >= 0 && args[i + 1] ? args[i + 1] : defecto;
}

export async function abrirNavegador() {
  let chromium;
  try {
    ({ chromium } = await import('playwright-core'));
  } catch {
    console.error('Falta playwright-core: ejecuta npm ci en app/.');
    process.exit(2);
  }
  return chromium.launch(process.env.ARTTRACKER_QA_CHROME
    ? { executablePath: process.env.ARTTRACKER_QA_CHROME }
    : { channel: 'chrome' });
}

// Un sábado o domingo, Cierre del día no tiene tarjetas (nadie trabaja en la
// demo) y los escenarios que lo recorren no encuentran qué marcar. La página
// de prueba vive entonces en el viernes anterior, a la misma hora: la demo se
// arma alrededor de «hoy» y queda igual de rica.
export function diaHabilDePrueba(ahora = new Date()) {
  const dia = ahora.getDay();
  if (dia !== 0 && dia !== 6) return null;
  return new Date(ahora.getTime() - (dia === 6 ? 1 : 2) * 86400000);
}

// Deja la página en ?demo, tema claro, y devuelve el id del primer proyecto.
// Los barridos miden todas las vistas: encienden los módulos opcionales
// (Ajustes › Módulos), que en una instalación nueva nacen apagados. Los datos
// viven en memoria y se descartan al cerrar la página.
export async function encenderModulos(pagina) {
  await pagina.getByRole('button', { name: /^Ajustes/ }).first().click({ timeout: 5000 });
  const dialogo = pagina.locator('dialog[open]').last();
  await dialogo.waitFor({ timeout: 5000 });
  const interruptores = dialogo.getByRole('switch');
  const total = await interruptores.count();
  for (let i = 0; i < total; i += 1) {
    const interruptor = interruptores.nth(i);
    // El Switch de Astryx es un checkbox con role="switch", sin aria-checked:
    // se lee su estado con isChecked (Equipo ya nace encendido).
    if (!await interruptor.isChecked()) await interruptor.click();
  }
  await dialogo.getByRole('button', { name: 'Listo' }).click();
  await pagina.waitForTimeout(300);
}

export async function prepararPagina(pagina, base) {
  const habil = diaHabilDePrueba();
  if (habil) {
    await pagina.clock.install({ time: habil });
    console.log(`Fin de semana: la prueba corre como si fuera ${habil.toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'short' })}.`);
  }
  await pagina.goto(`${base}/?demo`);
  await pagina.evaluate(() => localStorage.setItem('arttracker:tema', 'light'));
  await pagina.goto(`${base}/?demo#/proyectos`);
  await pagina.waitForTimeout(1500);
  await encenderModulos(pagina);
  return pagina.evaluate(() => location.hash.match(/proyectos\/([^/?]+)/)?.[1]);
}
