#!/bin/bash
# Uso: bash medir.sh <escenario> [<escenario>…] — mide cada uno a 1440×900 y 1180×720
# y resume las cifras distintas de cero.
cd "$(dirname "$0")"
for esc in "$@"; do
  for tam in "1440 900" "1180 720"; do
    set -- $tam
    node captura.mjs "$esc" "$1" "$2" 2>&1 | python3 -c "
import sys,json
t=sys.stdin.read(); i=t.find('{')
if i<0: print('$esc $1', 'ERROR', t[-400:]); sys.exit()
d=json.loads(t[i:]); tap=[l for l in t[:i].splitlines() if l.startswith('tapan')]
print('$esc $1', {k:(v['n'], v['ej'][:2]) for k,v in d.items() if isinstance(v,dict) and v['n']} or 'todo 0', tap)"
  done
done
