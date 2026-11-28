/* Faceless guide presentation. No device state, dispatch or storage access. */
(() => {
  'use strict';
  const text=key=>{
    const language=LAB.locale.get(),index=language==='en'?1:language==='ja'?2:0;
    const value=LAB.stepGuide.words[key]?.[index]||key;
    return language==='en'?LAB.locale.englishCase(value):value;
  };
  function create({onAction}){
    const el=(tag,parent,cls)=>{const node=document.createElement(tag);if(cls)node.className=cls;parent?.append(node);return node;};
    const host=el('section',null,'step-guide');host.dataset.localeIgnore='';host.hidden=true;
    const anchor=document.querySelector('.workspace-reference-heading');
    anchor.classList.add('step-guide-anchor');anchor.append(host);
    const top=el('div',host,'step-guide-top'),name=el('strong',top),toggle=el('button',top);
    toggle.type='button';toggle.dataset.guideAction='toggle';
    const card=el('div',host,'step-guide-card');card.id='step-guide-card';
    const heading=el('div',card,'step-guide-heading'),title=el('strong',heading),eye=el('span',heading);
    const dialogue=el('p',card);dialogue.setAttribute('aria-live','polite');dialogue.setAttribute('aria-atomic','true');
    const demoDetail=el('p',card,'step-guide-demo-detail'),feedback=el('p',card,'step-guide-feedback');
    feedback.setAttribute('role','status');
    const actions=el('div',card,'step-guide-actions');
    const makeButton=(action,parent=actions)=>{const button=el('button',parent);button.type='button';button.dataset.guideAction=action;return button;};
    const locate=makeButton('locate'),ack=makeButton('acknowledge'),manual=makeButton('manual'),fold=makeButton('fold',top);
    const watch=makeButton('watch'),tryDemo=makeButton('try-demo'),demoReturn=makeButton('demo-return');
    toggle.setAttribute('aria-controls',card.id);fold.setAttribute('aria-controls',card.id);
    const notice=el('small',card);notice.className='step-guide-notice';notice.setAttribute('role','status');
    const dialog=el('dialog',document.body,'step-guide-dialog');dialog.id='step-guide-invitation';dialog.dataset.localeIgnore='';
    const inviteHeader=el('div',dialog,'afterimage-dialog-heading'),inviteHeading=el('div',inviteHeader),inviteClose=el('button',inviteHeader,'dialog-close afterimage-close');inviteClose.type='button';
    const speaker=el('strong',inviteHeading);
    const inviteTitle=el('h2',inviteHeading);inviteTitle.id='step-guide-invitation-title';dialog.setAttribute('aria-labelledby',inviteTitle.id);
    const invite=el('p',dialog),overview=el('ol',dialog),overviewKeys=['overviewOrder','overviewTrace','overviewBlock','overviewMount','overviewProcess','overviewInspect'];
    overview.className='step-guide-overview';
    const overviewItems=overviewKeys.map(()=>el('p',el('li',overview)));
    const choice=el('p',dialog),modeNote=el('p',dialog),buttons=el('div',dialog,'step-guide-actions');
    const yes=makeButton('enable',buttons),no=makeButton('off',buttons);
    const nameGroup=el('div',null,'step-guide-name');dialog.insertBefore(nameGroup,buttons);
    const nameLabel=el('label',nameGroup),nameInput=el('input',nameLabel);
    nameInput.id='step-guide-name';nameInput.type='text';nameInput.maxLength=60;nameInput.required=true;nameInput.autocomplete='nickname';nameInput.dataset.userContent='';
    const nameError=el('p',nameGroup);nameError.setAttribute('role','alert');
    const nameConfirm=makeButton('name',buttons),nameLater=makeButton('name-later',buttons);
    let latest=null,key='',collapsed=false,asked='',focusBefore=null,lastStep='';
    function close(){if(dialog.open)dialog.close();}
    function act(action){
      if(!latest)return;
      if(action==='name'&&!nameInput.reportValidity())return;
      if(action==='fold'){collapsed=!collapsed;paint(true);return;}
      if(action==='manual'||action==='locate'&&latest.step?.id!=='order'){collapsed=true;paint(true);}
      if(['enable','off'].includes(action)){close();if(focusBefore?.isConnected)focusBefore.focus({preventScroll:true});}
      onAction(action,{attemptId:latest.attemptId,slotId:latest.slotId,context:latest.context,step:latest.step?.id,cue:latest.step?.cue,name:action==='name'?nameInput.value:undefined});
    }
    for(const root of [host,dialog])root.addEventListener('click',event=>{const button=event.target.closest('[data-guide-action]');if(button&&!button.disabled)act(button.dataset.guideAction);});
    nameInput.addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.isComposing){event.preventDefault();if(!nameConfirm.disabled)act('name');}});
    function cancelInvitation(){if(!latest?.busy)act(latest?.naming?'name-later':'off');}
    inviteClose.addEventListener('click',cancelInvitation);
    dialog.addEventListener('cancel',event=>{event.preventDefault();cancelInvitation();});
    function paint(force=false){
      const s=latest;if(!s)return;
      host.hidden=!s.visible||s.naming;
      const layer=document.getElementById('workspace-layer'),demoBar=document.getElementById('demo-controls');
      const presenting=s.visible&&s.choice==='on'&&!s.naming;
      const dock=s.visible&&s.demo?demoBar:presenting&&s.step?.id==='order'&&layer?.open&&layer.dataset.panel==='order'?layer:null;
      if(dock&&host.parentElement!==dock)dock.insertBefore(host,dock===layer?layer.querySelector('.workspace-layer-body'):demoBar.firstChild);
      else if(!dock&&host.parentElement!==anchor)anchor.append(host);
      host.classList.toggle('step-guide-docked',!!dock);
      document.body.classList.toggle('character-guidance',presenting);
      demoBar.classList.toggle('character-present',presenting&&!!s.demo);
      if(!s.visible||s.busy&&!s.naming||!s.naming&&s.choice!=='pending')close();
      const next=JSON.stringify([s.visible,s.busy,s.choice,s.step,s.demo,s.feedback,s.unsaved,s.naming,s.playerName,s.nameError,collapsed,LAB.locale.get()]);
      if(next!==key||force){
        name.textContent=speaker.textContent=text('speaker');
        key=next;toggle.textContent=text(s.choice==='on'?'pause':'guide');toggle.disabled=s.busy;
        name.hidden=s.choice!=='on';
        toggle.setAttribute('aria-pressed',String(s.choice==='on'));toggle.setAttribute('aria-label',text('guide')+' · '+toggle.textContent);
        card.hidden=s.choice!=='on'||collapsed;fold.hidden=s.choice!=='on';fold.textContent=text(collapsed?'details':'minimize');fold.setAttribute('aria-expanded',String(!collapsed));
        if(s.step||s.demo){
          const cue=s.demo?'demo':s.step.cue;
          host.dataset.step=s.demo?'demo':s.step.id;host.dataset.cue=cue;
          title.textContent=text(cue);eye.textContent=s.demo?Math.max(0,s.demo.index+1)+' / '+s.demo.total:text('context')+' · '+s.step.eye;
          dialogue.textContent=text(s.demo?(s.demo.status==='practice'?'demoPracticeText':'demoText'):cue+'Text');dialogue.hidden=collapsed||!!s.demo&&s.demo.status!=='practice'&&s.demo.index>0;
          demoDetail.hidden=!s.demo;demoDetail.textContent=s.demo?.text||'';
          feedback.hidden=!s.feedback||!!s.demo;feedback.textContent=s.feedback?text('feedback')+' · '+s.feedback:'';
          actions.hidden=collapsed;notice.hidden=!s.unsaved||collapsed||!!s.demo;notice.textContent=s.unsaved?text('unsaved'):'';
          locate.hidden=manual.hidden=!!s.demo;locate.textContent=text(s.step?.id==='order'?'orderLink':'locate');
          ack.textContent=text(s.step?.id==='order'?'acknowledge':'checked');ack.hidden=!!s.demo||!s.step?.ack;
          manual.textContent=text('manual');watch.textContent=text('watch');tryDemo.textContent=text('tryDemo');
          watch.hidden=tryDemo.hidden=!!s.demo||!s.step?.demo;
          demoReturn.hidden=!s.demo;demoReturn.textContent=text('demoReturn');
          for(const button of actions.querySelectorAll('button'))button.disabled=s.busy;
        }
        inviteClose.textContent=LAB.locale.get()==='en'?'Cancel':LAB.locale.get()==='ja'?'キャンセル':'取消';inviteClose.title=inviteClose.textContent;inviteClose.disabled=!!s.busy;
        inviteTitle.textContent=text(s.naming?'nameTitle':'inviteTitle');
        invite.textContent=s.naming?text('nameIntro'):s.playerName?text('greeting').replace(/\{name\}/i,()=>s.playerName):text('invitation');
        overview.hidden=choice.hidden=!!s.naming;
        overviewItems.forEach((item,index)=>{item.textContent=text(overviewKeys[index]);});choice.textContent=text('inviteChoice');
        yes.textContent=text('enable');no.textContent=text('off');yes.hidden=no.hidden=!!s.naming;
        nameGroup.hidden=nameConfirm.hidden=nameLater.hidden=!s.naming;
        nameInput.placeholder=text('nameLabel');nameInput.setAttribute('aria-label',text('nameLabel'));nameConfirm.textContent=text('nameConfirm');nameLater.textContent=text('nameLater');
        nameInput.disabled=nameConfirm.disabled=nameLater.disabled=!!s.busy;
        nameError.textContent=s.nameError?text(s.nameError):'';nameError.hidden=!s.nameError;
        modeNote.hidden=s.naming||s.mode==='guided';modeNote.textContent=s.mode==='independent'?text('independent'):text('explore');
      }
      const invitation=s.context+'/'+(s.naming?'name':'guide');
      if(s.visible&&!s.busy&&(s.naming||s.choice==='pending')&&asked!==invitation&&!document.querySelector('dialog[open]')){
        asked=invitation;focusBefore=document.activeElement;dialog.showModal();(s.naming?nameInput:no).focus();
      }
    }
    return Object.freeze({render(value){
      if(latest?.context!==value.context){close();collapsed=false;lastStep='';nameInput.value='';}
      if(latest?.visible&&!value.visible)asked='';
      if(latest?.naming&&!value.naming)close();
      if(value.visible&&(value.step||value.demo)){
        const current=value.demo?'demo':value.step.cue;
        if(current!==lastStep)collapsed=['processing','scanning','trace-positioning','trace-removing'].includes(current);
        lastStep=current;
      }
      if(latest?.choice!=='on'&&value.choice==='on')collapsed=false;
      latest=value;paint();
    },close,text});
  }
  LAB.stepGuideView=Object.freeze({create,text});
})();
