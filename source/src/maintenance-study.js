/* @audit AUDIT:MODULE-MAINTENANCE-STUDY｜屏外操作说明、测量及修整工具；只经 session 发送事件。 */
(function(global){
  'use strict';const LAB=global.LAB=global.LAB||{},A=LAB.maintenance,V=LAB.maintenanceView;
  const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function create(root,send){
    root.innerHTML=`<summary>轴位、定位校正与砂轮修整 · MAINTENANCE</summary>
      <h3 id="maintenance-study-title">维护操作与复测</h3><p id="maintenance-instructions"></p>
      <p id="maintenance-current" class="micro"></p>
      <button type="button" class="secondary-button" data-action="maint-cancel">撤销本次轴位／定位修改</button>
      <section id="dressing-tools" hidden tabindex="-1" aria-label="砂轮修整准备与手动动作">
        <h4>修整准备与手动动作</h4><p class="micro">这里模拟手工选择工具、润湿和接触；设备旋转与供水使用原操作面板按键。<button type="button" class="text-button" data-action="dressing-panel-jump">返回屏幕与设备按键 ↑</button></p>
        <div class="comparison-selects"><label>砂轮<select id="dress-wheel"><option value="FINISH">精磨轮</option><option value="GLASS">玻璃粗磨轮</option><option value="SFB">安全倒角轮</option><option value="POLISH">抛光轮 · FE-100</option></select></label><label>实际使用的修整棒<select id="dress-tool"><option value="WA320K">白色 WA320K</option><option value="WA80K">橙色 WA80K</option><option value="WA4000">浅蓝色 WA4000 RH-20</option></select></label><button type="button" class="secondary-button" data-action="dress-select">确认砂轮与修整棒</button></div>
        <div class="comparison-selects"><button type="button" class="secondary-button" data-action="dress-wet">润湿修整棒</button><button type="button" class="secondary-button" data-action="dress-contact">端面接触砂轮</button></div>
        <div id="polish-dressing"><p>抛光轮：提前浸泡 10 分钟，轻触数秒，冲洗后重复 4～5 次；STOP 后等待停稳，不能再接触惯性转动的砂轮。动画停转时间 1.5 秒为教学近似。</p><button type="button" class="secondary-button" data-action="dress-soak">确认已浸泡 10 分钟（教学确认）</button><label>修整棒长度 / cm<input id="dress-length" type="number" min="0" max="30" step=".1" value="10"></label><button type="button" class="secondary-button" data-action="dress-length">记录工具长度</button></div><p id="dress-progress" class="micro" role="status"></p><p class="micro">使用面板上的 START、STOP、SFB 与 SELECT；RETOUCH 切换清洗喷嘴，与修整供水分开。先停止才能退出维护。开罩转动仅限修整模式，接触方法按轮型提示，接触计时为教学用 5 秒。</p>
      </section>
      <div id="maintenance-measuring"><label>测量项目<select id="maint-kind"><option value="AXIS">AXIS · 轴位 / °</option><option value="PD">PD · 单眼距 / mm</option>${LAB.secondaryCalibration.kinds.map(k=>`<option value="${k.id}">${k.label} · 偏差 / ${k.unit}</option>`).join('')}</select></label>
        <label>已完成试片<select id="maint-run"></select></label><p id="maint-hint" class="micro"></p>
        <label>实测值<input id="maint-value" type="number" min="0" max="180" step="0.01" inputmode="decimal"></label>
        <div class="comparison-selects"><button type="button" class="secondary-button" data-action="maint-read">读取虚拟测量</button><button type="button" class="secondary-button" data-action="maint-measure">记录实测值</button></div>
        <div id="maintenance-comparison"></div>
      </div>
      <details id="maintenance-demos"><summary>观看示范</summary><div class="comparison-selects"><button type="button" class="secondary-button" data-action="demo-start" data-demo-id="axis-adjustment">轴位校正示范</button><button type="button" class="secondary-button" data-action="demo-start" data-demo-id="pd-adjustment">PD 校正示范</button><button type="button" class="secondary-button" data-action="demo-start" data-demo-id="wheel-dressing">砂轮修整示范</button><button type="button" class="secondary-button" data-action="demo-start" data-demo-id="flat-tilt">平磨倾角小示范</button><button type="button" class="secondary-button" data-action="demo-start" data-demo-id="sfb-dressing">倒角轮修整示范</button></div></details>
      <details><summary>设置教学设备误差 · 与补偿独立</summary><p class="micro">正常为无偏差设备。试验前先取片、张开夹具并退出维护页。这里改变的是教学设备，不改变处方、输入或补偿；之后使用新毛坯。先排除装夹与输入错误，不用设备常数掩盖它们。</p><div class="comparison-selects"><label>误差项目<select id="maint-rig-field"><option value="axis">当前材料／边型轴偏差 ±5°</option><option value="pd">总 PD 偏差 ±3 mm</option><option value="tilt">实际平磨镜框倾角 0～30°</option><option value="grooveAxis">开槽轴差 ±5°</option><option value="sfbAxis">倒角轴差 ±5°</option>${LAB.secondaryCalibration.items.map(k=>`<option value="${k.id}">${k.label} 偏差 ±1 mm</option>`).join('')}</select></label><label>教学值<input id="maint-rig-value" type="number" value="1" step="0.05" min="-5" max="5"></label><button type="button" class="secondary-button" data-action="maint-setup">应用教学设备设置</button></div></details>
      <details id="service-panel"><summary>维护提醒与虚拟设备累计</summary><p id="service-status" role="status"></p><p>计数随练习保存，面板重启保留；新建练习是一台新的虚拟设备。同一工件修边不重复计片，追加工序分别计数是教学约定。</p><button type="button" class="secondary-button" data-action="tank-clean">已清理水箱／泵并更换滤网</button><button type="button" class="secondary-button" data-action="service-abort">超时后结束本次试片</button><details><summary>设置教学维护场景</summary><p>用于练习提醒触发，不增加总加工数；故障注入会在对应粗磨／精磨阶段模拟超时，触发进度为教学设定。</p><label>水箱周期计数<input id="service-tank" type="number" value="69" min="0" max="70" step="1"></label><label>砂轮周期计数<input id="service-wheel" type="number" value="1999" min="0" max="2000" step="1"></label><label>堵塞场景<select id="service-fault"><option value="">无故障</option><option value="FINISH">精磨轮超时</option><option value="GLASS">玻璃粗磨轮超时</option></select></label><button type="button" class="secondary-button" data-action="service-setup">应用教学维护场景</button></details></details>
      <p class="micro">${V.scope}</p><p class="micro">修整完成后仍须试加工检查尺寸与表面，不会自动清零校正常数，也不能证明真实砂轮已恢复。</p>`;
    const q=id=>root.querySelector('#'+id),button=a=>root.querySelector('[data-action="'+a+'"]');
    let state,context={},runKey='',lastScreen='',measureKey='',dressingKey='',serviceKey='';
    const set=(node,value)=>{if(node.textContent!==value)node.textContent=value;};
    function render(s,options={}){
      state=s;context=options;const m=s.maintenance,d=m.dressing,kind=V.titles[s.screen]?s.screen:s.screen==='MENU'&&V.titles[s.menuCursor]?s.menuCursor:null;
      const editing=A.screens.includes(s.screen)||s.screen==='SFB_SETTINGS',blocked=options.blocked||['running','stopped','awaiting'].includes(s.phase);
      if(editing&&lastScreen!==s.screen){root.open=true;if(s.screen==='AXIS_ADJUST'||s.screen==='PD_ADJUST')q('maint-kind').value=s.screen==='AXIS_ADJUST'?'AXIS':'PD';}
      lastScreen=s.screen;
      set(q('maintenance-study-title'),V.titles[kind]||'维护操作与复测');
      set(q('maintenance-instructions'),(kind==='DRESSING'?A.dressingInstructions(d.wheel):V.instructions[kind])||'先在 MENU 选择维护项目。轴位与定位校正先试加工、取片测量，再调整并用新试片复测；砂轮修整单独进行空载维护。');
      set(q('maintenance-current'),'当前组 '+A.bank(s.settings)+'：轴常数 '+m.axis[A.bank(s.settings)].toFixed(2)+'°；PD 常数 '+m.pd.toFixed(2)+' mm；平磨倾角 '+m.tilt.toFixed(1)+'°。');
      q('polish-dressing').hidden=!LAB.polishing.isPLB(s)||d.wheel!=='POLISH';
      for(const id of ['dress-wheel','dress-tool'])for(const option of q(id).options)if(['POLISH','WA4000'].includes(option.value))option.hidden=!LAB.polishing.isPLB(s);
      q('dressing-tools').hidden=s.screen!=='DRESSING';q('maintenance-measuring').hidden=s.screen==='DRESSING';
      if(dressingKey!==d.wheel+'|'+d.tool){dressingKey=d.wheel+'|'+d.tool;q('dress-wheel').value=d.wheel;q('dress-tool').value=d.tool;}
      for(const id of ['dress-wheel','dress-tool'])q(id).disabled=blocked||d.running||d.coasting>0;
      for(const a of ['dress-soak','dress-length'])button(a).disabled=blocked||d.running||d.coasting>0;
      button('dress-select').disabled=blocked||d.running||d.coasting>0;button('dress-wet').disabled=blocked||!d.running||!d.water;
      button('dress-contact').disabled=blocked||!d.running||!d.contact&&(d.water||!d.wet);
      set(button('dress-contact'),d.contact?'撤回修整棒':'端面接触砂轮');
      set(q('dress-progress'),(d.running?'转动':d.coasting>0?'惯性转动，禁止接触':'停止')+' · '+(d.water?'供水':'停水')+' · 清洗喷嘴'+(d.chamber?'启用':'关闭')+' · '+(d.contact?'接触 '+d.elapsed.toFixed(1)+' 秒':'未接触')+(d.wheel==='POLISH'?' · '+(d.soaked?'已确认浸泡':'未确认浸泡')+' · 长度 '+(d.length??10)+' cm':'')+' · 本次已冲洗 '+d.washed+' 轮 · 已记录 '+d.log.length+' 次流程');
      button('maint-cancel').disabled=blocked||!['AXIS_ADJUST','PD_ADJUST','SFB_SETTINGS'].includes(s.screen);
      set(button('maint-cancel'),s.screen==='SFB_SETTINGS'?'撤销本次沟槽／倒角补偿':'撤销本次轴位／定位修改');
      const reminderKey=s.service.reminders.join('|')+'|'+s.service.timeout;if(reminderKey!==serviceKey){serviceKey=reminderKey;if(s.service.reminders.length||s.service.timeout){root.open=true;q('service-panel').open=true;}}
      set(q('service-status'),'累计完成 '+s.service.counts.TOTAL+' 片 · 水箱周期 '+s.service.tank+' / 70 · 砂轮周期 '+s.service.wheel+' / 2000 · '+(s.service.reminders.join('；')||'无计数提醒')+(s.service.timeout?' · 已发生堵塞超时':''));
      button('service-setup').disabled=blocked||editing||s.mounted||LAB.engine.isChuckClosed(s);button('tank-clean').disabled=blocked||s.mounted||LAB.engine.isChuckClosed(s)||d.running||d.coasting>0;button('service-abort').disabled=!!options.blocked||!s.service.timeout;
      const key=s.caseId+'|'+s.runs.map(r=>r.runId+':'+r.workpieceId).join('|');
      if(key!==runKey){runKey=key;q('maint-run').innerHTML=s.runs.map(r=>'<option value="'+esc(r.runId)+'">'+esc(r.runId)+' · '+r.eye+' · '+esc(r.workpieceId)+'</option>').join('');q('maint-run').value=s.runs.at(-1)?.runId||'';q('maint-value').value='';}
      const selectedRun=s.runs.find(r=>r.runId===q('maint-run').value),t=A.trial(selectedRun,q('maint-kind').value);
      const reviewed=id=>s.practiceMode!=='independent'||(s.reviewedRunIds||[]).includes(id),hidden=!!options.answersHidden||!!selectedRun&&!reviewed(selectedRun.runId);
      const can=!!t&&!blocked&&!editing&&!s.mounted&&!LAB.engine.isChuckClosed(s)&&!hidden;
      for(const id of ['maint-kind','maint-run'])q(id).disabled=blocked;
      q('maint-value').disabled=!can;q('maint-value').min=['AXIS','PD'].includes(q('maint-kind').value)?'0':'-10';q('maint-value').max=q('maint-kind').value==='AXIS'?'180':q('maint-kind').value==='PD'?'100':'10';
      button('maint-read').disabled=!can;button('maint-measure').disabled=!can;
      set(q('maint-hint'),t&&!hidden?'试片 '+t.runId+' / '+t.eye+' / '+t.bank+'；目标 '+t.target.toFixed(2)+(['AXIS','GROOVE','SFB'].includes(t.kind)?'°':t.kind==='PD'?' mm（单眼）':' mm（相对设定的偏差）')+'。取片记录后，再校正复测。':'先完成适用试片并取出；普通轴位需非零柱镜；槽／倒角读数需完成对应工序和匹配前后缘。缺料或未提交独立练习时不提供虚拟读数。');
      if(hidden)q('maint-value').value='';
      else if(LAB.secondaryCalibration.trialProblem(selectedRun,q('maint-kind').value))set(q('maint-hint'),LAB.secondaryCalibration.trialProblem(selectedRun,q('maint-kind').value));
      const measurements=m.measurements.filter(t=>reviewed(t.runId)),mk=JSON.stringify([measurements,!!options.answersHidden]);
      if(mk!==measureKey){measureKey=mk;q('maintenance-comparison').innerHTML=options.answersHidden?'<p>提交当前加工记录后查看测量对照。</p>':measurements.slice(-12).map(t=>'<article class="source-note"><b>'+esc(t.runId+' / '+t.eye+' / '+t.kind+' / '+t.bank)+'</b><p>目标 '+t.target.toFixed(2)+' · 实测 '+t.measured.toFixed(2)+' · 偏差 '+t.error.toFixed(2)+(['AXIS','GROOVE','SFB'].includes(t.kind)?'°':t.kind==='PD'?' mm（单眼）':' mm（相对设定的偏差）')+'</p><p>当次补偿 '+t.correction.toFixed(2)+' · 平磨倾角 '+t.tilt.toFixed(1)+'°；'+(t.kind==='AXIS'?'按 180° 周期比较。':t.kind==='PD'?'左右眼分别记录；不可将单眼偏差直接当总 PD 常数。':'零为目标偏差；检查整圈，轴差拟合遇切口裁切时不替代实际测量。')+'</p></article>').join('')||'<p class="micro">尚无记录。调整后请用另一块新毛坯试加工，再比较两次测量。</p>';}
      button('maint-setup').disabled=blocked||editing||s.mounted||LAB.engine.isChuckClosed(s);
    }
    function action(name){
      const events={'maint-cancel':{type:state.screen==='SFB_SETTINGS'?'SECONDARY_CANCEL':'MAINT_CANCEL'},'tank-clean':{type:'TANK_CLEAN'},'service-abort':{type:'SERVICE_ABORT'},'service-setup':{type:'SERVICE_SETUP',tank:Number(q('service-tank').value),wheel:Number(q('service-wheel').value),fault:q('service-fault').value||null},'dress-select':{type:'DRESS_SELECT',wheel:q('dress-wheel').value,tool:q('dress-tool').value},'dress-soak':{type:'DRESS_SOAK'},'dress-length':{type:'DRESS_LENGTH',value:q('dress-length').value.trim()===''?NaN:Number(q('dress-length').value)},'dress-wet':{type:'DRESS_WET'},'dress-contact':{type:'DRESS_CONTACT'}};
      if(!['maint-read','maint-measure','maint-setup',...Object.keys(events)].includes(name))return false;
      if(context.blocked||button(name)?.disabled)return true;
      if(name==='service-setup'&&['service-tank','service-wheel'].some(id=>q(id).value.trim()===''||!q(id).checkValidity()))return true;
      if(events[name])send(events[name]);
      else if(name==='maint-setup'){const input=q('maint-rig-value');if(input.value.trim()!==''&&input.checkValidity())send({type:'MAINT_SETUP',field:q('maint-rig-field').value,value:Number(input.value)});}
      else {const run=state.runs.find(r=>r.runId===q('maint-run').value),kind=q('maint-kind').value,t=A.trial(run,kind);if(!t||context.answersHidden||state.practiceMode==='independent'&&!(state.reviewedRunIds||[]).includes(run.runId))return true;
        if(name==='maint-read')q('maint-value').value=t.actual.toFixed(2);else send({type:'MAINT_MEASURE',kind,runId:run.runId,value:q('maint-value').value});}
      return true;
    }
    for(const id of ['maint-kind','maint-run'])q(id).addEventListener('change',()=>{q('maint-value').value='';render(state,context);});
    q('maint-rig-field').addEventListener('change',()=>{const k=q('maint-rig-field').value,n=q('maint-rig-value');const secondary=LAB.secondaryCalibration.items.some(i=>i.id===k);n.min=k==='tilt'?'0':secondary?'-1':k==='pd'?'-3':'-5';n.max=k==='tilt'?'30':secondary?'1':k==='pd'?'3':'5';n.step=k==='tilt'?'.5':'.05';});
    return {render,action};
  }
  LAB.maintenanceStudy={create};
})(typeof globalThis!=='undefined'?globalThis:this);
