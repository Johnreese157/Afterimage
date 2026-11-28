/* Presentation only: no access to controller state, numerical units or archives. */
(function(global){
  'use strict';
  const LAB=global.LAB=global.LAB||{},catalog=LAB.localeCatalog;
  const supported=['zh-CN','en','ja'],listeners=new Set(),cache=new Map(),missing=new Set();
  const escape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  let language='zh-CN',persisted=true;
  try{const saved=(global.AfterimagePreferences?.storage||global.AfterimageNative?.preferences||global.localStorage)?.getItem('afterimage-language');if(supported.includes(saved))language=saved;}catch(_){persisted=false;}
  const japanese=LAB.localeJapanese,jaMessages=new Map(japanese.messages);
  const messages=new Map(catalog.messages),terms=new Map(catalog.terms.map(row=>[row[0],row]));
  for(const [source,revised] of Object.entries(catalog.revisedChinese)){
    if(messages.has(source)&&!messages.has(revised))messages.set(revised,messages.get(source));
    if(jaMessages.has(source)&&!jaMessages.has(revised))jaMessages.set(revised,jaMessages.get(source));
  }
  const semanticPNT=Object.assign({},catalog.semanticPNT);
  for(const [source,revised]of Object.entries(catalog.revisedChinese))if(semanticPNT[source])semanticPNT[revised]=semanticPNT[source];
  const chinesePattern=new RegExp([...new Set([...Object.keys(catalog.revisedChinese),...Object.keys(semanticPNT)])].filter(s=>s.length>3).sort((a,b)=>b.length-a.length).map(escape).join('|'),'gu');
  const termExpression=word=>(/^[A-Za-z0-9]/.test(word)?'(?<![A-Za-z_])':'')+escape(word)+(/[A-Za-z0-9]$/.test(word)?'(?![A-Za-z_])':'');
  const models=/\b(?:LE[-—]?\d+[A-Za-z]*(?:[- ](?:PC|PL4|PLB(?:-2R)?))?|FE-100|PLB|PL4|CE-1|F45|WA\d+[A-Z]|GC\d+[A-Z]?|40341-P902K)\b/g;
  // Resolve the longest source phrase before shorter fragments. Otherwise the
  // message "高度" splits the height reference "PD 高度" into pupillary distance.
  const sourcePattern=new RegExp([...new Set([...messages.keys(),...terms.keys()])].sort((a,b)=>b.length-a.length)
    .map(word=>messages.has(word)?escape(word):termExpression(word)).join('|')+'|'+models.source,'gu');
  const termOrModelPattern=new RegExp([...terms.keys()].sort((a,b)=>b.length-a.length).map(termExpression).join('|')+'|'+models.source,'gu');
  function label(key){const row=catalog.context[key];if(!row)throw Error('Unknown language label: '+key);return language==='ja'?japanese.context[key]:row[language==='en'?1:0];}
  // Display style only. Translation sources and stored data remain canonical.
  // Units, formulas, paths and case-sensitive identifiers are not English prose.
  const caseUnits=new Set('mm cm km m s ms min h kg g kgf N kPa Pa Hz kHz rpm px pt em rem vw vh vmin vmax dB rad deg dpi sin cos tan atan atan2 sqrt abs pow log exp'.split(' '));
  function englishCase(value){
    const source=String(value??'');if(language!=='en')return source;
    return source.replace(/(?:\b(?:https?|file):\/\/[^\s<>]+|\b[\w.-]+\.(?:json|html?|pdf|zip|js|cjs|css|csv|png|md|txt)\b|\b(?:i\.e\.|e\.g\.)|\{[^{}\n]+\}|[\p{L}\p{M}0-9_]+(?:['’][\p{L}\p{M}]+)*)/gu,(word,offset)=>{
      if(!/^\p{Ll}/u.test(word)||caseUnits.has(word)||/[\p{Lu}0-9_]/u.test(word.slice(1))||/[{}:/.]/.test(word))return word;
      if(word.length===1&&(word!=='a'&&word!=='i'||/[=+−×÷*/^∫Σ]/.test(source.slice(Math.max(0,offset-1),offset)+source.slice(offset+1,offset+2))))return word;
      return word[0].toUpperCase()+word.slice(1);
    });
  }
  function displayText(value,context=''){const translated=text(value,context);return context==='notation'?translated:englishCase(translated);}
  function workorderTitle(title,caseId,blind=false){
    const customer=Object.hasOwn(catalog.customers,caseId)?catalog.customers[caseId]:null;
    if(!customer)return text(title);
    const name=customer.names[language==='ja'?2:language==='en'?1:0];
    // Titles may describe the intended error; retain independent-mode masking.
    const heading=blind?displayText('工单'):displayText(title).replace(/^\s*\d+\s*[·・.-]\s*/, '');
    return customer.number+' - '+name+' - '+heading;
  }
  // Local semantic tokens bind each marking independently. Never infer PNT's
  // meaning from other words in a sentence or the language currently selected.
  function token(key){if(!catalog.context[key])throw Error('Unknown language label: '+key);return '{{'+key+'}}';}
  function text(value,context=''){
    const original=String(value??'');if(!original||!/[A-Za-z\p{Script=Han}]/u.test(original))return original;
    if(['IRIS PRECISION','IRIS PRECISION · V · FE-100','V / FE-100'].includes(original.trim()))return original;
    // Printed legends and mathematical notation are identifiers, not prose.
    // Chinese device messages still translate; native panel labels stay verbatim.
    if(context==='notation'||(context==='device'&&!/\p{Script=Han}/u.test(original)))return original;
    const key=language+'\0'+context+'\0'+original;if(cache.has(key))return cache.get(key);
    const trimmed=original.trim();
    let result;
    let authored=false;
    if(context&&catalog.context[context]){result=label(context);authored=true;}
    else if(language==='ja'&&jaMessages.has(trimmed)){result=jaMessages.get(trimmed);authored=true;}
    else if(language==='en'&&messages.has(trimmed)){result=messages.get(trimmed);authored=true;}
    else if(language==='zh-CN'&&Object.hasOwn(catalog.revisedChinese,trimmed))result=catalog.revisedChinese[trimmed];
    else result=trimmed;
    if(context==='frameConditions')result=result.replace(/\bPNT\b/g,token('frame.PNT'));
    const semanticValues=[],protectSemantic=value=>'\uE004'+(semanticValues.push(value)-1)+'\uE005';
    const protectTokens=value=>value.replace(/\{\{([A-Za-z]+\.[A-Za-z]+)\}\}/g,(_,key)=>protectSemantic(label(key)));
    result=protectTokens(result);
    if(language==='ja'){
      // Opaque replacements prevent Japanese wording from being re-expanded.
      // The original strings, device codes and numeric values stay canonical.
      if(!authored){
        const translated=[],keep=value=>'\uE002'+(translated.push(value)-1)+'\uE003';
        result=result.replace(sourcePattern,source=>keep(jaMessages.get(source)??japanese.terms[source]??source));
        if(/\p{Script=Han}/u.test(result))missing.add(original);
        result=result.replace(/\uE002(\d+)\uE003/g,(_,i)=>translated[Number(i)]);
      }
      result=result.replace(/(?<=\d)mm\b/g,'ミリメートル').replace(/右眼\s*眼/g,'右眼').replace(/左眼\s*眼/g,'左眼');
    }else if(language==='en'){
      // Never expand codes inside an already authored English sentence. Keep
      // translated fragments opaque while resolving the remaining source text.
      if(!authored){
        const translated=[],keep=value=>'\uE002'+(translated.push(value)-1)+'\uE003';
        result=result.replace(sourcePattern,source=>keep(messages.get(source)??terms.get(source)?.[2]??source));
        result=result.replace(/\uE002(\d+)\uE003/g,(_,i)=>' '+translated[Number(i)]+' ');
      }
      result=result.replace(/。/g,'. ').replace(/，/g,', ').replace(/；/g,'; ').replace(/：/g,': ').replace(/（/g,' (').replace(/）/g,') ').replace(/、/g,', ').replace(/／/g,'/').replace(/？/g,'? ').replace(/！/g,'! ').replace(/[“「]/g,'“').replace(/[”」]/g,'”');
      result=result.replace(/\s+([,.;:!?%)\]])/g,'$1').replace(/([(\[])\s+/g,'$1').replace(/([^\S\n])+/g,' ').trim();
      if(/\p{Script=Han}/u.test(result))missing.add(original);
    }else{
      const protectedModels=[];
      result=result.replace(chinesePattern,source=>{
        const revised=catalog.revisedChinese[source]||source,meaning=semanticPNT[source];
        return meaning?protectTokens(revised.replace(/\bPNT\b/g,token(meaning))):revised;
      });
      result=result.replace(/\bPC(?= 型)/g,model=>'\uE000'+(protectedModels.push(model)-1)+'\uE001');
      result=result.replace(/LE[-—]9000 LAB/g,'AFTERIMAGE');
      result=result.replace(/\bR(?=\s*(?:仅后缘|也倒前后缘|模式))/g,'后缘');
      // A complete reference title can contain a model ID. Match the title and
      // model in one pass so protecting FE-100 does not split its translation.
      result=result.replace(termOrModelPattern,source=>terms.has(source)?terms.get(source)[1]:source);
      result=result.replace(/\uE000(\d+)\uE001/g,(_,i)=>protectedModels[Number(i)]);
      result=result.replace(/(?<=\d)mm\b/g,'毫米').replace(/(?<=\d)KiB\b/g,'千二进制字节');
      result=result.replace(/右眼\s*眼/g,'右眼').replace(/左眼\s*眼/g,'左眼');
    }
    result=result.replace(/\uE004(\d+)\uE005/g,(_,i)=>semanticValues[Number(i)]);
    result=original.match(/^\s*/)[0]+result+original.match(/\s*$/)[0];
    if(cache.size>=2048)cache.clear();cache.set(key,result);return result;
  }
  function set(next,{remember=true}={}){
    if(!supported.includes(next))throw RangeError('Unsupported interface language');
    if(remember){try{(global.AfterimagePreferences?.storage||global.AfterimageNative?.preferences||global.localStorage).setItem('afterimage-language',next);persisted=true;}catch(_){persisted=false;}}
    if(next===language)return {language,persisted};
    language=next;cache.clear();missing.clear();
    for(const listener of listeners)listener(language);
    return {language,persisted};
  }
  // Shared UI preference only: receiving another page's change never writes
  // it back, resets a practice or creates a storage-event feedback loop.
  function syncLanguagePreference(){
    if(!persisted)return;
    try{const saved=(global.AfterimagePreferences?.storage||global.AfterimageNative?.preferences||global.localStorage)?.getItem('afterimage-language');set(supported.includes(saved)?saved:'zh-CN',{remember:false});}catch(_){}
  }
  global.addEventListener?.('storage',event=>{if(event.key===null||event.key==='afterimage-language')syncLanguagePreference();});
  global.addEventListener?.('pageshow',syncLanguagePreference);
  global.addEventListener?.('focus',syncLanguagePreference);
  // Native browser exception messages follow the browser's language, not ours.
  // Keep authored error detail; map native failures to stable, translatable text.
  function errorText(error){
    const source=String(error?.message||error||'');
    if(/\p{Script=Han}/u.test(source)||messages.has(source))return source;
    const native={
      SecurityError:'浏览器阻止了此操作，请检查当前页面的存储权限。',
      NotAllowedError:'尚未获得此操作所需的权限，请重新授权后再试。',
      QuotaExceededError:'存储空间不足，请导出练习备份或释放空间后再试。',
      AbortError:'操作已取消，未确认保存成功。',
      NotFoundError:'找不到所选文件或目录，请重新选择。',
      InvalidStateError:'浏览器当前无法访问此存储，请重新连接后再试。',
      SyntaxError:'文件内容不是有效的数据格式，请检查原文件。'
    };
    return native[error?.name]||'操作未能完成，请重试并检查浏览器与存储权限。';
  }
  LAB.locale=Object.freeze({text,displayText,englishCase,label,token,set,errorText,workorderTitle,get:()=>language,persisted:()=>persisted,
    subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);},
    missing:()=>[...missing],resetMissing:()=>missing.clear()});
})(globalThis);
