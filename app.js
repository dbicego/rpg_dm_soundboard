'use strict';
const $=id=>document.getElementById(id);const audio=new Audio();let db,scenes=[],tracks=new Map(),selected=null,active=null,url=null,token=0,busy=false,transition=false,context=null,gain=null;const sessions=new Map();const DEFAULT_FADE_MS=600;const MAX_FADE_MS=10000;let fadeOutMs=DEFAULT_FADE_MS,fadeInMs=DEFAULT_FADE_MS;let master=0.6;let cancelMetadata=null;
const req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
async function openDB(){const r=indexedDB.open('dm-soundboard',1);r.onupgradeneeded=()=>{r.result.createObjectStore('settings');r.result.createObjectStore('tracks',{keyPath:'id'})};return req(r)}
function write(store,value,key){return new Promise((ok,no)=>{const t=db.transaction(store,'readwrite');t.oncomplete=ok;t.onabort=t.onerror=()=>no(t.error);key===undefined?t.objectStore(store).put(value):t.objectStore(store).put(value,key)})}
const save=()=>write('settings',scenes,'scenes');const uid=()=>crypto.randomUUID();const current=()=>scenes.find(s=>s.id===active);const status=t=>$('status').textContent=t;
function button(text,fn,disabled=false){const b=document.createElement('button');b.textContent=text;b.disabled=disabled;b.onclick=()=>Promise.resolve().then(fn).catch(error);return b}
function error(e){console.error(e);status('Error: '+(e.message||e));if($('editor').open)alert(e.message||e)}
function render(){
 const root=$('scenes');root.replaceChildren();
 for(const s of scenes){const playing=active===s.id&&!audio.paused, paused=sessions.has(s.id)&&!playing;
 const b=button((playing?'Ⅱ ':paused?'▶ ':'▶ ')+s.name,()=>toggle(s),!s.tracks.length||transition);
 b.className='scene'+(playing?' active':paused?' paused':'');
 const small=document.createElement('small');small.textContent=playing?'Playing':paused?'Paused':s.tracks.length+(s.tracks.length===1?' track':' tracks');b.append(small);root.append(b)}
 if(!scenes.length)root.textContent='Open Settings to add a scene.';
 $('pause').disabled=transition||!active;$('skip').disabled=transition||!active;$('stop').disabled=!sessions.size&&!transition;$('pause').textContent=audio.paused?'▶':'Ⅱ';
}
function initAudio(){if(!context){context=new AudioContext();gain=context.createGain();context.createMediaElementSource(audio).connect(gain);gain.connect(context.destination);gain.gain.value=0;}return context.resume()}
function level(v){if(gain){gain.gain.cancelScheduledValues(context.currentTime);gain.gain.setValueAtTime(v,context.currentTime)}}
function fade(v,t,duration){if(t!==token)return Promise.resolve();if(duration===0){level(v);return Promise.resolve();}const now=context.currentTime;gain.gain.cancelAndHoldAtTime?gain.gain.cancelAndHoldAtTime(now):gain.gain.setValueAtTime(gain.gain.value,now);gain.gain.linearRampToValueAtTime(v,now+duration/1000);return new Promise(resolve=>setTimeout(resolve,duration))}
function unload(){if(cancelMetadata)cancelMetadata();audio.pause();audio.removeAttribute('src');audio.load();if(url)URL.revokeObjectURL(url);url=null;}
function stop(message='Ready'){token++;transition=false;level(0);active=null;sessions.clear();unload();status(message);render()}
function makeQueue(s){const q=[...s.tracks];if(s.mode==='random')for(let i=q.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[q[i],q[j]]=[q[j],q[i]]}return q}
function describe(){const st=sessions.get(active),s=current(),f=st&&tracks.get(st.queue[st.pos]);if(s&&f)status(s.name+' · '+f.name+' ('+(st.pos+1)+'/'+st.queue.length+')'+(audio.paused?' · Paused':''))}
async function loadTrack(st,t){
 unload();const f=tracks.get(st.queue[st.pos]);if(!f)throw Error('Track unavailable');
 const source=URL.createObjectURL(f.blob);url=source;audio.src=source;
 if(st.time>0){
  await new Promise((resolve,reject)=>{
   let timer;
   const cleanup=()=>{clearTimeout(timer);audio.removeEventListener('loadedmetadata',done);audio.removeEventListener('error',fail);cancelMetadata=null};
   const cancel=()=>{cleanup();resolve()};
   const done=()=>{if(t!==token||url!==source)return cancel();if(audio.readyState<1||audio.currentSrc!==source)return;cleanup();resolve()};
   const fail=()=>{if(t!==token||url!==source)return cancel();if(!audio.error)return;cleanup();reject(Error('Cannot load track (media error '+audio.error.code+')'))};
   cancelMetadata=cancel;audio.addEventListener('loadedmetadata',done);audio.addEventListener('error',fail);
   // An emptied event is expected when replacing the previous source.
   timer=setTimeout(()=>{cleanup();reject(Error('Timed out loading track metadata'))},15000);
   done();
  });
  if(t!==token)return;
  audio.currentTime=Math.min(st.time,Number.isFinite(audio.duration)?audio.duration:st.time);
 }
 if(t!==token)return;await audio.play();
}
async function toggle(s){if(transition)return;const t=++token;transition=true;render();try{await initAudio();if(t!==token)return;
 if(active===s.id&&!audio.paused){await fade(0,t,fadeOutMs);if(t!==token)return;audio.pause();sessions.get(active).time=audio.currentTime;describe();return}
 if(active!==s.id){if(active){if(!audio.paused){await fade(0,t,fadeOutMs);if(t!==token)return;audio.pause()}sessions.get(active).time=audio.currentTime}active=s.id;if(!sessions.has(s.id))sessions.set(s.id,{queue:makeQueue(s),pos:0,time:0});level(0);await loadTrack(sessions.get(active),t)}else{level(0);await audio.play()}
 if(t!==token)return;describe();await fade(master,t,fadeInMs);
 }catch(e){if(t===token)stop('Playback failed: '+e.message)}finally{if(t===token){transition=false;if(!audio.paused)level(master);render();if(audio.ended&&active)next()}}}
