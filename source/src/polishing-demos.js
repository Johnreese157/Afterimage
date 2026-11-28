/* FE-100 demonstrations use real session events and frozen independent trials. */
(function(global){
 'use strict';const LAB=global.LAB,E=LAB.engine,P=LAB.polishing,ev=type=>({type}),set=(field,value)=>({type:'SET',field,value});
 const load=[{type:'TRACE',source:'FRAME',side:'BOTH'},ev('DATA_SET'),set('height',0),ev('POL')],mount=[{type:'BLOCK',mode:'ACT'},ev('MOUNT'),ev('CHUCK'),{type:'COVER',closed:true}],remove=[{type:'COVER',closed:false},ev('CHUCK'),ev('MOUNT')];
 const step=(title,text,events,expect,target='#polishing-study')=>({title,text,events,expect,target}),ok=(label,met)=>({label,met:!!met});
 function enter(s,item){let v=s;const es=[];const send=e=>{es.push(e);v=E.dispatch(v,e);};for(let i=0;v.screen!=='MENU'&&i<4;i++)send(ev('MENU'));for(let i=0;v.menuCursor!==item.screen&&i<12;i++)send(ev('CURSOR'));send(ev('SELECT'));send({type:'POL_SELECT',id:item.id});return es;}

 // Checks read frozen trial records only; no change to the machining or save model.
 function evidence(s,kind){
  const first=s.runs[0],last=s.runs.at(-1),quantity=kind==='level'?'coverage':kind;
  if(!P.measurable(first)||!P.measurable(last)||first.workpieceId===last.workpieceId||first.snapshot.eye!==last.snapshot.eye)return null;
  if(JSON.stringify(first.snapshot.settings)!==JSON.stringify(last.snapshot.settings))return null;
  const bank=P.key(first.snapshot,kind);
  if(P.key(last.snapshot,kind)!==bank)return null;
  const readings=[first,last].map(r=>s.polishing.measurements.find(m=>m.runId===r.runId&&m.kind===quantity&&m.bank===bank));
  if(readings.some(m=>!m||!Number.isFinite(m.measured)||!Number.isFinite(m.model)))return null;
  return readings;
 }
 function improved(readings,kind){
  if(!readings)return false;
  const [a,b]=readings;
  // These are teaching targets, not a physical gloss certificate. For the phi45
  // size trial the manual accepts 45.00–45.10 mm, not only an exact zero error.
  return ['model','measured'].every(key=>kind==='level'?b[key]>=100-1e-8&&b[key]>a[key]:kind==='size'?b[key]>=-1e-8&&b[key]<=.1+1e-8&&Math.abs(b[key])<Math.abs(a[key]):Math.abs(b[key])<.02&&Math.abs(b[key])<Math.abs(a[key]));
 }
 function levelTrials(s){
  if(s.runs.length<3||new Set(s.runs.map(r=>r.workpieceId)).size!==s.runs.length)return false;
  return s.runs.every((r,i)=>{
   const key=P.key(r.snapshot,'level'),value=P.value(r.snapshot,key),previous=i?P.value(s.runs[i-1].snapshot,key):value;
   return P.measurable(r)&&value<.5&&value>=previous&&value-previous<=.1+1e-8&&s.polishing.measurements.some(m=>m.runId===r.runId&&m.kind==='coverage'&&m.bank===key);
  });
 }
 for(const kind of ['level','size','bevel','axis']){
  const item=P.items.find(i=>i.kind===kind),bias=kind==='axis'?.5:.2,id=kind==='level'?'polish-calibration':'polish-'+kind;
  const guidance={level:"检查接触范围，每次增加 0.1 后换新片试加工，设定不得达到 0.5。覆盖率只是本模型的接触量，不能证明实际光泽。",size:"使用直径 45 mm 的标准轮廓，尺寸补偿为 0。本例直径检查范围为 45.00～45.10 mm；记录的是相对 45.00 mm 的误差，零误差并非唯一合格值。",bevel:"检查尖边前后两面：前侧未抛到时增加抛光尖边常数，后侧未抛到时减小。该常数独立于普通尖边常数及 PNT；此例的恒定偏移只是教学近似。",axis:"使用方形 45 mm 试片，从前表面观察。左上未抛到时增大抛光轴位常数，右上未抛到时减小；后视左右相反。本例每次调整 0.5° 并复测，需按十次 0.05°。"}[kind];
  const measure=s=>[...remove,{type:'POL_MEASURE',runId:s.runs.at(-1).runId,kind:kind==='level'?'coverage':kind,value:kind==='level'?s.runs.at(-1).result.polishing.coverage*100:s.runs.at(-1).result.polishing[kind+'Error']}];
  LAB.demos.definitions.push({id,title:item.label+'：抛光试片、校准与复测',topics:['maintenance','sizeAdjustment','axisAdjustment'],caseId:'first-night',deviceType:'PLB-2R',standard:kind==='axis'?'square':'circle',
   source:'标准试片与接触误差使用教学模型，不能据此认证实物光泽。',setup:[...load,{type:'POL_RIG',field:kind,value:bias},...mount],checkpoint:3,
   task:guidance+' '+'根据第一块试片读数调整当前抛光常数，保留后返回布局、换新毛坯重新加工，取片复测。独立设备偏差保持原值。',observe:s=>'POL '+(s.settings.polish?'ON':'OFF')+' · 已记录 '+s.polishing.measurements.length+' 次冻结测量。',
   steps:[
    step('加工第一块标准试片',guidance,[ev('START'),ev('FINISH')],s=>s.phase==='complete'&&!!s.runs.at(-1).result.polishing,'#handling-display'),
    step('取片测量','冻结结果保留。尺寸、尖边位置、轴位与接触覆盖是不同的量，不能相互代替。',measure,s=>s.polishing.measurements.length===1),
    step('进入对应抛光常数','普通精磨常数保持不变。',s=>enter(s,item),s=>s.screen===item.screen),
    step(kind==='level'?"先增加 0.10，再试加工":'根据试片增加补偿',kind==='level'?"抛光程度每次增加 0.1 mm 后用新试片检查，不要一次增加 0.20 mm，也不得达到 0.5 mm。每次按键增加 0.05 mm，因此本步按两次。":'本例增加 '+bias.toFixed(2)+' '+item.unit+'；为教学初值。',Array.from({length:Math.round((kind==='level'?.1:bias)/.05)},()=>({type:'ADJUST',direction:1})),s=>Math.abs(P.value(s,item.id)-(kind==='level'?.1:bias))<1e-8),
    step('保留并换新毛坯','旧试片不会自动变好。',[ev('SELECT'),ev('MENU'),ev('MENU'),ev('NEW_BLANK'),...mount],s=>s.clamped&&s.workpieces.R.generation===2),
    step('再次加工与复测','相同误差、不同补偿，使用第二块试片验证。',[ev('START'),ev('FINISH')],s=>s.phase==='complete'&&s.runs.length===2,'#handling-display'),
    ...(kind==='level'?[
     step("检查中间试片","补偿 0.10 后仍有未接触区域。保留这次读数，再增加 0.10，并另换新片验证；不能把未改善的结果判为完成。",measure,s=>s.polishing.measurements.length===2&&s.runs.at(-1).result.polishing.coverage<1),
     step("再增加 0.10","第二块试片已经检查，现将抛光程度从 0.10 增加到 0.20。每次调整后都要重新试加工。",s=>[...enter(s,item),{type:'ADJUST',direction:1},{type:'ADJUST',direction:1}],s=>P.value(s,item.id)===.2),
     step("换第三块试片验证","保留补偿，换新毛坯并加工；前两块试片和读数保持不变。",[ev('SELECT'),ev('MENU'),ev('MENU'),ev('NEW_BLANK'),...mount,ev('START'),ev('FINISH')],s=>s.phase==='complete'&&s.runs.length===3,'#handling-display')
    ]:[]),
    step('比较冻结读数','校正误差下降或接触覆盖恢复；真实表面仍需实测检查。',measure,s=>s.polishing.measurements.length===(kind==='level'?3:2)&&(kind==='level'?s.runs.at(-1).result.polishing.coverage===1:Math.abs(s.runs.at(-1).result.polishing[kind+'Error'])<1e-8))
   ],check:s=>[ok("同眼别、同补偿组的独立试片已复测",!!evidence(s,kind)),ok("对应读数改善并达到本例目标",improved(evidence(s,kind),kind)),ok('设备误差未归零',s.polishing.rig[kind]===bias),...(kind==='level'?[ok('抛光程度分次调整，每次均用新片检查',levelTrials(s))]:[])]});
 }
 const contact=[ev('DRESS_WET'),ev('START'),ev('DRESS_CONTACT'),{type:'DRESS_TICK',delta:5},ev('DRESS_CONTACT'),ev('START')];
 LAB.demos.definitions.push({id:'polish-dressing',title:'抛光轮：浸泡、四轮修整与惯性停转',topics:['wheelDressing','maintenance'],caseId:'first-night',deviceType:'PLB-2R',source:'5 秒接触与 1.5 秒惯性为教学时序；浸泡通过操作确认，无须实际等待十分钟。',setup:[],checkpoint:2,task:'核对浅蓝 WA4000 RH20、浸泡十分钟且至少 5 cm，启动供水后轻触并冲洗四至五轮，STOP 后等待完全停转。',observe:s=>'已冲洗 '+s.maintenance.dressing.washed+' 轮；惯性 '+(s.maintenance.dressing.coasting||0).toFixed(1)+' s。',steps:[
  step('空载开罩进入维护','夹具张开，不能装片。',s=>{const es=[];let v=s;while(v.screen!=='MENU'){es.push(ev('MENU'));v=E.dispatch(v,ev('MENU'));}while(v.menuCursor!=='DRESSING'){es.push(ev('CURSOR'));v=E.dispatch(v,ev('CURSOR'));}return [...es,ev('SELECT'),{type:'COVER',closed:false}];},s=>s.screen==='DRESSING','#maintenance-study'),
  step('核对浸泡和长度','浅蓝 WA4000 RH20；浸泡十分钟，短于 5 cm 更换。',[{type:'DRESS_SELECT',wheel:'POLISH',tool:'WA4000'},ev('DRESS_SOAK'),{type:'DRESS_LENGTH',value:10},ev('START')],s=>s.maintenance.dressing.running,'#handling-display'),
  ...Array.from({length:4},(_,i)=>step('第 '+(i+1)+' 轮轻触、撤棒与冲洗','湿棒端面轻触数秒，撤回后恢复供水；不能在供水冲洗时接触。',contact,s=>s.maintenance.dressing.washed===i+1,'#handling-display')),
  step('停止驱动并等待惯性结束','STOP 后不能立即碰轮或关罩；动画等待只是教学时间。',[ev('STOP'),{type:'DRESS_TICK',delta:1.5},ev('SELECT')],s=>s.screen==='MENU'&&s.maintenance.dressing.coasting===0,'#handling-display')],check:s=>[ok('完成四轮顺序',s.maintenance.dressing.log.at(-1)?.passes===4),ok('完全停转',!s.maintenance.dressing.running&&!s.maintenance.dressing.coasting)]});
})(typeof globalThis!=='undefined'?globalThis:this);
