// One rendering authority for the existing Wycliffe controls, on all viewports.
// Original controls remain connected as invisible handler sources; no feature
// state, prompts, chat, native settings, or storage are written by this module.
const toolDefs=[['Lore','#st-lab-lore'],['Events','#st-lab-events'],['Threads','#st-lab-threads'],['Artwork & Stage','#st-lab-artwork']];
// Optional native actions. Keep the composer Suggestions launcher visible.
const assistantSelector='[data-action-id="zer0-story-assist:assistant"]';
const suggestionsSelector='[data-action-id="zer0-story-assist:suggestions"]';
const optionalToolDefs=[['Story Assistant',assistantSelector],['Suggested Responses',suggestionsSelector]];
const menuToolDefs=()=>[...toolDefs,...optionalToolDefs.filter(([,selector])=>{const source=document.querySelector(selector);return !!source&&!source.hidden;})];
const norm=s=>String(s??'').replace(/\s+/g,' ').trim();
const countOf=s=>{const m=norm(s).match(/(?:^|[^\d])(\d+)(\+)?(?:\s*\)?\s*$|\s+(?:due|pending|proposal|suggestion))/i);return m?{num:Number(m[1]),plus:!!m[2]}:{num:0,plus:false};};
function sourceCount(el){
 if(!el||el.hidden)return {num:0,plus:false};
 const badge=el.querySelector('[class*="badge"]:not([hidden]),[class*="count"]:not([hidden])');
 return [badge?.textContent,el.getAttribute('aria-label'),el.textContent].map(countOf).sort((a,b)=>b.num-a.num||Number(b.plus)-Number(a.plus))[0];
}
const viewSelector='.qr--button[title="/vn"]';
const isView=e=>e?.matches(viewSelector)&&norm(e.querySelector('.qr--button-label')?.textContent)==='Reading ↔ Visual Novel';

