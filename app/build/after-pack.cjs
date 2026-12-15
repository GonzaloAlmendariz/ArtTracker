const path = require('node:path');
const { promisify } = require('node:util');
const { execFile } = require('node:child_process');

const ejecutar = promisify(execFile);

function rutaInfoPlist(contexto) {
  const nombre = contexto.packager.appInfo.productFilename;
  return path.join(contexto.appOutDir, `${nombre}.app`, 'Contents', 'Info.plist');
}

const rutaApp = (contexto) => path.join(contexto.appOutDir, `${contexto.packager.appInfo.productFilename}.app`);

// Sin identidad de Apple (build.mac.identity: null) la app queda sin firmar,
// y desde Electron 42 los avisos de macOS (UNNotification) exigen una firma.
// Una firma local («ad hoc», sin certificado) basta para que el sistema la
// reconozca; se firma después de tocar el Info.plist, que entra en la firma.
async function firmarAdHoc(contexto) {
  await ejecutar('/usr/bin/codesign', ['--force', '--deep', '--sign', '-', rutaApp(contexto)]);
}

async function afterPack(contexto, { firmar = true } = {}) {
  if (contexto.electronPlatformName !== 'darwin') return;
  const plist = rutaInfoPlist(contexto);
  await ejecutar('/usr/bin/plutil', [
    '-replace', 'NSAppTransportSecurity.NSAllowsArbitraryLoads', '-bool', 'NO', plist,
  ]);
  if (firmar) await firmarAdHoc(contexto);
}

module.exports = { afterPack, firmarAdHoc, rutaApp, rutaInfoPlist };
