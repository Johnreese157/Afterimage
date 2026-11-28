'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm');
const {bundleParts}=require('./load.cjs');
function run(html){
  require('./browser-environment.cjs').test();
  const original=bundleParts(html);
  assert.equal(original.legacy,false);
  const app=original.modules.find(m=>m.name==='app');
  // A harmless IIFE spelling change must not shift the test's core/app boundary.
  const changed=html.replace(app.source,app.source.replace('(function () {','(function(){'));
  const reformatted=bundleParts(changed);
  assert.equal(reformatted.core,original.core);
  assert.match(reformatted.app,/\(function\(\)\{/);
  let current=null;
  const owners=new Map(original.modules.flatMap(m=>m.exports.map(key=>[key,m.name]))),registry={};
  const namespace=new Proxy(registry,{
    get(target,key){
      const owner=owners.get(key);
      if(current&&owner&&owner!==current.name){
        assert.ok(current.initialize.includes(owner),current.name+' has an undeclared eager dependency: '+owner);
        assert.ok(key in target,current.name+' read an uninitialized module: '+owner);
      }
      return target[key];
    },
    set(target,key,value){
      if(current){assert.ok(current.exports.includes(key),current.name+' wrote another module export');assert.ok(!(key in target)||target[key]===value,'Duplicate runtime export '+String(key));}
      target[key]=value;return true;
    }
  });
  const context=vm.createContext({LAB:namespace,console,TextEncoder,TextDecoder,structuredClone});
  vm.runInContext(reformatted.preamble,context);
  for(const m of reformatted.modules){
    if(m.name==='app')break;
    current=m;vm.runInContext(m.source,context);
    for(const key of m.exports)assert.ok(key in registry,m.name+' did not publish '+key);
  }
  current=null;
  assert.equal(typeof context.LAB.session.import,'function');
  assert.equal(context.LAB.application,undefined,'core loading must not execute the browser composition root');
  const manifest=html.match(/<script type="application\/json" id="lab-module-manifest">([\s\S]*?)<\/script>/)[0];
  assert.throws(()=>bundleParts(html.replace(manifest,'')),/Missing authoritative/);
  assert.throws(()=>bundleParts(html.replace('id="lab-module-manifest"','data-id="lab-module-manifest"')),/Missing authoritative/);
  assert.throws(()=>bundleParts(html.replace(manifest,manifest+manifest)),/Duplicate bundle/);
  assert.throws(()=>bundleParts(html.replace('// #endregion AUDIT:BUNDLE-LCD-VIEW','// #endregion AUDIT:BUNDLE-WRONG')),/boundary\/order/);
  assert.throws(()=>bundleParts(html.replace('// #region AUDIT:BUNDLE-APP source/src/app.js','// missing app boundary')),/boundary count/);
  assert.throws(()=>bundleParts(html.replace('// #region AUDIT:BUNDLE-APP source/src/app.js','throw Error("unmarked");\n// #region AUDIT:BUNDLE-APP source/src/app.js')),/Unmarked code/);
  const data=JSON.parse(manifest.slice(manifest.indexOf('>')+1,manifest.lastIndexOf('</script>')));
  const mutate=edit=>{const copy=JSON.parse(JSON.stringify(data));edit(copy);return html.replace(manifest,manifest.slice(0,manifest.indexOf('>')+1)+JSON.stringify(copy)+'</script>');};
  assert.throws(()=>bundleParts(mutate(d=>d.modules.reverse())),/order|boundary/);
  assert.throws(()=>bundleParts(mutate(d=>d.modules[0].initialize.push('not-a-module'))),/Unknown or self module/);
  assert.throws(()=>bundleParts(mutate(d=>d.modules[1].exports.push(d.modules[0].exports[0]))),/Duplicate or reserved module export/);
  assert.throws(()=>bundleParts(mutate(d=>d.modules.find(m=>m.name==='locale').calls=[])),/Undeclared initialization/);
  assert.throws(()=>bundleParts(mutate(d=>d.modules[0].exports=['identity'])),/reserved module export/);
  assert.throws(()=>bundleParts(mutate(d=>d.modules[0].exports.push(d.modules[0].exports[0]))),/Duplicate contract entry/);
  // View accessors must observe a controller replacement, with no private copy.
  const {LAB}=context,E=LAB.engine;
  let state=E.initial();
  const view=LAB.lcdView.create({readState:()=>state,readModel:()=>E.machiningPreview(state),readFixture:()=>E.fixtureCheck(state),engine:E});
  const first=view.render(E.geometry(state)),before=JSON.stringify(state);
  view.render(E.geometry(state));assert.equal(JSON.stringify(state),before);
  state=E.dispatch(state,{type:'MENU'});
  const replaced=JSON.stringify(state),second=view.render(E.geometry(state));
  assert.notEqual(second,first);assert.equal(JSON.stringify(state),replaced);
}
module.exports={run};
if(require.main===module){run(require('node:fs').readFileSync(require('node:path').join(__dirname,'../release/FE-100-LAB-v1.0.0.html'),'utf8'));console.log('PASS bundle boundaries and read-only view');}
