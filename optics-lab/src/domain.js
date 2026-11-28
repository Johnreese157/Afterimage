/* Independent state contract. View values never enter an optical cache key. */
(() => {
 'use strict'; const O=globalThis.OpticsLab;
 const structuralDefaults=Object.fromEntries(Object.entries(O.data['structural-eye'].fields).map(([k,v])=>[k,v[0]])),structuralKeys=Object.keys(structuralDefaults);
 const defaults=Object.freeze({eyeModel:'reference-v1',...structuralDefaults,axialM:.024,authority:'prescription',eyeSphereD:0,eyeCylinderD:0,eyeAxisRad:0,
   sphereD:0,cylinderD:0,axisRad:0,vertexM:.012,corrected:false,pupilM:.003,
   distanceM:10,infinity:true,targetMode:'scene',nearDistanceM:.1,nearWidthM:.01,
   age:25,capacityMode:'age',capacityD:6,responseMode:'relaxed',responseD:0,
   addD:0,design:'single',gazeYM:0,material:'cr39',frontRadiusM:.08,centreM:.002,edgeM:.0015,
   frameWidthM:.052,frameHeightM:.038,frameShape:'ellipse',decentreXM:0,decentreYM:0,
   lensAuthority:'prescription',backRadiusXM:.08,backRadiusYM:.08,conic:0,
   mechanism:'none',polarAngleRad:0,polarInput:'linear',uv:0,exposureS:0,filterStrength:0,coatingIndex:1.38,
   traceModel:'equivalent',fieldXRad:0,fieldYRad:0,wearXM:0,wearYM:0,tiltXRad:0,tiltYRad:0});
 const ranges={axialM:[.021,.029],eyeSphereD:[-10,8],eyeCylinderD:[-6,0],eyeAxisRad:[0,Math.PI],sphereD:[-10,8],cylinderD:[-6,0],axisRad:[0,Math.PI],vertexM:[.006,.025],pupilM:[.002,.005],distanceM:[.2,1000],age:[20,75],capacityD:[0,10],responseD:[0,10],addD:[0,4],gazeYM:[-.025,.025],frontRadiusM:[.045,.2],centreM:[.001,.012],edgeM:[.001,.006],frameWidthM:[.025,.08],frameHeightM:[.02,.07],decentreXM:[-.015,.015],decentreYM:[-.015,.015],backRadiusXM:[-.5,.5],backRadiusYM:[-.5,.5],conic:[-3,1],polarAngleRad:[0,Math.PI],uv:[0,1],exposureS:[0,600],filterStrength:[0,1],coatingIndex:[1.1,1.8]};
 Object.assign(ranges,Object.fromEntries(Object.entries(O.data['structural-eye'].fields).map(([k,v])=>[k,[v[1],v[2]]])));
 const enums={eyeModel:['reference-v1','structural-v2'],authority:['geometry','prescription'],responseMode:['relaxed','auto','manual'],capacityMode:['age','manual'],design:['single','bifocal','progressive'],material:['cr39','trivex','pc','mr8','mr7','mr174'],frameShape:['ellipse','round','rectangle'],lensAuthority:['prescription','geometry'],mechanism:['none','ar','photo','polar','blue','asphere'],polarInput:['linear','unpolarised']};
 function validate(s){
   if(Object.keys(s).some(k=>!Object.hasOwn(defaults,k)))throw Error('state:unknownField');
   for(const [k,[lo,hi]] of Object.entries(ranges)) if(!Number.isFinite(s[k])||s[k]<lo||s[k]>hi)throw Error('range:'+k);
   for(const [k,values] of Object.entries(enums)) if(!values.includes(s[k]))throw Error('choice:'+k);
   for(const k of ['corrected','infinity'])if(typeof s[k]!=='boolean')throw Error('boolean:'+k);
   if(s.sphereD+s.cylinderD < -16)throw Error('range:principalPower');
   if(s.lensAuthority==='geometry'&&(Math.abs(s.backRadiusXM)<.02||Math.abs(s.backRadiusYM)<.02))throw Error('geometry:radius');
   if(s.eyeModel==='structural-v2'&&O.eyeModel)O.eyeModel.compile(s,0);
   return s;
 }
 function make(patch={}){return validate({...defaults,...patch});}
 function freeze(x){if(x&&typeof x==='object'){Object.values(x).forEach(freeze);Object.freeze(x);}return x;}
 function clone(x){return JSON.parse(JSON.stringify(x));}
 function key(s){return JSON.stringify(s,Object.keys(defaults).sort());}
 // Dependencies of the eye solve, after any geometry-to-power conversion.
 function opticalKey(s){const basic=[...(s.eyeModel==='structural-v2'?['structural-v2',...structuralKeys.map(k=>s[k])]:[s.authority,s.authority==='geometry'?s.axialM:s.eyeSphereD,s.eyeCylinderD,s.eyeAxisRad]),s.pupilM,s.age,s.capacityMode,s.capacityD,s.responseMode,s.responseMode==='manual'?s.responseD:0,s.targetMode==='nearTarget'?s.nearDistanceM:s.infinity?0:s.distanceM,s.corrected?s.sphereD:0,s.corrected?s.cylinderD:0,s.corrected?s.axisRad:0,s.corrected?s.vertexM:0,s.corrected?s.design:'single',s.corrected?s.addD:0,s.corrected?s.gazeYM:0];if(s.traceModel==='surfaces')basic.push('surfaces-1',s.fieldXRad,s.fieldYRad,...(s.corrected?[s.wearXM,s.wearYM,s.tiltXRad,s.tiltYRad,...O.spectacle.geometryKeys.map(k=>s[k])]:[]));return JSON.stringify(basic);}
 // Explicit ownership lists also keep presets and matched comparisons from
 // accidentally replacing dormant lens settings or copying a second eye.
 const eyeKeys=['eyeModel',...structuralKeys,'axialM','authority','eyeSphereD','eyeCylinderD','eyeAxisRad','pupilM','age','capacityMode','capacityD','responseMode','responseD'];
 const presets=[
   ['emmetropia',0,0,25,6,'relaxed',10,true],
   ['lowMyopia',-1.5,0,25,6,'relaxed',10,true],
   ['moderateMyopia',-4,0,25,6,'relaxed',10,true],
   ['highMyopia',-8,0,25,6,'relaxed',10,true],
   ['hyperopia',2,0,25,6,'auto',10,true],
   ['astigmatism',1,-2,25,6,'relaxed',10,true],
   ['presbyopia',0,0,60,.5,'auto',.3,false],
   ['myopicPresbyopia',-4,0,60,.5,'auto',.3,false],
   ['highMyopicAstigmatism',-8,-2,25,6,'relaxed',10,true]
 ].map(([id,eyeSphereD,eyeCylinderD,age,capacityD,responseMode,distanceM,infinity])=>freeze({id,patch:{eyeModel:'reference-v1',authority:'prescription',axialM:.024,eyeSphereD,eyeCylinderD,eyeAxisRad:0,pupilM:.003,age,capacityMode:'manual',capacityD,responseMode,responseD:0,distanceM,infinity,corrected:false,targetMode:'scene',nearDistanceM:.1,nearWidthM:.01}}));
 function preset(id){const p=presets.find(p=>p.id===id);if(!p)throw Error('preset:id');return {...clone(p.patch),eyeModel:'reference-v1'};}
 // Schema 1 predates the separate near target. Preserve every old setting;
 // only the three newly introduced settings receive defaults.
 const surfaceKeys=['traceModel','fieldXRad','fieldYRad','wearXM','wearYM','tiltXRad','tiltYRad'];
 const referenceKeys=Object.keys(defaults).filter(k=>k!=='eyeModel'&&!structuralKeys.includes(k));
 const oldKeys=referenceKeys.filter(k=>!surfaceKeys.includes(k)),legacyKeys=oldKeys.filter(k=>!['targetMode','nearDistanceM','nearWidthM'].includes(k));
 function readState(s,schema=2){if(![1,2,3,4].includes(schema)||!(schema===1?legacyKeys:schema===2?oldKeys:schema===3?referenceKeys:Object.keys(defaults)).every(k=>Object.hasOwn(s||{},k)))throw Error('file:state');if(schema<3&&surfaceKeys.some(k=>Object.hasOwn(s||{},k))&&!surfaceKeys.every(k=>Object.hasOwn(s,k)))throw Error('file:state');if(schema<4&&s.eyeModel==='structural-v2')throw Error('file:version');return make(s);}
 class Store {
   constructor(){this.state=make({traceModel:'surfaces'});this.revision=0;this.previous=null;this.result=null;this.snapshots={};}
   set(patch){const s=make({...this.state,...patch});this.previous=clone(this.state);this.state=s;return ++this.revision;}
   undo(){if(!this.previous)return false;const p=this.previous;this.previous=clone(this.state);this.state=p;this.revision++;return true;}
   accept(revision,result){if(revision!==this.revision)return false;this.result=freeze({...result,revision});return true;}
   capture(slot,scene,projection){this.snapshots[slot]=freeze(clone({schema:1,state:this.state,scene,projection,model:O.data.models.id,version:O.data.models.version}));return this.snapshots[slot];}
   restore(snap){if(snap?.schema!==1||snap.model!==O.data.models.id||(snap.version&&snap.version!==O.data.models.version))throw Error('snapshot:version');const s=make(snap.state);this.previous=clone(this.state);this.state=s;++this.revision;return clone(snap);}
 }
 ranges.nearDistanceM=[.05,.2];ranges.nearWidthM=[.001,.02];enums.targetMode=['scene','nearTarget'];
 Object.assign(ranges,{fieldXRad:[-Math.PI/22.5,Math.PI/22.5],fieldYRad:[-Math.PI/22.5,Math.PI/22.5],wearXM:[-.006,.006],wearYM:[-.006,.006],tiltXRad:[-Math.PI/18,Math.PI/18],tiltYRad:[-Math.PI/18,Math.PI/18]});enums.traceModel=['surfaces','equivalent'];
 O.domain={structuralKeys,structuralDefaults,defaults,ranges,enums,eyeKeys,presets,preset,readState,make,validate,clone,freeze,key,opticalKey,Store,mm:m=>m*1000,m:mm=>mm/1000,deg:r=>r*180/Math.PI,rad:d=>d*Math.PI/180};
})();
