const test = require('node:test');
const assert = require('node:assert/strict');
const { safeReportName, validatePortfolioReport } = require('./portfolio-report.cjs');

const SAFE = '<!doctype html><html data-rumbo-report="v1"><head><meta content="default-src \'none\'"></head><body>Rumbo</body></html>';

test('valida el HTML inerte del corte ejecutivo', () => {
  assert.equal(validatePortfolioReport(SAFE), SAFE);
  assert.throws(() => validatePortfolioReport(`${SAFE}<script>alert(1)</script>`), /marcado no permitido/);
  assert.throws(() => validatePortfolioReport(SAFE.replace("default-src 'none'", "default-src 'self'")), /política/);
  assert.throws(() => validatePortfolioReport('<html></html>'), /HTML válido/);
});

test('normaliza el nombre sugerido del PDF', () => {
  assert.equal(safeReportName(' Corte ejecutivo / julio '), 'Corte-ejecutivo-julio.pdf');
  assert.equal(safeReportName('rumbo.pdf'), 'rumbo.pdf');
  assert.equal(safeReportName(null), 'rumbo-informe-de-cartera.pdf');
});
