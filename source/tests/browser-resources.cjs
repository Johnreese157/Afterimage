// The supervisor assigns the browser to an owner-bound Windows job before it runs.
const fs=require('node:fs'),path=require('node:path'),{spawn,execFileSync}=require('node:child_process');
module.exports=function(root,browser){
  const python=process.env.LE9000_PYTHON||'python',manager=path.join(root,'artifacts.py');
  const invoke=(...args)=>JSON.parse(execFileSync(python,[manager,...args.map(String)],{windowsHide:true,encoding:'utf8',timeout:120000}));
  const run=invoke('create','browser-'+browser,process.pid),profile=path.join(run.directory,'profile'),downloads=path.join(run.directory,'downloads');
  fs.mkdirSync(path.join(profile,'Default'),{recursive:true});
  fs.writeFileSync(path.join(profile,'Default','Preferences'),JSON.stringify({download:{default_directory:downloads,prompt_for_download:false,directory_upgrade:true},savefile:{default_directory:downloads}}));
  let finished=false;
  return {profile,downloads,run,
    launch(executable,args){return spawn(python,[manager,'browser',run.id,executable,...args],{windowsHide:true,stdio:['ignore','ignore','pipe'],env:{...process.env,TEMP:path.join(run.directory,'tmp'),TMP:path.join(run.directory,'tmp'),TMPDIR:path.join(run.directory,'tmp')}});},
    stop(){return invoke('stop',run.id,process.pid);},
    finish(outcome){if(finished)return;const result=invoke('finish',run.id,process.pid,outcome);finished=true;console.log('ARTIFACTS',JSON.stringify(result));return result;}
  };
};
