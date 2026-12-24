// El plan de un proyecto con los cambios que dice una nota. No toca los datos:
// recibe el plan plano (desde-datos.js) y lo que leyó el lector, y devuelve
// otro plan con las barras corridas y, en cada actividad, qué frase la cambió.
//
// Al mover el fin de una actividad se corre lo que viene después: si el plan
// tiene dependencias, lo que depende de ella; si no tiene ninguna, lo que
// empieza cuando ella termina. Si se adelanta, solo la sigue lo que venía
// pegado y no está pactado con el cliente. Un paso (micro) empuja a los pasos
// que le siguen y, si ya no cabe, alarga su macro.
//
// La nota puede decir otra cosa: "y lo que sigue se adelanta igual" lleva lo que
// depende de ella, también las entregas; "todo lo que sigue", lo que termina
// después aunque no dependa; "lo que sigue se mantiene" no mueve nada más. Con su
// propia cuenta ("lo que sigue se adelanta 7 días", "las demás se atrasan un día
// menos el informe") cada una se corre eso desde su fecha del plan.
import { crearCalendario, diasDeSemana, pasoDesde, pasoHasta } from './dias.js';

// Lo abierto que ya venció, sin repetir los pasos de una actividad vencida.
export function vencidasDe(plan, hoy, menos = []) {
  const suya = (t) => t.madre ?? t.id;
  const fuera = new Set(menos.map((id) => { const t = plan.t.find((y) => y.id === id); return t ? suya(t) : id; }));
  const vencida = (t) => !t.hecho && !t.conHora && t.b < hoy;
  return plan.t.filter((t) => vencida(t) && !fuera.has(suya(t)) && !(t.madre && plan.t.some((m) => m.id === t.madre && vencida(m))));
}