async function next(){if(transition||!active)return;const s=current(),st=sessions.get(active),wasPaused=audio.paused&&!audio.ended,t=++token;transition=true;render();try{if(++st.pos>=st.queue.length){if(!s.loop){sessions.delete(active);active=null;unload();status('Playlist finished');return}st.queue=makeQueue(s);st.pos=0}st.time=0;level(0);if(wasPaused){unload();const f=tracks.get(st.queue[st.pos]);if(!f)throw Error('Track unavailable');url=URL.createObjectURL(f.blob);audio.src=url}else{await loadTrack(st,t);if(t!==token)return;level(master)}describe()}catch(e){if(t===token)stop('Playback failed: '+e.message)}finally{if(t===token){transition=false;render()}}}
audio.onended=()=>{if(!transition)next()};audio.onerror=()=>{if(active&&audio.getAttribute('src')&&!transition)stop('Unsupported audio format or unreadable file')};audio.onplay=audio.onpause=render;
$('pause').onclick=()=>{if(current())toggle(current())};$('stop').onclick=()=>stop();$('skip').onclick=next;$('volume').oninput=()=>{master=Number($('volume').value)/100;if(!transition&&!audio.paused)level(master);localStorage.setItem('dm-volume',$('volume').value)};
async function change(fn){if(busy)return;busy=true;const old=structuredClone(scenes);try{fn();await save();render();edit()}catch(e){scenes=old;render();edit();throw e}finally{busy=false}}
function move(a,i,d){if(i+d>=0&&i+d<a.length)[a[i],a[i+d]]=[a[i+d],a[i]]}
function edit(){const list=$('list'),detail=$('detail');list.replaceChildren();detail.replaceChildren();for(const s of scenes){const b=button(s.name,()=>{selected=s.id;edit()});if(selected===s.id)b.className='selected';list.append(b)}const s=scenes.find(x=>x.id===selected);if(!s){detail.textContent='Create or select a scene.';return}const label=document.createElement('label');label.textContent='Name';const name=document.createElement('input');name.type='text';name.value=s.name;name.onchange=()=>change(()=>s.name=name.value.trim()||s.name).catch(error);label.append(name);detail.append(label);const actions=document.createElement('div');actions.className='actions';const i=scenes.indexOf(s);actions.append(button('← Move',()=>change(()=>move(scenes,i,-1)),i===0),button('Move →',()=>change(()=>move(scenes,i,1)),i===scenes.length-1),button('Delete',()=>{if(confirm('Delete '+s.name+'?'))return change(()=>{scenes=scenes.filter(x=>x!==s);selected=scenes[0]?.id})}));detail.append(actions);const mode=document.createElement('select');for(const [v,n] of [['seq','Sequential'],['random','Random']])mode.add(new Option(n,v));mode.value=s.mode;mode.onchange=()=>change(()=>s.mode=mode.value).catch(error);detail.append(mode);const l=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.checked=s.loop;check.onchange=()=>change(()=>s.loop=check.checked).catch(error);l.append(check,' Repeat playlist');detail.append(l);for(const [j,id] of s.tracks.entries()){const row=document.createElement('div');row.className='track';const text=document.createElement('span');text.textContent=tracks.get(id)?.name||'Missing file';row.append(text,button('↑',()=>change(()=>move(s.tracks,j,-1)),j===0),button('↓',()=>change(()=>move(s.tracks,j,1)),j===s.tracks.length-1),button('×',()=>change(()=>s.tracks.splice(j,1))));detail.append(row)}const input=document.createElement('input');input.type='file';input.multiple=true;input.accept='audio/*,.mp3,.wav,.ogg,.m4a,.flac';input.onchange=async()=>{if(busy)return;busy=true;const old=[...s.tracks];try{for(const f of input.files){const item={id:uid(),name:f.name,blob:f};await write('tracks',item);tracks.set(item.id,item);s.tracks.push(item.id)}await save();render();edit()}catch(e){s.tracks=old;edit();error(e)}finally{busy=false}};const importLabel=document.createElement('label');importLabel.className='audio-import';importLabel.append('Import local audio files',input);detail.append(importLabel);const library=document.createElement('select');library.add(new Option('Select from library…',''));for(const f of tracks.values())library.add(new Option(f.name,f.id));detail.append(library,button('Add from library',()=>{if(library.value)return change(()=>s.tracks.push(library.value))}));}
function validFade(value){return Number.isInteger(value)&&value>=0&&value<=MAX_FADE_MS}
function showFadeSettings(){$('fade-out').value=fadeOutMs;$('fade-in').value=fadeInMs;}
for(const [id,key] of [['fade-out','dm-fade-out'],['fade-in','dm-fade-in']]){
 const field=$(id);field.onchange=()=>{const value=field.valueAsNumber;if(!validFade(value)){showFadeSettings();return;}try{localStorage.setItem(key,String(value));if(id==='fade-out')fadeOutMs=value;else fadeInMs=value;}catch(e){showFadeSettings();error(e)}};
}
function readFade(key){const raw=localStorage.getItem(key);const value=Number(raw);return raw!==null&&raw.trim()!==''&&validFade(value)?value:DEFAULT_FADE_MS}
$('settings').onclick=()=>{stop();showFadeSettings();selected=scenes[0]?.id;edit();$('editor').showModal()};$('close').onclick=()=>{if(!busy)$('editor').close()};$('editor').oncancel=e=>{if(busy)e.preventDefault()};$('add').onclick=()=>change(()=>{const s={id:uid(),name:'New scene',tracks:[],mode:'seq',loop:true};scenes.push(s);selected=s.id}).catch(error);
(async()=>{try{db=await openDB();scenes=await req(db.transaction('settings').objectStore('settings').get('scenes'))||[];for(const f of await req(db.transaction('tracks').objectStore('tracks').getAll()))tracks.set(f.id,f);$('volume').value=localStorage.getItem('dm-volume')||60;master=Number($('volume').value)/100;fadeOutMs=readFade('dm-fade-out');fadeInMs=readFade('dm-fade-in');showFadeSettings();render();if(navigator.storage?.persist)navigator.storage.persist().catch(()=>{});if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(console.warn)}catch(e){error(e)}})();
