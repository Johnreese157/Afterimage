/* Derived lens explanations only. All edits still pass through the UI's Store.
   The optical solver and file schema remain the single source of truth. */
(() => {
 'use strict'; const O=globalThis.OpticsLab,D=O.domain,P=O.optics,T=O.locale.t;
 const observationKeys=['distanceM','infinity','targetMode','nearDistanceM','nearWidthM','uv','exposureS','polarInput','fieldXRad','fieldYRad'];
 const keys=Object.keys(D.defaults).filter(k=>!D.eyeKeys.includes(k)&&!observationKeys.includes(k));
 const signed=v=>(Math.abs(v)<1e-9?0:v)>=0?'+'+(Math.abs(v)<1e-9?0:v).toFixed(2):v.toFixed(2);
 const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function inspect(s){
   if(s.traceModel==='surfaces'&&s.corrected){const g=O.spectacle.compile(s),[first,second]=g.powersD,addition=s.lensAuthority==='prescription'?s.addD:0;return {first,second,addition,low:addition,high:addition,mixed:false,zone:addition?'llWhole':'llDistance'};}
   // Use the exact power matrix consumed by trace(), including the disabled gate.
   const p=P.activePower(s,0),co=Math.cos(s.axisRad),si=Math.sin(s.axisRad);
   const along=(x,y)=>p[0]*x*x+2*p[1]*x*y+p[2]*y*y;
   const first=along(co,si),second=along(-si,co);
   const addition=py=>{const q=P.activePower(s,py);return (q[0]+q[2]-2*s.sphereD-s.cylinderD)/2;};
   const low=s.corrected?addition(s.pupilM/2):0,high=s.corrected?addition(-s.pupilM/2):0;
   return {first,second,addition:s.corrected?addition(0):0,low,high,mixed:Math.abs(high-low)>1e-8,
     zone:!s.corrected?'llOff':!s.addD?'llDistance':s.design==='single'?'llWhole':Math.abs(addition(0))<1e-8?'llDistance':Math.abs(addition(0)-s.addD)<1e-8?'llNear':'llTransition'};
 }
 function summary(raw,s){const a=inspect(s),row=(k,v)=>`<dt>${T(k)}</dt><dd>${esc(v)}</dd>`;
   if(s.traceModel==='surfaces')return `<dl class="lens-effective-values">${row('llPrincipal',signed(a.first)+' / '+signed(a.second)+' D')}${row('llAddition',signed(a.addition)+' D · '+T(a.zone))}</dl><p class="hint">${T(raw.corrected?'surfaceLensCause':'surfaceBare')}</p>`+(!raw.corrected||Math.abs(a.first-a.second)>1e-8?'':`<p class="hint">${T('llNoAxis')}</p>`);
   return `<dl class="lens-effective-values">${row('llBase','SPH '+signed(s.sphereD)+' / CYL '+signed(s.cylinderD)+' D')}${row('llAddition',signed(a.addition)+' D · '+T(a.zone))}${row('llPrincipal',signed(a.first)+' / '+signed(a.second)+' D')}</dl>`+
    `<p class="hint">${T(!raw.corrected?'llDisabled':s.design==='single'&&s.addD?'llSingleWarning':'llCentreNote')}</p>`+
    (a.mixed?`<p class="hint">${T('llMixed')} ${signed(a.low)}–${signed(a.high)} D</p>`:'')+
    (!s.cylinderD?`<p class="hint">${T('llNoAxis')}</p>`:'');
 }
 function diagram(s){
   // y is the solver's sampled entrance-aperture coordinate plus gazeYM.
   // This is not a reconstructed physical lens or an ocular rotation angle.
   const y=v=>110-v*3200,axis=s.axisRad,cy=y(s.gazeYM),r=s.pupilM/2*3200;
   const line=(a,cls)=>`<path class="${cls}" d="M${110-78*Math.cos(a)},${110+78*Math.sin(a)}L${110+78*Math.cos(a)},${110-78*Math.sin(a)}"/>`;
   let bands='';for(let i=0;i<60;i++){const v=.03-i*.001,copy={...s,corrected:true,gazeYM:v},q=inspect(copy),alpha=s.addD?Math.max(0,Math.min(1,q.addition/s.addD)):0;bands+=`<rect x="14" y="${y(v)}" width="192" height="3.3" fill="var(--accent)" opacity="${.08+alpha*.3}"/>`;}
   return `<svg id="lens-map" viewBox="0 0 220 220" role="img" aria-label="${esc(T('llDiagram'))}" data-gaze="${s.gazeYM}" data-axis="${axis}"><defs><clipPath id="lens-map-clip"><circle cx="110" cy="110" r="96"/></clipPath></defs><g clip-path="url(#lens-map-clip)" opacity="${s.corrected?1:.45}">${bands}${s.design==='bifocal'?`<path class="lens-boundary" d="M14,${y(-.003)}H206"/>`:''}${line(axis,'lens-axis')}${line(axis+Math.PI/2,'lens-cross')}<circle class="lens-aperture" cx="110" cy="${cy}" r="${r}"/><path class="lens-axis" d="M105,${cy}h10 M110,${cy-5}v10"/></g><circle class="lens-boundary" cx="110" cy="110" r="96"/><text x="207" y="113">0°</text><text x="110" y="10" text-anchor="middle">90°</text></svg>`;
 }
 function causes(raw,s,change){
   const physical=s.traceModel==='surfaces';
   const notes=[T(!raw.corrected?physical?'surfaceBare':'llDisabled':physical?'surfaceLensCause':s.design==='single'&&s.addD?'llSingleWarning':'llCentreNote')];
   if(!physical&&!s.cylinderD)notes.push(T('llNoAxis'));
   if(raw.corrected&&raw.lensAuthority==='geometry')notes.push(T('llGeometryPower'));
   const changed=change?Object.keys(D.defaults).filter(k=>change.before[k]!==change.after[k]):[];
   if(changed.includes('axisRad')&&s.cylinderD)notes.push(T('llAxisCause'));
   if(changed.includes('vertexM')&&raw.corrected)notes.push(T('llVertexCause'));
   if(changed.includes('gazeYM')&&raw.corrected&&!physical)notes.push(T(s.design==='single'?'llSingleGaze':'llGazeCause'));
   if(physical&&changed.some(k=>['fieldXRad','fieldYRad','wearXM','wearYM','tiltXRad','tiltYRad'].includes(k)))notes.push(T('surfacePoseCause'));
   if(changed.includes('material'))notes.push(T(raw.lensAuthority==='geometry'?'llMaterialGeometry':'llMaterialRx'),T(O.displayContext.modelKeys(s)[1]));
   if(changed.length>1)notes.push(T('llMultiple'));
   return notes.map(t=>`<p>${esc(t)}</p>`).join('');
 }
 function schemePair(current,a,b,responseD){
   const side=source=>D.make({...current,...Object.fromEntries(keys.map(k=>[k,source[k]])),responseMode:'manual',responseD});
   return {a:side(a),b:side(b)};
 }
 const steps={axis:3,addition:5,vertex:3};
 function exercise(id,index){
   if(!Object.hasOwn(steps,id)||!Number.isInteger(index)||index<0||index>=steps[id])throw Error('exercise:step');
   let s=D.make({traceModel:'equivalent',corrected:true,responseMode:'manual',responseD:0,capacityMode:'manual',capacityD:0,distanceM:5,infinity:false});
   if(id==='axis'){
     s=D.make({...s,eyeCylinderD:-2});s=D.make({...s,...P.correctionFromEye(s)});
     if(index===1)s.axisRad=P.axis(s.axisRad+Math.PI/6);
   }else if(id==='addition'){
     s=D.make({...s,distanceM:.4,infinity:false,addD:index===0?0:2.5});
     if(index===2||index===3)s.distanceM=5;
     if(index>=3){s.design='bifocal';s.gazeYM=index===3?.008:-.015;}
   }else{
     s=D.make({...s,eyeSphereD:-8});s=D.make({...s,...P.correctionFromEye(s)});
     if(index>0)s.vertexM=.02;if(index===2)s=D.make({...s,...P.correctionFromEye(s)});
   }
   return D.make(s);
 }
 function markup(){return `<details id="lens-learning"><summary>${T('llTools')}</summary><div class="lens-learning-body"><h3>${T('llDiagram')}</h3><div id="lens-diagram"></div><div id="lens-meridians" class="hint"></div><div class="tools">${[['far',.008],['middle',-.005],['near',-.015]].map(([key,v])=>`<button data-lens-gaze="${v}">${T('llLook-'+key)}</button>`).join('')}</div><p id="lens-map-note" class="hint">${T('llDiagramNote')}</p><h3>${T('llCause')}</h3><div id="lens-causes"></div><details><summary>${T('llSchemes')}</summary><p>${T('llSchemeNote')}</p><div class="tools"><button data-lens-save="A">${T('llSaveA')}</button><button data-lens-save="B">${T('llSaveB')}</button><button data-action="lens-schemes">${T('llCompare')}</button></div><p id="lens-scheme-status" class="hint"></p></details><details><summary>${T('llMaterials')}</summary><p id="lens-material-model"></p><p>${T('llMaterialRx')}</p><p>${T('llMaterialGeometry')}</p><p>${T('llMaterialLimits')}</p><button data-action="lens-materials">${T('compareMaterials')}</button></details><details id="lens-exercises"><summary>${T('llExercises')}</summary><p>${T('llExerciseNote')}</p><div class="tools">${Object.keys(steps).map(id=>`<button data-lens-exercise="${id}">${T('llExercise-'+id)}</button>`).join('')}</div><section id="lens-lesson" hidden><h4 id="lens-lesson-title"></h4><p id="lens-lesson-copy"></p><p id="lens-lesson-result"></p><div class="tools"><button data-lesson-step="-1">${T('llPrevious')}</button><button data-action="lens-lesson-replay">${T('llReplay')}</button><button data-lesson-step="1">${T('llNext')}</button><button data-action="lens-lesson-end">${T('llRestore')}</button></div></section></details></div></details>`;}
 O.lensLearning={keys,inspect,summary,diagram,causes,schemePair,steps,exercise,markup,signed};
})();
