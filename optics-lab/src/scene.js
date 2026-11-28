/* Background pixels are immutable. Depth, effects and HUD are separate layers. */
(() => {
 'use strict';const O=globalThis.OpticsLab;
 const targets=[{id:'reading',uv:[.23,.85],distanceM:.3},{id:'screen',uv:[.69,.68],distanceM:.7},{id:'label',uv:[.14,.49],distanceM:1.5},{id:'bench',uv:[.47,.47],distanceM:4},{id:'shelf',uv:[.82,.28],distanceM:7},{id:'clock',uv:[.48,.17],distanceM:9.5}];
 const modernOffice=s=>s.id==='office'&&s.asset.kind==='procedural'&&s.sceneVersion==='2.0';
 const artOffice=s=>s.id==='office'&&s.asset.kind==='procedural'&&['3.0','4.0'].includes(s.sceneVersion);
 const fullDepth=s=>artOffice(s)&&s.sceneVersion==='4.0';
 function builtin(id='office',version=id==='office'?'5.0':'1.0'){
   if((id==='office'&&version==='5.0')||(['astigmatism','nightRoad'].includes(id)&&version==='1.0'))return O.environments.create(id);
   if(!['1.0','2.0','3.0','4.0'].includes(version)||(version!=='1.0'&&id!=='office'))throw Error('scene:version');
   const s={schema:1,sceneVersion:'1.0',id,titleKey:id,asset:{id:'original-'+id,kind:'procedural',width:960,height:600,colourSpace:'sRGB',orientation:1},
    projection:{kind:'rectilinear',horizontalFovRad:.65,fit:'contain',targetScale:'angular',targetWidthM:.04},depth:{id:id+'-depth',version:'1.0',mode:'paired',reference:'front-cornea',units:'m',encoding:'metric',nearM:.3,farM:10,direction:'vertical',provenance:'Authored geometry; synthetic distances, not estimated from a photograph.'},targets:O.domain.clone(targets).map((t,i)=>id==='chart'?{...t,uv:[(175+i%3*310)/960,(160+Math.floor(i/3)*280)/600]}:t),license:'Original procedural artwork for this project',source:'optics-lab/src/scene.js',limitations:['Single-image depth cannot reveal hidden surfaces. Axial kernels approximate a wide field.'],rawBlur:'none'};
   if(version==='2.0'){s.sceneVersion='2.0';s.asset={...s.asset,id:'original-office-v2',width:O.office.width,height:O.office.height};s.depth={...s.depth,id:'office-depth-v2',version:'2.0',provenance:'Authored 2.5-D observation planes; shared artwork silhouettes, not measured room geometry.'};s.targets=O.domain.clone(O.office.targets);s.source='optics-lab/src/scene-office.js';s.limitations.push('Observation objects use authored constant-distance planes; decorative perspective is not calibrated physical room geometry.');}
   if(version==='3.0'||version==='4.0'){s.sceneVersion=version;s.asset={...s.asset,id:'original-office-v3',sha256:O.officeArt.assetHash,width:O.officeArt.width,height:O.officeArt.height};s.depth={...s.depth,id:'office-depth-v3',version:'3.0',provenance:'Authored observation planes and visible silhouettes, not measured or image-inferred geometry.'};s.targets=O.domain.clone(O.officeArt.targets);s.source='optics-lab/src/scene-office-art.js';s.license='Project-generated artwork; prompt and provenance in src/media/workshop-v3';s.limitations.push(...O.data['office-art'].limitations);}
   if(version==='4.0'){s.depth={...s.depth,id:'office-depth-v4',version:'4.0',farM:40,provenance:O.data['office-depth'].provenance};s.source='optics-lab/src/scene-office-depth.js';s.limitations=O.domain.clone(O.data['office-depth'].limitations);}return s;
 }
 function validate(scene){
   if(scene?.schema!==1||!O.environments.ids.includes(scene.id))throw Error('scene:schema');
   const a=scene.asset,d=scene.depth,p=scene.projection,extended=O.environments.matches(scene);
   if(extended)O.environments.validate(scene);
   else {
     // Imported custom images may retain the validated daylight display profile.
     // A profile never confers registered scene artwork or emitter ownership.
     if(scene.render!==undefined){const expected=O.environments.profile,r=scene.render;if(scene.id!=='custom'||a?.kind!=='embedded'||!r||Object.keys(r).length!==Object.keys(expected).length||Object.keys(expected).some(k=>r[k]!==expected[k]))throw Error('scene:profile');}
     if(scene.observation!==undefined)throw Error('scene:observation');
   }
   if(!a||!Number.isInteger(a.width)||!Number.isInteger(a.height)||a.width<1||a.height<1||a.width*a.height>4000000||a.width>4096||a.height>4096)throw Error('scene:size');
   if(a.kind==='embedded'&&(!/^data:image\/(png|jpeg|webp);base64,/.test(a.data||'')||a.data.length>12000000))throw Error('scene:image');
   if(a.kind==='procedural'&&!extended){const modern=modernOffice(scene),art=artOffice(scene);if(!['1.0','2.0','3.0','4.0'].includes(scene.sceneVersion??'1.0')||(scene.sceneVersion==='2.0'&&!modern)||(['3.0','4.0'].includes(scene.sceneVersion)&&!art))throw Error('scene:version');if(a.width!==((modern||art)?1440:960)||a.height!==((modern||art)?900:600))throw Error('scene:size');if(art&&(a.id!=='original-office-v3'||a.sha256!==O.officeArt.assetHash||d?.id!==(fullDepth(scene)?'office-depth-v4':'office-depth-v3')||d?.version!==scene.sceneVersion))throw Error('scene:assetVersion');}
   if(!['procedural','embedded'].includes(a.kind)||!d||!['paired','template'].includes(d.mode)||d.reference!=='front-cornea'||d.units!=='m'||!['metric','inverse'].includes(d.encoding)||!(d.nearM>=.2&&d.farM<=1000&&d.nearM<d.farM))throw Error('scene:depth');
   if(!p||!Number.isFinite(p.horizontalFovRad)||p.horizontalFovRad<.1||p.horizontalFovRad>1.2||p.fit!=='contain'||p.kind!=='rectilinear')throw Error('scene:projection');
   if(p.eyeField!==undefined&&!['local','field'].includes(p.eyeField))throw Error('scene:eyeField');
   if(p.targetScale!==undefined&&!['angular','physicalSize'].includes(p.targetScale))throw Error('scene:targetScale');if(p.targetWidthM!==undefined&&(!Number.isFinite(p.targetWidthM)||p.targetWidthM<.001||p.targetWidthM>.04))throw Error('scene:targetSize');
   if(!Array.isArray(scene.targets)||scene.targets.length>24)throw Error('scene:targets');
   for(const t of scene.targets)if(typeof t.id!=='string'||!/^[a-z0-9-]{1,32}$/.test(t.id)||!Array.isArray(t.uv)||t.uv.length!==2||t.uv.some(v=>!Number.isFinite(v)||v<0||v>1)||!Number.isFinite(t.distanceM)||t.distanceM<.2||t.distanceM>1000)throw Error('scene:targets');
   if(new Set(scene.targets.map(t=>t.id)).size!==scene.targets.length)throw Error('scene:targets');
   if(a.kind==='procedural'&&!extended&&(scene.id==='custom'||scene.targets.length!==6))throw Error('scene:targets');
   if(modernOffice(scene)&&O.office.targets.some(t=>!scene.targets.some(v=>v.id===t.id&&v.uv.every((u,i)=>Math.abs(u-t.uv[i])<1e-10))))throw Error('scene:targets');
   if(artOffice(scene)&&O.officeArt.targets.some(t=>!scene.targets.some(v=>v.id===t.id&&v.uv.every((u,i)=>Math.abs(u-t.uv[i])<1e-10))))throw Error('scene:targets');
   if(d.mode==='paired'&&!d.image&&!extended&&(a.kind!=='procedural'||scene.id==='custom'||scene.targets.length!==6))throw Error('scene:missingDepth');
   if(d.mode==='template'&&!['vertical','horizontal'].includes(d.direction))throw Error('scene:direction');
   if(d.image&&(!/^data:image\/png;base64,/.test(d.image)||d.image.length>12000000))throw Error('scene:depthImage');
   if(d.anchors&&(!Array.isArray(d.anchors)||d.anchors.length>24||d.anchors.some(a=>!Array.isArray(a.uv)||a.uv.length!==2||a.uv.some(x=>!Number.isFinite(x)||x<0||x>1)||!Number.isFinite(a.distanceM)||a.distanceM<.2||a.distanceM>1000)))throw Error('scene:anchors');return scene;
 }
 function rect(ctx,x,y,w,h,fill,stroke){ctx.fillStyle=fill;ctx.fillRect(x,y,w,h);if(stroke){ctx.strokeStyle=stroke;ctx.strokeRect(x,y,w,h);}}
 function artwork(scene){if(artOffice(scene))return O.officeArt.artwork();if(modernOffice(scene))return O.office.artwork(scene);const c=document.createElement('canvas');c.width=960;c.height=600;const g=c.getContext('2d');
   if(scene.id==='chart'){
     rect(g,0,0,960,600,'#efeee6');for(let j=0;j<6;j++){const x=40+j%3*310,y=40+Math.floor(j/3)*280;rect(g,x,y,270,240,'#fff','#1f2525');g.fillStyle='#152323';g.font='24px sans-serif';g.fillText(scene.targets[j].distanceM.toFixed(2)+' m',x+12,y+28);g.save();g.translate(x+135,y+140);const width=targetPixels(scene,j);g.scale(width/180,width/180);for(let a=0;a<180;a+=15){g.rotate(Math.PI/12);rect(g,-90,-1,180,2,'#10191a');}g.restore();g.font='bold 26px monospace';g.fillText('E F P T O Z',x+30,y+220);}
     return c;
   }
   const wall=g.createLinearGradient(0,0,0,600);wall.addColorStop(0,'#d6e5e5');wall.addColorStop(1,'#788e93');rect(g,0,0,960,600,wall);
   g.fillStyle='#9faaa2';g.beginPath();g.moveTo(220,320);g.lineTo(740,320);g.lineTo(960,600);g.lineTo(0,600);g.fill();
   g.strokeStyle='#788d8d';for(let x=-200;x<1200;x+=120){g.beginPath();g.moveTo(480,320);g.lineTo(x,600);g.stroke();}
   for(let y=360;y<600;y+=55){g.beginPath();g.moveTo(0,y);g.lineTo(960,y);g.stroke();}
   // Windows and shelving establish a distant, geometrically stable room.
   rect(g,55,55,265,170,'#f3f0d2','#466569');for(let i=1;i<3;i++){rect(g,55+88*i,55,4,170,'#73908f');}rect(g,55,135,265,4,'#73908f');
   rect(g,720,95,185,150,'#334d51','#192c31');for(let j=0;j<3;j++){rect(g,720,135+j*45,185,5,'#a4b8b4');for(let i=0;i<8;i++)rect(g,732+i*20,100+j*45,12,32,['#a6b3a1','#b3a28b','#809da7'][i%3]);}
   g.fillStyle='#f5f4e5';g.beginPath();g.arc(461,102,37,0,Math.PI*2);g.fill();g.strokeStyle='#263b3e';g.lineWidth=3;g.stroke();for(let i=0;i<12;i++){const a=i*Math.PI/6;g.beginPath();g.moveTo(461+28*Math.sin(a),102+28*Math.cos(a));g.lineTo(461+33*Math.sin(a),102+33*Math.cos(a));g.stroke();}g.beginPath();g.moveTo(461,78);g.lineTo(461,102);g.lineTo(480,115);g.stroke();
   rect(g,345,260,270,16,'#6c5848');rect(g,365,276,12,100,'#334548');rect(g,583,276,12,100,'#334548');rect(g,407,225,108,35,'#dad6bb','#415c61');
   rect(g,70,265,130,75,'#f8eed7','#405a5e');g.fillStyle='#203b3e';g.font='bold 20px monospace';g.fillText('OPTICS',82,295);g.font='16px monospace';g.fillText('1 2 3 4 5',82,321);
   rect(g,80,445,810,155,'#b2a18b');rect(g,550,320,255,155,'#203539','#17282c');rect(g,560,330,235,132,'#ecf2ec');g.fillStyle='#253b3d';g.font='18px monospace';for(let i=0;i<5;i++)g.fillText(['OPTICAL WORKSHOP','1.00  2.00  3.00','A B C D E F G H','0 1 2 3 4 5 6 7','+  −  ×  ÷'][i],568,353+i*23);rect(g,660,475,15,20,'#263c40');rect(g,615,492,100,8,'#263c40');
   g.save();g.translate(215,515);g.rotate(-.12);rect(g,-135,-58,270,116,'#fcf4da','#766b59');g.fillStyle='#2e3331';g.font='bold 22px serif';g.fillText('LIGHT & VISION',-119,-27);g.font='14px serif';['Distance, focus, and detail.','One eye. One response.','Observe. Compare. Verify.'].forEach((t,i)=>g.fillText(t,-119,2+i*23));g.restore();return c;
 }
 function depthAt(scene,u,v){const d=scene.depth;if(O.environments.matches(scene)&&d.mode==='paired'&&!d.image)return O.environments.sampler(scene)(u,v);if(d.mode==='template'){const base=(x,y)=>{const f=Math.max(0,Math.min(1,d.direction==='horizontal'?x:1-y));return d.encoding==='inverse'?1/((1-f)/d.nearM+f/d.farM):d.nearM+f*(d.farM-d.nearM);};let correction=0,total=2000;for(const a of d.anchors||[]){const r2=(u-a.uv[0])**2+(v-a.uv[1])**2;if(r2<1e-16)return a.distanceM;const w=1/(r2*r2);total+=w;correction+=w*(1/a.distanceM-1/base(...a.uv));}return 1/Math.max(.001,Math.min(5,1/base(u,v)+correction/total));}
   if(scene.id==='chart'){return scene.targets[Math.min(1,Math.floor(v*2))*3+Math.min(2,Math.floor(u*3))].distanceM;}
   if(modernOffice(scene))return O.office.sampler(scene)(u,v);
   if(artOffice(scene))return (fullDepth(scene)?O.officeDepth:O.officeArt).sampler(scene)(u,v);
   if(u>.08&&u<.4&&v>.75)return scene.targets[0].distanceM;
   if(u>.57&&u<.84&&v>.53&&v<.8)return scene.targets[1].distanceM;
   if(u>.07&&u<.21&&v>.44&&v<.57)return scene.targets[2].distanceM;
   if(u>.35&&u<.65&&v>.36&&v<.63)return scene.targets[3].distanceM;
   if(u>.74&&u<.95&&v>.15&&v<.42)return scene.targets[4].distanceM;
   if(Math.hypot((u-.48)*1.6,v-.17)<.075)return scene.targets[5].distanceM;
   return v>.53?1/(.1+((v-.53)/.47)*1.4):10;
 }
 async function decode(data){return new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>{if(im.width*im.height>4000000||im.width>4096||im.height>4096){reject(Error('scene:size'));return;}resolve(im);};im.onerror=()=>reject(Error('scene:image'));im.src=data;});}
 async function prepare(scene){validate(scene);scene=O.domain.clone(scene);if(scene.depth.mode==='template'&&!scene.depth.image)for(const t of scene.targets)t.distanceM=depthAt(scene,...t.uv);const source=scene.asset.kind==='procedural'?(O.environments.matches(scene)?await O.environments.artwork(scene):artOffice(scene)?await O.officeArt.prepareArtwork():artwork(scene)):await decode(scene.asset.data),canvas=document.createElement('canvas');if(source.width!==scene.asset.width||source.height!==scene.asset.height)throw Error('scene:alignment');canvas.width=source.width;canvas.height=source.height;const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(source,0,0);const pixels=ctx.getImageData(0,0,canvas.width,canvas.height),depth=new Float32Array(canvas.width*canvas.height);let sliceStart=performance.now();const yieldPreparation=async()=>{if(performance.now()-sliceStart>8){await O.light.yieldTask();sliceStart=performance.now();}};
   if(scene.depth.image){const im=await decode(scene.depth.image);if(im.width!==canvas.width||im.height!==canvas.height)throw Error('scene:alignment');ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(im,0,0);const dp=ctx.getImageData(0,0,canvas.width,canvas.height).data;for(let i=0;i<depth.length;i++){if(dp[i*4]!==dp[i*4+1]||dp[i*4]!==dp[i*4+2]||dp[i*4+3]!==255)throw Error('scene:depthImage');const f=dp[i*4]/255,d=scene.depth;depth[i]=d.encoding==='inverse'?1/((1-f)/d.nearM+f/d.farM):d.nearM+(d.farM-d.nearM)*f;if(i%8192===0)await yieldPreparation();}}
   else{const sample=scene.depth.mode==='paired'?(O.environments.matches(scene)?O.environments.sampler(scene):artOffice(scene)?(fullDepth(scene)?O.officeDepth:O.officeArt).sampler(scene):modernOffice(scene)?O.office.sampler(scene):(u,v)=>depthAt(scene,u,v)):(u,v)=>depthAt(scene,u,v);for(let y=0;y<canvas.height;y++){for(let x=0;x<canvas.width;x++)depth[y*canvas.width+x]=sample((x+.5)/canvas.width,(y+.5)/canvas.height);if(y%8===0)await yieldPreparation();}}
   const normalized=O.domain.clone(scene);if(scene.depth.mode==='template'||scene.depth.image)for(const target of normalized.targets){const x=Math.min(canvas.width-1,Math.floor(target.uv[0]*canvas.width)),y=Math.min(canvas.height-1,Math.floor(target.uv[1]*canvas.height));target.distanceM=depth[y*canvas.width+x];}
   return {scene:O.domain.freeze(normalized),pixels,depth,width:canvas.width,height:canvas.height,lights:O.environments.matches(scene)&&scene.depth.mode==='paired'&&!scene.depth.image?O.environments.lights(scene):[]};
 }
 async function importImage(file,previous){if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>8000000)throw Error('scene:image');const data=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file);}),im=await decode(data),scene=O.domain.clone(previous);
   const keepTemplate=scene.depth.mode==='template';scene.id='custom';scene.titleKey='custom';delete scene.render;delete scene.observation;scene.asset={id:'import-'+Date.now(),kind:'embedded',data,width:im.width,height:im.height,colourSpace:'sRGB',orientation:1};scene.depth={...(keepTemplate?scene.depth:{reference:'front-cornea',units:'m',version:'1.0',nearM:.3,farM:10,direction:'vertical',encoding:'inverse'}),id:'uncalibrated-template',mode:'template',provenance:'User image; assigned depth template, not measured depth.'};delete scene.depth.image;scene.rawBlur='unknown';if(!keepTemplate)scene.targets=[];return validate(scene);
 }
 async function hashScene(scene){const bytes=new TextEncoder().encode(JSON.stringify(scene));const result=await crypto.subtle.digest('SHA-256',bytes);return [...new Uint8Array(result)].map(n=>n.toString(16).padStart(2,'0')).join('');}
 function fitUV(x,y,w,h,iw,ih){const scale=Math.min(w/iw,h/ih),left=(w-iw*scale)/2,top=(h-ih*scale)/2;return {u:(x-left)/(iw*scale),v:(y-top)/(ih*scale),left,top,width:iw*scale,height:ih*scale};}
 function targetPixels(scene,index){return scene.projection.targetScale==='physicalSize'?(scene.projection.targetWidthM||.04)*960/(2*Math.tan(scene.projection.horizontalFovRad/2)*scene.targets[index].distanceM):180;}
 // Independent test card. It never edits the saved workshop image or depth map.
 // Width is physical, distance is from the anterior cornea, rectilinear FOV
 // stays at 0.65 rad. This is an axial-PSF illustration, not an acuity chart.
 function nearPixels(s,width=640){return s.nearWidthM*width/(2*Math.tan(.65/2)*s.nearDistanceM);}
 function nearTarget(s){O.domain.validate(s);const c=document.createElement('canvas');c.width=640;c.height=400;const g=c.getContext('2d');g.fillStyle='#e9e5d7';g.fillRect(0,0,640,400);const w=nearPixels(s);g.fillStyle='#fff';g.fillRect(320-w*.65,200-w*.65,w*1.3,w*1.3);g.save();g.translate(320,200);g.strokeStyle='#111';g.lineWidth=Math.max(.6,w/100);for(let i=0;i<12;i++){g.rotate(Math.PI/12);g.beginPath();g.moveTo(-w/2,0);g.lineTo(w/2,0);g.stroke();}g.restore();return {width:640,height:400,pixels:g.getImageData(0,0,640,400),depth:new Float32Array(640*400).fill(s.nearDistanceM),scene:{id:'nearTarget',projection:{kind:'rectilinear',horizontalFovRad:.65,fit:'contain',targetScale:'physicalSize',targetWidthM:s.nearWidthM}}};}
 O.scene={targets,builtin,validate,artwork,depthAt,prepare,importImage,decode,hashScene,fitUV,targetPixels,nearPixels,nearTarget};
})();
