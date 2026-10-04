#!/usr/bin/env bash
# Instala ~/Applications/ArtTracker.app: un clic abre la versión de desarrollo
# (Vite + Electron, lo mismo que ArtTracker-dev.command) sin ventana de terminal
# y con el ícono oficial. Si se mueve la carpeta del proyecto, volver a correrlo.
#
#   bash app/scripts/instalar-lanzador-mac.sh
set -euo pipefail

APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"
LANZADOR="$HOME/Applications/ArtTracker.app"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

rm -rf "$LANZADOR"
mkdir -p "$LANZADOR/Contents/MacOS" "$LANZADOR/Contents/Resources"

# El .icns sale del mismo build/icon.png que usa el paquete de electron-builder.
ICONSET="$TMP/ArtTracker.iconset"
mkdir -p "$ICONSET"
for t in 16 32 128 256 512; do
  sips -z "$t" "$t" "$APP_DIR/build/icon.png" --out "$ICONSET/icon_${t}x${t}.png" >/dev/null
  sips -z $((t * 2)) $((t * 2)) "$APP_DIR/build/icon.png" --out "$ICONSET/icon_${t}x${t}@2x.png" >/dev/null
done
iconutil -c icns "$ICONSET" -o "$LANZADOR/Contents/Resources/ArtTracker.icns"

cat > "$LANZADOR/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleName</key><string>ArtTracker</string>
  <key>CFBundleDisplayName</key><string>ArtTracker</string>
  <key>CFBundleIdentifier</key><string>pe.pulso.arttracker.launcher</string>
  <key>CFBundleExecutable</key><string>ArtTracker</string>
  <key>CFBundleIconFile</key><string>ArtTracker</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>dev</string>
  <!-- El lanzador no ocupa el Dock: el ícono ahí es el de la ventana de Electron. -->
  <key>LSUIElement</key><true/>
</dict>
</plist>
PLIST

cat > "$LANZADOR/Contents/MacOS/ArtTracker" <<LAUNCHER
#!/bin/zsh
# Las apps del Finder no heredan el PATH de la terminal.
export PATH="/opt/homebrew/bin:/usr/local/bin:\$PATH"
LOG="\$HOME/Library/Logs/ArtTracker-dev.log"
URL="http://localhost:5199"
VITE_PID=""
cd "$APP_DIR" || exit 1

fallar() {
  osascript -e "display alert \"ArtTracker no pudo abrir\" message \"\$1\" as critical" >/dev/null
  exit 1
}
apagar_vite() { [ -n "\$VITE_PID" ] && kill "\$VITE_PID" 2>/dev/null; }
trap apagar_vite EXIT INT TERM

command -v node >/dev/null || fallar "No se encontró Node.js. Instálalo con: brew install node"
: >"\$LOG"
if [ ! -d node_modules/electron ]; then
  npm install >>"\$LOG" 2>&1 || fallar "Falló npm install. Revisa \$LOG"
fi

# Reutiliza un servidor de desarrollo abierto; si no hay, levanta uno y lo apaga al cerrar.
if ! curl -sf -o /dev/null "\$URL"; then
  npm run dev >>"\$LOG" 2>&1 &
  VITE_PID=\$!
  for _ in {1..300}; do
    curl -sf -o /dev/null "\$URL" && break
    kill -0 "\$VITE_PID" 2>/dev/null || fallar "El servidor de desarrollo no arrancó. Revisa \$LOG"
    sleep 0.3
  done
  curl -sf -o /dev/null "\$URL" || fallar "El servidor de desarrollo no respondió en 90 s. Revisa \$LOG"
fi

npm run app:dev >>"\$LOG" 2>&1 || fallar "\$(tail -n 5 "\$LOG")"
LAUNCHER
chmod +x "$LANZADOR/Contents/MacOS/ArtTracker"

# Que el Finder y el Dock lean el ícono nuevo, no el que tenían en caché.
touch "$LANZADOR"
/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister -f "$LANZADOR" >/dev/null 2>&1 || true
echo "✓ $LANZADOR → $APP_DIR"
