(() => {
 'use strict';const O=globalThis.OpticsLab,D=O.domain,P=O.optics,L=O.lens,S=O.scene,T=O.locale.t,H=O.lensLearning;
 // Host navigation is optional. A standalone HTML must not depend on AFTERIMAGE.
 // Accept only a filename in the host directory, never a URL or relative path.
 const hostName=new URL(location.href).searchParams.get('home');
 const home=hostName&&hostName.length<=200&&/\.html?$/i.test(hostName)&&!/[\\/:%?#\u0000-\u001f]/.test(hostName)?new URL('../../'+encodeURIComponent(hostName)+'#menu-page',location.href).href:null;
 if(home&&performance.getEntriesByType('navigation')[0]?.type==='reload'){location.replace(home);return;}
 const store=new D.Store();
 const history=new O.learning.History();let learningUI=null,lastAccepted=null;let experiment=1,scene=S.builtin(),resource=null,renderer=null,comparisonRenderer=null,sceneTicket=0,computeTicket=0,timer=null,lastResult=null,lastTable=null,comparison=false;
 let previewEye=null,sceneDeferred=false;let eye3d=null,eyeCompare=null,lensLesson=null,lastSceneResult=null,eyeReceipt=null,pairReceipt=null,renderError=null;
 const view={eyeMode:'2d',eye3d:{cut:true,cutAngle:0,camera:null,side:'A'},theme:'black',locale:'zh',zoom:1,slice:0,rays:true,surfaces:true,labels:true,allRays:false,surfaceLabels:false,opticalMarkers:false,locks:true,lockResponse:true,preset:'emmetropia',pairMode:'fixed',original:false,layer:'allLayers',editorOpen:false,editorMode:'eye',editorGroup:'eye',editorPreview:'eye',reference:'model',wideEye:false,largeScene:false};
 let responseAdjustment=null;let nearResource=null,nearKey=null,epoch=0,previousExperiment=null,comparisonData=null;const captureTickets={A:0,B:0},cache=new Map(),solveCache=new Map(),lensCache=new Map();const timing=[];let changedKeys=[];
 const $=id=>document.getElementById(id),esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const options=(values,selected)=>values.map(v=>`<option value="${esc(v)}" ${v===selected?'selected':''}>${esc(T(v==='astigmatism'?'astigScene':v==='age'?'ageMode':v==='scene'?'sceneTarget':v==='retina'?'retinaStructure':v))}</option>`).join('');
  let focusHomes=[],focusScroll=null,focusPaint=0,editorReturn=null,editorScroll=null,eyeHome=null,sceneHome=null,editGesture=null,lastChange=null,resultReference=null;const demandCache=new Map();const spotScale={extent:.00025,target:.00025,from:.00025,start:0,frame:0};
 const controlDetails=()=>[...document.querySelectorAll('[data-control-group]')];
 const controlOpen=()=>Object.fromEntries(controlDetails().map(e=>[e.dataset.controlGroup,e.open]));
  function mountEyeControls(){
    const host=$('eye-editor-controls');if(!host)return;const lens=view.editorMode==='correction';
    // Each field has one permanent owner; opening a group only changes visibility.
    for(const name of ['eye','response','eyeAdvanced','correction','frame','design']){
      const box=document.querySelector(`[data-control-group="${name}"]`),eye=['eye','response','eyeAdvanced'].includes(name);
      box.hidden=eye===lens;host.append(box);
    }
    const correction=document.querySelector('[data-control-group="correction"]');
    if(!correction.querySelector('.lens-effective-details')){const detail=document.createElement('details');detail.className='lens-effective-details';detail.innerHTML=`<summary>${T('lensEffectDetails')}</summary>`;detail.append($('lens-effective'),correction.querySelector('.lens-guide-link'));correction.querySelector('.near-add').before(detail);}
    $('eye-editor-title').textContent=T(lens?'editCorrection':'customEye');
    $('eye-editor').querySelector('.editor-model-notes').hidden=lens;
    document.querySelector('.control-panel').hidden=true;
    syncResetContext();
    syncCorrectionStatus();
  }
  function syncCorrectionStatus(){
    const lens=view.editorMode==='correction';
    if($('restore-eye-preset'))$('restore-eye-preset').hidden=lens;
    if($('lens-observation-status')){$('lens-observation-status').hidden=!lens;$('lens-observation-status').textContent=T(store.state.corrected?'lensActiveShort':'lensInactiveShort');}
    if($('lens-input-status')){$('lens-input-status').hidden=!lens||store.state.lensAuthority!=='geometry';$('lens-input-status').textContent=T('correctionGeometryHint');}
    if($('add-status'))$('add-status').hidden=lens&&!store.state.corrected;syncSurfaceControls();
    renderLensLearning();
  }
  function renderLensLearning(){
    const root=$('lens-learning');if(root)root.hidden=view.editorMode!=='correction';
    if(!$('lens-effective'))return;
    try{
      const raw=store.state,s={...effective({...raw,corrected:true}),corrected:raw.corrected};
      $('lens-effective').innerHTML=H.summary(raw,s);
      if(!root)return;
      const physical=s.traceModel==='surfaces';
      root.querySelector('h3').textContent=T(physical?'modelSurfaceDiagram':'llDiagram');
      $('lens-diagram').innerHTML=physical?`<p class="hint">${esc(T('modelSurfaceGaze'))}</p>`:H.diagram(s);
      root.querySelectorAll('[data-lens-gaze]').forEach(b=>{b.disabled=physical;b.closest('.tools').hidden=physical;});
      $('lens-map-note').hidden=physical;$('lens-material-model').textContent=T(O.displayContext.modelKeys(s)[1]);
      $('lens-meridians').textContent='AXIS '+(s.axisRad*180/Math.PI).toFixed(1)+'° · '+H.signed(H.inspect(s).first)+' / '+H.signed(H.inspect(s).second)+' D';
      $('lens-causes').innerHTML=H.causes(raw,s,lastChange);
    }catch{
      $('lens-effective').textContent=T('invalid');
      if(root){$('lens-diagram').replaceChildren();$('lens-meridians').textContent='';$('lens-causes').textContent=T('invalid');}
    }
    if(!root)return;
    $('lens-scheme-status').textContent=['A','B'].map(k=>k+' · '+T(store.snapshots[k]?'llSaved':'llEmpty')).join(' / ');
    root.querySelector('[data-action=lens-schemes]').disabled=!store.snapshots.A||!store.snapshots.B;
    renderLensLesson();
  }
  function revealLensLearning(){
    openEyeEditor('correction');$('lens-learning').open=true;
    $('lens-learning').scrollIntoView({block:'nearest'});
    $('lens-learning').querySelector('summary').focus({preventScroll:true});
  }
  function renderLensLesson(){
    const active=!!lensLesson;
    if($('lens-lesson-banner'))$('lens-lesson-banner').hidden=!active;
    if(!$('lens-lesson'))return;$('lens-lesson').hidden=!active;if(!active)return;
    const {id,step}=lensLesson;
    $('lens-lesson-title').textContent=T('llExercise-'+id)+' · '+(step+1)+' / '+H.steps[id];
    $('lens-lesson-copy').textContent=T('llStep-'+id+'-'+step)+' '+T('modelLessonBoundary');
    const context=displayContext(),r=context.result;
    $('lens-lesson-result').textContent=context.eyeReady&&!context.comparison?T('rms')+' '+(r.rmsM*1e6).toFixed(2)+' μm · '+T('response')+' '+r.responseD.toFixed(2)+' D':T('pendingResult');
    document.querySelector('[data-lesson-step="-1"]').disabled=step===0;
    document.querySelector('[data-lesson-step="1"]').disabled=step===H.steps[id]-1;
  }
  async function lessonStep(id,step){
    const state=H.exercise(id,step),base=lensLesson?.base||checkpoint(),req=request();
    // One explicit target plane: scene pixels and numerical fixation describe
    // the same distance, rather than comparing a 40 cm solve with a 30 cm prop.
    const candidate=S.builtin('astigmatism');candidate.observation.distanceM=state.distanceM;
    for(const target of candidate.targets)target.distanceM=state.distanceM;
    const prepared=await S.prepare(candidate);
    if(!await solveForAsync(effective(state),()=>current(req)))return false;
    commit({state,scene:prepared.scene,resource:prepared,snapshots:store.snapshots,preset:'',original:false});
    lensLesson={id,step,base};revealLensLearning();$('lens-exercises').open=true;renderLensLesson();
    $('lens-lesson').scrollIntoView({block:'nearest'});return true;
  }
  function finishLensLesson(){if(!lensLesson)return;const base=lensLesson.base;lensLesson=null;commit(base);}
  async function compareLensSchemes(){
    const {A,B}=store.snapshots;if(!A||!B){status('missingSnapshots',true);return;}
    const req=request(),s=store.state;if(!await responseReady(effective(s),()=>current(req)))return;const pair=H.schemePair(s,A.state,B.state,P.response(effective(s)).responseD),hash=await S.hashScene(scene);
    if(!current(req))return;
    const snap=state=>({state,scene:D.clone(scene),projection:D.clone(scene.projection),sceneHash:hash});
    await compare({a:snap(pair.a),b:snap(pair.b),kind:'lens',mode:'fixed'});
    if(comparisonData?.kind==='lens'&&view.editorOpen){view.editorPreview='scene';layoutEyeEditor();}
  }
  function resetContext(){
    const group=view.editorOpen?view.editorGroup:['','eye','response','correction','frame','design'][experiment];
    if(['correction','frame','design'].includes(group))return {label:'resetCorrection',keys:[...resets[3],...resets[4],...resets[5],'addD']};
    return group==='response'?{label:'resetResponse',keys:resets[2]}:{label:'resetEye',keys:O.eyeModel.active(store.state)?[...D.structuralKeys,'pupilM','age','capacityMode','capacityD']:eyeIdentityKeys};
  }
  function syncResetContext(){document.querySelectorAll('[data-action="reset"]').forEach(b=>{b.textContent=T(resetContext().label);b.title=T(resetContext().label+'Hint');});document.querySelectorAll('[data-action="undo"]').forEach(b=>b.title=T('undoHint'));}
 function setupEyeEditor(){
   const eye=document.querySelector('.eye-panel');eye.querySelector('.comparison-context')?.remove();eyeHome=document.createComment('eye-home');eye.before(eyeHome);
    const scenePanel=$('scene-stage').closest('.panel');scenePanel.classList.add('scene-panel');sceneHome=document.createComment('scene-home');scenePanel.before(sceneHome);
   eye.querySelector('.eye-stage').insertAdjacentHTML('afterend',`<svg id="axial-ruler" class="axial-ruler" viewBox="0 0 440 62" role="img" aria-label="${T('axialRuler')}"></svg><div class="reference-tools"><label>${T('referenceChoice')} <select id="eye-reference">${options(['modelReference','snapshotReference'],view.reference==='A'?'snapshotReference':'modelReference')}</select></label><span id="reference-values"></span></div><p class="result-state" id="reading-status" role="status" hidden></p>`);
   const feedback=document.createElement('div');feedback.className='eye-feedback';
   const spot=document.createElement('section');spot.className='spot-detail';spot.innerHTML=`<h3>${T('spot')}</h3><p id="spot-summary"></p><p id="spot-scale"></p><button data-action="fit-spot">${T('fitSpot')}</button><details class="spot-boundary"><summary>${T('geometricSpot')}</summary><small>${T('geometricSpotNote')}</small></details>`;spot.insertBefore($('spot'),spot.querySelector('#spot-scale'));
   feedback.append(eye.querySelector('.focus-detail'),spot);$('axial-ruler').after(feedback);
   $('app').insertAdjacentHTML('beforeend',`<aside id="eye-editor" class="eye-editor" role="region" aria-labelledby="eye-editor-title" hidden><div class="editor-head"><h2 id="eye-editor-title">${T('customEye')}</h2><button type="button" class="dialog-close afterimage-close" data-action="close-eye" title="${T('close')}">${T('close')}</button></div><div id="eye-editor-preview"></div><div id="editor-readout" class="editor-readout"></div><div class="editor-body"><p class="hint">${T('eyeDefinitionNote')}</p><div id="eye-derived" class="eye-derived"></div><div id="eye-editor-controls" class="controls"></div><div class="editor-actions"><button data-action="undo">${T('undo')}</button><button data-action="reset-preset">${T('resetPreset')}</button><button data-action="captureA">${T('captureA')}</button><button data-action="captureB">${T('captureB')}</button></div></div></aside>`);
   $('presets').insertAdjacentHTML('afterend','<span id="preset-state" class="preset-state"></span>');
   eye.querySelector('.eye-values').insertAdjacentHTML('afterend','<div id="response-facts" class="response-facts"></div><details class="change-details" id="change-details" hidden><summary>'+T('changedConditions')+'</summary><div id="change-values"></div></details>');
   const body=$('eye-editor').querySelector('.editor-body'),notes=document.createElement('details');notes.className='editor-model-notes';notes.innerHTML=`<summary>${T('eyeModelBoundary')}</summary>`;notes.append(body.querySelector('.hint'),$('eye-derived'));body.append(notes);
    const editor=$('eye-editor');
    editor.querySelector('.editor-head').after(Object.assign(document.createElement('div'),{className:'editor-preview-tabs',innerHTML:`<button data-editor-preview="eye">${T('eye')}</button><button data-editor-preview="scene">${T('scene')}</button>`}));
    editor.querySelector('.editor-actions [data-action="reset-preset"]').dataset.action='reset';
    for(const action of ['captureA','captureB'])editor.querySelector(`[data-action="${action}"]`).remove();
    editor.append(editor.querySelector('.editor-actions'));
    const detail=document.createElement('details');detail.className='observation-details';detail.innerHTML=`<summary>${T('observationDetails')}</summary>`;
    for(const el of [feedback,eye.querySelector('.view-tools'),eye.querySelector('.reference-tools'),eye.querySelector('.response-facts'),eye.querySelector('.change-details'),eye.querySelector('.eye-model-note')])detail.append(el);
    eye.append(detail);
    $('scene-stage').insertAdjacentHTML('beforebegin','<p id="observation-state" class="observation-state"></p>');
    $('scene-stage').after($('metrics'));
    $('metrics').insertAdjacentHTML('afterend','<p id="result-change" class="result-change" hidden></p>');
    const compare=document.querySelector('.comparison-bar');$('scene-stage').before(compare);
    body.append(Object.assign(document.createElement('div'),{innerHTML:H.markup()}).firstElementChild);$('metrics').insertAdjacentHTML('afterend',`<details class="surface-feedback"><summary>${T('surfaceCause')}</summary><div id="surface-feedback"></div></details>`);
    document.querySelector('.entrybar').insertAdjacentHTML('beforeend',`<span id="lens-lesson-banner" hidden>${T('llLessonActive')} <button data-action="lens-lesson-end">${T('llRestore')}</button></span>`);
    setupObservationWorkbench();setupEyeFocus();mountEyeControls();if(view.editorOpen)document.querySelector(`[data-control-group="${view.editorGroup}"]`).open=true;layoutEyeEditor();
 }

 // Move existing controls; there is still one owner and one event path per input.
 function setupObservationWorkbench(){
   const panel=document.querySelector('.scene-panel'),stage=$('scene-stage'),entry=document.querySelector('.entrybar');
   entry.insertBefore(entry.querySelector('[data-action="edit-eye"]'),entry.querySelector('.naked-entry'));
   const primaryCompare=document.querySelector('[data-action="compare-correction"]');entry.append(primaryCompare);
   entry.querySelector('#current-fixation').classList.add('sr-only');
   const restore=document.querySelector('.naked-entry [data-action="reset-preset"]');restore.id='restore-eye-preset';restore.textContent=T('restorePresetEye');$('eye-editor').querySelector('.editor-actions').prepend(restore);
   const advanced=document.createElement('details');advanced.id='observation-options';advanced.className='observation-options';advanced.innerHTML=`<summary>${T('observationOptions')}</summary>`;
   panel.append(advanced);
   const ruler=panel.querySelector('.ruler');stage.after(ruler);
   ruler.querySelector('.fixation-row').append($('scene-response').closest('label'));
   ruler.querySelector('.fixation-row').insertAdjacentHTML('beforeend',`<button id="response-settings" data-action="edit-response" hidden></button>`);
   const toolbar=document.createElement('div');toolbar.className='scene-tools';toolbar.append($('original').closest('label'));
   toolbar.insertAdjacentHTML('beforeend',`<button data-action="advanced-observation" aria-controls="observation-options">${T('observationOptions')}</button>`);stage.before(toolbar);
   advanced.append($('target-mode').closest('label'),panel.querySelector('.scene-method'),$('scene-method-note'),$('environment-controls'),$('near-note'),panel.querySelector('.surface-feedback'));
   const sceneLimit=panel.querySelector('.status + .hint');if(sceneLimit)advanced.append(sceneLimit);
   $('metrics').before($('result-change'));$('metrics').insertAdjacentHTML('beforebegin','<p id="reading-context" class="reading-context"></p>');
   const compare=document.querySelector('.comparison-bar');compare.id='correction-conditions';compare.hidden=true;
   compare.append(document.querySelector('.comparison-exit'));compare.after($('compare-labels'));
   const diff=$('diff'),details=document.createElement('details');details.id='comparison-details';details.innerHTML=`<summary>${T('comparisonConditions')}</summary>`;const pairNote=diff.parentElement.querySelector(':scope > .hint');details.append(diff);if(pairNote)details.append(pairNote);panel.append(details);details.hidden=true;
   const source=$('original');source.closest('label').lastChild.textContent=T('sourceImageControl');source.closest('label').title=T('sourceImagePurpose');
   syncComparisonControls();
 }
 function syncComparisonControls(){
   const button=document.querySelector('[data-action="compare-correction"]');if(!button)return;
   button.textContent=T(comparison?'closeCompare':'compareCorrection');button.setAttribute('aria-pressed',String(comparison));
   const controls=$('correction-conditions');if(controls){controls.hidden=!comparison;controls.querySelector('label').hidden=comparisonData?.kind!=='correction';}
   if($('comparison-details'))$('comparison-details').hidden=!comparison;
   if($('observation-options')){const toggle=document.querySelector('[data-action="advanced-observation"]');toggle.setAttribute('aria-expanded',String($('observation-options').open));}
 }
 // Focus rearranges the existing DOM, never the experiment or solver.
 function setupEyeFocus(){
   const work=document.querySelector('.workspace'),right=work.querySelector('.right');
   work.insertAdjacentHTML('afterbegin',`<section id="eye-focus-toolbar" class="panel eye-focus-toolbar" hidden aria-label="${T('focusObservation')}"></section>`);
   right.insertAdjacentHTML('afterbegin',`<section id="eye-focus-analysis" class="panel eye-focus-analysis" hidden><div class="panel-head"><h2>${T('focusAnalysis')}</h2><span id="focus-result-context" class="badge"></span></div><div id="eye-focus-results"></div></section>`);
   const toolbar=$('eye-focus-toolbar'),analysis=$('eye-focus-analysis'),results=$('eye-focus-results');
   focusHomes=[];
   for(const [el,target] of [[document.querySelector('.scene-panel .ruler'),toolbar],[$('correction-conditions'),analysis],[$('compare-labels'),analysis],[document.querySelector('.eye-feedback'),analysis],[$('result-change'),results],[$('reading-context'),results],[$('metrics'),results],[$('status'),results]]){
     const home=document.createComment('focus-home');el.before(home);focusHomes.push({el,home,target});
   }
   toolbar.insertAdjacentHTML('beforeend',`<button data-action="show-scene">${T('showScene')}</button>`);
 }
 function applyEyeFocus(compact){
   const active=view.wideEye&&!compact,work=document.querySelector('.workspace');
   work.classList.toggle('eye-focus',active);
   document.querySelector('.observation-details>summary').textContent=T(active?'focusSettings':'observationDetails');
   $('eye-focus-toolbar').hidden=!active;$('eye-focus-analysis').hidden=!active;
   for(const {el,home,target} of focusHomes){const parent=active?target:home.parentNode;if(el.parentNode!==parent){if(active){if(target===$('eye-focus-analysis'))target.insertBefore(el,$('eye-focus-results'));else if(target===$('eye-focus-toolbar'))target.prepend(el);else target.append(el);}else home.after(el);}}
   const scenePanel=document.querySelector('.scene-panel');
   scenePanel.hidden=compact?view.editorPreview!=='scene':active;
   if(!compact)document.querySelector('.eye-panel').hidden=false;
   // One coalesced repaint after layout. Three.js also observes its own host.
   cancelAnimationFrame(focusPaint);focusPaint=requestAnimationFrame(()=>{if(shownEye()){drawEye(shownEye());drawSpot(shownEye());}alignEyeRuler();renderHud();if(sceneDeferred&&!scenePanel.hidden)resumeScene();else redrawScene();});
 }
 function setEyeFocus(on){
   if(view.wideEye===on)return;
   if(on){
     focusScroll={left:document.querySelector('.left').scrollTop,right:document.querySelector('.right').scrollTop,y:scrollY,details:[]};
     for(const id of ['learning-topics',...(!learningUI?.task?['learning-body']:[])]){const el=$(id);if(el){focusScroll.details.push([id,el.open]);el.open=false;}}
   }
   view.wideEye=on;syncExpandedViews();
   if(on){document.querySelector('.left').scrollTop=0;document.querySelector('.right').scrollTop=0;}
   else if(focusScroll){
     for(const [id,open] of focusScroll.details)if($(id)&&!(id==='learning-body'&&learningUI?.task))$(id).open=open;
     document.querySelector('.left').scrollTop=focusScroll.left;document.querySelector('.right').scrollTop=focusScroll.right;scrollTo(0,focusScroll.y);focusScroll=null;
   }
 }
 function revealScene(){setEyeFocus(false);}
 function layoutEyeEditor(){
   const editor=$('eye-editor');if(!editor)return;editor.hidden=!view.editorOpen;document.body.classList.toggle('eye-editor-open',view.editorOpen);
    const eye=document.querySelector('.eye-panel'),scenePanel=document.querySelector('.scene-panel'),narrow=innerWidth<1600;
    editor.dataset.layout=narrow?'compact':'docked';
    editor.setAttribute('role',view.editorOpen&&narrow?'dialog':'region');if(view.editorOpen&&narrow)editor.setAttribute('aria-modal','true');else editor.removeAttribute('aria-modal');
    if(!$('editor-backdrop'))editor.before(Object.assign(document.createElement('div'),{id:'editor-backdrop'}));$('editor-backdrop').hidden=!(view.editorOpen&&narrow);
    document.body.classList.toggle('editor-compact',view.editorOpen&&narrow);
    // Re-appending even to the same parent blurs focused descendants in Chromium.
    // Results refresh this layout too; move nodes only when their owner changes.
    if(view.editorOpen&&narrow){
      if(editor.parentNode!==$('app'))$('app').append(editor);
      for(const panel of [eye,scenePanel])if(panel.parentNode!==$('eye-editor-preview'))$('eye-editor-preview').append(panel);
    }else{
      if(eyeHome?.parentNode&&eye.parentNode!==eyeHome.parentNode)eyeHome.after(eye);
      if(sceneHome?.parentNode&&scenePanel.parentNode!==sceneHome.parentNode)sceneHome.after(scenePanel);
      const workspace=document.querySelector('.workspace');if(editor.parentNode!==workspace)workspace.append(editor);
    }
    eye.hidden=view.editorOpen&&narrow&&view.editorPreview==='scene';scenePanel.hidden=view.editorOpen&&narrow&&view.editorPreview!=='scene';
    editor.querySelector('.editor-preview-tabs').hidden=!narrow;
    editor.querySelectorAll('[data-editor-preview]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.editorPreview===(view.editorPreview||'eye'))));
   for(const child of $('app').children)if(child!==editor)child.inert=view.editorOpen&&narrow;
    applyEyeFocus(view.editorOpen&&narrow);editor.style.removeProperty('top');learningUI?.relocate();
    alignEyeRuler();if(lastResult){drawSpot(shownEye());renderHud();}
 }
 function openEyeEditor(group='eye'){
    if(!view.editorOpen){editorReturn=document.activeElement;editorScroll={y:scrollY,left:document.querySelector('.left').scrollTop,right:document.querySelector('.right').scrollTop};view.editorPreview=['correction','frame','design'].includes(group)?'scene':'eye';}view.editorMode=['correction','frame','design'].includes(group)?'correction':'eye';view.editorGroup=group;if(view.editorMode==='eye')view.editorPreview='eye';view.editorOpen=true;mountEyeControls();layoutEyeEditor();
   const box=document.querySelector(`[data-control-group="${group}"]`),body=$('eye-editor').querySelector('.editor-body');box.open=true;
    const focus=group==='response'?'f-responseMode':view.editorMode==='correction'?(group==='frame'?'f-material':group==='design'?'f-design':store.state.lensAuthority==='geometry'?'f-lensAuthority':'f-sphereD'):O.eyeModel.active(store.state)?'f-eyeModel':'f-eyeSphereD';
    $(focus)?.focus({preventScroll:true});
   const target=$(focus)?.closest('.field')||$(focus),bounds=body.getBoundingClientRect(),fieldBounds=target?.getBoundingClientRect();
   if(fieldBounds&&(fieldBounds.top<bounds.top||fieldBounds.bottom>bounds.bottom))body.scrollTop+=fieldBounds.top-bounds.top-8;
    // Scroll the parameter body only; opening an editor must not move the observations.
    if(editorScroll){document.querySelector('.left').scrollTop=editorScroll.left;document.querySelector('.right').scrollTop=editorScroll.right;scrollTo(0,editorScroll.y);}
   if(resource&&lastResult)redrawScene();
 }
 function closeEyeEditor(restoreFocus=true){
    view.editorOpen=false;layoutEyeEditor();editGesture=null;
    if(editorScroll){document.querySelector('.left').scrollTop=editorScroll.left;document.querySelector('.right').scrollTop=editorScroll.right;scrollTo(0,editorScroll.y);editorScroll=null;}
   for(const el of document.querySelectorAll('#eye-editor [data-field]')){clearFieldError(el);const v=fieldValue(el.dataset.field,store.state);if(el.type==='checkbox')el.checked=v;else el.value=displayedValue(el.dataset.field,v);}
    const wasLens=view.editorMode==='correction';view.editorMode='eye';mountEyeControls();
    resumeScene();if(restoreFocus)(editorReturn?.isConnected&&editorReturn.getClientRects().length?editorReturn:document.querySelector(wasLens?'.entrybar [data-action=edit-correction]':'[data-action=edit-eye]'))?.focus({preventScroll:true});
   if(resource&&lastResult)redrawScene();
 }
 // Identity is the eye, not the observation or the external correction.
 const eyeIdentityKeys=D.eyeKeys.filter(k=>!['responseMode','responseD'].includes(k));
 function presetScenarioMatches(s,p){return !!p&&Object.entries(p.patch).every(([k,v])=>typeof v==='number'?Math.abs(s[k]-v)<1e-10:s[k]===v);}
 function presetMatches(s,p){
   if(!p||O.eyeModel.active(s))return false;const ref=D.make({...D.defaults,...p.patch}),a=P.eyeDefinition(s),b=P.eyeDefinition(ref);
   const same=(x,y)=>Math.abs(x-y)<1e-8;
   return same(a.axialM,b.axialM)&&same(s.eyeCylinderD,ref.eyeCylinderD)
     &&(Math.abs(s.eyeCylinderD)<1e-8||Math.abs(Math.sin(s.eyeAxisRad-ref.eyeAxisRad))<1e-8)
     &&same(s.pupilM,ref.pupilM)&&s.capacityMode===ref.capacityMode
     &&same(s.capacityMode==='age'?s.age:s.capacityD,ref.capacityMode==='age'?ref.age:ref.capacityD);
 }
 function syncEyeMeta(){
   if(!$('preset-state'))return;const p=D.presets.find(p=>p.id===view.preset),same=p&&presetMatches(store.state,p),initial=presetMatches(store.state,{patch:D.defaults});
   $('presets').value=same?p.id:'';$('presets').options[0].textContent=T(initial?'modelReference':'customEyeState');
   const observationKeys=['distanceM','infinity','targetMode','nearDistanceM','nearWidthM','responseMode','responseD','corrected'];
   const adjusted=p&&observationKeys.some(k=>store.state[k]!==p.patch[k]);
   $('preset-state').textContent=O.eyeModel.active(store.state)?T('structural-v2'):same?(adjusted?T('observationAdjusted'):''):initial?'':T('customEye')+(p?' · '+T('basedOn')+' '+T(p.id):'');
   $('presets').title=T('presetSelectionScope');
   if(!store.snapshots.A&&view.reference==='A')view.reference='model';$('eye-reference').value=view.reference==='A'?'snapshotReference':'modelReference';$('eye-reference').options[1].disabled=!store.snapshots.A;
   document.querySelectorAll('[data-action=undo]').forEach(e=>e.disabled=!previousExperiment);
   const differences=lastChange?Object.keys(D.defaults).filter(k=>lastChange.before[k]!==lastChange.after[k]):[];
   const display=(k,s)=>{const v=fieldValue(k,s);return typeof v==='boolean'?T(v?'on':'off'):typeof v==='number'?+(v*factor(k)).toFixed(3)+' '+unitFor(k):T(k==='capacityMode'&&v==='age'?'ageMode':v);};
   $('change-details').hidden=!differences.length;
   $('change-details').querySelector('summary').textContent=T('changedConditions')+(differences.length?' · '+differences.length:'');
   $('change-values').innerHTML=differences.map(k=>`<p><b>${esc(T(k))}</b> ${esc(display(k,lastChange.before))} → ${esc(display(k,lastChange.after))}</p>`).join('');
   if($('add-status')){$('add-status').textContent=T(!store.state.corrected?'addDormant':store.state.design==='single'?'addSingle':'addZoned');$('add-status').dataset.active=store.state.corrected;}
 }
 function referenceAxial(r){return view.reference==='A'&&store.snapshots.A?P.retinalPosition(store.snapshots.A.state):P.eyeDefinition(r.input).referenceM;}
 function alignEyeRuler(){
   const svg=$('eye-view'),ruler=$('axial-ruler');if(!svg||!ruler||!svg.getClientRects().length)return;
   const preview=$('eye-editor-preview'),compact=view.editorOpen&&$('eye-editor').dataset.layout==='compact'&&preview.contains(svg);
   // In the compact preview the eye and its ruler share a fixed height.
   // Size both from that space, rather than shrinking the ruler independently.
   const scale=compact?Math.min(preview.clientWidth/440,preview.clientHeight/(280+62)):svg.getScreenCTM()?.a;
   if(scale>0){ruler.style.width=(440*scale)+'px';ruler.style.height=(62*scale)+'px';}
 }
 function syncExpandedViews(){
   layoutEyeEditor();document.querySelector('.workspace').classList.toggle('wide-eye',view.wideEye&&!document.body.classList.contains('editor-compact'));
   $('scene-stage').classList.toggle('large-scene',view.largeScene);
   for(const [action,expanded,region] of [['expand-eye',view.wideEye,'eye'],['expand-scene',view.largeScene,'scene']]){
     const button=document.querySelector(`[data-action="${action}"]`);if(!button)continue;
     button.textContent=expanded?'−':'＋';if(region==='eye')button.setAttribute('aria-controls','eye-view eye-focus-analysis eye-focus-toolbar');button.setAttribute('aria-expanded',String(expanded));
     button.title=T(region==='eye'?(expanded?'restoreObservation':'focusObservation'):(expanded?'collapse':'expand'));button.setAttribute('aria-label',T(region)+': '+button.title);
   }
   alignEyeRuler();
 }
 function drawEyeRuler(r){
   const svg=$('eye-view'),scale=+svg.dataset.scale,origin=+svg.dataset.origin,x=z=>origin+z*scale,ref=referenceAxial(r),end=Math.max(ref,r.eye.axialM)+.001;
   let body=`<path d="M${x(0)},27H${x(end)}"/>`;
   for(let mm=0;mm<=Math.min(30,Math.ceil(end*1000));mm++){const px=x(mm/1000);if(px<8||px>432)continue;body+=`<path d="M${px},27v${mm%5===0?8:4}"/>`;if(mm%5===0)body+=`<text x="${px}" y="49">${mm}</text>`;}
   const a=x(r.eye.axialM),b=x(ref);
   body+=`<path class="ruler-current" d="M${a-4},12L${a},19L${a+4},12Z M${a},19V27"/><path class="ruler-reference" d="M${b},28V35 m0,0l-3,4 3,4 3,-4Z"/><text x="427" y="59">mm</text>`;
   $('axial-ruler').innerHTML=body;$('axial-ruler').dataset.axial=r.eye.axialM;$('axial-ruler').dataset.reference=ref;
   const delta=(r.eye.axialM-ref)*1000;$('reference-values').textContent=T('referenceValue')+' '+(ref*1000).toFixed(2)+' mm · Δ '+(delta>=0?'+':'')+delta.toFixed(2)+' mm';
   $('axial-ruler').setAttribute('aria-label',T('axialM')+' '+(r.eye.axialM*1000).toFixed(2)+' mm; '+$('reference-values').textContent);alignEyeRuler();
   $('axial-ruler').insertAdjacentHTML('afterbegin',`<title>${esc(T('referenceLegend'))}</title>`);
   svg.querySelector('.eye-reference-plane')?.remove();
   svg.insertAdjacentHTML('beforeend',`<path class="eye-reference-plane" d="M${b},78V218"><title>${esc(T('referenceValue'))}: ${(ref*1000).toFixed(2)} mm</title></path>`);
 }
 function eyeFacts(r){
   const s=r.input,definition=P.eyeDefinition(s),key=D.opticalKey({...s,responseMode:'auto',capacityMode:'manual',capacityD:10,age:25});
   let required=r.demandD;if(required===null){if(demandCache.has(key))required=demandCache.get(key);}
   return {definition,required};
 }
 function drawEyeFacts(r){
   const {definition:d,required}=eyeFacts(r),mm=v=>(v*1000).toFixed(2)+' mm';
   $('editor-readout').textContent=T('axialM')+' '+mm(d.axialM)+' · '+T('response')+' '+r.responseD.toFixed(2)+' D · '+T('rms')+' '+(r.rmsM*1e6).toFixed(1)+' μm';
   $('eye-derived').innerHTML=`<p>${T(r.input.authority==='prescription'?'derivedAxial':'enteredAxial')} <b>${mm(d.axialM)}</b></p><p>${T('sphereReference')} <b>${d.sphereD>=0?'+':''}${d.sphereD.toFixed(2)} D</b></p><small>${T('sphereReferenceNote')}</small>`;
   $('response-facts').innerHTML=`<span>${T('requiredResponse')} <b>${required>=9.99?'≥ ':''}${required===null?T('compute'):required.toFixed(2)+' D'}</b></span><span>${T('capacity')} <b>${r.capacityD.toFixed(2)} D</b></span><span>${T('response')} <b>${r.responseD.toFixed(2)} D</b></span><small>${T(r.input.responseMode==='relaxed'?'relaxedOutcome':r.input.responseMode==='manual'?(r.limited?'manualBeyondCapacity':'manualOutcome'):r.limited?'limitedOutcome':'automaticOutcome')}${required>=9.99?' '+T('responseBoundary'):''}${r.ageExtrapolated?' '+T('extrapolation'):''}</small>`;
   if(O.eyeModel.active(r.input)){$('response-facts').insertAdjacentHTML('beforeend',`<small>${T('structuralEffective')}: ${r.effectiveCapacityD.toFixed(2)} D${responseAdjustment?.revision===r.revision?' · '+T('structuralClamped'):''}</small>`);}
   drawStructuralFacts(r);if(r.interactionPreview)$('response-facts').innerHTML='<small>'+esc(previewCaption(r))+'</small>';$('response-facts').dataset.revision=r.revision;$('eye-derived').dataset.revision=r.revision;drawEyeRuler(r);
 }
 const unitFor=k=>k.endsWith('Rad')?'°':k.endsWith('M')?'mm':k.endsWith('D')?'D':k==='age'?T('years'):k.endsWith('S')?'s':'';
 const factor=k=>k.endsWith('Rad')?180/Math.PI:k.endsWith('M')?1000:1;
 const stepFor=k=>D.structuralKeys.includes(k)?O.data['structural-eye'].fields[k][3]*factor(k):k.endsWith('Rad')?1:k==='age'||k.endsWith('S')?1:k.endsWith('D')?.25:k.endsWith('M')?.1:.01;
 // Native arrows use 0.25 D; converted/typed eye powers may retain finer precision.
 function validFieldNumber(el){const v=el.validity,k=el.dataset.field;if(['eyeSphereD','eyeCylinderD'].includes(k)){const [lo,hi]=P.eyePrescriptionBounds(store.state)[k==='eyeSphereD'?'sphereD':'cylinderD'],n=+el.value;return el.value!==''&&!v.badInput&&!v.customError&&Number.isFinite(n)&&n>=lo-1e-10&&n<=hi+1e-10;}return v.valid;}
 function fieldValue(k,s){if(k==='eyeSphereD')return P.eyePrescription(s).sphereD;if(k==='eyeCylinderD')return P.eyePrescription(s).cylinderD;return s[k];}
 function fieldBounds(k,s){
   if(k==='responseD'&&O.eyeModel.active(s))return [0,Math.min(s.capacityMode==='age'?P.capacity(s.age):s.capacityD,O.eyeModel.limit(s))];if(!['eyeSphereD','eyeCylinderD'].includes(k))return D.ranges[k];
   const [lo,hi]=P.eyePrescriptionBounds(s)[k==='eyeSphereD'?'sphereD':'cylinderD'],v=fieldValue(k,s);
   // Keep native 0.25 D stepping anchored on quarter dioptres, while retaining
   // any exact converted boundary value already present in an older experiment.
   return [Math.min(Math.ceil((lo-1e-10)*4)/4,v),Math.max(Math.floor((hi+1e-10)*4)/4,v)];
 }
 function displayedValue(k,v){if(typeof v!=='number')return v;if(['eyeSphereD','eyeCylinderD'].includes(k)){const quarter=Math.round(v*4)/4;return Math.abs(v-quarter)<1e-10?quarter:v;}return +(v*factor(k)).toFixed(D.structuralKeys.includes(k)?6:3);}
 function syncPowerBounds(){if(O.eyeModel.active(store.state)){for(const el of document.querySelectorAll('[data-field="responseD"],[data-range="responseD"]')){el.min=0;el.max=fieldBounds('responseD',store.state)[1];}return;}for(const k of ['eyeSphereD','eyeCylinderD']){const [lo,hi]=fieldBounds(k,store.state);for(const el of document.querySelectorAll(`[data-field="${k}"],[data-range="${k}"]`)){el.min=lo;el.max=hi;}}}
 function editField(k,value){try{const patch=k==='eyeSphereD'?P.eyePrescriptionPatch(store.state,{sphereD:value}):k==='eyeCylinderD'?P.eyePrescriptionPatch(store.state,{cylinderD:value}):{[k]:value};return update(patch);}catch{fieldError($('f-'+k),'rxRange');return false;}}
 function field(k){const s=store.state;if(D.enums[k]){const labels=k==='material'?O.data.materials.map(m=>`<option value="${m.id}" ${s[k]===m.id?'selected':''}>${esc(T(m.id))}</option>`).join(''):options(D.enums[k],s[k]);return `<div class="field"><label for="f-${k}">${esc(T(k))}</label><select id="f-${k}" data-field="${k}">${labels}</select></div>`;}
   if(typeof s[k]==='boolean')return `<label class="check"><input type="checkbox" id="f-${k}" data-field="${k}" ${s[k]?'checked':''}>${esc(T(k))}</label>`;
   const [lo,hi]=fieldBounds(k,s),f=factor(k),v=displayedValue(k,fieldValue(k,s)),step=stepFor(k);return `<div class="field"><label for="f-${k}">${esc(T(k))} <button type="button" class="field-reset" data-reset="${k}" aria-label="${esc(T('resetValue')+' '+T(k))}">↺</button></label><input aria-label="${esc(T(k))}" type="range" min="${lo*f}" max="${hi*f}" step="${step}" value="${v}" data-range="${k}"><input type="number" id="f-${k}" data-field="${k}" min="${Math.min(lo*f,v)}" max="${Math.max(hi*f,v)}" step="${k==='axialM'||D.structuralKeys.includes(k)||k==='responseD'&&O.eyeModel.active(s)?'any':step}" value="${v}"><span class="unit">${unitFor(k)}</span></div>`;}
 const group=(label,keys,open=false)=>`<details data-control-group="${label}" ${open?'open':''}><summary>${esc(T(label))}</summary>${keys.map(field).join('')}</details>`;
 function structuralControls(){
   const fields=O.eyeModel.keys;
   return `<details data-control-group="eye" open><summary>${T('structural-v2')}</summary>${field('eyeModel')}<p class="hint">${T('structuralEntry')}</p><div id="structural-readout" class="structural-readout"></div>${field('structAxialM')}<details open><summary>${T('structuralCornea')}</summary>${fields.filter(k=>k.startsWith('structCornea')||k==='structChamberM').map(field).join('')}</details><details><summary>${T('structuralLens')}</summary>${fields.filter(k=>k.startsWith('structLens')).map(field).join('')}</details><p class="hint">${T('structuralAxes')}</p><p class="hint">${T('structuralBoundary')}</p></details>`;
 }
 function drawStructuralFacts(r){
   const el=$('structural-readout');if(!el||!O.eyeModel.active(r.input))return;
   const rx=O.eyeRefraction.read(r.input),cardinal=rx.cardinal;
   const system=cardinal?`<p>${T('structuralPower')}: ${cardinal.map(v=>v.powerD.toFixed(2)).join(' / ')} D</p><p>${T('structuralPlanes')}: ${cardinal.map(v=>(v.frontPrincipalM*1000).toFixed(3)+' / '+(v.backPrincipalM*1000).toFixed(3)).join(' ; ')} mm</p>`:`<p>${T('structuralCoupled')}</p><code>−C = [${rx.powerMatrix.map(v=>v.toFixed(3)).join(', ')}] D</code>`;
   el.innerHTML=`<strong>${T('structuralDerived')}</strong><p>SPH ${rx.sphereD.toFixed(2)} D · CYL ${rx.cylinderD.toFixed(2)} D · AXIS ${rx.axisDefined?(rx.axisRad*180/Math.PI).toFixed(0)+'°':'—'}</p>${system}<small>${T('structuralScope')}</small>`;el.dataset.revision=r.revision;
   $('eye-derived').innerHTML=el.innerHTML;
 }
 function controls(){
   const lensNote=`<details class="lens-method" ${store.state.lensAuthority==='geometry'?'open':''}><summary>${T('lensInputDetails')}</summary>${field('lensAuthority')}<p id="lens-input-status" class="rx-note" hidden></p><p id="add-status" class="rx-note"></p></details>`;
   return (O.eyeModel.active(store.state)?structuralControls():`<details data-control-group="eye" open><summary>${T('basicRx')}</summary>${field('eyeModel')}<div class="basic-rx-fields">${['eyeSphereD','eyeCylinderD','eyeAxisRad'].map(field).join('')}</div><button class="eye-lens-link" data-action="edit-correction">${T('editNearLens')}</button><details class="field-help"><summary>${T('inputNotes')}</summary><p class="rx-note">${T('rxNote')} ${T('rxBoundsNote')}</p></details></details>`)
   +group('response',['responseMode','age','capacityMode',...(store.state.capacityMode==='manual'?['capacityD']:[]),...(store.state.responseMode==='manual'?['responseD']:[])],experiment===2)
   +group('eyeAdvanced',[...(O.eyeModel.active(store.state)?[]:['authority',...(store.state.authority==='geometry'?['axialM']:[])]),'pupilM'])
   +`<details data-control-group="correction" ${experiment===3?'open':''}><summary>${T('correction')}</summary><div class="lens-switch">${field('corrected')}<p id="lens-observation-status" class="rx-note"></p></div><div id="lens-effective" class="lens-effective"></div><button class="lens-guide-link" data-action="lens-guide">${T('llOpen')}</button><div class="lens-rx-fields">${['sphereD','cylinderD','axisRad','addD','vertexM'].map(field).join('')}</div><div class="near-add"><button data-action="match-eye">${T('matchEye')}</button><p class="hint">${T('llMatchNote')}</p><p id="lens-match-notice" class="hint" role="status" hidden></p></div>${lensNote}${field('traceModel')}<p id="lens-model-note" class="hint"></p><details class="surface-controls"><summary>${T('surfaceStudy')}</summary>${['fieldXRad','fieldYRad','wearXM','wearYM','tiltXRad','tiltYRad'].map(field).join('')}<p class="hint">${T('surfaceCoordinates')}</p></details></details>`
   +group('frame',['material','frontRadiusM',...(store.state.lensAuthority==='geometry'?['backRadiusXM','backRadiusYM']:[]),'centreM','edgeM','frameShape','frameWidthM','frameHeightM','decentreXM','decentreYM','conic'],experiment===4)
   +group('design',['design','gazeYM','mechanism',...({ar:['coatingIndex'],photo:['uv','exposureS'],polar:['polarInput','polarAngleRad'],blue:['filterStrength'],asphere:[]}[store.state.mechanism]||[])],experiment===5);
 }
 function renderShell(preserve=false){
   // A language change updates copy, not the experiment or its GPU resources.
   const app=$('app'),layout=preserve?{
     scroll:['.left','.right','.editor-body'].map(selector=>[selector,document.querySelector(selector)?.scrollTop||0]),y:scrollY,
     details:[...app.querySelectorAll('details')].map(e=>e.open),focus:document.activeElement?.id,
     canvases:[$('scene-canvas'),$('compare-canvas'),$('eye3d-host')],status:$('status').dataset.key,error:$('status').classList.contains('error'),
     drafts:[...app.querySelectorAll('input[aria-invalid=true]')].map(e=>({id:e.id,value:e.value,key:e.dataset.errorKey}))
   }:null;
   if(!preserve){eye3d?.dispose();eye3d=null;eyeCompare=null;renderer?.dispose();comparisonRenderer?.dispose();comparisonRenderer=null;comparison=false;comparisonData=null;}
   app.innerHTML=`<header><div class="identity"><div class="kicker">AFTERIMAGE</div><h1>${T('title')}</h1></div><div class="tools"><button data-action="undo">${T('undo')}</button><button id="lab-settings" type="button" data-desktop-open>${T('settings')}</button>${home?`<button id="lab-home" data-action="home">${T('homeMenu')}</button>`:''}<div id="lab-preference-controls" hidden><label for="theme">${T('theme')}<select id="theme">${options(['warm','graphite','black'],view.theme)}</select></label><label for="language">${T('language')}<select id="language"><option value="zh" ${view.locale==='zh'?'selected':''}>中文</option><option value="en" ${view.locale==='en'?'selected':''}>English</option><option value="ja" ${view.locale==='ja'?'selected':''}>日本語</option></select></label><button data-action="sources">${T('support')}</button></div></div></header>
   <details id="learning-topics" class="learning-topics"><summary>${T('learningTopics')}</summary><nav aria-label="${T('learningTopics')}"><span class="topics-label">${T('learningTopics')}</span>${[1,2,3,4,5].map(i=>`<button data-experiment="${i}" class="${i===experiment?'active':''}" aria-current="${i===experiment?'page':'false'}"><b>OL0${i}</b>${T('ol'+i)}</button>`).join('')}</nav></details>
   <main class="workspace"><div class="left"><section class="panel eye-panel"><p class="comparison-context hint" hidden>${T('currentContext')}</p><div class="panel-head"><h2>${T('eye')}</h2><span class="badge">${T('approximation')}</span></div><div class="eye-stage"><svg id="eye-view" role="group" aria-label="${T('eye')}" viewBox="0 0 440 280"></svg><div id="eye3d-host" hidden></div></div><div class="eye-mode-tools tools"><button data-eye-mode="2d" aria-pressed="true">${T('view2d')}</button><button data-eye-mode="3d" aria-pressed="false">${T('view3d')}</button><span id="eye-side-context"></span><span id="eye-side-buttons" hidden><button data-eye-side="A">A</button><button data-eye-side="B">B</button></span></div><div id="eye3d-controls" class="tools" hidden>${['side','front','oblique'].map(k=>`<button data-eye-camera="${k}">${T('camera-'+k)}</button>`).join('')}<button data-eye-camera="reset">${T('camera-reset')}</button><label><input id="eye3d-cut" type="checkbox" ${view.eye3d.cut?'checked':''}>${T('cut3d')}</label><label>${T('cutAngle3d')}<input id="eye3d-angle" type="range" min="-180" max="180" step="5" value="${view.eye3d.cutAngle}"></label></div><p id="eye3d-failure" class="hint" role="status" hidden></p><details id="eye3d-notes" hidden><summary>${T('view3dNotes')}</summary><p>${T('view3dHelp')}</p><p>${T(store.state.traceModel==='surfaces'?'surface3dBoundary':'view3dBoundary')}</p></details><div class="view-tools"><label>${T('zoom')}<input id="zoom" type="range" min=".7" max="2" step=".05" value="${view.zoom}"></label><label>${T('slice')}<input id="slice" type="range" min="0" max="179" step="1" value="${view.slice}"></label>${['rays','surfaces','labels','allRays','surfaceLabels','opticalMarkers'].map(k=>`<label><input type="checkbox" data-view="${k}" ${view[k]?'checked':''}>${T(k)}</label>`).join('')}</div><p id="eye-guide-key" class="eye-guide-key" hidden>${T('guideLegend')}</p><div id="eye-values" class="eye-values"></div><div id="eye-inspector" class="eye-inspector" aria-live="polite"></div><section class="focus-detail"><h3>${T('focusDetail')}</h3><div class="focus-legend"><span class="retina-key">${T('retina')}</span><span class="focus-key">${T('bestFocusPlane')}</span></div><svg id="focus-view" viewBox="0 0 440 160" role="img" aria-label="${T('focusDetail')}"></svg><p id="focus-scale"></p></section><details class="eye-model-note"><summary>${T('eyeModelBoundary')}</summary><p>${T('eyeEnvelopeNote')}</p><p>${T(store.state.traceModel==='surfaces'?'surfaceProjection':'projectionNote')}</p><p>${T('entranceApertureNote')}</p></details><canvas id="spot" class="spot-mini" aria-label="${T('spot')}"></canvas></section>
   <section class="panel control-panel"><div class="panel-head"><h2>${T('physical')}</h2><select id="presets" aria-label="${T('presets')}"><option value="" disabled>${T('customEyeState')}</option>${D.presets.map(p=>`<option value="${p.id}" ${view.preset===p.id?'selected':''}>${T(p.id)}</option>`).join('')}<option value="custom">${T('editEye')}…</option></select></div><div class="naked-entry"><label class="check"><input id="wear-correction" type="checkbox" ${store.state.corrected?'checked':''}>${T('corrected')}</label><button data-action="edit-correction">${T('editCorrection')}</button><button data-action="reset-preset">${T('resetPreset')}</button><p id="correction-state"></p></div><div class="controls" id="controls">${controls()}</div></section></div>
   <div class="right"><section class="panel"><div class="panel-head"><h2>${T('scene')}</h2><div class="tools"><select id="scene-kind" aria-label="${T('scene')}"><option value="" disabled hidden ${scene.id==='custom'?'selected':''}>${T('scene')}</option>${options(O.environments.ids.filter(id=>id!=='custom'),scene.id)}</select><button data-action="scene">${T('depthMode')}</button></div></div><div id="compare-labels" class="compare-labels" hidden></div><div class="scene-stage" id="scene-stage"><canvas id="scene-canvas" aria-label="${T('scene')}"></canvas><canvas id="compare-canvas" hidden aria-label="${T('compare')}"></canvas><div class="scene-hud" id="scene-hud"></div></div>
   <div class="scene-method tools"><label>${T('sceneMethod')} <select id="scene-method">${options(['local','field'],scene.projection.eyeField||'field')}</select></label><label>${T('responseMode')} <select id="scene-response">${options(['auto','relaxed','manual'],store.state.responseMode)}</select></label></div><p id="scene-method-note" class="hint scene-method-note"></p><div id="environment-controls" class="environment-controls"></div><div class="ruler"><div class="target-controls"><label>${T('targetMode')} <select id="target-mode">${options(['scene','nearTarget'],store.state.targetMode)}</select></label><label>${T('nearDistance')} <input id="near-distance" type="number" min="5" max="20" step=".5" value="${store.state.nearDistanceM*100}"> cm</label><label>${T('nearWidth')} <input id="near-width" type="number" min="1" max="20" step="1" value="${store.state.nearWidthM*1000}"> mm</label></div><p id="near-note" class="hint" ${store.state.targetMode==='nearTarget'?'':'hidden'}>${T('nearNote')}</p><div class="fixation-row"><div id="scene-fixation"><label for="distance">${T('distanceM')}</label><input id="distance" type="number" min=".2" max="1000" step="any" value="${store.state.distanceM}">m<label class="check"><input id="infinity" type="checkbox" ${store.state.infinity?'checked':''}>${T('infinity')}</label></div><label class="check"><input id="original" type="checkbox" ${view.original?'checked':''}>${T('original')}</label><span class="muted" id="focus-name"></span></div><input id="distance-ruler" aria-label="${T('distanceM')}" type="range" min="0" max="1" step=".001" value="${distanceToRuler(store.state.distanceM)}"><div class="ticks">${[.2,.25,.33,.5,1,2,5,10].map(x=>`<span>${x} m</span>`).join('')}</div></div>
   <div class="metrics" id="metrics"></div><div class="status" id="status" role="status" aria-live="polite"></div><p class="hint">${T('sceneLimit')}</p></section>
   <section class="panel"><div class="comparison-bar"><button data-action="compare-correction">${T('compareCorrection')}</button><label>${T('pairMode')} <select id="pair-mode">${options(['fixed','independentAuto'],view.pairMode)}</select></label></div><p class="hint">${T('pairNote')}</p><details class="snapshot-tools"><summary>${T('manualSnapshots')}</summary><p class="hint">${T('snapshotPurpose')}</p><div class="comparison-bar"><button data-action="captureA">${T('captureA')}</button><button data-action="captureB">${T('captureB')}</button><button data-action="compare">${T('compare')}</button><button data-action="restoreA">${T('restoreA')}</button><button data-action="restoreB">${T('restoreB')}</button><label><input type="checkbox" id="locks" ${view.locks?'checked':''}>${T('locks')}</label><label><input type="checkbox" id="lock-response" ${view.lockResponse?'checked':''}>${T('lockResponse')}</label></div></details><div class="comparison-diff" id="diff" hidden></div><button class="comparison-exit" data-action="close-compare" hidden>${T('closeCompare')}</button></section>
   <section class="panel"><div class="panel-head"><h2>${T('explanation')}</h2><span id="result-type" class="badge">${T('approximation')}</span></div><p class="comparison-context hint" hidden>${T('currentContext')}</p><div class="panel-body explain" id="explain"></div></section>
   <section class="panel" id="lens-results" ${experiment<4?'hidden':''}><div class="panel-head"><h2>${T('compareMaterials')}</h2></div><div class="panel-body" id="lens-profile"></div><div class="table-wrap" id="material-table"></div><p class="hint">${T('lensLimit')}</p></section>
   <div class="tools"><button data-action="export">${T('export')}</button><button data-action="import">${T('import')}</button><button data-action="factory">${T('factory')}</button><span class="muted" id="storage-status"></span></div></div></main><dialog id="dialog" aria-labelledby="optical-dialog-title"><div class="afterimage-dialog-heading"><h2 id="optical-dialog-title"></h2><button type="button" class="dialog-close afterimage-close" data-action="close" title="${T('close')}">${T('close')}</button></div><div id="dialog-content"></div></dialog><input type="file" id="file" accept=".json,application/json" hidden><input type="file" id="image-file" accept="image/png,image/jpeg,image/webp" hidden>`;
   if(layout)for(const node of layout.canvases){const fresh=$(node.id);node.setAttribute('aria-label',fresh.getAttribute('aria-label')||'');fresh.replaceWith(node);}
   document.documentElement.dataset.theme=view.theme;document.documentElement.lang={zh:'zh-CN',en:'en-GB',ja:'ja'}[view.locale];document.title=T('title')+' — AFTERIMAGE';
   // Primary actions remain reachable independently of the two observation columns.
   const entry=document.createElement('section');entry.className='entrybar';entry.setAttribute('aria-label',T('physical'));
   const presets=$('presets');entry.append(presets,document.querySelector('.naked-entry'));
   entry.insertAdjacentHTML('beforeend',`<button data-action="edit-eye">${T('editEye')}</button><button data-action="edit-target">${T('editTarget')}</button><output id="current-fixation"></output>`);
   app.insertBefore(entry,document.querySelector('#learning-topics'));$('scene-stage').before(document.querySelector('.scene-method'));setupEyeEditor();syncExpandedViews();
   if(!preserve){renderer=new O.render.Renderer($('scene-canvas'));bindRenderer(renderer);if(resource)renderer.upload(resource);}
   if(resource)renderHud();if(lastResult){drawEye(shownEye());drawSpot(shownEye());updateReadings(lastResult);renderSurfaceFeedback(lastResult);}syncControls();decorate();
   learningUI?.mount();
   if(layout){
     if(comparison&&eyeCompare)renderComparison();
     if(experiment>=4)renderLens(store.state);
     app.querySelectorAll('details').forEach((e,i)=>{if(i<layout.details.length)e.open=layout.details[i];});
     for(const [selector,top] of layout.scroll)document.querySelector(selector).scrollTop=top;
     scrollTo(0,layout.y);if(layout.focus)$(layout.focus)?.focus({preventScroll:true});
     for(const draft of layout.drafts){const el=$(draft.id);if(el){el.value=draft.value;fieldError(el,draft.key);}}
     status(layout.status||(lastResult?.revision===store.revision?'ready':'compute'),layout.error);redrawScene();
   }else schedule();
   window.dispatchEvent(new Event('afterimage-settings-mount'));
   if(layout?.focus&&document.querySelector('[data-afterimage-settings][open]'))$(layout.focus)?.focus({preventScroll:true});
 }
 // Piecewise log ticks have a consistent, explicit non-linear distance mapping.
 const tickDistances=[.2,.25,.33,.5,1,2,5,10];
 const rulerTicks=()=>['nightRoad','astigmatism'].includes(scene.id)?[.2,.5,1,2,5,10,100,1000]:tickDistances;
 function rulerToDistance(t){const ticks=rulerTicks(),x=t*7,i=Math.min(6,Math.floor(x));return Math.exp(Math.log(ticks[i])*(1-(x-i))+Math.log(ticks[i+1])*(x-i));}
 function distanceToRuler(d){const ticks=rulerTicks();if(d<=ticks[0])return 0;if(d>=ticks[7])return 1;let i=0;while(ticks[i+1]<d)i++;return (i+(Math.log(d)-Math.log(ticks[i]))/(Math.log(ticks[i+1])-Math.log(ticks[i])))/7;}
 function status(key,error=false){
  if(!$('status'))return;if(error||key==='inputDraft'){++computeTicket;clearTimeout(timer);timer=null;if(previewEye){previewEye=null;if(lastResult){drawEye(lastResult);drawSpot(lastResult);updateReadings(lastResult);}}}
  if(!error)renderError=null;
  $('status').dataset.key=key;$('status').textContent=T(key);$('status').classList.toggle('error',error);
  if($('result-change')&&(error||['compute','inputDraft'].includes(key)))$('result-change').hidden=true;
  if(error||key==='compute'||key==='inputDraft')$('scene-hud').hidden=true;
  else $('scene-hud').hidden=comparison||store.state.targetMode==='nearTarget';
  if(key==='compute')sceneProgress(false,false);
  else if(error)sceneFailure(T('sceneUnavailable'));
  syncDisplayContext();
  if(key==='ready'&&displayContext().valid&&!comparison&&!view.original&&resource)lastAccepted=checkpoint();
  learningUI?.notify();
 }
 // Share AFTERIMAGE's existing UI keys, never its controller or save model.
 // The only identifier conversion is zh-CN (global) <-> zh (Optical Lab).
 const preferenceKeys={theme:'le9000-color-study',locale:'afterimage-language'};
 const preferenceStorage=()=>globalThis.AfterimagePreferences?.storage||globalThis.AfterimageNative?.preferences||localStorage;
 const pendingPreferences=new Set();
 function readPrefs(migrate=false){
   try{
     let theme=preferenceStorage().getItem(preferenceKeys.theme),locale=preferenceStorage().getItem(preferenceKeys.locale);
     if(migrate){
       let old;try{old=JSON.parse(localStorage.getItem('afterimage.optics.preferences.v1')||'{}');}catch{}
       // Valid global values win; a valid old module value only fills a gap.
       if(!['warm','graphite','black'].includes(theme)&&['warm','graphite','black'].includes(old?.theme)){theme=old.theme;try{preferenceStorage().setItem(preferenceKeys.theme,theme);}catch{}}
       if(!['zh-CN','en','ja'].includes(locale)&&['zh','en','ja'].includes(old?.locale)){locale=old.locale==='zh'?'zh-CN':old.locale;try{preferenceStorage().setItem(preferenceKeys.locale,locale);}catch{}}
     }
     return {theme:['warm','graphite','black'].includes(theme)?theme:'black',locale:locale==='en'||locale==='ja'?locale:'zh'};
   }catch{return null;}
 }
 function applyPrefs(p){
   if(!p)return;const themeChanged=p.theme!==view.theme,languageChanged=p.locale!==view.locale;
   view.theme=p.theme;view.locale=p.locale;
   if(languageChanged){O.locale.set(view.locale);renderShell(true);}
   else if(themeChanged){document.documentElement.dataset.theme=view.theme;$('theme').value=view.theme;if(lastResult){drawEye(shownEye());drawSpot(shownEye());if(experiment>=4)renderLens(store.state);}}
 }
 function syncPrefs(){const p=readPrefs();if(p){for(const key of pendingPreferences)p[key]=view[key];applyPrefs(p);}}
 function savePrefs(key){try{preferenceStorage().setItem(preferenceKeys[key],key==='locale'&&view.locale==='zh'?'zh-CN':view[key]);pendingPreferences.delete(key);}catch{pendingPreferences.add(key);$('storage-status').textContent=T('storage');}}
 function invalidate(){previewEye=null;epoch++;sceneTicket++;computeTicket++;clearTimeout(timer);timer=null;}
 function request(){invalidate();return {epoch,revision:store.revision};}
 const current=req=>req.epoch===epoch&&req.revision===store.revision;
 // Import replaces the learning document as well as the experiment. Ordinary
 // parameter undo and lesson return must retain notes and completed learning.
 function checkpoint(withLearning=false){return {state:D.clone(store.state),scene,resource,snapshots:{...store.snapshots},preset:view.preset,original:view.original,lesson:lensLesson,...(withLearning?{learning:learningUI.snapshot()}:{})};}
 function install(next){if(Object.hasOwn(next,'learning'))learningUI.setRecord(next.learning);lensLesson=next.lesson||null;store.set(next.state);scene=D.freeze(next.scene);resource=next.resource;store.snapshots={...next.snapshots};view.preset=next.preset;view.original=next.original;changedKeys=[];lastChange=null;resultReference=null;editGesture=null;renderShell();}
 function commit(next){invalidate();previousExperiment=checkpoint(Object.hasOwn(next,'learning'));if(resource)history.record(previousExperiment);install(next);}
 function undoExperiment(){const old=history.undo(checkpoint(Object.hasOwn(history.past.at(-1)||{},'learning')));if(!old)return;invalidate();previousExperiment=checkpoint();install(old);}
 function redoExperiment(){const next=history.redo(checkpoint(Object.hasOwn(history.future.at(-1)||{},'learning')));if(!next)return;invalidate();previousExperiment=checkpoint();install(next);}
 function recoverInput(){if(!lastAccepted)return;invalidate();if(D.key(store.state)!==D.key(lastAccepted.state)||resource!==lastAccepted.resource){commit(lastAccepted);}else{document.querySelectorAll('[aria-invalid="true"]').forEach(clearFieldError);syncControls(true);schedule();}}
 function displayContext(){
  const invalid=document.querySelector('[aria-invalid=true]'),statusEl=$('status');
  const error=statusEl?.classList.contains('error')?(invalid?.dataset.field?T(invalid.dataset.field)+' · ':'')+statusEl.textContent:invalid?.validationMessage||null;
  const paint=r=>r?{resource:r.resource,table:r.last?.[2]}:null;
  return O.displayContext.derive({state:store.state,scene,revision:store.revision,result:lastResult,eyeReceipt,
   resource:resource?displayedResource(store.state):null,frame:lastSceneResult,paint:paint(renderer),original:view.original,
   pair:comparison?comparisonData:null,eyes:eyeCompare,side:view.eye3d.side,pairReceipt,paints:{A:paint(renderer),B:paint(comparisonRenderer)},
   busy:statusEl?.dataset.key==='compute',draft:statusEl?.dataset.key==='inputDraft',error,renderError,
   change:!$('result-change')?.hidden?$('result-change')?.textContent:null});
 }
 function syncDisplayContext(){
  const c=displayContext(),pending=$('reading-status'),stage=$('scene-stage');
  if(pending){pending.hidden=c.eyeReady&&!previewEye;pending.textContent=previewEye?.revision===store.revision&&!c.error&&c.phase!=='draft'?previewCaption(previewEye):T(c.phase==='draft'?'displayDraft':c.error?'displayInvalid':'pendingResult');document.querySelector('.eye-panel').dataset.pending=String(!c.eyeReady);}
  if(stage){stage.dataset.quality=c.error||c.phase==='draft'?'invalid':c.sceneReady?'final':c.phase==='scene-preview'?'preview':'pending';if(c.sceneReady)delete stage.dataset.replacing;}
  if($('scene-progress')){const badge=$('scene-progress');badge.hidden=c.sceneReady;if(!c.error)badge.textContent=T(c.phase==='draft'?'displayDraft':c.phase==='scene-preview'?'displayPreview':c.eyeReady?'displayEyeReady':'sceneComputing');}
  if($('eye-side-context'))$('eye-side-context').textContent=(c.comparison?T('viewingSide')+' '+c.comparisonSide:T('viewingCurrent'))+' · '+T(c.traceModel);
  const boundary=document.querySelector('#eye3d-notes p:last-child'),projection=document.querySelectorAll('.eye-model-note p')[1];
  if(boundary)boundary.textContent=T(c.traceModel==='surfaces'?'surface3dBoundary':'view3dBoundary');
  if(projection)projection.textContent=T(c.traceModel==='surfaces'?'surfaceProjection':'projectionNote');
  if($('result-change')&&(!c.eyeReady||c.original||c.comparison))$('result-change').hidden=true;
  if($('surface-feedback'))$('surface-feedback').hidden=!c.eyeReady;
  if($('explain'))$('explain').hidden=!c.eyeReady||!!c.comparison;
  return c;
 }
 function learningContext(){return displayContext();}
 // Compare the portable experiment, not render receipts, preferences or camera
 // state. Checking only at departure avoids serialising image data on each frame.
 let departureBaseline=null,allowDeparture=false;
 let pendingOperations=0;
 const trackOperation=fn=>async function(...args){pendingOperations++;try{return await fn(...args);}finally{pendingOperations--;}};
 // Only async user operations that may replace/commit experiment data are
 // tracked. Render animation is not a storage transaction or a new state owner.
 loadScene=trackOperation(loadScene);importJSON=trackOperation(importJSON);importImage=trackOperation(importImage);
 restore=trackOperation(restore);capture=trackOperation(capture);factory=trackOperation(factory);
 prepareTask=trackOperation(prepareTask);lessonStep=trackOperation(lessonStep);
 compare=trackOperation(compare);compareCorrection=trackOperation(compareCorrection);comparePupils=trackOperation(comparePupils);compareLensSchemes=trackOperation(compareLensSchemes);
 O.departure=()=>({ready:departureBaseline!==null,busy:pendingOperations>0||!!globalThis.AfterimageNative?.preferences?.status().busy,dirty:hasUnsavedExperiment()||!!globalThis.AfterimageNative?.preferences?.status().dirty});
 function experimentKey(){const learning=learningUI.snapshot();delete learning.summary;return JSON.stringify({state:store.state,scene,snapshots:store.snapshots,learning});}
 function hasUnsavedExperiment(){return departureBaseline!==null&&(experimentKey()!==departureBaseline||!!document.querySelector('[aria-invalid="true"]')||$('status')?.dataset.key==='inputDraft');}
 function returnHome(){
   if(!home||pendingOperations){if(pendingOperations)status('compute');return;}
   if(globalThis.AfterimageNative){void globalThis.AfterimagePreferences.leave({url:home,replace:true});return;}
   if(!hasUnsavedExperiment()){location.replace(home);return;}
   dialog(`<h2>${esc(T('leaveExperiment'))}</h2><p>${esc(T('leaveExperimentNote'))}</p><p id="leave-export-note" role="status"></p><div class="tools"><button data-action="leave-export">${esc(T('export'))}</button><button data-action="leave-discard">${esc(T('leaveWithoutSaving'))}</button><button data-action="close" autofocus>${esc(T('keepExperiment'))}</button></div>`);
 }
 window.addEventListener('beforeunload',event=>{if(globalThis.AfterimagePreferences?.allowsUnload(event))return;if(pendingOperations||!allowDeparture&&hasUnsavedExperiment()||globalThis.AfterimageNative?.preferences?.status().busy||globalThis.AfterimageNative?.preferences?.status().dirty){event.preventDefault();event.returnValue='';}});
 document.addEventListener('keydown',event=>{if(pendingOperations&&(event.key==='F5'||(event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='r')){event.preventDefault();event.stopImmediatePropagation();}},true);
 function exportExperiment(){const summary=O.learning.summary(learningContext());const learning=learningUI.snapshot();delete learning.summary;if(summary)learning.summary=summary;download('Optics-Lab-experiment.json',O.files.pack({presetId:view.preset,model:O.data.models.id,version:O.data.models.version,state:store.state,scene,snapshots:store.snapshots,learning}));}
 async function prepareTask(state,distance=state.distanceM,sceneId='astigmatism'){const req=request();status('compute');try{const candidate=S.builtin(sceneId);if(sceneId==='astigmatism'){candidate.observation.distanceM=distance;candidate.targets.forEach(t=>t.distanceM=distance);}const r=await S.prepare(candidate);if(!await solveForAsync(effective(state),()=>current(req)))return false;commit({state,scene:r.scene,resource:r,snapshots:store.snapshots,preset:'',original:false});return true;}catch(e){if(current(req)){O.debug.lastError=e.message;status('badImport',true);}return false;}}
 function locateLearningControl(key){const eye=['eyeSphereD','eyeCylinderD','eyeAxisRad','pupilM'];let el;if(key==='distanceM'||key==='observation-distance'){closeEyeEditor(false);if(key==='observation-distance')revealScene();const details=$('observation-options');if(details)details.open=true;el=$(key==='observation-distance'?key:'distance');}else{openEyeEditor(key.startsWith('response')||['capacityMode','capacityD','age'].includes(key)?'response':eye.includes(key)||key.startsWith('struct')||key==='eyeModel'?'eye':'correction');el=$('f-'+key);}if(!el)return;for(let p=el.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;el.scrollIntoView({block:'nearest'});el.focus({preventScroll:true});el.classList.add('learning-focus');setTimeout(()=>el.classList.remove('learning-focus'),1800);}

 async function factory(){const req=request(),r=await S.prepare(S.builtin());if(!current(req))return false;learningUI?.abandon();commit({state:D.make({traceModel:'surfaces'}),scene:r.scene,resource:r,snapshots:{},preset:'emmetropia',original:false});return true;}
 function fieldError(el,key='fieldInvalid'){if(!el)return;const message=T(key);el.dataset.errorKey=key;el.setCustomValidity?.(message);el.setAttribute('aria-invalid','true');let note=document.getElementById(el.id+'-error');if(!note){note=document.createElement('small');note.id=el.id+'-error';note.className='field-error';el.insertAdjacentElement('afterend',note);el.setAttribute('aria-describedby',note.id);}note.textContent=message;status('invalid',true);$('status').textContent=message;sceneFailure(T('sceneRejected')+' '+message);learningUI?.notify();}
 function clearFieldError(el){el?.setCustomValidity?.('');el?.removeAttribute('aria-invalid');el?.removeAttribute('data-error-key');if(el?.id)document.getElementById(el.id+'-error')?.remove();el?.removeAttribute('aria-describedby');}
 function refreshControls(){const methodOpen=document.querySelector('.lens-method')?.open,open=controlOpen(),focused=document.activeElement?.id,scroll=$('eye-editor-controls')?.parentElement.scrollTop||0;$('eye-editor-controls').replaceChildren();$('controls').innerHTML=controls();mountEyeControls();controlDetails().forEach(e=>e.open=open[e.dataset.controlGroup]);if(methodOpen)document.querySelector('.lens-method').open=true;if(focused)$(focused)?.focus({preventScroll:true});$('eye-editor-controls').parentElement.scrollTop=scroll;}

 function syncControls(force=false){syncCorrectionStatus();document.querySelector('.ticks').innerHTML=rulerTicks().map(x=>`<span>${x} m</span>`).join('');syncEnvironment();syncPowerBounds();$('current-fixation').textContent=T('distanceM')+': '+(store.state.targetMode==='nearTarget'?(store.state.nearDistanceM*100).toFixed(1)+' cm':store.state.infinity?T('infinity'):+store.state.distanceM.toFixed(3)+' m');document.querySelectorAll('[data-field]').forEach(el=>{const k=el.dataset.field,v=fieldValue(k,store.state);if(el===document.activeElement&&!force)return;if(el.type==='checkbox')el.checked=v;else el.value=displayedValue(k,v);clearFieldError(el);});document.querySelectorAll('[data-range]').forEach(el=>el.value=fieldValue(el.dataset.range,store.state)*factor(el.dataset.range));$('distance').value=+store.state.distanceM.toFixed(3);$('infinity').checked=store.state.infinity;$('distance-ruler').value=distanceToRuler(store.state.distanceM);$('wear-correction').checked=store.state.corrected;$('correction-state').textContent=T(store.state.corrected?'correctionOn':'correctionOff');const near=store.state.targetMode==='nearTarget';$('target-mode').value=store.state.targetMode;$('near-distance').value=+(store.state.nearDistanceM*100).toFixed(2);$('near-width').value=+(store.state.nearWidthM*1000).toFixed(2);$('near-note').hidden=!near;$('scene-fixation').hidden=near;$('distance-ruler').hidden=near;document.querySelector('.ticks').hidden=near;const rulerNote=$('ruler-note');if(rulerNote)rulerNote.hidden=near;syncDistanceBehaviour();for(const id of ['distance','infinity','distance-ruler'])$(id).disabled=near;for(const id of ['near-distance','near-width'])$(id).disabled=!near;syncEyeMeta();for(const id of ['near-distance','near-width'])$(id).closest('label').hidden=!near;}
 function sceneMethod(s=store.state,sc=scene){return s.traceModel==='surfaces'&&s.targetMode!=='nearTarget'?(sc.projection.eyeField||'field'):'local';}
 function syncDistanceBehaviour(){
   $('scene-response').value=store.state.responseMode;$('scene-method').value=sceneMethod();$('scene-method').disabled=store.state.targetMode==='nearTarget'||store.state.traceModel!=='surfaces';$('scene-method-note').textContent=T(sceneMethod()==='local'?'localSceneNote':'fieldSceneNote');
   let note=$('distance-behaviour');if(!note){note=document.createElement('p');note.id='distance-behaviour';note.className='distance-behaviour';$('observation-options').append(note);}
   note.hidden=store.state.targetMode==='nearTarget';
   const key=store.state.responseMode==='auto'?'distanceAuto':store.state.responseMode==='relaxed'?'distanceRelaxed':'distanceManual';
   note.innerHTML=`<span>${esc(T(key))}</span>`;
   const response=$('response-settings');response.hidden=false;
   response.textContent=store.state.responseMode==='manual'?store.state.responseD.toFixed(2)+' D':T('settings');
   response.title=T('distanceResponseSettings');response.setAttribute('aria-label',T('distanceResponseSettings'));
   document.querySelector('.target-controls').hidden=store.state.targetMode!=='nearTarget';
 }
 function exitComparison(){eyeCompare=null;pairReceipt=null;if(comparison&&resource)renderer.upload(displayedResource(store.state));comparison=false;comparisonData=null;$('compare-canvas').hidden=true;$('scene-stage').dataset.comparison='false';$('scene-hud').hidden=store.state.targetMode==='nearTarget';$('diff').hidden=true;$('compare-labels').hidden=true;document.querySelectorAll('.comparison-context').forEach(e=>e.hidden=true);document.querySelector('.comparison-exit').hidden=true;syncComparisonControls();}
 function update(patch,presetId=view.preset){try{
   if($('lens-match-notice'))$('lens-match-notice').hidden=true;const old=store.state;if(Object.keys(patch).length===1&&Object.hasOwn(patch,'authority'))patch=P.defineEye(old,patch.authority);
   const next=P.normaliseResponse(D.make({...old,...patch}),patch);P.retinalPosition(next);
   // Compile before committing: a valid numeric prescription can still have
   // no surface over the selected material, curvature and lens cutout.
   if(next.traceModel==='surfaces'&&next.corrected)O.spectacle.compile(next);
   if(D.key(next)===D.key(old)){view.preset=presetId;syncControls();resumeScene();return true;}
   if(editGesture){if(!Object.hasOwn(editGesture,'resultReference'))editGesture.resultReference=lastResult?.revision===store.revision?lastResult:null;resultReference=editGesture.resultReference;}else if(lastResult?.revision===store.revision)resultReference=comparison?null:lastResult;
    previousExperiment=editGesture?.before||checkpoint();history.record(previousExperiment,editGesture||drag||null);lastChange={before:D.clone(editGesture?.before.state||old),after:D.clone(next)};
   invalidate();store.set(next);view.preset=presetId;changedKeys=Object.keys(patch).filter(k=>old[k]!==patch[k]);
   for(const k of Object.keys(patch))clearFieldError($('f-'+k));syncControls();
   if(Object.keys(patch).some(k=>old[k]!==next[k]&&['eyeModel','authority','responseMode','capacityMode','lensAuthority','mechanism','traceModel'].includes(k)))refreshControls();
   responseAdjustment=next.responseD!==old.responseD&&!Object.hasOwn(patch,'responseD')&&O.eyeModel.active(next)?{revision:store.revision}:null;exitComparison();schedule();return true;
 }catch(error){const k=Object.keys(patch)[0];syncControls(true);fieldError($('f-'+k)||document.activeElement,error.message==='eye:conversionRange'?'conversionRange':error.message==='geometry:radius'?'radiusInvalid':error.message.startsWith('geometry:')?'lensCombinationInvalid':O.locale.rows[error.message]?error.message:'fieldInvalid');if(k==='authority')$('f-authority').value=store.state.authority;return false;}}


 function effective(s){if(s.traceModel==='surfaces'||!s.corrected||s.lensAuthority!=='geometry')return s;const key='geometry/'+lensKey(s),l=lensCache.get(key)||bounded(lensCache,key,L.solve(s));let [a,b]=l.powersD;const sph=Math.max(a,b)-s.addD,cyl=-Math.abs(a-b);if(sph<-10||sph>8||cyl<-6)throw Error('geometry:prescriptionRange');return {...s,sphereD:sph,cylinderD:cyl,axisRad:a>=b?s.axisRad:P.axis(s.axisRad+Math.PI/2)};}
 const objectName=t=>T(t.id)===t.id?T('object')+' '+(scene.targets.indexOf(t)+1):T(t.id);
 function decorate(){
   const stage=document.querySelector('.eye-panel .panel-head');if(stage&&!$('layer')){stage.insertAdjacentHTML('beforeend',`<button class="view-size-toggle" data-action="expand-eye" aria-controls="eye-view"></button>`);document.querySelector('.view-tools').insertAdjacentHTML('beforeend',`<label>${T('layer')}<select id="layer">${options(['allLayers','cornea','aqueous','iris','crystalline','ciliary','vitreous','retina','sclera','correction'],view.layer)}</select></label>`);$('observation-options').insertAdjacentHTML('beforeend',`<small id="ruler-note" ${store.state.targetMode==='nearTarget'?'hidden':''}>${T('rulerNote')}</small>`);document.querySelector('#scene-stage').closest('.panel').querySelector('.panel-head').insertAdjacentHTML('beforeend',`<button class="view-size-toggle" data-action="expand-scene" aria-controls="scene-stage"></button>`);}
   syncExpandedViews();
   for(const k of ['sphereD','cylinderD'])for(const el of document.querySelectorAll(`[data-field="${k}"],[data-range="${k}"],[data-reset="${k}"]`))el.disabled=store.state.lensAuthority==='geometry';
 }
 function redrawScene(){
   // Layout-only actions need a new image only when its output dimensions change.
   // Let an in-flight optical update finish using the latest canvas bounds.
   if($('status')?.dataset.key==='compute'||(!comparison&&lastResult?.revision!==store.revision))return;
   const pair=comparisonData,revision=store.revision;
   for(const r of comparison?[renderer,comparisonRenderer]:[renderer]){
     if(!r?.last||!r.canvas.getBoundingClientRect().width)continue;const [width,height]=r.outputSize();
     if(r.canvas.width===width&&r.canvas.height===height)continue;
     const current=()=>store.revision===revision&&comparisonData===pair&&(r===renderer||r===comparisonRenderer);
     r.drawAsync(...r.last,current).then(()=>{if(current())learningUI?.drawZoom();}).catch(e=>{if(current()){O.debug.lastError=e.message;status('invalid',true);}});
   }
 }
 function displayedResource(s,base=resource){if(s.targetMode!=='nearTarget')return base;const key=s.nearDistanceM+'/'+s.nearWidthM;if(key!==nearKey){nearKey=key;nearResource=S.nearTarget(s);}return nearResource;}
 function bounded(cache,key,value){cache.set(key,value);if(cache.size>10)cache.delete(cache.keys().next().value);return value;}
 function solveFor(s){const key=D.opticalKey(s);let r=solveCache.get(key);if(!r)r=bounded(solveCache,key,P.solve(s));return {...r,input:D.clone(s),key:D.key(s)};}
 async function responseReady(s,current){if(s.responseMode==='auto'){await O.light.yieldTask();if(!current()||!await P.responseAsync(s,current))return false;}return current();}
 async function solveForAsync(s,current){if(!await responseReady(s,current))return null;return solveFor(s);}
 function tableSpec(s,r,base=resource,preview=false){const shown=displayedResource(s,base),samples=preview?33:s.targetMode==='nearTarget'?33:base.scene.render?.samples??33,bins=preview?9:41,projection={horizontalFovRad:shown.scene.projection.horizontalFovRad,aspect:shown.width/shown.height,eyeField:s.targetMode==='nearTarget'?'local':shown.scene.projection.eyeField||'field',sampling:'smooth',preview};return {samples,bins,projection,key:O.render.responseKey(s,r.responseD)+'/'+s.targetMode+'/'+bins+'/'+samples+'/'+JSON.stringify(projection)};}
 async function tableFor(s,r,base=resource,current=()=>true,preview=false){const spec=tableSpec(s,r,base,preview);let t=cache.get(spec.key);if(!t){t=await O.render.lutAsync(s,r.responseD,spec.bins,spec.samples,spec.projection,current);if(t&&preview)t.preview=true;if(t&&current()&&!preview){bounded(cache,spec.key,t);while(cache.size>3)cache.delete(cache.keys().next().value);}}return t;}
 function syncSurfaceControls(){const physical=store.state.traceModel==='surfaces';if($('lens-model-note'))$('lens-model-note').textContent=T(O.displayContext.modelKeys(store.state)[0]);for(const el of document.querySelectorAll('[data-field="gazeYM"],[data-range="gazeYM"],[data-reset="gazeYM"]')){el.disabled=physical;el.title=physical?T('modelSurfaceGaze'):'';}for(const k of ['fieldXRad','fieldYRad','wearXM','wearYM','tiltXRad','tiltYRad'])for(const el of document.querySelectorAll(`[data-field="${k}"],[data-range="${k}"],[data-reset="${k}"]`))el.disabled=!physical;const note=document.querySelector('#eye3d-notes p:last-child'),projection=document.querySelectorAll('.eye-model-note p')[1];if(note)note.textContent=T(physical?'surface3dBoundary':'view3dBoundary');if(projection)projection.textContent=T(physical?'surfaceProjection':'projectionNote');}
 function renderSurfaceFeedback(r){const el=$('surface-feedback');if(!el)return;el.closest('details').hidden=r.input.traceModel!=='surfaces';if(r.input.traceModel!=='surfaces')return;
   const shift=r.imageShiftRad.map(x=>(x*180/Math.PI).toFixed(3)+'°').join(' / '),fraction=(r.throughput*100).toFixed(1)+'%';
   const mm=v=>(Number.isFinite(v)?(v*1000).toFixed(2):'∞')+' mm',sf=r.eye.surfaces,lens=r.spectacle,crystal=[mm(sf[3].zM-sf[2].zM),O.eyeModel.active(r.input)?mm(sf[2].rxM)+' × '+mm(sf[2].ryM):mm(sf[2].rM),O.eyeModel.active(r.input)?mm(sf[3].rxM)+' × '+mm(sf[3].ryM):mm(sf[3].rM),sf[2].n2.toFixed(4)].join(' / '),dimensions=lens?[mm(lens.t),mm(lens.state.frontRadiusM),mm(1/lens.sf.cx),mm(1/lens.sf.cy),lens.n.toFixed(4)].join(' / '):null;
   el.innerHTML=`<p>${esc(T('imageShift'))}: <b>${shift}</b> · ${esc(T('transmitted'))}: <b>${fraction}</b></p>${dimensions?`<p>${esc(T('surfaceDimensions'))}<br><b>${dimensions}</b></p>`:''}<p>${esc(T('crystalDimensions'))}<br><b>${crystal}</b></p><p>${esc(T(r.input.corrected?'surfaceLensCause':'surfaceBare'))}</p><p>${esc(T('surfacePoseCause'))}</p><p>${esc(T(O.eyeModel.active(r.input)?'structuralBoundary':'surfaceEyeCause'))}</p><p>${esc(T('surfaceMixed'))}</p><p class="hint">${esc(T('rxDefinitionNote'))}</p><p class="hint">${esc(T('surfaceSceneNote'))} ${esc(T('surfaceFluxNote'))}</p>`;
 }
 const lensKey=s=>JSON.stringify(['sphereD','cylinderD','axisRad','addD','material','frontRadiusM','centreM','edgeM','frameWidthM','frameHeightM','frameShape','decentreXM','decentreYM','lensAuthority','backRadiusXM','backRadiusYM','conic'].map(k=>s[k]));

 function sceneProgress(preview=false,eyeReady=true){
   const stage=$('scene-stage');if(!stage)return;let badge=$('scene-progress');
   if(!badge){badge=document.createElement('span');badge.id='scene-progress';badge.setAttribute('role','status');stage.append(badge);}
   stage.dataset.quality=preview?'preview':'pending';if(preview)delete stage.dataset.replacing;badge.hidden=false;badge.textContent=T(preview?'sceneRefining':'sceneComputing');
   // The eye and numerical result are already exact; only the scene is pending.
   if(eyeReady){syncDisplayContext();learningUI?.notify();}
 }
 function sceneFailure(message){
   sceneProgress(false,false);const stage=$('scene-stage');if(!stage)return;
   stage.dataset.quality='invalid';$('scene-progress').textContent=message;
 }
 function resumeScene(){
   if($('status')?.dataset.key==='compute')return;
   const done=lastSceneResult;
   if(lastResult?.revision===store.revision&&done?.key===D.key(store.state)&&done.scene===scene&&!done.preview&&done.resource===displayedResource(store.state)&&done.table===renderer?.last?.[2]&&done.original===view.original)status('ready');
   else schedule();
 }
 const paintTurn=()=>document.hidden?O.light.yieldTask():new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
 function bindRenderer(r){r.onLost=()=>{++computeTicket;renderError='gpuLost';status('gpuLost',true);};r.onRestored=()=>{if(comparisonData)compare(comparisonData);else schedule();};}
 function previewCaption(r){return T('eyeInteractionPreview').replace('{value}',r.responseD.toFixed(2));}
 function drawInteractionPreview(s,revision){
   const cap=Math.min(s.capacityMode==='age'?P.capacity(s.age):s.capacityD,O.eyeModel.active(s)?O.eyeModel.limit(s):10);
   const held=Math.min(cap,Math.max(0,lastResult?.responseD||0));
   const r=P.solve({...s,responseMode:'manual',responseD:held});
   previewEye={...r,input:D.clone(s),revision,interactionPreview:true};
   // View-only: never accept this held-response preview into the result store,
   // history, exports or learning feedback. Exact auto response replaces it.
   drawEye(previewEye);drawSpot(previewEye);
   $('metrics').innerHTML=metric('rms',(r.rmsM*1e6).toFixed(2)+' μm')+metric('retinalError',((r.bestPlaneM-r.eye.axialM)*1000).toFixed(3)+' mm')+metric('response',held.toFixed(2)+' D')+metric('capacity',r.capacityD.toFixed(2)+' D');
   syncDisplayContext();
 }
 function sceneVisible(){return !document.querySelector('.scene-panel')?.hidden;}
 function deferHiddenScene(){if(sceneVisible())return false;sceneDeferred=true;status('ready');return true;}
 function schedule(){++computeTicket;status('compute');if(timer!==null)return;timer=setTimeout(async()=>{
   timer=null;const ticket=computeTicket,revision=store.revision,s=D.clone(store.state),base=resource,original=view.original,start=performance.now();
   const valid=()=>ticket===computeTicket&&revision===store.revision&&resource===base&&view.original===original;
   if(!resource)return;try{
     const physical=effective(s);
     if(s.responseMode==='auto'){drawInteractionPreview(physical,revision);await paintTurn();if(!valid())return;if(!await P.responseAsync(physical,valid)||!valid())return;}
     const r=solveFor(physical);if(!valid())return;
     previewEye=null;store.accept(revision,r);lastResult=store.result;eyeReceipt={result:lastResult,key:D.key(s)};drawEye(lastResult);drawSpot(lastResult);updateReadings(lastResult);renderSurfaceFeedback(lastResult);decorate();sceneProgress();
     // Give the exact eye result a paint before starting the much larger scene job.
     await paintTurn();if(!valid())return;
     if(r.demandD===null){const key=D.opticalKey({...physical,responseMode:'auto',capacityMode:'manual',capacityD:10,age:25});if(!demandCache.has(key)){const demand=await P.requiredAccommodationAsync(physical,valid);if(demand===null||!valid())return;bounded(demandCache,key,demand);}drawEyeFacts(lastResult);}
     if(deferHiddenScene())return;sceneDeferred=false;
     const shown=displayedResource(s);if(renderer.resource!==shown)renderer.upload(shown);
     let table;if(view.original){table={bins:2,samples:1,values:new Float32Array(4),original:true};}
     else{
       table=cache.get(tableSpec(physical,r).key);
       if(!table&&physical.traceModel==='surfaces'&&s.targetMode!=='nearTarget'){
         const preview=await tableFor(physical,r,resource,valid,true);if(!preview||!valid())return;
         if(!await renderer.drawAsync(physical,r,preview,valid)||!valid())return;lastSceneResult={key:D.key(s),scene,resource:shown,table:preview,original:false,preview:true};sceneProgress(true);
         await paintTurn();if(!valid())return;
         // Coalesce dragging into the newest request; never queue obsolete refinements.
         await new Promise(resolve=>setTimeout(resolve,100));if(!valid())return;if(deferHiddenScene())return;
       }
       if(!table)table=await tableFor(physical,r,resource,valid);
     }
     if(!table||!valid())return;
     if(!await renderer.drawAsync(view.original?{...physical,corrected:false}:physical,r,table,valid)||!valid())return;
     lastSceneResult={key:D.key(s),scene,resource:shown,table,original:view.original,preview:false};lastTable=table;renderHud();const validLens=experiment<4||renderLens(s)||!s.corrected;status(validLens?'ready':'invalid',!validLens);if(validLens)O.debug.lastError=null;if(validLens){const notes=[T('ready')];if(renderer.mode==='cpu')notes.push(T(view.original?'cpuOriginal':'cpuOptical'));if(table.invalidCount)notes.push(T('fieldUnsupported'));$('status').textContent=notes.join(' · ');}timing.push(performance.now()-start);if(timing.length>100)timing.shift();
   }catch(e){if(!valid())return;previewEye=null;if(lastResult){drawEye(lastResult);drawSpot(lastResult);updateReadings(lastResult);}renderError=eyeReceipt?.key===D.key(s)?e.message:null;status('invalid',true);$('status').textContent=T(O.locale.rows[e.message]?e.message:store.state.traceModel==='surfaces'?'surfaceFailed':'invalid');O.debug.lastError=e.message;sceneFailure($('status').textContent);syncDisplayContext();learningUI?.notify();}
 },0);}
 async function loadScene(candidate){const req=request();$('scene-stage').dataset.replacing='true';status('compute');try{const r=await S.prepare(candidate);if(!current(req))return false;invalidate();previousExperiment=checkpoint();if(resource)history.record(previousExperiment);exitComparison();scene=r.scene;resource=r;renderer?.upload(displayedResource(store.state,r));$('scene-kind').value=scene.id==='custom'?'':scene.id;syncSceneDialog();syncControls();schedule();return true;}catch(e){if(current(req)){$('scene-kind').value=scene.id==='custom'?'':scene.id;status('badImport',true);O.debug.lastError=e.message;}return false;}}

 function syncEnvironment(){
   const area=$('environment-controls');if(!area)return;
   const special=['nightRoad','astigmatism'].includes(scene.id),near=store.state.targetMode==='nearTarget';
   area.hidden=near;
   area.innerHTML=`<p class="environment-note">${T(scene.id==='nightRoad'?'nightObservation':scene.id==='astigmatism'?'astigObservation':'dayObservation')}</p>${special?`<div class="tools"><button data-action="compare-pupils">${T('comparePupils')}</button>${scene.id==='astigmatism'?`<label>${T('chartPlane')} <input id="observation-distance" type="number" min=".2" max="1000" step="any" value="${scene.observation.distanceM}"> m</label><label>${T('chartPolarity')} <select id="observation-polarity">${options(['dark','light'],scene.observation.polarity)}</select></label>`:''}</div>`:''}`;
 }
 async function comparePupils(){
   const revision=store.revision,ticket=++computeTicket,s=effective(store.state);clearTimeout(timer);timer=null;status('compute');if(!await responseReady(s,()=>revision===store.revision&&ticket===computeTicket))return;const responseD=P.response(s).responseD,hash=await S.hashScene(scene);
   if(revision!==store.revision||ticket!==computeTicket)return;
   const snap=pupilM=>({state:{...s,pupilM,responseMode:'manual',responseD},scene:D.clone(scene),projection:D.clone(scene.projection),sceneHash:hash});
   await compare({a:snap(.002),b:snap(.005),kind:'pupil'});
 }
 function syncSceneDialog(){if(!$('dialog').open||!$('depth-mode'))return;for(const [id,value] of Object.entries({'depth-mode':scene.depth.mode,'depth-direction':scene.depth.direction,'depth-encoding':scene.depth.encoding,'depth-near':scene.depth.nearM,'depth-far':scene.depth.farM}))$(id).value=value;for(const el of document.querySelectorAll('[data-object-distance]')){const target=scene.targets.find(t=>t.id===el.dataset.objectDistance);if(target){el.value=+target.distanceM.toFixed(6);el.disabled=!!scene.depth.image;clearFieldError(el);}}}

 function renderHud(){const hud=$('scene-hud'),stage=$('scene-stage');if(!hud||!resource)return;stage.dataset.environment=scene.id;const fit=S.fitUV(0,0,stage.clientWidth,stage.clientHeight,resource.width,resource.height),focused=hud.contains(document.activeElement)?document.activeElement.dataset.target:null;hud.hidden=comparison||store.state.targetMode==='nearTarget';hud.innerHTML=(store.state.targetMode==='nearTarget'?[]:scene.targets).map(t=>{const selected=scene.id!=='astigmatism'&&Math.abs(store.state.distanceM-t.distanceM)<.005&&!store.state.infinity,label=objectName(t)+' · '+(+t.distanceM.toFixed(3))+' m';return `<button data-target="${esc(t.id)}" aria-label="${esc(label)}" aria-pressed="${selected}" class="scene-target ${selected?'selected':''} ${t.uv[0]>.65?'label-left':''} ${t.uv[1]>.72?'label-above':''}" style="left:${fit.left+t.uv[0]*fit.width}px;top:${fit.top+t.uv[1]*fit.height}px"><span class="target-label" aria-hidden="true">${esc(label)}</span></button>`;}).join('');if(focused)[...hud.children].find(b=>b.dataset.target===focused)?.focus({preventScroll:true});}
 // Presentation only: every refracting surface and ray comes from the accepted
 // result. The outer envelope is schematic; it is never fed back into optics.
 const eyePath=points=>'M'+points.map(p=>p.map(v=>v.toFixed(3)).join(',')).join('L');
 function eyeRays(r,project){
   if(view.allRays)return r.rays;
   // Select both sides of the existing sampled bundle, without mirroring or
   // inventing rays (a cylinder or a zoned correction need not be symmetric).
   const sorted=r.rays.slice().sort((a,b)=>project(a[1])-project(b[1]));
   const lo=project(sorted[0][1]),hi=project(sorted.at(-1)[1]),chosen=new Set();
   for(let i=0;i<7;i++){
     const target=lo+(hi-lo)*i/6;
     chosen.add(sorted.reduce((a,b)=>Math.abs(project(a[1])-target)<=Math.abs(project(b[1])-target)?a:b));
   }
   return [...chosen];
 }
 function selectEyeLayer(layer){view.layer=layer;if($('layer'))$('layer').value=layer;if(lastResult)drawEye(lastResult);}
 // All dimensions below are metres in the same frame as the accepted optical
 // surfaces. This is a reference anatomical illustration, not another solver.
 // Navarro vertices/curves: model registry. Reference corneal diameter 11 mm,
 // globe diameter ~24 mm: AAO EyeWiki, Eye in Numbers. Lens radius 4.9 mm and
 // iris 0.6 mm before the lens: MathWorks schematic-eye construction.
 // Wall thickness, peripheral closure and support contours are schematic.
 const eyeGeometry=O.eyeGeometry;
 function shownEye(){return comparison&&eyeCompare?eyeCompare[view.eye3d.side]:previewEye?.revision===store.revision?previewEye:lastResult;}
 function failEye3D(){eye3d?.dispose();eye3d=null;view.eyeMode='2d';syncEye3D(shownEye());$('eye3d-failure').hidden=false;$('eye3d-failure').textContent=T('view3dFailed');}
 function syncEye3D(r){
   const host=$('eye3d-host');if(!host)return;const on=view.eyeMode==='3d';host.hidden=!on;$('eye-view').toggleAttribute('hidden',on);document.querySelector('.eye-panel').dataset.eyeMode=view.eyeMode;
   const stage=host.parentElement,bar=document.querySelector('.eye-mode-tools');if(bar.nextElementSibling!==stage){stage.before(bar);stage.after($('eye3d-controls'),$('eye3d-notes'),$('eye3d-failure'));}
   let cameras=$('eye3d-cameras');if(!cameras){cameras=document.createElement('span');cameras.id='eye3d-cameras';cameras.className='eye-camera-presets';cameras.append(...document.querySelectorAll('[data-eye-camera]'));bar.append(cameras);}cameras.hidden=!on;
   if(!$('eye3d-presentation')){const note=document.createElement('p');note.id='eye3d-presentation';note.textContent=T('view3dPresentation');$('eye3d-notes').append(note);}
   for(const id of ['eye3d-controls','eye3d-notes'])$(id).hidden=!on;
   for(const id of ['zoom','slice','eye-reference'])$(id).closest('label').hidden=on;
   $('axial-ruler').toggleAttribute('hidden',on);$('eye-side-buttons').hidden=!comparison;
   const context=displayContext();$('eye-side-context').textContent=(comparison?T('viewingSide')+' '+view.eye3d.side:T('viewingCurrent'))+' · '+T(context.traceModel);
   document.querySelectorAll('[data-eye-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.eyeMode===view.eyeMode)));
   document.querySelectorAll('[data-eye-side]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.eyeSide===view.eye3d.side)));
   if(!on){eye3d?.dispose();eye3d=null;return;}
   if(!r)return;
   try{if(!eye3d)eye3d=new O.EyeView3D(host,{state:view.eye3d,onSelect:part=>selectEyeLayer(view.layer===part?'allLayers':part),onFailure:failEye3D});
     eye3d.update(r,{rays:view.rays,allRays:view.allRays,surfaces:view.surfaces,labels:view.labels,surfaceLabels:view.surfaceLabels,markers:view.opticalMarkers,layer:view.layer,side:comparison?view.eye3d.side:'current',correctedEnvelope:comparison&&eyeCompare?eyeCompare.A.input.corrected||eyeCompare.B.input.corrected:r.input.corrected});
   }catch(e){O.debug.lastError=e.message;failEye3D();}
 }
 function selectEyeMode(mode){view.eyeMode=mode==='3d'?'3d':'2d';$('eye3d-failure').hidden=true;syncEye3D(shownEye());if(view.eyeMode==='2d'&&shownEye())drawEye(shownEye());}
 function drawEye(r){
   if(comparison&&eyeCompare)r=eyeCompare[view.eye3d.side];else if(previewEye?.revision===store.revision)r=previewEye;
   const svg=$('eye-view');if(!svg)return;
   const focused=document.activeElement?.closest('[data-eye-part]')?.dataset.eyePart;
   const s=r.input,sf=r.eye.surfaces,axial=r.eye.axialM,vertex=s.corrected?s.vertexM:0;
   // Fixed limits across eye presets preserve visible axial-length differences.
   // Only adding/removing the external lens changes the fitting envelope.
   const section=r.spectacle?O.spectacle.section(r.spectacle,view.slice*Math.PI/180):null,lensPoints=section?[...section.front,...section.back]:[];
   const zmin=s.corrected?Math.min(-.030,...lensPoints.map(p=>p[2]-.002)):-.006,zmax=.032;
   const vertical=Math.max(.013,...lensPoints.map(p=>Math.abs(p[0]*Math.cos(view.slice*Math.PI/180)+p[1]*Math.sin(view.slice*Math.PI/180))));
   const scale=Math.min(8500,384/(zmax-zmin),105/vertical)*view.zoom,ox=220-scale*(zmin+zmax)/2,oy=140;
   const xy=(z,y)=>[ox+z*scale,oy-y*scale];
   const co=Math.cos(view.slice*Math.PI/180),si=Math.sin(view.slice*Math.PI/180),project=p=>p[0]*co+p[1]*si;
   const rays=eyeRays(r,project),parts=[],g=O.eyeGeometry(r,view.slice*Math.PI/180),physicalPath=ps=>eyePath(ps.map(p=>xy(...p)));
   const surface=(index,extent=.0045)=>Array.from({length:65},(_,i)=>{
     const y=(i/64*2-1)*extent,f=sf[index];return xy(f.zM+P.surfaceSag(f,co*y,si*y),y);
   });
   const labelFor=name=>T(name==='retina'?'retinaStructure':name);
   const group=(name,body,extra='')=>`<g class="eye-part ${view.layer===name?'chosen':view.layer==='allLayers'?'':'dimmed'}" data-eye-part="${name}" role="button" tabindex="${extra.includes('data-eye-label')?'-1':'0'}" aria-label="${esc(labelFor(name))}" aria-pressed="${view.layer===name}" ${extra}>${body}</g>`;
   const region=(name,d,colour)=>group(name,`<path d="${d}" fill="var(--${colour})" fill-opacity=".28" stroke="var(--${colour})" stroke-width="1.2"/>${name==='cornea'?`<path class="eye-hit" d="${d}"/>`:''}`);
   parts.push(`<defs><clipPath id="eye-clip"><rect x="8" y="30" width="424" height="220"/></clipPath></defs>`);
   parts.push(`<g clip-path="url(#eye-clip)">`);
   if(view.surfaces){
     parts.push(group('sclera',`<path class="eye-envelope" d="${physicalPath([...g.outerArc,...g.innerArc.slice().reverse()])}Z" fill="var(--eye-wall)" fill-opacity=".3" stroke="var(--line)" stroke-width="1.2"/>`));
     parts.push(region('aqueous',physicalPath(g.aqueous)+'Z','eye-aqueous'));
     parts.push(region('vitreous',physicalPath(g.vitreous)+'Z','eye-vitreous'));
     parts.push(region('cornea',physicalPath(g.cornea)+'Z','eye-cornea'));
     parts.push(region('crystalline',physicalPath(g.lens)+'Z','eye-lens'));
     parts.push(group('ciliary',`<path d="${physicalPath(g.ciliaryTop)}Z ${physicalPath(g.ciliaryBottom)}Z" fill="var(--eye-iris)" fill-opacity=".4" stroke="var(--eye-iris)"/>${g.zonules.map(ps=>`<path class="eye-zonule" d="${physicalPath(ps)}"/>`).join('')}`));
     parts.push(group('iris',`<path class="eye-iris" d="${physicalPath(g.irisTop)} ${physicalPath(g.irisBottom)}"/><path class="eye-hit" d="${physicalPath(g.irisTop)} ${physicalPath(g.irisBottom)}"/>`));
     parts.push(group('retina',`<path class="eye-retina-tissue" d="${physicalPath(g.retina)}"/><path class="eye-hit" d="${physicalPath(g.retina)}"/>`));
   }
   parts.push(`<path d="${eyePath([xy(zmin,0),xy(zmax,0)])}" stroke="var(--line)" stroke-dasharray="2 5"/>`);
   const aperture=s.pupilM/2;
   if(view.opticalMarkers)parts.push(`<path class="entrance-aperture" d="${eyePath([xy(0,-aperture),xy(0,aperture)])}" stroke="var(--cyan)" stroke-width="2" stroke-dasharray="2 3"><title>${esc(T('entranceAperture'))}: ${(s.pupilM*1000).toFixed(1)} mm</title></path>`);
   if(view.rays)for(const ray of rays){
     const first=ray[1],h=project(first),incoming=P.fixation(s).infinity?0:h/(P.fixation(s).distanceM-vertex);
     // Before the correcting sheet use the incident direction, not its
     // refracted continuation. For a naked eye this reaches the corneal plane.
     const start=r.input.traceModel==='surfaces'?xy(zmin,project(ray[0])+(zmin-ray[0][2])*(project(first)-project(ray[0]))/(first[2]-ray[0][2])):xy(zmin,h+incoming*(zmin-first[2]));
     const actual=[first,...ray.slice(2)];
     parts.push(`<path class="eye-ray incident" d="${eyePath([start,xy(first[2],h)])}"/><path class="eye-ray transmitted" d="${eyePath(actual.map(p=>xy(p[2],project(p))))}"/>`);
     // Beyond the retina is only a geometric continuation, so it is dashed.
     if(r.bestPlaneM>axial){const a=ray.at(-2),b=ray.at(-1),hEnd=project(b)+(r.bestPlaneM-axial)*(project(b)-project(a))/(b[2]-a[2]);parts.push(`<path class="eye-ray extension" d="${eyePath([xy(axial,project(b)),xy(r.bestPlaneM,hEnd)])}"/>`);}
   }
   if(view.opticalMarkers)parts.push(`<path class="eye-retina calculation-plane" d="${eyePath([xy(axial,-.007),xy(axial,.007)])}" stroke-dasharray="5 4"><title>${esc(T('retina'))}</title></path>`);
   if(s.corrected){const x=xy(-vertex,0)[0],d=section?eyePath([...section.front,...section.back.slice().reverse()].map(p=>xy(p[2],project(p))))+'Z':`M${x},90 Q${x-9},140 ${x},190 Q${x+9},140 ${x},90`;parts.push(group('correction',`<path d="${d}" stroke="var(--optical)" fill="var(--eye-aqueous)" fill-opacity=".4"/><title>${esc(T('dragCorrection'))}</title>`,'id="vertex-handle"'));}
    const focusHeight=project([...(r.centroidM||[0,0]).map((v,i)=>v+(r.bestPlaneM-axial)*(r.meanSlope?.[i]||0)),r.bestPlaneM]),focus=xy(r.bestPlaneM,focusHeight);parts.push(`<path class="eye-best-plane" d="${eyePath([xy(r.bestPlaneM,focusHeight-.003),xy(r.bestPlaneM,focusHeight+.003)])}"/><circle cx="${focus[0]}" cy="${focus[1]}" r="3" fill="var(--cyan)"/>`);
    if(P.spotDirections(r).defined)P.spotDirections(r).planesM.forEach((z,i)=>{if(Number.isFinite(z))parts.push(`<path class="eye-meridian-focus ${i?'second':''}" d="${eyePath([xy(z,-.004),xy(z,.004)])}"/>`);});parts.push('</g>');
   if(view.labels){
     const labels=view.surfaceLabels?
       sf.map((f,i)=>({key:f.id,part:i<2?'cornea':'crystalline',p:surface(i,g.centralRadius).at(-1),x:i<2?18:422,y:18+i%2*18,anchor:i<2?'start':'end'})):
       [{key:'cornea',p:surface(0).at(-1),x:18,y:24,anchor:'start'},{key:'crystalline',p:xy(...g.equator),x:208,y:24,anchor:'middle'},{key:'retinaStructure',part:'retina',p:xy(...g.inner.at(Math.PI/6)),x:422,y:24,anchor:'end'},{key:'aqueous',p:xy((sf[1].zM+sf[2].zM)/2,-.0025),x:85,y:258,anchor:'middle'},{key:'vitreous',p:xy(axial*.65,-.006),x:280,y:258,anchor:'middle'}];
     if(s.corrected)labels.push({key:'correction',p:xy(-vertex,-.005),x:18,y:222,anchor:'start'});
     for(const l of labels){const endY=l.y<140?l.y+6:l.y-13;parts.push(group(l.part||l.key,`<path d="M${l.p}L${l.x},${endY}" stroke="var(--line)" fill="none"/><text x="${l.x}" y="${l.y}" text-anchor="${l.anchor}">${esc(T(l.key))}</text>`,'data-eye-label="true"'));}
   }
   if(view.opticalMarkers){
     // Reuse the plotted coordinates: annotations must never move a plane to fit a label.
     const guides=[
       {key:'guideAxis',points:[xy(zmin,0),xy(zmax,0)],x:10,y:173},
       {key:'guidePupil',points:[xy(0,-aperture),xy(0,aperture)],x:10,y:85},
       {key:'guideRetinalPlane',points:[xy(axial,-.007),xy(axial,.007)],x:310,y:47},
       {key:'guideBestPlane',points:[xy(r.bestPlaneM,focusHeight-.003),xy(r.bestPlaneM,focusHeight+.003)],x:310,y:87}
     ];
     if(P.spotDirections(r).defined)P.spotDirections(r).planesM.forEach((z,i)=>{
       if(Number.isFinite(z))guides.push({key:'guideFocal'+(i+1),points:[xy(z,-.004),xy(z,.004)],x:310,y:177+i*40});
     });
     parts.push('<g class="eye2d-guides">');
     for(const l of guides){
       const [a,b]=l.points,horizontal=l.key==='guideAxis';
       const lo=Math.max(horizontal?8:30,Math.min(...l.points.map(p=>p[horizontal?0:1]))),hi=Math.min(horizontal?432:250,Math.max(...l.points.map(p=>p[horizontal?0:1])));
       if(hi<lo||(horizontal?(a[1]<30||a[1]>250):(a[0]<8||a[0]>432)))continue;
       const target=horizontal?[lo+(hi-lo)*.12,a[1]]:[a[0],l.y<140?lo:hi],end=[l.x===10?l.x+118:l.x,l.y+15],d=eyePath([a,b]),leader=eyePath([target,end]);
       parts.push(`<g data-guide="${l.key}" aria-label="${esc(T(l.key))}"><g clip-path="url(#eye-clip)"><path class="guide-halo" d="${d}"/><path class="guide-stroke" d="${d}"/></g><path class="guide-halo guide-leader" d="${leader}"/><path class="guide-stroke guide-leader" d="${leader}"/><circle cx="${target[0]}" cy="${target[1]}" r="2"/><foreignObject x="${l.x}" y="${l.y}" width="118" height="36"><div xmlns="http://www.w3.org/1999/xhtml" class="eye2d-guide-label">${esc(T(l.key))}</div></foreignObject></g>`);
     }
     parts.push('</g>');
   }
   svg.innerHTML=parts.join('');svg.dataset.scale=scale;svg.dataset.origin=ox;svg.dataset.axial=axial;svg.dataset.rays=view.rays?rays.length:0;
   if(focused)svg.querySelector(`[data-eye-part="${focused}"]`)?.focus({preventScroll:true});
   drawEyeInspector(r);drawFocus(r,rays,project);syncEye3D(r);
 }
 function drawEyeInspector(r){
   const el=$('eye-inspector');if(!el)return;
   const sf=r.eye.surfaces,s=r.input,mm=n=>(n*1000).toFixed(2)+' mm',layer=view.layer;
   const values={cornea:`${mm(sf[1].zM-sf[0].zM)} · n ${sf[0].n2.toFixed(3)}`,aqueous:`${mm(sf[2].zM-sf[1].zM)} · n ${sf[1].n2.toFixed(4)}`,crystalline:`${mm(sf[3].zM-sf[2].zM)} · ${r.responseD.toFixed(2)} D`,vitreous:`${mm(r.eye.axialM-sf[3].zM)} · n ${r.eye.nRetina.toFixed(3)}`,retina:`${T('axialM')} ${mm(r.eye.axialM)}`,iris:T('anatomicalGuide'),ciliary:T('anatomicalGuide'),sclera:T('anatomicalGuide'),correction:s.corrected?`${T('vertexM')} ${mm(s.vertexM)}`:T('correctionOff')};
   drawEyeFacts(r);el.innerHTML=layer==='allLayers'?`<p>${esc(T('eyeExplore'))}</p>`:`<strong>${esc(T(layer==='retina'?'retinaStructure':layer))}</strong><span>${esc(values[layer])}</span><p>${esc(T(layer==='correction'&&s.traceModel==='surfaces'?'surfaceLensCause':'inspect-'+layer))}</p>`;
   if($('eye-guide-key'))$('eye-guide-key').hidden=!view.opticalMarkers;
   $('eye-values').innerHTML=[['axialM',mm(r.eye.axialM)],['response',r.responseD.toFixed(2)+' D'],['pupilM',mm(s.pupilM)]].map(([key,v])=>`<span>${esc(T(key))}<b>${v}</b></span>`).join('');
 }
 function drawFocus(r,rays,project){
   const svg=$('focus-view');if(!svg)return;
   const retina=r.eye.axialM,focus=r.bestPlaneM,delta=focus-retina;
   // Independent axes are explicit. Never enlarge the numerical defocus or
   // quietly move the retina to make an otherwise tiny difference visible.
   const directions=P.spotDirections(r),astig=directions.defined,principal=astig?directions.planesM:[],positions=[retina,focus,...principal],lo=Math.min(...positions),hi=Math.max(...positions);
   const span=Math.max(.0002,(hi-lo)*1.65),mid=(hi+lo)/2,z0=mid-span/2,z1=mid+span/2;
   const heightAt=(ray,z)=>{const a=ray.at(-2),b=ray.at(-1),centre=r.input.traceModel==='surfaces'?project(r.centroidM.map((v,i)=>v+(z-retina)*r.meanSlope[i])):0;return project(a)+(z-a[2])*(project(b)-project(a))/(b[2]-a[2])-centre;};
   const extent=Math.max(.00001,...rays.flatMap(ray=>[Math.abs(heightAt(ray,z0)),Math.abs(heightAt(ray,z1))]));
   const x=z=>28+(z-z0)/span*384,y=h=>76-h/extent*34;
   const parts=[`<defs><clipPath id="focus-clip"><rect x="28" y="37" width="384" height="78"/></clipPath></defs><path d="M28,76H412" stroke="var(--line)" stroke-dasharray="2 5"/><g clip-path="url(#focus-clip)">`];
   if(view.rays)for(const ray of rays){
     const stop=Math.min(z1,retina);
     if(stop>z0)parts.push(`<path class="eye-ray transmitted" d="${eyePath([[x(z0),y(heightAt(ray,z0))],[x(stop),y(heightAt(ray,stop))]])}"/>`);
     if(z1>retina){const start=Math.max(z0,retina);parts.push(`<path class="eye-ray extension" d="${eyePath([[x(start),y(heightAt(ray,start))],[x(z1),y(heightAt(ray,z1))]])}"/>`);}
   }
   parts.push(`</g><path class="eye-retina" d="M${x(retina)},37V115"/><path class="eye-best-plane" d="M${x(focus)},37V115"/><path d="M${x(retina)},123V129H${x(focus)}V123" stroke="var(--ink)" fill="none"/><text x="220" y="148" text-anchor="middle">Δz ${delta>=0?'+':''}${(delta*1000).toFixed(3)} mm</text>`);
   for(let i=0;i<3;i++){const z=z0+span*i/2,offset=(z-retina)*1000;parts.push(`<path d="M${x(z)},24V30" stroke="var(--line)"/><text x="${x(z)}" y="18" text-anchor="${i===0?'start':i===2?'end':'middle'}">${offset>=0?'+':''}${offset.toFixed(3)} mm</text>`);}
   if(astig)directions.planesM.forEach((z,i)=>{if(Number.isFinite(z))parts.push(`<path class="eye-meridian-focus ${i?'second':''}" data-focus="${i}" d="M${x(z)},37V115"><title>${esc(T('principalFocus'+(i+1)))}: ${(z*1000).toFixed(3)} mm</title></path>`);});
   document.querySelectorAll('.principal-key').forEach(e=>e.remove());if(astig)document.querySelector('.focus-legend').insertAdjacentHTML('beforeend',directions.planesM.map((z,i)=>`<span class="principal-key ${i?'second':''}">${T('principalFocus'+(i+1))}: ${z===null?'—':(z*1000).toFixed(3)+' mm'}</span>`).join(''));
   document.querySelector('.meridian-tools')?.remove();if(astig)svg.insertAdjacentHTML('afterend',`<div class="meridian-tools">${[0,1].map(i=>`<button data-meridian="${i}">${T('meridianView')} ${i+1} · ${((directions.angleRad*180/Math.PI+i*90+180)%180).toFixed(1)}°</button>`).join('')}</div>`);
   svg.innerHTML=parts.join('');svg.dataset.delta=delta;svg.dataset.span=span;svg.dataset.extent=extent;
   $('focus-scale').textContent=T('focusAxes')+` ${(span*1000).toFixed(3)} mm × ±${(extent*1e6).toFixed(1)} μm. `+T('focusContinuation')+' '+T(astig?'focusDirectionsNote':'focusRoundShort')+(r.input.traceModel==='surfaces'?' '+T('surfaceFocusCentre'):'');
   $('focus-scale').title=T('focusRoundNote');
 }
 function spotRadius(r){return Math.max(0,...r.points.filter(p=>p.weight>0).map(p=>Math.hypot(p.xM,p.yM)));}
 function requiredSpotRadius(r){return comparison&&eyeCompare?Math.max(spotRadius(eyeCompare.A),spotRadius(eyeCompare.B)):spotRadius(r);}
 function changeSpotScale(target){
   if(target===spotScale.target&&(spotScale.frame||spotScale.extent===target))return;
   spotScale.from=spotScale.extent;spotScale.target=target;spotScale.start=performance.now();
   cancelAnimationFrame(spotScale.frame);
   if(matchMedia('(prefers-reduced-motion: reduce)').matches){spotScale.extent=target;spotScale.frame=0;return;}
   const step=now=>{const t=Math.min(1,(now-spotScale.start)/180),ease=t*t*(3-2*t);spotScale.extent=spotScale.from+(spotScale.target-spotScale.from)*ease;spotScale.frame=t<1?requestAnimationFrame(step):0;if(t===1)spotScale.extent=spotScale.target;if(shownEye())drawSpot(shownEye());};
   spotScale.frame=requestAnimationFrame(step);
 }
 function drawSpot(r){
   if(comparison&&eyeCompare)r=eyeCompare[view.eye3d.side];else if(previewEye?.revision===store.revision)r=previewEye;
   const c=$('spot');if(!c||!r)return;const ratio=devicePixelRatio||1,w=c.clientWidth||250,h=c.clientHeight||150;c.width=w*ratio;c.height=h*ratio;
   const g=c.getContext('2d');g.scale(ratio,ratio);const style=getComputedStyle(document.documentElement),ink=style.getPropertyValue('--ink'),ray=style.getPropertyValue('--optical');g.clearRect(0,0,w,h);
   // Keep a fixed physical scale until the full spot no longer fits; label any
   // enlargement of the scale explicitly instead of normalising every blur.
   const weightedPoints=r.points.filter(p=>p.weight>0),maxWeight=Math.max(...weightedPoints.map(p=>p.weight));
   const maxRadius=requiredSpotRadius(r);if(maxRadius>spotScale.target*.9)changeSpotScale(Math.max(.000001,maxRadius*1.25));
   const extent=spotScale.extent,radius=Math.min($('eye-focus-analysis')?.hidden===false?140:56,w*.38,h/2-18),scale=radius/extent,cx=w/2,cy=h/2+4;
   g.strokeStyle=style.getPropertyValue('--line');g.beginPath();g.arc(cx,cy,radius,0,2*Math.PI);g.moveTo(cx-radius,cy);g.lineTo(cx+radius,cy);g.moveTo(cx,cy-radius);g.lineTo(cx,cy+radius);g.stroke();
   if(Math.abs(P.eyePrescription(r.input).cylinderD)>1e-10){const a=P.eyePrescription(r.input).axisRad,dx=Math.cos(a)*radius,dy=-Math.sin(a)*radius;g.strokeStyle=style.getPropertyValue('--cyan');g.setLineDash([4,3]);g.beginPath();g.moveTo(cx-dx,cy-dy);g.lineTo(cx+dx,cy+dy);g.stroke();g.setLineDash([]);}
   g.fillStyle=ray;for(const p of weightedPoints){g.globalAlpha=p.weight/maxWeight;g.beginPath();g.arc(cx+p.xM*scale,cy-p.yM*scale,1.25,0,2*Math.PI);g.fill();}g.globalAlpha=1;
   g.fillStyle=ink;g.font='11px system-ui';g.fillText('0°',cx+radius+3,cy+4);g.fillText('90°',cx-10,cy-radius-6);
   c.dataset.extent=extent;c.dataset.scaleTarget=spotScale.target;c.dataset.preview=String(!!r.interactionPreview);c.dataset.rms=r.rmsM;c.dataset.axis=r.input.eyeAxisRad;c.dataset.revision=r.revision;
   if($('focus-result-context'))$('focus-result-context').textContent=(comparison?view.eye3d.side+' · ':'')+T(r.input.corrected?'correctedShort':'nakedShort')+(r.interactionPreview?' · '+T('interactionPreviewShort'):'');
   $('spot-summary').textContent='RMS '+(r.rmsM*1e6).toFixed(1)+' μm'+(Math.abs(P.eyePrescription(r.input).cylinderD)>=.01?' · '+T('rxAxis')+' '+(P.eyePrescription(r.input).axisRad*180/Math.PI).toFixed(0)+'°':'');
   $('spot-scale').textContent=T('spotViewNote')+' ±'+(extent*1e6).toFixed(extent<.00001?2:1)+' μm · '+T(spotScale.frame?'spotScaleChanging':'spotScaleHeld');
 }
 function selectComparisonSide(side){
   view.eye3d.side=side;if(!eyeCompare)return;
   drawEye(shownEye());drawSpot(shownEye());renderSurfaceFeedback(shownEye());syncDisplayContext();
 }
 function updateObservationSummary(r){
   const fixation=P.fixation(r.input),distance=fixation.infinity?T('infinity'):+fixation.distanceM.toFixed(3)+' m';
   $('observation-state').hidden=comparison;
   $('observation-state').textContent=(view.original?T('sourceImageMode')+' · ':'')+T(r.input.corrected?'correctedShort':'nakedShort')+' · '+T('distanceM')+' '+distance+' · '+T('response')+' '+r.responseD.toFixed(2)+' D'+(sceneMethod(r.input)==='local'?'':' · '+T('centralReadout'));
   const target=fixation.infinity?T('infinity'):r.input.targetMode==='nearTarget'?T('nearTarget'):scene.targets.filter(t=>Math.abs(t.distanceM-fixation.distanceM)<.005).map(objectName).join(' / ')||T('enteredDistance');
   $('reading-context').textContent=T(view.original?'sourceReadoutContext':sceneMethod(r.input)==='field'?'fieldReadoutContext':'localReadoutContext')+' · '+target+(target===distance?'':' · '+distance)+' · '+T(r.input.traceModel);
   $('scene-stage').dataset.original=String(view.original);syncComparisonControls();
   const line=$('result-change');line.hidden=!resultReference||view.original||comparison;
   if(line.hidden)return;
   const previous=resultReference,delta=r.rmsM-previous.rmsM,oldError=Math.abs(previous.bestPlaneM-previous.eye.axialM),newError=Math.abs(r.bestPlaneM-r.eye.axialM);
   const spot=T(Math.abs(delta)<1e-9?'spotUnchanged':delta<0?'spotSmaller':'spotLarger');
   const focus=T(Math.abs(newError-oldError)<1e-8?'focusUnchanged':newError<oldError?'focusCloser':'focusFurther');
   line.textContent=T('sinceLastResult')+' '+spot+' ('+(previous.rmsM*1e6).toFixed(2)+' → '+(r.rmsM*1e6).toFixed(2)+' μm) · '+focus;
   line.title=T('resultChangeBoundary');line.dataset.fromRms=previous.rmsM;line.dataset.toRms=r.rmsM;line.dataset.revision=store.revision;
 }
 function metric(label,value){return `<div class="metric"><span>${T(label)}</span><strong>${value}</strong></div>`;}
 function updateReadings(r){renderLensLearning();updateObservationSummary(r);$('metrics').innerHTML=metric('rms',(r.rmsM*1e6).toFixed(2)+' μm')+metric('retinalError',((r.bestPlaneM-r.eye.axialM)*1000).toFixed(3)+' mm')+metric('response',r.responseD.toFixed(2)+' D')+metric('capacity',r.capacityD.toFixed(2)+' D');
   const notes=[T(store.state.corrected?'correctionOn':'correctionOff'),T('retinalSign'),...(view.original?[T('originalNote')]:[]),T(O.eyeModel.active(store.state)?'structuralBoundary':'eyeCylinderModel'),T(store.state.traceModel==='surfaces'?'surfaceSceneNote':'sceneScaleNote'),...(view.preset&&(presetScenarioMatches(store.state,D.presets.find(p=>p.id===view.preset))||D.key({...store.state,traceModel:D.defaults.traceModel})===D.key(D.defaults))?[T('presetContext'),T(view.preset+'Cause'),T(view.preset+'Check')]:[T('customConditions')]),T(['','verifyEye','verifyAge','verifyCorrection','verifyMaterial','verifyDesign'][experiment])];if(changedKeys.length)notes.unshift(T('changed')+'：'+changedKeys.map(T).join(' · '));if(r.limited)notes.push(T(r.input.responseMode==='manual'?'manualBeyondCapacity':'limited'));if(r.demandD>=9.99)notes.push(T('responseBoundary'));if(r.ageExtrapolated)notes.push(T('extrapolation'));if(scene.id==='custom'&&scene.depth.mode==='template')notes.push(T('uncalibrated'));
   if(['nightRoad','astigmatism'].includes(scene.id))notes.push(T('nightLimits'),T('pupilFluxNote'));
   if(P.spotDirections(r).defined)notes.push(T('focalLines')+': '+P.spotDirections(r).planesM.map(v=>v===null?'—':(v*1000).toFixed(3)+' mm').join(' / '));
   if(experiment===2&&r.demandD!==null)notes.push(T('demand')+': '+r.demandD.toFixed(2)+' D; '+T('response')+': '+r.responseD.toFixed(2)+' D');
   if(experiment===5&&store.state.corrected){const m=L.mechanisms(store.state);notes.push(T('bifocalNote'),T('transmissionBaseline'));if(store.state.mechanism!=='none')notes.push(T(store.state.mechanism+'Note'));notes.push(T(store.state.mechanism==='blue'?'blueRelative':'transmission')+': '+((store.state.mechanism==='blue'?m.transmission:O.render.shade(store.state).gain)*100).toFixed(1)+'%');if(store.state.mechanism==='ar')notes.push(T('reflectance')+': '+(m.baseReflectance*100).toFixed(2)+'% → '+(m.reflectance*100).toFixed(2)+'%');$('result-type').textContent=T(m.kind==='physical'?'physicalType':'conceptual');}else $('result-type').textContent=T(experiment===2&&store.state.capacityMode==='age'?'statistical':'approximation');
   notes.unshift(T('outcome')+': '+T('retinalError')+' '+((r.bestPlaneM-r.eye.axialM)*1000).toFixed(3)+' mm; '+T('rms')+' '+(r.rmsM*1e6).toFixed(2)+' μm.');if(store.state.corrected&&store.state.lensAuthority==='geometry')notes.push(T('geometryLocks'));
   if(O.eyeModel.active(r.input)){notes.splice(0,notes.length,T('structuralObserve'),T('structuralBoundary'));if(Math.abs(P.eyePrescription(r.input).cylinderD)>=.01)notes.push(T('structuralAstig'));} $('explain').innerHTML=notes.map(n=>`<p>${esc(n)}</p>`).join('')+(experiment===2?`<button data-action="distance-range">${T('calculateRange')}</button><small>${T('rangeCriterion')}</small><div id="distance-ranges"></div>`:'')+`<details><summary>${T('metadata')}</summary><p>${T(store.state.traceModel==='surfaces'?'surfaceEvidence':'opticalEvidence')}</p><p>${T('ageEvidence')}</p>${experiment>=4?`<p>${T('lensEvidence')}</p>`:''}<p>${T('layerNote')}</p><button data-action="sources">${T('sources')}</button></details>`;
 }
 function renderLens(s){try{const key=lensKey(s);let data=lensCache.get(key);if(!data)data=bounded(lensCache,key,{current:L.solve(s),list:L.compare(s)});const {current,list}=data,sf=current.surfaces,ps=[];for(let i=0;i<=120;i++){const x=(i/120-.5)*s.frameWidthM,y=0,front=P.sag(s.frontRadiusM,s.conic,x-s.decentreXM,y-s.decentreYM),back=front+L.thickness(s,sf,x,y);ps.push([x,front,back]);}const scale=400/s.frameWidthM,ymid=current.centreM/2,xy=(x,z)=>`${220+x*scale},${80+(z-ymid)*scale}`;
   $('lens-profile').innerHTML=`<p class="hint">${T(s.design==='single'?'singleThickness':'zoneThickness')} ${current.powersD.map(p=>p.toFixed(2)).join(' / ')} D. ${T('shapePersistent')} (${s.conic})</p><svg viewBox="0 0 440 160" role="img" aria-label="${T('centre')}"><path d="M${ps.map(p=>xy(p[0],p[1])).join('L')}L${ps.slice().reverse().map(p=>xy(p[0],p[2])).join('L')}Z" fill="var(--glass)" fill-opacity=".4" stroke="var(--optical)"/></svg><div class="tools"><span>${T('centre')}: ${(current.centreM*1000).toFixed(2)} mm</span><span>${T('backPower')}: ${current.powersD.map(p=>p.toFixed(2)).join(' / ')} D</span><span>${T('edgeMax')}: ${current.maxAtM.map(v=>(v*1000).toFixed(1)).join(', ')} mm</span></div>`;
   $('material-table').innerHTML=`<table><thead><tr>${['material','maxThickness','mass','volume'].map(T).map(t=>`<th>${t}</th>`).join('')}<th>${T('index')} / ${T('abbe')}</th></tr></thead><tbody>${list.map(l=>`<tr><td>${esc(T(l.id))}</td>${l.error?`<td colspan="4">${T('invalid')}</td>`:`<td>${(l.maxM*1000).toFixed(2)} mm</td><td>${(l.massKg*1000).toFixed(2)} g</td><td>${(l.volumeM3*1e6).toFixed(3)} cm³</td><td>${l.material.n} ${l.material.wavelengthNm?'('+l.material.wavelengthNm+' nm)':'('+T('unspecified')+')'} / ${l.material.abbe} (${T(l.material.abbeConvention)})</td>`}</tr>`).join('')}</tbody></table>`;
   const edgePath=current.edge.map((v,i)=>`${20+i/(current.edge.length-1)*400},${140-(v.thicknessM-current.minM)/Math.max(.0001,current.maxM-current.minM)*100}`).join('L');$('lens-profile').insertAdjacentHTML('beforeend',`<details><summary>${T('edgeProfile')}</summary><svg viewBox="0 0 440 160" role="img" aria-label="${T('edgeProfile')}"><path d="M20,35V140H420" fill="none" stroke="var(--line)"/><path d="M${edgePath}" stroke="var(--optical)" fill="none"/><text x="22" y="23" fill="var(--ink)">${(current.minM*1000).toFixed(2)}–${(current.maxM*1000).toFixed(2)} mm</text><text x="20" y="157" fill="var(--ink)">0°</text><text x="390" y="157" fill="var(--ink)">360°</text></svg><p>${T('density')}: ${current.material.densityKgM3} kg/m³ · ${current.material.sources.join(', ')}</p><p>${esc(T('materialNote-'+s.material))}</p></details><button data-action="expand-lens">${T('expand')}</button>`);return true;}catch{$('lens-profile').textContent=T('invalid');$('material-table').textContent='';return false;}}
 function dialog(html){$('dialog-content').innerHTML=html;const title=$('dialog-content').querySelector(':scope > h2');$('optical-dialog-title').replaceChildren(...(title?Array.from(title.childNodes):[]));title?.remove();if(!$('dialog').open)$('dialog').showModal();}
 function sceneDialog(){if(scene.id==='astigmatism'){dialog(`<h2>${T('astigScene')}</h2><p>${T('astigObservation')}</p><p>${T('nightLimits')}</p><div class="tools"><button data-action="import-scene">${T('importScene')}</button><button data-action="export-scene">${T('exportScene')}</button></div>`);return;}dialog(`<h2>${T('scene')}</h2>
   <div class="tools"><button data-action="replace-image">${T('replaceImage')}</button><button data-action="import-scene">${T('importScene')}</button><button data-action="export-scene">${T('exportScene')}</button></div>
   <div class="field"><label>${T('depthMode')}</label><select id="depth-mode">${options(scene.depth.image||scene.id==='nightRoad'?['paired']:scene.id==='custom'?['template']:['paired','template'],scene.depth.mode)}</select></div>
   <div class="field"><label>${T('direction')}</label><select id="depth-direction">${options(['vertical','horizontal'],scene.depth.direction)}</select></div><div class="field"><label>${T('encoding')}</label><select id="depth-encoding">${options(['metric','inverse'],scene.depth.encoding)}</select></div>
   <label>${T('near')} <input type="number" id="depth-near" min=".2" max="999" step=".1" value="${scene.depth.nearM}"> m</label><label>${T('far')} <input type="number" id="depth-far" min=".3" max="1000" step=".1" value="${scene.depth.farM}"> m</label>
   ${scene.id==='chart'?`<div class="field"><label>${T('targetScale')}</label><select id="target-scale">${options(['angular','physicalSize'],scene.projection.targetScale||'angular')}</select></div><label>${T('targetWidth')} <input id="target-width" type="number" min="1" max="40" step="1" value="${(scene.projection.targetWidthM||.04)*1000}"> mm</label>`:''}
   <h3>${T('objects')}</h3>${scene.targets.map((t,i)=>`<label class="check">${esc(objectName(t))} <input type="number" id="object-distance-${i}" data-object-distance="${t.id}" min=".2" max="1000" step="any" value="${+t.distanceM.toFixed(3)}" ${scene.depth.image?'disabled':''}> m</label>`).join('')}
   ${scene.depth.image?`<p>${T('pairedReadOnly')}</p>`:scene.id==='custom'?`<section><label>${T('anchorU')} <input id="anchor-u" type="number" min="0" max="1" step=".01" value=".5"></label><label>${T('anchorV')} <input id="anchor-v" type="number" min="0" max="1" step=".01" value=".5"></label><label>${T('distanceM')} <input id="anchor-distance" type="number" min=".2" max="1000" step=".1" value="1"> m</label><button data-action="add-anchor">${T('addAnchor')}</button></section>`:''}
   <p class="hint">${T('sceneLimit')}</p>`);}
 function download(name,data){const blob=new Blob([typeof data==='string'?data:JSON.stringify(data,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 async function capture(slot,lockContext=true){const req={epoch,revision:store.revision},ticket=++captureTickets[slot];let candidate=scene,s=D.clone(store.state);const a=store.snapshots.A;if(lockContext&&slot==='B'&&a&&view.locks){candidate=a.scene;s.distanceM=a.state.distanceM;s.infinity=a.state.infinity;s.targetMode=a.state.targetMode;s.nearDistanceM=a.state.nearDistanceM;s.nearWidthM=a.state.nearWidthM;if(view.lockResponse){if(!await responseReady(effective(a.state),()=>current(req)&&ticket===captureTickets[slot]))return false;s.responseMode='manual';s.responseD=P.response(effective(a.state)).responseD;}}
   if(!await solveForAsync(effective(s),()=>current(req)&&ticket===captureTickets[slot]))return false;const snap=D.freeze({schema:1,model:O.data.models.id,version:O.data.models.version,state:s,scene:candidate,projection:D.clone(candidate.projection),sceneHash:await S.hashScene(candidate)});if(!current(req)||ticket!==captureTickets[slot])return false;previousExperiment=checkpoint();history.record(previousExperiment);store.snapshots[slot]=snap;syncControls();if(lastResult)drawEye(lastResult);if($('status').dataset.key!=='compute')status('snapshotSaved');return true;}

 async function compare(pair=null){const a=pair?.a||store.snapshots.A,b=pair?.b||store.snapshots.B;if(!a||!b){status('missingSnapshots',true);return;}const ticket=++computeTicket;clearTimeout(timer);timer=null;status('compute');let failureKey='comparisonSceneFailed';try{await paintTurn();if(ticket!==computeTicket)return;const aKey=JSON.stringify(a.scene),bKey=JSON.stringify(b.scene),liveKey=JSON.stringify(resource.scene),ar=aKey===liveKey?resource:await S.prepare(a.scene);if(ticket!==computeTicket)return;const br=bKey===aKey?ar:bKey===liveKey?resource:await S.prepare(b.scene);if(ticket!==computeTicket)return;failureKey='comparisonFailed';const as=effective(a.state),bs=effective(b.state),valid=()=>ticket===computeTicket,ap=await solveForAsync(as,valid);if(!ap)return;const bp=await solveForAsync(bs,valid);if(!bp||!valid())return;renderer.upload(displayedResource(as,ar));if(!await renderer.drawAsync(as,ap,await tableFor(as,ap,ar,()=>ticket===computeTicket),()=>ticket===computeTicket))return;if(!comparisonRenderer){comparisonRenderer=new O.render.Renderer($('compare-canvas'));bindRenderer(comparisonRenderer);}comparisonRenderer.upload(displayedResource(bs,br));if(!await comparisonRenderer.drawAsync(bs,bp,await tableFor(bs,bp,br,()=>ticket===computeTicket),()=>ticket===computeTicket))return;$('compare-canvas').hidden=false;$('scene-stage').dataset.comparison='true';$('scene-hud').hidden=true;comparison=true;$('observation-state').hidden=true;if($('result-change'))$('result-change').hidden=true;comparisonData=D.freeze({a:D.clone(a),b:D.clone(b),kind:pair?.kind||'snapshots',mode:pair?.mode||view.pairMode});
   eyeCompare={A:ap,B:bp};pairReceipt={pair:comparisonData,A:{key:D.key(a.state),result:ap,resource:renderer.resource,table:renderer.last[2]},B:{key:D.key(b.state),result:bp,resource:comparisonRenderer.resource,table:comparisonRenderer.last[2]}};renderComparison();
   }catch(e){
     // Failure is a completion too: an obsolete request cannot invalidate or
     // cancel the newer render, nor overwrite its diagnostic state.
     if(ticket!==computeTicket)return;
     O.debug.lastError=e.message;status(failureKey,true);
   }}
 function renderComparison(){
   const {a,b}=comparisonData,{A:ap,B:bp}=eyeCompare;
   $('compare-canvas').hidden=false;$('scene-stage').dataset.comparison='true';$('scene-hud').hidden=true;$('observation-state').hidden=true;if($('result-change'))$('result-change').hidden=true;
   const caption=(side,snap)=>`${side} · ${T(snap.state.targetMode==='nearTarget'?'nearTarget':snap.scene.titleKey||snap.scene.id)} · ${T(snap.state.corrected?'correctedShort':'nakedShort')} · ${P.fixation(snap.state).infinity?T('infinity'):P.fixation(snap.state).distanceM+' m'} · ${T('pupilM')} ${(snap.state.pupilM*1000).toFixed(1)} mm · ${T(sceneMethod(snap.state,snap.scene))} · ${T(snap.state.traceModel)} · ${T('response')} ${(side==='A'?ap:bp).responseD.toFixed(2)} D`;
   syncComparisonControls();$('reading-context').textContent=T('comparisonReadoutContext');$('scene-stage').dataset.original='false';$('compare-labels').hidden=false;$('compare-labels').innerHTML=`<span>${esc(caption('A',a))}</span><span>${esc(caption('B',b))}</span>`;document.querySelectorAll('.comparison-context').forEach(e=>e.hidden=false);
   const display=(k,v)=>typeof v==='boolean'?T(v?'on':'off'):typeof v==='number'?+(v*factor(k)).toFixed(3)+' '+unitFor(k):T(k==='capacityMode'&&v==='age'?'ageMode':v);const diffs=Object.keys(D.defaults).filter(k=>a.state[k]!==b.state[k]).map(k=>`${T(k)}: ${display(k,a.state[k])} → ${display(k,b.state[k])}`);if(a.sceneHash!==b.sceneHash)diffs.push(T('scene'));if(JSON.stringify(a.projection)!==JSON.stringify(b.projection))diffs.push(T('projectionChanged'));document.querySelector('.comparison-exit').hidden=false;$('diff').hidden=false;$('diff').textContent=(comparisonData.kind==='correction'?T('pairedSides')+' · '+T(comparisonData.mode)+' · ':comparisonData.kind==='pupil'?T('pupilComparisonNote')+' · ':comparisonData.kind==='lens'?T('llSchemeContext')+' · ':'')+T('differences')+' — '+(diffs.join(' · ')||T('unchanged'));$('metrics').innerHTML=metric('rms','A '+(ap.rmsM*1e6).toFixed(2)+' μm')+metric('rms','B '+(bp.rmsM*1e6).toFixed(2)+' μm')+metric('response','A '+ap.responseD.toFixed(2)+' D')+metric('response','B '+bp.responseD.toFixed(2)+' D');drawEye(eyeCompare[view.eye3d.side]);drawSpot(eyeCompare[view.eye3d.side]);renderSurfaceFeedback(eyeCompare[view.eye3d.side]);view.original=false;$('original').checked=false;status('ready');if([renderer,comparisonRenderer].some(r=>r?.last?.[2].invalidCount))$('status').textContent+=' · '+T('fieldUnsupported');
 }
 async function compareCorrection(){const revision=store.revision,ticket=++computeTicket;clearTimeout(timer);timer=null;status('compute');const s=effective(store.state.corrected?store.state:{...store.state,corrected:true});if(view.pairMode!=='independentAuto'&&!await responseReady({...s,corrected:false},()=>revision===store.revision&&ticket===computeTicket))return;const pair=P.correctionPair(s,view.pairMode),hash=await S.hashScene(scene);if(revision!==store.revision||ticket!==computeTicket)return;const snap=state=>({state,scene:D.clone(scene),projection:D.clone(scene.projection),sceneHash:hash});await compare({a:snap(pair.a),b:snap(pair.b),kind:'correction',mode:view.pairMode});}
 async function restore(slot){const snap=store.snapshots[slot];if(!snap)return false;const req=request(),r=await S.prepare(snap.scene);if(!await solveForAsync(effective(snap.state),()=>current(req)))return false;commit({state:snap.state,scene:r.scene,resource:r,snapshots:store.snapshots,preset:'',original:false});return true;}
 async function importJSON(file,type){const req=request();try{if(!file||file.size>O.files.maxBytes)throw Error('file:size');const parsed=JSON.parse(await file.text());if(!current(req))return false;if(type==='scene'){S.validate(parsed);return loadScene(parsed);}
   const raw=O.files.unpack(parsed);if(raw.model!==O.data.models.id||raw.version!==O.data.models.version)throw Error('file:version');const state=D.readState(raw.state,raw.stateSchema||raw.schema);S.validate(raw.scene);if(!raw.snapshots||typeof raw.snapshots!=='object'||Array.isArray(raw.snapshots)||Object.keys(raw.snapshots).some(k=>!['A','B'].includes(k)))throw Error('file:snapshots');for(const snap of Object.values(raw.snapshots)){snap.state=D.readState(snap.state,raw.stateSchema||raw.schema);S.validate(snap.scene);if(snap.model!==O.data.models.id||snap.schema!==1||snap.version!==O.data.models.version||snap.sceneHash!==await S.hashScene(snap.scene)||JSON.stringify(snap.projection)!==JSON.stringify(snap.scene.projection))throw Error('file:snapshot');await S.prepare(snap.scene);if(!await solveForAsync(effective(snap.state),()=>current(req)))return false;}
   const r=await S.prepare(raw.scene);if(!await solveForAsync(effective(state),()=>current(req)))return false;learningUI.abandon();commit({state,scene:r.scene,resource:r,snapshots:D.freeze(D.clone(raw.snapshots)),preset:D.presets.some(p=>p.id===raw.presetId)?raw.presetId:'',original:false,learning:raw.learning});learningUI.notify();return true;
   }catch(error){if(!current(req))return false;throw error;}
 }
 async function importImage(file){
   // Images and JSON share one request generation: only the latest import may
   // change the experiment or report an error after asynchronous decoding.
   const req=request();
   try{const candidate=await S.importImage(file,scene);if(!current(req))return false;return await loadScene(candidate);}
   catch(error){if(!current(req))return false;throw error;}
 }

 async function distanceRange(){const target=$('distance-ranges');if(!target)return;target.textContent=T('compute');const revision=store.revision,s=D.clone(store.state),ranges=[];let from=null,last=null;
   for(let i=0;i<=80;i++){if(revision!==store.revision)return;const d=.2*Math.pow(500,i/80),candidate={...effective(s),targetMode:'scene',distanceM:d,infinity:false};if(!await responseReady(candidate,()=>revision===store.revision))return;const r=P.solve(candidate,65),ok=r.angularRmsRad<=5*Math.PI/(180*60);if(ok&&from===null)from=d;if(!ok&&from!==null){ranges.push([from,last]);from=null;}last=d;if(i%8===0)await new Promise(resolve=>setTimeout(resolve,0));}
   if(from!==null)ranges.push([from,last]);if(revision===store.revision&&$('distance-ranges')===target)target.textContent=ranges.length?ranges.map(([a,b])=>a.toFixed(2)+'–'+b.toFixed(2)+' m').join(' · '):T('noRange');
 }
 const resets={1:['authority','axialM','eyeSphereD','eyeCylinderD','eyeAxisRad','pupilM'],2:['age','capacityMode','capacityD','responseMode','responseD'],3:['sphereD','cylinderD','axisRad','vertexM','corrected','wearXM','wearYM','tiltXRad','tiltYRad'],4:['conic','material','frontRadiusM','centreM','edgeM','frameWidthM','frameHeightM','frameShape','decentreXM','decentreYM','lensAuthority','backRadiusXM','backRadiusYM'],5:['design','gazeYM','mechanism','polarAngleRad','polarInput','uv','exposureS','filterStrength','coatingIndex']};
 document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b){const svg=e.target.closest('#lens-map');if(svg){const point=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());update({gazeYM:Math.max(-.025,Math.min(.025,(110-point.y)/3200))});}return;}try{
   if(lensLesson&&['factory','import','restoreA','restoreB','reset-preset'].includes(b.dataset.action)){
     if(!confirm(T('llLeaveExercise')))return;finishLensLesson();
   }
   if(b.dataset.lensGaze!==undefined){update({gazeYM:+b.dataset.lensGaze});return;}
   if(b.dataset.lensSave){const slot=b.dataset.lensSave;if(store.snapshots[slot]&&!confirm(T('llOverwrite')))return;await capture(slot,false);renderLensLearning();return;}
   if(b.dataset.lensExercise){if(learningUI.task)learningUI.leave();await lessonStep(b.dataset.lensExercise,0);return;}
   if(b.dataset.lessonStep&&lensLesson){await lessonStep(lensLesson.id,lensLesson.step+Number(b.dataset.lessonStep));return;}
   if(b.dataset.editorPreview){view.editorPreview=b.dataset.editorPreview;layoutEyeEditor();if(lastResult)drawEye(shownEye());redrawScene();return;}if(b.dataset.eyeMode){selectEyeMode(b.dataset.eyeMode);return;}if(b.dataset.eyeCamera){eye3d?.preset(b.dataset.eyeCamera==='reset'?'oblique':b.dataset.eyeCamera);return;}if(b.dataset.eyeSide&&eyeCompare){selectComparisonSide(b.dataset.eyeSide);learningUI?.notify();return;}
   if(b.dataset.action==='fit-spot'){const r=shownEye();if(r){changeSpotScale(Math.max(.000001,requiredSpotRadius(r)*1.25));drawSpot(r);}return;}
   if(b.dataset.meridian!==undefined){const r=shownEye(),directions=r&&P.spotDirections(r);if(!directions?.defined)return;view.slice=(directions.angleRad*180/Math.PI+Number(b.dataset.meridian)*90+180)%180;$('slice').value=view.slice;drawEye(r);return;}if(b.dataset.reset){editField(b.dataset.reset,D.defaults[b.dataset.reset]);return;}if(b.dataset.experiment){closeEyeEditor(false);experiment=+b.dataset.experiment;renderShell();document.querySelector('#learning-topics').querySelector('summary').focus({preventScroll:true});openEyeEditor(['','eye','response','correction','frame','design'][experiment]);return;}if(b.dataset.target){const t=scene.targets.find(t=>t.id===b.dataset.target);update({distanceM:t.distanceM,infinity:false});return;}
   switch(b.dataset.action){
    case'lens-guide':revealLensLearning();break;
    case'advanced-observation':revealScene();$('observation-options').open=!$('observation-options').open;break;
    case'lens-schemes':await compareLensSchemes();break;
    case'lens-lesson-replay':if(lensLesson)await lessonStep(lensLesson.id,lensLesson.step);break;
    case'lens-lesson-end':finishLensLesson();break;
    case'lens-materials':closeEyeEditor(false);experiment=4;renderShell();$('lens-results').scrollIntoView({block:'start'});break;
    case'expand-eye':setEyeFocus(!view.wideEye);break;case'show-scene':revealScene();document.querySelector('[data-action=expand-eye]').focus({preventScroll:true});break;case'expand-scene':view.largeScene=!view.largeScene;syncExpandedViews();renderHud();redrawScene();break;case'undo':undoExperiment();break;case'reset':update(Object.fromEntries(resetContext().keys.map(k=>[k,D.defaults[k]])));break;
    case'edit-response':openEyeEditor('response');break;case'edit-eye':openEyeEditor();break;case'close-eye':closeEyeEditor();break;case'match-eye':try{if(update(P.correctionFromEye(store.state))){$('lens-match-notice').hidden=false;$('lens-match-notice').textContent=T('llMatched');}}catch{fieldError($('f-addD'),'rxRange');}break;case'edit-target':if(!view.wideEye)document.querySelector('.scene-panel').scrollIntoView({block:'start'});$(store.state.targetMode==='nearTarget'?'near-distance':'distance').focus({preventScroll:true});break;case'edit-correction':openEyeEditor('correction');break;case'reset-preset':view.original=false;$('original').checked=false;update(Object.fromEntries(eyeIdentityKeys.filter(k=>!D.structuralKeys.includes(k)).map(k=>[k,({...D.defaults,...D.preset(view.preset||'emmetropia')})[k]])),view.preset||'emmetropia');break;case'compare-pupils':await comparePupils();break;case'compare-correction':if(comparison){exitComparison();schedule();}else await compareCorrection();break;case'factory':if(confirm(T('confirmFactory')))await factory();break;
    case'home':returnHome();break;
    case'leave-export':exportExperiment();$('leave-export-note').textContent=T('leaveExportCheck');break;
    case'leave-discard':if(home&&!pendingOperations){allowDeparture=true;location.replace(home);}break;
    case'close-compare':exitComparison();schedule();break;case'close':$('dialog').close();break;case'scene':sceneDialog();break;case'expand-lens':$('lens-results').classList.toggle('large-lens');break;
    case'add-anchor':{const candidate=D.clone(scene),id='object-'+(candidate.targets.length+1),t={id,uv:[+$('anchor-u').value,+$('anchor-v').value],distanceM:+$('anchor-distance').value};candidate.targets.push(t);candidate.depth.anchors=[...(candidate.depth.anchors||[]),t];if(await loadScene(S.validate(candidate))){$('dialog').close();sceneDialog();}break;}
    case'sources':dialog(`<h2>${T('sources')}</h2><p>${T('modelNote')}</p><p>${T('structuralBoundary')}</p><p>${T('modelDiscrepancy')}</p><p>${T('sceneLimit')}</p><p>${T('lensLimit')}</p><ul class="source-list">${O.data.sources.map(s=>`<li><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.id)} — ${esc(T('source-'+s.id+'-title'))}</a><div class="muted">${esc(T('source-'+s.id+'-locator'))}</div></li>`).join('')}</ul>`);break;
    case'captureA':await capture('A');break;case'captureB':await capture('B');break;case'compare':await compare();break;case'restoreA':await restore('A');break;case'restoreB':await restore('B');break;
    case'export':exportExperiment();break;case'export-scene':download('Optics-Lab-scene.json',scene);break;
    case'import':$('file').dataset.kind='experiment';$('file').click();break;case'import-scene':$('file').dataset.kind='scene';$('file').click();break;case'replace-image':$('image-file').click();break;case'distance-range':await distanceRange();break;
   }
  }catch(err){O.debug.lastError=err.message;status(err.message==='file:size'?'fileTooLarge':'invalid',true);}});
 document.addEventListener('input',e=>{const el=e.target;if(el.id==='eye3d-angle'){view.eye3d.cutAngle=+el.value;syncEye3D(shownEye());return;}if(el.type==='number'){clearFieldError(el);if(el.closest('#eye-editor')&&el.dataset.field&&el.value!==''&&validFieldNumber(el))editField(el.dataset.field,+el.value/factor(el.dataset.field));else status('inputDraft');}if(el.dataset.range){const k=el.dataset.range;editField(k,+el.value/factor(k));}if(el.id==='distance-ruler')update({distanceM:rulerToDistance(+el.value),infinity:false});if(el.id==='zoom'||el.id==='slice'){view[el.id]=+el.value;if(lastResult)drawEye(lastResult);}});
 document.addEventListener('change',async e=>{const el=e.target;try{
   if(el.dataset.field){const k=el.dataset.field;clearFieldError(el);if(el.type==='number'&&(el.value===''||!validFieldNumber(el))){fieldError(el);return;}editField(k,el.type==='checkbox'?el.checked:el.type==='number'?+el.value/factor(k):el.value);}
   else if(el.dataset.view){view[el.dataset.view]=el.checked;if(lastResult)drawEye(lastResult);}
   else if(el.id==='eye-reference'){view.reference=el.value==='snapshotReference'?'A':'model';if(lastResult)drawEye(lastResult);}
   else if(el.id==='layer'){view.layer=el.value;if(lastResult)drawEye(lastResult);}
   else if(el.id==='distance'){if(el.value===''||!el.checkValidity()){status('invalid',true);return;}update({distanceM:+el.value,infinity:false});}
   else if(el.id==='infinity')update({infinity:el.checked});
   else if(el.id==='original'){view.original=el.checked;exitComparison();schedule();}
   else if(el.id==='presets'&&el.value){if(el.value==='custom'){syncEyeMeta();openEyeEditor();}else{view.original=false;$('original').checked=false;update(D.preset(el.value),el.value);}}
   else if(el.id==='wear-correction')update({corrected:el.checked});
   else if(el.id==='target-mode')update({targetMode:el.value});
   else if(el.id==='near-distance'||el.id==='near-width'){if(!el.value||!el.checkValidity()){status('invalid',true);return;}update(el.id==='near-distance'?{nearDistanceM:+el.value/100}:{nearWidthM:+el.value/1000});}
   else if(el.id==='pair-mode'){view.pairMode=el.value;if(comparison&&comparisonData?.kind==='correction')await compareCorrection();}
   else if(el.id==='theme'){applyPrefs({theme:el.value,locale:view.locale});savePrefs('theme');}
   else if(el.id==='language'){applyPrefs({theme:view.theme,locale:el.value});savePrefs('locale');}
   else if(el.id==='observation-distance'||el.id==='observation-polarity'){if(el.type==='number'&&(el.value===''||!el.checkValidity())){fieldError(el);return;}const next=D.clone(scene);next.observation.distanceM=+$('observation-distance').value;next.observation.polarity=$('observation-polarity').value;for(const t of next.targets)t.distanceM=next.observation.distanceM;await loadScene(next);}
   else if(el.id==='scene-response'){update({responseMode:el.value});}
   else if(el.id==='scene-method'){const candidate=D.clone(scene);candidate.projection.eyeField=el.value;await loadScene(candidate);}
   else if(el.id==='scene-kind'){if(el.value&&el.value!=='custom')await loadScene(S.builtin(el.value));else el.value=scene.id==='custom'?'':scene.id;}
   else if(el.id==='locks')view.locks=el.checked;else if(el.id==='lock-response')view.lockResponse=el.checked;
   else if(el.id==='file'){const file=el.files[0];el.value='';if(file)await importJSON(file,el.dataset.kind);}
   else if(el.id==='image-file'){const file=el.files[0];el.value='';if(file&&await importImage(file))$('dialog').close();}
   else if(el.id==='target-scale'||el.id==='target-width'){const candidate=D.clone(scene);candidate.projection.targetScale=$('target-scale').value;candidate.projection.targetWidthM=+$('target-width').value/1000;await loadScene(S.validate(candidate));}
   else if(el.id.startsWith('depth-')){const candidate=D.clone(scene);candidate.depth.mode=$('depth-mode').value;candidate.depth.direction=$('depth-direction').value;candidate.depth.encoding=$('depth-encoding').value;candidate.depth.nearM=+$('depth-near').value;candidate.depth.farM=+$('depth-far').value;await loadScene(S.validate(candidate));}
   else if(el.dataset.objectDistance){const candidate=D.clone(scene),target=candidate.targets.find(t=>t.id===el.dataset.objectDistance);target.distanceM=+el.value;if(candidate.depth.mode==='template'){candidate.depth.anchors=(candidate.depth.anchors||[]).filter(a=>a.id!==target.id);candidate.depth.anchors.push({id:target.id,uv:target.uv,distanceM:target.distanceM});}if(candidate.depth.image)throw Error('scene:pairedMapReadOnly');await loadScene(S.validate(candidate));}
  }catch(err){O.debug.lastError=err.message;if(el.type==='number')fieldError(el);else status(err.message==='file:size'?'fileTooLarge':'badImport',true);}});
 document.addEventListener('pointerdown',e=>{if(e.target.dataset.range||e.target.id==='distance-ruler')editGesture={element:e.target,before:checkpoint()};});
 const numberGesture=()=>editGesture?.element?.type==='number';
 document.addEventListener('focusin',e=>{if(e.target.type==='number'&&e.target.dataset.field&&e.target.closest('#eye-editor'))editGesture={element:e.target,before:checkpoint()};});
 document.addEventListener('pointerup',()=>{if(!numberGesture())editGesture=null;});document.addEventListener('pointercancel',()=>editGesture=null);
 document.addEventListener('keydown',e=>{if(document.querySelector('dialog[open]')&&['Tab','Escape'].includes(e.key))return;if(e.key==='Tab'&&view.editorOpen&&$('eye-editor').dataset.layout==='compact'&&!$('dialog').open){const items=[...$('eye-editor').querySelectorAll('button,select,input,summary,[tabindex="0"]')].filter(el=>!el.disabled&&el.getClientRects().length);const index=items.indexOf(document.activeElement);if(index<0||e.shiftKey&&index===0||!e.shiftKey&&index===items.length-1){e.preventDefault();items[e.shiftKey?items.length-1:0]?.focus();}}if(e.key==='Escape'&&$('lab-settings')?.open&&!$('dialog').open){e.preventDefault();$('lab-settings').open=false;$('lab-settings').querySelector('summary').focus({preventScroll:true});return;}if(view.editorOpen&&e.key==='Escape'&&!$('dialog').open){e.preventDefault();closeEyeEditor();return;}if((e.target.dataset.range||e.target.id==='distance-ruler')&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','PageUp','PageDown'].includes(e.key)&&!editGesture)editGesture={element:e.target,before:checkpoint()};});
 document.addEventListener('keyup',()=>{if(!numberGesture())editGesture=null;});document.addEventListener('focusout',e=>{if(editGesture?.element===e.target)editGesture=null;});
 document.addEventListener('toggle',e=>{if(e.target.id==='observation-options')syncComparisonControls();},true);
 document.addEventListener('click',e=>{const menu=$('lab-settings');if(menu?.open&&!menu.contains(e.target)&&!$('dialog').open)menu.open=false;});
 // Structure inspection is view state only; it never dispatches a device edit.
 document.addEventListener('click',e=>{const part=e.target.closest('#eye-view [data-eye-part]');if(part)selectEyeLayer(view.layer===part.dataset.eyePart?'allLayers':part.dataset.eyePart);});
 document.addEventListener('keydown',e=>{const part=e.target.closest('#eye-view [data-eye-part]');if(part&&(e.key==='Enter'||e.key===' ')){e.preventDefault();selectEyeLayer(view.layer===part.dataset.eyePart?'allLayers':part.dataset.eyePart);}});
 const localPoint=(svg,x,y)=>new DOMPoint(x,y).matrixTransform(svg.getScreenCTM().inverse());
 let drag=null;document.addEventListener('pointerdown',e=>{if(e.target.closest('#vertex-handle')){const svg=$('eye-view');drag={id:e.pointerId,x:localPoint(svg,e.clientX,e.clientY).x,vertex:store.state.vertexM,scale:+svg.dataset.scale,history:checkpoint()};svg.setPointerCapture(e.pointerId);e.preventDefault();}});
 document.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;const x=localPoint($('eye-view'),e.clientX,e.clientY).x;update({vertexM:Math.min(.025,Math.max(.006,drag.vertex-(x-drag.x)/drag.scale))});previousExperiment=drag.history;});document.addEventListener('pointerup',()=>drag=null);document.addEventListener('pointercancel',()=>drag=null);

 document.addEventListener('change',e=>{if(e.target.id==='eye3d-cut'){view.eye3d.cut=e.target.checked;syncEye3D(shownEye());}});
 document.addEventListener('toggle',e=>{if(e.target.matches?.('.observation-details')&&e.target.open){drawSpot(shownEye());alignEyeRuler();}},true);
 window.addEventListener('pagehide',()=>{cancelAnimationFrame(spotScale.frame);spotScale.frame=0;eye3d?.dispose();eye3d=null;});
 window.addEventListener('pageshow',()=>{if(view.eyeMode==='3d')syncEye3D(shownEye());});
 window.addEventListener('resize',()=>{layoutEyeEditor();if(lastResult)drawSpot(shownEye());renderHud();redrawScene();});
 learningUI=O.learningView.create({context:learningContext,history,checkpoint,restore:next=>{closeEyeEditor(false);commit(next);},undo:undoExperiment,redo:redoExperiment,recover:recoverInput,prepareTask,locate:locateLearningControl,hasLesson:()=>!!lensLesson,notice:key=>dialog('<p>'+esc(T(key))+'</p>'),export:exportExperiment,redraw:redrawScene,revealScene,selectSide:selectComparisonSide,closeEditor:()=>closeEyeEditor(false),details:()=>{closeEyeEditor(false);const el=$('change-details');if(el&&!el.hidden){el.open=true;el.closest('details.observation-details').open=true;el.scrollIntoView({block:'nearest'});}}});
 O.debug={store,view,eyeGeometry,history,learningUI,learningContext,displayContext,redoExperiment,recoverInput,get eye3d(){return eye3d;},selectEyeMode,openEyeEditor,closeEyeEditor,get scene(){return D.clone(scene);},get result(){return lastResult;},get eyePreview(){return previewEye;},get timings(){return timing.slice();},get renderer(){return renderer;},get resource(){return resource;},update,loadScene,importJSON,capture,compare,compareLensSchemes,lessonStep,finishLensLesson,get lensLesson(){return lensLesson?{id:lensLesson.id,step:lensLesson.step}:null;},compareCorrection,comparePupils,effective,restore,distanceToRuler,rulerToDistance,setExperiment:n=>{experiment=n;renderShell();},factory,undoExperiment,get comparison(){return comparisonData;},lastError:null};
 Object.assign(view,readPrefs(true));
 O.locale.set(view.locale);renderShell();departureBaseline=experimentKey();loadScene(scene);
 globalThis.AfterimageConsent?.ready.then(()=>{if(home&&globalThis.AfterimageConsent.status().confirmedNow)returnHome();});
 window.addEventListener('storage',event=>{if(event.key===null||Object.values(preferenceKeys).includes(event.key))syncPrefs();});
 window.addEventListener('pageshow',syncPrefs);
 window.addEventListener('focus',syncPrefs);
})();
