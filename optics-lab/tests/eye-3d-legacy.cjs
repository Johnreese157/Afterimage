/* Narrow diagnostic: compare the actual pre-change bytes in the same browser. */
'use strict';
module.exports=async({evaluate,call,ready,sleep,resources,root,out,file})=>{
 const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process'),{pathToFileURL}=require('node:url'),rows=[];
 for(const revision of ['refs/backup/20261101-before-optics-day-night','refs/backup/20261101-before-eye-3d','current']){
  const bytes=revision==='current'?fs.readFileSync(file):execFileSync('git',['show',revision+':optics-lab/dist/OPTICS-LAB.html'],{cwd:root,maxBuffer:15000000});
  const target=path.join(resources.downloads,'legacy-'+rows.length+'.html');fs.writeFileSync(target,bytes);await call('Page.navigate',{url:pathToFileURL(target).href});await ready();
  const versions={};for(const version of ['1.0','2.0','3.0','4.0']){await evaluate(`OpticsLab.debug.loadScene(OpticsLab.scene.builtin('office','${version}'))`);await ready();await sleep(150);
   versions[version]=await evaluate(`(async()=>{const O=OpticsLab,d=O.debug,c=d.renderer.canvas,hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');return {source:await hash(d.resource.pixels.data),output:await hash(await (await new Promise(r=>c.toBlob(r))).arrayBuffer()),state:O.domain.key(d.store.state),width:c.width,height:c.height};})()`);
  }
  rows.push({revision,sha256:crypto.createHash('sha256').update(bytes).digest('hex'),versions});
  if(revision==='current'){
   await evaluate('document.getElementById("theme").value="warm";document.getElementById("theme").dispatchEvent(new Event("change",{bubbles:true}))');
   const context=[];for(const lang of ['zh','en','ja'])for(const scale of [2,1]){await call('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:scale,mobile:false});await evaluate(`document.getElementById('language').value='${lang}';document.getElementById('language').dispatchEvent(new Event('change',{bubbles:true}));`);await ready();context.push({lang,scale,...await evaluate(`(async()=>{const O=OpticsLab,s=O.scene.builtin('office','2.0'),r=await O.scene.prepare(s),h=await crypto.subtle.digest('SHA-256',r.pixels.data);return {source:Array.from(new Uint8Array(h),v=>v.toString(16).padStart(2,'0')).join('')};})()`)});}
   rows.at(-1).context=context;
   rows.at(-1).canvasBackends=await evaluate(`(async()=>{const O=OpticsLab,s=O.scene.builtin('office','2.0'),original=HTMLCanvasElement.prototype.getContext,rows=[];try{for(const cpu of [false,true]){HTMLCanvasElement.prototype.getContext=function(name,opts){return original.call(this,name,name==='2d'?{...opts,willReadFrequently:cpu}:opts)};const r=await O.scene.prepare(s),h=await crypto.subtle.digest('SHA-256',r.pixels.data);rows.push({cpu,source:Array.from(new Uint8Array(h),v=>v.toString(16).padStart(2,'0')).join('')});}}finally{HTMLCanvasElement.prototype.getContext=original;}return rows;})()`);
  }
 }
 fs.writeFileSync(path.join(out,'legacy-diagnostic.json'),JSON.stringify(rows,null,2));console.log(JSON.stringify(rows.map(r=>({revision:r.revision,v2:r.versions['2.0']}))));
};
