/* @audit FE-100: manual 3-4, 4-23/24/56, 5-7/9, 8-3/20..25, 9-2.
 * The legacy PC profile and fingerprints stay unchanged. Calibration is an
 * explicit teaching model, never a prediction of surface quality or firmware.
 * POL Differential (PC) has insufficient evidence and remains read-only.
 */
(function(global){
  'use strict';
  const LAB=global.LAB=global.LAB||{},clone=x=>JSON.parse(JSON.stringify(x));
  const pc=LAB.data.profile;
  const profiles={
    PC:pc,
    'PLB-2R':{...pc,id:'le9000sx-plb2r-ce1-2006',type:'PLB-2R',title:'IRIS PRECISION · V · FE-100',polishing:true}
  };
  const isPLB=s=>s?.deviceType==='PLB-2R';
  const enabled=s=>isPLB(s)&&s.settings.polish===true&&s.settings.material!=='GLS';
  const shape=s=>['MTL','CEL'].includes(s.settings.frame)?'bevel':'flat';
  const material=s=>s.settings.material==='TRX'?'PC':s.settings.material==='ACR'?'PLA':s.settings.material;
  const items=[];
  for(const m of ['PLA','PC','HPL'])for(const k of ['bevel','flat'])items.push({id:'POL_SIZE_'+m+'_'+k,label:`Polish size (${m}, ${k})`,screen:'SIZE_ADJUST',kind:'size',min:-2,max:2,step:.05,unit:'mm',help:'尺寸补偿：正值增大、负值减小成品目标直径。HPL 尖边以原页屏幕项目为依据；8-22 正文存在项目名和例子符号冲突。±2 mm / 0.05 mm 为教学域。'});
  items.push({id:'POL_DIFFERENTIAL_PC',label:'POL Differential (PC)',screen:'SIZE_ADJUST',readonly:true,unit:'mm',help:'原页有此项目，但完整作用、范围与算法未确认；只读待核，不假装参与计算。'});
  for(const m of ['PLA','PC'])for(const k of ['bevel','flat'])items.push({id:'POL_LEVEL_'+m+'_'+k,label:`Polish level (${m}, ${k})`,screen:'SIZE_ADJUST',kind:'level',min:0,max:.45,step:.05,unit:'mm',help:'压入量解释未抛到的区域，不等于尺寸补偿。普通塑料组含高折射率与丙烯酸树脂，聚碳酸酯组含 Trivex。每增加 0.1 mm 后检查，不得达到 0.5 mm；按键步长为 0.05 mm，初值为教学零点。'});
  items.push({id:'POL_BEVEL',label:'Polish bevel const.',screen:'BEVEL_ADJUST',kind:'bevel',min:-2,max:2,step:.05,unit:'mm',help:'抛光尖边位置：前侧未抛到加值，后侧未抛到减值。独立于 Bevel constant / PNT；恒定轴向偏移和 ±2 mm 输入域为教学模型。'});
  for(const k of ['bevel','flat'])items.push({id:'POL_AXIS_'+k,label:`POL AXS const. (${k})`,screen:'AXIS_ADJUST',kind:'axis',min:-5,max:5,step:.05,unit:'°',help:'独立抛光轴位常数；使用 □45 试片观察。正面左上未抛到加值，右上未抛到减值。±5° / 0.05° 与周期覆盖模型为教学近似。'});
  const defaults=()=>({values:Object.fromEntries(items.map(x=>[x.id,0])),rig:{size:0,bevel:0,axis:0,level:0},entry:null,cursor:'BEVEL_CONSTANT',measurements:[]});
  const value=(s,id)=>s.polishing?.values[id]||0;
  const key=(s,kind)=>kind==='bevel'?'POL_BEVEL':kind==='axis'?'POL_AXIS_'+shape(s):'POL_'+kind.toUpperCase()+'_'+(kind==='level'&&material(s)==='HPL'?'PLA':material(s))+'_'+shape(s);
  const effect=(s,kind)=>enabled(s)?value(s,key(s,kind)):0;
  const net=(s,kind)=>enabled(s)?effect(s,kind)-(s.polishing?.rig[kind]||0):0;
  const measurable=run=>!!(run?.snapshot?.complete&&run.result?.polishing&&run.result.geometry?.valid&&run.result.geometry?.coverage?.covered);
  const same=(a,b)=>JSON.stringify([a.settings.polish,a.polishing?.values,a.polishing?.rig])===JSON.stringify([b.settings.polish,b.polishing?.values,b.polishing?.rig]);
  function standard(kind){
    const spec=LAB.workorders.defaults(),ps=kind==='square'?[{x:-22.5,y:-22.5},{x:22.5,y:-22.5},{x:22.5,y:22.5},{x:-22.5,y:22.5}]:Array.from({length:180},(_,i)=>({x:22.5*Math.cos(i*Math.PI/90),y:22.5*Math.sin(i*Math.PI/90)}));
    spec.title=(kind==='square'?'□45':'φ45')+' 抛光校准教学试片';spec.frame={type:'MTL',dbl:20,contours:{R:ps,L:ps}};
    spec.placement={monoPD:{R:32.5,L:32.5},height:{R:0,L:0},heightReference:'center'};
    return spec;
  }
  function rows(s,screen,base){return isPLB(s)?base.concat(items.filter(x=>x.screen===screen)):base;}
  function report(s){
    if(!enabled(s)||s.complete&&s.executedStages&&!s.executedStages.includes('POLISH'))return null;
    const p=s.polishing||defaults(),sz=effect(s,'size')-p.rig.size,bv=shape(s)==='bevel'?effect(s,'bevel')-p.rig.bevel:0,ax=effect(s,'axis')-p.rig.axis,level=effect(s,'level');
    // Separate sampled contact explanation; it never changes material truth,
    // labels a part physically polished, or certifies gloss/roughness.
    const samples=Array.from({length:72},(_,i)=>{
      const angle=i*5,need=Math.max(0,p.rig.level+Math.abs(bv)+Math.sin(angle*Math.PI/90)*ax*.05);
      return {angle,need,covered:level+1e-8>=need};
    });
    return {model:'teaching-contact-only',physicalQualityPredicted:false,sizeError:sz,bevelError:bv,axisError:ax,level,samples,
      coverage:samples.filter(x=>x.covered).length/samples.length,unresolved:['POL Differential (PC)']};
  }
  function handle(s,e,type,note){
    const own=type.startsWith('POL_'),locked=['running','stopped','awaiting'].includes(s.phase);
    if(!isPLB(s)){if(own){note('此操作只适用于 FE-100；Type PC 保持原行为。');return true;}return false;}
    const p=s.polishing,editing=['SIZE_ADJUST','BEVEL_ADJUST','AXIS_ADJUST'].includes(s.screen);
    if(type==='POL'){
      if(locked||s.screen!=='LAYOUT'||s.phase==='complete'){note('请在新工件加工前的布局页设置 POL；本次加工快照不变。');return true;}
      if(s.settings.material==='GLS'){note('GLS 玻璃不可抛光（4-56）；POL 保持关闭。');return true;}
      s.settings.polish=!s.settings.polish;note('POL '+(s.settings.polish?'开启：精磨后执行'+(shape(s)==='bevel'?'尖边':'平边')+'抛光。':'关闭。'));return true;
    }
    if(locked){if(own){note('加工快照锁定，抛光校准不可修改。');return true;}return false;}
    if(type==='POL_RIG'){
      if(editing||s.screen==='DRESSING'||s.mounted||LAB.stateAccess.isChuckClosed(s)||!['size','bevel','axis','level'].includes(e.field)||!Number.isFinite(e.value)||Math.abs(e.value)>(e.field==='axis'?5:e.field==='level'?.45:2)||e.field==='level'&&e.value<0){note('先退出维护并取片、张开夹具；教学误差须在标注范围内。');return true;}
      p.rig[e.field]=e.value;note('已设置独立抛光教学误差；补偿与旧试片不变，请加工新片复测。');return true;
    }
    if(type==='POL_MEASURE'){
      const run=s.runs.find(r=>r.runId===e.runId),r=run?.result?.polishing;
      if(editing||s.mounted||LAB.stateAccess.isChuckClosed(s)||!measurable(run)||!r||!['size','bevel','axis','coverage'].includes(e.kind)||!Number.isFinite(e.value)||Math.abs(e.value)>100||e.kind==='coverage'&&e.value<0||s.practiceMode==='independent'&&!s.reviewedRunIds.includes(e.runId)){note('请完成抛光试片，取出并提交后记录有限测量值。');return true;}
      const actual=e.kind==='coverage'?r.coverage*100:r[e.kind+'Error'];
      p.measurements=p.measurements.filter(x=>x.runId!==e.runId||x.kind!==e.kind).concat([{runId:e.runId,kind:e.kind,bank:key(run.snapshot,e.kind==='coverage'?'level':e.kind),measured:e.value,model:actual}]).slice(-64);
      note('已记录冻结试片读数；接触覆盖为教学量，不是实机抛光质量证明。');return true;
    }
    if(type==='FORM'&&s.screen==='MENU'&&['SIZE_ADJUST','BEVEL_ADJUST','AXIS_ADJUST'].includes(s.menuCursor)){p.entry=clone(p.values);p.cursor='BEVEL_CONSTANT';return false;}
    if(['SIZE_CANCEL','BEVEL_CANCEL','MAINT_CANCEL'].includes(type)&&editing){if(p.entry)p.values=clone(p.entry);p.entry=null;return false;}
    if(type==='POWER_CYCLE'){p.entry=null;return false;}
    if((type==='FORM'||type==='SCREEN')&&editing){p.entry=null;return false;}
    if(type==='POL_SELECT'){
      const item=items.find(x=>x.id===e.id);
      if(!editing||!item||item.screen!==s.screen){note('请进入该参数所属的校准菜单。');return true;}
      if(s.screen==='SIZE_ADJUST')s.sizeAdjustment.cursor=e.id;else if(s.screen==='AXIS_ADJUST')s.maintenance.cursor=e.id;else p.cursor=e.id;
      note(item.help);return true;
    }
    if(s.screen==='BEVEL_ADJUST'&&type==='CURSOR'){p.cursor=p.cursor==='POL_BEVEL'?'BEVEL_CONSTANT':'POL_BEVEL';note(p.cursor==='POL_BEVEL'?items.find(x=>x.id===p.cursor).help:'普通精磨尖边常数。');return true;}
    const cursor=s.screen==='SIZE_ADJUST'?s.sizeAdjustment.cursor:s.screen==='AXIS_ADJUST'?s.maintenance.cursor:p.cursor,item=items.find(x=>x.id===cursor&&x.screen===s.screen);
    if(type==='ADJUST'&&editing&&item){
      if(item.readonly){note(item.help);return true;}
      p.values[item.id]=Math.round(Math.max(item.min,Math.min(item.max,value(s,item.id)+item.step*(e.direction<0?-1:1)))*100)/100;
      note(item.label+' = '+p.values[item.id].toFixed(2)+' '+item.unit+'。'+item.help);return true;
    }
    if(own){note('当前页面不接受此抛光操作。');return true;}return false;
  }
  LAB.polishing={profiles,isPLB,enabled,shape,material,items,defaults,value,key,effect,net,same,standard,measurable,rows,report,handle};
})(typeof globalThis!=='undefined'?globalThis:this);
