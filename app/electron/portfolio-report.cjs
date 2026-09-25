const REPORT_LIMIT = 2 * 1024 * 1024;
const FORBIDDEN_MARKUP = /<(?:script|iframe|object|embed|form|base)\b|\son[a-z]+\s*=|javascript\s*:/i;

function validatePortfolioReport(content) {
  if (typeof content !== 'string' || !content.startsWith('<!doctype html>')) {
    throw new TypeError('El informe de cartera no es un documento HTML válido.');
  }
  if (Buffer.byteLength(content, 'utf8') > REPORT_LIMIT) {
    throw new RangeError('El informe de cartera excede el tamaño permitido.');
  }
  if (!content.includes('data-arttracker-report="v1"')) {
    throw new TypeError('El informe de cartera no pertenece a ArtTracker.');
  }
  if (!content.includes("default-src 'none'")) {
    throw new TypeError('El informe de cartera no declara una política de contenido segura.');
  }
  if (FORBIDDEN_MARKUP.test(content)) {
    throw new TypeError('El informe de cartera contiene marcado no permitido.');
  }
  return content;
}

function safeReportName(value) {
  const fallback = 'arttracker-informe-de-cartera.pdf';
  if (typeof value !== 'string') return fallback;
  const clean = value.trim().replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/-+/g, '-').slice(0, 120);
  if (!clean) return fallback;
  return clean.toLowerCase().endsWith('.pdf') ? clean : `${clean}.pdf`;
}

module.exports = { safeReportName, validatePortfolioReport };
