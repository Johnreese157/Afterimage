// Private native preference cache. savedat/settings.json is authoritative.
const nativePreferences=(()=>{
  const keys={'afterimage-language':'language','le9000-color-study':'theme','afterimage.audio.preferences.v1':'audio','afterimage.desktop.display.v1':'display','afterimage.music.preferences.v1':'music','afterimage.disclaimer.v1':'disclaimer'};
  const defaults={language:'zh-CN',theme:'black',audio:{volume:60,muted:false},music:{repeat:'one',shuffle:false,paused:false,sections:{}},display:{mode:'windowed',width:1440,height:900}};
  let values=structuredClone(defaults),confirmed=structuredClone(defaults),initialized=false,available=false,writing=false,timer=null,error='',recovered=false,legacyAdjusted=false;
  const pending=new Set();let starting=null,writePromise=null;
  const invoke=(operation,request={})=>__TAURI_IIFE__.core.invoke('desktop_settings',{operation,request});
  const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
  const musicEntry=([section,id])=>['menu-page','simulations-page','optical','garden-page'].includes(section)&&typeof id==='string'&&/^[A-Za-z0-9-]{1,80}$/.test(id);
  const validMusic=v=>record(v)&&Object.keys(v).length===4&&['off','one','all'].includes(v.repeat)&&typeof v.shuffle==='boolean'&&typeof v.paused==='boolean'&&record(v.sections)&&Object.entries(v.sections).every(musicEntry);
  const valid=(field,v)=>field==='language'?['zh-CN','en','ja'].includes(v):field==='theme'?['warm','graphite','black'].includes(v):field==='disclaimer'?record(v)&&Object.keys(v).length===2&&v.accepted===true&&typeof v.version==='string'&&/^[A-Za-z0-9.-]{1,40}$/.test(v.version):field==='music'?validMusic(v):field==='audio'?v&&Object.keys(v).length===2&&Number.isInteger(v.volume)&&v.volume>=0&&v.volume<=100&&typeof v.muted==='boolean':v&&Object.keys(v).length===3&&['windowed','maximized','fullscreen'].includes(v.mode)&&Number.isInteger(v.width)&&v.width>=320&&v.width<=7680&&Number.isInteger(v.height)&&v.height>=240&&v.height<=4320;
  const migrateMusic=v=>({repeat:['off','one','all'].includes(v?.repeat)?v.repeat:'one',shuffle:v?.shuffle===true,paused:v?.paused===true,sections:Object.fromEntries(record(v?.sections)?Object.entries(v.sections).filter(musicEntry):[])});
  const serialize=(field,v)=>['language','theme'].includes(field)?v:JSON.stringify(v);
  // Legacy values are read only as migration inputs / first-paint hints.
  let invalidLegacyMusic=false;
  for(const [key,field] of Object.entries(keys))try{if(field==='disclaimer')continue;const raw=localStorage.getItem(key);if(raw===null)continue;const value=['language','theme'].includes(field)?raw:JSON.parse(raw);if(field==='music'){invalidLegacyMusic=!validMusic(value);values.music=migrateMusic(value);}else if(valid(field,value))values[field]=value;}catch{if(field==='music')invalidLegacyMusic=true;}
  const legacy=structuredClone(values);
  function mirror(){for(const [key,field] of Object.entries(keys))if(confirmed[field]!==undefined)try{localStorage.setItem(key,serialize(field,confirmed[field]));}catch{}}
  const status=()=>({ready:initialized,available,busy:!initialized||writing||timer!==null,dirty:pending.size>0,error,recovered,legacyAdjusted});
  function notify(){window.dispatchEvent(new CustomEvent('afterimage-settings-storage',{detail:status()}));}
  async function initialize(){
    if(starting)return starting;
    starting=(async()=>{
      initialized=false;notify();
      try{
        let result=await invoke('read');
        if(!result.exists){result=await invoke('initialize',{values:legacy});legacyAdjusted=invalidLegacyMusic;}
        confirmed=structuredClone(result.values);for(const key of Object.keys(confirmed))if(!pending.has(key))values[key]=structuredClone(confirmed[key]);
        available=true;error='';recovered=!!result.recovered;mirror();
        // Existing language/theme/audio listeners read the hydrated cache.
        window.dispatchEvent(new StorageEvent('storage',{key:null}));
        return true;
      }catch(e){available=false;error=String(e);return false;}
      finally{initialized=true;starting=null;notify();if(available&&pending.size)schedule();}
    })();return starting;
  }
  function pump(){
    if(writing)return writePromise;
    if(!available||!pending.size)return Promise.resolve();
    writing=true;error='';notify();
    writePromise=(async()=>{try{
      while(pending.size){
        const fields=[...pending],patch={},expected={};
        for(const field of fields){patch[field]=structuredClone(values[field]);expected[field]=structuredClone(confirmed[field]);}
        const result=await invoke('update',{values:patch,expected});confirmed=structuredClone(result.values);
        for(const field of fields)if(JSON.stringify(values[field])===JSON.stringify(patch[field]))pending.delete(field);
        mirror();
      }
    }catch(e){error=String(e);}
    finally{writing=false;writePromise=null;notify();}})();
    return writePromise;
  }
  function schedule(){if(timer!==null||writing)return;timer=setTimeout(()=>{timer=null;void pump();},100);notify();}
  const ready=initialize();
  return Object.freeze({ready,status,
    getItem(key){const field=keys[key];return field&&values[field]!==undefined?serialize(field,values[field]):null;},
    // Settings previews stay in the presentation adapter. Commit their changed
    // fields in one existing CAS update; failed drafts never enter the cache.
    async commit(items){
      await ready;if(error)await initialize();if(timer!==null){clearTimeout(timer);timer=null;}await pump();
      if(!available||pending.size)throw Error(error||'Preferences are not ready');
      const patch={},expected={};
      for(const [key,raw] of Object.entries(items)){
        const field=keys[key],value=['language','theme'].includes(field)?raw:JSON.parse(raw);
        if(!field||!valid(field,value))throw Error('Invalid preference');
        patch[field]=value;expected[field]=structuredClone(confirmed[field]);
      }
      if(!Object.keys(patch).length)return status();
      writing=true;error='';notify();
      try{
        const result=await invoke('update',{values:patch,expected});confirmed=structuredClone(result.values);
        for(const field of Object.keys(confirmed))if(!pending.has(field))values[field]=structuredClone(confirmed[field]);
        mirror();return status();
      }catch(e){error=String(e);throw e;}
      finally{writing=false;notify();if(pending.size)schedule();}
    },
    setItem(key,raw){
      const field=keys[key];if(!field)throw Error('Unsupported preference key');
      const value=['language','theme'].includes(field)?raw:JSON.parse(raw);if(!valid(field,value))throw Error('Invalid preference');
      if(JSON.stringify(values[field])===JSON.stringify(value)&&!pending.has(field))return;
      values[field]=structuredClone(value);pending.add(field);
      if(error||!available){void initialize();}else schedule();
    },
    async retry(){await initialize();if(timer!==null){clearTimeout(timer);timer=null;}await pump();return !error;},
    async flush(){await ready;if(timer!==null){clearTimeout(timer);timer=null;}await pump();return status();}
  });
})();
