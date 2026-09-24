const path = require('node:path');
const { promisify } = require('node:util');
const { execFile } = require('node:child_process');

const ejecutar = promisify(execFile);

function rutaInfoPlist(contexto) {
  const nombre = contexto.packager.appInfo.productFilename;
  return path.join(contexto.appOutDir, `${nombre}.app`, 'Contents', 'Info.plist');
}

async function afterPack(contexto) {
  if (contexto.electronPlatformName !== 'darwin') return;
  const plist = rutaInfoPlist(contexto);
  await ejecutar('/usr/bin/plutil', [
    '-replace', 'NSAppTransportSecurity.NSAllowsArbitraryLoads', '-bool', 'NO', plist,
  ]);
}

module.exports = { afterPack, rutaInfoPlist };
