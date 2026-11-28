/* Persistent learning records only. Device state and replay remain session-owned.
 * No elapsed-time measurements, DOM, storage or device dispatch occur here.
 * Scores describe explicit, already modeled checks; they are not factory criteria.
 */
(function (global) {
  'use strict';
  const LAB=global.LAB=global.LAB||{},schemaVersion=4,scoringVersion='modeled-checks-v2';
  const legacyScoringVersion='modeled-checks-v1';
  const supportedScoring=value=>[legacyScoringVersion,scoringVersion].includes(value);
  const modes=['guided','independent','explore'],statuses=['ready','active','completed','abandoned'];
  const reasons=['new-workorder','mode-change','reset','custom-workorder','import','abandoned','operator-change','new-practice'];
  const recordKeys=['attemptId','caseId','title','custom','mode','deviceType','requiredEyes','status','createdAt','startedAt','updatedAt','endedAt','payload','result','seen','origin','reason','reviewedRunIds'];
  const resultKeys=['scoringVersion','score','accuracy','passed','failed','unknown','verdict','eyes','assistance','scope'];
  const attemptPattern=/^(?:attempt-)?[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
  const MAX_BYTES=32*1024*1024,MAX_ATTEMPTS=10000;
  // Only detached, deeply frozen history arrays minted by validate are trusted.
  // JSON imports and caller replacements always take the full validation path.
  const histories=new WeakMap();
  const byteLength=value=>typeof TextEncoder!=='undefined'?new TextEncoder().encode(value).length:value.length;
  function freezeTree(value){if(value&&typeof value==='object'){for(const item of Object.values(value))freezeTree(item);Object.freeze(value);}return value;}
  const profiles={'PC':'le9000sx-pc-ce1-2006','PLB-2R':'le9000sx-plb2r-ce1-2006'};
  const baseChecks=['workpiece','outline','position','coverage','orientation-mark','orientation-block','orientation','material','frame','reference','fixture'];
  const scope='教學得分只表示已判定模型項目的通過比例；未知項目不計入分母。不同模式分開統計，不代表實物驗收、操作速度或實物加工品質。';
  const copy=v=>v==null?v:JSON.parse(JSON.stringify(v));
  const finite=v=>typeof v==='number'&&Number.isFinite(v);
  const plain=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
  function fail(message,capacity=false){const error=Error(message);error.code=capacity?'PLAYER_PROGRESS_CAPACITY':'PLAYER_PROGRESS_INVALID';throw error;}
  function keys(value,allowed){if(!plain(value)||Object.keys(value).some(k=>!allowed.includes(k))||allowed.some(k=>!Object.prototype.hasOwnProperty.call(value,k)))fail('用户進度格式不完整或含未支援欄位。');}
  function text(value,limit=1000){return typeof value==='string'&&value.length>0&&value.length<=limit;}
  function date(value){return typeof value==='string'&&value.length<=30&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString()===value;}
  function at(options){const value=options?.at||new Date().toISOString();if(!date(value))fail('用户紀錄日期無效。');return value;}
  function id(options){const value=options?.id||('attempt-'+global.crypto?.randomUUID?.());if(!attemptPattern.test(value))fail('練習識別碼無效。');return value;}
  function safeTree(value,depth=0,budget={used:0}){
    if(depth>32)fail('用户進度資料層級過深。');
    // A lower bound on encoded size stops oversized in-memory inputs before
    // walking/copying them all. Exact UTF-8 capacity is checked before publish.
    budget.used+=typeof value==='string'?value.length+2:1;
    if(budget.used>MAX_BYTES)fail('用户歷史已達保存容量，請先備份並整理資料；既有紀錄未刪除。',true);
    if(value===null||typeof value==='string'||typeof value==='boolean')return;
    if(typeof value==='number'){if(!finite(value))fail('用户紀錄包含非有限數值。');return;}
    if(!value||typeof value!=='object')fail('用户紀錄包含無效資料。');
    for(const [key,item] of Object.entries(value)){if(['__proto__','constructor','prototype'].includes(key))fail('用户紀錄包含無效欄位。');safeTree(item,depth+1,budget);}
  }
  function payloadIdentity(payload){
    if(!text(payload,1024*1024))fail('練習資料超出既有保存上限。');
    let value;try{value=LAB.session.inspect(payload);}catch(_){fail('用户紀錄沒有有效的原始練習資料。');}
    return value;
  }
  function glassChamferComplete(run){
    const stages=run.snapshot?.executedStages,model=run.result?.machining;
    if(!Array.isArray(stages))return null;
    if(!stages.includes('SFB'))return false;
    if(!model?.valid||!model.sections?.length)return null;
    return model.sections.every(section=>section.sfb?.front>0&&section.sfb?.rear>0);
  }
  function normalizedChecks(run,version=scoringVersion){
    const r=run.result||{},items=r.items||[],g=r.geometry||{},checks=[];
    const item=id=>items.find(x=>x.id===id);
    const add=(id,label,value)=>{
      const source=item(id);checks.push({id,label:source?.label||label,status:value===true?'pass':value===false?'fail':'unknown',detail:source?.detail||'本次加工記錄沒有可判定資料。'});
    };
    const binaryItem=id=>{const value=item(id);return value?.status==='pass'?true:value?.status==='fail'?false:null;};
    add('workpiece','工件與制塊身份',binaryItem('workpiece'));
    add('outline','目標輪廓',g.valid?r.outlineMatches:null);
    add('position','定位參考點',g.valid?r.positioned:null);
    add('coverage','毛坯覆蓋',r.coverage?.boundaryUncertain?null:r.coverage?.covered);
    add('orientation-mark','杯體上方標記操作',r.markAlignmentMatches);
    add('orientation-block','制塊方向操作',r.blockingOrientationMatches);
    add('orientation','光學方向',r.opticalOrientationMatches);
    // These known mismatches are called "risk" by the mechanical result. They
    // remain known wrong choices, not unknown checks that can disappear from a score.
    add('material','材料選擇',r.materialMatches);
    add('frame','鏡框類別',r.structureMatches);
    add('reference','定位方式',r.layoutSuitable);
    add('fixture','夾具幾何範圍',r.fixture?.available?r.fixture.selectedFits:null);
    const lens=run.snapshot?.caseData?.lens;
    if(lens&&(lens.material==='PC'||lens.ex)){
      const cupItem=item('cup')||item('ex-cup');
      checks.push({id:'required-cup',label:'規定杯型',status:run.snapshot.block?.cup==='lens'?'pass':run.snapshot.block?'fail':'unknown',detail:cupItem?.detail||'PC 與 EX 鏡片使用 lens cup；本項只核對已記錄的杯型，不宣稱已驗證實物粘貼強度。'});
    }
    if(lens?.ex)add('ex-mode','EX 鏡片加工模式',run.snapshot.settings?.mode==='EX');
    for(const key of ['section-target','old-lens'])if(item(key))add(key,item(key).label,binaryItem(key));
    if(version===scoringVersion){
      if(item('section-model')){
        const model=r.machining;
        add('section-model','合成截面几何',model?.valid===false||model?.geometryFits===false?false:model?.valid===true&&model?.geometryFits===true?true:null);
      }
      if(run.snapshot?.caseData?.frame?.assembly||item('assembly-declared'))add('assembly-declared','工单装配几何',binaryItem('assembly-declared'));
      if(lens?.material==='GLS'){
        const complete=glassChamferComplete(run);
        checks.push({id:'required-glass-chamfer',label:'玻璃双面安全倒角',status:complete===true?'pass':complete===false?'fail':'unknown',detail:item('glass-edge-chamfer')?.detail||'本次加工记录无法确认玻璃前后缘均已倒角；实物毛刺仍须另行检查。'});
      }
    }
    if(run.snapshot?.caseData?.frame?.type==='NYL'){
      const pending=(r.pendingOperations||[]).some(x=>x.id==='grooving-pending');
      checks.push({id:'required-groove',label:'必要溝槽工序',status:pending?'fail':r.machining?.kind==='groove'?'pass':'unknown',detail:pending?'目前僅完成平邊，工單要求的溝槽工序尚未完成。':'依本次實際加工截面判定是否完成溝槽工序；槽尺寸與實物張力另行檢查。'});
    }
    return checks;
  }
  function observe(state,options={},version=scoringVersion){
    const c=state.caseData||{},mode=modes.includes(state.practiceMode)?state.practiceMode:'guided';
    const requiredEyes=['R','L'],reviewed=[...new Set([...(options.reviewedRunIds||[]),...(state.reviewedRunIds||[])])];
    const selected=requiredEyes.map(eye=>{
      const run=state.completed?.[eye],piece=state.workpieces?.[eye];
      const processing=['running','awaiting','stopped'].includes(state.phase)&&state.snapshot?.eye===eye;
      const complete=!!(run?.result?.complete&&piece&&piece.id===run.workpieceId&&piece.status==='processed'&&!processing);
      return {eye,run,complete};
    });
    const both=selected.every(x=>x.complete),submitted=mode!=='independent'||selected.every(x=>x.run&&reviewed.includes(x.run.runId));
    const complete=both&&submitted;
    return {caseId:state.caseId||c.id,title:c.title||state.caseId||'',custom:!!c.custom,mode,deviceType:state.deviceType||'PC',requiredEyes,
      started:!!options.started||selected.some(x=>x.run),readyForReview:both&&!submitted,complete,reviewedRunIds:reviewed,
      eyes:selected.map(({eye,run,complete:eyeComplete})=>{
        if(!complete)return {eye,complete:eyeComplete,runId:run?.runId||null,workpieceId:run?.workpieceId||null};
        const pending=copy(run.result.pendingOperations||[]);
        if(version===scoringVersion&&run.snapshot?.caseData?.lens?.material==='GLS'&&glassChamferComplete(run)!==true){
          const task=pending.find(item=>item.id==='glass-edge-chamfer');
          if(task)task.id='glass-chamfer-pending';
          else pending.push({id:'glass-chamfer-pending',label:'玻璃双面安全倒角',detail:'本次加工记录无法确认玻璃前后缘均已倒角；实物毛刺仍须另行检查。'});
        }
        return {eye,runId:run.runId,workpieceId:run.workpieceId,checks:normalizedChecks(run,version),review:copy(LAB.practice.review(state,run.runId)),pending,unknown:copy(run.result.unknown||[])};
      }),workorder:copy(c.customWorkorderSpec||null)};
  }
  function resultVerdict(eyes,failed,unknown,version){
    const incomplete=eyes.some(x=>x.pending.some(p=>p.id==='grooving-pending'||version===scoringVersion&&p.id==='glass-chamfer-pending'));
    return incomplete?'incomplete':failed?'fail':unknown?'unverified':'pass';
  }
  function resultFor(observation,version=scoringVersion){
    if(!observation.complete)return null;
    const eyes=copy(observation.eyes),checks=eyes.flatMap(x=>x.checks),passed=checks.filter(x=>x.status==='pass').length,failed=checks.filter(x=>x.status==='fail').length,unknown=checks.length-passed-failed;
    const rate=passed+failed?Math.round(passed/(passed+failed)*10000)/100:null;
    return {scoringVersion:version,score:observation.mode==='explore'?null:rate,accuracy:observation.mode==='explore'?null:rate,passed,failed,unknown,
      verdict:resultVerdict(eyes,failed,unknown,version),eyes,
      assistance:observation.mode==='guided'?'guided-preset':observation.mode==='independent'?'independent':'unscored-exploration',scope};
  }
  function sameContext(record,observation){return record.caseId===observation.caseId&&record.mode===observation.mode&&record.deviceType===observation.deviceType;}
  function record(observation,payload,options={}){
    const now=at(options),started=!!observation.started||!!observation.complete;
    return {attemptId:id(options),caseId:observation.caseId,title:observation.title,custom:!!observation.custom,mode:observation.mode,deviceType:observation.deviceType,requiredEyes:['R','L'],
      status:observation.complete?'completed':started?'active':'ready',createdAt:now,startedAt:started?now:null,updatedAt:now,endedAt:observation.complete?now:null,
      payload,result:resultFor(observation),seen:false,origin:options.origin==='legacy'?'legacy':'new',reason:null,reviewedRunIds:copy(observation.reviewedRunIds||[])};
  }
  function guideDefaults(current,choice='off'){return {version:1,choice,attemptId:current.attemptId,orderRead:false};}
  function create(observation,payload,options={}){
    const current=record(observation,payload,options);
    return validate({schemaVersion,scoringVersion,current,history:[],notebook:{version:1,records:[]},playerName:options.origin==='legacy'?null:'',guide:guideDefaults(current,options.origin==='legacy'?'off':'pending')});
  }
  function setNotebook(progress,value){return validate({...validate(progress),notebook:LAB.learning.notebook(value)});}
  function setPlayerName(progress,value){
    if(typeof value!=='string')fail('Invalid user name.');
    const name=value.replace(/[\u0000-\u001f\u007f]/g,' ').trim().replace(/\s+/g,' ');
    if(!name||name.length>60)fail('Invalid user name.');
    return validate({...validate(progress),playerName:name});
  }
  function setGuide(progress,patch){
    if(!plain(patch)||Object.keys(patch).some(key=>!['choice','orderRead'].includes(key)))fail('Invalid guide preference.');
    const next=validate(progress);next.guide={...next.guide,...patch};return validate(next);
  }
  function update(progress,observation,payload,options={}){
    const next=validate(progress),current=next.current;
    next.scoringVersion=scoringVersion;
    if(!sameContext(current,observation))fail('工單或模式已改變，必須先封存目前練習。');
    const result=resultFor(observation),started=current.startedAt!==null||observation.started||observation.complete;
    const status=observation.complete?'completed':started?'active':'ready';
    const reviewed=[...new Set([...current.reviewedRunIds,...(observation.reviewedRunIds||[])])];
    if(current.payload===payload&&current.status===status&&JSON.stringify(current.result)===JSON.stringify(result)&&JSON.stringify(current.reviewedRunIds)===JSON.stringify(reviewed))return next;
    const now=at(options);current.payload=payload;current.updatedAt=now;current.status=status;
    current.reviewedRunIds=reviewed;
    if(started&&!current.startedAt)current.startedAt=now;
    // Repair/retouch stays in the same attempt. Only the current result changes;
    // sealed historical attempts are immutable, and "seen" does not steal focus again.
    current.result=result;current.endedAt=status==='completed'?(current.endedAt||now):null;
    return validate(next);
  }
  function rotate(progress,observation,payload,options={}){
    const next=validate(progress),now=at(options),reason=options.reason||'new-practice';
    next.scoringVersion=scoringVersion;
    if(!reasons.includes(reason))fail('練習切換原因無效。');
    if(next.current.status!=='ready'){
      const previous=copy(next.current);if(previous.status!=='completed'){previous.status='abandoned';previous.result=null;previous.endedAt=now;}
      previous.reason=reason;previous.updatedAt=now;next.history=next.history.concat(previous);
    }
    next.current=record(observation,payload,{...options,at:now});
    next.guide=guideDefaults(next.current,next.guide.choice);return validate(next);
  }
  function markSeen(progress,attemptId){
    const next=validate(progress),target=[next.current,...next.history].find(x=>x.attemptId===attemptId);
    if(!target||target.status!=='completed')fail('此練習尚無可查看的結算。');
    if(target===next.current){target.seen=true;return next;}
    next.history=next.history.map(value=>value===target?{...value,seen:true}:value);return validate(next);
  }
  function approve(progress,runIds){
    const next=validate(progress);
    if(!Array.isArray(runIds)||runIds.length!==2||runIds.some(value=>typeof value!=='string'||!/^run-[1-9][0-9]*$/.test(value))||new Set(runIds).size!==2)fail('請先完成雙眼加工，再提交本輪檢查。');
    next.current.reviewedRunIds=[...new Set([...next.current.reviewedRunIds,...runIds])];return validate(next);
  }
  function validateResult(value,mode){
    keys(value,resultKeys);
    if(!supportedScoring(value.scoringVersion)||!['pass','fail','unverified','incomplete'].includes(value.verdict)||!Array.isArray(value.eyes)||value.eyes.length!==2||!value.eyes.every(plain)||value.eyes.map(x=>x.eye).join(',')!=='R,L'||typeof value.scope!=='string')fail('用户結算格式無效。');
    const all=[],runs=new Set();
    for(const eye of value.eyes){
      keys(eye,['eye','runId','workpieceId','checks','review','pending','unknown']);
      if(!text(eye.runId)||!/^run-[1-9][0-9]*$/.test(eye.runId)||runs.has(eye.runId)||!text(eye.workpieceId)||!Array.isArray(eye.checks)||eye.checks.length>50||!Array.isArray(eye.pending)||!Array.isArray(eye.unknown)||!plain(eye.review)||eye.review.available!==true||eye.review.eye!==eye.eye||eye.review.runId!==eye.runId||eye.review.workpieceId!==eye.workpieceId)fail('用户結算缺少加工依據。');
      runs.add(eye.runId);
      if(eye.pending.some(p=>!plain(p)||!text(p.id)||!text(p.label)||typeof p.detail!=='string')||eye.unknown.some(x=>typeof x!=='string'))fail('用户結算未驗項目無效。');
      const ids=new Set();
      for(const check of eye.checks){keys(check,['id','label','status','detail']);if(!text(check.id)||ids.has(check.id)||!text(check.label)||!['pass','fail','unknown'].includes(check.status)||typeof check.detail!=='string')fail('用户結算檢查項目無效。');ids.add(check.id);all.push(check);}
      if(baseChecks.some(id=>!ids.has(id)))fail('用户結算缺少必要檢查項目。');
    }
    const passed=all.filter(x=>x.status==='pass').length,failed=all.filter(x=>x.status==='fail').length,unknown=all.length-passed-failed;
    const rate=mode==='explore'||!passed&&!failed?null:Math.round(passed/(passed+failed)*10000)/100;
    const expectedVerdict=resultVerdict(value.eyes,failed,unknown,value.scoringVersion);
    if(value.passed!==passed||value.failed!==failed||value.unknown!==unknown||value.score!==rate||value.accuracy!==rate||value.verdict!==expectedVerdict||value.assistance!==(mode==='guided'?'guided-preset':mode==='independent'?'independent':'unscored-exploration'))fail('用户結算統計與檢查依據不一致。');
  }
  function validate(progress){
    // Old archives acquire an opt-in preference, never a surprise first-run prompt.
    if(progress?.schemaVersion===1){
      keys(progress,['schemaVersion','scoringVersion','current','history']);
      progress={...progress,schemaVersion:2,guide:guideDefaults(progress.current||{})};
    }
    if(progress?.schemaVersion===2){
      keys(progress,['schemaVersion','scoringVersion','current','history','guide']);
      progress={...progress,schemaVersion:3,playerName:null};
    }
    if(progress?.schemaVersion===3){
      keys(progress,['schemaVersion','scoringVersion','current','history','guide','playerName']);
      progress={...progress,schemaVersion,notebook:{version:1,records:[]}};
    }
    keys(progress,['schemaVersion','scoringVersion','current','history','guide','playerName','notebook']);
    LAB.learning.notebook(progress.notebook);
    if(progress.schemaVersion!==schemaVersion||!supportedScoring(progress.scoringVersion)||!Array.isArray(progress.history))fail('不支援的用户進度版本。');
    if(progress.playerName!==null&&(typeof progress.playerName!=='string'||progress.playerName.length>60||/[\u0000-\u001f\u007f]/.test(progress.playerName)||progress.playerName!==progress.playerName.trim().replace(/\s+/g,' ')))fail('Invalid user name.');
    keys(progress.guide,['version','choice','attemptId','orderRead']);
    if(progress.guide.version!==1||!['pending','on','off'].includes(progress.guide.choice)||progress.guide.attemptId!==progress.current?.attemptId||typeof progress.guide.orderRead!=='boolean')fail('Invalid guide preference.');
    if(progress.history.length>MAX_ATTEMPTS)fail('用户歷史已達保存容量，請先備份並整理資料；既有紀錄未刪除。',true);
    const cached=histories.get(progress.history);
    safeTree(cached?progress.current:progress);
    if(cached?.ids.has(progress.current?.attemptId))fail('用户練習身份或狀態無效。');
    const ids=new Set();
    for(const [index,value] of (cached?[progress.current]:[progress.current,...progress.history]).entries()){
      keys(value,recordKeys);
      if(!attemptPattern.test(value.attemptId)||ids.has(value.attemptId)||!text(value.caseId)||!text(value.title,1000)||typeof value.custom!=='boolean'||!modes.includes(value.mode)||!['PLB-2R','PC'].includes(value.deviceType)||JSON.stringify(value.requiredEyes)!=='["R","L"]'||!statuses.includes(value.status)||typeof value.seen!=='boolean'||!['new','legacy'].includes(value.origin)||value.reason!==null&&!reasons.includes(value.reason))fail('用户練習身份或狀態無效。');
      ids.add(value.attemptId);
      if(!date(value.createdAt)||!date(value.updatedAt)||value.startedAt!==null&&!date(value.startedAt)||value.endedAt!==null&&!date(value.endedAt))fail('用户紀錄日期無效。');
      if(value.createdAt>value.updatedAt||value.startedAt!==null&&(value.startedAt<value.createdAt||value.startedAt>value.updatedAt)||value.endedAt!==null&&(value.endedAt<value.startedAt||value.endedAt>value.updatedAt))fail('用户紀錄日期順序無效。');
      if(value.status==='ready'&&(value.startedAt!==null||value.seen)||value.status!=='ready'&&value.startedAt===null||['completed','abandoned'].includes(value.status)!==(value.endedAt!==null)||index>0&&!['completed','abandoned'].includes(value.status)||value.status!=='completed'&&value.result!==null)fail('用户練習生命週期不一致。');
      if(!Array.isArray(value.reviewedRunIds)||value.reviewedRunIds.length>32||new Set(value.reviewedRunIds).size!==value.reviewedRunIds.length||value.reviewedRunIds.some(x=>typeof x!=='string'||!/^run-[1-9][0-9]*$/.test(x)))fail('用户評閱授權紀錄無效。');
      const identity=payloadIdentity(value.payload);
      if(identity.case.id!==value.caseId||(identity.replayVersion===5?'guided':identity.practiceMode)!==value.mode||!!identity.workorder!==value.custom||identity.profile.id!==profiles[value.deviceType])fail('練習資料與用户紀錄身份不一致。');
      if(value.status==='completed'){
        validateResult(value.result,value.mode);
        if(value.mode==='independent'&&value.result.eyes.some(eye=>!value.reviewedRunIds.includes(eye.runId)))fail('獨立練習尚未提交本次加工結果。');
      }
    }
    const encoded=JSON.stringify(cached?{...progress,history:[]}:progress);
    if(encoded.length>MAX_BYTES||byteLength(encoded)+(cached?cached.bytes-2:0)>MAX_BYTES)fail('用户歷史已達保存容量，請先備份並整理資料；既有紀錄未刪除。',true);
    const next=JSON.parse(encoded);
    if(cached)next.history=progress.history;
    else{
      freezeTree(next.history);
      histories.set(next.history,{bytes:byteLength(JSON.stringify(next.history)),ids:new Set(next.history.map(value=>value.attemptId))});
    }
    return next;
  }
  // External admission only: never call this from lists, rendering or live updates.
  // Text is rebuilt from replay, while identities and assessed outcomes must agree.
  function outcome(value){
    if(!value)return null;
    const {scoringVersion,score,accuracy,passed,failed,unknown,verdict,assistance}=value;
    return {scoringVersion,score,accuracy,passed,failed,unknown,verdict,assistance,eyes:value.eyes.map(eye=>({eye:eye.eye,runId:eye.runId,workpieceId:eye.workpieceId,
      checks:eye.checks.map(({id,status})=>({id,status})),pending:eye.pending.map(({id})=>id)}))};
  }
  async function restore(progress,{isCurrent=()=>true,migrateCalibration=false}={}){
    const next=validate(progress),verified=[],cache=new Map();
    for(const entry of [next.current,...next.history]){
      // Yield between replays so a newer load, edit or operator switch can cancel.
      await new Promise(resolve=>global.setTimeout(resolve,0));
      if(!isCurrent())return null;
      const version=entry.result?.scoringVersion||scoringVersion,key=JSON.stringify([entry.payload,entry.reviewedRunIds,version]);
      let checked=cache.get(key);
      if(!cache.has(key)){
        let controller;
        // Rule 23 only tightens calibration evidence. Explicit copy migration
        // may replay rule 22 history, but never silently change assessed outcomes.
        const migrate=migrateCalibration&&LAB.session.replayVersion===23&&JSON.parse(entry.payload).replayVersion===22;
        try{controller=LAB.session.import(entry.payload,{allowLegacyReplay:migrate});}catch(_){fail('Historical session replay failed.');}
        checked={expected:resultFor(observe(controller.state,{reviewedRunIds:entry.reviewedRunIds},version),version),payload:migrate?LAB.session.export(controller):entry.payload};
        if(cache.size>=16)cache.delete(cache.keys().next().value);
        cache.set(key,checked);
      }
      if(!isCurrent())return null;
      const {expected,payload}=checked;
      if(entry.status==='completed'){
        if(!expected||JSON.stringify(outcome(entry.result))!==JSON.stringify(outcome(expected)))fail('Historical results do not match the recorded session.');
        verified.push({...entry,result:expected,payload});
      }else{
        if(expected)fail('Historical completion status does not match the recorded session.');
        verified.push({...entry,payload});
      }
    }
    next.current=verified[0];next.history=verified.slice(1);
    return validate(next);
  }
  function summary(progress){
    const records=[...progress.history,progress.current].filter(x=>x.status!=='ready');
    const byMode={};for(const mode of modes){
      const subset=records.filter(x=>x.mode===mode),completed=subset.filter(x=>x.status==='completed'),current=completed.filter(x=>x.result?.scoringVersion===scoringVersion),scored=current.filter(x=>x.result?.score!==null);
      const passed=current.reduce((n,x)=>n+(x.result?.passed||0),0),failed=current.reduce((n,x)=>n+(x.result?.failed||0),0);
      byMode[mode]={attempts:subset.length,completed:completed.length,abandoned:subset.filter(x=>x.status==='abandoned').length,active:subset.filter(x=>x.status==='active').length,
        legacy:completed.length-current.length,
        score:mode==='explore'||!scored.length?null:Math.round(scored.reduce((n,x)=>n+x.result.score,0)/scored.length*100)/100,
        accuracy:mode==='explore'||!passed&&!failed?null:Math.round(passed/(passed+failed)*10000)/100,
        passed:current.filter(x=>x.result?.verdict==='pass').length,incomplete:current.filter(x=>x.result?.verdict==='incomplete').length};
    }
    return {total:records.length,completed:records.filter(x=>x.status==='completed').length,abandoned:records.filter(x=>x.status==='abandoned').length,active:records.filter(x=>x.status==='active').length,byMode,recent:records.slice(-5).reverse().map(x=>({attemptId:x.attemptId,title:x.title,caseId:x.caseId,mode:x.mode,status:x.status,updatedAt:x.updatedAt,score:x.result?.score??null,verdict:x.result?.verdict||null}))};
  }
  LAB.playerProgress={schemaVersion,scoringVersion,limits:{bytes:MAX_BYTES,attempts:MAX_ATTEMPTS},observe,create,update,rotate,markSeen,approve,setGuide,setPlayerName,setNotebook,validate,restore,summary};
})(typeof globalThis!=='undefined'?globalThis:this);
