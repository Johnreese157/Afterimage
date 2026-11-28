/* Screen-external PLB study. Controls dispatch validated session events only. */
(function(global){
  'use strict';const LAB=global.LAB,P=LAB.polishing;
  const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function create(root,send){
    root.innerHTML=`<summary>抛光操作、校准与复测 · FE-100</summary>
      <p>POL 用于镜片边缘的尖边／平边抛光，不改变处方。先选非玻璃材料，在加工前按 POL；精磨后进入抛光，开槽与倒角按工序继续。Type PC 与 GLS 均不支持抛光。</p>
      <p id="pol-state" role="status"></p>
      <div class="comparison-selects"><button type="button" class="secondary-button" data-action="pol-demo">播放抛光校准示范</button><button type="button" class="secondary-button" data-action="pol-practice">接手抛光校准练习</button></div>
      <label>抛光校准项目<select id="pol-item">${P.items.map(x=>`<option value="${x.id}">${x.label}${x.readonly?' · 待核只读':''}</option>`).join('')}</select></label>
      <p id="pol-purpose"></p><p id="pol-value" class="micro"></p>
      <div class="comparison-selects"><button type="button" class="secondary-button" data-action="pol-open">进入对应 LCD 校准项目</button><button type="button" class="secondary-button" data-action="pol-minus">− 校准值</button><button type="button" class="secondary-button" data-action="pol-plus">＋ 校准值</button><button type="button" class="secondary-button" data-action="pol-save">保留并返回 MENU</button><button type="button" class="secondary-button" data-action="pol-cancel">撤销本次修改</button></div>
      <p>先加工 → 取片测量 → 判断偏差来源 → 修改相应常数 → 换新毛坯复测。尺寸使用 φ45 内部数据、轴位使用 □45 数据；POL 状态需在新试片加工前选择。不要通过改处方或制块位置掩盖设备偏差。</p>
      <div class="comparison-selects"><button type="button" class="secondary-button" data-action="pol-circle">新建 φ45 标准试片练习</button><button type="button" class="secondary-button" data-action="pol-square">新建 □45 标准试片练习</button></div><p class="micro">这些按钮新建独立教学工单，请先保存原练习。φ45 使用 180 点近似圆，示例直径目标为 45.00～45.10 mm。</p><div class="section-screen" id="pol-contact"></div>
      <p id="pol-model" class="micro"></p>
      <label>已完成抛光试片<select id="pol-run"></select></label>
      <label>测量项目<select id="pol-kind"><option value="size">尺寸偏差 / mm</option><option value="bevel">尖边位置偏差 / mm</option><option value="axis">轴位偏差 / °</option><option value="coverage">模型接触覆盖 / %</option></select></label>
      <label>实测值<input id="pol-measured" type="number" min="-100" max="100" step=".01"></label>
      <div class="comparison-selects"><button type="button" class="secondary-button" data-action="pol-read">读取虚拟测量</button><button type="button" class="secondary-button" data-action="pol-measure">记录测量</button></div>
      <div id="pol-history"></div>
      <details><summary>独立教学误差与模型边界</summary><p>以下仅建立可重复的教学设备偏差。正常零点无偏差；不会修改处方、已有校正常数或旧试片。压入量覆盖模型用于解释未接触区域，不预测光泽、温度、粗糙度或真实材料去除。</p>
      <label>误差<select id="pol-rig"><option value="size">尺寸偏差 ±2 mm</option><option value="bevel">尖边位置偏差 ±2 mm</option><option value="axis">抛光轴位偏差 ±5°</option><option value="level">所需接触量 0～0.45 mm</option></select></label><input id="pol-rig-value" type="number" value=".2" min="-5" max="5" step=".05"><button type="button" class="secondary-button" data-action="pol-rig">应用教学设备偏差</button></details>
      <p class="micro">依据：4-56、8-20～8-25。HPL 项目名与尺寸例子有原文冲突；正补偿增大目标为明示教学约定。POL Differential (PC) 尚未确认算法，保留只读，不参与计算。校准范围／初值均非工厂认证值。</p>`;
    const q=id=>root.querySelector('#'+id),button=a=>root.querySelector('[data-action="'+a+'"]');
    let state,context={},runKey='',lastKey='',drawKey='';
    const selected=()=>P.items.find(x=>x.id===q('pol-item').value);
    function render(s,c={}){
      state=s;context=c;root.hidden=!P.isPLB(s);if(root.hidden)return;
      const item=selected(),locked=c.blocked||['running','stopped','awaiting'].includes(s.phase),editing=['SIZE_ADJUST','BEVEL_ADJUST','AXIS_ADJUST'].includes(s.screen);
      const cursor=s.screen==='SIZE_ADJUST'?s.sizeAdjustment.cursor:s.screen==='AXIS_ADJUST'?s.maintenance.cursor:s.polishing.cursor;
      const spec=P.items.find(x=>x.id===cursor&&x.screen===s.screen);
      if(spec&&lastKey!==s.screen+'|'+cursor){lastKey=s.screen+'|'+cursor;q('pol-item').value=spec.id;root.open=true;}
      const current=selected();
      q('pol-state').textContent='当前型号 FE-100 · POL '+(P.enabled(s)?'开启':'关闭')+' · '+(LAB.lcd.stageName(LAB.engine.processingStage(s))||'等待操作');
      q('pol-purpose').textContent=current.help+(editing?' 先保留或撤销当前校准，再切换项目。':'');
      q('pol-value').textContent=current.readonly?'待核实，不应用数值':current.label+' = '+P.value(s,current.id).toFixed(2)+' '+current.unit+'；所属 '+current.screen.replace('_ADJUST',' adjustment');
      button('pol-open').disabled=locked||editing||['PD_ADJUST','SFB_SETTINGS','DRESSING'].includes(s.screen);
      for(const a of ['pol-minus','pol-plus'])button(a).disabled=locked||current.readonly||s.screen!==current.screen||cursor!==current.id;
      for(const a of ['pol-save','pol-cancel'])button(a).disabled=locked||!editing;
      button('pol-rig').disabled=locked||editing||s.mounted||LAB.engine.isChuckClosed(s);
      const runs=s.runs.filter(x=>x.result.polishing),key=runs.map(x=>x.runId).join('|');
      if(key!==runKey){runKey=key;q('pol-run').innerHTML=runs.map(r=>`<option value="${esc(r.runId)}">${esc(r.runId)} · ${r.eye} · ${esc(r.workpieceId)}</option>`).join('');q('pol-run').value=runs.at(-1)?.runId||'';}
      const run=runs.find(x=>x.runId===q('pol-run').value),hidden=c.answersHidden||run&&s.practiceMode==='independent'&&!s.reviewedRunIds.includes(run.runId);
      const can=P.measurable(run)&&!hidden&&!locked&&!editing&&!s.mounted&&!LAB.engine.isChuckClosed(s);
      button('pol-read').disabled=!can;button('pol-measure').disabled=!can;q('pol-measured').disabled=!can;
      const r=hidden||!P.measurable(run)?null:run?.result.polishing;
      const drawingKey=(run?.workpieceId||'none')+'|'+(run?.runId||'none')+'|'+!!hidden+'|'+JSON.stringify(r);if(drawingKey!==drawKey){drawKey=drawingKey;
      const circle=(angle,radius)=>{const a=angle*Math.PI/180;return [150+radius*Math.cos(a),100-radius*Math.sin(a)];};
      const segments=r?r.samples.map(x=>{const a=circle(x.angle,67),b=circle(x.angle+4,67);return `<path d="M${a}L${b}" stroke="${x.covered?'var(--screen-ink)':'var(--polish-uncovered,#bc8072)'}" stroke-width="3"/>`;}).join(''):'';
      q('pol-contact').innerHTML=`<svg viewBox="0 0 480 200" role="img" aria-label="冻结试片的整圈抛光接触教学图"><path d="M40 100H260M150 20V180" stroke="currentColor" opacity=".15"/><circle cx="150" cy="100" r="67" stroke="currentColor" fill="none" opacity=".25"/>${segments}<g fill="currentColor" font-size="15"><text x="250" y="60">镜片正面 · 整圈接触示意</text><text x="250" y="90">${r?'接触覆盖 '+(r.coverage*100).toFixed(1)+'%':'完成并提交抛光试片后显示'}</text><text x="250" y="118">琥珀：接触　珊瑚：未接触</text><text x="250" y="146">教学模型，不认证真实光泽</text></g></svg>`;}
      q('pol-model').textContent=r?`冻结试片 ${run.runId}：尺寸偏差 ${r.sizeError.toFixed(2)} mm；尖边位置 ${r.bevelError.toFixed(2)} mm；抛光轴差 ${r.axisError.toFixed(2)}°。当前参数变化不改写此图，请加工另一新毛坯。`:'尚无可显示的已完成抛光试片；当前设定不能冒充测量结果。';
      q('pol-history').innerHTML=c.answersHidden?'':s.polishing.measurements.filter(x=>s.practiceMode!=='independent'||s.reviewedRunIds.includes(x.runId)).map(x=>`<p class="source-note">${esc(x.runId)} / ${esc(x.kind)}：记录 ${x.measured.toFixed(2)}；冻结模型 ${x.model.toFixed(2)}</p>`).join('');
    }
    function action(a){
      if(!['pol-open','pol-minus','pol-plus','pol-save','pol-cancel','pol-rig','pol-read','pol-measure'].includes(a))return false;
      if(context.blocked||button(a)?.disabled)return true;
      const item=selected();
      if(a==='pol-open'){
        if(['SIZE_ADJUST','BEVEL_ADJUST','AXIS_ADJUST'].includes(state.screen))return true;
        for(let i=0;state.screen!=='MENU'&&i<3;i++)send({type:'MENU'});
        for(let i=0;state.menuCursor!==item.screen&&i<10;i++)send({type:'CURSOR',direction:1});
        send({type:'SELECT'});send({type:'POL_SELECT',id:item.id});
      }else if(a==='pol-minus'||a==='pol-plus')send({type:'ADJUST',direction:a==='pol-minus'?-1:1});
      else if(a==='pol-save')send({type:'SELECT'});
      else if(a==='pol-cancel')send({type:state.screen==='SIZE_ADJUST'?'SIZE_CANCEL':state.screen==='BEVEL_ADJUST'?'BEVEL_CANCEL':'MAINT_CANCEL'});
      else if(a==='pol-rig'){if(q('pol-rig-value').value.trim()!==''&&q('pol-rig-value').checkValidity())send({type:'POL_RIG',field:q('pol-rig').value,value:Number(q('pol-rig-value').value)});}
      else{
        const run=state.runs.find(x=>x.runId===q('pol-run').value),r=run?.result.polishing,kind=q('pol-kind').value;if(!r)return true;
        if(a==='pol-read')q('pol-measured').value=(kind==='coverage'?r.coverage*100:r[kind+'Error']).toFixed(2);
        else if(q('pol-measured').value.trim()!==''&&q('pol-measured').checkValidity())send({type:'POL_MEASURE',runId:run.runId,kind,value:Number(q('pol-measured').value)});
      }return true;
    }
    for(const id of ['pol-item','pol-run','pol-kind'])q(id).addEventListener('change',()=>{q('pol-measured').value='';render(state,context);});
    return {render,action};
  }
  LAB.polishingStudy={create};
})(typeof globalThis!=='undefined'?globalThis:this);