export function crearPlan({ hoy, esHabil }) {
  const { mas, dif, sig } = crearCalendario(esHabil);

  function conCambios(base, dichas) {
    // `mirando`: se enseña cómo quedaría con la opción marcada, por confirmar.
    const lecturas = dichas.map((x) => (x.op.o === 'duda' && x.op.mirando ? { ...x, op: { ...x.op.c, porConfirmar: true } } : x));
    const copia = (x) => ({ ...x, h: [] });
    const s = {
      ...base,
      t: base.t.map((t) => ({ ...copia(t), a0: t.a, b0: t.b, r0: t.r, rs0: t.rs ?? [t.r].filter(Boolean) })),
      e: base.e.map((e) => ({ ...copia(e), v0: e.v })),
      p: base.p.map((e) => ({ ...copia(e), v0: e.v })),
      // Lo que dejaron por hacer otras notas (casillas.js).
      notas: (base.notas ?? []).map((e) => ({ ...copia(e), v0: e.v })),
      d: [],
    };
    // Qué hace lo que sigue a cada cambio, si la nota lo dice.
    const dicho = new Map();
    lecturas.forEach(({ op }, n) => {
      if (op.o !== 'siguen') return;
      const de = new Set([op.t, ...(op.de ?? [])]);
      const v = op.k ? 'quedan' : op.v === 'igual' && op.todo ? 'todo' : op.v;
      for (let i = n - 1; i >= 0; i -= 1) {
        const antes = lecturas[i].op;
        if (antes.o === 'siguen' || !(op.v === 'todos' ? antes.t : de.has(antes.t))) continue;
        dicho.set(i, v);
        if (op.v !== 'todos') de.delete(antes.t);
      }
    });
    const seLleva = (n) => ['igual', 'todo'].includes(dicho.get(n));
    const conDependencias = s.t.some((t) => t.tras);
    // Lo que depende de `t`, directo o por otra: también si depende uno de sus pasos.
    const deCual = new Map(s.t.map((t) => [t.id, t.madre && s.t.some((x) => x.id === t.madre) ? t.madre : t.id]));
    const dependen = (t) => {
      const salida = new Set();
      for (const cola = [deCual.get(t.id)]; cola.length;) {
        const x = cola.shift();
        for (const y of s.t) {
          const suya = deCual.get(y.id);
          if (!y.tras || deCual.get(y.tras) !== x || suya === x || salida.has(suya)) continue;
          salida.add(suya);
          cola.push(suya);
        }
      }
      salida.delete(deCual.get(t.id));
      return s.t.filter((y) => salida.has(y.id) && !y.hecho && !y.conHora);
    };
    const posteriores = (t) => s.t.filter((y) => !y.madre && y !== t && y.id !== t.madre && !y.hecho && !y.conHora && y.b > t.b);
    const loQueSigue = (t, todo) => { const suyas = todo || !conDependencias ? [] : dependen(t); return suyas.length ? suyas : posteriores(t); };
    // Lo que la nota mueve por su nombre: dice cuánto en total, y lo que otra la
    // arrastre no se suma.
    const nombradas = new Set(lecturas.filter(({ op }) => ['fin', 'mover', 'ini', 'hecho'].includes(op.o)).map(({ op }) => deCual.get(op.t)));
    const conSuCuenta = new Map(lecturas.flatMap(({ op }, n) => (op.o === 'mover' && op.k ? [[op.t, n]] : [])));
    const arrastrado = new Map();
    const pasosDe = (t) => s.t.filter((x) => x.madre === t.id && !x.hecho);
    // "…pasa al 27, menos la supervisión": no la arrastra.
    const seQueda = (y, n) => Boolean(lecturas[n]?.op.menos?.some((id) => deCual.get(id) === deCual.get(y.id)));

    // Si la nota dice el inicio y el final de una actividad y no se corre entera.
    const finDe = (o) => lecturas.find(({ op }) => op.o === 'fin' && op.t === o.t && !op.dura)?.op;
    const conSusDosFechas = (o) => {
      const fin = finDe(o);
      const antes = base.t.find((x) => x.id === o.t);
      // Una de un día pasa a durar varios, si caben: una micro toma hasta cuatro.
      const caben = !antes.unDia || (fin?.v > o.v && (antes.kind !== 'micro' || diasDeSemana(o.v, fin.v) <= 4));
      return Boolean(fin && fin.v >= o.v && (o.v > hoy || o.rango) && caben && dif(antes.a, o.v) !== dif(antes.b, fin.v));
    };

    // Lo que viene después de `t` en el orden del plan, antes de moverla.
    const siguientes = (t, k, n) => {
      if (dicho.get(n) === 'quedan') return [];
      if (seLleva(n)) return loQueSigue(t, dicho.get(n) === 'todo').filter((y) => !seQueda(y, n));
      const directas = (x) => s.t.filter((y) => y !== t && y.madre !== x.id && y.id !== x.madre && (conDependencias
        ? y.tras === x.id
        : !x.madre && !y.madre && !y.conHora && y.a > x.b));
      const salida = [];
      for (const cola = [t]; cola.length;) {
        const x = cola.shift();
        for (const y of directas(x)) {
          if (salida.includes(y) || seQueda(y, n) || (k < 0 && (y.fija || dif(x.b, y.a) > 1))) continue;
          salida.push(y);
          cola.push(y);
        }
      }
      return salida;
    };
    // Los pasos del final de una macro van juntos hasta su cierre ("Borrador",
    // "Revisión", "Entrega final"); un avance de mitad de camino se queda.
    const pasosFinales = (t, k) => {
      const abiertos = pasosDe(t).sort((x, y) => y.b - x.b);
      let borde = t.b;
      const salida = [];
      for (const x of abiertos) {
        if (dif(x.b, borde) > 1 && x.b <= mas(t.b, Math.min(0, k))) break;
        salida.push(x);
        borde = Math.min(borde, x.a);
      }
      return salida;
    };
    const conMovimiento = (t, n, por, mover) => {
      const de = { a: t.a, b: t.b };
      mover(t);
      if (t.a !== de.a || t.b !== de.b) t.h.push({ n, de, a: { a: t.a, b: t.b }, por });
    };
    const esPaso = (t) => Boolean(t.madre) || t.kind === 'micro';
    const lleva = (t, k, n, por, { desde = false } = {}) => {
      if (t.hecho || !k) return;
      if (por) {
        const suya = conSuCuenta.get(t.id);
        if (suya < n) return;
        if (suya > n) arrastrado.set(t.id, (arrastrado.get(t.id) ?? 0) + k);
      }
      conMovimiento(t, n, por, () => {
        t.a = mas(t.a, k);
        t.b = t.unDia ? t.a : Math.max(t.a, mas(t.b, k));
        // Un paso termina el día dicho aunque haya un feriado en medio.
        if (!esPaso(t) || t.unDia) return;
        const dias = Math.max(1, diasDeSemana(t.a0, t.b0));
        if (desde) t.b = pasoDesde(t.a, dias, esHabil);
        else t.a = pasoHasta(t.b, dias, esHabil).a;
      });
    };
    const llevaConPasos = (t, k, n, por) => {
      const pasos = pasosDe(t);
      lleva(t, k, n, por);
      for (const x of pasos) lleva(x, k, n, por);
    };

    // "Todo se corre una semana" mueve lo que falta: lo empezado conserva su
    // inicio, y lo vencido, su fecha (se pregunta aparte; ver vencidasDe).
    const llevaLoQueFalta = (y, k, n) => {
      if (y.b < hoy) return;
      // Adelantar no deja nada en días que ya pasaron.
      const faltan = pasosDe(y).filter((x) => x.b >= hoy);
      const pasos = faltan.filter((x) => k > 0 || mas(x.a, k) >= hoy);
      // La actividad no termina antes que un paso que se queda en su día.
      const quedan = faltan.filter((x) => !pasos.includes(x)).map((x) => x.b);
      if (k < 0 && (y.a >= hoy || y.unDia || esPaso(y)) && mas(y.a, k) < hoy) return;
      if (y.a >= hoy || y.unDia || esPaso(y)) lleva(y, k, n, null);
      else conMovimiento(y, n, null, () => { y.b = Math.max(y.a, hoy, mas(y.b, k), ...quedan); });
      for (const x of pasos) lleva(x, k, n, null);
    };

    // Lo que va a la par y termina después cambia su cierre, no su inicio; con
    // `borde`, hasta dónde llegaba la que se movió.
    const llevaDesde = (y, k, n, por, borde) => {
      if (y.a >= borde || !seLleva(n)) { llevaConPasos(y, k, n, por); return; }
      const pasos = pasosDe(y).filter((x) => x.a >= borde);
      conMovimiento(y, n, por, () => { y.b = Math.max(y.a, mas(y.b, k)); });
      for (const x of pasos) lleva(x, k, n, por);
    };

    // Corre `t` k días hábiles y con ella lo que sigue. `entera`: también su
    // inicio. Un paso se corre entero, dura lo que dura, salvo que la nota diga
    // cuántos días toma (`dura`).
    const correr = (t, k, n, { entera = false, dura = false } = {}) => {
      if (!k) return;
      const despues = siguientes(t, k, n);
      const borde = t.b;
      if (t.madre) {
        const hermanos = k > 0 ? s.t.filter((x) => x.madre === t.madre && x !== t && !x.hecho && x.a >= t.b) : [];
        // Los días libres antes del paso que sigue absorben el atraso.
        const libres = hermanos.length ? Math.max(0, dif(t.b, Math.min(...hermanos.map((x) => x.a))) - 1) : 0;
        if (dura) conMovimiento(t, n, null, () => { t.b = Math.max(t.a, mas(t.b, k)); });
        else lleva(t, k, n, null, { desde: entera });
        for (const x of hermanos) lleva(x, Math.max(0, k - libres), n, t.id);
        for (const x of despues) if (!hermanos.includes(x)) llevaConPasos(x, x.tras === t.id || k < 0 ? k : Math.max(0, k - libres), n, t.id);
        const macro = s.t.find((x) => x.id === t.madre);
        const fin = macro ? Math.max(t.b, ...pasosDe(macro).map((x) => x.b)) : t.b;
        if (macro && !macro.hecho && fin > macro.b) {
          const extra = dif(macro.b, fin);
          const tras = siguientes(macro, extra, n).filter((x) => !despues.includes(x));
          conMovimiento(macro, n, t.id, () => { macro.b = fin; });
          for (const x of tras) llevaConPasos(x, extra, n, macro.id);
        }
      } else {
        const pasos = entera ? pasosDe(t) : pasosFinales(t, k);
        // Una micro sin macro también es un paso: se corre entera.
        if (esPaso(t) && !dura) lleva(t, k, n, null, { desde: entera });
        else conMovimiento(t, n, null, () => {
          const inicio = mas(t.a, k);
          if (entera || (t.unDia && !dura)) t.a = inicio;
          t.b = t.unDia && !dura ? t.a : mas(t.b, k);
          // Terminaría antes de empezar: se corre completa, con su duración.
          if (t.b < t.a) t.a = Math.min(t.b, inicio);
        });
        // Un paso no se adelanta a antes de que empiece su actividad.
        for (const x of pasos) lleva(x, x.a >= t.a ? Math.max(k, -dif(t.a, x.a)) : k, n, t.id);
        for (const x of despues) llevaDesde(x, k, n, t.id, borde);
      }
    };

    lecturas.forEach(({ op: o }, n) => {
      const t = o.t ? s.t.find((x) => x.id === o.t) : null;
      const suelto = o.id ? [...s.e, ...s.p, ...s.notas].find((x) => x.id === o.id) : null;
      const abierta = t && !t.hecho;
      if (o.o === 'fin' && abierta) { t.abierta = null; t.hora = o.hora ?? null; correr(t, dif(t.b, o.v), n, { dura: Boolean(o.dura) }); }
      else if (o.o === 'mover' && abierta) correr(t, o.k - (arrastrado.get(t.id) ?? 0), n);
      else if (o.o === 'siguen' && o.k) {
        if (o.porConfirmar && t) t.porConfirmar = true;
        const fuera = new Set((o.menos ?? []).flatMap((id) => { const x = s.t.find((y) => y.id === id); return x ? [deCual.get(id), ...(o.conLoQueSigue ? loQueSigue(x).map((y) => y.id) : [])] : []; }));
        const cuales = o.v === 'todos' ? s.t.filter((y) => deCual.get(y.id) === y.id && !y.hecho && !y.conHora) : t ? loQueSigue(t, o.todo) : [];
        for (const y of cuales) {
          if (nombradas.has(y.id) || fuera.has(y.id)) continue;
          if (o.v === 'todos') llevaLoQueFalta(y, o.k, n);
          else llevaConPasos(y, o.k, n, t.id);
        }
      }
      // Lo vencido, cuando se confirma que también se mueve.
      else if (o.o === 'vencidas') {
        for (const y of s.t.filter((x) => o.cuales.includes(x.id))) {
          if (o.porConfirmar) { y.porConfirmar = true; y.h.push({ n }); }
          llevaConPasos(y, o.k, n, null);
        }
      }
      // "Va del 4 al 20": cambian su inicio y su final. Los pasos que quedarían
      // antes del nuevo inicio se corren hasta él.
      else if (o.o === 'ini' && abierta && conSusDosFechas(o)) {
        const fin = finDe(o).v;
        t.abierta = null;
        correr(t, dif(t.b, fin), n);
        conMovimiento(t, n, null, () => { t.a = o.v; t.b = Math.max(t.a, fin); t.unDia = t.a === t.b; });
        for (const x of pasosDe(t)) if (x.a < t.a) lleva(x, dif(x.a, t.a), n, t.id);
      } else if (o.o === 'ini' && abierta) {
        if (o.v > hoy || o.rango) correr(t, dif(t.a, o.v), n, { entera: true });
        else {
          // Ya empezó: si fue antes de lo previsto se adelanta su inicio y nada más.
          t.empezo = true;
          if (t.a > o.v && !t.unDia) conMovimiento(t, n, null, () => { t.a = o.v; });
          else t.h.push({ n });
        }
      } else if (o.o === 'hecho' && t) {
        // Terminó antes o después de lo previsto: lo que sigue se corre esos
        // días solo si la nota lo dice.
        const k = abierta && seLleva(n) ? o.k ?? dif(t.b, o.v ?? hoy) : 0;
        if (k) for (const y of siguientes(t, k, n)) llevaDesde(y, k, n, t.id, t.b);
        t.hecho = o.v ?? hoy;
        t.h.push({ n, hecho: true });
      } else if (o.o === 'abierta' && abierta) { t.abierta = o.q; t.h.push({ n }); }
      else if (o.o === 'enespera' && abierta) { t.espera = { de: o.de, q: o.q, v: o.v ?? null }; t.h.push({ n }); }
      else if (o.o === 'quiza' && t) { t.quiza = o.c === 'ini' ? null : (o.v ?? mas(t.b, o.k)); t.h.push({ n }); }
      else if (o.o === 'cierra' && suelto) { suelto.h.push({ n }); if (!o.porConfirmar) suelto.fin = hoy; }
      else if (o.o === 'duda' && o.c.o === 'cierra') { if (suelto) { suelto.porConfirmar = true; suelto.h.push({ n }); } }
      // Una frase que no se entendió, dejada como comentario, no toca el plan.
      else if (o.o === 'duda' && ['comentario', 'otra-fecha'].includes(o.c.o)) t.h.push({ n });
      // Falta confirmarlo: se ve hasta dónde llegaría y nada se corre.
      else if (o.o === 'duda' && t) { t.quiza = o.c.o === 'fin' ? o.c.v : o.c.o === 'mover' ? mas(t.b, o.c.k) : null; t.porConfirmar = true; t.h.push({ n }); }
      else if (o.o === 'resp' && t) {
        const quien = [].concat(o.r).filter(Boolean);
        t.h.push({ n, r: [t.r, quien[0] ?? null] });
        t.r = quien[0] ?? null;
        t.rs = quien;
      } else if ((o.o === 'riesgo' || o.o === 'sinriesgo') && t) { t.riesgo = o.o === 'riesgo'; t.h.push({ n }); }
      else if (o.o === 'sobre' && t) t.h.push({ n });
      else if (o.o === 'espera') s.e.push({ id: o.id, de: o.de, n: o.q, v: o.v ?? null, hora: o.hora ?? null, a: hoy, nueva: true, h: [{ n }] });
      else if (o.o === 'pend' || (o.o === 'duda' && o.c.o === 'pend')) {
        const p = o.c ?? o;
        const rs = [].concat(p.r).filter(Boolean);
        s.p.push({ id: p.id, r: rs[0] ?? null, rs, n: p.q, v: p.v ?? null, hora: p.hora ?? null, a: hoy, nueva: true, ...(o.c ? { porConfirmar: true } : {}), h: [{ n }] });
      } else if (o.o === 'dec') s.d.push({ id: o.id, n: o.q, a: hoy, nueva: true, h: [{ n }] });
      else if ((o.o === 'llego' || o.o === 'hechop') && suelto) {
        suelto.fin = hoy;
        suelto.h.push({ n });
        // Llegó lo que tenía parada a una actividad: ya puede seguir.
        const parada = s.t.find((x) => `espera:${x.id}` === suelto.id);
        if (parada) parada.espera = null;
      }
      else if ((o.o === 'cambia' || o.o === 'sigue') && suelto) { suelto.h.push({ n }); if (o.v) suelto.v = o.v; if (o.hora) suelto.hora = o.hora; }
    });
    return s;
  }

  return { conCambios, mas, dif, sig };
}
