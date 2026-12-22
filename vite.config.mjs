import { cpSync, mkdirSync, readFileSync } from 'node:fs';
import { defineConfig, loadEnv } from 'vite';
export default defineConfig(({ mode, command }) => {
  const env = loadEnv(mode, process.cwd()),
    emulator = env.VITE_USE_EMULATORS === '1';
  if (command==='build' && !emulator) {
    const required = ['API_KEY','AUTH_DOMAIN','PROJECT_ID','DATABASE_URL','STORAGE_BUCKET','MESSAGING_SENDER_ID','APP_ID'];
    const missing = required.filter(k=>!env['VITE_FIREBASE_'+k]);
    if (missing.length) throw Error('Configure the Firebase values in .env.local or Vercel: '+missing.join(', '));
    if (env.VITE_FIREBASE_PROJECT_ID!=='digitalwave-ae3de') throw Error('Use the DigitalWave Firebase project.');
  }
  const version = process.env.DIGITALWAVE_RELEASE_VERSION || JSON.parse(readFileSync(new URL('./package.json',import.meta.url))).version;
  if (command==='build' && JSON.parse(readFileSync(new URL('./public/mcp-manifest.json',import.meta.url))).version !== version)
    throw Error('Update the bundled MCP manifest for desktop '+version+' before building. See UPDATES.md.');
  const connections =
    "'self' https://api.github.com https://*.googleapis.com https://*.cloudfunctions.net https://*.firebaseio.com wss://*.firebaseio.com https://*.firebasedatabase.app wss://*.firebasedatabase.app" +
    (emulator
      ? ' http://127.0.0.1:* ws://127.0.0.1:* http://localhost:* ws://localhost:*'
      : '');
  const playback = emulator ? 'http://127.0.0.1:5001/demo-digitalwave/us-central1/fileDownload'
    : 'https://us-central1-digitalwave-ae3de.cloudfunctions.net/fileDownload';
  const assets=new URL('./public/pdf/',import.meta.url);
  mkdirSync(assets,{recursive:true});
  for(const dir of ['cmaps','standard_fonts','iccs','wasm']){
    cpSync(new URL('./node_modules/pdfjs-dist/'+dir+'/',import.meta.url),new URL(dir+'/',assets),{recursive:true});
  }
  // Ship native decoder license notices alongside the bundled decoders.
  for(const [source,name] of [['libheif-js/libheif-wasm/LICENSE','HEIF-LICENSE.txt'],['utif2/LICENSE','TIFF-LICENSE.txt']]){
    cpSync(new URL('./node_modules/'+source,import.meta.url),new URL(name,assets));
  }
  return {
    worker: {format:'es'},
    optimizeDeps: { entries:['index.html'] },
    define: { __DIGITALWAVE_VERSION__: JSON.stringify(version) },
    plugins:
      command === 'build'
        ? [
            {
              name: 'workspace-csp',
              transformIndexHtml: () => [
                {
                  tag: 'meta',
                  attrs: {
                    'http-equiv': 'Content-Security-Policy',
                    content:
                      "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob: " + playback + "; font-src 'self'; connect-src " +
                      connections +
                      "; frame-src 'self' https://embed.figma.com https://www.figma.com https://digitalwave-ae3de.firebaseapp.com" +
                      (emulator ? ' http://127.0.0.1:*' : '') +
                      "; object-src 'none'; base-uri 'self'",
                  },
                  injectTo: 'head-prepend',
                },
              ],
            },
          ]
        : [],
  };
});
