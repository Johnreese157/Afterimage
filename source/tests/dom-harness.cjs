/* Stateful DOM-adapter regression checks. This does not render HTML or validate
 * browser layout, file:// behavior, native accessibility or file pickers.
 * Dynamic nodes are registered only when the actual app inserts their HTML;
 * removed nodes really disappear from getElementById. No phantom IDs. */
'use strict';
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), assert = require('node:assert/strict');
const base = path.resolve(__dirname, '..');
function createHarness(options = {}) {
  if(options.release===false)throw new Error('Build the release before running the DOM adapter; source-only assembly is not supported.');
  const sourceHTML = fs.readFileSync(path.join(base, 'release/FE-100-LAB-v1.0.0.html'), 'utf8');
  const ids = new Map(), listeners = {}, blobs = [], downloads = [], frames = new Map();
  let nextFrame = 1, nextTimer=1, observedState;const timers=new Map();
  const motion = {matches:!!options.reducedMotion, handlers:{}, addEventListener(type, fn){this.handlers[type] = fn;}};
  const voidTags = new Set(['AREA','BASE','BR','COL','EMBED','HR','IMG','INPUT','LINK','META','PARAM','SOURCE','TRACK','WBR','PATH','CIRCLE','RECT','STOP']);
  function unregister(element) {
    element.children.forEach(unregister);
    if (element.id && ids.get(element.id) === element) ids.delete(element.id);
  }
  class Element {
    constructor(tag = 'div', attrs = {}, parent = null) {
      this.tagName = tag.toUpperCase(); this.attrs = attrs; this.parentElement = parent;
      this.children = []; this.style = {}; this.handlers = {}; this.scrollTop = 0; this.writes = 0;
      this.open = Object.hasOwn(attrs,'open'); this.disabled = Object.hasOwn(attrs,'disabled');
      this.checked = Object.hasOwn(attrs,'checked'); this._value = attrs.value ?? '';
      this._html = ''; this._text = ''; this.dataset = {};
      for(const [key,value] of Object.entries(attrs)) if(key.startsWith('data-')) this.dataset[key.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())] = value;
      this.id = attrs.id || '';
    }
    set innerHTML(html) {
      this.children.forEach(unregister); this.children = []; this._html = String(html); this.writes++;
      const stack = [this], re = /<(\/?)([A-Za-z][\w:-]*)\b([^>]*?)\/?\s*>/g;
      let match;
      while((match = re.exec(this._html))) {
        const tag = match[2].toUpperCase();
        if(match[1]) {let i=stack.length-1;while(i>0 && stack[i].tagName!==tag)i--;if(i>0)stack.length=i;continue;}
        const attrs = {};
        for(const attribute of match[3].matchAll(/([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g)) attrs[attribute[1]] = attribute[2] ?? attribute[3] ?? attribute[4] ?? '';
        const parent = stack[stack.length-1], node = new Element(tag,attrs,parent);parent.children.push(node);
        if(!voidTags.has(tag) && !/\/\s*>$/.test(match[0])) stack.push(node);
      }
    }
    get options(){return this.querySelectorAll('option');}
    set id(value){if(this._id&&ids.get(this._id)===this)ids.delete(this._id);this._id=String(value);this.attrs.id=this._id;if(this._id){assert.ok(!ids.has(this._id)||ids.get(this._id)===this,'Duplicate live DOM ID: '+this._id);ids.set(this._id,this);}}
    get id(){return this._id||'';}
    set className(value){this.attrs.class=String(value);}
    get className(){return this.attrs.class||'';}
    get classList(){return {add:(...names)=>{this.className=[...new Set(this.className.split(/\s+/).filter(Boolean).concat(names))].join(' ');}};}
    get innerHTML(){return this._html;}
    set textContent(value){this.children.forEach(unregister);this.children=[];this._text=String(value);this._html='';}
    get textContent(){return this._text;}
    set value(value){this._value=value;}
    get value(){return this._value === '' && this.tagName === 'SELECT' ? this.querySelector('option')?.attrs.value || '' : this._value;}
    matches(selector){
      if(selector.startsWith('#'))return this.id===selector.slice(1);
      if(selector.startsWith('.'))return (this.attrs.class||'').split(/\s+/).includes(selector.slice(1));
      const attribute=selector.match(/^\[([^=\]]+)(?:="([^"]*)")?\]$/);
      if(attribute)return Object.hasOwn(this.attrs,attribute[1]) && (attribute[2] == null || this.attrs[attribute[1]]===attribute[2]);
      return this.tagName===selector.toUpperCase();
    }
    querySelectorAll(selector){const found=[];const visit=node=>node.children.forEach(child=>{if(child.matches(selector))found.push(child);visit(child);});visit(this);return found;}
    querySelector(selector){return this.querySelectorAll(selector)[0] || null;}
    closest(selector){let node=this;while(node){if(node.matches(selector))return node;node=node.parentElement;}return null;}
    append(...nodes){for(const node of nodes){if(node.parentElement){const siblings=node.parentElement.children,index=siblings.indexOf(node);if(index>=0)siblings.splice(index,1);}node.parentElement=this;this.children.push(node);}}
    before(...nodes){const parent=this.parentElement;if(!parent)return;for(const node of nodes){parent.append(node);parent.children.pop();parent.children.splice(parent.children.indexOf(this),0,node);}}
    after(...nodes){const parent=this.parentElement;if(!parent)return;let anchor=this;for(const node of nodes){parent.append(node);parent.children.pop();parent.children.splice(parent.children.indexOf(anchor)+1,0,node);anchor=node;}}
    insertAdjacentHTML(position,html){const fragment=new Element();fragment.innerHTML=html;const nodes=[...fragment.children];if(position==='afterbegin'){if(this.children.length)this.children[0].before(...nodes);else this.append(...nodes);}else if(position==='beforeend')this.append(...nodes);else if(position==='beforebegin')this.before(...nodes);else if(position==='afterend')this.after(...nodes);else throw new Error('Invalid insertAdjacentHTML position: '+position);}
    addEventListener(type,fn){this.handlers[type]=fn;}
    setAttribute(name,value){this.attrs[name]=String(value);}
    getAttribute(name){return this.attrs[name] ?? null;}
    hasAttribute(name){return Object.hasOwn(this.attrs,name);}
    focus(){document.activeElement=this;}
    scrollIntoView(){}
    getBoundingClientRect(){return {top:0,left:0,bottom:0,right:0,width:0,height:0};}
    showModal(){this.open=true;}
    close(){this.open=false;}
    click(){if(this.disabled)return;if(this.tagName==='A'){downloads.push({name:this.download,url:this.href});return;}if(this.tagName==='INPUT'&&this.attrs.type==='file')return;listeners.click?.({target:this});}
  }
  const root = new Element('document');
  root.innerHTML = sourceHTML.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'').replace(/<style>[\s\S]*?<\/style>/g,'');
  const document = {querySelectorAll:selector=>root.querySelectorAll(selector),activeElement:null,getElementById:id=>ids.get(id)||null,querySelector:selector=>root.querySelector(selector),addEventListener(type,fn){listeners[type]=fn;},createElement:tag=>new Element(tag)};
  const ctx = vm.createContext({document,console,Blob,TextEncoder,TextDecoder,Uint8Array,URL:{createObjectURL(blob){blobs.push(blob);return 'blob:adapter-'+blobs.length;},revokeObjectURL(){}},
    setTimeout(fn,delay){const id=nextTimer++;if(options.manualTimers)timers.set(id,{fn,delay});return id;},clearTimeout:id=>timers.delete(id),matchMedia:()=>motion,requestAnimationFrame(fn){const id=nextFrame++;frames.set(id,fn);return id;},cancelAnimationFrame:id=>frames.delete(id)});
  ctx.window={AudioContext:options.AudioContext,innerHeight:1000,scrollBy(){},location:{hash:'#main'},history:{pushState(_a,_b,hash){ctx.window.location.hash=hash;},replaceState(_a,_b,hash){ctx.window.location.hash=hash;}},addEventListener(type,fn){listeners[type]=fn;}};
  const scripts = require('./load.cjs').appScript(sourceHTML);
  // This device adapter has no layout, native top layer or DOM relocation API.
  // Isolate the presentation composition root here; the actual workspace module,
  // dialogs, focus and routes are exercised against the release in Edge/CDP.
  const deviceScript=require('./load.cjs').deviceScript(sourceHTML);
  vm.runInContext(deviceScript,ctx,{timeout:10000});
  ctx.LAB.application.finishBoot();
  // Device suites explicitly enter the workbench after the mandatory terminal.
  ctx.LAB.application.navigate('main');
  // Probe through session exports, never by editing closed-over application state.
  const click=action=>{const button=document.querySelector(`[data-action="${action}"]`);assert.ok(button,'Missing control: '+action);if(action==='trace'){const install=document.querySelector('[data-action="trace-install"]'),skip=document.querySelector('[data-action="trace-finish"]');if(!install.disabled){install.click();if(!skip.disabled)skip.click();}}button.click();if(action==='trace'){const skip=document.querySelector('[data-action="trace-finish"]');if(skip&&!skip.disabled)skip.click();}};
  const snapshot=async()=>{click('save-session');return ctx.LAB.session.import(await blobs.at(-1).text()).state;};
  const element=id=>{const node=document.getElementById(id);assert.ok(node,'Missing live node '+id);return node;};
  const finish=()=>['trace','load','block','mount','clamp','cover','start','finish'].forEach(click);
  return {ctx,sourceHTML,script:scripts,document,listeners,blobs,downloads,click,element,snapshot,finish,
    frame(time){const entry=frames.entries().next().value;if(!entry)return false;frames.delete(entry[0]);entry[1](time);return true;},
    pendingFrames:()=>frames.size,
    fireTimer(delay){const entry=[...timers].reverse().find(([,v])=>v.delay===delay);assert.ok(entry,'Missing timer '+delay);timers.delete(entry[0]);entry[1].fn();},
    changeMotion(matches){motion.matches=matches;motion.handlers.change?.({matches});},
    async restore(file){element('session-file').files=[file];await element('session-file').handlers.change();},
    key(target,key){let prevented=false;listeners.keydown({target,key,preventDefault(){prevented=true;}});return prevented;}
  };
}


module.exports={createHarness};
