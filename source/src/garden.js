/* Authored chapter interpreter. No DOM, device controller, clock or storage. */
(() => {
  'use strict';
  const opening=__GARDEN_DIALOGUE_JSON__;
  const translations=__GARDEN_TRANSLATIONS_JSON__;
  const assets=Object.freeze({greenhouse:'__GARDEN_IMAGE_SUNLIT_GREENHOUSE__',
    CG01:'__GARDEN_IMAGE_IRIS_CG01__',CG02:'__GARDEN_IMAGE_IRIS_CG02__',CG03:'__GARDEN_IMAGE_IRIS_CG03__',CG04:'__GARDEN_IMAGE_IRIS_CG04__',
    CG05:'__GARDEN_IMAGE_IRIS_CG05__',CG06:'__GARDEN_IMAGE_IRIS_CG06__',CG07:'__GARDEN_IMAGE_IRIS_CG07__'});
  const record=v=>v&&typeof v==='object'&&!Array.isArray(v),copy=v=>structuredClone(v);
  const id=v=>typeof v==='string'&&/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(v);
  const text=v=>typeof v==='string'&&v.trim().length>0&&v.length<=4000;
  const fail=()=>{throw Error('Invalid garden story');};
  function validateMedia(value){
    if(!record(value)||Object.keys(value).some(k=>!Object.hasOwn(assets,k)))throw Error('Invalid garden media');
    let size=0;
    for(const src of Object.values(value)){
      if(src===null)continue;
      if(typeof src!=='string'||src.length>8000000||!(
        /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(src)||
        /^(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.(png|jpe?g|webp)$/i.test(src)))throw Error('Invalid garden media');
      size+=src.length;
    }
    if(size>32000000)throw Error('Garden media exceeds capacity');
    return copy(value);
  }
  function validate(value){
    const s=copy(value);
    if(!record(s)||s.character!=='iris'||!s.flow||s.schemaVersion!==1||s.storyId!==opening.storyId||!id(s.storyId)||!text(s.contentVersion)||!record(s.entry)||
      !Array.isArray(s.topics)||!s.topics.length||s.topics.length>64||!Array.isArray(s.nodes)||!s.nodes.length||s.nodes.length>1000)fail();
    const nodes=new Map(),topics=new Map();
    for(const n of s.nodes){if(!record(n)||!id(n.id)||nodes.has(n.id))fail();nodes.set(n.id,n);}
    const target=x=>typeof x==='string'&&nodes.has(x);
    if(!target(s.entry.first)||!target(s.entry.return)||!target('EXIT'))fail();
    if(s.entry.recalls!==undefined){
      if(!Array.isArray(s.entry.recalls)||s.entry.recalls.length>32)fail();
      const seen=new Set();
      for(const r of s.entry.recalls){
        if(!record(r)||!target(r.after)||r.after==='EXIT'||!target(r.node)||seen.has(r.after))fail();
        seen.add(r.after);
      }
    }
    for(const t of s.topics){
      if(!record(t)||!id(t.id)||topics.has(t.id)||!text(t.title)||!text(t.group)||!target(t.startNode))fail();topics.set(t.id,t);
    }
    for(const n of s.nodes){
      if(!Array.isArray(n.lines)||!n.lines.length||n.lines.length>100||
        n.topicId!==undefined&&!topics.has(n.topicId)||
        n.completeTopic!==undefined&&(n.completeTopic!==n.topicId||!topics.has(n.completeTopic)))fail();
      for(const l of n.lines)if(!record(l)||!['iris','narrator'].includes(l.speaker)||!text(l.text)||typeof l.expression!=='string')fail();
      if([n.choices!==undefined,n.next!==undefined,n.end!==undefined].filter(Boolean).length!==1)fail();
      if(n.next!==undefined&&!target(n.next)||n.end!==undefined&&n.end!=='return_home')fail();
      if(n.choices!==undefined){
        if(!Array.isArray(n.choices)||!n.choices.length||n.choices.length>(s.flow?5:4))fail();
        const seen=new Set();
        for(const c of n.choices){
          if(!record(c)||!['A','B','C','D',...(s.flow?['E']:[])].includes(c.id)||seen.has(c.id)||!text(c.label)||!target(c.next)||
            c.action!==undefined&&(!s.flow||c.action!=='leave'||c.next!=='EXIT'))fail();seen.add(c.id);
        }
      }
    }
    if(s.flow)validateFlow(s.flow,nodes);
    if(s.checkpointUpgrade){
      const u=s.checkpointUpgrade;
      if(!s.flow||!record(u)||!record(u.source)||u.source.checkpointUpgrade||u.source.storyId!==s.storyId||u.source.contentVersion===s.contentVersion||!record(u.lineMap))fail();
      const old=validate(u.source);
      for(const n of old.nodes){
        const targetNode=nodes.get(n.id),map=u.lineMap[n.id];
        if(!targetNode||map!==undefined&&(!Array.isArray(map)||map.length!==n.lines.length))fail();
        for(let i=0;i<n.lines.length;i++){
          const range=map?.[i]||[i,i];
          if(!Array.isArray(range)||range.length!==2||!range.every(Number.isInteger)||range[0]<0||range[1]<range[0]||range[1]>=targetNode.lines.length)fail();
        }
      }
    }
    if(s.staging){
      if(!record(s.staging)||Object.keys(s.staging).length!==nodes.size)fail();
      for(const n of s.nodes){const spans=s.staging[n.id];let end=0;
        if(!Array.isArray(spans))fail();
        for(const p of spans){if(!record(p)||p.start!==end||!Number.isInteger(p.end)||p.end<=end||p.end>n.lines.length||!['BG','CG01','CG02','CG03','CG04','CG05','CG06','CG07'].includes(p.pose))fail();end=p.end;}
        if(end!==n.lines.length)fail();
      }
    }
    const edges=n=>[...(n.choices?.map(c=>c.next)||(n.next?[n.next]:[])),...(s.flow?.routes[n.id]||[]).map(r=>r.to)];
    const reachable=new Set(),visit=key=>{if(reachable.has(key))return;reachable.add(key);edges(nodes.get(key)).forEach(visit);};
    visit(s.entry.first);visit(s.entry.return);
    if(s.flow)s.topics.forEach(t=>visit(t.startNode));
    let reached;
    do{reached=reachable.size;for(const r of s.entry.recalls||[])if(reachable.has(r.after))visit(r.node);}while(reached!==reachable.size);
    if(reachable.size!==nodes.size)fail();
    const exits=new Set(s.nodes.filter(n=>n.end==='return_home').map(n=>n.id));
    let changed=true;while(changed){changed=false;for(const n of s.nodes)if(!exits.has(n.id)&&edges(n).some(k=>exits.has(k))){exits.add(n.id);changed=true;}}
    if(exits.size!==nodes.size)fail();
    return s;
  }
  const initialFlow=()=>({visit:0,flags:{paperPromise:false,archivePhase:'unseen'}});
  const matches=(state,when={})=>Object.entries(when).every(([k,v])=>k==='flags'?Object.entries(v).every(([key,val])=>state.flags[key]===val):state[k]===v);
  const eventFlow=(flow,state,nodeId)=>{const e=flow.events[nodeId]||{};return {visit:e.visit??state.visit,flags:{...state.flags,...e.flags}};};
  const flowNext=(flow,state,node)=>flow.routes[node.id]?.find(r=>matches(state,r.when))?.to||node.next;
  const flowProofs=new Set();
  function validateFlow(flow,nodes){
    const target=k=>typeof k==='string'&&nodes.has(k);
    const state=v=>{
      if(!record(v)||Object.keys(v).some(k=>!['visit','flags'].includes(k)))fail();
      if(v.visit!==undefined&&(!Number.isInteger(v.visit)||v.visit<0||v.visit>1000))fail();
      if(v.flags!==undefined&&(!record(v.flags)||Object.entries(v.flags).some(([k,x])=>!id(k)||['__proto__','constructor','prototype'].includes(k)||!['string','boolean','number'].includes(typeof x)||typeof x==='number'&&!Number.isFinite(x))))fail();
    };
    if(!record(flow)||!target(flow.start)||!target(flow.end)||!Array.isArray(flow.acts)||!flow.acts.length||!Array.isArray(flow.chapterEnds)||!flow.chapterEnds.every(target))fail();
    for(const a of flow.acts)if(!record(a)||!target(a.entry)||!text(a.title))fail();
    for(const kind of ['events','guards','routes'])if(!record(flow[kind]))fail();
    for(const kind of ['events','guards'])for(const [k,v] of Object.entries(flow[kind])){if(!target(k))fail();state(v);}
    for(const [k,rules] of Object.entries(flow.routes)){
      if(!target(k)||!nodes.get(k).next||!Array.isArray(rules)||rules.length>100)fail();
      for(const r of rules){if(!record(r)||!target(r.to))fail();state(r.when);}
    }
    // Check every reachable conditional path, not just the static node graph.
    const proof=JSON.stringify([flow,[...nodes.values()].map(n=>[n.id,n.next,n.end,n.choices])]);
    if(flowProofs.has(proof))return;
    const seen=new Set(),queue=[{nodeId:flow.start,state:initialFlow()}];let endings=0;
    for(let i=0;i<queue.length;i++){
      if(i>50000)fail();const {nodeId,state:s}=queue[i],key=JSON.stringify([nodeId,s]);if(seen.has(key))continue;seen.add(key);
      if(!matches(s,flow.guards[nodeId]))fail();
      const n=nodes.get(nodeId),nextState=eventFlow(flow,s,nodeId);
      if(n.end){endings++;continue;}
      for(const next of n.choices?.filter(c=>c.action!=='leave').map(c=>c.next)||[flowNext(flow,nextState,n)])queue.push({nodeId:next,state:nextState});
    }
    if(!endings)fail();
    if(flowProofs.size>=8)flowProofs.delete(flowProofs.values().next().value);flowProofs.add(proof);
  }
  function create(input=opening){
    const story=validate(input),nodes=new Map(story.nodes.map(n=>[n.id,n])),topicIds=new Set(story.topics.map(t=>t.id));
    let visited=false,cursor=null,resume=null,read=new Set(),completed=new Set(),logs=[],preferences={typing:true,muted:true,volume:.35};
    let token=0,revision=0,closed=true,notice='',restored=false;
    let flowState=initialFlow(),trail=[],finished=false,review=false,bookmark=null;
    let farewell=false,farewellBookmark=null,reviewIndex=-1,reviewEnded=false;
    const changed=()=>{revision++;};
    const at=(nodeId,lineIndex=0,phase='typing')=>({nodeId,lineIndex,phase});
    const move=(nodeId,lineIndex=0,phase='typing',enterNode=false)=>{
      if(story.flow&&enterNode){
        if(!review&&!matches(flowState,story.flow.guards[nodeId]))throw Error('Garden entry condition not met: '+nodeId);
        flowState=eventFlow(story.flow,flowState,nodeId);if(!review)trail.push(nodeId);
      }
      cursor=at(nodeId,lineIndex,phase);closed=false;token++;changed();
    };
    const current=()=>cursor&&nodes.get(cursor.nodeId);
    const append=entry=>{if(review||farewell)return;logs.push(entry);if(logs.length>300)logs.splice(0,logs.length-300);};
    function reveal(){
      if(!cursor||closed||cursor.phase!=='typing')return false;
      const n=current(),l=n.lines[cursor.lineIndex];
      cursor.phase=!review&&cursor.lineIndex===n.lines.length-1&&n.choices?'choosing':'lineReady';
      append({kind:'line',nodeId:n.id,lineIndex:cursor.lineIndex});changed();return true;
    }
    // Existing saved read-node order is sufficient for small, authored recalls.
    // Completing a reread makes it the newest conversation; merely opening does not.
    function mark(){if(review||farewell)return;const n=current();read.delete(n.id);read.add(n.id);if(n.completeTopic)completed.add(n.completeTopic);}
    const returnNode=()=>{
      for(const nodeId of [...read].reverse()){
        const recall=story.entry.recalls?.find(r=>r.after===nodeId);
        if(recall)return recall.node;
      }
      return story.entry.return;
    };
    const validCursor=c=>record(c)&&nodes.has(c.nodeId)&&c.nodeId!=='EXIT'&&Number.isInteger(c.lineIndex)&&
      c.lineIndex>=0&&c.lineIndex<nodes.get(c.nodeId).lines.length&&['typing','lineReady','choosing'].includes(c.phase)&&
      (c.phase!=='choosing'||c.lineIndex===nodes.get(c.nodeId).lines.length-1&&!!nodes.get(c.nodeId).choices);
    const snapshot=()=>farewell?copy(farewellBookmark):review?copy(bookmark):({saveVersion:1,storyId:story.storyId,contentVersion:story.contentVersion,hasVisitedGarden:visited,
      cursor:copy(cursor&&cursor.nodeId!=='EXIT'&&!closed?cursor:resume),readNodeIds:[...read],completedTopicIds:[...completed],logs:copy(logs),preferences:copy(preferences),
      ...(story.flow?{flow:{trail:[...trail],finished}}:{})});
    function replayFlow(saved){
      if(!record(saved.flow)||!Array.isArray(saved.flow.trail)||saved.flow.trail.length>1000||typeof saved.flow.finished!=='boolean')return null;
      let state=initialFlow(),previous=null;
      for(const key of saved.flow.trail){
        if(!nodes.has(key)||!matches(state,story.flow.guards[key]))return null;
        if(previous){if(previous.end||!(previous.choices?.filter(c=>c.action!=='leave').map(c=>c.next)||[flowNext(story.flow,state,previous)]).includes(key))return null;}
        else if(key!==story.flow.start)return null;
        state=eventFlow(story.flow,state,key);previous=nodes.get(key);
      }
      if(saved.hasVisitedGarden!==!!previous||!previous&&saved.cursor||saved.flow.finished&&(!previous?.end||saved.cursor)||!saved.flow.finished&&previous&&saved.cursor?.nodeId!==previous.id)return null;
      return state;
    }
    function upgrade(saved){
      const u=story.checkpointUpgrade;
      if(!u||saved?.contentVersion!==u.source.contentVersion)return null;
      const old=create(u.source);if(old.restore(saved)!=='ok')return null;
      const next=old.snapshot();next.contentVersion=story.contentVersion;
      if(next.cursor){const c=next.cursor,range=u.lineMap[c.nodeId]?.[c.lineIndex]||[c.lineIndex,c.lineIndex];
        c.lineIndex=range[c.phase==='typing'?0:1];
        const n=nodes.get(c.nodeId);
        if(c.phase!=='typing')c.phase=c.lineIndex===n.lines.length-1&&n.choices?'choosing':'lineReady';
      }
      next.logs=next.logs.flatMap(e=>{
        if(e.kind!=='line')return [e];const range=u.lineMap[e.nodeId]?.[e.lineIndex]||[e.lineIndex,e.lineIndex];
        return Array.from({length:range[1]-range[0]+1},(_,i)=>({...e,lineIndex:range[0]+i}));
      }).slice(-300);
      return next;
    }
    function restore(saved){
      // A damaged optional chapter must never prevent a valid machine archive
      // from loading. Validate the candidate completely before accepting it.
      let result='ok',candidate=saved;
      if(story.checkpointUpgrade&&saved?.contentVersion===story.checkpointUpgrade.source.contentVersion){
        candidate=upgrade(saved);if(!candidate)result='invalid';
      }
      saved=candidate;
      if(saved==null)candidate=null;
      else{
        const base=record(saved)&&saved.saveVersion===1&&saved.storyId===story.storyId&&text(saved.contentVersion)&&
          typeof saved.hasVisitedGarden==='boolean'&&Array.isArray(saved.completedTopicIds)&&saved.completedTopicIds.length<=64;
        if(!base){candidate=null;result='invalid';}
        else if(saved.contentVersion!==story.contentVersion){
          candidate=story.flow?null:{...saved,hasVisitedGarden:true,cursor:null,readNodeIds:[],logs:[],completedTopicIds:saved.completedTopicIds.filter(x=>topicIds.has(x)),preferences:{typing:true,muted:true,volume:.35}};
          result='updated';
        }else{
          const p=saved.preferences;
          const validLog=e=>record(e)&&nodes.has(e.nodeId)&&(e.kind==='line'&&Number.isInteger(e.lineIndex)&&
            e.lineIndex>=0&&e.lineIndex<nodes.get(e.nodeId).lines.length||e.kind==='choice'&&nodes.get(e.nodeId).choices?.some(c=>c.id===e.choiceId));
          if(saved.cursor!==null&&!validCursor(saved.cursor)||!Array.isArray(saved.readNodeIds)||saved.readNodeIds.length>1000||
            !saved.readNodeIds.every(x=>nodes.has(x))||!saved.completedTopicIds.every(x=>topicIds.has(x))||
            !Array.isArray(saved.logs)||saved.logs.length>300||!saved.logs.every(validLog)||!record(p)||
            typeof p.typing!=='boolean'||typeof p.muted!=='boolean'||!Number.isFinite(p.volume)||p.volume<0||p.volume>1||story.flow&&!replayFlow(saved)){
            candidate=null;result='invalid';
          }
        }
      }
      visited=!!candidate?.hasVisitedGarden;read=new Set(candidate?.readNodeIds||[]);completed=new Set(candidate?.completedTopicIds||[]);
      review=false;bookmark=null;farewell=false;farewellBookmark=null;reviewIndex=-1;reviewEnded=false;
      flowState=candidate&&story.flow?replayFlow(candidate):initialFlow();trail=copy(candidate?.flow?.trail||[]);finished=!!candidate?.flow?.finished;
      logs=copy(candidate?.logs||[]);preferences=copy(candidate?.preferences||{typing:true,muted:true,volume:.35});
      resume=copy(candidate?.cursor||null);cursor=null;closed=true;token++;revision++;notice=result==='ok'?'':result;
      restored=!!resume;return result;
    }
    function closeFarewell(){const saved=farewellBookmark;restore(saved);closed=true;token++;changed();return 'home';}
    function readLimit(saved,nodeId){
      if(!saved.flow.trail.includes(nodeId))return -1;
      if(saved.readNodeIds.includes(nodeId))return nodes.get(nodeId).lines.length-1;
      const c=saved.cursor;
      return c?.nodeId===nodeId?c.lineIndex-(c.phase==='typing'?1:0):-1;
    }
    function availableTopics(){
      if(!story.flow)return story.topics.map(t=>({...copy(t),completed:completed.has(t.id)}));
      const saved=snapshot();
      return story.topics.filter(t=>readLimit(saved,t.startNode)>=0).map(t=>{
        const i=story.flow.acts.findIndex(a=>a.entry===t.startNode);
        const end=i<0?null:story.flow.chapterEnds[i]||story.flow.end;
        return {...copy(t),completed:!!end&&saved.readNodeIds.includes(end)};
      });
    }
    function sceneNode(){const n=copy(current());if(n&&review)delete n.choices;return n;}
    return Object.freeze({
      snapshot,restore,
      scene:()=>({node:sceneNode(),cursor:copy(cursor),token,revision,closed,notice,review,reviewEnded,farewell,finished,
        pose:story.staging?.[cursor?.nodeId]?.find(p=>cursor.lineIndex>=p.start&&cursor.lineIndex<p.end)?.pose||'BG',preferences:copy(preferences)}),
      topics:availableTopics,
      history:()=>logs.map(e=>({...copy(e),speaker:e.kind==='line'?nodes.get(e.nodeId).lines[e.lineIndex].speaker:'player',
        text:e.kind==='line'?nodes.get(e.nodeId).lines[e.lineIndex].text:nodes.get(e.nodeId).choices.find(c=>c.id===e.choiceId).label})),
      enter(){
        if(restored){restored=false;const c=resume;resume=null;move(c.nodeId,c.lineIndex,c.phase);
          if(cursor.phase==='typing'){// Loading presents a whole beat without skipping or duplicating its log.
            append({kind:'line',nodeId:cursor.nodeId,lineIndex:cursor.lineIndex});changed();
          }
          cursor.phase=cursor.lineIndex===current().lines.length-1&&current().choices?'choosing':'lineReady';
          visited=true;return 'restored';
        }
        if(resume)return 'resume';
        if(story.flow&&finished){const first=availableTopics()[0];if(first)this.topic(first.id);return 'review';}
        move(visited?returnNode():story.entry.first,0,'typing',!!story.flow);visited=true;return 'started';
      },
      resume(restart=false){
        if(restart&&story.flow){const first=availableTopics()[0];if(first)this.topic(first.id);}
        else if(restart){resume=null;move(story.entry.return);}
        else if(resume){const c=resume;resume=null;move(c.nodeId,c.lineIndex,c.phase);}
      },
      reveal,
      advance(choiceId,expectedToken=token){
        if(expectedToken!==token||closed||!cursor)return false;
        if(cursor.phase==='typing'){reveal();return true;}
        const n=current();
        if(review){
          if(choiceId!==undefined||reviewEnded)return false;
          if(cursor.lineIndex<readLimit(bookmark,n.id)){move(n.id,cursor.lineIndex+1);return true;}
          const next=bookmark.flow.trail[reviewIndex+1];
          if(!story.flow.chapterEnds.includes(n.id)&&next&&readLimit(bookmark,next)>=0){reviewIndex++;move(next);}
          else {reviewEnded=true;token++;changed();}
          return true;
        }
        if(cursor.lineIndex<n.lines.length-1){if(choiceId!==undefined)return false;move(n.id,cursor.lineIndex+1);return true;}
        const choice=n.choices?.find(c=>c.id===choiceId);
        if(n.choices&&!choice||!n.choices&&choiceId!==undefined)return false;
        if(farewell){closeFarewell();return true;}
        if(choice?.action==='leave'){this.leave();return true;}
        mark();
        if(choice)append({kind:'choice',nodeId:n.id,choiceId:choice.id});
        if(n.end){if(story.flow&&!review){finished=true;resume=null;}cursor=null;closed=true;token++;changed();return true;}
        const next=choice?.next||(story.flow?flowNext(story.flow,flowState,n):n.next);
        if(story.flow?.chapterEnds.includes(n.id)){
          // The authored next node belongs to the next visit, not the same
          // sitting. Queue it in the existing resumable cursor, without
          // revealing/logging its first line or completing the whole story.
          if(!review){move(next,0,'typing',true);resume=copy(cursor);restored=true;}
          cursor=null;closed=true;token++;changed();return true;
        }
        if(next==='EXIT')resume=null;move(next,0,'typing',!!story.flow);return true;
      },
      topic(topicId){const t=availableTopics().find(t=>t.id===topicId);if(!t)return false;
        if(story.flow){
          if(farewell)return false;
          if(!review)bookmark=snapshot();review=true;reviewEnded=false;
          reviewIndex=bookmark.flow.trail.indexOf(t.startNode);
        }
        resume=null;move(t.startNode);visited=true;return true;},
      returnToStory(){if(!review)return false;const saved=bookmark;restore(saved);if(!finished)this.enter();return true;},
      leave(){
        if(story.flow){
          if(farewell)return closeFarewell();
          farewellBookmark=snapshot();farewell=true;review=false;bookmark=null;reviewEnded=false;
          move('EXIT');return 'farewell';
        }
        if(cursor?.nodeId==='EXIT'){cursor=null;closed=true;token++;changed();return 'home';}
        if(cursor&&!closed)resume=copy(cursor);move('EXIT');return 'farewell';
      },
      suspend(){if(farewell){closeFarewell();return;}if(review){const saved=bookmark;restore(saved);}else if(cursor?.nodeId!=='EXIT'&&cursor&&!closed)resume=copy(cursor);closed=true;token++;},
      preference(key,value){if(key==='typing'&&typeof value==='boolean'||key==='muted'&&typeof value==='boolean'||key==='volume'&&Number.isFinite(value)&&value>=0&&value<=1){preferences[key]=value;changed();}},
      clearNotice(){notice='';}
    });
  }
  const openingFor=(language='zh-CN')=>copy(translations[language]||opening);
  // The archive boundary stores optional chapter checkpoints, never device state.
  // A retired chapter is opaque archive data, never a playable story. Preserve
  // it verbatim on save/export; only the current chapter is interpreted.
  function checkpoints(value){
    const result={},statuses={};let invalid=false;
    const input=value?.saveVersion===2?value.chapters:value?{[value.storyId]:value}:{};
    if(!record(input)||Object.keys(input).length>2)return {chapters:result,invalid:true};
    for(const [key,saved] of Object.entries(input)){
      if(key==='le9000_garden'&&record(saved)){result[key]=copy(saved);statuses[key]='retired';continue;}
      const base=key===opening.storyId?opening:null;
      if(!base){invalid=true;continue;}
      const candidate=create(base),status=candidate.restore(saved);
      if(status==='invalid'){invalid=true;continue;}
      result[key]=candidate.snapshot();statuses[key]=status;
    }
    return {chapters:result,statuses,invalid};
  }
  LAB.garden=Object.freeze({create,validate,validateMedia,checkpoints,opening:openingFor,
    assets:()=>({...assets})});
})();
