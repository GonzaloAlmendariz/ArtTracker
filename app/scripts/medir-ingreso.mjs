// Mide cuánto del reporte del banco (src/lib/ingreso-banco.js) lee hoy la app
// al pegarlo: «X de N» y el detalle por campo y por parte. Loop de ingreso, U0.
import { lineasCandidatas } from '../src/lib/transcripcion.js';
import { DATOS_BANCO, FECHA_BANCO, REPORTE_BANCO, medirIngreso } from '../src/lib/ingreso-banco.js';

const lineas = lineasCandidatas(REPORTE_BANCO, DATOS_BANCO, {
  proyectoIds: DATOS_BANCO.proyectos.map((p) => p.id), fechaReunion: FECHA_BANCO,
});
const { bien, total, porCampo, partes } = medirIngreso(lineas);
console.log(`Ingreso: ${bien} de ${total} campos bien leídos (${Math.round((bien / total) * 100)} %).`);
for (const [campo, { bien: b, de }] of Object.entries(porCampo)) console.log(`  ${campo.padEnd(11)} ${b} de ${de}`);
if (process.argv.includes('--detalle')) {
  console.log('\nPartes con fallas:');
  for (const parte of partes.filter((p) => p.fallas.length)) console.log(`  «${parte.clave}»: ${parte.fallas.join(', ')}${parte.linea ? '' : ' (no aparece)'}`);
}
