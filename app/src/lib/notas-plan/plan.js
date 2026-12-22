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
// La nota puede decir otra cosa: "y lo que sigue se adelanta igual" lleva todo
// lo que termina después, también las entregas; "lo que sigue se mantiene" no
// mueve nada más.
import { crearCalendario } from './dias.js';

export function crearPlan({ hoy, esHabil }) {
  const { mas, dif, sig } = crearCalendario(esHabil);

  function conCambios(base, lecturas) {
    const copia = (x) => ({ ...x, h: [] });
    const s = {
      ...base,
      t: base.t.map((t) => ({ ...copia(t), a0: t.a, b0: t.b, r0: t.r, rs0: t.rs ?? [t.r].filter(Boolean) })),
      e: base.e.map((e) => ({ ...copia(e), v0: e.v })),
      p: base.p.map((e) => ({ ...copia(e), v0: e.v })),
      d: [],
    };
    // Qué hace lo que sigue a cada cambio, si la nota lo dice.
    const dicho = new Map();
    lecturas.forEach(({ op }, n) => {
      if (op.o !== 'siguen') return;
      for (let i = n - 1; i >= 0; i -= 1) if (lecturas[i].op.t === op.t && lecturas[i].op.o !== 'siguen') { dicho.set(i, op.v); return; }
    });
    const conDependencias = s.t.some((t) => t.tras);
    const pasosDe = (t) => s.t.filter((x) => x.madre === t.id && !x.hecho);

    // Lo que viene después de `t` en el orden del plan, antes de moverla.
    const siguientes = (t, k, n) => {
      if (dicho.get(n) === 'quedan') return [];
      if (dicho.get(n) === 'igual') return s.t.filter((y) => !y.madre && y !== t && y.id !== t.madre && !y.hecho && !y.conHora && y.b > t.b);
      const directas = (x) => s.t.filter((y) => y !== t && y.madre !== x.id && y.id !== x.madre && (conDependencias
        ? y.tras === x.id
        : !x.madre && !y.madre && !y.conHora && y.a > x.b));
      const salida = [];
      for (const cola = [t]; cola.length;) {
        const x = cola.shift();
        for (const y of directas(x)) {
          if (salida.includes(y) || (k < 0 && (y.fija || dif(x.b, y.a) > 1))) continue;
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
    const lleva = (t, k, n, por) => {
      if (t.hecho) return;
      conMovimiento(t, n, por, () => {
        t.a = mas(t.a, k);
        t.b = t.unDia ? t.a : Math.max(t.a, mas(t.b, k));
      });
    };
    const llevaConPasos = (t, k, n, por) => {
      const pasos = pasosDe(t);
      lleva(t, k, n, por);
      for (const x of pasos) lleva(x, k, n, por);
    };

    // Lo que va a la par y termina después cambia su cierre, no su inicio; con
    // `borde`, hasta dónde llegaba la que se movió.
    const llevaDesde = (y, k, n, por, borde) => {
      if (y.a >= borde || dicho.get(n) !== 'igual') { llevaConPasos(y, k, n, por); return; }
      const pasos = pasosDe(y).filter((x) => x.a >= borde);
      conMovimiento(y, n, por, () => { y.b = Math.max(y.a, mas(y.b, k)); });
      for (const x of pasos) lleva(x, k, n, por);
    };

    // Corre `t` k días hábiles y con ella lo que sigue. `entera`: también su
    // inicio. Un paso siempre se corre entero: dura lo que dura.
    const correr = (t, k, n, entera = false) => {
      if (!k) return;
      const despues = siguientes(t, k, n);
      const borde = t.b;
      if (t.madre) {
        const hermanos = k > 0 ? s.t.filter((x) => x.madre === t.madre && x !== t && !x.hecho && x.a >= t.b && !despues.includes(x)) : [];
        lleva(t, k, n, null);
        for (const x of hermanos) lleva(x, k, n, t.id);
        for (const x of despues) llevaConPasos(x, k, n, t.id);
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
        conMovimiento(t, n, null, () => {
          const inicio = mas(t.a, k);
          if (entera || t.unDia) t.a = inicio;
          t.b = t.unDia ? t.a : mas(t.b, k);
          // Terminaría antes de empezar: se corre completa, con su duración.
          if (t.b < t.a) t.a = Math.min(t.b, inicio);
        });
        for (const x of pasos) lleva(x, k, n, t.id);
        for (const x of despues) llevaDesde(x, k, n, t.id, borde);
      }
    };

    lecturas.forEach(({ op: o }, n) => {
      const t = o.t ? s.t.find((x) => x.id === o.t) : null;
      const suelto = o.id ? [...s.e, ...s.p].find((x) => x.id === o.id) : null;
      const abierta = t && !t.hecho;
      if (o.o === 'fin' && abierta) { t.abierta = null; correr(t, dif(t.b, o.v), n); }
      else if (o.o === 'mover' && abierta) correr(t, o.k, n);
      else if (o.o === 'ini' && abierta) {
        if (o.v > hoy) correr(t, dif(t.a, o.v), n, true);
        else {
          // Ya empezó: si fue antes de lo previsto se adelanta su inicio y nada más.
          t.empezo = true;
          if (t.a > o.v && !t.unDia) conMovimiento(t, n, null, () => { t.a = o.v; });
          else t.h.push({ n });
        }
      } else if (o.o === 'hecho' && t) {
        // Terminó antes o después de lo previsto: lo que sigue se corre esos
        // días solo si la nota lo dice.
        const k = abierta && dicho.get(n) === 'igual' ? o.k ?? dif(t.b, o.v ?? hoy) : 0;
        if (k) for (const y of siguientes(t, k, n)) llevaDesde(y, k, n, t.id, t.b);
        t.hecho = o.v ?? hoy;
        t.h.push({ n, hecho: true });
      } else if (o.o === 'abierta' && abierta) { t.abierta = o.q; t.h.push({ n }); }
      else if (o.o === 'quiza' && t) { t.quiza = o.c === 'ini' ? null : (o.v ?? mas(t.b, o.k)); t.h.push({ n }); }
      // Falta confirmarlo: se ve hasta dónde llegaría y nada se corre.
      else if (o.o === 'duda' && t) { t.quiza = o.c.o === 'fin' ? o.c.v : o.c.o === 'mover' ? mas(t.b, o.c.k) : null; t.porConfirmar = true; t.h.push({ n }); }
      else if (o.o === 'resp' && t) {
        const quien = [].concat(o.r).filter(Boolean);
        t.h.push({ n, r: [t.r, quien[0] ?? null] });
        t.r = quien[0] ?? null;
        t.rs = quien;
      } else if ((o.o === 'riesgo' || o.o === 'sinriesgo') && t) { t.riesgo = o.o === 'riesgo'; t.h.push({ n }); }
      else if (o.o === 'sobre' && t) t.h.push({ n });
      else if (o.o === 'espera') s.e.push({ id: o.id, de: o.de, n: o.q, v: o.v ?? null, a: hoy, nueva: true, h: [{ n }] });
      else if (o.o === 'pend') {
        const rs = [].concat(o.r).filter(Boolean);
        s.p.push({ id: o.id, r: rs[0] ?? null, rs, n: o.q, v: o.v ?? null, a: hoy, nueva: true, h: [{ n }] });
      } else if (o.o === 'dec') s.d.push({ id: o.id, n: o.q, a: hoy, nueva: true, h: [{ n }] });
      else if ((o.o === 'llego' || o.o === 'hechop') && suelto) { suelto.fin = hoy; suelto.h.push({ n }); }
      else if ((o.o === 'cambia' || o.o === 'sigue') && suelto) { suelto.h.push({ n }); if (o.v) suelto.v = o.v; }
    });
    return s;
  }

  return { conCambios, mas, dif, sig };
}
