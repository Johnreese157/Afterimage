/* Localize authored display nodes, retaining canonical text for reversible
 * language changes. Form values, data attributes and user content are untouched. */
(() => {
  'use strict';
  const L=LAB.locale,originals=new WeakMap(),attributes=new WeakMap(),fontSizes=new WeakMap();
  const attributeNames=['aria-label','aria-description','title','placeholder','alt'];
  const excluded='script,style,[data-user-content],[data-locale-ignore]';
  const measureContext=document.createElement('canvas').getContext('2d');
  let observer;
  function context(element,source){
    if(element.closest('[data-locale-verbatim]'))return 'notation';
    // Warning sentences are localized prose, not printed hardware identifiers.
    if(element.closest('[data-lcd-message]'))return '';
    if(element.closest('.lcd-screen text')&&(!element.closest('[data-lcd-menu]')||L.get()==='en'))return 'device';
    const explicit=element.closest('[data-locale-key]');if(explicit)return explicit.dataset.localeKey;
    if(element.closest('[data-lcd-conditions]'))return 'frameConditions';
    const field=element.closest('[data-lcd-field]')?.dataset.lcdField;
    if(field==='HEIGHT'&&/^(?:PD|BT)?↕$/.test(source.trim()))return 'height.'+(source.includes('PD')?'PD':source.includes('BT')?'BT':'CENTER');
    if(field==='PNT'&&source.trim()==='PNT')return element.closest('[data-section-kind]')?.dataset.sectionKind==='groove'?'groove.PNT':'profile.PNT';
    const menu=element.closest('[data-menu-item]')?.dataset.menuItem;
    if(menu==='SFB_MODE'&&['R','F & R'].includes(source.trim()))return 'sfb.'+(source.includes('F')?'FR':'R');
    if(menu==='LANGUAGE'&&source==='LANGUAGE')return 'parameter.LANGUAGE';
    return '';
  }
  function updateText(node){
    const parent=node.parentElement;if(!parent||parent.closest('script,style,textarea,code,pre,[data-user-content]'))return;
    const local=parent.closest('[data-locale-ignore]');if(local&&!parent.closest('[data-live-operation]'))return;
    const old=originals.get(node),current=node.nodeValue;
    const source=old&&current===old.output?old.source:current;
    const workorder=parent.closest('[data-workorder-id]');
    const output=workorder?L.workorderTitle(source,workorder.dataset.workorderId,workorder.hasAttribute('data-workorder-blind')):local?L.englishCase(source):L.displayText(source,context(parent,source));
    originals.set(node,{source,output});if(current!==output)node.nodeValue=output;
  }
  function updateAttributes(element){
    if(element.matches('script,style')||element.closest('[data-user-content],[data-locale-ignore]'))return;
    let record=attributes.get(element);if(!record){record={};attributes.set(element,record);}
    for(const name of attributeNames){
      if(!element.hasAttribute(name))continue;
      const current=element.getAttribute(name),old=record[name],source=old&&current===old.output?old.source:current;
      let output=L.displayText(source);
      if(name==='aria-label'&&element.matches('.machine-key[data-device-key]')){
        const legend=element.querySelector('[data-locale-verbatim]')?.textContent;
        if(legend)output=legend+' · '+output;
      }
      record[name]={source,output};if(current!==output)element.setAttribute(name,output);
    }
    if(element.matches('input[data-locale-default]')&&!element.dataset.userEdited){
      const value=L.displayText(element.dataset.localeDefault);element.value=value;element.defaultValue=value;
    }
  }
  // Measure in logical SVG units. Browser SVG glyph hinting varies with zoom;
  // it must not alter stored caption geometry on resize or reading-panel changes.
  function textWidth(element){
    const style=getComputedStyle(element);
    measureContext.font=style.fontStyle+' '+style.fontWeight+' '+style.fontSize+' '+style.fontFamily;
    const spacing=parseFloat(style.letterSpacing)||0;
    return Math.round((measureContext.measureText(element.textContent).width+Math.max(0,[...element.textContent].length-1)*spacing)*1000)/1000;
  }
  function fitText(element,width){
    if(!element||width<=0)return;
    if(!fontSizes.has(element))fontSizes.set(element,element.getAttribute('font-size'));
    const initial=fontSizes.get(element);if(initial)element.setAttribute('font-size',initial);else element.removeAttribute('font-size');
    const measured=textWidth(element);
    if(measured>width){
      const size=parseFloat(getComputedStyle(element).fontSize);
      element.setAttribute('font-size',Math.max(14,size*width/measured));
    }
    const fitted=Math.min(width,textWidth(element));
    if(fitted>0){element.setAttribute('textLength',fitted);element.setAttribute('lengthAdjust','spacingAndGlyphs');}
    else{element.removeAttribute('textLength');element.removeAttribute('lengthAdjust');}
    return fitted;
  }
  function fitSVG(root){
    const element=root.nodeType===3?root.parentElement:root;if(!element?.querySelectorAll)return;
    const svgs=new Set([...element.querySelectorAll('svg'),...(element.closest('svg')?[element.closest('svg')]:[])]);
    for(const svg of svgs){
      if(!svg.getBoundingClientRect().width)continue;
      for(const field of svg.querySelectorAll('[data-lcd-field]')){
        const labels=[...field.children].filter(e=>e.tagName==='text'),label=labels[0],value=labels.at(-1),colon=labels.length===3?labels[1]:null;
        if(!label)continue;
        const x=Number(label.getAttribute('x')),end=Number(value.getAttribute('x'));
        const width=fitText(label,Math.max(80,end-x-(value===label?0:textWidth(value))-28));
        const mark=field.querySelector('rect');if(mark)mark.setAttribute('width',width+4);
        if(colon)colon.setAttribute('x',x+width+3);
      }
      for(const row of svg.querySelectorAll('[data-menu-item]')){
        const texts=[...row.querySelectorAll('text')],label=texts[1],value=texts[2];
        fitText(label,580-(value?textWidth(value)+18:0));
      }
      // Long translated captions share the existing SVG coordinate system.
      const width=svg.viewBox?.baseVal?.width;if(!width)continue;
      for(const t of svg.querySelectorAll(':scope > text,:scope > g > text')){
        if(t.closest('[data-lcd-field],[data-menu-item]')||t.classList.contains('brand-chinese'))continue;
        // Printed condition codes fit at the LCD's authored size in every mode.
        // Keep native glyph widths; translation fitting must not stretch them
        // when the flat-edging mode is blank or optional POL/FC codes change.
        if(t.hasAttribute('data-lcd-conditions')){
          t.removeAttribute('textLength');t.removeAttribute('lengthAdjust');
          continue;
        }
        const x=parseFloat(t.getAttribute('x'));if(!Number.isFinite(x))continue;
        const anchor=t.getAttribute('text-anchor')||getComputedStyle(t).textAnchor;
        fitText(t,Math.max(24,anchor==='end'?x-8:anchor==='middle'?Math.min(x,width-x)*2-16:width-x-8));
      }
    }
  }
  function translate(root){
    if(root.nodeType===3){updateText(root);fitSVG(root);return;}
    if(root.nodeType!==1||root.closest(excluded)&&!root.matches('[data-live-operation]'))return;
    updateAttributes(root);
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT,{acceptNode(node){return node.nodeType===1&&node.matches(excluded)&&!node.matches('[data-live-operation]')?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT;}});
    while(walker.nextNode()){const node=walker.currentNode;if(node.nodeType===3)updateText(node);else updateAttributes(node);}
    fitSVG(root);
  }
  function refresh(){
    document.documentElement.lang=L.get();document.documentElement.dataset.language=L.get();
    translate(document.body);document.title='AFTERIMAGE · V FE-100 · '+LAB.identity.displayVersion;
    document.querySelector('meta[name="description"]').content=L.displayText('FE-100 眼镜磨边机离线教学模拟器。');
    for(const button of document.querySelectorAll('[data-language-choice]'))button.setAttribute('aria-pressed',String(button.dataset.languageChoice===L.get()));
    const status=document.getElementById('language-status');
    if(status){status.textContent=L.persisted()?'语言选择保存在当前浏览器；切换语言不会重置练习。':'当前浏览器无法保存偏好；本次语言选择仍然有效，练习保持不变。';translate(status);}
  }
  for(const button of document.querySelectorAll('[data-language-choice]'))button.addEventListener('click',()=>{L.set(button.dataset.languageChoice);refresh();});
  document.addEventListener('input',event=>{if(event.target.matches('input[data-locale-default]'))event.target.dataset.userEdited='true';});
  L.subscribe(refresh);refresh();
  observer=new MutationObserver(records=>{
    const roots=new Set();
    for(const record of records){
      if(record.type==='characterData')updateText(record.target);
      else if(record.type==='attributes')updateAttributes(record.target);
      else for(const node of record.addedNodes)roots.add(node);
    }
    for(const root of roots)if(root.isConnected)translate(root);
  });
  observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attributeNames});
  // Presentation refresh only; navigation and resize never dispatch device events.
  addEventListener('resize',()=>fitSVG(document.body));
  addEventListener('hashchange',()=>requestAnimationFrame(()=>fitSVG(document.body)));
  LAB.localeView=Object.freeze({refresh});
})();
