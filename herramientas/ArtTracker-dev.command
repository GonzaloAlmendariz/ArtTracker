#!/usr/bin/env bash
# =============================================================================
# ArtTracker-dev.command — launcher de escritorio en modo DEV para macOS
# =============================================================================
# Workaround mientras no exista un instalable firmado y autocontenido.
# Doble click en Finder abre este .command en Terminal.app, que ya tiene
# permiso TCC a ~/Documents — evita el bloqueo que macOS hace al .app
# unsigned cuando el repo vive en una carpeta protegida.
#
# Efecto: abre ArtTracker como ventana de escritorio (Electron) apuntando al dev
# server de Vite, con hot-reload. No empaqueta ni instala nada: es para iterar.
#
#   - cd a app/ dentro del repo.
#   - Verifica Node/npm; la primera vez corre `npm install`.
#   - Levanta Vite (:5199) si no hay uno ya corriendo, y espera a que responda.
#   - Abre la ventana con `ARTTRACKER_DEV=1 electron .` (carga el dev server).
#   - Al cerrar la ventana o Ctrl+C, apaga el Vite que este script haya iniciado.
#
# Iterar solo en el navegador (sin Electron): `npm run dev --prefix app` y
# abre http://localhost:5199
# =============================================================================
set -euo pipefail
cd "$(dirname "$0")/../app"

URL="http://localhost:5199"
VITE_PID=""

pausar_y_salir() {
  echo ""
  echo "Presiona Enter para cerrar esta ventana…"
  read -r
  exit "${1:-1}"
}
cleanup() {
  if [ -n "$VITE_PID" ]; then
    echo ""
    echo "▪ Apagando Vite…"
    kill "$VITE_PID" 2>/dev/null || true
  fi
}
trap cleanup EXIT INT TERM

# 1) Toolchain -----------------------------------------------------------------
if ! command -v node >/dev/null 2>&1; then
  echo "❌ Falta Node.js. Instálalo desde https://nodejs.org (versión LTS)."
  pausar_y_salir 1
fi
if ! command -v npm >/dev/null 2>&1; then
  echo "❌ Falta npm (viene con Node.js)."
  pausar_y_salir 1
fi
echo "✓ Node $(node -v) · npm v$(npm -v)"

# 2) Dependencias (primera vez) ------------------------------------------------
if [ ! -d "node_modules/electron" ]; then
  echo "→ Instalando dependencias (primera vez, puede tomar un rato)…"
  npm install || { echo "❌ npm install falló."; pausar_y_salir 1; }
  echo "✓ Dependencias listas"
fi

# 3) Dev server (reutiliza uno existente o levanta Vite) -----------------------
if curl -sf -o /dev/null "$URL"; then
  echo "✓ Ya hay un dev server en :5199 — lo reutilizo."
else
  echo "▶ Levantando Vite (HMR) en $URL …"
  npm run dev &
  VITE_PID=$!
  # Un arranque en frío tarda ~20 s; se espera hasta 90 s (300 × 0.3 s). Si el
  # servidor nunca responde hay que abortar: abrir Electron igual solo produce
  # una ventana en blanco sin explicación.
  listo=0
  for _ in $(seq 1 300); do
    if curl -sf -o /dev/null "$URL"; then listo=1; break; fi
    if ! kill -0 "$VITE_PID" 2>/dev/null; then
      echo "❌ Vite no arrancó (¿el puerto 5199 está ocupado?). Revisa la salida de arriba."
      pausar_y_salir 1
    fi
    sleep 0.3
  done
  if [ "$listo" -ne 1 ]; then
    echo "❌ Vite no respondió en $URL después de 90 s. No abro la ventana para no dejarla en blanco."
    pausar_y_salir 1
  fi
fi

# 4) Ventana de Electron en modo dev ------------------------------------------
echo "▶ Abriendo la ventana de ArtTracker…"
npm run app:dev
