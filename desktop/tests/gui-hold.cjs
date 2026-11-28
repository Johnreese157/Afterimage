'use strict';
const {Host,sleep}=require('./host.cjs');
(async()=>{const h=new Host('native');try{await h.start();console.log('GUI_READY',JSON.stringify({profile:h.res.profile,endpoint:h.endpoint}));for(let i=0;i<1800&&h.child.exitCode===null;i++)await sleep(100);}finally{await h.finish('gui-observation-ended');}})().catch(e=>{console.error(e.stack);process.exitCode=1;});
