/* The envelope adds identity/storage metadata only. session.import/export own all practice data. */
(() => {
  'use strict';
  const format='AFTERIMAGE-SAVE',schema=1,playerSchema=2,maxPlayerBytes=32*1024*1024,idPattern=/^[a-z]+-[a-f0-9-]{36}$/;
  const id=prefix=>prefix+'-'+crypto.randomUUID();
  const name=value=>{
    if(typeof value!=='string')throw Error('名称必须是文字。');
    const result=value.replace(/[\u0000-\u001f\u007f]/g,' ').trim().replace(/\s+/g,' ');
    if(!result||result.length>60)throw Error('名称须为 1–60 个字符。');return result;
  };
  const validId=value=>typeof value==='string'&&idPattern.test(value);
  const date=value=>typeof value==='string'&&value.length<=32&&Number.isFinite(Date.parse(value));
  const record=value=>value&&typeof value==='object'&&!Array.isArray(value);
  const headerKeys=['format','schemaVersion','slotId','operatorId','displayName','mode','createdAt','updatedAt','storageRevision'];
  function profile(value){
    if(!record(value)||!validId(value.operatorId)||name(value.displayName)!==value.displayName||!date(value.createdAt)||!date(value.lastActiveAt))throw Error('操作员档案无效。');return value;
  }
  function envelope(value,owner){
    if(!record(value)||value.format!==format||![schema,playerSchema].includes(value.schemaVersion))throw Error('不是受支持的 AFTERIMAGE 存档封装。');
    // The optional chapter is opaque to the device serializer. Its own reader
    // tolerates invalid/older narrative data without rejecting a valid practice.
    const keys=[...headerKeys,'payload','garden',...(value.schemaVersion===playerSchema?['progress']:[])];
    if(Object.keys(value).some(k=>!keys.includes(k))||!validId(value.slotId)||!validId(value.operatorId)||!validId(value.storageRevision)||name(value.displayName)!==value.displayName||value.mode!=='training'||!date(value.createdAt)||!date(value.updatedAt)||typeof value.payload!=='string'||value.payload.length>1024*1024)throw Error('存档身份、名称、时间或练习内容无效。');
    if(value.schemaVersion===playerSchema){
      LAB.playerProgress.validate(value.progress);
      if(value.progress.current.payload!==value.payload)throw Object.assign(Error('User session does not match its progress.'),{code:'PLAYER_PROGRESS_INVALID'});
      if(new TextEncoder().encode(JSON.stringify(value)).length>maxPlayerBytes)throw Object.assign(Error('User archive exceeds 32 MiB.'),{code:'PLAYER_PROGRESS_CAPACITY'});
    }
    if(owner&&value.operatorId!==owner)throw Error('存档不属于所选操作员。');return value;
  }
  function metadata(value,owner){
    // Reuse structural validation; the synthetic empty body is never replayed.
    // Indexed headers are advisory and cannot be loaded as practice data.
    const candidate={...value,schemaVersion:schema,payload:''};
    if(![schema,playerSchema].includes(value.schemaVersion))throw Error('不是受支持的 AFTERIMAGE 存档封装。');
    envelope(candidate,owner);return value;
  }
  function create(adapter){
    const writing=new Set();
    async function exclusive(key,fn){if(writing.has(key))throw Error('此记录正在写入，请等待完成。');writing.add(key);try{return await fn();}finally{writing.delete(key);}}
    async function current(slot,collection='saves'){
      metadata(Object.fromEntries(headerKeys.map(key=>[key,slot?.[key]])));
      const value=await adapter.read(collection,slot.slotId);
      if(!value||value.slotId!==slot.slotId||value.operatorId!==slot.operatorId||value.storageRevision!==slot.storageRevision)throw LAB.storage.conflict();
      return envelope(value,slot.operatorId);
    }
    return {
      adapter,
      async profiles(){const good=[],bad=[];for(const value of await adapter.list('profiles')){try{good.push(profile(value));}catch(e){bad.push(e.message);}}return {items:good,warnings:bad};},
      async createProfile(displayName){const now=new Date().toISOString(),value={operatorId:id('operator'),displayName:name(displayName),createdAt:now,lastActiveAt:now};await adapter.put('profiles',value.operatorId,value);return value;},
      async renameProfile(operatorId,displayName){
        const value=profile(await adapter.read('profiles',operatorId));
        if(value.operatorId!==operatorId)throw Error('操作员 ID 与读取路径不一致。');
        const next={...value,displayName:name(displayName),lastActiveAt:new Date().toISOString()};
        await adapter.updateProfile(next,value);return next;
      },
      deleteProfile:operatorId=>adapter.deleteProfile(operatorId),
      async slots(operatorId,collection='saves'){
        if(!validId(operatorId)||!['saves','backups'].includes(collection))throw Error('无效存储路径。');
        const items=[],warnings=[],damaged=[];
        const indexed=typeof adapter.listMetadata==='function',values=await (indexed?adapter.listMetadata(collection,operatorId):adapter.list(collection));
        for(const row of values){
          const {storageKey,...value}=row||{};
          try{if(indexed)metadata(value);else envelope(value);if(value.operatorId===operatorId)items.push(Object.fromEntries(headerKeys.map(key=>[key,value[key]])));}catch(e){warnings.push(value?.corruptFile?value.corruptFile+'：'+value.error:e.message);if(storageKey!==undefined)damaged.push({collection,key:storageKey});}
        }
        items.sort((a,b)=>Date.parse(b.updatedAt)-Date.parse(a.updatedAt)||a.slotId.localeCompare(b.slotId));return {items,warnings,damaged};
      },
      async damagedRecord(collection,key){
        const text=await adapter.readRaw(collection,key);let valid=false;
        try{const value=JSON.parse(text);envelope(value);valid=value.slotId===key;}catch(_){}
        if(valid)throw Object.assign(Error('This record is valid. Refresh the archive list.'),{code:'CONFLICT'});
        return {collection,key,text};
      },
      quarantine:record=>adapter.quarantine(record.collection,record.key,record.text),
      async read(slotId,operatorId,collection='saves'){const value=envelope(await adapter.read(collection,slotId),operatorId);if(value.slotId!==slotId)throw Error('记录 ID 与读取路径不一致。');return value;},
      async save({operatorId,displayName,payload,previous=null,progress=null,garden=previous?.garden}){
        name(displayName);profile(await adapter.read('profiles',operatorId));
        // Validate using the authoritative session contract, never a stored state object.
        LAB.session.import(payload);
        if(previous)envelope(previous,operatorId);
        if(previous?.schemaVersion===playerSchema&&!progress)throw Object.assign(Error('User progress is required when updating this archive.'),{code:'PLAYER_PROGRESS_INVALID'});
        // validate returns an owned current record and a validated, deeply frozen
        // history. Preserve that history identity instead of cloning thousands
        // of records and invalidating its validation cache on every save.
        if(progress)progress=LAB.playerProgress.validate(progress);
        const slotId=previous?.slotId||id('slot');
        return exclusive(slotId,async()=>{
          const now=new Date().toISOString(),next={format,schemaVersion:progress?playerSchema:schema,slotId,operatorId,displayName:name(displayName),mode:'training',createdAt:previous?.createdAt||now,updatedAt:now,storageRevision:id('revision'),payload,...(progress?{progress}:{}),...(garden!==undefined?{garden:structuredClone(garden)}:{})};
          envelope(next,operatorId);
          await adapter.writeSlot(next,previous?.storageRevision??null);return next;
        });
      },
      async rename(slot,displayName){const title=name(displayName);return exclusive(slot.slotId,async()=>{const value=await current(slot),next={...value,displayName:title,updatedAt:new Date().toISOString(),storageRevision:id('revision')};await adapter.writeSlot(next,slot.storageRevision);return next;});},
      async delete(slot){return exclusive(slot.slotId,async()=>{await current(slot);return adapter.deleteSlot(slot.slotId,slot.storageRevision,slot.operatorId);});},
      async deleteRecovery(slot){return exclusive(slot.slotId,async()=>{await current(slot,'backups');return adapter.deleteRecovery(slot.slotId,slot.storageRevision,slot.operatorId);});},
      backup(slot){envelope(slot);return slot.schemaVersion===playerSchema?JSON.stringify(slot):JSON.stringify(slot,null,2);},
      parse(text){if(typeof text!=='string'||new TextEncoder().encode(text).length>maxPlayerBytes)throw Object.assign(Error('User archive exceeds 32 MiB.'),{code:'PLAYER_PROGRESS_CAPACITY'});return envelope(JSON.parse(text));}
    };
  }
  LAB.saves={create,envelope,profile,name,validId,format,schemaVersion:schema,playerSchema,maxPlayerBytes};
})();
