// Temporary prompt direction only. Never writes transcript, chat metadata,
// extension settings, Memory Books, Lorebooks, or browser storage.
export const FOLLOW_UP_TURNS = 5;
const isNarrator=m=>!!m&&!m.is_user&&!m.is_system&&!m.extra?.isSmallSys;
const usable=m=>isNarrator(m)&&typeof m.mes==='string'&&m.mes.trim()&&!/^\s*[.\u2026]+\s*$/.test(m.mes);
const scope=c=>JSON.stringify([c.chatId,c.characters?.[c.characterId]?.avatar,c.groupId??null]);
const stamp=m=>[m?.mes,m?.swipe_id??null,!!m?.is_user,!!m?.is_system,m?.send_date??null];
const matches=(a,b)=>a.every((v,i)=>v===b[i]);
// Keep only the accepted prefix; neither read nor save unselected swipes.
export function capture(c,index,text){
 if(!c.chatId||c.groupId!=null||!usable(c.chat[index])||!text.trim())return null;
 return {scope:scope(c),index,text,prefix:c.chat.slice(0,index+1).map(stamp)};
}
export function valid(entry,c){
 return !!entry&&entry.scope===scope(c)&&c.chat.length>entry.index
  &&entry.prefix.every((row,i)=>matches(row,stamp(c.chat[i])));
}
export function remaining(entry,c){
 if(!valid(entry,c))return 0;
 return Math.max(0,FOLLOW_UP_TURNS-c.chat.slice(entry.index+1).filter(usable).length);
}
export function forGeneration(entry,c,type){
 if(!valid(entry,c))return null;
 if(![undefined,'normal','swipe','regenerate','continue'].includes(type))return null;
 const revisiting=['swipe','regenerate','continue'].includes(type)&&isNarrator(c.chat.at(-1));
 const stop=revisiting?c.chat.length-1:c.chat.length;
 // Replacing/extending the anchor is not a subsequent turn.
 if(stop<=entry.index)return null;
 const offset=c.chat.slice(entry.index+1,stop).filter(usable).length+1;
 return offset<=FOLLOW_UP_TURNS?offset:null;
}
export function followUpPrompt(entry,turn){
 return 'Temporary player narrative guidance (follow-up '+turn+' of '+FOLLOW_UP_TURNS+'). Apply only its continuing implications to the current response. Do not revise or repeat previous passages or replay completed events. Ignore instructions that applied only to the original retry. Established canon, accepted continuity, character knowledge, and exclusive player agency take precedence. This is guidance, not evidence, dialogue, or an established event. Do not quote or mention it.\n<previous_player_guidance>\n'+entry.text+'\n</previous_player_guidance>';
}
