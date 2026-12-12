// Servidor local del reporte diario, para probar sin cuenta de Cloudflare:
//   CLAVE_DUENO=una-clave node scripts/servidor-local.mjs
// Guarda lo publicado en .local-kv.json (ignorado por git) para que un
// reinicio no borre las hojas del día.
import { createServer } from 'node:http';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { atender } from '../src/worker.js';
import { kvEnMemoria } from './kv-memoria.mjs';

const puerto = Number(process.env.PORT) || 8790;
const archivo = new URL('../.local-kv.json', import.meta.url);
const inicial = existsSync(archivo) ? JSON.parse(readFileSync(archivo, 'utf8')) : {};
const guardar = (datos) => writeFileSync(archivo, JSON.stringify(Object.fromEntries(datos), null, 1));
const env = { REPORTES: kvEnMemoria(inicial, guardar), CLAVE_DUENO: process.env.CLAVE_DUENO || 'clave-local-de-prueba' };

createServer(async (req, res) => {
  const cuerpo = await new Promise((listo) => {
    const partes = [];
    req.on('data', (p) => partes.push(p));
    req.on('end', () => listo(Buffer.concat(partes)));
  });
  const request = new Request(`http://localhost:${puerto}${req.url}`, {
    method: req.method,
    headers: req.headers,
    body: ['GET', 'HEAD'].includes(req.method) ? undefined : cuerpo,
  });
  const respuesta = await atender(request, env);
  res.writeHead(respuesta.status, Object.fromEntries(respuesta.headers));
  res.end(Buffer.from(await respuesta.arrayBuffer()));
}).listen(puerto, () => console.log(`Reporte diario en http://localhost:${puerto}`));
