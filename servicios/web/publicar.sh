#!/usr/bin/env bash
# Publica ArtTracker en Cloudflare desde la Mac, de principio a fin.
#
#   cd ~/repos/Art_app && git pull && bash servicios/web/publicar.sh
#
# Se puede correr de nuevo sin miedo: lo que ya existe se reutiliza.
# Solo pide la mano para entrar a Cloudflare (navegador). Sin Access ni
# tarjeta: crea tu enlace personal de editor y te lo deja copiado.
# No toca los datos locales de ArtTracker ni borra nada en Cloudflare.
set -euo pipefail

RAIZ="$(cd "$(dirname "$0")/../.." && pwd)"
WEB="$RAIZ/servicios/web"
W="npx --yes wrangler@4"
BUCKET="arttracker-datos"

paso() { printf '\n\033[1m== %s\033[0m\n' "$1"; }
pausa() { read -r -p "${1:-Enter para seguir…} " _; }
pregunta() { local r; read -r -p "$1 [s/n] " r; [[ "$r" =~ ^[sS] ]]; }

command -v node >/dev/null || { echo "Falta Node (https://nodejs.org o brew install node)."; exit 1; }

paso "1/7 · Compilar la app para la nube"
cd "$RAIZ/app"
if [[ -d node_modules && node_modules/.package-lock.json -nt package-lock.json ]]; then
  echo "Dependencias ya instaladas; se reutilizan."
else
  npm ci --no-audit --no-fund
fi
npm run build:nube
cd "$WEB"

paso "2/7 · Cuenta de Cloudflare"
if $W whoami 2>&1 | grep -qi "not authenticated"; then
  echo "Se abrirá el navegador para entrar a Cloudflare (usa la cuenta del servicio del reporte)."
  $W login
fi
$W whoami | grep -iE "email|account" || true
pregunta "¿Es la cuenta correcta?" || { echo "Corre «$W logout» y vuelve a empezar."; exit 1; }

paso "3/7 · Lugar de los datos"
if ! grep -q '^\[\[r2_buckets\]\]' wrangler.toml; then
  echo "Los datos y sus respaldos viven en un Durable Object con SQLite (plan gratuito, sin tarjeta)."
  echo "Se crea solo al desplegar; no hay nada que preparar."
else
  if $W r2 bucket list 2>/dev/null | grep -qE "name:[[:space:]]+$BUCKET[[:space:]]*$"; then
    echo "El bucket $BUCKET ya existe; se reutiliza."
  else
    until SALIDA_R2="$($W r2 bucket create "$BUCKET" 2>&1)"; do
      echo "$SALIDA_R2" | grep -E "ERROR|code:" || echo "$SALIDA_R2"
      if grep -q "10042" <<<"$SALIDA_R2"; then
        echo
        echo "R2 todavía no está activado en esta cuenta. Actívalo una vez en el panel:"
        echo "  Cloudflare › R2 Object Storage › «Purchase R2» / «Enable» (plan gratuito: 10 GB;"
        echo "  Cloudflare pide una tarjeta aunque no se cobre nada dentro de ese límite)."
        open "https://dash.cloudflare.com/?to=/:account/r2/overview" 2>/dev/null || true
        pausa "Cuando R2 esté activado, Enter para reintentar (Ctrl+C para salir)…"
      else
        echo "No se pudo crear el bucket. Copia la salida de arriba al hilo."; exit 1
      fi
    done
    echo "Bucket $BUCKET creado."
  fi
  $W r2 bucket lifecycle add "$BUCKET" respaldos-90d respaldos/ --expire-days 90 --force 2>/dev/null || echo "(regla respaldos-90d ya estaba)"
  $W r2 bucket lifecycle add "$BUCKET" operaciones-180d operaciones/ --expire-days 180 --force 2>/dev/null || echo "(regla operaciones-180d ya estaba)"
fi

paso "4/7 · Desplegar"
CONFIG="wrangler.toml"
if ! $W deployments list --name arttracker-reporte >/dev/null 2>&1; then
  echo "No encuentro el servicio del reporte (arttracker-reporte) en esta cuenta."
  echo "Despliego sin él; el reporte del equipo quedará «sin configurar» en la web."
  sed '/^\[\[services\]\]/,$d' wrangler.toml > wrangler.sin-reporte.toml
  CONFIG="wrangler.sin-reporte.toml"
  trap 'rm -f "$WEB/wrangler.sin-reporte.toml"' EXIT
fi
SALIDA="$($W deploy -c "$CONFIG" 2>&1 | tee /dev/stderr)"
URL="$(grep -oE 'https://arttracker\.[a-z0-9-]+\.workers\.dev' <<<"$SALIDA" | head -1)"
[[ -n "$URL" ]] || read -r -p "No vi la dirección en la salida. Pégala (https://arttracker.….workers.dev): " URL
echo "La app quedó en: $URL"

