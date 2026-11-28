'use strict';
const fs=require('node:fs'),path=require('node:path');
const regularFile=file=>{try{return fs.statSync(file).isFile();}catch(_){return false;}};
function executable(browser,env=process.env,exists=regularFile){
  if(!['edge','chrome'].includes(browser))throw Error('Unsupported browser test target: '+browser);
  const setting=browser==='edge'?'AFTERIMAGE_EDGE_PATH':'AFTERIMAGE_CHROME_PATH';
  if(env[setting]){
    if(!exists(env[setting]))throw Error(setting+' does not point to an existing executable file');
    return env[setting];
  }
  const suffix=browser==='edge'?'Microsoft/Edge/Application/msedge.exe':'Google/Chrome/Application/chrome.exe';
  const roots=[env['ProgramFiles(x86)'],env.ProgramFiles,env.LOCALAPPDATA,'C:\\Program Files (x86)','C:\\Program Files'].filter(Boolean);
  const candidates=[...new Set(roots.map(root=>path.win32.join(root,...suffix.split('/'))))];
  const found=candidates.find(exists);
  if(!found)throw Error('Browser not found. Set '+setting+' to the installed executable; no browser was tested.');
  return found;
}
function assertRuntime(runtime=globalThis){
  for(const name of ['WebSocket','TextEncoder','TextDecoder','Blob'])if(typeof runtime[name]!=='function')throw Error('Browser tests require Node with '+name+' support; no browser was tested.');
}
function test(){
  const assert=require('node:assert/strict');
  assert.equal(executable('edge',{AFTERIMAGE_EDGE_PATH:'D:\\Edge\\msedge.exe'},p=>p==='D:\\Edge\\msedge.exe'),'D:\\Edge\\msedge.exe');
  assert.throws(()=>executable('edge',{AFTERIMAGE_EDGE_PATH:'missing'},()=>false),/does not point/);
  assert.throws(()=>executable('edge',{AFTERIMAGE_EDGE_PATH:__dirname}),/does not point/);
  assert.equal(executable('chrome',{LOCALAPPDATA:'D:\\User'},p=>p==='D:\\User\\Google\\Chrome\\Application\\chrome.exe'),'D:\\User\\Google\\Chrome\\Application\\chrome.exe');
  assert.throws(()=>executable('edge',{},()=>false),/no browser was tested/);
  assert.throws(()=>executable('unknown'),/Unsupported/);
  assert.throws(()=>assertRuntime({}),/WebSocket/);
  assertRuntime();
}
module.exports={executable,assertRuntime,test};
