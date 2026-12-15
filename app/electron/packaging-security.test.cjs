const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { promisify } = require('node:util');
const { execFile } = require('node:child_process');
const { afterPack, rutaInfoPlist } = require('../build/after-pack.cjs');

const ejecutar = promisify(execFile);

test('restringe cargas arbitrarias después de montar la app macOS', { skip: process.platform !== 'darwin' }, async () => {
  const temporal = await fs.mkdtemp(path.join(os.tmpdir(), 'arttracker-pack-security-'));
  const contexto = {
    electronPlatformName: 'darwin', appOutDir: temporal,
    packager: { appInfo: { productFilename: 'ArtTracker' } },
  };
  const plist = rutaInfoPlist(contexto);
  await fs.mkdir(path.dirname(plist), { recursive: true });
  await fs.writeFile(plist, `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict><key>NSAppTransportSecurity</key><dict><key>NSAllowsArbitraryLoads</key><true/><key>NSAllowsLocalNetworking</key><true/></dict></dict></plist>`);

  await afterPack(contexto, { firmar: false });
  const { stdout } = await ejecutar('/usr/bin/plutil', [
    '-extract', 'NSAppTransportSecurity.NSAllowsArbitraryLoads', 'raw', '-o', '-', plist,
  ]);
  assert.equal(stdout.trim(), 'false');
  const { stdout: local } = await ejecutar('/usr/bin/plutil', [
    '-extract', 'NSAppTransportSecurity.NSAllowsLocalNetworking', 'raw', '-o', '-', plist,
  ]);
  assert.equal(local.trim(), 'true');
});
