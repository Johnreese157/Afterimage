const assert=require('node:assert/strict');

function run(lab){
  const {LAB}=lab,E=LAB.engine,S=LAB.session,seen=new WeakSet();
  const json=x=>JSON.stringify(x),copy=x=>JSON.parse(json(x));
  function freeze(value){
    if(!value||typeof value!=='object'||seen.has(value))return value;
    seen.add(value);
    for(const child of Object.values(value))freeze(child);
    return Object.freeze(value);
  }
  let transitions=0,forwardedPlacements=0;
  function step(previous,event){
    freeze(previous);freeze(event);
    const before=json(previous),input=json(event),next=E.dispatch(previous,event);
    assert.equal(json(previous),before,'dispatch must preserve its borrowed previous state');
    assert.equal(json(event),input,'dispatch must preserve its borrowed event');
    transitions++;
    return next;
  }
  assert.equal(E.isChuckClosed,LAB.stateAccess.isChuckClosed,'the compatibility API is the same pure query');
  for(const fields of [{},{clamped:true},{chuckClosed:true},{clamped:true,chuckClosed:false},{clamped:false,chuckClosed:false}]){
    freeze(fields);
    assert.equal(LAB.stateAccess.isChuckClosed(fields),!!(fields.chuckClosed||fields.clamped));
  }

  // Both legacy forwarding events must preserve atomic trace results. This
  // includes valid and rejected selections and the two independent placements.
  for(const source of ['FRAME','DUMMY','PATTERN'])for(const side of ['R','L','BOTH']){
    const base=E.initial(),atomic=step(base,{type:'TRACE',source,side});
    let timed=step(base,{type:'TRACE_BEGIN',source,side});
    timed=step(timed,{type:'TRACE_FINISH'});
    assert.deepEqual(copy(timed.pendingTrace),copy(atomic.pendingTrace));
  }
  for(const physical of [false,true]){
    let state=E.initial();
    if(physical){
      state=step(state,{type:'TRACE_INSTALL',source:'FRAME',eye:'R',mount:'standard',rigidity:'normal'});
      state=step(state,{type:'TRACE_FINISH'});
    }
    const type=physical?'TRACE_RUN':'TRACE_BEGIN';
    state=step(state,{type,source:'FRAME',side:'BOTH',holdMs:3000});
    if(physical)state=step(state,{type:'TRACE_FINISH'});
    assert.equal(state.scan.status,'waiting');
    for(let i=0;i<2;i++){
      state=step(state,{type:'TRACER_PLACE'});forwardedPlacements++;
      state=step(state,{type,source:'FRAME',side:'BOTH'});
      state=step(state,{type:'TRACE_FINISH'});
      assert.equal(state.scan.status,i?'complete':'waiting');
    }
    assert.deepEqual(copy(state.pendingTrace.eyes),['R','L']);
  }

  // An accidental handler redispatch must fail before re-entering another
  // handler, preserve the controller, and release the guard even after throws.
  const originalTracing=LAB.tracing.dispatch,base=freeze(E.initial());
  const previousBytes=json(base),guardCases=[
    state=>E.dispatch(state,{type:'RESET'}),
    state=>E.dispatch(state,{type:'TRACE_BEGIN',source:'FRAME',side:'R'}),
    state=>E.dispatch({...state,scan:null},{type:'TRACER_PLACE'}),
    state=>E.dispatch({...state,scan:{}},{type:'TRACE',source:'FRAME',side:'R'}),
    state=>E.dispatch(state,{type:'TRACE',source:'FRAME',side:'R'}),
  ];
  let rejectedReentries=0;
  for(const nested of guardCases){
    let entries=0;
    LAB.tracing.dispatch=state=>{entries++;return nested(state);};
    try{
      assert.throws(()=>E.dispatch(base,{type:'MENU'}),error=>error.code==='ENGINE_REENTRY');
      assert.ok(entries<=2,'recursive forwarding must be bounded before a third handler entry');
      assert.equal(json(base),previousBytes,'failed candidate must not modify the caller state');
      rejectedReentries++;
    }finally{LAB.tracing.dispatch=originalTracing;}
    assert.equal(step(base,{type:'SET',field:'height',value:21}).settings.height.R,21,
      'a thrown handler must not poison the next dispatch');
  }

  // Exercise processing, maintenance, calibration, polishing, abort and
  // assessment through the existing reviewed demo catalog with immutable input.
  const originalSessionDispatch=S.dispatch;
  let controllerTransitions=0,demos=0;
  S.dispatch=(controller,event)=>{
    freeze(controller);
    const before=json(controller),next=originalSessionDispatch(controller,event);
    assert.equal(json(controller),before,'modules may write only the candidate controller');
    controllerTransitions++;
    return next;
  };
  try{
    for(const definition of LAB.demos.definitions){
      const demo=LAB.demoPlayer.create(definition.id);
      let steps=0;
      while(demo.status!=='complete'&&steps++<100){
        assert.ok(LAB.demoPlayer.next(demo),definition.id+': '+demo.error);
      }
      assert.equal(demo.status,'complete',definition.id);
      const controller=freeze(demo.controller),before=json(controller),saved=S.export(controller);
      const restored=S.import(saved);
      assert.equal(json(controller),before,'save/replay must borrow the completed controller');
      assert.equal(restored.state.runs.length,controller.state.runs.length,definition.id);
      demos++;
    }
  }finally{S.dispatch=originalSessionDispatch;}
  return {transitions,forwardedPlacements,rejectedReentries,controllerTransitions,demos};
}

