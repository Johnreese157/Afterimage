const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
module.exports=async function({root,file,call,evaluate,click,version,errors}){
 const checks=[];
 for(const width of [320,390,1000,1600,1920]){
  await call('Emulation.setDeviceMetricsOverride',{width,height:1100,deviceScaleFactor:1,mobile:false});
  for(const theme of ['warm','graphite','black']){
   await click('[data-action="settings"]');await click('[data-theme-choice="'+theme+'"]');await evaluate('document.getElementById(AfterimagePreferences.status().dirty?"desktop-apply":"desktop-revert").click()');
   await evaluate('LAB.application.reveal(".original-keyboard")');
   await evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
   const result=await evaluate(`(()=>{
    const host=document.createElement('div');host.style.background='var(--paper-panel)';document.body.append(host);
    const colors={};for(const [state,variable] of [['fail','--danger'],['risk','--amber']]){
     const tag=document.createElement('span');tag.className='review-tag '+state;tag.textContent=state;host.append(tag);
     const reference=document.createElement('span');reference.style.color='var('+variable+')';host.append(reference);
     colors[state]={actual:getComputedStyle(tag).color,expected:getComputedStyle(reference).color,text:tag.textContent,background:getComputedStyle(host).backgroundColor};
    }
    host.remove();const lcd=document.querySelector('#lcd svg'),r=lcd.getBoundingClientRect(),v=lcd.viewBox.baseVal;
    const controls=[...document.querySelectorAll('.original-keyboard button')].map(e=>({width:e.getBoundingClientRect().width,height:e.getBoundingClientRect().height}));
    return {colors,overflow:document.documentElement.scrollWidth-innerWidth,lcdRatio:r.width/r.height,viewRatio:v.width/v.height,controls};
   })()`);
   assert.ok(result.overflow<=1);assert.ok(Math.abs(result.lcdRatio-result.viewRatio)<.01);
   assert.ok(result.controls.every(r=>r.width>15&&r.height>15));
   const luminance=c=>c.match(/[\d.]+/g).slice(0,3).map(Number).map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((s,x,i)=>s+x*[.2126,.7152,.0722][i],0);
   for(const color of Object.values(result.colors)){assert.equal(color.actual,color.expected);assert.notEqual(color.actual,color.background);assert.ok(color.text);const a=luminance(color.actual),b=luminance(color.background);color.contrast=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);assert.ok(color.contrast>=4.5,'small status text contrast');}
   checks.push({width,theme,...result});
   if([320,1000,1600].includes(width)&&theme==='black'){
    await evaluate('document.querySelector(".machine").scrollIntoView({block:"start",behavior:"instant"})');
    const shot=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});fs.writeFileSync(path.join(root,'test-results',`repair-style-${width}.png`),Buffer.from(shot.data,'base64'));
   }
  }
 }
 const motion=[];for(const value of ['no-preference','reduce']){
  await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value}]});
  motion.push(await evaluate(`(()=>{const e=document.querySelector('.maintenance-svg path');return {matches:matchMedia('(prefers-reduced-motion:reduce)').matches,duration:getComputedStyle(e).transitionDuration,animation:getComputedStyle(e).animationName}})()`));
 }
 assert.equal(motion[0].matches,false);assert.equal(motion[1].matches,true);assert.equal(motion[1].duration,'0s');assert.equal(motion[1].animation,'none');checks.push({motion});
 assert.deepEqual(errors,[]);
 fs.writeFileSync(path.join(root,'test-results/repair-style.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),browser:version,passed:checks.length,total:16,checks,errors},null,2));
};
