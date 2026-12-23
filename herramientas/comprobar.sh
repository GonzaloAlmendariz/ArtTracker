#!/usr/bin/env bash
# La única comprobación de ArtTracker: la misma orden en los hilos y en el CI.
#
#   herramientas/comprobar.sh           tokens, pruebas y las dos compilaciones
#   herramientas/comprobar.sh visual    revisiones visuales, sobre la demo compilada
#   herramientas/comprobar.sh visual qa:movil "qa:suelto --exigir"    solo esas
#
# Imprime una línea por paso y, de lo que falla, solo el final de su registro.
# Una revisión visual nueva se suma a VISUALES cuando sale verde en main: una
# prueba que siempre sale roja no avisa de nada.
set -uo pipefail
cd "$(dirname "$0")/.."
REGISTROS=$(mktemp -d)
trap 'rm -rf "$REGISTROS"' EXIT
VISUALES=(
  "qa:truncados --exigir" "qa:llegada" "qa:capas-movil" "qa:movil"
  "qa:franjas" "qa:brillos" "qa:recorte" "qa:bordes" "qa:suelto --exigir" "qa:jerga"
)

paso() {
  local nombre=$1 inicio=$SECONDS; shift
  local registro="$REGISTROS/${nombre//[^a-z0-9]/-}.log"
  if "$@" > "$registro" 2>&1; then
    echo "✓ $nombre ($((SECONDS - inicio)) s)"
  else
    echo "✗ $nombre ($((SECONDS - inicio)) s)"; tail -n 40 "$registro"; touch "$REGISTROS/fallo"
  fi
}
en_app() { (cd app && "$@"); }

if [ "${1:-}" = visual ]; then
  shift; [ $# -gt 0 ] && VISUALES=("$@")
  # En la nube de Claude el Chromium está aquí; en el CI y en la Mac se usa Chrome.
  [ -x /opt/pw-browsers/chromium ] && export ARTTRACKER_QA_CHROME="${ARTTRACKER_QA_CHROME:-/opt/pw-browsers/chromium}"
  demo="$REGISTROS/demo"
  NODE_ENV=development paso "demo compilada" en_app npx vite build --mode development --outDir "$demo" --emptyOutDir
  # Sobre lo compilado y no sobre el servidor de desarrollo: ahí el orden de las
  # capas CSS es otro y una recarga a mitad de camino tumba la revisión.
  # Con node directo y no con npx: así, al terminar, se cierra el servidor y no solo npx.
  (cd app && exec node node_modules/vite/bin/vite.js preview --outDir "$demo" --port 5299 --strictPort) > "$REGISTROS/servidor.log" 2>&1 &
  servidor=$!
  trap 'kill $servidor 2>/dev/null; rm -rf "$REGISTROS"' EXIT
  until curl -sf http://localhost:5299/ > /dev/null; do
    kill -0 $servidor 2>/dev/null || { echo "✗ la demo no se pudo servir"; cat "$REGISTROS/servidor.log"; exit 1; }
    sleep 0.3
  done
  for revision in "${VISUALES[@]}"; do
    while [ "$(jobs -rp | grep -vc "^$servidor$")" -ge 3 ]; do wait -n; done
    # shellcheck disable=SC2086 # la revisión lleva sus opciones
    paso "$revision" en_app npm run --silent ${revision%% *} -- --url http://localhost:5299 $([[ $revision == *' '* ]] && echo "${revision#* }") &
  done
  while [ "$(jobs -rp | grep -vc "^$servidor$")" -gt 0 ]; do wait -n; done
else
  paso "tokens" en_app npm run --silent check:tokens
  paso "compilar la app" en_app npm run build &
  paso "compilar la web" en_app npm run build:nube &
  wait
  paso "pruebas de la app" node --test app/src/lib/*.test.js app/src/lib/operaciones/*.test.js
  paso "pruebas del servidor" node --test servicios/web/test/*.test.mjs servicios/reporte-equipo/test/*.test.mjs
  paso "pruebas de escritorio" node --test app/electron/*.test.cjs
fi
[ ! -e "$REGISTROS/fallo" ]
