'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {root}=require('./load.cjs'),file=path.join(root,'release/FE-100-LAB-v1.0.0.html');
const checks=[],test=(name,fn)=>{fn();checks.push(name);console.log('PASS',name);};
function load(storage){const c=vm.createContext({localStorage:storage});for(const name of ['locale-data','locale-ja','locale'])vm.runInContext(fs.readFileSync(path.join(root,'src',name+'.js'),'utf8'),c);return c.LAB;}
const values=new Map(),storage={getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)},lab=load(storage),L=lab.locale;
test('All three languages have explicit stable identifiers and Chinese is the default',()=>{assert.equal(L.get(),'zh-CN');assert.throws(()=>L.set('invalid'));assert.equal(L.get(),'zh-CN');
 for(const lang of ['zh-CN','en','ja']){
  L.set(lang);L.resetMissing();
  const reminder=L.text('2 份方案仅暂存在本页内存；刷新或关闭前请导出。');
  assert.match(reminder,lang==='en'?/memory.*Export/:lang==='ja'?/メモリ.*書き出し|メモリ.*書き出して/:/内存.*导出/);
  L.text('方案 2 已暂存；刷新或关闭前请导出。');L.text('尚未暂存方案。');assert.deepEqual(Array.from(L.missing()),[]);
 }L.set('zh-CN');
});
test('Every authored Chinese fragment has nonempty English without Han text',()=>{
 assert.ok(lab.localeCatalog.messages.length>=4304);for(const [source,en] of lab.localeCatalog.messages){assert.ok(source&&en.trim());assert.doesNotMatch(source,/\?{3,}/,'Source text encoding');assert.doesNotMatch(en,/\?{3,}/,'English text encoding');assert.doesNotMatch(en,/\p{Script=Han}/u,source);}
 // Check the actual assembled demo sentences, not only catalogue entries.
 // A translated substring must not conceal an untranslated prefix or suffix.
 const definitions=require('./load.cjs').load().LAB.demos.definitions,previous=L.get();
 for(const language of ['en','ja']){
  L.set(language);L.resetMissing();
  for(const d of definitions)for(const text of [d.title,d.source,d.task,...d.steps.flatMap(s=>[s.title,s.text])]){
   const translated=L.text(text);if(language==='en')assert.doesNotMatch(translated,/\p{Script=Han}/u,d.id+': '+text);
  }
  assert.deepEqual(Array.from(L.missing()),[],language+' demo sentences must all resolve');
 }
 L.set(previous);
});
test('Chinese explanations spell out terms while device markings stay compact',()=>{for(const [source,expected] of [['PD','瞳距'],['FPD','镜框中心距'],['DBL','镜圈鼻侧间距'],['BT','最低点高度'],['PD↕','垂直下缘高度'],['1.5 mm','1.5 毫米'],['CEL','塑料框'],['NON','不筛选']])assert.equal(L.text(source),expected);});
test('Context separates height, rimless frames, groove offsets and rear-edge selection',()=>{assert.equal(L.text('PD','height.PD'),'垂直下缘高度');assert.equal(L.text('PNT','frame.PNT'),'PNT（无框）');assert.equal(L.text('PNT','groove.PNT'),'PNT（沟槽位置）');assert.equal(L.text('R','sfb.R'),'后缘');assert.match(L.text('TRX PNT AUT','frameConditions'),/无框/);assert.doesNotMatch(L.text('TRX PNT AUT','frameConditions'),/尖顶/);});
test('Brands and model identifiers retain their original lettering',()=>{assert.equal(L.text('AFTERIMAGE'),'AFTERIMAGE');assert.equal(L.text('IRIS PRECISION'),'IRIS PRECISION');assert.equal(L.text('FE-100 / Type PC'),'FE-100／PC 型');assert.equal(L.text('WA320K'),'WA320K');assert.equal(L.text('TYPE PC'),'PC 型');assert.equal(L.text('5 kgf'),'5 千克力');});
test('Scientific formulas do not turn radius, volume or smoothing length into unrelated terms',()=>{for(const source of ['V=∫(后表面−前表面)dA；m=ρV/1000。','最小化 Σw(z−中线)²＋L²Σ(相邻z差)²/ds；L=3 mm。PNT在求解后叠加。'])assert.doesNotMatch(L.text(source),/伏|左眼|右眼/);assert.match(L.text('V=∫(后表面−前表面)dA；m=ρV/1000。'),/体积/);});
test('English authored sentences are preserved without expanding mathematical or model codes',()=>{
 L.set('en');for(const [source,expected] of new Map(lab.localeCatalog.messages)){assert.equal(L.text(source).trim(),expected.trim(),source);}assert.equal(L.text('PNT','frame.PNT'),'PNT (rimless)');assert.equal(L.text('R','sfb.R'),'Rear edge');
 for(const [source,expected] of [
  ['Edger state: Waiting for outline data · Not clamped · Cover open','Edger State: Waiting For Outline Data · Not Clamped · Cover Open'],
  ['Acquire an outline with the tracer, then load it.','Acquire An Outline With The Tracer, Then Load It.'],
  ['Bézier curves, naïve estimates, i.e. a test; e.g. an example.','Bézier Curves, Naïve Estimates, i.e. A Test; e.g. An Example.'],
  ["don't change the lens manufacturer's half-eye lens", "Don't Change The Lens Manufacturer's Half-Eye Lens"],
  ['keep PD BT FE-100 DATA SET IndexedDB schemaVersion monoPD 10 mm 2 kgf 200 ms sin(x) a=2 file:///demo/app.html report.json {name}', 'Keep PD BT FE-100 DATA SET IndexedDB schemaVersion monoPD 10 mm 2 kgf 200 ms sin(x) a=2 file:///demo/app.html report.json {name}']
 ]){assert.equal(L.englishCase(source),expected);assert.equal(L.englishCase(expected),expected,'Display casing is idempotent');}
 assert.equal(L.displayText('R','sfb.R'),'Rear Edge');assert.equal(L.displayText('10 mm','notation'),'10 mm');
 for(const language of ['zh-CN','ja']){L.set(language);assert.equal(L.englishCase('Current state: PD 10 mm'),'Current state: PD 10 mm');}L.set('en');
});
test('Switching language notifies once, persists independently and reloads correctly',()=>{let called=0;const off=L.subscribe(()=>called++);L.set('zh-CN');L.set('zh-CN');assert.equal(called,1);L.set('en');off();assert.equal(load(storage).locale.get(),'en');assert.equal(values.size,1);assert.equal(values.get('afterimage-language'),'en');});
test('Blocked preference storage never prevents changing language',()=>{const x=load({getItem(){throw Error('denied');},setItem(){throw Error('denied');}}).locale;x.set('en');assert.equal(x.get(),'en');assert.equal(x.persisted(),false);assert.equal(x.text('未命名练习'),'Untitled practice');assert.equal(x.text(x.errorText({name:'SecurityError',message:'Browser-specific wording'})),'Your browser blocked this operation. Check the storage permissions for this page.');});
test('Unknown text is reported without deletion or fabricated translation',()=>{L.set('en');L.resetMissing();assert.equal(L.text('龘靐齉'),'龘靐齉');assert.ok(L.missing().includes('龘靐齉'));L.set('zh-CN');assert.equal(L.missing().length,0);});
test('Round trips use canonical input and retain model identifiers',()=>{const source='当前型号 FE-100';L.set('en');const en=L.text(source);L.set('zh-CN');assert.equal(L.text(source),'当前型号 FE-100');L.set('en');assert.equal(L.text(source),en);assert.match(en,/FE-100/);});
test('Localization modules have no device, save or session mutation dependencies',()=>{for(const name of ['locale','locale-ui'])assert.doesNotMatch(fs.readFileSync(path.join(root,'src',name+'.js'),'utf8'),/LAB\.(?:session|engine|application|saves|storage)\b|dispatch\s*\(/);});
test('Japanese has an authored translation for every source message, term and context',()=>{
 const messages=new Map(lab.localeJapanese.messages);
 for(const [source] of lab.localeCatalog.messages){assert.ok(messages.get(source)?.trim(),source);assert.doesNotMatch(messages.get(source),/\?{3,}/,'Japanese text encoding: '+source);}
 for(const [source] of lab.localeCatalog.terms)assert.ok(lab.localeJapanese.terms[source]?.trim(),source);
 for(const source of Object.keys(lab.localeCatalog.context))assert.ok(lab.localeJapanese.context[source]?.trim(),source);
 L.set('ja');for(const [source,expected] of messages)assert.equal(L.text(source),expected,source);
 assert.equal(L.missing().length,0);
});
test('Japanese mechanical terms preserve model IDs and distinguish shared markings',()=>{
 assert.equal(L.text('PD'),'瞳孔間距離');assert.equal(L.text('BT'),'最下点基準高さ');
 assert.equal(L.text('PNT','frame.PNT'),'PNT（リムレス）');assert.equal(L.text('PNT','groove.PNT'),'PNT（溝位置）');assert.equal(L.text('R','sfb.R'),'後縁');
 assert.equal(L.text('AFTERIMAGE'),'AFTERIMAGE');assert.equal(L.text('IRIS PRECISION'),'IRIS PRECISION');assert.equal(L.text('WA320K'),'WA320K');assert.equal(L.text('FE-100'),'FE-100');
 assert.equal(L.text('Type PC'),'PC型');assert.equal(L.text('PC'),'ポリカーボネート');
 assert.equal(L.text('F 轴电机初始化异常。'),'F軸モーターの初期化異常。');
 const calibration=lab.localeCatalog.messages.find(([source])=>source.includes('或 A 面朝夹具的标准模板'))?.[0];assert.ok(calibration);assert.match(L.text(calibration),/A面を治具に向けた標準型板/);
 assert.equal(L.label('settings.title'),'設定');assert.equal(L.text('0.5 mm'),'0.5 ミリメートル');assert.equal(L.label('language.ja'),'日本語');
 assert.equal(load(storage).locale.get(),'ja');
 L.resetMissing();assert.equal(L.text('龘靐齉'),'龘靐齉');assert.ok(L.missing().includes('龘靐齉'));
});
test('Reviewed Chinese uses preset groups and labels synthetic data accurately',()=>{
 const clients=lab.localeCatalog.customers,cases=require('./load.cjs').load().LAB.data.cases;
 assert.deepEqual(Object.keys(clients).sort(),Array.from(cases,c=>c.id).sort());
 const regions={};for(const c of Object.values(clients))regions[c.region]=(regions[c.region]||0)+1;
 assert.deepEqual(regions,{JP:12,UK:4,CN:2,US:4,KR:2});
 assert.equal(new Set(Object.values(clients).map(c=>c.number)).size,24);
 const original=JSON.stringify(cases);
 for(const lang of ['zh-CN','en','ja']){
  L.set(lang);const names=new Set();
  for(const c of cases){
   const client=clients[c.id],name=client.names[lang==='ja'?2:lang==='en'?1:0],title=L.workorderTitle(c.title,c.id);
   names.add(name);assert.ok(title.startsWith(client.number+' - '+name+' - '));
   assert.ok(title.endsWith(L.displayText(c.title).replace(/^\d+\s*[·・]\s*/,'')),'Original translated title retained: '+c.id);
   assert.equal((title.match(/\b\d{2}\b/g)||[]).length,1,'The work-order number must appear only once');
   assert.equal(L.workorderTitle(c.title,c.id,true),client.number+' - '+name+' - '+L.displayText('工单'));
   if(lang==='en')assert.doesNotMatch(title,/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u);
   else assert.doesNotMatch(name,/[A-Za-z]/);
  }
  assert.equal(names.size,24);assert.equal(L.workorderTitle('Unknown','__proto__'),'Unknown');
 }
 assert.equal(JSON.stringify(cases),original,'Names and language never modify case data');
 for(const lang of ['zh-CN','en','ja']){L.set(lang);for(const source of ['FPD','½PD','BT↕','SIZ','ACT','MEM','PD adjustment','PLA MTL AUT','MIN 65','PNT','ENGLISH(S)'])assert.equal(L.text(source,'device'),source);for(const source of ['G','P0/A0/C0','10 mm'])assert.equal(L.text(source,'notation'),source);assert.equal(L.text('未命名练习','device'),L.text('未命名练习'));assert.equal(L.text('FPD 镜框中心距'),lang==='en'?'FPD · Frame centre distance':lang==='ja'?'FPD · フレーム中心間距離':'FPD · 镜框中心距');}
 L.set('zh-CN');for(const [source] of lab.localeCatalog.messages)if(source.includes('银行')){assert.doesNotMatch(L.text(source),/银行/);assert.match(L.text(source),/预设/);}
 assert.equal(L.text('界面语言'),'系统语言');
 const source=lab.localeCatalog.messages.find(([source])=>source.includes('合成前后表面提供真实数值输入'))?.[0];assert.ok(source);assert.match(L.text(source),/明确给定/);assert.doesNotMatch(L.text(source),/真实数值/);
});
test('Compound height references, feature labels and identifiers survive fragment translation',()=>{
 const rows=[['zh-CN','垂直下缘高度 / 最低点高度','功能与支持范围','功能与模型限制'],
  ['en','height above the lower edge / height from the lowest point','Features and supported scope','Features and model limits'],
  ['ja','直下基準高さ / 最下点基準高さ','機能と対応範囲','機能とモデルの制限']];
 for(const [lang,heights,title,shortTitle]of rows){
  L.set(lang);assert.equal(L.text('PD 高度 / BT 高度'),heights);assert.equal(L.text('PD高度'),heights.split(' / ')[0]);
  assert.equal(L.text('功能与支持范围'),title);assert.equal(L.text('功能与模型限制'),shortTitle);
  for(const model of ['FE-100','LE-9000-PC','CE-1','WA320K','40341-P902K'])assert.ok(L.text('当前型号 '+model).includes(model),lang+': '+model);
 }
 L.set('en');assert.equal(L.text('LE9000-LAB-WORKORDER/schema1'),'Work-order schema version 1');
 assert.equal(L.text('LE9000-LAB-WORKORDER/schema1','notation'),'LE9000-LAB-WORKORDER/schema1');
 L.set('zh-CN');assert.equal(L.text('2 MiB'),'2 兆二进制字节');assert.equal(L.text('2 MB'),'2 兆字节');
 assert.match(L.text('8.7 Adjusting Bevel Position'),/^8\.7 /);
 L.set('ja');assert.equal(L.text('本眼成品'),'この眼の仕上がりレンズ');
 for(const [,translation]of lab.localeJapanese.messages)assert.doesNotMatch(translation,/本眼|取扱説明書八の|取扱説明書二の二/);
 const calibration=lab.localeCatalog.messages.find(([source])=>source.startsWith('描形器校准在准备工位'))?.[0];assert.ok(calibration);
 assert.match(L.text(calibration),/□45/);assert.match(L.text(calibration),/左キーを押しながら右キー/);assert.match(L.text(calibration),/両眼トレースキー/);
 L.set('en');assert.match(L.text(calibration),/Hold L and press R/);assert.match(L.text(calibration),/both-eyes tracing key/);
 for(const rows of [lab.localeCatalog.messages,lab.localeJapanese.messages])for(const [source,value]of rows)assert.doesNotMatch(source+value,/F45/);
 const migration=lab.localeCatalog.messages.find(([source])=>source.startsWith('规则 21 修正了抛光砂轮'))?.[0];assert.ok(migration);
 for(const lang of ['en','ja']){L.set(lang);const value=L.text(L.errorText({message:migration}));assert.match(value,/21/);assert.match(value,/20/);assert.match(value,/FE-100/);assert.ok(!value.includes('规则'));}
});
test('Every authored PNT explanation has an explicit meaning and retains the device code in all languages',()=>{
 const entries=Object.entries(lab.localeCatalog.semanticPNT);assert.equal(entries.length,92);
 for(const [source]of lab.localeCatalog.messages)if(/\bPNT\b/.test(source))assert.ok(lab.localeCatalog.semanticPNT[source],source);
 for(const lang of ['zh-CN','en','ja']){
  L.set(lang);
  for(const [source,key]of entries){const result=L.text(source);assert.ok(result.includes(L.label(key)),lang+': '+source);assert.doesNotMatch(result,/\{\{|[\uE000-\uE005]/);}
 }
});
test('Mixed frame and groove teaching never changes the rimless PNT marking into a position',()=>{
 const source='MTL／CEL 对应尖边，PNT 对应平边，NYL 还涉及沟槽。EX 是镜片结构对应的工艺，不等同于 BF 制块布局；引导练习／独立练习是教学方式，和 MODE 无关。';
 for(const lang of ['zh-CN','en','ja']){
  L.set(lang);const result=L.text(source);assert.ok(result.includes(L.label('frame.PNT')));
  assert.ok(!result.includes(L.label('profile.PNT')));assert.ok(!result.includes(L.label('groove.PNT')));
  assert.equal(L.text('PNT'),'PNT');assert.equal(L.text('PNT 0','device'),'PNT 0');
 }
});
test('Local semantic tokens keep frame, bevel, and groove PNT independent in the same text',()=>{
 const keys=['frame.PNT','profile.PNT','groove.PNT'],source=keys.map(key=>L.token(key)).join(' / ');
 for(const lang of ['zh-CN','en','ja']){
  L.set(lang);assert.equal(L.text(source),keys.map(key=>L.label(key)).join(' / '));
  assert.equal(L.text(L.token('groove.PNT')+' 0.40'),L.label('groove.PNT')+' 0.40');
 }
 assert.throws(()=>L.token('missing.PNT'));
});
test('PNT translation leaves section selection, cup position, and other outline locations intact',()=>{
 const sources=Object.keys(lab.localeCatalog.semanticPNT),get=prefix=>sources.find(s=>s.startsWith(prefix));
 L.set('en');const cup=L.text(get('水平偏心取决于'));assert.match(cup,/expected cup position/);assert.match(cup,/Groove depth, width, and PNT \(groove position\)/);
 const scan=L.text(get('GUI 在测量后'));assert.match(scan,/rest of the outline/);assert.match(scan,/B CRV\/G CRV \(bevel\/groove curve\) and PNT \(bevel\/groove position\)/);assert.doesNotMatch(scan,/position\)s/);
 L.set('ja');assert.match(L.text(get('BEVEL：')),/断面位置の選択、B CRV（ヤゲンカーブ）、PNT（ヤゲン位置）/);assert.match(L.text(get('水平偏心取决于')),/想定カップ位置と実際の貼付位置/);
});
test('Dynamic experiment, guidance, and frozen review labels follow the actual machining kind',()=>{
 const core=vm.createContext({TextEncoder,TextDecoder,structuredClone});
 vm.runInContext('globalThis.LAB={identity:'+fs.readFileSync(path.join(root,'project.json'),'utf8')+'};',core);
 const names=[...fs.readFileSync(path.join(root,'modules.py'),'utf8').match(/MODULES = \(([\s\S]*?)\)/)[1].matchAll(/'([^']+)'/g)].map(m=>m[1]);
 for(const name of [...names.slice(0,names.indexOf('assessment')+1),'guidance'])vm.runInContext(fs.readFileSync(path.join(root,'src',name+'.js'),'utf8'),core);
 const E=core.LAB.engine,apply=(s,events)=>events.reduce((state,e)=>E.dispatch(state,e),s);
 for(const [id,key]of [['guided-bevel','profile.PNT'],['guided-groove','groove.PNT']]){
  let s=apply(E.initial(id),[{type:'TRACE',source:'PATTERN',side:'R'},{type:'DATA'},{type:'FIXTURE',fixture:'HALF_EYE'},{type:'BLOCK',mode:'ACT'},{type:'MOUNT'},{type:'CHUCK'},{type:'COVER',closed:true},{type:'START'},{type:'FINISH'}]);
  assert.equal(s.phase,'awaiting',id);
  for(let i=0;i<8&&!['BEVEL','GROOVE'].includes(s.screen)&&['running','awaiting'].includes(s.phase);i++)s=E.dispatch(s,{type:s.phase==='running'?'FINISH':'START'});
  assert.ok(['BEVEL','GROOVE'].includes(s.screen),id+': '+s.screen);
  const guide=core.LAB.guidance.current({...s,simulation:{...s.simulation,cursor:'PNT'}});
  const descriptor=core.LAB.diagrams.controls(s,'section').find(x=>x.field==='pnt');assert.ok(descriptor,id);
  for(let i=0;i<8&&['running','awaiting'].includes(s.phase);i++)s=E.dispatch(s,{type:s.phase==='running'?'FINISH':'START'});
  assert.equal(s.phase,'complete',id);const before=JSON.stringify(s),review=core.LAB.practice.review(s);
  const pnt=review.dimensions.find(d=>d.id==='section').parameters[0];assert.equal(pnt.value,s.runs.at(-1).snapshot.settings.machining.pnt);
  for(const lang of ['zh-CN','en','ja']){L.set(lang);assert.equal(L.text(descriptor.label),L.label(key));assert.ok(L.text(guide[0]).includes(L.label(key)));assert.equal(L.text(pnt.label),L.label(key));}
  assert.equal(JSON.stringify(s),before,'Localizing frozen evidence must not mutate the device or run');
 }
 for(const name of ['demos','demos-advanced','demo-player'])vm.runInContext(fs.readFileSync(path.join(root,'src',name+'.js'),'utf8'),core);
 const player=core.LAB.demoPlayer.create('groove-walls');
 for(let i=0;i<20&&player.status!=='complete';i++)assert.ok(core.LAB.demoPlayer.next(player),player.error);
 assert.equal(player.status,'complete');const finished=player.controller.state,observe=core.LAB.demos.definitions.find(d=>d.id==='groove-walls').observe,original=observe(finished);
 const later={...finished,settings:{...finished.settings,machining:{...finished.settings.machining,depth:.8,width:1.2,pnt:.9}}},preview=E.machiningPreview;
 try{E.machiningPreview=()=>{throw Error('Finished teaching evidence must not recompute machining');};assert.equal(observe(later),original);}finally{E.machiningPreview=preview;}
});
test('Teaching parameter labels and procedural references retain the original machine codes',()=>{
 const codes=['DATA SET','MENU','SELECT','SIZ','DEP','WID','B CRV','G CRV'];
 for(const lang of ['zh-CN','en','ja']){
  L.set(lang);
  for(const code of codes){assert.ok(L.text(code).includes(code),lang+': '+code);assert.equal(L.text(code,'device'),code);}
  for(const prefix of ['DEP / WID / PNT：','在 GROOVE 模拟中用上下键选 DEP','完成记录 DEP .3','MENU → Bevel adjustment → SELECT；']){
   const source=Object.keys(lab.localeCatalog.semanticPNT).find(s=>s.startsWith(prefix)),result=L.text(source);
   for(const code of codes.filter(code=>source.includes(code)))assert.ok(result.includes(code),lang+': '+code+' in '+source);
  }
  for(const prefix of (lang==='zh-CN'?[]:['描形后，在加工面板按 DATA SET','MENU → Size adjustment → SELECT。','GUI 在测量后进入截面模拟并暂停。'])){
   const source=lab.localeCatalog.messages.find(([s])=>s.startsWith(prefix))?.[0];assert.ok(source,prefix);
   const result=L.text(source);
   for(const code of ['DATA SET','MENU','SELECT','START'].filter(code=>source.includes(code)))assert.ok(result.includes(code),lang+': lost panel reference '+code);
  }
 }
 // JSON editor help must name the actual format and literal values users enter.
 L.set('ja');assert.match(L.text('只接受 JSON 数据。'),/JSON/);
 assert.match(L.text('曲率半径绝对值须至少 1 mm；平面使用 null。'),/null/);
 assert.match(L.text('平边目标须为 true。'),/true/);
});
test('Current boot practice recovery rule and inspection messages survive complete catalog initialization',()=>{
 const required=[
  ['跳过启动动画','Skip startup animation'],
  ['按 Enter、空格或 Esc 跳过动画；初始化完成后进入主页。','Press Enter, Space, or Esc to skip the animation. The main menu opens once initialisation is complete.'],
  ['引导练习采用病例教学预设，并逐步说明操作原因。','Guided practice uses the work order’s teaching presets and explains the reason for each step.'],
  ['独立练习从统一设备默认值开始。请根据工单自行设置设备。','Independent practice starts with standard device defaults. Set up the device yourself using the work order.'],
  ['恢复副本已被其他页面更新或删除。请刷新恢复区后重试。','Another page has updated or deleted this recovery copy. Refresh the recovery list and try again.'],
  ['永久删除恢复副本','Permanently delete recovery copy'],
  ['已验证环境','Tested environment'],
  ['已建模检查通过','Modelled checks passed'],
  ['实物质量未验证','Physical quality has not been verified'],
  ['详细计算、公式与来源','Detailed calculations, formulas, and sources'],
  ['槽深','Groove depth'],['槽宽','Groove width'],['前壁','Front wall thickness'],['后壁','Rear wall thickness'],
  ['规则 22 改为按实际加工截面检查槽深、槽宽和侧壁。旧存档的加工判定可能改变；规则 20 的抛光惯性期清理仍按修正规则处理。原文件不变，请确认后重放副本、复核结果并另存。','Rule 22 checks groove depth, width, and sidewalls from the actual processed sections. Assessments in older saves may change. Rule 20 polishing coast-down cleanup is still replayed using the corrected rules. The original file will remain unchanged. Confirm to replay a copy, review the results, and save it separately.']
 ];
 const english=new Map(lab.localeCatalog.messages),japanese=new Map(lab.localeJapanese.messages);
 for(const [source,expected]of required){
  assert.equal(english.get(source),expected,'Catalog initialization retained '+source);
  L.set('en');assert.equal(L.text(source),expected);
  L.set('ja');assert.ok(japanese.has(source));assert.equal(L.text(source),japanese.get(source));assert.notEqual(L.text(source),source);
 }
});
fs.writeFileSync(path.join(root,'test-results/locale.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),passed:checks.length,total:23,checks,errors:[]},null,2));
