// Un PDF hecho de texto, rectángulos, líneas y rombos, sin dependencias. El mismo
// dibujo se ve en pantalla (modules/proyectos/DescargarCronograma.jsx) y sale en el archivo.
//
// Una hoja es { ancho, alto, elementos } en puntos, con el origen arriba a la
// izquierda. Elementos:
//   { tipo: 'texto', x, y, texto, tamano, negrita?, color, alinea?: 'fin' } (y: línea base)
//   { tipo: 'rect', x, y, ancho, alto, relleno?, borde? }
//   { tipo: 'linea', x1, y1, x2, y2, color }
//   { tipo: 'rombo', x, y, lado, relleno } (x, y: centro)
//
// Las letras son las de Helvetica, que todo lector de PDF trae: por eso aquí
// están sus anchos (de los caracteres 32 a 126 y 160 a 255), para saber cuánto
// ocupa un texto antes de dibujarlo.
const deTexto = (t) => t.split(' ').map(Number);
const ANCHOS = {
  normal: [deTexto('278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584'), deTexto('278 333 556 556 556 556 260 556 333 737 370 556 584 333 737 333 400 584 333 333 333 556 537 278 333 333 365 556 834 834 834 611 667 667 667 667 667 667 1000 722 667 667 667 667 278 278 278 278 722 722 778 778 778 778 778 584 778 722 722 722 722 667 667 611 556 556 556 556 556 556 889 500 556 556 556 556 278 278 278 278 556 556 556 556 556 556 556 584 611 556 556 556 556 500 556 500')],
  negrita: [deTexto('278 333 474 556 556 889 722 238 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 333 333 584 584 584 611 975 722 722 722 722 667 611 778 722 278 556 722 611 833 722 778 667 778 722 667 611 722 667 944 667 667 611 333 278 333 584 556 333 556 611 556 611 556 333 611 611 278 278 556 278 889 611 611 611 611 389 556 333 611 556 778 556 556 500 389 280 389 584'), deTexto('278 333 556 556 556 556 280 556 333 737 370 556 584 333 737 333 400 584 333 333 333 611 556 278 333 333 365 556 834 834 834 611 722 722 722 722 722 722 1000 722 667 667 667 667 278 278 278 278 722 722 778 778 778 778 778 584 778 722 722 722 722 667 667 611 556 556 556 556 556 556 889 556 556 556 556 556 278 278 278 278 611 611 611 611 611 611 611 584 611 611 611 611 611 556 611 556')],
};

// Lo que la letra del PDF no tiene se cambia por lo más parecido o se quita.
const PARECIDOS = { '“': '"', '”': '"', '‘': "'", '’': "'", '–': '-', '—': '-', '…': '...', '•': '-', '\u00a0': ' ', '\t': ' ', '\n': ' ' };
const enFuente = (c) => (c >= ' ' && c <= '~') || (c >= '\u00a1' && c <= '\u00ff');
export function textoDePdf(valor) {
  return [...String(valor ?? '').normalize('NFC')]
    .map((c) => PARECIDOS[c] ?? (enFuente(c) ? c : c.normalize('NFD')[0]))
    .filter(enFuente).join('').replace(/ +/g, ' ').trim();
}

export function anchoDeTexto(valor, tamano, negrita = false) {
  const [bajos, altos] = ANCHOS[negrita ? 'negrita' : 'normal'];
  let suma = 0;
  for (const c of valor) {
    const n = c.charCodeAt(0);
    suma += (n >= 160 ? altos[n - 160] : bajos[n - 32]) ?? 556;
  }
  return (suma * tamano) / 1000;
}

// Parte un texto en renglones que caben en `ancho`; una palabra más larga se corta.
export function enRenglones(valor, ancho, tamano, negrita = false) {
  const cabe = (t) => anchoDeTexto(t, tamano, negrita) <= ancho;
  const renglones = [];
  let actual = '';
  for (let palabra of textoDePdf(valor).split(' ')) {
    if (actual && cabe(`${actual} ${palabra}`)) { actual = `${actual} ${palabra}`; continue; }
    if (actual) renglones.push(actual);
    while (!cabe(palabra)) {
      let n = palabra.length - 1;
      while (n > 1 && !cabe(palabra.slice(0, n))) n -= 1;
      renglones.push(palabra.slice(0, n));
      palabra = palabra.slice(n);
    }
    actual = palabra;
  }
  if (actual) renglones.push(actual);
  return renglones;
}

