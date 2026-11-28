/* Local learning UI. Callbacks are checked by the shell; no controller lives here. */
(() => {
  'use strict';
  const L=LAB.learning,t=L.text,esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const button=(action,label,value='')=>'<button type="button" data-learn-action="'+action+'" data-learn-value="'+esc(value)+'">'+esc(label)+'</button>';
  const skillButton=id=>'<button type="button" data-player-action="revision" data-skill="'+esc(id)+'">'+esc(t(L.skill(id)?.demo?'try':'lesson'))+'</button>';
  const experimentLinks=topic=>L.experimentFor(topic).map(e=>'<button type="button" data-experiment="'+e.id+'" data-locale-ignore>'+esc(L.tr(e.label))+'</button>').join('');
  function reviewHTML(progress){
    const rows=L.review(progress);
    const groups=[...new Set(rows.map(r=>r.mode+'|'+r.version))];
    return '<section class="learning-review" data-locale-ignore><h3>'+esc(t('review'))+'</h3><p class="player-caption">'+esc(t('reviewNote'))+'</p>'+(groups.length?groups.map(key=>{
      const [mode,version]=key.split('|');
      const group=rows.filter(r=>r.mode===mode&&r.version===version).sort((a,b)=>b.failed-a.failed),first=group.find(r=>r.failed);
      return '<details><summary>'+esc(t(mode))+' · '+esc(t('version'))+' '+esc(version.replace(/^modeled-checks-v/,''))+'</summary>'+(mode==='explore'?'<p>'+esc(t('exploreNote'))+'</p>':'')+(first?'<p>'+esc(t('recommended'))+': '+esc(L.tr(L.skill(first.skill).label))+'</p>':'')+'<div class="learning-skill-grid">'+group.map(r=>'<article><h4>'+esc(L.tr(L.skill(r.skill).label))+'</h4><p>'+esc(t('samples'))+': '+r.samples.length+'</p><dl class="learning-counts"><div><dt>'+esc(t('passed'))+'</dt><dd>'+r.passed+'</dd></div><div><dt>'+esc(t('failed'))+'</dt><dd>'+r.failed+'</dd></div><div><dt>'+esc(t('unknown'))+'</dt><dd>'+r.unknown+'</dd></div></dl>'+skillButton(r.skill)+'</article>').join('')+'</div></details>';
    }).join(''):'<p>'+esc(t('noHistory'))+'</p>')+'</section>';
  }
  function needsHTML(record){
    const skills=L.needs(record);
    return '<section class="learning-revision" data-locale-ignore><h3>'+esc(t('revision'))+'</h3>'+(skills.length?'<div class="learning-skill-grid">'+skills.map(s=>'<article><h4>'+esc(L.tr(s.label))+'</h4><div class="learning-actions">'+skillButton(s.id)+experimentLinks(s.topic)+'</div></article>').join('')+'</div>'+(skills.some(s=>L.experimentFor(s.topic).length)?'<p class="player-caption">'+esc(t('experimentReview'))+'</p>':''):'<p>'+esc(t('noFailures'))+'</p>')+'</section>';
  }
  const metrics={inputX:['输入参考点 x','Input reference x','入力基準点 x'],inputY:['输入参考点 y','Input reference y','入力基準点 y'],actualX:['实际参考点 x','Actual reference x','実際の基準点 x'],actualY:['实际参考点 y','Actual reference y','実際の基準点 y'],requiredDiameter:['所需直径下界','Required diameter lower bound','必要径の下限'],margin:['覆盖余量','Coverage margin','生地径の余裕'],frontWall:["前侧剩余槽壁厚度","Remaining front wall thickness","前面側の残りの壁厚"],rearWall:["后侧剩余槽壁厚度","Remaining rear wall thickness","後面側の残りの壁厚"]};
  const parameters={fpd:['FPD 镜框中心距','FPD — frame centre distance','FPD フレーム中心間距離'],pd:['PD 双眼瞳距','PD — binocular pupillary distance','PD 両眼瞳孔間距離'],monoPD:["单眼 PD","Monocular PD","単眼PD"],eyePoint:['眼点鼻侧水平距离','Nasal distance to the eye point','アイポイントの鼻側距離'],height:['定位高度','Positioning height','位置合わせの高さ'],layout:['定位方式','Layout reference','レイアウト基準'],bfChuckSide:['BF 水平偏移','BF horizontal offset','BF 水平方向の偏心量'],bfChuckHeight:['BF 垂直偏移','BF vertical offset','BF 垂直方向の偏心量'],depth:['DEP 沟槽深度','DEP — groove depth','DEP 溝の深さ'],width:['WID 沟槽宽度','WID — groove width','WID 溝の幅'],pnt:['PNT 尖边／沟槽位置','PNT — bevel/groove position','PNT ヤゲン・溝の位置']};
  const changeText=c=>(parameters[c.field]?L.tr(parameters[c.field]):c.field)+' = '+c.value;
  function create({context,onAction}){
    const dialog=document.createElement('dialog');dialog.id='learning-dialog';dialog.className='learning-dialog';dialog.dataset.localeIgnore='';dialog.setAttribute('aria-labelledby','learning-title');document.body.append(dialog);
    let page='search',query='',selectedSkill='position',scenario='inspection',choice=null,deleteId=null,origin=null,entries=[];
    const tabs=['search','route','inspection','notebook'];
    const current=()=>context();
    function entryResults(){
      const result=L.search(query,entries);
      return (result.total>40?'<p>'+esc(t('more'))+'</p>':'')+(result.items.map(e=>'<article><span class="player-caption">'+esc(t(e.kind))+'</span><h3>'+esc(e.title)+'</h3><p>'+esc(e.description)+'</p>'+button('entry',t('open'),e.id)+'</article>').join('')||'<p>'+esc(t('empty'))+'</p>');
    }
    function revisionHTML(){
      const s=L.skill(selectedSkill);if(!s)return '';
      const demos=[s.demo,s.extra].filter(Boolean).map(id=>LAB.demos.definitions.find(d=>d.id===id)).filter(Boolean);
      return '<h3>'+esc(L.tr(s.label))+'</h3><p>'+esc(t('returnNote'))+'</p><div class="learning-actions">'+button('topic',t('lesson'),s.topic)+(current().hidden?'':experimentLinks(s.topic))+'</div>'+demos.map(d=>'<article><h4>'+esc(LAB.locale.displayText(d.title))+'</h4><p>'+esc(LAB.locale.displayText(d.source))+'</p><div class="learning-actions">'+button('watch',t('watch'),d.id)+button('practice',t('try'),d.id)+'</div></article>').join('');
    }
    function routeHTML(c){
      if(c.hidden)return '<p>'+esc(t('hidden'))+'</p>';
      if(!c.route)return '<p>'+esc(t('noSave'))+'</p>';
      return '<p>'+esc(t('routeNote'))+'</p><h3 data-user-content>'+esc(c.route.title)+'</h3><ol class="learning-route">'+L.route(c.route).map(r=>'<li><p>'+esc(t(r.text))+'</p>'+button('topic',t('lesson'),r.topic)+'</li>').join('')+'</ol>';
    }
    function inspectionHTML(){
      const s=L.scenarios.find(s=>s.id===scenario),feedback=L.judge(s.id,choice);
      return '<p>'+esc(t('synthetic'))+'</p><label>'+esc(t('choose'))+'<select id="learning-scenario">'+L.scenarios.map(x=>'<option value="'+x.id+'"'+(x.id===s.id?' selected':'')+'>'+esc(t(x.title))+'</option>').join('')+'</select></label><article><h3>'+esc(t(s.title))+'</h3><p>'+esc(t(s.situation))+'</p><h4>'+esc(t('decision'))+'</h4><div class="learning-decisions">'+s.choices.map(c=>'<button type="button" data-learn-action="decide" data-learn-value="'+c+'" aria-pressed="'+(choice===c)+'">'+esc(t(c))+'</button>').join('')+'</div><div role="status" class="learning-feedback">'+(feedback?'<strong>'+esc(t(feedback.correct?'correct':'reconsider'))+'</strong><p>'+esc(t(feedback.explanation))+'</p>'+button('topic',t('lesson'),feedback.topic)+button('again',t('again')):'')+'</div></article>';
    }
    function notebookHTML(c){
      if(!c.progress)return '<p>'+esc(t('noSave'))+'</p>';
      const rows=c.progress.notebook?.records||[];
      return '<p>'+esc(t('notebookNote'))+'</p><p role="status">'+esc(t(c.dirty?'unsaved':'saved'))+' · '+rows.length+' / 20</p><div class="learning-actions">'+button('save',t('save'))+button('export',t('export'))+'</div>'+(rows.length?rows.map(r=>'<article><h3>'+esc(r.id+' · '+(LAB.data.cases.find(c=>c.id===r.snapshot.caseId)?LAB.locale.workorderTitle(LAB.data.cases.find(c=>c.id===r.snapshot.caseId).title,r.snapshot.caseId):(r.snapshot.caseData?.title||r.snapshot.caseId)))+' · '+esc(r.snapshot.eye)+'</h3><p>'+esc(new Date(r.createdAt).toLocaleString(LAB.locale.get()==='en'?'en-GB':LAB.locale.get()))+'</p><p>'+esc(t('changes'))+': '+esc(r.changes.map(changeText).join(', ')||'—')+'</p><div class="learning-table"><table><thead><tr><th></th><th>'+esc(t('before'))+'</th><th>'+esc(t('after'))+'</th></tr></thead><tbody>'+Object.keys(metrics).filter(k=>Number.isFinite(r.before[k])||Number.isFinite(r.after[k])).map(k=>'<tr><th>'+esc(L.tr(metrics[k]))+' (mm)</th><td>'+(Number.isFinite(r.before[k])?r.before[k].toFixed(3):'—')+'</td><td>'+(Number.isFinite(r.after[k])?r.after[k].toFixed(3):'—')+'</td></tr>').join('')+'</tbody></table></div>'+(deleteId===r.id?'<p>'+esc(t('confirmDelete'))+'</p>'+button('delete-confirm',t('delete'),r.id)+button('delete-cancel',t('cancel')):button('delete',t('delete'),r.id))+'</article>').join(''):'<p>'+esc(t('notebookEmpty'))+'</p>');
    }
    function render(){
      if(!dialog.open)return;
      const c=current(),focus=document.activeElement,focusId=dialog.contains(focus)?focus.id:null,start=focus?.selectionStart,scroll=dialog.querySelector('.learning-body')?.scrollTop||0;
      const body=page==='search'?'<label class="learning-search-label" for="learning-query">'+esc(t('query'))+'</label><input id="learning-query" type="search" maxlength="120" value="'+esc(query)+'"><div id="learning-results" class="learning-results">'+entryResults()+'</div>':page==='revision'?revisionHTML():page==='route'?routeHTML(c):page==='inspection'?inspectionHTML():notebookHTML(c);
      dialog.innerHTML='<header><h2 id="learning-title">'+esc(t(page==='revision'?'revision':'title'))+'</h2>'+'<button type="button" class="dialog-close afterimage-close" data-learn-action="close" title="'+esc(t('close'))+'">'+esc(t('close'))+'</button></header><nav aria-label="'+esc(t('title'))+'">'+tabs.map(tab=>'<button type="button" data-learn-action="tab" data-learn-value="'+tab+'" aria-pressed="'+(page===tab)+'">'+esc(t(tab))+'</button>').join('')+'</nav><div class="learning-body">'+body+'</div><p id="learning-message" role="status"></p>';
      dialog.querySelector('.learning-body').scrollTop=scroll;
      const next=focusId&&dialog.querySelector('#'+focusId);if(next){next.focus({preventScroll:true});if(next.type==='search'&&typeof start==='number')next.setSelectionRange(start,start);}
    }
    function close(){if(dialog.open)dialog.close();}
    function open(tab='search',skill){page=tabs.includes(tab)||tab==='revision'?tab:'search';if(L.skill(skill))selectedSkill=skill;deleteId=null;entries=L.catalog(current().faults||[]);origin=document.activeElement;if(!dialog.open)dialog.showModal();render();(dialog.querySelector('#learning-query')||dialog.querySelector('button')).focus({preventScroll:true});}
    function message(key){const node=dialog.querySelector('#learning-message');if(node)node.textContent=t(key);}
    dialog.addEventListener('close',()=>{if(origin?.isConnected&&origin.getClientRects().length&&!origin.closest('[hidden]')&&(!origin.closest('dialog')||origin.closest('dialog').open))origin.focus({preventScroll:true});});
    dialog.addEventListener('input',e=>{if(e.target.id==='learning-query'){query=e.target.value;dialog.querySelector('#learning-results').innerHTML=entryResults();}});
    dialog.addEventListener('change',e=>{if(e.target.id==='learning-scenario'){scenario=e.target.value;choice=null;render();dialog.querySelector('#learning-scenario').focus();}});
    dialog.addEventListener('click',async e=>{
      const b=e.target.closest('[data-learn-action]');if(!b||b.disabled)return;const action=b.dataset.learnAction,value=b.dataset.learnValue;
      if(action==='close'){close();return;}
      if(action==='tab'){page=value;deleteId=null;render();dialog.querySelector('[data-learn-value="'+page+'"]').focus();return;}
      if(action==='decide'){choice=value;render();dialog.querySelector('[data-learn-value="'+choice+'"]').focus();return;}
      if(action==='again'){choice=null;render();dialog.querySelector('[data-learn-action="decide"]').focus();return;}
      if(action==='delete'){deleteId=Number(value);render();dialog.querySelector('[data-learn-action="delete-confirm"]').focus();return;}
      if(action==='delete-cancel'){deleteId=null;render();return;}
      let request={action,value};if(action==='entry'){const item=entries.find(x=>x.id===value);if(!item)return;request={action:item.kind==='demo'?'watch':item.kind==='topic'?'topic':'tool',value:item.target};}
      b.disabled=true;
      try{const result=await onAction(request);if(result===true){if(['topic','watch','practice','tool'].includes(request.action))close();else{deleteId=null;render();}}else message(result||'unavailable');}catch(_){message('unavailable');}finally{if(b.isConnected)b.disabled=false;}
    });
    LAB.locale.subscribe(()=>{entries=L.catalog(current().faults||[]);render();});
    return Object.freeze({open,close,render,message,status:()=>({open:dialog.open,page})});
  }
  LAB.learningView=Object.freeze({create,reviewHTML,needsHTML});
})();
