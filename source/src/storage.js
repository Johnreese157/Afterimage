/* Storage adapters contain no device state. Success means transaction/stream completion. */
(() => {
  'use strict';
  const stores=['profiles','saves','backups','meta','quarantine'];
  const slotCollections=['saves','backups'],headerKeys=['format','schemaVersion','slotId','operatorId','displayName','mode','createdAt','updatedAt','storageRevision'];
  // A disposable index, never a second practice model. Payloads are read and
  // validated by the save/session contracts only when a practice is opened.
  const header=(value,key)=>{
    const result={};for(const name of headerKeys){
      const field=value?.[name],limit=name==='displayName'?60:64;
      if(name==='schemaVersion'&&Number.isSafeInteger(field)||typeof field==='string'&&field.length<=limit)result[name]=field;
      else result.invalid=true;
    }
    if(value?.slotId!==key||typeof value?.payload!=='string'||value.payload.length>1024*1024||Object.keys(value||{}).some(name=>!headerKeys.includes(name)&&name!=='payload'&&name!=='garden'&&!(value.schemaVersion===2&&name==='progress')))result.invalid=true;
    if(typeof result.operatorId!=='string'||!/^([a-z]+)-[a-f0-9-]{36}$/.test(result.operatorId))result.operatorId='';
    return result;
  };
  const conflict=()=>Object.assign(Error('存档已被其他页面更新。请重新读取或另存为新 Slot。'),{code:'CONFLICT'});
  const profileConflict=()=>Object.assign(Error('操作员已被其他页面修改或删除，请重新读取档案。'),{code:'CONFLICT'});
  const recoveryConflict=()=>Object.assign(Error('恢复副本已被其他页面更新或删除。请刷新恢复区后重试。'),{code:'CONFLICT'});
  const sameRecovery=(value,slotId,expected,operatorId)=>!!value&&value.slotId===slotId&&value.storageRevision===expected&&value.operatorId===operatorId;
  const sameProfile=(current,expected)=>!!current&&!!expected&&['operatorId','displayName','createdAt','lastActiveAt'].every(key=>current[key]===expected[key]);
  const rawText=value=>{const text=JSON.stringify(value);if(typeof text!=='string'||text.length>32*1024*1024)throw Error('Raw record is unavailable or too large to quarantine.');return text;};
  const quarantineHeader=(value,key)=>value&&typeof value.text==='string'&&typeof value.sourceKey==='string'&&slotCollections.includes(value.sourceCollection)?{key,sourceCollection:value.sourceCollection,sourceKey:value.sourceKey,createdAt:value.createdAt}:{key,sourceCollection:'quarantine',sourceKey:key,invalid:true};
  function browser(databaseName='afterimage-v01') {
    let db=null,status='UNVERIFIED';
    function transaction(names,mode,work){
      if(!db)return Promise.reject(Error('浏览器存储尚未连接。'));
      return new Promise((resolve,reject)=>{
        let result,error;
        const tx=db.transaction(names,mode);
        const fail=e=>{error=e;try{tx.abort();}catch(_){}};
        tx.oncomplete=()=>resolve(result);tx.onabort=()=>reject(error||tx.error||Error('存储事务已取消。'));
        tx.onerror=()=>{};
        try{work(tx,value=>{result=value;},fail);}catch(e){fail(e);}
      });
    }
    const read=(collection,key)=>transaction([collection],'readonly',(tx,done)=>{const r=tx.objectStore(collection).get(key);r.onsuccess=()=>done(r.result??null);});
    const list=collection=>transaction([collection],'readonly',(tx,done)=>{const r=tx.objectStore(collection).getAll();r.onsuccess=()=>done(r.result);});
    const indexed=collection=>slotCollections.includes(collection);
    const write=(tx,collection,key,value)=>{tx.objectStore(collection).put(value,key);if(indexed(collection))tx.objectStore(collection+'-index').put(header(value,key),key);};
    const erase=(tx,collection,key)=>{tx.objectStore(collection).delete(key);if(indexed(collection))tx.objectStore(collection+'-index').delete(key);};
    const put=(collection,key,value)=>transaction(indexed(collection)?[collection,collection+'-index']:[collection],'readwrite',tx=>write(tx,collection,key,value));
    const remove=(collection,key)=>transaction(indexed(collection)?[collection,collection+'-index']:[collection],'readwrite',tx=>erase(tx,collection,key));
    const listMetadata=(collection,operatorId)=>transaction([collection+'-index'],'readonly',(tx,done)=>{
      const index=tx.objectStore(collection+'-index').index('operatorId'),records=[];let remaining=2;
      // The second request surfaces damaged legacy records with no usable owner.
      for(const owner of [operatorId,'']){const r=index.openCursor(owner);r.onsuccess=()=>{const row=r.result;if(row){records.push({...row.value,storageKey:row.primaryKey});row.continue();}else if(--remaining===0)done(records);};}
    });
    return {
      kind:'browser',get status(){return status;},read,list,listMetadata,put,remove,
      rebuildIndexes(){return transaction(['saves','backups','saves-index','backups-index'],'readwrite',tx=>{for(const collection of slotCollections){const index=tx.objectStore(collection+'-index');index.clear();const r=tx.objectStore(collection).openCursor();r.onsuccess=()=>{const row=r.result;if(row){index.put(header(row.value,row.key),row.key);row.continue();}};}});},
      async readRaw(collection,key){if(!slotCollections.includes(collection)&&collection!=='quarantine')throw Error('Invalid raw collection');const value=await read(collection,key);if(value===null)throw conflict();return collection==='quarantine'&&!quarantineHeader(value,key).invalid?value.text:rawText(value);},
      listQuarantine(){return transaction(['quarantine'],'readonly',(tx,done)=>{const rows=[],r=tx.objectStore('quarantine').openCursor();r.onsuccess=()=>{const row=r.result;if(row){rows.push(quarantineHeader(row.value,row.key));row.continue();}else done(rows);};});},
      quarantine(collection,key,expected){
        if(!slotCollections.includes(collection))return Promise.reject(Error('Invalid quarantine collection'));
        return transaction([collection,collection+'-index','quarantine'],'readwrite',(tx,done,fail)=>{
          const r=tx.objectStore(collection).get(key);r.onsuccess=()=>{try{
            if(r.result===undefined||rawText(r.result)!==expected)throw conflict();
            const id='quarantine-'+crypto.randomUUID(),value={sourceCollection:collection,sourceKey:key,createdAt:new Date().toISOString(),text:expected,original:r.result};
            tx.objectStore('quarantine').add(value,id);erase(tx,collection,key);done(quarantineHeader(value,id));
          }catch(error){fail(error);}};
        });
      },
      async init(){
        db?.close();db=null;
        status='CHECKING';
        try{
          if(typeof indexedDB==='undefined')throw Error('此环境没有 IndexedDB。请保留 JSON 备份，或选择可授权的存档目录。');
          db=await new Promise((resolve,reject)=>{
            const r=indexedDB.open(databaseName,3);let settled=false;
            const timer=setTimeout(()=>{settled=true;reject(Error('存储连接超时。请关闭其他占用存储的页面后重试。'));},6000);
            r.onupgradeneeded=()=>{
              for(const name of stores)if(!r.result.objectStoreNames.contains(name))r.result.createObjectStore(name);
              for(const collection of slotCollections){
                if(r.result.objectStoreNames.contains(collection+'-index'))continue;
                const index=r.result.createObjectStore(collection+'-index');index.createIndex('operatorId','operatorId');
                // Existing v1 payloads are visited once, inside the atomic upgrade.
                const cursor=r.transaction.objectStore(collection).openCursor();cursor.onsuccess=()=>{const row=cursor.result;if(row){index.put(header(row.value,row.key),row.key);row.continue();}};
              }
            };
            r.onsuccess=()=>{clearTimeout(timer);if(settled){r.result.close();return;}settled=true;resolve(r.result);};
            r.onerror=()=>{clearTimeout(timer);settled=true;reject(r.error);};
            r.onblocked=()=>{clearTimeout(timer);settled=true;reject(Error('存储升级被其他页面阻止。请关闭旧页面。'));};
          });
          db.onversionchange=()=>{db.close();db=null;status='UNAVAILABLE';};
          const id='probe-'+crypto.randomUUID();await put('meta',id,id);
          if(await read('meta',id)!==id)throw Error('存储写入后的读取验证失败。');
          await remove('meta',id);status='READY';return this;
        }catch(error){status='UNAVAILABLE';throw error;}
      },
      writeSlot(record,expected=null){
        return transaction(['profiles','saves','backups','saves-index','backups-index'],'readwrite',(tx,done,fail)=>{
          const owners=tx.objectStore('profiles').get(record.operatorId);
          owners.onsuccess=()=>{
            if(!owners.result){fail(Error('操作员不存在，存档未写入。'));return;}
            const store=tx.objectStore('saves'),r=store.get(record.slotId);
            r.onsuccess=()=>{
              try{
              const old=r.result;
              if((old?.storageRevision??null)!==expected||old&&(old.operatorId!==record.operatorId||old.slotId!==record.slotId)){fail(conflict());return;}
              if(old)write(tx,'backups',record.slotId,old);
              write(tx,'saves',record.slotId,record);done(record);
              }catch(error){fail(error);}
            };
          };
        });
      },
      deleteSlot(slotId,expected,operatorId){
        return transaction(['saves','backups','saves-index','backups-index'],'readwrite',(tx,done,fail)=>{
          const store=tx.objectStore('saves'),r=store.get(slotId);
          r.onsuccess=()=>{try{if(!sameRecovery(r.result,slotId,expected,operatorId)){fail(conflict());return;}write(tx,'backups',slotId,r.result);erase(tx,'saves',slotId);}catch(error){fail(error);}};
        });
      },
      deleteRecovery(slotId,expected,operatorId){
        return transaction(['backups','backups-index'],'readwrite',(tx,done,fail)=>{
          const store=tx.objectStore('backups'),r=store.get(slotId);
          r.onsuccess=()=>{try{
            if(!sameRecovery(r.result,slotId,expected,operatorId)){fail(recoveryConflict());return;}
            erase(tx,'backups',slotId);
          }catch(error){fail(error);}};
        });
      },
      updateProfile(value,expected){
        return transaction(['profiles'],'readwrite',(tx,done,fail)=>{
          const store=tx.objectStore('profiles'),r=store.get(value.operatorId);
          r.onsuccess=()=>{try{
            if(!sameProfile(r.result,expected)){fail(profileConflict());return;}
            store.put(value,value.operatorId);done(value);
          }catch(error){fail(error);}};
        });
      },
      deleteProfile(operatorId){
        return transaction(['profiles','saves-index','backups-index'],'readwrite',(tx,done,fail)=>{
          let remaining=4;
          for(const name of slotCollections)for(const owner of [operatorId,'']){
            const r=tx.objectStore(name+'-index').index('operatorId').count(owner);r.onsuccess=()=>{
              if(r.result){fail(Error('此操作员仍有存档或恢复副本，不能删除。'));return;}
              if(--remaining===0)tx.objectStore('profiles').delete(operatorId);
            };
          }
        });
      },
      exportRecords(){return transaction(stores,'readonly',(tx,done,fail)=>{
        const records=[];let lastOperator=null,remaining=5;
        const finish=()=>{if(--remaining===0)done({records,lastOperator});};
        for(const collection of ['profiles','saves','backups','quarantine']){
          const request=tx.objectStore(collection).openKeyCursor();request.onsuccess=()=>{try{const row=request.result;if(row){records.push({collection,key:String(row.primaryKey),sourceKey:row.primaryKey});row.continue();}else finish();}catch(error){fail(error);}};
        }
        const last=tx.objectStore('meta').get('last-operator');last.onsuccess=()=>{lastOperator=last.result??null;finish();};
      });},
      async exportRecord(collection,key){if(!['profiles','saves','backups','quarantine'].includes(collection))throw Error('Invalid migration collection');return rawText(await read(collection,key));},
      close(){db?.close();db=null;status='UNAVAILABLE';}
    };
  }
  function folder(parent){
    let root=null,status='UNVERIFIED';
    const headers=new Map(),cacheLimit=4096;
    const collections=['profiles','saves','backups','meta','quarantine'];
    const keyOK=(collection,key)=>collections.includes(collection)&&(collection==='meta'?key==='last-operator':typeof key==='string'&&/^[a-z]+-[a-f0-9-]{36}$/.test(key));
    const assertKey=(collection,key)=>{if(!keyOK(collection,key))throw Error('无效存储路径。');};
    async function directory(collection){
      if(!root)throw Error('目录尚未连接。');
      try{
        if(await parent.queryPermission({mode:'readwrite'})!=='granted'){status='AUTH REQUIRED';throw Error('目录授权已失效，请重新连接；当前后端不会自动切换。');}
        return await root.getDirectoryHandle(collection,{create:true});
      }catch(error){if(status!=='AUTH REQUIRED')status='UNAVAILABLE';throw error;}
    }
    async function read(collection,key){
      assertKey(collection,key);
      try{
        const dir=await directory(collection),file=await (await dir.getFileHandle(key+'.json')).getFile();
        if(file.size>(collection==='profiles'||collection==='meta'?8192:collection==='quarantine'?64*1024*1024:32*1024*1024))throw Error('存档文件过大。');
        return JSON.parse(await file.text());
      }catch(error){if(error.name==='NotFoundError')return null;throw error;}
    }
    async function put(collection,key,value){
      assertKey(collection,key);
      headers.delete(collection+'/'+key);
      const text=JSON.stringify(value),dir=await directory(collection),handle=await dir.getFileHandle(key+'.json',{create:true});
      let stream;
      try{stream=await handle.createWritable();await stream.write(text);await stream.close();}
      catch(error){try{await stream?.abort();}catch(_){}throw error;}
      if(JSON.stringify(await read(collection,key))!==text)throw Error('写入后的文件校验不一致；未确认保存成功。');
    }
    async function remove(collection,key){assertKey(collection,key);headers.delete(collection+'/'+key);const dir=await directory(collection);try{await dir.removeEntry(key+'.json');}catch(error){if(error.name!=='NotFoundError')throw error;}}
    async function list(collection){
      const dir=await directory(collection),result=[];
      for await(const [filename,handle] of dir.entries()){
        if(handle.kind!=='file'||!filename.endsWith('.json'))continue;
        const key=filename.slice(0,-5);if(!keyOK(collection,key))continue;
        try{const value=await read(collection,key);if(collection!=='meta'&&(collection==='profiles'?value?.operatorId:value?.slotId)!==key)throw Error('文件名与记录 ID 不一致。');result.push(value);}
        catch(error){result.push({corruptFile:filename,error:error.message});}
      }
      return result;
    }
    async function listMetadata(collection,operatorId){
      if(!slotCollections.includes(collection))throw Error('无效存储路径。');
      const dir=await directory(collection),result=[],seen=new Set();
      // Legacy folders contain one JSON envelope per file. Enumeration is still
      // necessary to notice external additions/deletions; unchanged file bodies
      // are not reread. Cache entries contain headers only, never practice JSON.
      for await(const [filename,handle] of dir.entries()){
        if(handle.kind!=='file'||!filename.endsWith('.json'))continue;
        const key=filename.slice(0,-5);if(!keyOK(collection,key))continue;
        const cacheKey=collection+'/'+key;seen.add(cacheKey);
        try{
          const file=await handle.getFile(),stamp=Number.isFinite(file.lastModified)?file.lastModified+':'+file.size:null,cached=headers.get(cacheKey);
          let value;
          if(stamp!==null&&cached?.stamp===stamp)value=cached.value;
          else{
            if(file.size>32*1024*1024)throw Error('存档文件过大。');
            value=header(JSON.parse(await file.text()),key);
            headers.delete(cacheKey);headers.set(cacheKey,{stamp,value});
            if(headers.size>cacheLimit)headers.delete(headers.keys().next().value);
          }
          if(value.operatorId===operatorId||!value.operatorId||value.invalid)result.push({...value,storageKey:key});
        }catch(error){
          headers.delete(cacheKey);
          if(['NotAllowedError','SecurityError'].includes(error.name)){status=error.name==='NotAllowedError'?'AUTH REQUIRED':'UNAVAILABLE';throw error;}
          result.push({corruptFile:filename,error:error.message,storageKey:key});
        }
      }
      for(const key of headers.keys())if(key.startsWith(collection+'/')&&!seen.has(key))headers.delete(key);
      return result;
    }
    async function hasProfileRecords(operatorId){
      for(const collection of slotCollections){
        const dir=await directory(collection);
        for await(const [filename,handle] of dir.entries()){
          if(handle.kind!=='file'||!filename.endsWith('.json'))continue;
          const key=filename.slice(0,-5);if(!keyOK(collection,key))continue;
          try{
            const value=await read(collection,key);
            if(!value||value.slotId!==key||!/^([a-z]+)-[a-f0-9-]{36}$/.test(value.operatorId)||value.operatorId===operatorId)return true;
          }catch(_){return true;}
        }
      }
      return false;
    }
    let busy=false;
    function writeLocks(){
      const locks=globalThis.navigator?.locks;
      if(typeof locks?.request!=='function'){status='UNAVAILABLE';throw Error('此环境缺少 Web Locks，无法安全协调目录写入。请使用 BROWSER LOCAL 或 JSON 备份。');}
      return locks;
    }
    async function exclusive(fn){
      if(busy)throw Error('目录正在写入，请等待完成。');busy=true;
      try{return await writeLocks().request('afterimage-folder-write',fn);}finally{busy=false;}
    }
    async function readRaw(collection,key){
      if(!slotCollections.includes(collection)&&collection!=='quarantine')throw Error('Invalid raw collection');
      assertKey(collection,key);
      const file=await (await (await directory(collection)).getFileHandle(key+'.json')).getFile();
      if(file.size>(collection==='quarantine'?64:32)*1024*1024)throw Error('存档文件过大。');const text=await file.text();
      if(collection==='quarantine'){try{const value=JSON.parse(text);if(!quarantineHeader(value,key).invalid)return value.text;}catch{}}
      return text;
    }
    return {
      kind:'folder',get status(){return status;},parent,read,list,listMetadata,put,remove,readRaw,
      async rebuildIndexes(){headers.clear();},
      async listQuarantine(){const rows=[],dir=await directory('quarantine');for await(const [filename,handle] of dir.entries()){const key=filename.slice(0,-5);if(handle.kind==='file'&&filename.endsWith('.json')&&keyOK('quarantine',key)){try{rows.push(quarantineHeader(await read('quarantine',key),key));}catch(error){if(['NotAllowedError','SecurityError'].includes(error.name))throw error;rows.push(quarantineHeader(null,key));}}}return rows;},
      quarantine(collection,key,expected){return exclusive(async()=>{
        if(!slotCollections.includes(collection))throw Error('Invalid quarantine collection');
        if(await readRaw(collection,key)!==expected)throw conflict();
        const id='quarantine-'+crypto.randomUUID(),value={sourceCollection:collection,sourceKey:key,createdAt:new Date().toISOString(),text:expected};
        // put verifies closed-file bytes before the original is removed. A crash
        // between these operations leaves two copies, never zero copies.
        await put('quarantine',id,value);
        if(await readRaw(collection,key)!==expected)throw conflict();
        await remove(collection,key);return quarantineHeader(value,id);
      });},
      async init(){
        status='CHECKING';root=null;headers.clear();
        try{
          if(!parent||typeof parent.queryPermission!=='function')throw Error('未配置可用的目录句柄。请重新选择存档目录。');
          if(await parent.queryPermission({mode:'readwrite'})!=='granted'){status='AUTH REQUIRED';throw Error('目录权限需要重新授权，请点击 RECONNECT SAVE FOLDER。');}
          await exclusive(async()=>{
            root=await parent.getDirectoryHandle('Save Data',{create:true});
            for(const name of collections)await directory(name);
            const probe='probe-'+crypto.randomUUID()+'.tmp',handle=await root.getFileHandle(probe,{create:true});
            try{const stream=await handle.createWritable();await stream.write(probe);await stream.close();if(await (await handle.getFile()).text()!==probe)throw Error('目录读写验证失败。');}
            finally{await root.removeEntry(probe);}
          });
          status='READY';return this;
        }catch(error){if(status!=='AUTH REQUIRED')status='UNAVAILABLE';throw error;}
      },
      async reconnect(){if(!parent?.requestPermission)throw Error('请重新选择存档目录。');const permission=await parent.requestPermission({mode:'readwrite'});if(permission!=='granted'){status='AUTH REQUIRED';throw Error('未获得目录写入授权。');}return this.init();},
      exportRecords(){return exclusive(async()=>{
        const records=[];
        for(const collection of ['profiles','saves','backups','quarantine']){
          const dir=await directory(collection);
          for await(const [filename,handle] of dir.entries()){
            if(handle.kind!=='file'||!filename.endsWith('.json'))continue;
            records.push({collection,key:filename.slice(0,-5),sourceKey:filename.slice(0,-5)});
          }
        }
        return {records,lastOperator:await read('meta','last-operator')};
      });},
      async exportRecord(collection,key){
        if(!['profiles','saves','backups','quarantine'].includes(collection)||typeof key!=='string'||/[\\/\0]/.test(key))throw Error('Invalid migration path');
        const dir=await directory(collection),file=await(await dir.getFileHandle(key+'.json')).getFile();if(file.size>64*1024*1024)throw Error('存档文件过大。');return file.text();
      },
      writeSlot(value,expected=null){return exclusive(async()=>{
        if(!await read('profiles',value.operatorId))throw Error('操作员档案不存在。');
        const old=await read('saves',value.slotId);
        if((old?.storageRevision??null)!==expected||old&&(old.operatorId!==value.operatorId||old.slotId!==value.slotId))throw conflict();
        if(old)await put('backups',value.slotId,old);
        await put('saves',value.slotId,value);return value;
      });},
      deleteSlot(slotId,expected,operatorId){return exclusive(async()=>{const old=await read('saves',slotId);if(!sameRecovery(old,slotId,expected,operatorId))throw conflict();await put('backups',slotId,old);await remove('saves',slotId);});},
      deleteRecovery(slotId,expected,operatorId){return exclusive(async()=>{if(!sameRecovery(await read('backups',slotId),slotId,expected,operatorId))throw recoveryConflict();await remove('backups',slotId);});},
      updateProfile(value,expected){return exclusive(async()=>{if(!sameProfile(await read('profiles',value.operatorId),expected))throw profileConflict();await put('profiles',value.operatorId,value);return value;});},
      // File timestamps are only a display-cache hint. A destructive dependency
      // check must read the actual envelopes, including same-size/time edits.
      deleteProfile(operatorId){return exclusive(async()=>{if(await hasProfileRecords(operatorId))throw Error('此目录仍有相关存档、恢复副本或损坏文件，不能删除操作员。');await remove('profiles',operatorId);});}
    };
  }
  function desktop(legacyBrowser=browser()){
    const native=globalThis.AfterimageNative;
    let status='UNVERIFIED',root='',legacyFolder=null,initialized=false;
    const language=()=>LAB.locale?.get?.()||'zh-CN';
    const copy={
      'zh-CN':{io:'桌面存储操作未完成。请检查磁盘空间及目录权限，然后重试；原有数据不会自动删除。',migration:'旧存档迁移尚未完成。来源数据已保留；请恢复原存储位置的访问权限并重试。',changed:'迁移来源已变化，或目标存在不同内容。已停止合并，请保留两边数据后检查。'},
      en:{io:'Desktop storage did not complete. Check free space and folder permissions, then retry. Existing data is not automatically deleted.',migration:'Legacy save migration is incomplete. Original data is preserved. Restore access to the original storage location and retry.',changed:'Migration input changed or the destination contains different data. Merging stopped; preserve both copies for review.'},
      ja:{io:'デスクトップの保存処理が完了しませんでした。空き容量とフォルダーの権限を確認して再試行してください。既存データは自動削除されません。',migration:'以前の保存データの移行は未完了です。元のデータは保持されています。元の保存先へのアクセスを復旧して再試行してください。',changed:'移行元が変更されたか、移行先に異なる内容があります。統合を停止しました。両方のデータを保持して確認してください。'}
    };
    async function call(operation,request={}){
      try{return await native.storage(operation,request);}
      catch(error){const detail=String(error);if(detail.startsWith('CONFLICT:')&&!operation.startsWith('migration-'))throw conflict();
        if(/STORAGE_IO|STORAGE_PATH|STORAGE_VERIFY/.test(detail))status='UNAVAILABLE';
        const message=copy[language()][operation.startsWith('migration-')?(/changed|differs|CONFLICT/.test(detail)?'changed':'migration'):'io'];
        throw Object.assign(Error(message),{code:detail.startsWith('CONFLICT:')?'CONFLICT':'DESKTOP_STORAGE',detail});
      }
    }
    const hash=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),x=>x.toString(16).padStart(2,'0')).join('');
    async function migrationText(source,record){const text=await source.exportRecord(record.sourceCollection,record.sourceKey);return record.invalidKey?JSON.stringify({sourceCollection:record.sourceCollection,sourceKey:record.originalKey,text,invalidStorageKey:true}):text;}
    async function snapshot(source){
      const result=await source.exportRecords(),records=[],items=[];
      for(const record of result.records){
        const mapped={collection:record.collection,key:record.key,sourceCollection:record.collection,sourceKey:record.sourceKey,originalKey:record.key};
        let text=await source.exportRecord(record.collection,record.sourceKey);
        if(!/^[a-z]+-[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(record.key)){
          const h=await hash(record.collection+'\0'+record.key+'\0'+text);mapped.key='quarantine-'+[h.slice(0,8),h.slice(8,12),h.slice(12,16),h.slice(16,20),h.slice(20,32)].join('-');mapped.collection='quarantine';mapped.invalidKey=true;
          text=JSON.stringify({sourceCollection:record.collection,sourceKey:record.key,text,invalidStorageKey:true});
        }
        records.push(mapped);items.push({collection:mapped.collection,key:mapped.key,sha256:await hash(text),bytes:new TextEncoder().encode(text).length});
      }
      const order=(a,b)=>{const x=a.collection+'/'+a.key,y=b.collection+'/'+b.key;return x<y?-1:x>y?1:0;};records.sort(order);items.sort(order);
      return {records,manifest:{format:'AFTERIMAGE-MIGRATION-1',complete:false,source:source.kind,items,lastOperator:LAB.saves.validId(result.lastOperator)?result.lastOperator:null}};
    }
    return {
      kind:'desktop',get status(){return status;},get root(){return root;},get parent(){return legacyFolder?.parent;},
      async init(){
        status='CHECKING';initialized=false;
        try{
          const state=await call('status');root=state.root;
          if(!state.migration?.complete){
            await legacyBrowser.init();const selection=await legacyBrowser.read('meta','storage-selection');
            let source=legacyBrowser;
            if(selection?.kind==='folder'){legacyFolder=folder(selection.handle);source=legacyFolder;await source.init();}
            const before=await snapshot(source);await call('migration-begin',{manifest:before.manifest});
            for(const record of before.records)await call('migration-record',{collection:record.collection,key:record.key,text:await migrationText(source,record)});
            const after=await snapshot(source);
            if(JSON.stringify(before.manifest)!==JSON.stringify(after.manifest))throw Error(copy[language()].changed);
            await call('migration-finish');legacyBrowser.close();legacyFolder=null;
          }
          initialized=true;status='READY';return this;
        }catch(error){status=legacyFolder?.status==='AUTH REQUIRED'?'AUTH REQUIRED':'UNAVAILABLE';throw error;}
      },
      async reconnect(){if(legacyFolder)await legacyFolder.reconnect();return this.init();},
      async read(collection,key){const text=await call('record',{collection,key});return text===null?null:JSON.parse(text);},
      put:(collection,key,value)=>call('put',{collection,key,value}),
      async list(collection){const entries=await call('list',{collection});return entries.map(row=>{try{const value=JSON.parse(row.text);if(!value||(collection==='profiles'?value.operatorId:value.slotId)!==row.key)throw Error('ID mismatch');return value;}catch(error){return {corruptFile:row.key+'.json',error:String(error),storageKey:row.key};}});},
      listMetadata:(collection,operatorId)=>call('list-metadata',{collection,operatorId}),
      async readRaw(collection,key){const text=await call('raw',{collection,key});if(collection==='quarantine'){try{const value=JSON.parse(text);if(typeof value.text==='string'&&typeof value.sourceKey==='string')return value.text;}catch{}}return text;},
      listQuarantine:()=>call('quarantine-list'),
      async quarantine(collection,key,expected){const id='quarantine-'+crypto.randomUUID(),value=await call('quarantine',{collection,key,expected,id,createdAt:new Date().toISOString()});return {...value,key:id};},
      async rebuildIndexes(){if(!initialized)throw Error(copy[language()].io);await call('status');},
      async writeSlot(value,expected=null){await call('write-slot',{text:JSON.stringify(value),expected});return value;},
      deleteSlot:(key,expected,operatorId)=>call('delete-slot',{key,expected,operatorId}),
      deleteRecovery:(key,expected,operatorId)=>call('delete-recovery',{key,expected,operatorId}),
      updateProfile:(value,expected)=>call('update-profile',{value,expected}),
      deleteProfile:key=>call('delete-profile',{key})
    };
  }
  LAB.storage={browser,folder,desktop,conflict};
})();