const num = (n) => String(Math.round(n * 100) / 100);
const rgb = (hex) => [1, 3, 5].map((i) => num(parseInt(hex.slice(i, i + 2), 16) / 255)).join(' ');
const cadena = (t) => `(${t.replace(/[\\()]/g, '\\$&')})`;

function contenido({ alto, elementos }) {
  const y = (v) => num(alto - v);
  return elementos.map((e) => {
    if (e.tipo === 'texto') {
      const t = textoDePdf(e.texto);
      const x = e.alinea === 'fin' ? e.x - anchoDeTexto(t, e.tamano, e.negrita) : e.x;
      return `BT ${rgb(e.color)} rg /${e.negrita ? 'F2' : 'F1'} ${num(e.tamano)} Tf ${num(x)} ${y(e.y)} Td ${cadena(t)} Tj ET`;
    }
    if (e.tipo === 'linea') return `${rgb(e.color)} RG 0.6 w ${num(e.x1)} ${y(e.y1)} m ${num(e.x2)} ${y(e.y2)} l S`;
    if (e.tipo === 'rombo') {
      const m = e.lado / 2;
      return `${rgb(e.relleno)} rg ${num(e.x)} ${y(e.y - m)} m ${num(e.x + m)} ${y(e.y)} l ${num(e.x)} ${y(e.y + m)} l ${num(e.x - m)} ${y(e.y)} l f`;
    }
    const pintar = e.relleno && e.borde ? 'B' : e.borde ? 'S' : 'f';
    return `${e.relleno ? `${rgb(e.relleno)} rg ` : ''}${e.borde ? `${rgb(e.borde)} RG 0.6 w ` : ''}${num(e.x)} ${y(e.y + e.alto)} ${num(e.ancho)} ${num(e.alto)} re ${pintar}`;
  }).join('\n');
}

// Los bytes del archivo. `titulo` es el que muestra el lector de PDF.
export function crearPdf(hojas, { titulo = '' } = {}) {
  const objetos = [];
  const fuente = (nombre) => `<< /Type /Font /Subtype /Type1 /BaseFont /${nombre} /Encoding /WinAnsiEncoding >>`;
  const primera = 6;
  objetos.push('<< /Type /Catalog /Pages 2 0 R /Lang (es) /ViewerPreferences << /DisplayDocTitle true >> >>');
  objetos.push(`<< /Type /Pages /Count ${hojas.length} /Kids [${hojas.map((_, i) => `${primera + i * 2} 0 R`).join(' ')}] >>`);
  objetos.push(fuente('Helvetica'), fuente('Helvetica-Bold'));
  objetos.push(`<< /Title ${cadena(textoDePdf(titulo))} /Producer (ArtTracker) >>`);
  hojas.forEach((hoja, i) => {
    const dibujo = contenido(hoja);
    objetos.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${num(hoja.ancho)} ${num(hoja.alto)}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${primera + i * 2 + 1} 0 R >>`);
    objetos.push(`<< /Length ${dibujo.length} >>\nstream\n${dibujo}\nendstream`);
  });
  let salida = '%PDF-1.4\n';
  const lugares = objetos.map((objeto, i) => {
    const lugar = salida.length;
    salida += `${i + 1} 0 obj\n${objeto}\nendobj\n`;
    return lugar;
  });
  const indice = salida.length;
  salida += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n${lugares.map((l) => `${String(l).padStart(10, '0')} 00000 n \n`).join('')}`;
  salida += `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${indice}\n%%EOF\n`;
  // Todo es de un byte por letra (Latin-1): los lugares del índice son exactos.
  return Uint8Array.from(salida, (c) => c.charCodeAt(0));
}