EXISTENTES="$($W secret list 2>/dev/null || true)"
existe() { grep -q "\"$1\"" <<<"$EXISTENTES"; }
poner() {
  local nombre="$1" ayuda="$2"
  if existe "$nombre" && ! pregunta "$nombre ya está puesto. ¿Reemplazarlo?"; then return; fi
  echo "$nombre: $ayuda"
  $W secret put "$nombre"
}
# Pone un secreto sin mostrarlo ni pedirlo (lo lee de la entrada).
poner_valor() { printf '%s' "$2" | $W secret put "$1" >/dev/null; }

paso "5/7 · Cómo se entra"
MODO="enlaces"
if existe ACCESS_AUD && pregunta "Ya hay Cloudflare Access configurado. ¿Seguir con Access?"; then MODO="access"; fi
ENLACE=""
if [[ "$MODO" == "enlaces" ]]; then
  echo "Se entra con enlaces personales (sin Access ni tarjeta): tú tienes uno que edita;"
  echo "los del equipo (solo consulta) se crean después desde la app y se pueden revocar."
  if existe ENLACE_DUENO_HASH && ! pregunta "Ya tienes un enlace. ¿Crear uno nuevo? (el anterior deja de servir)"; then
    echo "Se conserva tu enlace actual."
  else
    TOKEN="$(openssl rand -base64 32 | tr '+/' '-_' | tr -d '=\n')"
    poner_valor ENLACE_DUENO_HASH "$(printf '%s' "$TOKEN" | shasum -a 256 | cut -d' ' -f1)"
    poner_valor SESION_FIRMA "$(openssl rand -hex 32)"
    ENLACE="$URL/entrar#$TOKEN"
    unset TOKEN
  fi
  if ! existe EDITORES; then
    read -r -p "Tu correo (solo para mostrarlo en la app; Enter para omitir): " CORREO
    if [[ -n "$CORREO" ]]; then poner_valor EDITORES "$CORREO"; fi
  fi
else
  echo "Access ya está; si cambiaste la aplicación, actualiza estos valores."
  poner ACCESS_EQUIPO "el nombre del equipo, sin .cloudflareaccess.com"
  poner ACCESS_AUD "el Application Audience (AUD) Tag"
  poner EDITORES "tu correo (varios: separados por comas)"
fi

paso "6/7 · Reporte del equipo"
if [[ "$CONFIG" == "wrangler.toml" ]]; then
  if existe REPORTE_CLAVE; then
    echo "REPORTE_CLAVE ya está puesto."
  elif pregunta "¿Tienes a mano la clave del servicio del reporte (la que pegaste en la app de escritorio)?"; then
    poner REPORTE_CLAVE "la clave del servicio del reporte"
  else
    echo "Se omite: el reporte del equipo quedará «sin configurar» en la web hasta poner REPORTE_CLAVE:"
    echo "  cd web && $W secret put REPORTE_CLAVE"
  fi
else
  echo "Sin servicio del reporte en esta cuenta; se omite."
fi

paso "7/7 · Prueba de humo"
if [[ "$MODO" == "enlaces" ]]; then
  if [[ -n "$ENLACE" ]]; then
    sleep 5 # los secretos tardan unos segundos en llegar al Worker
    node scripts/humo.mjs "$URL" --enlace "$ENLACE" || echo "La prueba de humo tiene fallas: copia la salida al hilo (sin el enlace)."
  else
    echo "Para probar con tu enlace actual: node servicios/web/scripts/humo.mjs $URL --enlace '<tu enlace>'"
  fi
else
  if ! command -v cloudflared >/dev/null; then
    if command -v brew >/dev/null; then brew install cloudflared; else echo "Instala cloudflared (brew install cloudflared) y repite este paso."; fi
  fi
  if command -v cloudflared >/dev/null; then
    cloudflared access login "$URL"
    node scripts/humo.mjs "$URL" --token "$(cloudflared access token -app="$URL")" || echo "La prueba de humo tiene fallas: copia la salida al hilo."
  fi
fi

if [[ -n "$ENLACE" ]]; then
  COPIADO=""
  if printf '%s' "$ENLACE" | pbcopy 2>/dev/null; then COPIADO=" (ya está copiado: pégalo en Notas o en tu gestor de contraseñas)"; fi
  echo
  echo "────────────────────────────────────────────────────────────────────"
  echo "TU ENLACE PERSONAL$COPIADO"
  echo "  $ENLACE"
  echo "Es tu llave: quien lo tenga entra como editor. No lo pegues en el hilo"
  echo "ni lo compartas. Ábrelo una vez en cada aparato (Mac, iPhone, iPad);"
  echo "la sesión dura 30 días y se renueva abriéndolo de nuevo."
  echo "────────────────────────────────────────────────────────────────────"
fi

echo
echo "Falta subir tus datos (una sola vez):"
echo "  1. Cierra la app de escritorio."
echo "  2. Abre tu enlace › Más opciones › Importar datos."
echo "  3. Elige ~/Library/Application Support/ArtTracker/arttracker-data.json"
echo "     (en Finder: Ir › Ir a la carpeta…)."
echo
echo "Para actualizar después: cd web && npm run desplegar"
if [[ -n "$ENLACE" ]]; then open "$ENLACE" 2>/dev/null || true; fi
