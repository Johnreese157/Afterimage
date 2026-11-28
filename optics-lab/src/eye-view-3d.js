/* Independent, disposable presentation. Never writes experiment state or invokes a solver. */
(() => {
 'use strict';const O=globalThis.OpticsLab,T=O.Three;
 const stats={live:0,created:0,disposed:0,frames:0,builds:0};
 const vec=p=>new T.Vector3(...p),world=O.eyeViewData.world;
 function releaseObject(object){object.traverse(o=>{o.geometry?.dispose();o.userData.occlusion?.geometry.dispose();for(const m of [].concat(o.material||[]))m.dispose();});object.removeFromParent();}
 function release(group){for(const object of group.children.slice())releaseObject(object);}
 // Revolve the existing positive-radius section around the optical axis.
 function revolve(profile,segments=128){
  const points=profile.filter(p=>p[1]>=-1e-10),v=[],indices=[];
  for(const [z,r] of points)for(let j=0;j<=segments;j++){const a=j/segments*2*Math.PI;v.push(z*1000,r*1000*Math.cos(a),r*1000*Math.sin(a));}
  for(let i=0;i<points.length-1;i++)for(let j=0;j<segments;j++){const a=i*(segments+1)+j,b=a+segments+1;indices.push(a,b,a+1,b,b+1,a+1);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(indices);g.computeVertexNormals();return g;
 }
 // Illustrative thin tissue around the existing guide, in metres. The inner
 // radius is unchanged: neither this shell nor its texture is a new ray stop.
 function irisProfile(profile){
  const front=profile.map(([z,r],i)=>{const t=i/(profile.length-1),collarette=Math.exp(-(((t-.26)/.12)**2));return [z-.00007-.000065*collarette,r];});
  const back=profile.map(([z,r])=>[z+.000055,r]);
  return [...front,...back.reverse()];
 }
 // One deterministic pair of small, locally generated maps per viewer. No
 // external asset, random re-patterning during pupil changes or per-frame work.
 function irisMaps(){
  const width=1024,height=256,canvases=[document.createElement('canvas'),document.createElement('canvas')];
  const noise=(u,n)=>{const x=((u%1+1)%1)*n,i=Math.floor(x),t=x-i,s=t*t*(3-2*t),hash=k=>{const v=Math.sin((k%n)*127.1+n*13.7)*43758.5453;return v-Math.floor(v);};return hash(i)*(1-s)+hash(i+1)*s;};
  const contexts=canvases.map(c=>{c.width=width;c.height=height;return c.getContext('2d');}),images=contexts.map(c=>c.createImageData(width,height));
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
   const u=x/width,v=1-(y+.5)/height,t=Math.max(0,Math.min(1,(v-.04)/.90)),a=u*Math.PI*2,k=(y*width+x)*4;
   let rgb=[35,30,28],relief=.5;
   if(v<.96){
    const warp=u+.0016*Math.sin(t*10+a*3)+.0007*Math.sin(t*23+a*7),fibre=noise(warp,367)*.60+noise(warp+t*.006,211)*.25+noise(warp-t*.009,67)*.15;
    const broad=noise(u+.007*Math.sin(t*4),37),rim=1-Math.exp(-t*55),outer=1-.30*Math.exp(-(((1-t)/.065)**2));
    const collarAt=.25+(noise(u,29)-.5)*.09,collar=Math.exp(-(((t-collarAt)/.038)**2)),crypt=Math.exp(-(((t-collarAt-.07)/.065)**2))*Math.max(0,noise(u,73)-.48)*2.4;
    const furrow=Math.sin(t*105+noise(u,19)*4)*Math.max(0,t-.65)*3;
    const light=(fibre-.45)*65+(broad-.5)*14+collar*15-crypt*32+furrow;
    rgb=[62+light,91+light,115+light].map(c=>(c*rim+18*(1-rim))*outer);
    relief=.48+(fibre-.5)*.22+collar*.14-crypt*.15;
   }
   for(let c=0;c<3;c++){images[0].data[k+c]=rgb[c];images[1].data[k+c]=Math.max(0,Math.min(255,relief*255));}images.forEach(im=>im.data[k+3]=255);
  }
  const maps=canvases.map((c,i)=>{contexts[i].putImageData(images[i],0,0);const map=new T.CanvasTexture(c);map.wrapS=T.RepeatWrapping;return map;});maps[0].colorSpace=T.SRGBColorSpace;return {colour:maps[0],bump:maps[1]};
 }
 function irisUV(geometry,rows,segments=128){
  const uv=[];for(let i=0;i<=rows*2;i++)for(let j=0;j<=segments;j++)uv.push(j/segments,i<rows?.04+.90*i/(rows-1):i===rows*2?.04:.985);
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  // These winding normals face inward on the front of this closed annulus.
  // Reverse only this tissue, so lighting and bump relief face outwards.
  const ix=geometry.index.array;for(let i=0;i<ix.length;i+=3){const a=ix[i+1];ix[i+1]=ix[i+2];ix[i+2]=a;}geometry.computeVertexNormals();
 }
 class EyeView3D {
  constructor(host,{state,onSelect,onFailure}){
   this.host=host;this.state=state;this.onSelect=onSelect;this.onFailure=onFailure;this.disposed=false;this.frame=0;this.result=null;this.options={};this.frameTimes=[];this.lastFrame=0;
   try{
    this.renderer=new T.WebGLRenderer({antialias:true,alpha:true});this.renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));this.renderer.localClippingEnabled=true;
    this.canvas=this.renderer.domElement;this.canvas.tabIndex=0;this.canvas.setAttribute('role','group');host.append(this.canvas);
    this.scene=new T.Scene();this.scene.add(new T.HemisphereLight(0xfffaf1,0x808e84,.8));
    for(const [colour,intensity,position] of [[0xfff5e5,2.2,[-25,30,45]],[0xd3e9eb,.4,[30,-12,20]],[0xffffff,.8,[15,25,-40]]]){const light=new T.DirectionalLight(colour,intensity);light.position.set(...position);this.scene.add(light);}
    this.group=new T.Group();this.scene.add(this.group);this.camera=new T.OrthographicCamera(-30,30,20,-20,.1,500);
    this.plane=new T.Plane(new T.Vector3(0,0,-1),0);this.controls=new T.OrbitControls(this.camera,this.canvas);this.controls.enableDamping=false;this.controls.enablePan=true;this.controls.minZoom=.55;this.controls.maxZoom=5;
    this.controls.mouseButtons={LEFT:T.MOUSE.ROTATE,MIDDLE:T.MOUSE.DOLLY,RIGHT:null};
    // Pinned OrbitControls installs a context-menu suppressor; this module does not own right-click navigation.
    this.controls.disconnect();this.controls._onContextMenu=()=>{};this.controls.connect(this.canvas);
    this.change=()=>{this.clampTarget();this.remember();this.request();};this.controls.addEventListener('change',this.change);
    this.labels=document.createElement('div');this.labels.className='eye3d-labels';host.append(this.labels);
    this.guides=document.createElementNS('http://www.w3.org/2000/svg','svg');this.guides.classList.add('eye3d-guides');this.guides.setAttribute('aria-hidden','true');this.labels.append(this.guides);
    this.leaders=document.createElementNS('http://www.w3.org/2000/svg','svg');this.leaders.classList.add('eye3d-leaders');this.leaders.setAttribute('aria-hidden','true');this.labels.append(this.leaders);this.labelNodes=new Map();
    this.down=e=>{this.pointer={x:e.clientX,y:e.clientY,id:e.pointerId};};
    this.up=e=>{const p=this.pointer;this.pointer=null;if(!p||e.button!==0||p.id!==e.pointerId||Math.hypot(p.x-e.clientX,p.y-e.clientY)>6)return;const b=this.canvas.getBoundingClientRect(),ray=new T.Raycaster();ray.setFromCamera(new T.Vector2((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2),this.camera);const hit=this.visibleHits(ray).find(h=>h.object.userData.part);if(hit)this.onSelect(hit.object.userData.part);};
    this.key=e=>{if(e.target!==this.canvas)return;const angle=Math.PI/24,offset=this.camera.position.clone().sub(this.controls.target);if(['ArrowLeft','ArrowRight'].includes(e.key))offset.applyAxisAngle(new T.Vector3(0,1,0),e.key==='ArrowLeft'?angle:-angle);else if(['ArrowUp','ArrowDown'].includes(e.key))offset.applyAxisAngle(new T.Vector3(1,0,0),e.key==='ArrowUp'?angle:-angle);else if(['+','=','-'].includes(e.key)){this.camera.zoom=Math.max(.55,Math.min(5,this.camera.zoom*(e.key==='-'?.9:1.1)));this.camera.updateProjectionMatrix();}else if(e.key==='Home'){this.preset('oblique');e.preventDefault();return;}else return;e.preventDefault();e.stopPropagation();this.camera.position.copy(this.controls.target).add(offset);this.controls.update();this.remember();this.request();};
    this.lost=e=>{e.preventDefault();if(!this.disposed)this.onFailure('context');};
    this.visibility=()=>{if(document.hidden){cancelAnimationFrame(this.frame);this.frame=0;}else this.request();};
    this.canvas.addEventListener('pointerdown',this.down);this.canvas.addEventListener('pointerup',this.up);this.canvas.addEventListener('keydown',this.key);this.canvas.addEventListener('webglcontextlost',this.lost);document.addEventListener('visibilitychange',this.visibility);
    this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(host);
    // A monitor/DPI change can leave the CSS box unchanged. Re-arm the query
    // at the new ratio so subsequent moves also refresh the drawing buffer.
    this.ratioChanged=()=>{this.watchPixelRatio();this.resize();};this.watchPixelRatio();
    window.addEventListener('resize',this.ratioChanged);window.addEventListener('afterimage-display-change',this.ratioChanged);
    if(state.camera){this.camera.position.fromArray(state.camera.position);this.controls.target.fromArray(state.camera.target);this.camera.zoom=state.camera.zoom;this.camera.up.fromArray(state.camera.up);this.controls.update();}else this.preset('oblique');
    stats.live++;stats.created++;this.counted=true;this.resize();
   }catch(e){this.dispose();throw e;}
  }
  remember(){if(!this.camera||this.disposed)return;this.state.camera={position:this.camera.position.toArray(),target:this.controls.target.toArray(),zoom:this.camera.zoom,up:this.camera.up.toArray()};}
  clampTarget(){const target=this.controls.target,before=target.clone();target.x=Math.max(-15,Math.min(35,target.x));target.y=Math.max(-18,Math.min(18,target.y));target.z=Math.max(-18,Math.min(18,target.z));this.camera.position.add(target.clone().sub(before));}
  preset(name){const centre=this.options.correctedEnvelope?2:12;this.camera.up.set(0,1,0);this.controls.target.set(centre,0,0);const p=name==='front'?[-80,0,0]:name==='side'?[0,0,80]:[-48,26,60];this.camera.position.copy(this.controls.target).add(vec(p));this.camera.zoom=1;this.controls.update();this.remember();this.request();}
  watchPixelRatio(){this.ratioQuery?.removeEventListener('change',this.ratioChanged);this.ratioQuery=matchMedia(`(resolution: ${devicePixelRatio||1}dppx)`);this.ratioQuery.addEventListener('change',this.ratioChanged);}
  resize(){if(this.disposed)return;const b=this.host.getBoundingClientRect();if(!b.width||!b.height)return;const ratio=Math.min(devicePixelRatio||1,2);if(this.renderer.getPixelRatio()!==ratio)this.renderer.setPixelRatio(ratio);const aspect=b.width/b.height,width=this.options.correctedEnvelope?70:44,height=Math.max(31,width/aspect);this.camera.left=-height*aspect/2;this.camera.right=height*aspect/2;this.camera.top=height/2;this.camera.bottom=-height/2;this.camera.updateProjectionMatrix();if(this.width!==b.width||this.height!==b.height){this.renderer.setSize(b.width,b.height,false);this.width=b.width;this.height=b.height;}this.request();}
  colour(key){const cache=this.colours||(this.colours=new Map());if(!cache.has(key))cache.set(key,getComputedStyle(document.documentElement).getPropertyValue('--'+key).trim()||'#a5b7b0');return cache.get(key);}
  // These are illustrative materials, not a second refraction simulation.
  material(name,key){const clear=name==='cornea'||name==='crystalline',opacity=name==='cornea'?.24:name==='crystalline'?.48:name==='retina'?.48:['aqueous','vitreous'].includes(name)?.10:1;
   return new T.MeshPhongMaterial({color:this.colour(key),specular:clear?0xe1efec:0x44443d,shininess:clear?(name==='cornea'?100:65):14,side:T.DoubleSide,transparent:opacity<1,opacity,depthWrite:opacity===1,forceSinglePass:name==='retina'});
  }
  mesh(name,profile,key,closed=false){const structural=O.eyeModel.active(this.result.input),profileKey=JSON.stringify([profile,structural?this.result.eye.surfaces:null]),existing=this.group.children.find(o=>o.userData.anatomical&&o.userData.part===name);
   if(existing&&existing.userData.profileKey===profileKey)return existing;
   if(existing)releaseObject(existing);
   const source=profile.filter(p=>p[1]>=-1e-10),positive=name==='iris'?irisProfile(source):source,contour=closed?[...positive,positive[0]]:positive;
   const geometry=structural?this.structuralMesh(name,closed):revolve(contour),material=this.material(name,key);
   if(name==='sclera'){
    // The retinal sheet replaces the coincident inner-wall triangles. A depth
    // bias at grazing angles can push them through the outer wall, so avoid
    // that overlap entirely instead of masking it with polygon offsets.
    const retinalPoints=new Set(this.data.retinalProfile),rings=new Set(contour.flatMap((p,i)=>retinalPoints.has(p)?[i]:[])),indices=[];
    for(let i=0;i<geometry.index.count;i+=3){const triangle=Array.from(geometry.index.array.slice(i,i+3));if(!triangle.every(j=>rings.has(Math.floor(j/129))))indices.push(...triangle);}geometry.setIndex(indices);
   }
   if(name==='iris'){
    this.irisMaps??=irisMaps();irisUV(geometry,source.length);material.color.set(0xffffff);material.map=this.irisMaps.colour;material.bumpMap=this.irisMaps.bump;material.bumpScale=.006;material.shininess=6;material.specular.set(0x152027);
   }
   const m=new T.Mesh(geometry,material);m.userData={part:name,key,clip:true,anatomical:true,profileKey,closed,structural};this.group.add(m);
   // Labels need a conservative visibility check, not a dense optical mesh
   // intersection on every orbit frame. This CPU-only proxy is never drawn
   // or used for rays, measurements or selecting a structure.
   const stride=Math.max(1,Math.ceil(contour.length/64)),proxy=new T.Mesh(structural?this.structuralMesh(name,closed,24):revolve(contour.filter((_,i)=>i%stride===0||i===contour.length-1),32),material);proxy.userData={part:name,clip:true};m.userData.occlusion=proxy;
   // A plane through the optical axis intersects each rotational tissue in
   // two mirrored sections. Triangulate only that tissue, never the cavity.
   this.section(m,positive);return m;
  }
  structuralMesh(name,closed,sectors=128){const data=O.eyeViewData.tissue(this.result,name,closed,sectors,name==='iris'?irisProfile:undefined),g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(data.vertices.flatMap(world),3));g.setIndex(data.indices);g.computeVertexNormals();return g;}
  section(m,positive){const {part:name,key,closed}=m.userData;
   const section=new T.Group();section.userData.section=true;m.add(section);
   for(const sign of [1,-1]){
    const pts=positive.map(([z,r])=>new T.Vector2(z*1000,sign*r*1000));
    if(closed&&pts.length>2){const clear=name==='cornea'||name==='crystalline',shape=new T.Shape(pts),cap=new T.Mesh(new T.ShapeGeometry(shape),new T.MeshBasicMaterial({color:this.colour(key),side:T.DoubleSide,transparent:clear,opacity:clear?.58:1,depthWrite:!clear,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));cap.userData={part:name,key,section:true};section.add(cap);}
    const edge=new T.Line(new T.BufferGeometry().setFromPoints((closed?[...pts,pts[0]]:pts).map(p=>new T.Vector3(p.x,p.y,0))),new T.LineBasicMaterial({color:this.colour('eye3d-edge'),transparent:true,opacity:name==='retina'?.75:.46,depthWrite:false}));edge.userData={key:'eye3d-edge',section:true};edge.renderOrder=3;section.add(edge);
   }
  }
  line(points,key,{dashed=false,part,kind='rays',opacity}={}){const geometry=new T.BufferGeometry().setFromPoints(points.map(vec)),alpha=opacity??(kind==='markers'?.28:kind==='focus'?.55:dashed?.36:.88),options={color:this.colour(key),transparent:true,opacity:alpha,depthWrite:false},material=dashed?new T.LineDashedMaterial({...options,dashSize:.45,gapSize:.35}):new T.LineBasicMaterial(options),line=new T.Line(geometry,material);line.userData={key,part,kind,clip:kind==='tissue'};if(kind==='rays'){line.renderOrder=4;material.onBeforeCompile=shader=>{shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n gl_Position.z -= 0.00002 * gl_Position.w;');};}if(dashed)line.computeLineDistances();this.group.add(line);return line;}
  sheet(x,r,key,kind,centre=[0,0],guide){const [y,z]=centre,ps=Array.from({length:97},(_,i)=>[x,y+r*Math.cos(i/96*2*Math.PI),z+r*Math.sin(i/96*2*Math.PI)]);[this.line(ps,key,{dashed:true,kind}),this.line([[x,y-r,z],[x,y+r,z]],key,{kind}),this.line([[x,y,z-r],[x,y,z+r]],key,{kind})].forEach((line,i)=>{line.userData.guide=guide;line.userData.guideRing=i===0;});}
  anatomicalContext(g){
   // Sparse, unpickable reference contours: never a second tissue or ray stop.
   // Keep the whole globe visible when a single structure is inspected.
   for(const name of ['outerArc','corneaFront','lensFront','lensBack'])for(const angle of [0,Math.PI/2]){
    const profile=O.eyeModel.active(this.result.input)?O.eyeGeometry(this.result,Math.PI/2+angle)[name]:g[name];
    const line=this.line(profile.map(([z,r])=>[z*1000,r*1000*Math.cos(angle),r*1000*Math.sin(angle)]),'eye3d-edge',{kind:'context',dashed:true,opacity:.23});line.userData.contextPart=name==='outerArc'?'sclera':name==='corneaFront'?'cornea':'crystalline';
   }
   const ring=(p,kind,alpha)=>{const [z,r]=p;return this.line(Array.from({length:129},(_,i)=>[z*1000,r*1000*Math.cos(i/128*2*Math.PI),r*1000*Math.sin(i/128*2*Math.PI)]),'eye3d-edge',{kind,opacity:alpha});};
   const margin=ring(g.ora,'retinal-margin',.8);margin.userData.clip=true;
   // Curvature cues lie on the sheet; they do not represent vessels or nerves.
   for(const angle of [Math.PI/4,Math.PI/2,Math.PI*3/4]){const line=this.line(this.data.retinalProfile.map(([z,r])=>[z*1000,r*1000*Math.cos(angle),r*1000*Math.sin(angle)]),'eye3d-edge',{kind:'retinal-contour',opacity:.18});line.userData.clip=true;}
  }
  build(r){
   // Only rebuild a tissue mesh when its actual profile changes. Ray/spot
   // updates must not repeatedly upload unchanged dense optical surfaces.
   for(const object of this.group.children.slice())if(!object.userData.anatomical)releaseObject(object);
   this.data=O.eyeViewData.fromResult(r);const d=this.data,g=d.geometry;stats.builds++;
   this.mesh('sclera',[...g.outerArc,...d.wallInnerProfile.slice().reverse()],'eye3d-wall',true);
   this.mesh('cornea',d.profiles.cornea,'eye3d-cornea',true);this.mesh('crystalline',d.profiles.lens,'eye3d-lens',true);
   // Use the very same inner-wall vertices: differently sampled coincident
   // shells intersect between samples and shimmer even with a depth offset.
   this.mesh('retina',d.retinalProfile,'eye3d-retina');this.mesh('iris',g.irisTop,'eye3d-iris',true);this.mesh('ciliary',g.ciliaryTop,'eye3d-ciliary',true);
   this.anatomicalContext(g);
   this.mesh('aqueous',g.aqueous,'eye-aqueous');this.mesh('vitreous',g.vitreous,'eye-vitreous');
   for(const [a,b] of g.zonules.filter(p=>p[0][1]>0))for(let i=0;i<8;i++){const t=(i+.5)/8*2*Math.PI;this.line([a,b].map(([z,y])=>[z*1000,y*1000*Math.cos(t),y*1000*Math.sin(t)]),'eye3d-fibre',{part:'ciliary',kind:'tissue',opacity:.45});}
   const zmin=r.input.corrected?-30:-6;
   const bins=new Map();let centre=0,nearest=Infinity;d.rays.forEach((ray,i)=>{const p=ray[1],radius=Math.hypot(p[1],p[2]),bin=Math.floor((Math.atan2(p[2],p[1])+Math.PI)/(Math.PI/4))%8;if(radius<nearest){nearest=radius;centre=i;}if(!bins.has(bin)||radius>bins.get(bin).radius)bins.set(bin,{radius,index:i});});this.raySelection=new Set([centre,...[...bins.values()].map(v=>v.index)]);
   d.rays.forEach((ray,i)=>{const first=ray[1],distance=O.optics.fixation(r.input),vertex=r.input.corrected?r.input.vertexM:0,k=distance.infinity?0:1/((distance.distanceM-vertex)*1000),start=r.input.traceModel==='surfaces'?[zmin,...[1,2].map(j=>ray[0][j]+(zmin-ray[0][0])*(first[j]-ray[0][j])/(first[0]-ray[0][0]))]:[zmin,first[1]*(1+k*(zmin-first[0])),first[2]*(1+k*(zmin-first[0]))];const l=this.line([start,...ray.slice(1)],'optical');l.userData.rayIndex=i;
    if(d.bestMM>d.axialMM){const a=ray.at(-2),b=ray.at(-1),t=(d.bestMM-b[0])/(b[0]-a[0]);const extension=this.line([b,[d.bestMM,b[1]+t*(b[1]-a[1]),b[2]+t*(b[2]-a[2])]],'optical',{dashed:true});extension.userData.rayIndex=i;}
   });
   this.sheet(d.axialMM,5.8,'accent','focus',[0,0],'guideRetinalPlane');const focusCentre=world([...(r.centroidM||[0,0]).map((v,i)=>v+(r.bestPlaneM-r.eye.axialM)*(r.meanSlope?.[i]||0)),r.bestPlaneM]);this.sheet(d.bestMM,3,'cyan','focus',focusCentre.slice(1),'guideBestPlane');
   if(d.astigmatic)d.focalMM.forEach((z,i)=>{if(Number.isFinite(z))this.sheet(z,4,i?'cyan':'optical','focus',[0,0],i?'guideFocal2':'guideFocal1');});
   // Directions are calculated model directions; camera rotation never changes the axis input.
   if(d.astigmatic){const angle=O.optics.spotDirections(r).angleRad,x=-.7;for(const [a,key] of [[angle,'optical'],[angle+Math.PI/2,'cyan']])this.line([[x,5*Math.sin(a),-5*Math.cos(a)],[x,-5*Math.sin(a),5*Math.cos(a)]],key,{dashed:true,kind:'markers'}).userData.guide='guideMeridians';}
   if(d.spectacle){const edges=[];for(const side of ['front','back']){const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(d.spectacle.vertices[side].flatMap(world),3));geometry.setIndex(d.spectacle.indices);geometry.computeVertexNormals();const material=new T.MeshPhongMaterial({color:this.colour('eye-aqueous'),side:T.DoubleSide,transparent:true,opacity:.28,depthWrite:false,shininess:75});const mesh=new T.Mesh(geometry,material);mesh.userData={part:'correction',kind:'correction',key:'eye-aqueous'};this.group.add(mesh);const edge=d.spectacle.vertices[side].slice(-d.spectacle.sectors-1).map(world);edges.push(edge);this.line(edge,'optical',{kind:'correction',part:'correction'});}const vertices=[],indices=[];for(let i=0;i<=d.spectacle.sectors;i++){vertices.push(...edges[0][i],...edges[1][i]);if(i<d.spectacle.sectors){const j=i*2;indices.push(j,j+1,j+2,j+1,j+3,j+2);}}const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geometry.setIndex(indices);geometry.computeVertexNormals();const edge=new T.Mesh(geometry,new T.MeshPhongMaterial({color:this.colour('eye-aqueous'),side:T.DoubleSide,transparent:true,opacity:.32,depthWrite:false,shininess:45}));edge.userData={part:'correction',kind:'correction',key:'eye-aqueous'};this.group.add(edge);}
   else if(r.input.corrected){const x=-r.input.vertexM*1000;this.sheet(x,7,'optical','correction');const hit=new T.Mesh(new T.CircleGeometry(7,64),new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide}));hit.rotation.y=Math.PI/2;hit.position.x=x;hit.userData.part='correction';this.group.add(hit);}
   const dots=new T.Points(new T.BufferGeometry().setFromPoints(d.spots.map(vec)),new T.PointsMaterial({color:this.colour('accent'),size:2,sizeAttenuation:false}));dots.userData={key:'accent',kind:'focus'};this.group.add(dots);
   this.sheet(0,r.input.pupilM*500,'cyan','markers',[0,0],'guidePupil');
   this.line([[-30,0,0],[36,0,0]],'line',{dashed:true,kind:'markers'}).userData.guide='guideAxis';
  }
  update(r,options={}){if(this.disposed)return;this.colours=new Map();this.options=options;if(r!==this.result){this.result=r;this.build(r);}const angle=this.state.cutAngle*Math.PI/180;this.plane.normal.set(0,Math.sin(angle),-Math.cos(angle));
   for(const o of this.group.children){const u=o.userData,m=o.material;if(m?.color&&u.part!=='iris')m.color.set(this.colour(u.key||'optical'));if(u.clip&&((m.clippingPlanes?.length||0)!==(this.state.cut?1:0))){m.clippingPlanes=this.state.cut?[this.plane]:[];m.needsUpdate=true;}
    if(u.structural&&u.anatomical&&u.cutAngle!==angle){
     for(const child of o.children.slice())if(child.userData.section)releaseObject(child);
     const part=O.eyeViewData.section(r,Math.PI/2+angle),profile=O.eyeViewData.tissueProfile(part,u.part).filter(p=>p[1]>=-1e-10);this.section(o,u.part==='iris'?irisProfile(profile):profile);u.cutAngle=angle;
    }
    for(const section of o.children){if(!section.userData.section)continue;section.visible=this.state.cut;section.rotation.x=angle;section.traverse(child=>{if(child.material?.color)child.material.color.set(this.colour(child.userData.key||u.key));});}
    if(u.kind==='rays')o.visible=options.rays&&(options.allRays||this.raySelection.has(u.rayIndex));
    else if(u.kind==='context')o.visible=options.surfaces!==false&&options.layer!=='allLayers'&&options.layer!=='correction'&&u.contextPart!==options.layer;
    else if(u.kind==='retinal-margin'||u.kind==='retinal-contour')o.visible=options.surfaces!==false&&options.layer==='retina';
    else if(u.kind==='markers')o.visible=options.markers;
    else if(u.kind==='correction')o.visible=true;
    else if(u.kind==='focus')o.visible=options.rays&&(o.isPoints||options.markers);
    else o.visible=options.surfaces!==false;
    // These compartments share boundary surfaces with the cornea/lens/retina.
    // Show their translucent envelope only when inspected, avoiding coplanar layers.
    if(['aqueous','vitreous'].includes(u.part)&&options.layer!==u.part)o.visible=false;
    if(u.part&&options.layer!=='allLayers'&&u.part!==options.layer&&u.clip)o.visible=false;
   }
   this.canvas.setAttribute('aria-label',O.locale.t('view3dHelp'));this.resize();this.request();
  }
  request(){if(this.disposed||document.hidden||this.frame)return;this.frame=requestAnimationFrame(()=>{this.frame=0;if(this.disposed||!this.host.isConnected||document.hidden)return;try{const start=performance.now();this.renderer.render(this.scene,this.camera);this.drawLabels();stats.frames++;this.frameTimes.push(performance.now()-start);if(this.frameTimes.length>300)this.frameTimes.shift();}catch(e){this.onFailure('render');}});}
  visibleHits(ray,coarse=false){const targets=coarse?this.group.children.filter(o=>o.visible&&o.userData.occlusion).map(o=>{const proxy=o.userData.occlusion;proxy.matrixWorld.copy(o.matrixWorld);return proxy;}):this.group.children;return ray.intersectObjects(targets,!coarse).filter(h=>{let o=h.object;while(o&&o!==this.scene){if(!o.visible)return false;o=o.parent;}return !h.object.userData.clip||!this.state.cut||this.plane.distanceToPoint(h.point)>=-.001;});}
  labelEntries(){const r=this.data.result,cut=this.state.cut,angle=this.state.cutAngle*Math.PI/180,phi=Math.PI/2+(cut?angle:0),g=O.eyeModel.active(r.input)?O.eyeGeometry(r,phi):this.data.geometry;
   const nearest=(ps,radius)=>ps.filter(p=>p[1]>=0).reduce((best,p)=>Math.abs(p[1]-radius)<Math.abs(best[1]-radius)?p:best);
   const anchors={cornea:nearest(g.corneaFront,.0038),crystalline:nearest(g.lensFront,.0028),retina:nearest(g.retina,.007),iris:nearest(g.irisTop,.004),ciliary:g.ciliaryTop.at(-2),sclera:nearest(g.outerArc,.009),aqueous:[.0018,.002],vitreous:[g.inner.centre,.003],correction:[-r.input.vertexM,.005]};
   const selected=this.options.layer,front=this.camera.position.x<this.controls.target.x-25&&!cut;
   const names=selected==='allLayers'?(front?['cornea','iris','sclera']:['cornea','crystalline','retina']):[selected];if(selected==='allLayers'&&r.input.corrected)names.unshift('correction');
   const entries=this.options.surfaceLabels&&selected==='allLayers'?r.eye.surfaces.map((sf,i)=>({name:i<2?'cornea':'crystalline',key:sf.id,p:[sf.zM+O.optics.surfaceSag(sf,.003*Math.cos(phi),.003*Math.sin(phi)),.003]})):names.map(name=>({name,key:name==='retina'?'retinalSheet':name,p:anchors[name]}));
   if(selected==='retina')entries.push({name:'retina',key:'retinalMargin',p:g.ora});
   return entries.filter(e=>e.p&&(e.name!=='correction'||r.input.corrected)).map(e=>({...e,p:e.name==='correction'&&this.data.spectacle?new T.Vector3(...world(this.data.spectacle.vertices.front.at(-1-Math.floor(this.data.spectacle.sectors/4)))):new T.Vector3(e.p[0]*1000,e.p[1]*1000,0).applyAxisAngle(new T.Vector3(1,0,0),cut?angle:0)}));
  }
  drawGuides(width,height){
   // Project the existing calculation geometry; SVG supplies stable pixel-width
   // strokes on WebGL implementations that only support one-pixel GL lines.
   // Guides are deliberately overlaid, not anatomy or an additional ray model.
   const paths=[],anchors=new Map();this.guides.setAttribute('viewBox',`0 0 ${width} ${height}`);
   if(width&&height)for(const line of this.group.children){const key=line.userData.guide;if(!key||!line.visible)continue;
    const position=line.geometry.attributes.position,points=[];
    for(let i=0;i<position.count;i++){const p=new T.Vector3().fromBufferAttribute(position,i).applyMatrix4(line.matrixWorld).project(this.camera);if(p.z>=-1&&p.z<=1)points.push({x:(p.x+1)*width/2,y:(1-p.y)*height/2});}
    if(points.length<2)continue;const d=points.map((p,i)=>`${i?'L':'M'}${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(' '),dashed=line.userData.guideRing||key==='guideAxis'||key==='guideMeridians';
    paths.push(`<g data-guide="${key}" class="${dashed?'dashed':'cross'}"><path class="guide-halo" d="${d}"/><path class="guide-stroke" d="${d}"/></g>`);
    // Interpolate long cross-lines so their labels still have an on-screen
    // anchor when both endpoints are outside a zoomed viewport.
    const candidates=points.length===2?Array.from({length:33},(_,i)=>({x:points[0].x+(points[1].x-points[0].x)*i/32,y:points[0].y+(points[1].y-points[0].y)*i/32})):points;
    const side=['guidePupil','guideAxis','guideMeridians'].includes(key)?0:1;
    for(const p of candidates)if(p.x>12&&p.x<width-12&&p.y>14&&p.y<height-14){const old=anchors.get(key);if(!old||(side?p.x>old.x:p.x<old.x))anchors.set(key,{...p,key,side});}
   }
   this.guides.innerHTML=paths.join('');return [...anchors.values()];
  }
  drawLabels(){
   const active=new Set(),paths=[],width=this.host.clientWidth,height=this.host.clientHeight,columns=[[],[]];this.leaders.setAttribute('viewBox',`0 0 ${width} ${height}`);
   this.scene.updateMatrixWorld(true);this.camera.updateMatrixWorld(true);
   for(const entry of this.drawGuides(width,height)){
    let b=this.labelNodes.get(entry.key);if(!b){b=document.createElement('span');b.className='eye3d-guide-label';b.dataset.guide=entry.key;this.labelNodes.set(entry.key,b);this.labels.append(b);}
    b.textContent=O.locale.t(entry.key);b.title=(entry.key==='guideFocal1'||entry.key==='guideFocal2'?O.locale.t(entry.key==='guideFocal1'?'principalFocus1':'principalFocus2')+' · ':'')+O.locale.t('guideMeaning');b.setAttribute('aria-label',b.textContent+' — '+b.title);b.hidden=false;active.add(entry.key);columns[entry.side].push({...entry,b,w:b.offsetWidth,h:b.offsetHeight,guide:entry.key});
   }
   if(this.options.labels&&this.options.surfaces!==false&&this.data){
    this.scene.updateMatrixWorld(true);this.camera.updateMatrixWorld(true);
    for(const entry of this.labelEntries()){
     const ndc=entry.p.clone().project(this.camera);if(ndc.z<-1||ndc.z>1||Math.abs(ndc.x)>.97||Math.abs(ndc.y)>.95)continue;
     const ray=new T.Raycaster();ray.setFromCamera(new T.Vector2(ndc.x,ndc.y),this.camera);const depth=entry.p.clone().sub(ray.ray.origin).dot(ray.ray.direction);
     // Transparent corneal illustration should not hide an exposed section;
     // opaque tissue and the intact lens do hide labels behind them.
     const blocked=this.visibleHits(ray,true).some(h=>h.distance<depth-.35&&h.object.isMesh&&h.object.userData.part!==entry.name&&h.object.userData.part!=='cornea'&&h.object.material.opacity>.15);
     if(blocked)continue;
     let b=this.labelNodes.get(entry.key);if(!b){b=document.createElement('button');b.type='button';b.dataset.part=entry.name;b.onclick=()=>this.onSelect(entry.name);this.labelNodes.set(entry.key,b);this.labels.append(b);}b.textContent=O.locale.t(entry.key);b.hidden=false;active.add(entry.key);
     const x=(ndc.x+1)*width/2,y=(1-ndc.y)*height/2,side=x<width*.5?0:1;columns[side].push({b,x,y,w:b.offsetWidth,h:b.offsetHeight});
    }
   }
   for(const [key,b] of this.labelNodes)if(!active.has(key))b.hidden=true;
   for(const [side,rows] of columns.entries()){
    rows.sort((a,b)=>a.y-b.y);let bottom=14;
    rows.forEach(row=>{row.top=Math.max(bottom,Math.min(height-row.h-14,row.y-row.h/2));bottom=row.top+row.h+8;});
    let limit=height-14;for(const row of rows.slice().reverse()){row.top=Math.min(row.top,limit-row.h);limit=row.top-8;}
    for(const row of rows){const {b,x,y,w,h}=row,left=side?width-w-12:12,edge=side?left:left+w,cy=row.top+h/2;b.style.left=left+'px';b.style.top=row.top+'px';paths.push(`<g${row.guide?` data-guide="${row.guide}"`:''}><path d="M ${x} ${y} L ${edge+(side?-10:10)} ${cy} L ${edge} ${cy}"/><circle cx="${x}" cy="${y}" r="2"/></g>`);}
   }
   this.leaders.innerHTML=paths.join('');
  }
  inspect(){return {live:stats.live,created:stats.created,disposed:stats.disposed,frames:stats.frames,builds:stats.builds,memory:{...this.renderer.info.memory},camera:this.state.camera,frameTimes:this.frameTimes.slice(),sourceKey:this.result?.key,eyeModel:this.result?.input.eyeModel,structuralMeshes:this.group.children.filter(o=>o.userData.structural).length,side:this.options.side||'current',rays:this.data?.rays.length};}
  dispose(){if(this.disposed)return;this.remember();this.disposed=true;cancelAnimationFrame(this.frame);this.frame=0;this.observer?.disconnect();this.ratioQuery?.removeEventListener('change',this.ratioChanged);window.removeEventListener('resize',this.ratioChanged);window.removeEventListener('afterimage-display-change',this.ratioChanged);this.controls?.removeEventListener('change',this.change);this.controls?.dispose();if(this.canvas){this.canvas.removeEventListener('pointerdown',this.down);this.canvas.removeEventListener('pointerup',this.up);this.canvas.removeEventListener('keydown',this.key);this.canvas.removeEventListener('webglcontextlost',this.lost);}document.removeEventListener('visibilitychange',this.visibility);if(this.group)release(this.group);if(this.irisMaps){this.irisMaps.colour.dispose();this.irisMaps.bump.dispose();this.irisMaps=null;}this.scene?.traverse(o=>o.shadow?.dispose());this.renderer?.dispose();this.renderer?.forceContextLoss();this.canvas?.remove();this.labels?.remove();if(this.counted){stats.live--;stats.disposed++;}}
 }
 O.EyeView3D=EyeView3D;O.eye3dStats=stats;O.eye3dMesh=revolve;
})();
