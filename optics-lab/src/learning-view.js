/* A presentation adapter: all optical edits go through ui.js's accepted commands. */
(() => {
 'use strict';const O=globalThis.OpticsLab,L=O.learning,D=O.domain,T=O.locale.t;
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const title=id=>T((['near','response','pupil'].includes(id)||id.startsWith('structure-'))?'learn-title-'+id:'llExercise-'+id);
 function create(a){
  let task=null,serial=0,busy=false,open=false,invitation=false,storageError=false;
  let record={schema:1,notes:'',completed:[]},layout='split',side='A',zoom=false,point=[.5,.5],home=null,observer=null;
  const pref='afterimage.optics.guidance.v1';
  try{invitation=!JSON.parse(localStorage.getItem(pref)||'null')?.answered;}catch{invitation=true;}
  open=invitation;
  const $=id=>document.getElementById(id);
  const button=(action,key,disabled=false)=>`<button data-learning="${action}" ${disabled?'disabled':''}>${esc(T(key))}</button>`;
  const setHTML=(el,html)=>{if(el&&el.innerHTML!==html)el.innerHTML=html;};
  function acknowledge(){invitation=false;try{localStorage.setItem(pref,JSON.stringify({answered:true}));}catch{storageError=true;}}
  function snapshot(){return D.clone(record);}
  function setRecord(value){record=O.files.validateLearning(value||{schema:1,notes:'',completed:[]});if($('learning-notes'))$('learning-notes').value=record.notes;}
  function mount(){
   $('learning-dock')?.remove();
   document.querySelector('.entrybar').insertAdjacentHTML('afterend',`<aside id="learning-dock" class="learning-dock" aria-label="${esc(T('learnOpen'))}"><details id="learning-body" ${open?'open':''}><summary>${esc(T('learnOpen'))}</summary><div id="learning-copy"></div></details><div id="learning-task" class="learning-task"></div><div id="learning-recovery" role="status"></div></aside>`);
   home=document.createComment('learning-home');$('learning-dock').after(home);
   observer?.disconnect();observer=new ResizeObserver(measure);observer.observe($('learning-dock'));
   const undo=document.querySelector('[data-action="undo"]');undo.title=T('learnHistory');
   if(!document.querySelector('[data-learning="redo"]'))undo.insertAdjacentHTML('afterend',button('redo','learnRedo'));
   document.querySelector('.scene-panel').insertAdjacentHTML('beforeend',`<details class="learning-record"><summary>${esc(T('learnRecord'))}</summary><div id="learning-summary"></div><label for="learning-notes">${esc(T('learnNotes'))}</label><textarea id="learning-notes" maxlength="4000" rows="3" placeholder="${esc(T('learnNotesHint'))}"></textarea><div class="tools">${button('export','learnSaveRecord')}</div><p class="hint">${esc(T('learnRecordBoundary'))}</p><div id="learning-completed"></div></details>`);
   $('learning-notes').value=record.notes;
   document.querySelector('.scene-tools').insertAdjacentHTML('beforeend',button('record','learnRecord'));
   $('scene-stage').insertAdjacentHTML('afterend',`<div id="learning-ab" class="learning-ab" hidden><div class="tools"><label>${esc(T('learnCompareView'))} <select id="learning-layout"><option value="split">${esc(T('learnSideBySide'))}</option><option value="toggle">${esc(T('learnSamePosition'))}</option></select></label><button data-learning="sideA">A</button><button data-learning="sideB">B</button><label><input id="learning-zoom" type="checkbox"> ${esc(T('learnZoom'))}</label></div><p id="learning-zoom-hint" class="hint"></p><div id="learning-zoom-pair" hidden><figure><figcaption>A</figcaption><canvas id="learning-zoom-a" width="360" height="220"></canvas></figure><figure><figcaption>B</figcaption><canvas id="learning-zoom-b" width="360" height="220"></canvas></figure></div></div>`);
   relocate();notify();
  }
  function measure(){const dock=$('learning-dock');if(!dock)return;document.documentElement.style.setProperty('--learning-space',(dock.parentElement===home?.parentElement?dock.getBoundingClientRect().height+parseFloat(getComputedStyle(dock).marginBottom):0)+'px');requestAnimationFrame(a.redraw);}
  function relocate(){const dock=$('learning-dock'),editor=$('eye-editor');if(!dock||!editor||!home?.isConnected)return;const target=!editor.hidden&&editor.dataset.layout==='compact'?editor.querySelector('.editor-head'):home.parentElement;if(dock.parentElement!==target){if(target===home.parentElement)home.before(dock);else target.append(dock);}dock.inert=false;measure();}
  function status(){
   const c=a.context();if(!task)return {c,ready:false};const s=L.step(task.id,task.index);
   return {c,s,ready:c.valid&&!c.original&&!c.comparison&&L.matches(c.state,s.target)&&c.scene.id===s.sceneId&&(s.sceneId!=='astigmatism'||Math.abs(c.scene.observation.distanceM-s.target.distanceM)<1e-8)&&(!task.id.startsWith('structure-')||O.structuralExperiments.validateResult(task.id,task.index,c.result))};
  }
  function notify(){
   if(!$('learning-dock'))return;
   const {c,s,ready}=status();
   document.querySelector('[data-learning="redo"]').disabled=!a.history.future.length;
   document.querySelectorAll('[data-action="undo"]').forEach(b=>{b.disabled=!a.history.past.length;b.title=T('learnHistory');});
   let html=task&&!invitation&&!c.error&&c.valid&&!c.original&&!c.comparison?'':`<p>${esc(T(invitation?'learnWelcome':L.context(c)))}</p>`;
   if(invitation)html+=`<div class="tools">${button('accept','learnAccept')}${button('decline','learnDecline')}</div>`;
   else if(task)html+=`<p>${esc(T(s.copy))}</p><p class="hint">${esc(T(task.id.startsWith('structure-')?'structuralTaskBoundary':'modelLessonBoundary'))}</p>${s.keys.includes('distanceM')?`<p>${esc(T('learnTwoDistances'))} <b>${s.target.distanceM} m</b></p>`:''}`;
   else html+=`${c.change&&c.valid&&!c.comparison&&!c.original?`<p class="hint">${esc(c.change)}</p><div class="tools">${button('details','learnDetails')}</div>`:''}<p class="hint">${esc(T('learnOptional'))}</p><div class="learning-choices">${L.ids.map(id=>`<button data-learning="task" data-task="${id}" ${busy?'disabled':''}>${esc(title(id))}</button>`).join('')}</div><details><summary>${esc(T('metadata'))}</summary><p class="hint">${esc(T(O.displayContext.modelKeys(c.state)[0]))}</p><p class="hint">${esc(T(O.eyeModel.active(c.state)?'structuralTaskBoundary':'learnTaskBoundary'))}</p></details>`;
   if(task?.id.startsWith('structure-')){
    const structural=O.structuralExperiments,changes=s.keys.map(k=>`${T(k)}: ${typeof s.target[k]==='number'?+(s.target[k]*(k.endsWith('M')?1000:k.endsWith('Rad')?180/Math.PI:1)).toFixed(4):T(String(s.target[k]))}${k.endsWith('M')?' mm':k.endsWith('D')?' D':k.endsWith('Rad')?'°':''}`);
    if(ready){task.evidence[task.index]={state:D.clone(c.state),sceneId:c.scene.id,summary:L.summary(c)};html+=`<p class="hint">${esc(T('structuralAccepted'))}</p>${c.change?`<p>${esc(c.change)}</p>`:''}`;}
    else html+=`<div class="tools">${button('apply','structuralApply',busy)}</div>`;
    html+=`<details><summary>${esc(T('structuralChanges'))}</summary><p>${changes.map(esc).join(' · ')||esc(T('structural-v2'))}</p><p>${esc(T('structuralRestore'))}</p></details>`;
   }
   if(storageError)html+=`<p class="hint">${esc(T('learnStorage'))}</p>`;
   setHTML($('learning-copy'),html);
   setHTML($('learning-task'),task?`<strong>${esc(title(task.id))} · ${task.index+1} / ${s.count}</strong><span role="status">${esc(T(ready?'learnReady':!c.valid?'learnPending':'learnWaiting'))}</span><div class="tools">${button('locate','learnLocate')}${button('next',task.index===s.count-1?'learnFinish':'learnNext',!ready||busy)}${button('restart','learnRestart',busy)}${button('leave','learnLeave',busy)}</div>${!ready&&c.valid&&!L.matches(c.state,s.before)?`<p class="hint">${esc(T('learnDeviation'))}</p>`:''}`:'');
   setHTML($('learning-recovery'),c.error?`<span>${esc(c.error)}</span> ${button('recover','learnRecovery')}<small>${esc(T('learnRecoveryNote'))}</small>`:'');
   const r=L.summary(c);
   setHTML($('learning-summary'),r?`<dl class="learning-values"><dt>${esc(T('rms'))}</dt><dd>${(r.rmsM*1e6).toFixed(2)} μm</dd><dt>${esc(T('retinalError'))}</dt><dd>${(r.retinalErrorM*1000).toFixed(3)} mm</dd><dt>${esc(T('response'))}</dt><dd>${r.responseD.toFixed(2)} D</dd><dt>${esc(T('distanceM'))}</dt><dd>${r.distanceM===null?esc(T('infinity')):+r.distanceM.toFixed(3)+' m'}</dd></dl>`:`<p>${esc(T('learnRecordInvalid'))}</p>`);
   document.querySelector('[data-learning="export"]').disabled=!r;
   setHTML($('learning-completed'),record.completed.length?`<p>${esc(T('learnCompleted'))}: ${record.completed.map(title).map(esc).join(' · ')}</p>`:'');
   renderComparison();
  }
  async function start(id){
   if(busy||!L.ids.includes(id))return;
   if(a.hasLesson()){a.notice('learnTaskConflict');return;}
   const token=++serial,base=task?.base||a.checkpoint();busy=true;
   try{const initial=L.step(id,0);const ok=await a.prepareTask(initial.target,initial.target.distanceM,initial.sceneId);if(token!==serial||!ok)return;
    task={id,index:0,base,distance:initial.target.distanceM,evidence:[]};open=true;acknowledge();$('learning-body').open=true;
   }finally{busy=false;notify();}
  }
  function leave(completed=false){
   ++serial;if(!task)return;const previous=task;
   const completedIds=[...new Set([...record.completed,...(completed?[previous.id]:[])])];
   const experiments=record.experiments||[];
   if(completed&&previous.id.startsWith('structure-')&&previous.evidence.length===L.states(previous.id).length&&previous.evidence.every(Boolean)){
    const item={id:previous.id,baseline:D.clone(L.states(previous.id)[0]),steps:D.clone(previous.evidence)};const index=experiments.findIndex(v=>v.id===item.id);if(index<0)experiments.push(item);else experiments[index]=item;
   }
   task=null;a.restore(previous.base);if(experiments.length)record.experiments=D.clone(experiments);record.completed=[...new Set([...record.completed,...completedIds])];notify();
  }
  async function restart(){if(!task||busy)return;const old=task,token=++serial;busy=true;
   try{const ok=await a.prepareTask(L.step(old.id,old.index).before,old.id.startsWith('structure-')?L.step(old.id,old.index).before.distanceM:old.distance,L.step(old.id,Math.max(0,old.index-1)).sceneId);if(ok&&serial===token){task=old;open=true;$('learning-body').open=true;}}finally{busy=false;notify();}}
  async function apply(){if(!task||busy||!task.id.startsWith('structure-'))return;const old=task,token=++serial,s=L.step(task.id,task.index);busy=true;try{const ok=await a.prepareTask(s.target,s.target.distanceM,s.sceneId);if(ok&&serial===token){task=old;open=true;$('learning-body').open=true;}}finally{busy=false;notify();}}
  function locate(){if(!task)return;const s=L.step(task.id,task.index),c=a.context(),key=s.keys.find(k=>c.state[k]!==s.target[k])||(c.scene.observation?.distanceM!==s.target.distanceM?'observation-distance':s.keys[0])||'distanceM';a.locate(key);}
  function next(){const x=status();if(!task||!x.ready||busy)return;if(task.index===x.s.count-1){leave(true);return;}task.index++;open=true;$('learning-body').open=true;notify();locate();}
  function renderComparison(){
   const c=a.context(),pair=c.comparison,el=$('learning-ab'),stage=$('scene-stage');if(!el)return;if(pair)side=c.comparisonSide;
   el.hidden=!pair;stage.dataset.compareLayout=pair?layout:'split';stage.dataset.compareSide=side;
   $('learning-layout').value=layout;
   const allowed=L.canMagnify(pair);$('learning-zoom').disabled=!allowed;$('learning-zoom').checked=zoom&&allowed;
   $('learning-zoom-hint').textContent=T(allowed?'learnZoomHint':'learnZoomMismatch');
   $('learning-zoom-pair').hidden=!pair||!zoom||!allowed;
   for(const value of ['A','B']){const b=document.querySelector(`[data-learning="side${value}"]`);b.hidden=layout!=='toggle';b.setAttribute('aria-pressed',String(side===value));}
   if(pair&&zoom&&allowed)drawZoom();
  }
  function drawZoom(){
   for(const [src,dst] of [['scene-canvas','learning-zoom-a'],['compare-canvas','learning-zoom-b']]){
    const source=$(src),canvas=$(dst);if(!source?.width||!canvas)return;
    const w=source.width/3,h=w*canvas.height/canvas.width,x=Math.max(0,Math.min(source.width-w,point[0]*source.width-w/2)),y=Math.max(0,Math.min(source.height-h,point[1]*source.height-h/2));
    const g=canvas.getContext('2d');g.clearRect(0,0,canvas.width,canvas.height);g.drawImage(source,x,y,w,h,0,0,canvas.width,canvas.height);
   }
  }
  document.addEventListener('click',async e=>{
   const b=e.target.closest('[data-learning]');if(b&&!b.disabled){
    switch(b.dataset.learning){
     case'accept':acknowledge();open=true;notify();break;
     case'decline':acknowledge();open=false;$('learning-body').open=false;notify();break;
     case'apply':await apply();break;case'task':await start(b.dataset.task);break;case'next':next();break;case'leave':leave();break;case'restart':await restart();break;case'locate':locate();break;
     case'recover':a.recover();break;case'redo':a.redo();break;
     case'sideA':case'sideB':side=b.dataset.learning.slice(-1);a.selectSide(side);renderComparison();break;
     case'details':a.details();break;
     case'record':a.closeEditor();a.revealScene();document.querySelector('.learning-record').open=true;document.querySelector('.learning-record').scrollIntoView({block:'nearest'});$('learning-notes').focus({preventScroll:true});break;
     case'export':if(L.summary(a.context()))a.export();break;
    }
   }
   if(zoom&&a.context().comparison&&L.canMagnify(a.context().comparison)&&e.target.matches('#scene-canvas,#compare-canvas')){const source=e.target,r=source.getBoundingClientRect(),scale=Math.min(r.width/source.width,r.height/source.height),w=source.width*scale,h=source.height*scale,u=(e.clientX-r.left-(r.width-w)/2)/w,v=(e.clientY-r.top-(r.height-h)/2)/h;if(u>=0&&u<=1&&v>=0&&v<=1){point=[u,v];drawZoom();}}
  });
  document.addEventListener('input',e=>{if(e.target.id==='learning-notes'){record.notes=e.target.value;return;}if(task&&(e.target.dataset.range||e.target.dataset.field||['distance','distance-ruler'].includes(e.target.id))){open=false;if($('learning-body'))$('learning-body').open=false;}});
  document.addEventListener('change',e=>{if(e.target.id==='learning-layout'){layout=e.target.value;renderComparison();a.redraw();}if(e.target.id==='learning-zoom'){zoom=e.target.checked;renderComparison();}});
  document.addEventListener('toggle',e=>{if(e.target.id==='learning-body')open=e.target.open;},true);
  document.addEventListener('keydown',e=>{if(!(e.ctrlKey||e.metaKey)||e.altKey||e.target.closest('input,textarea,select,[contenteditable="true"]')||$('dialog')?.open)return;if(e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?a.redo():a.undo();}else if(e.key.toLowerCase()==='y'){e.preventDefault();a.redo();}});
  return {mount,notify,relocate,snapshot,setRecord,start,leave,abandon:()=>{++serial;task=null;},drawZoom,get task(){return task?{id:task.id,index:task.index}:null;}};
 }
 O.learningView={create};
})();