// The chat's Quick Reply binding can disappear with a reset. Keep a DOM-only
// compatibility launcher in the existing native QR surface for Wycliffe cards.
// This is not a Quick Reply set and does not touch chat metadata.
const wycliffeCards=new Set(['Wycliffe — Day One.png','One Dance With Cecily.png','Caught Between.png','The Lion and the Serpent.png']);
const fallbackEligible=c=>!!c?.chatId&&c.groupId==null&&wycliffeCards.has(c.characters?.[c.characterId]?.avatar)&&typeof c.executeSlashCommandsWithOptions==='function';
export function mountUnifiedToolbar({ctx,isGenerating,guidedBar,remainingGuidance=()=>0,clearGuidance=()=>{}}){
 const form=document.getElementById('send_form'),sheld=document.getElementById('sheld'),composer=document.getElementById('form_sheld');
 if(!form||!sheld||composer?.parentElement!==sheld||document.getElementById('zer0-unified-story-toolbar'))return;
 const html=document.documentElement;
 const make=(tag,text='')=>{const el=document.createElement(tag);el.textContent=text;return el;};
 const setText=(el,s)=>{if(el.textContent!==s)el.textContent=s;};
 const attr=(el,k,v)=>{if(el.getAttribute(k)!==v)el.setAttribute(k,v);};
 const setDisabled=(el,v)=>{if(el.disabled!==v)el.disabled=v;};
 const canUse=el=>!!el?.isConnected&&!el.hidden&&!el.disabled&&el.getAttribute('aria-disabled')!=='true';
 const editing=()=>document.activeElement?.id==='send_textarea';
 const compact=matchMedia('(max-width:1000px)');
 const fallback=make('button');fallback.id='zer0-vn-presentation-source';fallback.type='button';fallback.title='/vn';fallback.className='qr--button';fallback.style.display='none';
 const fallbackLabel=make('span','Reading ↔ Visual Novel');fallbackLabel.className='qr--button-label';fallback.append(fallbackLabel);
 fallback.addEventListener('click',()=>{
  const c=ctx();
  if(!fallbackEligible(c))return;
  Promise.resolve(c.executeSlashCommandsWithOptions('/vn')).catch(e=>console.warn('[Wycliffe toolbar] Native /vn failed',e));
 });
 function viewSourceFor(c){
  const native=[...document.querySelectorAll(viewSelector)].find(e=>e!==fallback&&isView(e));
  if(native||!fallbackEligible(c)){if(fallback.isConnected)fallback.remove();return native;}
  const dock=document.querySelector('#qr--bar > .qr--buttons')??document.querySelector('#qr--bar')??document.querySelector('#qr--popout > .qr--body');
  if(!dock){if(fallback.isConnected)fallback.remove();return null;}
  if(fallback.parentElement!==dock)dock.append(fallback);
  return fallback;
 }
 const button=(label,fn)=>{const b=make('button',label);b.type='button';b.className='zt-button';b.addEventListener('click',fn);return b;};
 const row=make('div');row.id='zer0-unified-story-toolbar';row.setAttribute('role','toolbar');row.setAttribute('aria-label','Storytelling');row.hidden=true;
 const portal=make('div');portal.id='zer0-unified-story-menu';portal.hidden=true;portal.setAttribute('role','group');
 let sources={},marked=new Set(),active=null,scheduled=false,sized=false,kind=null;
 function action(icon,full,short,label,handler){
  const b=button('',handler),glyph=make('span',icon),wide=make('span',full),brief=make('span',short),badge=make('span');
  glyph.className='zt-icon';glyph.setAttribute('aria-hidden','true');wide.className='zt-wide';brief.className='zt-brief';badge.className='zt-badge';badge.hidden=true;
  b.append(glyph,wide,brief,badge);attr(b,'aria-label',label);return {b,glyph,wide,brief,badge};
 }
 function close(restore=false){if(!active)return;const prev=active;active=null;kind=null;portal.hidden=true;attr(prev,'aria-expanded','false');if(restore&&!editing())prev.focus({preventScroll:true});}
 function invoke(el){if(canUse(el)){close();el.click();}}
 const view=action('▤','Reading ▾','Read','View mode: Reading',()=>toggle(view.b,'view'));
 const retry=action('↻','Retry ▾','Retry','Retry',()=>toggle(retry.b,'retry'));
 const director=action('✎','Director’s Note','Note','Director’s Note',()=>invoke(sources.director));
 const tools=action('⚙︎','Tools ▾','Tools','Tools',()=>toggle(tools.b,'tools'));
 for(const el of [view.b,retry.b,tools.b]){attr(el,'aria-expanded','false');attr(el,'aria-controls',portal.id);}
 row.append(view.b,retry.b,director.b,tools.b);composer.before(row);document.body.append(portal);
 function items(k){
  if(k==='view'){const vn=document.body.classList.contains('waifuMode');return [['Reading',sources.view,vn],['Visual Novel',sources.view,!vn]];}
  if(k==='retry'){const blocked=isGenerating()||guidedBar.hidden||document.documentElement.classList.contains('st-lab-vn-stepping')||Boolean(document.querySelector('#curEditTextarea'));const entries=[['Standard Regeneration',sources.standard,!blocked],['Guided Regeneration',sources.guided?.[0],!blocked],['Guided Revision',sources.guided?.[1],!blocked]];const n=remainingGuidance();if(n)entries.push(['Clear temporary guidance ('+n+' left)',null,!blocked,clearGuidance]);return entries;}
  return menuToolDefs().map(([name,sel])=>{const src=document.querySelector(sel);const n=sourceCount(src);return [name+(n.num?' ('+n.num+(n.plus?'+':'')+')':''),src,true];});
 }
 function viewport(){
  const v=window.visualViewport,cs=getComputedStyle(portal),inset=k=>Math.max(8,parseFloat(cs.getPropertyValue('--zt-safe-'+k))||0);
  const left=(v?.offsetLeft??0)+inset('left'),top=(v?.offsetTop??0)+inset('top');
  const right=(v?.offsetLeft??0)+(v?.width??window.innerWidth)-inset('right'),bottom=(v?.offsetTop??0)+(v?.height??window.innerHeight)-inset('bottom');
  return {left,top,right,bottom};
 }
 const px=(el,k,v)=>{const s=Math.round(v)+'px';if(el.style.getPropertyValue(k)!==s)el.style.setProperty(k,s);};
 function position(){
  if(!active)return;const b=active.getBoundingClientRect(),v=viewport();
  const available=Math.max(48,v.bottom-v.top);
  px(portal,'max-width',Math.max(44,v.right-v.left));px(portal,'max-height',available);
  const w=portal.offsetWidth,h=portal.offsetHeight;
  const above=b.top-v.top-6,below=v.bottom-b.bottom-6;
  let y=above>=h?b.top-h-6:below>=h?b.bottom+6:above>=below?b.top-h-6:b.bottom+6;
  px(portal,'left',Math.max(v.left,Math.min(b.left,v.right-w)));
  px(portal,'top',Math.max(v.top,Math.min(y,v.bottom-h)));
 }
 function toggle(trigger,k){
  if(active===trigger){close(true);return;}
  close();active=trigger;kind=k;attr(trigger,'aria-expanded','true');attr(portal,'aria-label',k==='view'?'View mode':k==='retry'?'Retry options':'Story tools');
  portal.replaceChildren(...items(k).map(([label,src,allowed,handler],i)=>{const item=button(label,()=>{const current=items(k)[i];if(current?.[2]){if(current[3]){close();current[3]();schedule();}else invoke(current[1]);}});item.disabled=!allowed||(!handler&&!canUse(src));return item;}));
  portal.hidden=false;position();if(!editing())portal.querySelector('button:not(:disabled)')?.focus({preventScroll:true});
 }
 // Tapping a shortcut/dropdown while composing must not collapse the keyboard.
 // Deliberately focusing a feature's own dialog remains normal native behavior.
 for(const el of [row,portal])el.addEventListener('pointerdown',e=>{if(editing()&&e.target.closest('button'))e.preventDefault();});
 const keyboardFit=()=>{
  sized=false;
  const v=window.visualViewport;
  // On iOS Safari the visual viewport may shrink independently of 100dvh.
  // Keep both native composer and the separate sibling toolbar inside it.
  const fit=!row.hidden&&compact.matches&&v&&v.scale<1.05&&(window.innerHeight-v.height>100);
  if(fit){px(sheld,'--zt-visible-top',v.offsetTop);px(sheld,'--zt-visible-bottom',v.offsetTop+v.height);sheld.classList.add('zt-keyboard-fit');}
  else {sheld.classList.remove('zt-keyboard-fit');sheld.style.removeProperty('--zt-visible-top');sheld.style.removeProperty('--zt-visible-bottom');}
  if(active)position();
 };
 function layout(){if(!sized){sized=true;requestAnimationFrame(keyboardFit);}}
 function restore(){close();row.hidden=true;if(html.classList.contains('zt-unified'))html.classList.remove('zt-unified');for(const el of marked)el.classList.remove('zt-source-hidden');marked.clear();layout();}
 const watched=new WeakSet();
 const observer=new MutationObserver(records=>{
  if(records.some(r=>!row.contains(r.target)&&!portal.contains(r.target)&&!(r.type==='attributes'&&r.attributeName==='class'&&marked.has(r.target))))schedule();
 });
 function sync(){
  scheduled=false;
  const c=ctx(),viewSource=viewSourceFor(c),directorSource=document.querySelector('#st-lab-director-note'),lore=document.querySelector('#st-lab-lore');
  const popout=document.querySelector('#qr--popout');
  if(popout&&!watched.has(popout)){watched.add(popout);observer.observe(popout,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden','disabled','title','aria-label','aria-disabled','data-active','class']});}
  const guided=[...guidedBar.querySelectorAll('button')],standard=document.getElementById('option_regenerate');
  if(!c.chatId||c.groupId!=null||!directorSource||!lore||!viewSource||!standard||guided.length!==2){restore();return;}
  if(row.parentElement!==sheld||row.nextElementSibling!==composer)composer.before(row);
  if(sources.view!==viewSource||sources.director!==directorSource)close();
  sources={view:viewSource,director:directorSource,standard,guided};
  const following=new Set([viewSource,directorSource,lore,guidedBar,...toolDefs.map(([,sel])=>document.querySelector(sel)).filter(Boolean)]);
  const assistantSource=document.querySelector(assistantSelector);if(assistantSource)following.add(assistantSource);
  // Suggestions is a genuine native input action. Watch it but never mark it as a hidden source.
  const suggestionsSource=document.querySelector(suggestionsSelector);
  if(suggestionsSource&&!watched.has(suggestionsSource)){watched.add(suggestionsSource);observer.observe(suggestionsSource,{attributes:true,attributeFilter:['hidden','disabled','aria-disabled','aria-label']});}
  for(const e of marked)if(!following.has(e))e.classList.remove('zt-source-hidden');
  for(const e of following){if(!e.classList.contains('zt-source-hidden'))e.classList.add('zt-source-hidden');if(!watched.has(e)){watched.add(e);observer.observe(e,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden','disabled','aria-label','data-active','aria-disabled']});}}
  marked=following;
  // Existing extensions may relocate their anchor DOM during a render. The
  // html class and ID-based CSS suppress all those legacy presentation surfaces,
  // even before mutation observation; their original event listeners remain.
  if(!html.classList.contains('zt-unified'))html.classList.add('zt-unified');if(row.hidden)row.hidden=false;
  const vn=document.body.classList.contains('waifuMode');
  setText(view.glyph,vn?'▣':'▤');setText(view.wide,(vn?'Visual Novel':'Reading')+' ▾');setText(view.brief,vn?'VN':'Read');attr(view.b,'aria-label','View mode: '+(vn?'Visual Novel':'Reading'));
  const activeNote=directorSource.dataset.active==='true'||/\bactive\b/i.test(norm(directorSource.textContent))&&!/\binactive\b/i.test(norm(directorSource.textContent));
  setText(director.wide,activeNote?'Director’s Note · Active':'Director’s Note');setText(director.brief,activeNote?'Note · On':'Note');attr(director.b,'aria-label',activeNote?'Director’s Note, Active':'Director’s Note');director.b.classList.toggle('zt-note-active',activeNote);
  const counts=toolDefs.map(([,sel])=>sourceCount(document.querySelector(sel))),total=counts.reduce((n,v)=>n+v.num,0),plus=counts.some(v=>v.plus)||total>99,shortCount=total>99?'99+':String(total)+(plus?'+':'');
  tools.badge.hidden=!total;setText(tools.badge,total?shortCount:'');attr(tools.b,'aria-label','Tools'+(total?', '+total+(plus?' or more':'')+' pending or due items':''));
  const guideCount=remainingGuidance();retry.badge.hidden=!guideCount;setText(retry.badge,guideCount?String(guideCount):'');attr(retry.b,'aria-label',guideCount?'Retry, temporary guidance for '+guideCount+' more turns':'Retry');
  setDisabled(view.b,!canUse(viewSource));setDisabled(director.b,!canUse(directorSource));setDisabled(retry.b,guidedBar.hidden||isGenerating()||document.documentElement.classList.contains('st-lab-vn-stepping'));
  if(active&&active.disabled)close();
  if(active&&kind){const nextItems=items(kind);if(portal.children.length!==nextItems.length){close();}else nextItems.forEach(([label,src,allowed,handler],i)=>{const b=portal.children[i];if(b){setText(b,label);setDisabled(b,!allowed||(!handler&&!canUse(src)));}});}
  layout();
 }
 function schedule(){if(!scheduled){scheduled=true;requestAnimationFrame(sync);}}
 // Observe original placement containers, plus the selected source nodes even if
 // moved into the VN paragraph controls. Do not observe the whole transcript.
 observer.observe(document.body,{childList:true});
 observer.observe(form,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden','disabled','title','aria-label','aria-disabled','data-active','class']});
 const stageObserver=new MutationObserver(records=>{if(records.some(r=>[...r.addedNodes].some(n=>n.nodeType===1&&(n.id==='st-lab-vn-beat'||n.querySelector?.('#st-lab-vn-beat')))))schedule();});
 stageObserver.observe(html,{childList:true});
 const layoutObserver=new MutationObserver(schedule);layoutObserver.observe(document.body,{attributes:true,attributeFilter:['class']});layoutObserver.observe(html,{attributes:true,attributeFilter:['class']});
 compact.addEventListener('change',()=>{schedule();layout();});window.addEventListener('resize',()=>{schedule();layout();},{passive:true});window.visualViewport?.addEventListener('resize',layout,{passive:true});window.visualViewport?.addEventListener('scroll',layout,{passive:true});
 document.addEventListener('pointerdown',e=>{if(active&&!portal.contains(e.target)&&!row.contains(e.target))close();});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&active){e.preventDefault();close(true);}});
 const c=ctx();for(const k of ['CHAT_CHANGED','GENERATION_STARTED','GENERATION_ENDED','GENERATION_STOPPED'])if(c.eventTypes[k])c.eventSource.on(c.eventTypes[k],()=>{close();schedule();});
 sync();
}
