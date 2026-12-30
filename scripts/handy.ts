import { readFile } from 'node:fs/promises';
import type { Plugin } from 'vite';
import { prepareZXingModule, writeBarcode } from 'zxing-wasm/writer';

/** Zeigt die Adresse im WLAN als QR-Code, damit niemand sie am Handy abtippen muss. */
export const showPhoneCode = (): Plugin => ({
  name: 'bluete-handy',
  configureServer(server) {
    server.httpServer?.once('listening', () => {
      setTimeout(() => void print(server.resolvedUrls?.network ?? []), 300);
    });
  },
});

async function print(urls: readonly string[]) {
  // Virtuelle Netze (WSL, VPN) haben meist andere Bereiche als das WLAN zu Hause.
  const url = urls.find((entry) => entry.includes('//192.168.')) ?? urls[0];
  if (!url) return console.log('Kein WLAN gefunden.');
  const wasm = await readFile(
    new URL('../node_modules/zxing-wasm/dist/writer/zxing_writer.wasm', import.meta.url),
  );
  prepareZXingModule({ overrides: { wasmBinary: new Uint8Array(wasm).buffer } });
  const { utf8 } = await writeBarcode(url, { format: 'QRCode', scale: 1 });
  console.log(`\nMit dem Handy im gleichen WLAN scannen: ${url}\n\n${utf8}\n`);
  console.log(
    'Der Browser warnt einmal, weil das Zertifikat selbst erstellt ist: «Erweitert», «Weiter».\n',
  );
}
