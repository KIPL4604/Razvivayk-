import {assetBytes,progressReporter} from './asset-cache.mjs';
const base=new URL('../../assets/lumen/',import.meta.url),urls=new Map(),decoded=new Map();
let manifestPromise,fontPromise;
const titlePreview='title/scene-preview.webp',titleScene='title/scene.webp';
let titleUpgrade;
async function manifest(){
 if(!manifestPromise){
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),10000);
  manifestPromise=fetch(new URL('menu-manifest.json',base),{cache:'no-store',signal:controller.signal})
   .then(r=>{if(!r.ok)throw new Error('Menu manifest unavailable');return r.json();})
   .catch(e=>{manifestPromise=null;throw e;}).finally(()=>clearTimeout(timeout));
 }
 return manifestPromise;
}
export const assetURL=name=>urls.get(name)||new URL(name,base).href;
export function assetHTML(html){return html.replace(/\/static\/assets\/lumen\/([a-zA-Z0-9_./-]+)/g,(original,name)=>urls.get(name)||original);}
async function batch(entries,onProgress,{recover=false}={}){
 const report=progressReporter(entries,onProgress);let cursor=0;report(null,0);
 await Promise.all(Array.from({length:Math.min(3,entries.length)},async()=>{
  while(cursor<entries.length){const entry=entries[cursor++];
   const bytes=await assetBytes(entry,(size,phase)=>report(entry,size,phase),{recover});
   if(!urls.has(entry.file))urls.set(entry.file,URL.createObjectURL(new Blob([bytes],{type:entry.file.endsWith('.mp4')?'video/mp4':entry.file.endsWith('.webp')?'image/webp':entry.file.endsWith('.png')?'image/png':entry.file.endsWith('.jpg')?'image/jpeg':'font/ttf'})));
   if(/\.(png|webp|jpg)$/.test(entry.file)&&!decoded.has(entry.file)){
    const img=new Image();img.src=urls.get(entry.file);await img.decode();decoded.set(entry.file,img);
   }
  }
 }));report(null,0,'decode');
}
export const menuSceneURL=()=>assetURL(decoded.has(titleScene)?titleScene:titlePreview);
function upgradeTitle(entry){
 if(!entry||titleUpgrade||decoded.has(titleScene)||navigator.connection?.saveData)return;
 titleUpgrade=batch([entry]).then(()=>{
  document.querySelectorAll('img[data-lumen-title-scene]').forEach(image=>{image.src=menuSceneURL();});
 }).catch(()=>{}).finally(()=>{titleUpgrade=null;});
}
const CORE_UI=['fonts/Tektur-game.ttf','ui.png','panel.png','weapons.png','arsenal.png','expedition.png','expansion-items.png','scout.png'];
function installSprites(){
 for(const [file,id]of [['ui.png','ui'],['panel.png','panel'],['weapons.png','weapons'],['arsenal.png','arsenal'],['expedition.png','expedition'],['expansion-items.png','expansion'],['scout.png','scout']]){
  if(urls.has(file))document.documentElement.style.setProperty('--lumen-cached-'+id,`url("${assetURL(file)}")`);
 }
}
async function font(){
 fontPromise ||= (async()=>{const face=new FontFace('LumenSquare',`url("${assetURL('fonts/Tektur-game.ttf')}")`);await face.load();document.fonts.add(face);})().catch(error=>{fontPromise=null;throw error;});
 await fontPromise;
}
function finish(onProgress){onProgress?.({phase:'ready',percent:100,remainingSeconds:0});}
export async function preloadMenu(onProgress){
 const {files}=await manifest();
 const names=[titlePreview,'title/brand.webp','title/actions.webp','menu-coin.png'];
 const entries=names.map(name=>files.find(entry=>entry.file===name));
 if(entries.some(entry=>!entry))throw new Error('Incomplete title assets');
 await batch(entries,onProgress);
 document.documentElement.style.setProperty('--lumen-menu-coin','url("'+assetURL('menu-coin.png')+'")');
 finish(onProgress);
 upgradeTitle(files.find(entry=>entry.file===titleScene));
}
async function sceneEntries(scene,hero,previewLandscape){
 const value=await manifest(),world=scene.map||'garden';
 const names=new Set([...CORE_UI,`story-world-${world}-small.webp`,...(!previewLandscape?[`story-world-${world}.webp`]:[]),`story-hero-${hero}.png`,...(scene.portrait?[`story-${scene.portrait}.png`]:[])]);
 const entries=[...value.files,...value.scenes].filter(e=>names.has(e.file));
 if(entries.length!==names.size)throw new Error('Incomplete scene manifest');
 return entries;
}
export async function warmScene(scene,hero,canContinue){
 if(!canContinue())return false;
 for(const entry of await sceneEntries(scene,hero,false)){
  if(!canContinue())return false;
  await assetBytes(entry,undefined,{recover:true,priority:'low'});
 }
 return true;
}
export async function preloadScene(scene,hero,onProgress,{previewLandscape=false}={}){
 const entries=await sceneEntries(scene,hero,previewLandscape);
 let last;
 await batch(entries,value=>{last=value;onProgress?.(value);},{recover:true});installSprites();await font();
 onProgress?.({...last,phase:'ready'});
}
export async function loadSceneDetail(world){
 const value=await manifest(),file=`story-world-${world}.webp`;
 const entry=value.scenes.find(item=>item.file===file);
 if(!entry)throw new Error('Incomplete scene manifest');
 await batch([entry]);
 return assetURL(file);
}
