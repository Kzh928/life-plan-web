import {build} from 'vite';import {resolve} from 'node:path';import {readdir,readFile,writeFile} from 'node:fs/promises';import {createHash} from 'node:crypto';
const root=new URL('.',import.meta.url).pathname;await build({configFile:resolve(root,'vite.config.mjs'),root});const out=resolve(root,'dist');
const names=['./','./index.html','./book.svg','./manifest.webmanifest',...(await readdir(resolve(out,'assets'))).map(x=>'./assets/'+x)];
const key=createHash('sha256').update(await readFile(resolve(out,'index.html'))).digest('hex').slice(0,12);
await writeFile(resolve(out,'sw.js'),`const CACHE='kurashi-manuals-${key}';const FILES=${JSON.stringify(names)};
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('kurashi-manuals-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==self.location.origin||!u.href.startsWith(self.registration.scope))return;if(e.request.mode==='navigate'){e.respondWith(fetch(e.request).catch(()=>caches.match(new URL('index.html',self.registration.scope))));return}e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)));});`);
