#!/bin/bash
# Mide una lista de rutas a un tamaño y resume las cifras distintas de cero.
# Uso: bash diagnostico.sh 1440 900 /panorama/esperas '/proyectos/:p/ficha' …
cd "$(dirname "$0")"
ANCHO=$1; ALTO=$2; shift 2
for r in "$@"; do
  RUTA="$r" node captura.mjs ruta "$ANCHO" "$ALTO" 2>&1 | python3 -c "
import sys,json
t=sys.stdin.read(); i=t.find('{')
if i<0: print('$r', 'ERROR', t[-300:].replace(chr(10),' ')); sys.exit()
d=json.loads(t[i:])
print('$r', {k:(v['n'], [e[:60] for e in v['ej'][:3]]) for k,v in d.items() if isinstance(v,dict) and v['n']} or 'todo 0')"
done
