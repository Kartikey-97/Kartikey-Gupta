// Run with node prototypes/arcana-v4/serve.mjs from the portfolio root.
import {stripTypeScriptTypes} from 'node:module';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {sublime} from './sublime.mjs';
import {etching} from './etching.mjs';
import {plate} from './engrave.mjs';
const files={
 '/scenery.mjs':['scenery.mjs','text/javascript'],
 '/living.js':['living.js','text/javascript'],
 '/':['index.html','text/html'],
 '/fog-sim.js':['../../src/sections/hero/engine/fog-sim.js','text/javascript'],
 '/tarot-pbr':['../../src/sections/hero/engine/tarot-pbr.js','text/javascript'],
 '/canvas-utils.js':['../../src/engine/shared/canvas-utils.ts','text/javascript'],
 '/preview.js':['preview.js','text/javascript'],
 '/serif.ttf':['../../src/assets/InstrumentSerif-Regular.ttf','font/ttf'],
};
for(const name of ['three.module.min.js','three.core.min.js']) files['/'+name]=['../../node_modules/three/build/'+name,'text/javascript'];
for(const name of ['fool-back.webp','seer-front.webp']) files['/'+name]=['../../public/assets/'+name,'image/webp'];
const art=new Map([['/nocturne-fool.svg',await sublime(false)],['/nocturne-seer.svg',await sublime(true)],['/fool.svg',etching(false)],['/seer.svg',etching(true)],['/second-fool.svg',etching(false,true)],['/second-seer.svg',etching(true,true)],['/first-fool.svg',plate(false)],['/first-seer.svg',plate(true)]]);
for(const face of ['fool','seer']){
 const plate=await sublime(face==='seer',true,true);
 art.set('/intaglio-'+face+'.svg',plate.flat);
 art.set('/intaglio-base-'+face+'.svg',plate.base);
 art.set('/traveler-'+face+'.svg',plate.sprite);
 art.set('/clouds-'+face+'.png',plate.clouds);
 const {svg,sky,face:foreground}=await sublime(face==='seer',true);
 art.set('/threshold-'+face+'.svg',svg);
 art.set('/threshold-sky-'+face+'.svg',sky);
 art.set('/threshold-face-'+face+'.svg',foreground);
}
createServer(async(req,res)=>{
 const request=new URL(req.url,'http://localhost');
 const url=request.pathname;
 if(art.has(url)&&url.endsWith('.png'))return res.writeHead(200,{'Content-Type':'image/png'}).end(art.get(url));
 if(art.has(url)&&url.startsWith('/intaglio-')&&request.searchParams.get('traveler')==='small')
   return res.writeHead(200,{'Content-Type':'image/svg+xml'}).end(art.get(url).replace('scale(1.92)','scale(1.62)'));
 if(art.has(url))return res.writeHead(200,{'Content-Type':'image/svg+xml'}).end(art.get(url));
 if(!Object.hasOwn(files,url))return res.writeHead(404).end();
 const [file,type]=files[url];
 try{const data=await readFile(new URL(file,import.meta.url));res.writeHead(200,{'Content-Type':type}).end(file.endsWith('.ts')?stripTypeScriptTypes(data.toString()):data)}
 catch{res.writeHead(404).end()}
}).listen(4180,'127.0.0.1',()=>console.log('http://127.0.0.1:4180'));
