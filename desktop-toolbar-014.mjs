// Desktop-only organization of existing controls. No chat, prompt, or storage writes.
const desktopQuery='(min-width: 701px) and (pointer: fine)';
const toolDefs=[['Lore','#st-lab-lore'],['Events','#st-lab-events'],['Threads','#st-lab-threads'],['Artwork & Stage','#st-lab-artwork']];
const norm=s=>String(s??'').replace(/\s+/g,' ').trim();
const countOf=s=>{const m=norm(s).match(/(?:^|[^\d])(\d+)(\+)?(?:\s*\)?\s*$|\s+(?:due|pending|proposal|suggestion))/i);return m?{num:Number(m[1]),plus:!!m[2]}:{num:0,plus:false};};
function sourceCount(el){
 if(!el||el.hidden)return {num:0,plus:false};
 // Badge spans and accessible labels are authoritative; trailing count covers
 // the existing Threads and Lore text-heading variations.
 const badge=el.querySelector('[class*="badge"]:not([hidden]),[class*="count"]:not([hidden])');
 return [badge?.textContent,el.getAttribute('aria-label'),el.textContent].map(countOf).sort((a,b)=>b.num-a.num||Number(b.plus)-Number(a.plus))[0];
}
export function mountDesktopToolbar({ctx,isGenerating,guidedBar}){
 const media=matchMedia(desktopQuery);
 const form=document.getElementById('send_form');
 if(!form||document.getElementById('zer0-desktop-story-toolbar'))return;
 const make=(tag,text='')=>{const el=document.createElement(tag);el.textContent=text;return el;};
 const button=(label,fn)=>{const b=make('button',label);b.type='button';b.className='zt-button';b.addEventListener('click',fn);return b;};
 const row=make('div');row.id='zer0-desktop-story-toolbar';row.setAttribute('role','toolbar');row.setAttribute('aria-label','Storytelling');row.hidden=true;
 const portal=make('div');portal.id='zer0-desktop-story-menu';portal.hidden=true;portal.setAttribute('role','group');
 let sources={},marked=new Set(),active=null,scheduled=false;
 const setText=(el,s)=>{if(el.textContent!==s)el.textContent=s;};
 const setDisabled=(el,v)=>{if(el.disabled!==v)el.disabled=v;};
 const canUse=el=>!!el?.isConnected&&!el.hidden&&!el.disabled&&el.getAttribute('aria-disabled')!=='true';
 function close(restore=false){if(!active)return;const prev=active;active=null;portal.hidden=true;prev.setAttribute('aria-expanded','false');if(restore)prev.focus();}
 function invoke(el){if(canUse(el)){close();el.click();}}
 const view=button('Reading ▾',()=>toggle(view,'view'));
 const director=button("Director’s Note",()=>invoke(sources.director));
 const regen=button('Regenerate ▾',()=>toggle(regen,'regen'));
 const tools=button('Tools ▾',()=>toggle(tools,'tools'));
 for(const el of [view,regen,tools]){el.setAttribute('aria-expanded','false');el.setAttribute('aria-controls',portal.id);}
 row.append(view,regen,director,tools);
 document.body.append(portal);
 function items(kind){
  if(kind==='view'){const vn=document.body.classList.contains('waifuMode');return [['Reading',sources.view,vn],['Visual Novel',sources.view,!vn]];}
  if(kind==='regen')return [['Standard Regeneration',sources.standard,!isGenerating()&&!document.querySelector('#curEditTextarea')],['Guided Regeneration',sources.guided[0],!guidedBar.hidden],['Guided Revision',sources.guided[1],!guidedBar.hidden]];
  return toolDefs.map(([name,sel])=>{const src=document.querySelector(sel);const n=sourceCount(src);return [name+(n.num?' ('+n.num+(n.plus?'+':'')+')':''),src,true];});
 }
 function position(){if(!active)return;const b=active.getBoundingClientRect();const w=portal.offsetWidth,h=portal.offsetHeight;
  portal.style.left=Math.max(8,Math.min(b.left,window.innerWidth-w-8))+'px';
  portal.style.top=(b.top-h-6>=8?b.top-h-6:Math.min(b.bottom+6,Math.max(8,window.innerHeight-h-8)))+'px';
 }
 function toggle(trigger,kind){
  if(active===trigger){close(true);return;}
  close();active=trigger;trigger.setAttribute('aria-expanded','true');portal.setAttribute('aria-label',kind==='view'?'View mode':kind==='regen'?'Regeneration options':'Story tools');
  portal.replaceChildren(...items(kind).map(([label,src,allowed],i)=>{const item=button(label,()=>{const current=items(kind)[i];if(current?.[2])invoke(current[1]);});item.disabled=!allowed||!canUse(src);return item;}));
  portal.hidden=false;position();portal.querySelector('button:not(:disabled)')?.focus();
 }
 function restore(){
  close();row.hidden=true;for(const el of marked)el.classList.remove('zt-source-hidden');marked.clear();
 }
 function sync(){
  scheduled=false;
  if(!media.matches){restore();return;}
  const directorSource=document.querySelector('#st-lab-director-note'), lore=document.querySelector('#st-lab-lore');
  const dock=directorSource?.parentElement;
  // Match only the existing view Quick Reply, never a similarly named menu elsewhere.
  const viewSource=dock&&[...dock.children].find(el=>el.matches('.qr--button[title="/vn"]')&&norm(el.querySelector('.qr--button-label')?.textContent)==='Reading ↔ Visual Novel');
  const guided=[...guidedBar.querySelectorAll('button')];
  const standard=document.getElementById('option_regenerate');
  if(!ctx().chatId||ctx().groupId!=null||!dock||!lore||!viewSource||!standard||guided.length!==2||!dock.isConnected||dock.closest('[hidden]')){restore();return;}
  if(row.parentElement!==dock)dock.prepend(row);
  if(sources.view!==viewSource||sources.director!==directorSource)close();
  sources={view:viewSource,director:directorSource,standard,guided};
  const following=new Set([viewSource,directorSource,lore,guidedBar,...toolDefs.map(([,sel])=>document.querySelector(sel)).filter(Boolean)]);
  for(const el of marked)if(!following.has(el))el.classList.remove('zt-source-hidden');
  for(const el of following){if(!el.classList.contains('zt-source-hidden'))el.classList.add('zt-source-hidden');if(!watched.has(el)){watched.add(el);observer.observe(el,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden','disabled','aria-label','data-active','aria-disabled']});}}
  marked=following;if(row.hidden)row.hidden=false;
  const vn=document.body.classList.contains('waifuMode');
  setText(view,(vn?'Visual Novel':'Reading')+' ▾');view.setAttribute('aria-label','View mode: '+(vn?'Visual Novel':'Reading'));
  const directLabel=norm(directorSource.textContent||directorSource.getAttribute('aria-label'));
  setText(director,(directorSource.dataset.active==='true'||/\bactive\b/i.test(directLabel)&&!/\binactive\b/i.test(directLabel))?"Director’s Note · Active":"Director’s Note");
  const counts=toolDefs.map(([,sel])=>sourceCount(document.querySelector(sel))), total=counts.reduce((n,v)=>n+v.num,0),plus=counts.some(v=>v.plus);
  setText(tools,'Tools'+(total?' · '+total+(plus?'+':''):'')+' ▾');
  tools.setAttribute('aria-label','Tools'+(total?', '+total+(plus?' or more':'')+' pending or due items':''));
  setDisabled(view,!canUse(viewSource));setDisabled(director,!canUse(directorSource));
  setDisabled(regen,guidedBar.hidden||isGenerating()||document.documentElement.classList.contains('st-lab-vn-stepping'));
  if(active&&active.disabled)close();
  if(active===tools){items('tools').forEach(([label,src,allowed],i)=>{const b=portal.children[i];if(b){setText(b,label);setDisabled(b,!allowed||!canUse(src));}});}
 }
 function schedule(){if(!scheduled){scheduled=true;requestAnimationFrame(sync);}}
 const watched=new WeakSet();
 const observer=new MutationObserver(records=>{
  if(!media.matches)return;
  if(records.some(r=>!row.contains(r.target)&&!portal.contains(r.target)&&!(r.type==='attributes'&&r.attributeName==='class'&&marked.has(r.target))))schedule();
 });
 observer.observe(form,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden','disabled','title','aria-label','aria-disabled','data-active','class']});
 const passage=document.querySelector('#st-lab-vn-beat');if(passage)observer.observe(passage,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden','disabled','title','aria-label']});
 const layout=new MutationObserver(schedule);layout.observe(document.body,{attributes:true,attributeFilter:['class']});layout.observe(document.documentElement,{attributes:true,attributeFilter:['class']});
 media.addEventListener('change',schedule);window.addEventListener('resize',()=>{close();schedule();},{passive:true});
 document.addEventListener('pointerdown',e=>{if(active&&!portal.contains(e.target)&&!row.contains(e.target))close();});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&active){e.preventDefault();close(true);}});
 const c=ctx();for(const k of ['CHAT_CHANGED','GENERATION_STARTED','GENERATION_ENDED','GENERATION_STOPPED'])if(c.eventTypes[k])c.eventSource.on(c.eventTypes[k],()=>{close();schedule();});
 sync();
}
