// Native SillyTavern guided swipes; presentation only, no CM calls or persistence.
import {isGenerating,isMessageSwipeable,getOverswipeBehavior,swipeState} from '../../../../script.js';
import {mountUnifiedToolbar} from './unified-toolbar-016.mjs';
const KEY='zer0-guided-swipe-one-shot';
const QA_ONLY=false;
let running=false;
const ctx=()=>SillyTavern.getContext();
const clear=()=>ctx().setExtensionPrompt(KEY,'',1,0,false,0);
function ready(c){
 const m=c.chat.at(-1), i=c.chat.length-1;
 if(QA_ONLY&&!/^Zer0 — Server State QA \(disposable\)/.test(c.chatId||'')&&!/^Guided Native QA/.test(c.chatId||''))return false;
 if (!/^SillyTavern 1\.(?:19\.0|20\.1)(?![\d.])/.test(document.querySelector('#version_display')?.textContent.trim()||'') || c.groupId != null || i<1 || c.mainApi!=='openai' || c.onlineStatus==='no_connection' || !m || m.is_user || m.is_system || m.extra?.isSmallSys || m.extra?.swipeable===false || isGenerating() || swipeState!=='none' || !c.swipe?.isAllowed?.() || document.querySelector('#curEditTextarea') || !isMessageSwipeable(i,m) || getOverswipeBehavior(i,m)!=='regenerate') return false;
 const mb=document.querySelector('#stmb-jobs-topbar');
 // If Memory Books installed, require its jobs UI to affirm that there are no active jobs.
 const installed=Object.keys(c.extensionSettings??{}).some(k=>/^(STMemoryBooks|stmb)$/i.test(k)) || Boolean(mb);
 if(installed && (!mb || !/^No active jobs$/i.test(mb.title.trim()))) return false;
 return true;
}
function snapshot(c){const m=c.chat.at(-1);return {id:c.chatId,avatar:c.characters[c.characterId]?.avatar,m,i:c.chat.length-1,swipe:m?.swipe_id,text:m?.mes,count:m?.swipes?.length};}
function same(s,c,{reserved=false}={}){const m=c.chat.at(-1);return c.chatId===s.id&&c.characters[c.characterId]?.avatar===s.avatar&&m===s.m&&c.chat.length-1===s.i&&m?.mes===s.text&&m?.swipes?.length===s.count&&m?.swipe_id===(reserved?s.count:s.swipe);}
function guidanceText(mode,s,text){
 const prefix='One-shot guidance for this replacement only. Follow established canon, viewpoint and exclusive player agency. Do not echo this instruction or treat it as an event, dialogue, or established fact.';
 return mode==='revision'?`${prefix}\nRevise the following previous response with minimal necessary changes; otherwise retain its wording, details, and tone. Do not continue beyond it.\n<previous_response>\n${s.text}\n</previous_response>\n<requested_correction>\n${text}\n</requested_correction>\nReturn only the replacement story response.`:`${prefix}\nGenerate a substantially different replacement for the last response, following this direction.\n<requested_direction>\n${text}\n</requested_direction>\nReturn only the replacement story response.`;
}
async function run(mode,s,text){
 const c=ctx();if(running||!ready(c)||!same(s,c))throw Error('The response or active chat changed. Reopen Guided Regeneration after the chat settles.');
 running=true; clear(); let armed=false, captured=false;
 const events=c.eventSource, types=c.eventTypes;
 const started=(type,_options,dry)=>{if(!dry&&!armed&&type==='swipe'&&same(s,ctx(),{reserved:true})){armed=true;ctx().setExtensionPrompt(KEY,guidanceText(mode,s,text),1,0,false,0);}};
 const assembled=(_payload,dry)=>{if(!dry&&armed){captured=true;clear();}};
 const changed=()=>clear();
 events.on(types.GENERATION_STARTED,started);events.on(types.GENERATE_AFTER_DATA,assembled);events.on(types.CHAT_CHANGED,changed);
 try{
  await c.swipe.to(null,'right',{message:s.m,forceMesId:s.i,forceSwipeId:s.count,forceDuration:0});
  if(!captured)throw Error('Guidance was not applied. Please check the selected swipe before retrying.');
  const result=ctx().chat.at(-1);if(ctx().chatId===s.id && result===s.m && (!result.mes?.trim() || /^\s*[.\u2026]+\s*$/.test(result.mes)))toastr.warning('The model returned no usable text. Your original swipe is preserved; select it from swipe history. No automatic retry was made.');
 }finally{
  clear();events.removeListener(types.GENERATION_STARTED,started);events.removeListener(types.GENERATE_AFTER_DATA,assembled);events.removeListener(types.CHAT_CHANGED,changed);running=false;
 }
}
function open(mode){
 const c=ctx();if(running||!ready(c)){toastr.warning('Finish any active generation, message edit, or Memory Books jobs first. Only the latest generated assistant response is supported.');return;}
 const s=snapshot(c), dialog=document.createElement('dialog');dialog.className='zer0-guided-dialog';
 const title=document.createElement('h3');title.textContent=mode==='revision'?'Guided Revision':'Guided Regeneration';
 const ta=document.createElement('textarea');ta.placeholder=mode==='revision'?'What should be corrected?':'How should the response change?';ta.setAttribute('aria-label','One-time guidance');
 const note=document.createElement('p');note.textContent='One replacement swipe. Your guidance will not become a story message or Director’s Note.';
 const controls=document.createElement('div'),cancel=document.createElement('button'),accept=document.createElement('button');
 cancel.type=accept.type='button';cancel.textContent='Cancel';accept.textContent='Generate';controls.append(cancel,accept);dialog.append(title,note,ta,controls);document.body.append(dialog);
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 cancel.onclick=()=>dialog.close();accept.onclick=()=>{const text=ta.value.trim();if(!text)return; if(text.includes('{{')){toastr.warning('Please use plain-language guidance without macros.');return;}dialog.close();void run(mode,s,text).catch(e=>toastr.error(e.message));};
 dialog.showModal();ta.focus();
}
function mount(){
 const form=document.getElementById('send_form');if(!form||document.getElementById('zer0-guided-actions'))return;
 const bar=document.createElement('div');bar.id='zer0-guided-actions';
 for(const [name,mode] of [['Guided Regeneration','regeneration'],['Guided Revision','revision']]){
  const b=document.createElement('button');b.className='menu_button interactable';b.type='button';b.textContent=name;b.onclick=()=>open(mode);bar.append(b);
 }
 const anchor=document.getElementById('nonQRFormItems');if(anchor?.parentElement)anchor.after(bar);else form.append(bar);
 const visibility=()=>{const c=ctx(),hidden=!c.chatId||c.groupId!=null||(QA_ONLY&&!/^(Zer0 — Server State QA \(disposable\)|Guided Native QA)/.test(c.chatId||''));if(bar.hidden!==hidden)bar.hidden=hidden;};
 visibility();const c=ctx();for(const k of ['CHAT_CHANGED','CHARACTER_MESSAGE_RENDERED','USER_MESSAGE_RENDERED'])if(c.eventTypes[k])c.eventSource.on(c.eventTypes[k],visibility);
 mountUnifiedToolbar({ctx, isGenerating, guidedBar:bar});
 const timeline=document.getElementById('chat');if(timeline)new MutationObserver(visibility).observe(timeline,{childList:true});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
