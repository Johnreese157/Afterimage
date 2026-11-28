'use strict';
const fs=require('node:fs'),path=require('node:path'),out=path.resolve(__dirname,'../audits/20261101-scene-art-v3');
module.exports=async({check,assert,evaluate,input,viewport,call,sleep,ready})=>{
 for(const [lang,theme] of [['zh','warm'],['en','black'],['ja','graphite']])await check('scene-visual-'+lang,async()=>{
  await input('language',lang);await input('theme',theme);await evaluate('OpticsLab.debug.view.original=true;OpticsLab.debug.update({infinity:true})');await ready();
  for(const width of [390,1920]){await viewport(width,1080,width===390?2:1);await evaluate('document.querySelector(".right").scrollTop=0;document.getElementById("scene-stage").scrollIntoView({block:"center"});document.activeElement.blur()');await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:1,y:1});await sleep(50);assert.equal(await evaluate('document.documentElement.scrollWidth>innerWidth+1'),false);const shot=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(out,'scene-'+lang+'-'+width+'.png'),Buffer.from(shot.data,'base64'));}
 });
};
