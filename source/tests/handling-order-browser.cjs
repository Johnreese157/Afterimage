const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
module.exports=async function({root,file,call,evaluate,click,version,errors,requests}){
 const checks=[],sleep=ms=>new Promise(r=>setTimeout(r,ms)),action=a=>click('[data-action="'+a+'"]');
 // Sample real interpolated SVG transforms, not just the final clamped flag.
 // The shaft tail must remain inside its bearing, and each bearing rests on the base.
 const support=await evaluate(`(()=>{
   const r=document.querySelector('#handling-display').cloneNode(true);r.removeAttribute('id');r.style.cssText='position:relative;inset:auto;width:520px;height:300px';document.body.append(r);
   const v=LAB.handlingView.create(r),state={...LAB.engine.initial(),mounted:true,clamped:false,coverClosed:false};
   const q=name=>r.querySelector('[data-handling-part="'+name+'"]');
   const box=name=>{const e=q(name),b=e.getBBox(),m=e.getScreenCTM(),a=new DOMPoint(b.x,b.y).matrixTransform(m),z=new DOMPoint(b.x+b.width,b.y+b.height).matrixTransform(m);return {left:a.x,right:z.x,top:a.y,bottom:z.y};};
   const samples=[];let fixedLeft,seatedLens;
   const inspect=(phase,time)=>{const left=box('adapter-shaft'),right=box('chuck-shaft'),a=box('adapter-bearing'),b=box('chuck-bearing'),base=box('base');
     // Left foot extends beyond the housing; x=128 is the actual shaft entry face.
     const face=new DOMPoint(128,131).matrixTransform(q('adapter-bearing').getScreenCTM()).x;
     const lens=box('lens'),same=(a,b)=>Object.keys(a).every(k=>Math.abs(a[k]-b[k])<.1);
     samples.push({phase,time,leftFixed:same(left,fixedLeft),lensSeated:['insert','remove','empty-clamp','empty-release'].includes(phase)||same(lens,seatedLens),rightFace:right.left,leftConnected:left.left<face-1&&left.right>face+1&&left.top>=a.top&&left.bottom<=a.bottom,rightConnected:right.left<b.left-1&&right.right>b.left+1&&right.top>=b.top&&right.bottom<=b.bottom,grounded:Math.abs(a.bottom-base.top)<.1&&Math.abs(b.bottom-base.top)<.1});};
   const sample=(phase,duration)=>{const animations=r.getAnimations({subtree:true});animations.forEach(a=>a.pause());for(const f of [0,.2,.5,.8,1]){animations.forEach(a=>a.currentTime=duration*f);inspect(phase,duration*f);}};
   v.update(state,{epoch:0});fixedLeft=box('adapter-shaft');seatedLens=box('lens');v.update({...state,clamped:true},{epoch:0});sample('clamp',620);
   v.update(state,{epoch:0});sample('release',1240);
   v.update({...state,clamped:true},{epoch:0});r.getAnimations({subtree:true}).forEach(a=>{a.pause();a.currentTime=240});inspect('mid-clamp',240);
   v.update(state,{epoch:0});sample('reverse',1240);
   v.update({...state,clamped:true},{epoch:0,reducedMotion:true});inspect('reduced',0);
   v.update(state,{epoch:1});inspect('reset',0);
   const empty={...state,mounted:false,clamped:false,chuckClosed:false};
   v.update(empty,{epoch:2});v.update({...empty,chuckClosed:true},{epoch:2});sample('empty-clamp',620);
   const leftFace=new DOMPoint(q('adapter-shaft').getBBox().x+q('adapter-shaft').getBBox().width,131).matrixTransform(q('adapter').getScreenCTM()),rightFace=new DOMPoint(226,131).matrixTransform(q('chuck').getScreenCTM());
   if(Math.abs(leftFace.x-rightFace.x)>.1)throw new Error('empty jaw faces do not meet');
   v.update(empty,{epoch:2});sample('empty-release',620);
   v.update(state,{epoch:3});v.update({...state,mounted:false},{epoch:3});sample('remove',620);
   v.update(state,{epoch:3});sample('insert',620);
   // The process lift still moves both shafts together with the machine assembly.
   const E=LAB.engine,loaded=[{type:'TRACE',source:'FRAME',side:'BOTH'},{type:'DATA'},{type:'BLOCK'},{type:'MOUNT'},{type:'CHUCK'},{type:'COVER',closed:true}].reduce(E.dispatch,E.initial());
   v.update(loaded,{epoch:4});const beforeLeft=box('adapter-shaft'),beforeRight=box('chuck-shaft');
   v.update(E.dispatch(loaded,{type:'START'}),{epoch:4});r.getAnimations({subtree:true}).forEach(a=>{a.pause();a.currentTime=620;});
   const liftedLeft=box('adapter-shaft'),liftedRight=box('chuck-shaft');
   if(!(liftedLeft.top<beforeLeft.top-1&&Math.abs((liftedLeft.top-beforeLeft.top)-(liftedRight.top-beforeRight.top))<.1&&Math.abs(liftedLeft.left-beforeLeft.left)<.1&&Math.abs(liftedRight.left-beforeRight.left)<.1))throw new Error('process lift must move both shafts together without changing the seating');
   v.destroy();r.remove();return samples;
 })()`);
 assert.ok(support.every(s=>s.leftFixed&&s.lensSeated&&s.leftConnected&&s.rightConnected&&s.grounded),JSON.stringify(support));
 for(const phase of ['clamp','release','empty-clamp','empty-release']){const samples=support.filter(s=>s.phase===phase);assert.ok(Math.abs(samples.at(-1).rightFace-samples[0].rightFace)>1,'right shaft must move: '+phase);}
 const read=()=>evaluate(`(()=>{const r=document.querySelector('#handling-display'),p=n=>r.querySelector('[data-handling-part="'+n+'"]'),style=n=>getComputedStyle(p(n));return {hand:r.dataset.handSupported,opacity:+style('hand').opacity,lensOpacity:+style('lens').opacity,cover:r.dataset.cover,coverPose:style('cover').transform,clamped:r.dataset.clamped,chuckClosed:r.dataset.chuckClosed,jaw:style('chuck').transform,mounted:r.dataset.mounted,note:r.querySelector('.handling-message').textContent,active:r.getAnimations({subtree:true}).length};})()`);
 await action('clamp');await sleep(700);let empty=await read();assert.equal(empty.chuckClosed,'true');assert.equal(empty.clamped,'false');assert.equal(empty.mounted,'false');assert.equal(empty.opacity,0);assert.equal(empty.lensOpacity,0);assert.match(empty.note,/空载/);
 assert.equal(await evaluate(`document.querySelector('[data-action="clamp"]').getAttribute('aria-pressed')`),'true');
 await evaluate("document.documentElement.style.scrollbarGutter='stable';LAB.application.reveal('#handling-display');document.querySelector('#handling-display').scrollIntoView({block:'center',behavior:'instant'});new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))");
 const emptyClip=await evaluate(`(()=>{const r=document.querySelector('#handling-display').getBoundingClientRect();return {x:r.x+scrollX,y:r.y+scrollY,width:r.width,height:r.height,scale:2};})()`);
 const emptyImage=await call('Page.captureScreenshot',{format:'png',clip:emptyClip,captureBeyondViewport:false});fs.writeFileSync(path.join(root,'test-results/handling-empty-chuck.png'),Buffer.from(emptyImage.data,'base64'));await evaluate("document.documentElement.style.removeProperty('scrollbar-gutter')");
 await action('cover');await action('clamp');await sleep(1400);empty=await read();assert.equal(empty.cover,'closed');assert.equal(empty.chuckClosed,'false');assert.equal(empty.opacity,0);assert.equal(empty.lensOpacity,0);
 await action('clamp');await action('clamp');await sleep(700);assert.equal((await read()).chuckClosed,'false');assert.equal((await read()).active,0);
 await action('cover');await sleep(850);checks.push('empty jaws toggle with either cover position, stay supported and never show a lens or hand');
 await click('[data-action="trace"][data-side="BOTH"]');await action('load');await action('block');await action('mount');await sleep(680);
 let s=await read();assert.equal(s.hand,'true');assert.equal(s.opacity,1);await action('cover');assert.equal((await read()).cover,'open');assert.equal((await read()).coverPose,s.coverPose);assert.match((await read()).note,/手扶/);checks.push('mounted lens visibly held; premature cover closure rejected without motion');
 // Capture stable hand support; scrollbar reservation prevents clip shift in off-screen screenshots.
 await evaluate("document.documentElement.style.scrollbarGutter='stable'");await sleep(50);
 const clip=await evaluate(`(()=>{const r=document.querySelector('#handling-display').getBoundingClientRect();return {x:r.x+scrollX,y:r.y+scrollY,width:r.width,height:r.height,scale:2};})()`);const image=await call('Page.captureScreenshot',{format:'png',clip,captureBeyondViewport:true});fs.writeFileSync(path.join(root,'test-results/handling-hand-supported.png'),Buffer.from(image.data,'base64'));
 await evaluate("document.documentElement.style.removeProperty('scrollbar-gutter')");
 await action('clamp');await action('cover');await sleep(200);assert.equal((await read()).opacity,1);assert.equal((await read()).coverPose,s.coverPose);await sleep(1950);s=await read();assert.equal(s.opacity,0);assert.equal(s.cover,'closed');assert.equal(s.clamped,'true');checks.push('rapid CHUCK then cover closes only after jaws tighten and hand withdraws');
 await action('clamp');s=await read();assert.equal(s.clamped,'true');assert.equal(s.hand,'false');assert.match(s.note,/先打开/);await action('cover');await sleep(850);const jaw=(await read()).jaw;
 await evaluate("document.documentElement.style.scrollbarGutter='stable'");await sleep(50);
 await evaluate("LAB.application.reveal('#handling-display');document.querySelector('#handling-display').scrollIntoView({block:'center',behavior:'instant'});new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))");
 const clampedClip=await evaluate(`(()=>{const r=document.querySelector('#handling-display').getBoundingClientRect();return {x:r.x+scrollX,y:r.y+scrollY,width:r.width,height:r.height,scale:2};})()`);
 const clampedImage=await call('Page.captureScreenshot',{format:'png',clip:clampedClip,captureBeyondViewport:false});fs.writeFileSync(path.join(root,'test-results/handling-clamped.png'),Buffer.from(clampedImage.data,'base64'));
 await evaluate("document.documentElement.style.removeProperty('scrollbar-gutter')");
 await action('clamp');await sleep(150);assert.equal((await read()).jaw,jaw);assert.equal((await read()).hand,'true');await sleep(1200);assert.equal((await read()).opacity,1);assert.notEqual((await read()).jaw,jaw);await action('cover');assert.equal((await read()).cover,'open');checks.push('release requires open cover; hand arrives before jaws release and blocks closing');
 await action('mount');await sleep(680);s=await read();assert.equal(s.hand,'false');assert.equal(s.opacity,0);assert.equal(s.mounted,'false');checks.push('removal takes lens and supporting hand out together');
 await action('mount');await action('clamp');await action('clamp');await action('mount');await sleep(700);s=await read();assert.equal(s.mounted,'false');assert.equal(s.opacity,0);assert.equal(s.active,0);await action('mount');await action('clamp');await action('cover');await action('reset');await sleep(2100);s=await read();assert.equal(s.cover,'open');assert.equal(s.mounted,'false');assert.equal(s.opacity,0);assert.equal(s.active,0);checks.push('rapid reversal and reset cancel queued hand and cover motions');
 await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});await sleep(100);await click('[data-action="trace"][data-side="BOTH"]');await action('load');await action('block');await action('mount');s=await read();assert.equal(s.opacity,1);assert.equal(s.active,0);await action('clamp');assert.equal((await read()).opacity,0);await action('cover');assert.equal((await read()).cover,'closed');checks.push('reduced motion preserves same sequence without animation');
 assert.deepEqual(errors,[]);assert.deepEqual(requests.filter(u=>/^https?:/.test(u)),[]);
 fs.writeFileSync(path.join(root,'test-results/handling-order-browser.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),browser:version,passed:checks.length,total:7,checks,support,errors},null,2));checks.forEach(c=>console.log('PASS',c));
};