// Source-only focused debugging avoids rebuilding or overwriting shared release
// evidence. The official integration group supplies the actual release loader.
function loadSources(){
  const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
  const {execFileSync}=require('node:child_process'),root=path.resolve(__dirname,'..');
  // Materialise authored JSON/media with the real pure builder. Reading raw
  // garden.js leaves build tokens undefined; reading release/ could test stale code.
  const fresh=execFileSync('python',['-c',
    'import sys; from pathlib import Path; from build import render_html; sys.stdout.buffer.write(render_html(Path.cwd()).encode("utf-8"))'],
    // The offline bundle includes both portrait editions; keep a bounded buffer
    // large enough for their original PNGs without changing the loaded inputs.
    {cwd:root,encoding:'utf8',maxBuffer:64*1024*1024});
  const contracts=require('./load.cjs').bundleParts(fresh).modules;
  const owners=new Map(contracts.flatMap(c=>c.exports.map(key=>[key,c.name])));
  const registry={identity:JSON.parse(fs.readFileSync(path.join(root,'project.json'),'utf8'))};
  let current=null;
  const LAB=new Proxy(registry,{
    get(target,key){
      const owner=owners.get(key);
      if(current&&owner&&owner!==current.name){
        assert.ok(current.initialize.includes(owner),current.name+' has undeclared eager dependency '+owner);
        assert.ok(key in target,current.name+' initialized before '+owner);
      }
      return target[key];
    },
    set(target,key,value){
      if(current){
        assert.ok(current.exports.includes(key),current.name+' cannot replace LAB.'+String(key));
        assert.ok(!(key in target)||target[key]===value,'duplicate LAB export '+String(key));
      }
      target[key]=value;return true;
    },
  });
  const context=vm.createContext({LAB,console,TextEncoder,TextDecoder,structuredClone});
  for(const contract of contracts){
    if(['app','app-shell','credits','locale-ui'].includes(contract.name))continue;
    current=contract;
    vm.runInContext(contract.source,context,
      {filename:contract.name+'.js',timeout:10000});
    for(const key of contract.exports)assert.ok(key in registry,contract.name+' did not register '+key);
  }
  current=null;
  const into=vm.runInContext('(json)=>JSON.parse(json)',context),dispatch=LAB.session.dispatch;
  LAB.session.dispatch=(controller,event)=>dispatch(controller,into(JSON.stringify(event)));
  return {LAB,context,root};
}
module.exports={run,loadSources};
if(require.main===module){
  const lab=process.argv.includes('--source')?loadSources():require('./load.cjs').load();
  console.log(JSON.stringify(run(lab)));
}
