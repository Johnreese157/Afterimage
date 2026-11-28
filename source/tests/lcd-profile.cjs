'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {load,render,root}=require('./load.cjs'),lab=load(),{LAB}=lab,E=LAB.engine,L=LAB.lcd,results=[];
const step=(s,...es)=>es.reduce((s,e)=>E.dispatch(s,e),s),copy=x=>JSON.parse(JSON.stringify(x));
function test(name,fn){try{fn();results.push({name,passed:true});console.log('PASS',name);}catch(e){results.push({name,passed:false,error:e.stack});console.error('FAIL',name,e.message);}}
function gui(id='first-night',tilt=false){let s=E.initial(id);if(tilt){s=step(s,{type:'MENU'},{type:'MENU'});for(let i=0;s.paramCursor!=='TILT'&&i<40;i++)s=step(s,{type:'CURSOR',direction:1});assert.equal(s.paramCursor,'TILT');s=step(s,{type:'ADJUST',direction:1},{type:'MENU'});}return step(s,{type:'TRACE',source:'FRAME',side:'BOTH'},{type:'DATA'},{type:'SET',field:'mode',value:'GUI'},{type:'BLOCK'},{type:'MOUNT'},{type:'CHUCK'},{type:'COVER',closed:true},{type:'START'},{type:'TICK',delta:.25});}
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
test('same workpiece keeps a common ruler for thin/thick and PNT/curve/tilt inputs',()=>{
 const s=gui(),m=E.machiningPreview(s),v=copy(L.sectionView(m));
 const getRuler=q=>L.sectionProfile(m,q).match(/<g data-section-ruler="true"[\s\S]*?<\/g>/)[0];
 assert.equal(getRuler(m.sections[m.thinIndex]),getRuler(m.sections[m.thickIndex]));
 for(const pnt of [-15,-.6,0,.6,15]){
  const next=step(s,{type:'SET_SECTION',field:'PNT',value:pnt});assert.deepEqual(copy(L.sectionView(E.machiningPreview(next))),v);
 }
 for(const curve of [3,4,5])assert.deepEqual(copy(L.sectionView(E.machiningPreview(step(s,{type:'SET_SECTION',field:'CRV',value:curve})))),v);
 const tilted=step(gui('guided-bevel',true),{type:'SET_SECTION',field:'CRV',value:4});
 const baseView=copy(L.sectionView(E.machiningPreview(tilted)));
 const tiltNext=step(tilted,{type:'SET_SECTION',field:'TILT',value:1}),tm=E.machiningPreview(tiltNext);
 assert.equal(tm.tiltApplied,true);assert.deepEqual(copy(L.sectionView(tm)),baseView);
});
test('PNT 0.6 mm moves marker by exactly three 0.2 mm divisions',()=>{
 const s=gui(),m=E.machiningPreview(s),q=m.sections[s.simulation.index],v=L.sectionView(m);
 const next=step(s,{type:'SET_SECTION',field:'PNT',value:.6}),nm=E.machiningPreview(next),nq=nm.sections[s.simulation.index];
 const tip=(model,section)=>Number(L.sectionProfile(model,section).match(/data-tip-x="([^"]+)"/)[1]);
 close(tip(nm,nq)-tip(m,q),.6*v.scale);
 const ticks=[...L.sectionProfile(m,q).matchAll(/data-section-tick="([^"]+)" d="M ([\d.-]+)/g)];
 close(Number(ticks[1][1])-Number(ticks[0][1]),.2);
 assert.ok(Math.abs(Number(ticks[1][2])-Number(ticks[0][2])-.2*v.scale)<.0002);
 assert.match(LAB.lcdNote(next,E.geometry(next),nm),/当前截面：边厚/);
});
test('tip points upward and projection retains axial thickness without moving edge endpoints',()=>{
 const m=E.machiningPreview(gui()),q=m.sections[m.thinIndex],v=L.sectionView(m),slope=L.sectionSlope(m.surface,q);
 // Independent finite difference of the supplied spherical surfaces.
 const h=1e-5,sag=(R,r)=>R===null?0:Math.sign(R)*(Math.abs(R)-Math.sqrt(R*R-r*r));
 const derivative=R=>(sag(R,q.radius-h)-sag(R,q.radius+h))/(2*h);
 close(slope,(derivative(m.surface.frontRadius)+derivative(m.surface.backRadius))/2);
 const paths=[...L.sectionProfile(m,q).matchAll(/data-section-material="true" d="([^"]+)"/g)].map(x=>x[1]);
 const coords=[...paths.join(' ').matchAll(/[ML] ([\d.-]+) ([\d.-]+)/g)].map(x=>[Number(x[1]),Number(x[2])]);
 const apexX=95+(q.apex-v.center)*v.scale;
 assert.ok(coords.some(([x,y])=>Math.abs(x-apexX)<.001&&Math.abs(y-v.top)<.001));
 assert.ok(coords.some(([,y])=>y>v.top+10));
 assert.ok(!paths.some(d=>d.includes(' Z')),'no artificial closed back edge');
 for(const depth of [0,.8,2.4])close((q.back+slope*depth)-(q.front+slope*depth),q.thickness);
});
test('B CRV changes thick-point tip while numeric-curve thin anchor stays 5:5',()=>{
 const s=step(gui(),{type:'SET_SECTION',field:'CRV',value:4}),m=E.machiningPreview(s);
 const next=step(s,{type:'SET_SECTION',field:'CRV',value:4.1}),nm=E.machiningPreview(next);
 close(nm.sections[nm.thinIndex].frontMargin,nm.sections[nm.thinIndex].thickness/2);
 close(m.sections[m.thinIndex].apex,nm.sections[nm.thinIndex].apex);
 assert.ok(Math.abs(m.sections[m.thickIndex].apex-nm.sections[nm.thickIndex].apex)>.001);
 assert.notEqual(L.sectionProfile(m,m.sections[m.thickIndex]),L.sectionProfile(nm,nm.sections[nm.thickIndex]));
});
test('off-scale tips show boundary direction; empty residual pieces are never filled back in',()=>{
 const s=gui();for(const pnt of [-15,15]){
  const next=step(s,{type:'SET_SECTION',field:'PNT',value:pnt}),m=E.machiningPreview(next),q=m.sections[next.simulation.index];
  const svg=L.sectionProfile(m,q);assert.match(svg,new RegExp('data-section-tip="'+(pnt<0?'left':'right')+'"'));assert.doesNotMatch(svg,/data-tip-x|NaN|Infinity|undefined/);
  const empty=Object.assign({},q,{profilePieces:[]});assert.doesNotMatch(L.sectionProfile(m,empty),/data-section-material/);
 }
 assert.equal(L.sectionView({sections:[{front:0,back:1e300}],settings:{},surface:{}}),null);
});
test('all built-in sections render finitely and projection does not mutate machining or replay',()=>{
 for(const c of LAB.data.cases){
  const s=gui(c.id),m=E.machiningPreview(s);if(!m?.sections?.length)continue;
  const before=JSON.stringify(m),stateBefore=JSON.stringify(s);
  for(const q of m.sections)assert.doesNotMatch(L.sectionProfile(m,q),/NaN|Infinity|undefined/);
  render(lab,s);assert.equal(JSON.stringify(m),before);assert.equal(JSON.stringify(s),stateBefore);
 }
 assert.equal(LAB.session.replayVersion,23);
});
fs.writeFileSync(path.join(root,'test-results/lcd-profile.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'release/FE-100-LAB-v1.0.0.html'))).digest('hex'),passed:results.filter(x=>x.passed).length,total:results.length,results},null,2));
if(results.some(x=>!x.passed))process.exitCode=1;
