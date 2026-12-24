// Verbos de los apuntes de trabajo: cada forma ("cerramos", "cierra",
// "cerrado") apunta a su infinitivo y a su tiempo, para que el lector entienda
// la misma idea dicha de muchas maneras.
//
// Tiempos: p presente, f futuro, a pasado, x presente o pasado (cerramos),
// s subjuntivo, i infinitivo, g gerundio, d participio, y primera persona.
export const VB = new Map();
{
  const pon = (w, v, t) => {
    const l = VB.get(w) || [];
    if (!l.some((q) => q.v === v && q.t === t)) l.push({ v, t });
    VB.set(w, l);
  };
  const conj = (inf, tonica, suave = inf.replace(/gar$/, 'gu').replace(/car$/, 'qu').replace(/zar$/, 'c')) => {
    if (suave === inf) suave = '';
    const r = inf.slice(0, -2),
      e = inf.slice(-2),
      k = tonica || r,
      sv = suave || r,
      ks = tonica && suave ? tonica.replace(new RegExp(r.at(-1) + '$'), suave.at(-1)) : tonica || suave || r;
    const T =
      e === 'ar'
        ? {
            p: [k + 'a', k + 'an'],
            x: [r + 'amos'],
            y: [k + 'o'],
            a: [r + 'o', r + 'aron', r + 'aba', r + 'aban', r + 'abamos', sv + 'e'],
            s: [ks + 'e', ks + 'en', sv + 'emos'],
            g: [r + 'ando'],
            d: ['ado', 'ada', 'ados', 'adas'].map((q) => r + q),
          }
        : {
            p: [k + 'e', k + 'en'],
            x: [r + (e === 'er' ? 'emos' : 'imos')],
            y: [k + 'o'],
            a: [r + 'io', r + 'ieron', r + 'ia', r + 'ian', r + 'iamos', r + 'imos', r + 'i'],
            s: [k + 'a', k + 'an', r + 'amos'],
            g: [r + 'iendo'],
            d: ['ido', 'ida', 'idos', 'idas'].map((q) => r + q),
          };
    T.f = ['a', 'an', 'emos', 'ia', 'ian', 'iamos'].map((q) => inf + q);
    T.i = [inf];
    T.yf = [inf + 'e'];
    for (const t in T) for (const w of T[t]) pon(w, inf, t);
  };
  'terminar acabar completar finalizar culminar entregar arrancar iniciar atrasar retrasar demorar alargar prolongar pasar cambiar reprogramar quedar adelantar recortar acortar recuperar ganar necesitar faltar tomar esperar mandar enviar contestar confirmar revisar avisar validar solicitar preguntar llevar armar optar descartar continuar avanzar preocupar peligrar hablar gustar realizar preparar elaborar limpiar procesar redactar diseñar coordinar cargar ajustar actualizar presentar juntar separar analizar levantar ordenar llamar visitar viajar dejar tratar cancelar usar sumar agregar eliminar retirar evaluar gestionar organizar verificar consolidar programar capacitar tomar anotar pensar conversar comentar trabajar retomar mantener volver contar olvidar vencer aceptar alinear quitar restar ampliar aumentar rehacer dividir repartir enfermar ausentar renunciar incorporar calcular estimar agendar copiar traducir digitar transcribir depurar subsanar importar encontrar solucionar ayudar apoyar subir recibir compartir remitir asumir decidir definir concluir imprimir escribir responder correr leer deber depender vender resolver reunir cumplir insistir comenzar perder guardar comunicar informar'
    .split(' ')
    .forEach((v) => conj(v));
  for (const [v, k, s] of [
    ['cerrar', 'cierr'],
    ['empezar', 'empiez', 'empec'],
    ['comenzar', 'comienz', 'comenc'],
    ['postergar', '', 'postergu'],
    ['aplazar', '', 'aplac'],
    ['encargar', '', 'encargu'],
    ['entregar', '', 'entregu'],
    ['reemplazar', '', 'reemplac'],
    ['aprobar', 'aprueb'],
    ['acordar', 'acuerd'],
    ['complicar', '', 'compliqu'],
    ['llegar', '', 'llegu'],
    ['codificar', '', 'codifiqu'],
    ['probar', 'prueb'],
    ['buscar', '', 'busqu'],
    ['sacar', '', 'saqu'],
    ['tocar', '', 'toqu'],
    ['graficar', '', 'grafiqu'],
    ['publicar', '', 'publiqu'],
    ['aplicar', '', 'apliqu'],
    ['alcanzar', '', 'alcanc'],
    ['cruzar', '', 'cruc'],
    ['extender', 'extiend'],
    ['mover', 'muev'],
    ['requerir', 'requier'],
    ['pedir', 'pid'],
    ['devolver', 'devuelv'],
    ['corregir', 'corrig'],
    ['elegir', 'elig'],
    ['seguir', 'sigu'],
    ['resolver', 'resuelv'],
    ['recordar', 'recuerd'],
    ['mostrar', 'muestr'],
    ['almorzar', 'almuerz'],
    ['encontrar', 'encuentr'],
  ])
    conj(v, k, s);
  const irr = {
    hacer:
      'p:hace hacen|x:hacemos|y:hago|a:hizo hicieron hicimos hice hacia|s:haga hagan hagamos|f:hara haran haremos haria|g:haciendo|d:hecho hecha hechos hechas|i:hacer',
    ver: 'p:ve ven|x:vemos|y:veo|a:vio vieron vimos vi|s:vea vean veamos|f:vera veran veremos|g:viendo|d:visto vista|i:ver',
    tener:
      'p:tiene tienen|x:tenemos|y:tengo|a:tuvo tuvieron tuvimos tuve tenia teniamos|s:tenga tengan|f:tendra tendran tendremos|i:tener',
    estar:
      'p:esta estan|x:estamos|y:estoy|a:estuvo estuvieron estuvimos estuve estaba estaban|s:este esten|f:estara estaran|i:estar',
    haber: 'p:hay|a:hubo habia|s:haya|f:habra|i:haber',
    decir: 'p:dice dicen|x:decimos|y:digo|a:dijo dijeron dijimos dije|s:diga digan|f:dira diran|i:decir',
    poder:
      'p:puede pueden|x:podemos|y:puedo|a:pudo pudieron pudimos pude podia|s:pueda puedan|f:podra podran podria podrian podremos|i:poder',
    querer: 'p:quiere quieren|x:queremos|y:quiero|a:quiso quisieron queria|s:quiera|i:querer',
    salir: 'p:sale salen|x:salimos|y:salgo|a:salio salieron|s:salga salgan|f:saldra saldran saldria|i:salir',
    ir: 'p:va van|x:vamos|y:voy|a:fue fueron fuimos iba iban|s:vaya vayan|g:yendo|i:ir|f:ira iran|yf:ire',
    ser: 'p:es son|x:somos|a:era eran|s:sea sean|f:sera seran seria serian|i:ser',
    perder: 'p:pierde pierden|y:pierdo',
    dar: 'p:da dan|x:damos|y:doy|a:dio dieron dimos di|s:de den|f:dara daran|i:dar',
    traer: 'p:trae traen|a:trajo trajeron|i:traer|s:traiga',
    poner: 'p:pone ponen|y:pongo|a:puso pusieron pusimos|s:ponga|i:poner',
    caer: 'p:cae caen|a:cayo cayeron|i:caer',
    creer: 'p:cree creen|x:creemos|y:creo|i:creer',
    parecer: 'p:parece parecen|a:parecio|i:parecer',
    venir: 'p:viene vienen|a:vino|s:venga|i:venir',
    sugerir: 'p:sugiere|a:sugirio sugirieron|i:sugerir',
    pedir: 'a:pidio pidieron|g:pidiendo|p:pide piden|y:pido',
    corregir: 'a:corrigio corrigieron|g:corrigiendo|s:corrija corrijan|y:corrijo',
    seguir: 'a:siguio siguieron|p:sigue siguen|y:sigo|g:siguiendo|s:siga sigan',
    escribir: 'd:escrito',
    mover: 'p:mueve mueven',
    mantener: 'p:mantiene mantienen|a:mantuvo mantuvieron|f:mantendra',
    volver: 'p:vuelve vuelven|a:volvi volvio volvimos|d:vuelto',
    posponer: 'p:pospone posponen|a:pospuso pospusimos pospuse pospusieron|y:pospongo|i:posponer|x:posponemos',
    detener: 'p:detiene|a:detuvo',
  };
  for (const v in irr)
    for (const g of irr[v].split('|')) {
      const [t, l] = g.split(':');
      for (const w of l.split(' ')) pon(w, v, t);
    }
  // "Venció ayer" o "está vencida" no dicen que se terminó: solo "vence el 22" da una fecha.
  for (const [w, l] of VB) if (l.some((q) => q.v === 'vencer')) VB.set(w, l.filter((q) => q.v !== 'vencer' || /[pfi]/.test(q.t)));
  VB.delete('correo');
  VB.set('este', []);
  VB.set('junto', []);
  VB.delete('de');
  VB.set('di', [{ v: 'dar', t: 'a' }]);
  for (const w of [
    'pregunta',
    'consulta',
    'llamada',
    'llamadas',
    'ayuda',
    'compra',
    'nota',
    'notas',
    'entrega',
    'entregas',
    'muestra',
    'prueba',
    'pruebas',
    'trabajo',
    'cambio',
    'uso',
    'paso',
    'falta',
    'vista',
    'presenta',
    'carga',
    'busca',
    'marca',
    'regla',
    'pase',
    'hecho',
    'corte',
    'cruce',
    'cruces',
    'inicio',
    'cierre',
    'avance',
    'avances',
    'termino',
    'retiro',
    'envio',
    'correccion',
    'visita',
    'cuenta',
    'orden',
    'proceso',
    'diseño',
    'completo',
    'peligro',
    'gusto',
    'trato',
    'resto',
    'aumento',
    'acuerdo',
    'encuentro',
    'limpio',
    'valido',
    'atraso',
    'retraso',
    'adelanto',
  ]) {
    const l = VB.get(w);
    if (l)
      VB.set(
        w,
        l.map((q) => ({ ...q, n: 1 })),
      );
  }
}
const CLIT = /^([a-zñ]{2,}(?:ar|er|ir|ando|iendo))((?:me|te|se|nos|le|les|lo|la|los|las){1,2})$/;
// "atrasarse", "mandarme": infinitivo conocido con su pronombre.
export const conPronombre = (w) => VB.has(w.match(CLIT)?.[1]);
export const formas = (w) => {
  let l = VB.get(w);
  if (l) return l;
  const m = w.match(CLIT);
  if (m && (l = VB.get(m[1]))) return l;
  if (/^[a-zñ]{2,}(?:ar|er|ir)$/.test(w) && !NOINF.has(w)) return [{ v: w, t: 'i' }];
  if (m && /(ar|er|ir)$/.test(m[1]) && !NOINF.has(m[1])) return [{ v: m[1], t: 'i' }];
  return [];
};
const NOINF = new Set(
  'folder master poster server partner newsletter power cluster router buffer container order filter tracker ticker sticker flyer banner planner scanner ayer lugar mujer taller primer tercer cualquier par bar mar alquiler caracter ser poder titular particular similar regular auxiliar escolar familiar preliminar celular pilar hogar militar popular solar azar dolar altar nuclear angular'.split(
    ' ',
  ),
);
// Familias de verbos según lo que hacen con el plan.
export const GR = {
  fin: 'terminar acabar cerrar completar finalizar culminar concluir entregar salir vencer',
  ini: 'empezar iniciar arrancar comenzar',
  mas: 'posponer ampliar aumentar atrasar retrasar demorar postergar aplazar alargar prolongar extender perder',
  mov: 'dejar programar agendar calcular mantener mover pasar cambiar reprogramar quedar ir correr ser caer',
  menos: 'quitar restar adelantar recortar acortar recuperar ganar',
  nec: 'necesitar requerir pedir faltar tomar querer',
  com: 'mandar enviar responder contestar confirmar aprobar pasar compartir entregar dar revisar devolver avisar validar remitir decir',
  ped: 'pedir solicitar preguntar escribir insistir recordar',
  quieto:
    'estar tener decir hablar querer poder gustar seguir avanzar ir ser haber necesitar faltar pedir creer parecer depender pensar ayudar apoyar comentar conversar venir caer importar quedar preocupar sugerir encontrar recibir tratar llegar continuar viajar avisar contar mantener volver olvidar detener reunir cancelar enfermar ausentar',
};
for (const k in GR) GR[k] = new Set(GR[k].split(' '));
