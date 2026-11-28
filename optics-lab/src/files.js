/* Portable experiments: bounded image pool; old inline files remain readable. */
(() => {
 'use strict';const O=globalThis.OpticsLab,D=O.domain;
 const learningIds=['near','response','pupil','axis','addition','vertex',...Array.from({length:13},(_,i)=>'structure-'+String(i+1).padStart(2,'0'))];
 const maxBytes=80000000,maxImageChars=12000000;
 function validateLearning(value){
   if(!value||value.schema!==1||typeof value.notes!=='string'||value.notes.length>4000||!Array.isArray(value.completed)||value.completed.length>learningIds.length||new Set(value.completed).size!==value.completed.length||value.completed.some(id=>!learningIds.includes(id))||Object.keys(value).some(k=>!['schema','notes','completed','summary','experiments'].includes(k)))throw Error('file:learning');
   if(value.summary!==undefined){const s=value.summary;if(!s||s.schema!==1||typeof s.stateKey!=='string'||s.stateKey.length>10000||typeof s.sceneId!=='string'||s.sceneId.length>120||!['surfaces','equivalent'].includes(s.traceModel)||typeof s.corrected!=='boolean'||['rmsM','retinalErrorM','responseD','capacityD'].some(k=>!Number.isFinite(s[k]))||!(s.distanceM===null||Number.isFinite(s.distanceM)&&s.distanceM>0)||Object.keys(s).some(k=>!['schema','stateKey','sceneId','traceModel','rmsM','retinalErrorM','responseD','capacityD','distanceM','corrected'].includes(k)))throw Error('file:learning');}
   if(value.experiments!==undefined){
    const list=value.experiments;if(!Array.isArray(list)||list.length>13||new Set(list.map(v=>v?.id)).size!==list.length)throw Error('file:learning');
    for(const x of list){if(!x||!learningIds.includes(x.id)||!x.id.startsWith('structure-')||Object.keys(x).some(k=>!['id','baseline','steps'].includes(k))||!Array.isArray(x.steps)||x.steps.length<2||x.steps.length>4)throw Error('file:learning');D.readState(x.baseline,4);
     for(const step of x.steps){if(!step||Object.keys(step).some(k=>!['state','sceneId','summary'].includes(k))||!['astigmatism','nightRoad'].includes(step.sceneId))throw Error('file:learning');D.readState(step.state,4);validateLearning({schema:1,notes:'',completed:[],summary:step.summary});if(step.summary?.stateKey!==D.key(step.state)||step.summary?.sceneId!==step.sceneId)throw Error('file:learning');}
    }
   }
   // Stored summaries are evidence from export, never solver inputs.
   return D.clone(value);
 }
 const scenes=raw=>[raw.scene,...Object.values(raw.snapshots||{}).map(s=>s.scene)];
 function poolCheck(images){if(!Array.isArray(images)||images.length>6||images.some(s=>typeof s!=='string'||s.length>maxImageChars||!/^data:image\/(png|jpeg|webp);base64,/.test(s)))throw Error('file:assets');}
 function pack(bundle){
   if(bundle.learning!==undefined)validateLearning(bundle.learning);
   const raw=D.clone(bundle),images=[],ids=new Map();raw.schema=3;if(raw.state?.traceModel){raw.stateSchema=3;raw.traceVersion='spectacle-surfaces-1';}if([raw.state,...Object.values(raw.snapshots||{}).map(x=>x.state)].some(s=>s&&(s.eyeModel==='structural-v2'||D.structuralKeys.some(k=>s[k]!==undefined&&s[k]!==D.defaults[k])))){raw.stateSchema=4;raw.eyeVersion='structural-v2';}
   for(const scene of scenes(raw))for(const [owner,key] of [[scene.asset,'data'],[scene.depth,'image']])if(owner?.[key]!==undefined){
     const data=owner[key];if(typeof data!=='string')throw Error('file:assets');
     if(!ids.has(data)){ids.set(data,images.length);images.push(data);}owner[key]={image:ids.get(data)};
   }
   poolCheck(images);raw.images=images;
   const text=JSON.stringify(raw);if(new TextEncoder().encode(text).length>maxBytes)throw Error('file:size');
   return text;
 }
 function unpack(raw){
   if(raw?.learning!==undefined)validateLearning(raw.learning);
   if(!raw||![1,2,3].includes(raw.schema))throw Error('file:version');if(raw.stateSchema!==undefined&&(![3,4].includes(raw.stateSchema)||raw.traceVersion!=='spectacle-surfaces-1'||(raw.stateSchema===4&&raw.eyeVersion!=='structural-v2')))throw Error('file:version');
   if(raw.eyeVersion!==undefined&&raw.eyeVersion!=='structural-v2')throw Error('file:version');if(raw.schema!==3)return raw;
   poolCheck(raw.images);const out=D.clone(raw),used=new Set();
   if(!out.snapshots||typeof out.snapshots!=='object'||Array.isArray(out.snapshots)||Object.keys(out.snapshots).some(k=>!['A','B'].includes(k)))throw Error('file:snapshots');
   for(const scene of scenes(out)){
     if(!scene?.asset||!scene.depth)throw Error('file:scene');
     for(const [owner,key] of [[scene.asset,'data'],[scene.depth,'image']])if(owner[key]!==undefined){const ref=owner[key];
       if(!ref||typeof ref!=='object'||Object.keys(ref).length!==1||!Number.isInteger(ref.image)||ref.image<0||ref.image>=out.images.length)throw Error('file:assets');
       used.add(ref.image);owner[key]=out.images[ref.image];
     }
   }
   if(used.size!==out.images.length)throw Error('file:assets');
   delete out.images;out.schema=2;return out;
 }
 O.files={pack,unpack,maxBytes,validateLearning};
})();
