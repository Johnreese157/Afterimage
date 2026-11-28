/* Versioned observation environments. No eye state, storage or controller here. */
(() => {
 'use strict';const O=globalThis.OpticsLab,N=O.data['night-road'];
 const profile={id:'geometric-light-v1',samples:129,lightSamples:2049,exposure:1,tone:'linear'};
 const matches=s=>s?.asset?.kind==='procedural'&&((s.id==='office'&&s.sceneVersion==='5.0')||(['astigmatism','nightRoad'].includes(s.id)&&s.sceneVersion==='1.0'));
 function create(id){
   if(id==='office'){const s=O.scene.builtin('office','4.0');s.sceneVersion='5.0';s.render={...profile};s.projection.eyeField='local';return s;}
   if(!['astigmatism','nightRoad'].includes(id))throw Error('scene:schema');
   const night=id==='nightRoad',targets=night?N.targets:[{id:'radial-target',uv:[.265,.49],distanceM:5},{id:'line-target',uv:[.735,.49],distanceM:5},{id:'oblique-target',uv:[.265,.91],distanceM:5},{id:'point-target',uv:[.735,.91],distanceM:5}];
   return {schema:1,id,titleKey:night?id:'astigScene',sceneVersion:'1.0',asset:{id:night?'night-road-v1':'astigmatism-v1',kind:'procedural',width:night?1440:1200,height:night?900:750,colourSpace:'sRGB',orientation:1,...(night?{sha256:N.asset.sha256}:{})},projection:{eyeField:'local',kind:'rectilinear',horizontalFovRad:.65,fit:'contain',targetScale:'angular',targetWidthM:.04},depth:{id:id+'-depth-v1',version:'1.0',mode:'paired',reference:'front-cornea',units:'m',encoding:'metric',nearM:.2,farM:200,direction:'vertical',provenance:night?N.provenance:'All targets lie on one explicitly assigned plane; fixed angular size, not a clinical acuity test.'},targets:O.domain.clone(targets),render:{...profile,tone:night?'reinhard':'linear'},...(night?{}:{observation:{distanceM:5,polarity:'dark'}}),license:night?'Project-generated artwork; src/media/night-road-v1':'Original code-drawn observation targets',source:'optics-lab/src/scene-environments.js',limitations:N.limitations,rawBlur:'none'};
 }
 function validate(s){
   if(!matches(s))throw Error('scene:version');const expected=s.id==='office'?{width:1440,height:900,targets:O.officeArt.targets}:create(s.id),a=s.asset;
   if(a.width!==(expected.asset?.width??expected.width)||a.height!==(expected.asset?.height??expected.height))throw Error('scene:size');
   if(s.id==='office'&&(a.sha256!==O.officeArt.assetHash||a.id!=='original-office-v3'||s.depth.id!=='office-depth-v4'||s.depth.version!=='4.0'))throw Error('scene:assetVersion');
   if(s.id==='nightRoad'&&(s.depth.mode!=='paired'||s.depth.image||a.sha256!==N.asset.sha256||a.id!=='night-road-v1'))throw Error('scene:assetVersion');
   const targets=expected.targets;if(s.targets.length!==targets.length||targets.some(t=>!s.targets.some(v=>v.id===t.id&&v.uv.every((u,i)=>Math.abs(u-t.uv[i])<1e-10))))throw Error('scene:targets');
   const p=s.render;if(!p||Object.keys(p).sort().join()!==Object.keys(profile).sort().join()||p.id!==profile.id||p.samples!==129||p.lightSamples!==2049||p.exposure!==1||p.tone!==(s.id==='nightRoad'?'reinhard':'linear'))throw Error('scene:renderProfile');
   if(s.id==='astigmatism'){const o=s.observation;if(!o||!Number.isFinite(o.distanceM)||o.distanceM<.2||o.distanceM>1000||!['dark','light'].includes(o.polarity)||s.targets.some(t=>t.distanceM!==o.distanceM)||s.depth.mode!=='paired'||s.depth.image)throw Error('scene:observation');}
 }
 let nightArtwork=null,pending=null;
 async function artwork(s){
   if(s.id==='office')return O.officeArt.prepareArtwork();
   if(s.id==='astigmatism')return chart(s);
   if(nightArtwork)return nightArtwork;if(pending)return pending;
   pending=(async()=>{const im=await O.scene.decode(O.assets.nightRoadV1),c=document.createElement('canvas');if(im.width!==N.nativeWidth||im.height!==N.nativeHeight)throw Error('scene:alignment');c.width=1440;c.height=900;const g=c.getContext('2d'),cropH=im.width*900/1440;g.drawImage(im,0,(im.height-cropH)/2,im.width,cropH,0,0,c.width,c.height);
     // Sharp, language-neutral symbols on the existing sign surfaces.
     g.strokeStyle='#d6dfcf';g.lineWidth=3;g.beginPath();g.moveTo(1050,392);g.lineTo(1050,366);g.moveTo(1042,374);g.lineTo(1050,366);g.lineTo(1058,374);g.stroke();
     nightArtwork=c;return c;})();try{return await pending;}finally{pending=null;}
 }
 function chart(s){const c=document.createElement('canvas');c.width=1200;c.height=750;const g=c.getContext('2d'),dark=s.observation.polarity==='dark';g.fillStyle=dark?'#11191c':'#eae8df';g.fillRect(0,0,1200,750);g.strokeStyle=dark?'#8a918d':'#7d8179';g.lineWidth=1;g.strokeRect(22.5,22.5,1155,705);g.strokeStyle=dark?'#344044':'#cccac0';g.beginPath();g.moveTo(600,50);g.lineTo(600,700);g.moveTo(50,410);g.lineTo(1150,410);g.stroke();const ink=dark?'#e8e4d7':'#10191b';
   const radial=[318,240];g.strokeStyle=ink;g.lineWidth=2;for(let a=0;a<Math.PI;a+=Math.PI/12){g.beginPath();g.moveTo(radial[0]-120*Math.cos(a),radial[1]-120*Math.sin(a));g.lineTo(radial[0]+120*Math.cos(a),radial[1]+120*Math.sin(a));g.stroke();}
   // Matched horizontal / vertical pairs have equal stroke widths and spacing.
   g.fillStyle=ink;for(let i=0;i<9;i++){g.fillRect(750+i*9,180,3,120);g.fillRect(906,180+i*9,120,3);}
   for(const [cx,angle] of [[250,Math.PI/4],[390,-Math.PI/4]]){g.save();g.translate(cx,563);g.rotate(angle);for(let i=-5;i<=5;i++)g.fillRect(i*9,-64,3,128);g.restore();}
   // Point sources are constructed in linear light after this base image.
   if(!dark){g.fillStyle=ink;for(const x of [810,880,950]){g.beginPath();g.arc(x,563,2.5,0,Math.PI*2);g.fill();}}
   return c;
 }
 const inside=(x,y,poly)=>{let hit=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [a,b]=poly[i],[c,d]=poly[j];if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)hit=!hit;}return hit;};
 let leafDistances=null;
 function foliage(){if(leafDistances)return leafDistances;const d=O.data['night-depth'];if(d.assetSha256!==N.asset.sha256||d.width!==N.nativeWidth||d.height!==N.nativeHeight)throw Error('scene:assetVersion');const map=new Float32Array(1440*900),scale=1440/d.width,crop=(d.height-d.width*900/1440)/2;
   for(const layer of d.layers)for(const [y,...spans] of layer.spans){const yy=Math.round((y-crop)*scale);if(yy<0||yy>=900)continue;for(let i=0;i<spans.length;i+=2){const a=Math.max(0,Math.round(spans[i]*scale)),b=Math.min(1440,Math.round(spans[i+1]*scale));map.fill(layer.distanceM,yy*1440+a,yy*1440+b);}}leafDistances=map;return map;
 }
 function sampler(s){if(s.id==='office')return O.officeDepth.sampler(s);if(s.id==='astigmatism')return ()=>s.observation.distanceM;
   const leaves=foliage();
   const distance=id=>s.targets.find(t=>t.id===id)?.distanceM;
   return (u,v)=>{
     // Continuous inverse-distance floor and facade planes; silhouettes override.
     if(v>.914)return .75;
     if(u>.487&&u<.515&&v>.44&&v<.49)return distance('far-street');
     if(inside(u,v,[[.533,.478],[.549,.473],[.583,.475],[.597,.498],[.6,.55],[.534,.55]]))return distance('oncoming');
     if(inside(u,v,[[.443,.478],[.471,.474],[.479,.493],[.477,.521],[.44,.521]]))return distance('tail-car');
     if(u>.706&&u<.756&&v>.392&&v<.449)return distance('road-sign');
     for(const light of N.lights){const [x,y]=light.uv;if(Math.abs(u-x)<(light.radius[0]+3)/1440&&Math.abs(v-y)<(light.radius[1]+3)/900)return light.target?distance(light.target):light.distanceM;}
     if(u>.698&&u<.711&&v>.237&&v<.576)return distance('middle-lamp');
     if(u>.792&&u<.805&&v>.085&&v<.706)return distance('near-lamp');
     const leaf=leaves[Math.min(899,Math.floor(v*900))*1440+Math.min(1439,Math.floor(u*1440))];if(leaf)return leaf;
     const roadEdge=.5+(.5-v)*1.22;
     if(v>.49&&u>roadEdge&&u<1-roadEdge)return 1/(.005+(v-.49)/.424*.245);
     // Street sides recede continuously towards the same vanishing region.
     if(u<.49)return 1/(.005+Math.max(0,.49-u)*.12);
     if(u>.51)return 1/(.005+Math.max(0,u-.51)*.12);
     return 200;
   };
 }
 function lights(s){if(s.id==='nightRoad')return N.lights.map(l=>({...l,distanceM:l.target?s.targets.find(t=>t.id===l.target).distanceM:l.distanceM}));if(s.id==='astigmatism'&&s.observation.polarity==='dark')return [810,880,950].map(x=>({uv:[x/1200,563/750],radius:[2.5,2.5],distanceM:s.observation.distanceM,rgb:[1,1,1]}));return [];}
 O.environments={profile,matches,create,validate,artwork,sampler,lights,ids:['office','astigmatism','nightRoad','chart','custom']};
})();
