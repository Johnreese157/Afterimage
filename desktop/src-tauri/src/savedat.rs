//! Fixed-root persistence. No device/optical/story serialization lives here.
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::{collections::HashSet, fs::{self, OpenOptions}, io::{Read, Write}, path::{Path, PathBuf}, sync::{Arc, Mutex}};
use tauri::{Manager, State, WebviewWindow};

type Result<T> = std::result::Result<T, String>;
const MAX_RECORD: usize = 64 * 1024 * 1024;
const MAX_JOURNAL: usize = 3 * MAX_RECORD;
const COLLECTIONS: [&str; 5] = ["profiles", "saves", "backups", "meta", "quarantine"];
fn io(e: std::io::Error) -> String { format!("STORAGE_IO: {e}") }
fn digest(text: &str) -> String { format!("{:x}", Sha256::digest(text.as_bytes())) }
fn key_ok(key: &str) -> bool {
    let Some((prefix, uuid)) = key.split_once('-') else { return false; };
    !prefix.is_empty() && prefix.bytes().all(|x| x.is_ascii_lowercase()) && uuid.len() == 36 &&
        uuid.bytes().enumerate().all(|(i, b)| if [8,13,18,23].contains(&i) { b == b'-' } else { b.is_ascii_hexdigit() && !b.is_ascii_uppercase() })
}
fn field<'a>(v: &'a Value, name: &str) -> Result<&'a str> { v.get(name).and_then(Value::as_str).ok_or_else(|| format!("STORAGE_INPUT: {name}")) }
fn encode(v: &Value) -> Result<String> { serde_json::to_string(v).map_err(|e|e.to_string()) }
fn parse(text: &str) -> Result<Value> { serde_json::from_str(text).map_err(|e|format!("STORAGE_CORRUPT: {e}")) }
fn regular(path: &Path, directory: bool) -> Result<()> {
    match fs::symlink_metadata(path) {
        Ok(m) => {
            #[cfg(windows)] { use std::os::windows::fs::MetadataExt; if m.file_attributes() & 0x400 != 0 { return Err("STORAGE_PATH: reparse point".into()); } }
            if m.file_type().is_symlink() || m.is_dir() != directory || (!directory && !m.is_file()) { return Err("STORAGE_PATH: unexpected file type".into()); }
            Ok(())
        },
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(e) => Err(io(e)),
    }
}
fn read_bytes(path: &Path, limit: usize) -> Result<Option<Vec<u8>>> {
    regular(path, false)?;
    let file = match fs::File::open(path) { Ok(f) => f, Err(e) if e.kind()==std::io::ErrorKind::NotFound=>return Ok(None), Err(e)=>return Err(io(e)) };
    let mut bytes=Vec::new(); file.take(limit as u64+1).read_to_end(&mut bytes).map_err(io)?;
    if bytes.len()>limit { return Err("STORAGE_CAPACITY: record too large".into()); }
    Ok(Some(bytes))
}
fn read_text(path: &Path, limit: usize) -> Result<Option<String>> {
    read_bytes(path,limit)?.map(|bytes|String::from_utf8(bytes).map_err(|_|"STORAGE_CORRUPT: invalid UTF-8".into())).transpose()
}
fn replace(from: &Path, to: &Path) -> Result<()> {
    #[cfg(windows)] {
        use std::os::windows::ffi::OsStrExt;
        use windows_sys::Win32::Storage::FileSystem::{MoveFileExW,MOVEFILE_REPLACE_EXISTING,MOVEFILE_WRITE_THROUGH};
        let a:Vec<u16>=from.as_os_str().encode_wide().chain(Some(0)).collect();
        let b:Vec<u16>=to.as_os_str().encode_wide().chain(Some(0)).collect();
        if unsafe { MoveFileExW(a.as_ptr(),b.as_ptr(),MOVEFILE_REPLACE_EXISTING|MOVEFILE_WRITE_THROUGH) } == 0 { return Err(io(std::io::Error::last_os_error())); }
        Ok(())
    }
    #[cfg(not(windows))] { fs::rename(from,to).map_err(io) }
}
fn atomic(path: &Path, text: &str) -> Result<()> {
    regular(path,false)?;
    let temporary=path.with_extension("next"); regular(&temporary,false)?;
    if temporary.exists() { fs::remove_file(&temporary).map_err(io)?; }
    let result=(|| {
        let mut file=OpenOptions::new().write(true).create_new(true).open(&temporary).map_err(io)?;
        file.write_all(text.as_bytes()).map_err(io)?; file.sync_all().map_err(io)?; drop(file);
        if read_text(&temporary,MAX_JOURNAL)?.as_deref()!=Some(text) { return Err("STORAGE_VERIFY: temporary readback".into()); }
        replace(&temporary,path)?;
        if read_text(path,MAX_JOURNAL)?.as_deref()!=Some(text) { return Err("STORAGE_VERIFY: committed readback".into()); }
        Ok(())
    })();
    if result.is_err() && temporary.exists() { let _=fs::remove_file(&temporary); }
    result
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
struct Change { collection: String, key: String, text: Option<String> }
impl Change {
    fn value(collection:&str,key:&str,value:Value)->Result<Self> { Ok(Self{collection:collection.into(),key:key.into(),text:Some(encode(&value)?)}) }
    fn raw(collection:&str,key:&str,text:Option<String>)->Self { Self{collection:collection.into(),key:key.into(),text} }
}
#[derive(Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
struct Journal { format:String, changes:Vec<Change> }
pub struct Store { root:PathBuf, #[cfg(test)] fail_after:Option<usize> }
impl Store {
    pub fn new(root:PathBuf)->Self { Self{root, #[cfg(test)] fail_after:None} }
    fn path(&self,collection:&str,key:&str)->Result<PathBuf> {
        let path=if collection=="settings" && key=="current" { self.root.join("settings.json") }
        else if COLLECTIONS.contains(&collection) && (key_ok(key) || collection=="meta" && ["last-operator","migration"].contains(&key) || collection=="backups" && key=="settings") {
            regular(&self.root.join(collection),true)?; self.root.join(collection).join(format!("{key}.json"))
        } else { return Err("STORAGE_PATH: invalid collection or key".into()); };
        regular(&path,false)?; Ok(path)
    }
    fn prepare(&mut self)->Result<()> {
        if !self.root.is_absolute() || self.root.components().any(|c| matches!(c,std::path::Component::ParentDir)) { return Err("STORAGE_PATH: root must be absolute".into()); }
        for path in self.root.ancestors() { regular(path,true)?; }
        fs::create_dir_all(&self.root).map_err(io)?;
        for collection in COLLECTIONS { let path=self.root.join(collection);regular(&path,true)?;fs::create_dir_all(path).map_err(io)?; }
        self.recover()?;
        let stale=self.root.join("meta/pending.next");regular(&stale,false)?;
        if stale.exists() {fs::remove_file(stale).map_err(io)?;}
        Ok(())
    }
    fn raw(&self,c:&str,k:&str)->Result<Option<String>> { read_text(&self.path(c,k)?,MAX_RECORD) }
    fn read(&self,c:&str,k:&str)->Result<Value> { self.raw(c,k)?.map(|s|parse(&s)).transpose().map(|v|v.unwrap_or(Value::Null)) }
    fn keys(&self,c:&str)->Result<Vec<String>> {
        if !COLLECTIONS.contains(&c) || c=="meta" { return Err("STORAGE_PATH: invalid list".into()); }
        let mut result=Vec::new();regular(&self.root.join(c),true)?;
        for entry in fs::read_dir(self.root.join(c)).map_err(io)? {
            let path=entry.map_err(io)?.path();let Some(name)=path.file_name().and_then(|s|s.to_str()) else {return Err("STORAGE_PATH: invalid filename".into());};
            let Some(key)=name.strip_suffix(".json") else {continue;};
            if c=="backups" && key=="settings" {continue;}
            if !key_ok(key) {return Err(format!("STORAGE_PATH: unrecognized record {name}"));}
            result.push(key.to_string());
        }
        result.sort(); Ok(result)
    }
    fn entries(&self,c:&str)->Result<Vec<Value>> {self.keys(c)?.iter().map(|key|Ok(json!({"key":key,"text":self.raw(c,key)?.ok_or("STORAGE_CONFLICT: disappeared record")?}))).collect()}
    fn recover(&mut self)->Result<()> {
        let pending=self.root.join("meta/pending.json");
        let Some(text)=read_text(&pending,MAX_JOURNAL)? else {return Ok(());};
        let journal:Journal=serde_json::from_str(&text).map_err(|_|"STORAGE_CORRUPT: pending commit; preserve for recovery")?;
        if journal.format!="AFTERIMAGE-COMMIT-1" || journal.changes.is_empty() || journal.changes.len()>4 { return Err("STORAGE_CORRUPT: pending commit format".into()); }
        let mut seen=HashSet::new();
        for change in &journal.changes {
            self.path(&change.collection,&change.key)?;
            if !seen.insert((&change.collection,&change.key)) || change.text.as_ref().is_some_and(|s|s.len()>MAX_RECORD) { return Err("STORAGE_CORRUPT: pending commit entries".into()); }
        }
        for (_index,change) in journal.changes.iter().enumerate() {
            #[cfg(test)] if self.fail_after==Some(_index) {self.fail_after=None;return Err("STORAGE_TEST: interrupted commit".into());}
            let path=self.path(&change.collection,&change.key)?;
            match &change.text {
                Some(value) => if read_bytes(&path,MAX_RECORD)?.as_deref()!=Some(value.as_bytes()) {atomic(&path,value)?;},
                None => if path.exists() {fs::remove_file(&path).map_err(io)?;},
            }
            if read_text(&path,MAX_RECORD)?!=change.text {return Err("STORAGE_VERIFY: commit readback".into());}
        }
        if read_text(&pending,MAX_JOURNAL)?.as_ref()!=Some(&text) {return Err("STORAGE_CONFLICT: pending commit changed".into());}
        fs::remove_file(pending).map_err(io)?; Ok(())
    }
    fn commit(&mut self,changes:Vec<Change>)->Result<()> {
        if changes.is_empty() {return Ok(());}
        for change in &changes {self.path(&change.collection,&change.key)?;if change.text.as_ref().is_some_and(|s|s.len()>MAX_RECORD){return Err("STORAGE_CAPACITY".into());}}
        let journal=serde_json::to_string(&Journal{format:"AFTERIMAGE-COMMIT-1".into(),changes}).map_err(|e|e.to_string())?;
        if journal.len()>MAX_JOURNAL {return Err("STORAGE_CAPACITY: commit too large".into());}
        atomic(&self.root.join("meta/pending.json"),&journal)?; self.recover()
    }
    fn matching(&self,c:&str,k:&str,expected:&Value,owner:&Value)->Result<Value> {
        let value=self.read(c,k)?;
        if value.is_null() || value["slotId"]!=k || value["storageRevision"]!=*expected || value["operatorId"]!=*owner {return Err("CONFLICT: stored record changed".into());} Ok(value)
    }
    pub fn storage(&mut self,operation:&str,r:&Value)->Result<Value> {
        self.prepare()?;
        let migration=self.read("meta","migration")?;
        if operation=="status" {return Ok(json!({"root":self.root,"migration":migration}));}
        if operation.starts_with("migration-") {return self.migrate(operation,r,migration);}
        if migration["complete"]!=true {return Err("STORAGE_MIGRATION: migration must finish first".into());}
        match operation {
            "read" => self.read(field(r,"collection")?,field(r,"key")?),
            "record" => Ok(self.raw(field(r,"collection")?,field(r,"key")?)?.map(Value::String).unwrap_or(Value::Null)),
            "raw" => self.raw(field(r,"collection")?,field(r,"key")?)?.map(Value::String).ok_or("CONFLICT: record missing".into()),
            "list" => Ok(Value::Array(self.entries(field(r,"collection")?)?)),
            "list-metadata" => {
                let c=field(r,"collection")?;if !["saves","backups"].contains(&c){return Err("STORAGE_INPUT: invalid metadata collection".into());}
                let owner=field(r,"operatorId")?;let mut result=Vec::new();
                let names=["format","schemaVersion","slotId","operatorId","displayName","mode","createdAt","updatedAt","storageRevision"];
                for key in self.keys(c)? {
                    let value=self.read(c,&key).unwrap_or(Value::Null);let mut row=json!({"storageKey":key});let mut invalid=false;
                    for name in names {let v=&value[name];if name=="schemaVersion"&&v.is_i64() || v.as_str().is_some_and(|s|s.encode_utf16().count()<=if name=="displayName"{60}else{64}){row[name]=v.clone();}else{invalid=true;}}
                    if value["slotId"]!=key || !value["payload"].as_str().is_some_and(|s|s.encode_utf16().count()<=1024*1024) || !value.as_object().is_some_and(|o|o.keys().all(|k|names.contains(&k.as_str())||["payload","garden"].contains(&k.as_str())||k=="progress"&&value["schemaVersion"]==2)){invalid=true;}
                    if !row["operatorId"].as_str().is_some_and(key_ok){row["operatorId"]=json!("");}
                    if invalid{row["invalid"]=json!(true);}
                    if row["operatorId"]==owner || row["operatorId"]=="" {result.push(row);}
                }
                Ok(json!(result))
            },
            "quarantine-list" => {
                let mut result=Vec::new();for key in self.keys("quarantine")? {
                    let value=self.read("quarantine",&key).unwrap_or(Value::Null);
                    if value["text"].is_string()&&value["sourceKey"].is_string(){result.push(json!({"key":key,"sourceCollection":value["sourceCollection"],"sourceKey":value["sourceKey"],"createdAt":value["createdAt"]}));}
                    else{result.push(json!({"key":key,"sourceCollection":"quarantine","sourceKey":key,"invalid":true}));}
                }Ok(json!(result))
            },
            "put" => {
                let c=field(r,"collection")?;let k=field(r,"key")?;let v=&r["value"];
                if !(c=="profiles" && v["operatorId"]==k && self.read(c,k)?.is_null() || c=="meta" && k=="last-operator" && (v.is_null() || v.as_str().is_some_and(key_ok))) {return Err("CONFLICT: unsupported put or existing profile".into());}
                self.commit(vec![Change::value(c,k,v.clone())?])?;Ok(v.clone())
            },
            "write-slot" => {
                let value=if let Some(text)=r["text"].as_str(){parse(text)?}else{r["value"].clone()};
                let v=&value;let key=field(v,"slotId")?;let owner=field(v,"operatorId")?;
                if v["format"]!="AFTERIMAGE-SAVE" || !matches!(v["schemaVersion"].as_u64(),Some(1|2)) || v["payload"].as_str().is_none() || !key_ok(field(v,"storageRevision")?) || self.read("profiles",owner)?["operatorId"]!=owner {return Err("STORAGE_INPUT: invalid save identity".into());}
                let old=self.read("saves",key)?;
                if old["storageRevision"]!=r["expected"] || !old.is_null() && (old["operatorId"]!=owner || old["slotId"]!=key) {return Err("CONFLICT: stored record changed".into());}
                let mut changes=Vec::new();if !old.is_null(){changes.push(Change::raw("backups",key,self.raw("saves",key)?));}
                let text=match r["text"].as_str(){Some(text)=>text.to_string(),None=>encode(v)?};
                changes.push(Change::raw("saves",key,Some(text)));self.commit(changes)?;Ok(json!({"slotId":key,"storageRevision":v["storageRevision"]}))
            },
            "delete-slot" | "delete-recovery" => {
                let key=field(r,"key")?;let c=if operation=="delete-slot" {"saves"} else {"backups"};
                self.matching(c,key,&r["expected"],&r["operatorId"])?;
                let mut changes=Vec::new();if c=="saves"{changes.push(Change::raw("backups",key,self.raw(c,key)?));}
                changes.push(Change::raw(c,key,None));self.commit(changes)?;Ok(Value::Null)
            },
            "update-profile" => {
                let v=&r["value"];let key=field(v,"operatorId")?;
                if self.read("profiles",key)?!=r["expected"] || r["expected"].is_null(){return Err("CONFLICT: profile changed".into());}
                self.commit(vec![Change::value("profiles",key,v.clone())?])?;Ok(v.clone())
            },
            "delete-profile" => {
                let key=field(r,"key")?;
                for c in ["saves","backups"] {for stored_key in self.keys(c)? {let value=self.read(c,&stored_key).map_err(|_|"STORAGE_DEPENDENCY: damaged record remains")?;if value["operatorId"]==key || !value["operatorId"].as_str().is_some_and(key_ok) || value["slotId"]!=stored_key {return Err("STORAGE_DEPENDENCY: saves or recovery remain".into());}}}
                self.commit(vec![Change::raw("profiles",key,None)])?;Ok(Value::Null)
            },
            "quarantine" => {
                let c=field(r,"collection")?;let key=field(r,"key")?;let text=field(r,"expected")?;
                if !["saves","backups"].contains(&c) || self.raw(c,key)?.as_deref()!=Some(text) {return Err("CONFLICT: damaged record changed".into());}
                let id=field(r,"id")?;if !self.read("quarantine",id)?.is_null(){return Err("CONFLICT: quarantine ID exists".into());}
                let value=json!({"sourceCollection":c,"sourceKey":key,"createdAt":r["createdAt"],"text":text});
                self.commit(vec![Change::value("quarantine",id,value.clone())?,Change::raw(c,key,None)])?;Ok(value)
            },
            _ => Err("STORAGE_INPUT: unsupported operation".into()),
        }
    }
    fn migrate(&mut self,operation:&str,r:&Value,current:Value)->Result<Value> {
        if current["complete"]==true {return Err("STORAGE_MIGRATION: already complete".into());}
        match operation {
            "migration-begin" => {
                let manifest=&r["manifest"];
                if manifest["format"]!="AFTERIMAGE-MIGRATION-1" || manifest["complete"]!=false || !["browser","folder"].contains(&field(manifest,"source")?) {return Err("STORAGE_MIGRATION: invalid manifest".into());}
                let items=manifest["items"].as_array().ok_or("STORAGE_MIGRATION: missing inventory")?;let mut seen=HashSet::new();
                for item in items {let c=field(item,"collection")?;let k=field(item,"key")?;
                    if !["profiles","saves","backups","quarantine"].contains(&c) || !key_ok(k) || !seen.insert((c,k)) || field(item,"sha256")?.len()!=64 || item["bytes"].as_u64().is_none_or(|n|n>MAX_RECORD as u64){return Err("STORAGE_MIGRATION: invalid inventory".into());}
                    self.path(c,k)?;
                }
                if !current.is_null() && current!=*manifest {return Err("STORAGE_MIGRATION: source changed; original data retained".into());}
                if current.is_null(){self.commit(vec![Change::value("meta","migration",manifest.clone())?])?;}
                Ok(manifest.clone())
            },
            "migration-record" => {
                let c=field(r,"collection")?;let k=field(r,"key")?;let text=field(r,"text")?;
                let item=current["items"].as_array().and_then(|v|v.iter().find(|x|x["collection"]==c&&x["key"]==k)).ok_or("STORAGE_MIGRATION: record not in manifest")?;
                if item["sha256"]!=digest(text) || item["bytes"]!=text.len(){return Err("STORAGE_MIGRATION: content differs".into());}
                match self.raw(c,k)? {Some(old) if old!=text=>return Err("CONFLICT: migration target differs".into()),Some(_)=>{},None=>self.commit(vec![Change::raw(c,k,Some(text.into()))])?};Ok(Value::Null)
            },
            "migration-finish" => {
                let items=current["items"].as_array().ok_or("STORAGE_MIGRATION: missing inventory")?;
                for item in items {let text=self.raw(field(item,"collection")?,field(item,"key")?)?.ok_or("STORAGE_MIGRATION: missing target")?;if item["sha256"]!=digest(&text) || item["bytes"]!=text.len(){return Err("STORAGE_MIGRATION: verification failed".into());}}
                let last=&current["lastOperator"];if !last.is_null() && !last.as_str().is_some_and(key_ok) {return Err("STORAGE_MIGRATION: invalid last operator".into());}
                let mut complete=current.clone();complete["complete"]=Value::Bool(true);
                self.commit(vec![Change::value("meta","last-operator",last.clone())?,Change::value("meta","migration",complete.clone())?])?;Ok(complete)
            },
            _=>Err("STORAGE_MIGRATION: unsupported operation".into()),
        }
    }
    pub fn settings(&mut self,operation:&str,r:&Value)->Result<Value> {
        self.prepare()?;
        let mut recovered=false;
        let old=match read_bytes(&self.path("settings","current")?,MAX_RECORD)? {
            None=>Value::Null,
            Some(bytes)=>match std::str::from_utf8(&bytes).map_err(|_|"STORAGE_CORRUPT: invalid UTF-8".into()).and_then(parse).and_then(|v|{validate_settings(&v)?;Ok(v)}) {
                Ok(v)=>v,
                Err(error)=>{
                    let backup=self.read("backups","settings")?;validate_settings(&backup).map_err(|_|error)?;
                    let h=format!("{:x}",Sha256::digest(&bytes));
                    // The existing quarantine export is JSON text. For invalid
                    // UTF-8, export a self-describing, lossless byte envelope.
                    // Never substitute replacement characters for user bytes.
                    let text=match std::str::from_utf8(&bytes) {
                        Ok(text)=>text.to_owned(),
                        Err(_)=>encode(&json!({"format":"AFTERIMAGE-BINARY-RECOVERY-1","source":"settings.json","encoding":"hex","byteLength":bytes.len(),"sha256":h,"data":bytes.iter().map(|b|format!("{b:02x}")).collect::<String>()}))?,
                    };
                    let id=format!("quarantine-{}-{}-{}-{}-{}",&h[..8],&h[8..12],&h[12..16],&h[16..20],&h[20..32]);
                    self.commit(vec![Change::value("quarantine",&id,json!({"sourceCollection":"settings","sourceKey":"current","text":text}))?,Change::value("settings","current",backup.clone())?])?;
                    recovered=true;backup
                }
            },
        };
        let existed=!old.is_null();
        let mut next=if old.is_null(){default_settings()}else{old.clone()};
        match operation {
            "read"=>{},
            "initialize" if old.is_null()=>{if let Some(patch)=r["values"].as_object(){for (key,value) in patch {next["values"][key]=value.clone();}}},
            "initialize"=>{},
            "update"=>{
                if old.is_null(){return Err("STORAGE_SETTINGS: initialize first".into());}
                let patch=r["values"].as_object().ok_or("STORAGE_SETTINGS: missing changes")?;
                for (key,value) in patch {
                    if old["values"][key]!=r["expected"][key] {return Err("CONFLICT: settings changed".into());}
                    next["values"][key]=value.clone();
                }
            },
            _=>return Err("STORAGE_SETTINGS: unsupported operation".into()),
        }
        if operation!="read" {
            validate_settings(&next)?;
            if next!=old {let mut changes=Vec::new();if !old.is_null(){changes.push(Change::value("backups","settings",old)?);}changes.push(Change::value("settings","current",next.clone())?);self.commit(changes)?;}
        }
        Ok(json!({"exists":existed || operation!="read","values":next["values"],"recovered":recovered}))
    }
}
fn default_settings()->Value {json!({"format":"AFTERIMAGE-SETTINGS","schemaVersion":1,"values":{"language":"zh-CN","theme":"black","audio":{"volume":60,"muted":false},"display":{"mode":"windowed","width":1440,"height":900}}})}
fn valid_music(v:&Value)->bool {
    v.as_object().is_some_and(|o|o.len()==4) && ["off","one","all"].contains(&v["repeat"].as_str().unwrap_or("")) &&
    v["shuffle"].is_boolean() && v["paused"].is_boolean() && v["sections"].as_object().is_some_and(|o|o.len()<=4 && o.iter().all(|(k,v)|
        ["menu-page","simulations-page","optical","garden-page"].contains(&k.as_str()) && v.as_str().is_some_and(|id|!id.is_empty() && id.len()<=80 && id.bytes().all(|c|c.is_ascii_alphanumeric() || c==b'-'))))
}
fn valid_disclaimer(v:&Value)->bool {
    v.as_object().is_some_and(|o|o.len()==2) && v["accepted"]==true &&
        v["version"].as_str().is_some_and(|s|!s.is_empty() && s.len()<=40 && s.bytes().all(|c|c.is_ascii_alphanumeric() || c==b'-' || c==b'.'))
}
fn validate_settings(v:&Value)->Result<()> {
    let valid=v["format"]=="AFTERIMAGE-SETTINGS" && v["schemaVersion"]==1 && v.as_object().is_some_and(|o|o.len()==3) && v["values"].as_object().is_some_and(|o|o.len()>=4 && o.len()<=6 && o.keys().all(|k|["language","theme","audio","display","music","disclaimer"].contains(&k.as_str()))) && (v["values"].get("disclaimer").is_none() || valid_disclaimer(&v["values"]["disclaimer"])) && (v["values"].get("music").is_none() || valid_music(&v["values"]["music"])) &&
        ["zh-CN","en","ja"].contains(&v["values"]["language"].as_str().unwrap_or("")) && ["warm","graphite","black"].contains(&v["values"]["theme"].as_str().unwrap_or("")) &&
        v["values"]["audio"].as_object().is_some_and(|o|o.len()==2) && v["values"]["audio"]["volume"].as_u64().is_some_and(|n|n<=100) && v["values"]["audio"]["muted"].is_boolean() &&
        v["values"]["display"].as_object().is_some_and(|o|o.len()==3) && ["windowed","maximized","fullscreen"].contains(&v["values"]["display"]["mode"].as_str().unwrap_or("")) &&
        v["values"]["display"]["width"].as_u64().is_some_and(|n|(320..=7680).contains(&n)) && v["values"]["display"]["height"].as_u64().is_some_and(|n|(240..=4320).contains(&n));
    if valid {Ok(())}else{Err("STORAGE_SETTINGS: invalid settings record".into())}
}
pub type StorageState=Arc<Mutex<Store>>;
pub fn root(app:&tauri::App)->Result<PathBuf> {
    if let Some(profile)=std::env::var_os("WEBVIEW2_USER_DATA_FOLDER") {
        let path=PathBuf::from(profile);if !path.is_absolute(){return Err("Explicit WebView2 profile must be absolute for isolated storage".into());}return Ok(path.join("savedat"));
    }
    app.path().local_data_dir().map(|p|p.join("AFTERIMAGE/savedat")).map_err(|e|e.to_string())
}
#[tauri::command]
pub async fn desktop_storage(window:WebviewWindow,state:State<'_,StorageState>,operation:String,request:Value)->Result<Value> {
    super::display::check(&window)?;
    if window.url().map_err(|e|e.to_string())?.path()!="/FE-100-LAB-v1.0.0.html"{return Err("STORAGE_ORIGIN: only main archive may access user saves".into());}
    let state=state.inner().clone();tauri::async_runtime::spawn_blocking(move||state.lock().map_err(|_|"STORAGE_UNAVAILABLE".to_string())?.storage(&operation,&request)).await.map_err(|e|e.to_string())?
}
#[tauri::command]
pub async fn desktop_settings(window:WebviewWindow,state:State<'_,StorageState>,operation:String,request:Value)->Result<Value> {
    super::display::check(&window)?;
    let state=state.inner().clone();tauri::async_runtime::spawn_blocking(move||state.lock().map_err(|_|"STORAGE_UNAVAILABLE".to_string())?.settings(&operation,&request)).await.map_err(|e|e.to_string())?
}

#[cfg(test)] mod tests {
    use super::*;
    use std::sync::atomic::{AtomicU64,Ordering};
    static SERIAL:AtomicU64=AtomicU64::new(0);
    const OWNER:&str="operator-11111111-1111-4111-8111-111111111111";
    const SLOT:&str="slot-22222222-2222-4222-8222-222222222222";
    const REV:&str="revision-33333333-3333-4333-8333-333333333333";
    const REV2:&str="revision-44444444-4444-4444-8444-444444444444";
    struct Fixture {store:Store}
    impl Fixture {
        fn new()->Self {
            let p=std::env::temp_dir().join(format!("afterimage-savedat-unit-{}-{}",std::process::id(),SERIAL.fetch_add(1,Ordering::SeqCst)));
            assert!(!p.exists());Self{store:Store::new(p)}
        }
        fn active()->Self {let mut f=Self::new();let manifest=json!({"format":"AFTERIMAGE-MIGRATION-1","complete":false,"source":"browser","items":[],"lastOperator":null});f.store.storage("migration-begin",&json!({"manifest":manifest})).unwrap();f.store.storage("migration-finish",&json!({})).unwrap();f}
        fn owner(&mut self){self.store.storage("put",&json!({"collection":"profiles","key":OWNER,"value":{"operatorId":OWNER,"displayName":"测试"}})).unwrap();}
    }
    impl Drop for Fixture {fn drop(&mut self){if self.store.root.exists(){assert_eq!(self.store.root.parent(),Some(std::env::temp_dir().as_path()));assert!(self.store.root.file_name().unwrap().to_str().unwrap().starts_with("afterimage-savedat-unit-"));fs::remove_dir_all(&self.store.root).unwrap();}}}
    fn slot(revision:&str,payload:&str)->Value {json!({"format":"AFTERIMAGE-SAVE","schemaVersion":2,"operatorId":OWNER,"slotId":SLOT,"storageRevision":revision,"payload":payload,"progress":{"existing":"unchanged"},"garden":{"cursor":7}})}
    #[test] fn disclaimer_is_optional_and_commits_without_changing_saves_or_preferences() {
        let mut f=Fixture::active();f.owner();let v=slot(REV,"original");
        f.store.storage("write-slot",&json!({"value":v,"expected":null})).unwrap();
        let old=f.store.settings("initialize",&json!({"values":{"theme":"graphite","language":"ja"}})).unwrap()["values"].clone();
        assert!(old.get("disclaimer").is_none());
        let consent=json!({"version":"2026-11-22","accepted":true});
        f.store.settings("update",&json!({"values":{"disclaimer":consent},"expected":{"disclaimer":null}})).unwrap();
        let new=f.store.settings("read",&json!({})).unwrap()["values"].clone();
        assert_eq!(new["disclaimer"],consent);
        for key in ["language","theme","audio","display"] {assert_eq!(new[key],old[key]);}
        assert_eq!(f.store.read("saves",SLOT).unwrap(),v);
        assert!(f.store.settings("update",&json!({"values":{"disclaimer":consent},"expected":{"disclaimer":null}})).is_err());
    }
    #[test] fn malformed_disclaimer_cannot_be_written_as_confirmation() {
        let mut f=Fixture::new();f.store.settings("initialize",&json!({})).unwrap();
        for value in [json!({}),json!({"version":"2026-11-22","accepted":false}),json!({"version":"../file","accepted":true}),json!({"version":1,"accepted":true}),json!({"version":"2026-11-22","accepted":true,"extra":0})] {
            assert!(f.store.settings("update",&json!({"values":{"disclaimer":value},"expected":{"disclaimer":null}})).is_err());
        }
        assert!(f.store.settings("read",&json!({})).unwrap()["values"].get("disclaimer").is_none());
    }
    #[test] fn music_extends_legacy_settings_without_overwriting_other_values() {
        let mut f=Fixture::new();
        f.store.settings("initialize",&json!({"values":{"language":"ja","audio":{"volume":35,"muted":true}}})).unwrap();
        let old=f.store.read("settings","current").unwrap();
        assert_eq!(old["values"].as_object().unwrap().len(),4);
        let music=json!({"repeat":"all","shuffle":true,"paused":true,"sections":{"simulations-page":"vaporware"}});
        f.store.settings("update",&json!({"values":{"music":music},"expected":{"music":null}})).unwrap();
        let new=f.store.read("settings","current").unwrap();
        for key in ["language","theme","audio","display"] {assert_eq!(old["values"][key],new["values"][key]);}
        assert_eq!(new["values"]["music"],music);
        assert_eq!(f.store.read("backups","settings").unwrap(),old);
        assert!(f.store.settings("update",&json!({"values":{"music":music},"expected":{"music":null}})).is_err());
    }
    #[test] fn music_preferences_reject_invalid_shape_and_paths() {
        let mut f=Fixture::new();f.store.settings("initialize",&json!({})).unwrap();
        for music in [json!({}),json!({"repeat":"invalid","shuffle":false,"paused":false,"sections":{}}),json!({"repeat":"one","shuffle":false,"paused":false,"sections":{"menu-page":"../file"}})] {
            assert!(f.store.settings("update",&json!({"values":{"music":music},"expected":{"music":null}})).is_err());
        }
        assert!(f.store.read("settings","current").unwrap()["values"].get("music").is_none());
    }
    #[test] fn repeated_settings_replace_fixed_files_and_preserve_saves() {
        let mut f=Fixture::active();f.owner();let v=slot(REV,"original");f.store.storage("write-slot",&json!({"value":v,"expected":null})).unwrap();
        let mut settings=f.store.settings("initialize",&json!({"values":{}})).unwrap()["values"].clone();
        for i in 0..100 {let next=json!({"volume":i,"muted":false});f.store.settings("update",&json!({"values":{"audio":next},"expected":{"audio":settings["audio"]}})).unwrap();settings["audio"]=next;}
        assert_eq!(f.store.read("saves",SLOT).unwrap(),v);assert_eq!(f.store.entries("saves").unwrap().len(),1);
        assert_eq!(f.store.read("backups","settings").unwrap()["values"]["audio"]["volume"],98);
        assert!(!f.store.root.join("meta/pending.json").exists());assert!(!f.store.root.join("settings.next").exists());
        assert!(f.store.settings("update",&json!({"values":{"theme":"black"},"expected":{"theme":"unknown"}})).unwrap_err().starts_with("CONFLICT"));
    }
    #[test] fn save_overwrite_conflicts_and_recovery_remain_independent() {
        let mut f=Fixture::active();f.owner();let first=slot(REV,"first");let second=slot(REV2,"second");
        f.store.storage("write-slot",&json!({"value":first,"expected":null})).unwrap();
        f.store.storage("write-slot",&json!({"value":second,"expected":REV})).unwrap();
        assert!(f.store.storage("write-slot",&json!({"value":first,"expected":REV})).is_err());
        assert_eq!(f.store.read("saves",SLOT).unwrap(),second);assert_eq!(f.store.read("backups",SLOT).unwrap(),first);
        assert!(f.store.storage("delete-profile",&json!({"key":OWNER})).is_err());
        f.store.storage("delete-slot",&json!({"key":SLOT,"expected":REV2,"operatorId":OWNER})).unwrap();
        assert_eq!(f.store.read("backups",SLOT).unwrap(),second);assert!(f.store.read("saves",SLOT).unwrap().is_null());
        assert!(f.store.storage("delete-profile",&json!({"key":OWNER})).is_err());
    }
    #[test] fn interrupted_backup_and_current_commit_recovers_before_read() {
        for stop in [0,1] {let mut f=Fixture::active();f.owner();let first=slot(REV,"first");let second=slot(REV2,"second");f.store.storage("write-slot",&json!({"value":first,"expected":null})).unwrap();
            f.store.fail_after=Some(stop);assert!(f.store.storage("write-slot",&json!({"value":second,"expected":REV})).is_err());
            assert!(f.store.root.join("meta/pending.json").exists());
            let mut reopened=Store::new(f.store.root.clone());assert_eq!(reopened.storage("read",&json!({"collection":"saves","key":SLOT})).unwrap(),second);
            assert_eq!(reopened.read("backups",SLOT).unwrap(),first);assert!(!f.store.root.join("meta/pending.json").exists());
        }
    }
    #[test] fn interrupted_delete_preserves_backup_and_replays_once() {
        let mut f=Fixture::active();f.owner();let first=slot(REV,"first");f.store.storage("write-slot",&json!({"value":first,"expected":null})).unwrap();
        f.store.fail_after=Some(1);assert!(f.store.storage("delete-slot",&json!({"key":SLOT,"expected":REV,"operatorId":OWNER})).is_err());
        f.store.prepare().unwrap();assert!(f.store.read("saves",SLOT).unwrap().is_null());assert_eq!(f.store.read("backups",SLOT).unwrap(),first);
    }
    #[test] fn migration_hashes_preserve_bytes_resume_and_refuse_duplicates() {
        let mut f=Fixture::new();let text="{ broken legacy JSON preserved }";
        let item=json!({"collection":"saves","key":SLOT,"sha256":digest(text),"bytes":text.len()});
        let manifest=json!({"format":"AFTERIMAGE-MIGRATION-1","complete":false,"source":"folder","items":[item],"lastOperator":null});
        f.store.storage("migration-begin",&json!({"manifest":manifest})).unwrap();
        assert!(f.store.storage("migration-finish",&json!({})).is_err());
        assert!(f.store.storage("migration-record",&json!({"collection":"saves","key":SLOT,"text":"different"})).is_err());
        let r=json!({"collection":"saves","key":SLOT,"text":text});f.store.storage("migration-record",&r).unwrap();f.store.storage("migration-record",&r).unwrap();
        f.store.storage("migration-begin",&json!({"manifest":manifest})).unwrap();f.store.storage("migration-finish",&json!({})).unwrap();
        assert_eq!(f.store.raw("saves",SLOT).unwrap().unwrap(),text);assert_eq!(f.store.entries("saves").unwrap().len(),1);
        assert!(f.store.storage("migration-record",&r).is_err());
    }
    #[test] fn corrupt_settings_recover_backup_and_retain_bad_original() {
        let mut f=Fixture::active();f.store.settings("initialize",&json!({"values":{}})).unwrap();
        f.store.settings("update",&json!({"values":{"theme":"warm"},"expected":{"theme":"black"}})).unwrap();
        fs::write(f.store.root.join("settings.json"),"{broken").unwrap();
        let v=f.store.settings("read",&json!({})).unwrap();assert_eq!(v["values"]["theme"],"black");assert_eq!(v["recovered"],true);
        let q=f.store.entries("quarantine").unwrap();assert_eq!(q.len(),1);assert_eq!(parse(q[0]["text"].as_str().unwrap()).unwrap()["text"],"{broken");
    }
    #[test] fn invalid_utf8_settings_recover_and_export_exact_original_bytes() {
        for stop in [None,Some(0),Some(1)] {
            let mut f=Fixture::active();f.store.settings("initialize",&json!({"values":{"language":"ja"}})).unwrap();
            let backup=f.store.read("settings","current").unwrap();
            f.store.settings("update",&json!({"values":{"theme":"warm"},"expected":{"theme":"black"}})).unwrap();
            let bytes=b"{\xff\x80\x00\xfe corrupted settings}";
            fs::write(f.store.root.join("settings.json"),bytes).unwrap();f.store.fail_after=stop;
            let first=f.store.settings("read",&json!({}));
            if stop.is_some(){assert!(first.is_err());assert_eq!(fs::read(f.store.root.join("settings.json")).unwrap(),bytes);}
            else {assert_eq!(first.unwrap()["recovered"],true);}
            let mut reopened=Store::new(f.store.root.clone());let result=reopened.settings("read",&json!({})).unwrap();
            assert_eq!(result["values"],backup["values"]);assert_eq!(reopened.read("backups","settings").unwrap(),backup);
            let records=reopened.entries("quarantine").unwrap();assert_eq!(records.len(),1);
            let record=parse(records[0]["text"].as_str().unwrap()).unwrap();let export=parse(record["text"].as_str().unwrap()).unwrap();
            assert_eq!(export["format"],"AFTERIMAGE-BINARY-RECOVERY-1");assert_eq!(export["encoding"],"hex");assert_eq!(export["byteLength"],bytes.len());
            let hex=export["data"].as_str().unwrap();let original:Vec<u8>=(0..hex.len()).step_by(2).map(|i|u8::from_str_radix(&hex[i..i+2],16).unwrap()).collect();
            assert_eq!(original,bytes);assert_eq!(export["sha256"],format!("{:x}",Sha256::digest(bytes)));
            reopened.settings("read",&json!({})).unwrap();assert_eq!(reopened.entries("quarantine").unwrap().len(),1);
            assert!(!f.store.root.join("meta/pending.json").exists());
        }
    }
    #[test] fn invalid_utf8_without_valid_backup_never_resets_settings() {
        for backup in [None,Some(b"{invalid".as_slice()),Some(b"\xff".as_slice())] {
            let mut f=Fixture::active();f.store.settings("initialize",&json!({})).unwrap();
            let bytes=b"\xff\xfe settings";fs::write(f.store.root.join("settings.json"),bytes).unwrap();
            if let Some(bytes)=backup {fs::write(f.store.root.join("backups/settings.json"),bytes).unwrap();}
            for operation in ["read","initialize"] {assert!(f.store.settings(operation,&json!({})).is_err());}
            assert_eq!(fs::read(f.store.root.join("settings.json")).unwrap(),bytes);assert!(f.store.entries("quarantine").unwrap().is_empty());
            assert!(!f.store.root.join("meta/pending.json").exists());
        }
    }
    #[cfg(windows)]
    #[test] fn invalid_utf8_readonly_settings_preserve_bytes_until_recovery_can_finish() {
        let mut f=Fixture::active();f.store.settings("initialize",&json!({})).unwrap();
        f.store.settings("update",&json!({"values":{"theme":"warm"},"expected":{"theme":"black"}})).unwrap();
        let file=f.store.root.join("settings.json");let bytes=b"\xff damaged";fs::write(&file,bytes).unwrap();
        let mut permissions=fs::metadata(&file).unwrap().permissions();permissions.set_readonly(true);fs::set_permissions(&file,permissions).unwrap();
        let refused=f.store.settings("read",&json!({}));
        let mut permissions=fs::metadata(&file).unwrap().permissions();permissions.set_readonly(false);fs::set_permissions(&file,permissions).unwrap();
        assert!(refused.is_err());assert_eq!(fs::read(&file).unwrap(),bytes);assert_eq!(f.store.entries("quarantine").unwrap().len(),1);
        assert_eq!(f.store.settings("read",&json!({})).unwrap()["values"]["theme"],"black");
    }
    #[test] fn traversal_unknown_commands_and_write_refusal_do_not_replace_data() {
        let mut f=Fixture::active();f.owner();let first=slot(REV,"first");f.store.storage("write-slot",&json!({"value":first,"expected":null})).unwrap();
        for key in ["../settings","C:\\outside","slot-../../x", "", "slot-22222222-2222-4222-8222-222222222222/other"]{assert!(f.store.raw("saves",key).is_err());}
        assert!(f.store.storage("erase-all",&json!({})).is_err());
        fs::create_dir(f.store.root.join("meta/pending.next")).unwrap();
        assert!(f.store.storage("write-slot",&json!({"value":slot(REV2,"second"),"expected":REV})).is_err());
        assert_eq!(f.store.read("saves",SLOT).unwrap(),first);
    }
    #[test] fn corrupt_settings_without_valid_recovery_are_not_reset() {
        let mut f=Fixture::active();f.store.settings("initialize",&json!({"values":{}})).unwrap();
        fs::write(f.store.root.join("settings.json"),"{unrecoverable").unwrap();
        assert!(f.store.settings("read",&json!({})).is_err());assert!(f.store.settings("initialize",&json!({"values":{}})).is_err());
        assert_eq!(fs::read_to_string(f.store.root.join("settings.json")).unwrap(),"{unrecoverable");
        assert!(!f.store.root.join("meta/pending.json").exists());
    }
    #[test] fn save_serialization_bytes_and_previous_copy_are_preserved() {
        let mut f=Fixture::active();f.owner();let text=format!("{{\"storageRevision\":\"{REV}\",\"slotId\":\"{SLOT}\",\"operatorId\":\"{OWNER}\",\"format\":\"AFTERIMAGE-SAVE\",\"schemaVersion\":1,\"payload\":\"opaque bytes\",\"garden\":{{\"z\":7,\"a\":2}}}}");
        f.store.storage("write-slot",&json!({"text":text,"expected":null})).unwrap();assert_eq!(f.store.raw("saves",SLOT).unwrap().unwrap(),text);
        let second=text.replace(REV,REV2);f.store.storage("write-slot",&json!({"text":second,"expected":REV})).unwrap();
        assert_eq!(f.store.storage("record",&json!({"collection":"saves","key":SLOT})).unwrap(),second);assert_eq!(f.store.raw("backups",SLOT).unwrap().unwrap(),text);
    }
    #[cfg(windows)]
    #[test] fn readonly_save_refuses_replace_and_preserves_recovery() {
        let mut f=Fixture::active();f.owner();let first=slot(REV,"first");let second=slot(REV2,"second");f.store.storage("write-slot",&json!({"value":first,"expected":null})).unwrap();
        let file=f.store.path("saves",SLOT).unwrap();let mut permissions=fs::metadata(&file).unwrap().permissions();permissions.set_readonly(true);fs::set_permissions(&file,permissions).unwrap();
        let refused=f.store.storage("write-slot",&json!({"value":second,"expected":REV}));
        let mut permissions=fs::metadata(&file).unwrap().permissions();permissions.set_readonly(false);fs::set_permissions(&file,permissions).unwrap();
        assert!(refused.is_err());assert_eq!(f.store.read("saves",SLOT).unwrap(),first);assert_eq!(f.store.read("backups",SLOT).unwrap(),first);
        f.store.prepare().unwrap();assert_eq!(f.store.read("saves",SLOT).unwrap(),second);
    }
    #[cfg(windows)]
    #[test] fn locked_destination_retains_original_and_recovers_after_unlock() {
        use std::os::windows::fs::OpenOptionsExt;
        let mut f=Fixture::active();f.owner();let first=slot(REV,"first");let second=slot(REV2,"second");f.store.storage("write-slot",&json!({"value":first,"expected":null})).unwrap();
        let held=OpenOptions::new().read(true).share_mode(1).open(f.store.path("saves",SLOT).unwrap()).unwrap();
        assert!(f.store.storage("write-slot",&json!({"value":second,"expected":REV})).is_err());assert_eq!(f.store.read("saves",SLOT).unwrap(),first);
        drop(held);f.store.prepare().unwrap();assert_eq!(f.store.read("saves",SLOT).unwrap(),second);assert_eq!(f.store.read("backups",SLOT).unwrap(),first);
    }
}
