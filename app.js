'use strict';
const el = id => document.getElementById(id);
let state = null;
let work = Promise.resolve();
let pending = 0;
let faceVersion = 0;
let firstDigit = '', digitTimer;
const phone = typeof window.boxRequest === 'function';
const remoteFetch = phone ? window.boxRequest : window.fetch.bind(window);
if (phone && location.hash) history.replaceState(null, '', location.pathname);
const stations = {'03': 'GAME', '04': 'VCR'};

function paint() {
  const face = el('face');
  const digits = face.querySelector('#digits');
  if (!digits) return;
  const channel = state && !state.standby ? (firstDigit || String(Number(state.channel))) : '';
  digits.replaceChildren();
  for (const [i, digit] of [...channel].entries()) {
    const use = document.createElementNS('http://www.w3.org/2000/svg','use');
    use.setAttribute('href','#n' + digit.charCodeAt(0));
    use.setAttribute('transform',`translate(${283 - 2.9*(channel.length*9-1) + i*26.1} 106) scale(2.9)`);
    digits.append(use);
  }
  face.style.setProperty('--digits',state?.digitColor || 'transparent');
  face.style.setProperty('--accent',state?.accent || '#9b967f');
  face.querySelector('#station').textContent = state ? (state.standby ? 'STANDBY' : state.source || stations[state.channel] || 'FS42') : 'OFFLINE';
  face.querySelector('#link').textContent = state ? '●  LINK' : '○  OFFLINE';
  el('theme').disabled = !state;
  if (state) el('theme').value = state.theme;
  for (const [index, button] of [...el('theme-swatches').children].entries()) {
    button.disabled = !state;
    button.setAttribute('aria-pressed',String(!!state && el('theme').selectedIndex === index));
  }
  for (const [index, button] of [...el('skin-swatches').children].entries()) {
    button.setAttribute('aria-pressed',String(el('skin').selectedIndex === index));
  }
}

async function refresh(action) {
  try {
    const options = action ? {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(action)} : {};
    options.signal = AbortSignal.timeout(phone ? 9000 : 4000);
    const reply = await remoteFetch(action ? '/control' : '/state', options);
    if (phone && reply.status === 401) { localStorage.removeItem('roddy-box-session'); location.replace('./'); return; }
    if (!reply.ok) throw Error('Tang unavailable');
    state = await reply.json();
    el('status').textContent = state.standby ? 'TV in standby' : 'Connected to the Tang';
  } catch {
    state = null;
    el('status').textContent = 'Link lost · reconnecting…';
  }
  paint();
}
function enqueue(action) {
  if (action && !state) return;
  pending++;
  work = work.then(() => refresh(action)).finally(() => pending--);
}
function press(key) {
  if (!phone) return enqueue({key});
  // Judge digit spacing at the buttons. Two HTTPS round trips can exceed
  // the Tang's 45-field entry window even when the taps are close together.
  if (firstDigit) {
    clearTimeout(digitTimer);
    const first = firstDigit;
    firstDigit = '';
    paint();
    if (/^[0-9]$/.test(key)) return enqueue({key:first+key});
    if (key==='ok') return enqueue({key:'0'+first});
  }
  if (state && !state.standby && /^[0-6]$/.test(key)) {
    firstDigit = key;
    paint();
    digitTimer = setTimeout(() => {
      firstDigit = '';
      enqueue({key:'0'+key});
      paint();
    }, 750);
    return;
  }
  enqueue({key});
}

async function loadFace() {
  const version = ++faceVersion;
  const index = el('skin').selectedIndex;
  const response = await fetch('art/face-' + index + '.svg');
  if (!response.ok) throw Error('Remote artwork unavailable');
  const artwork = await response.text();
  if (version !== faceVersion) return;
  el('face').innerHTML = artwork;
  paint();
}
el('face').onclick = event => {
  const target = event.target.closest('[data-key]');
  if (target) press(target.dataset.key);
};
const shortcuts = {ArrowUp:'up', ArrowDown:'down', ArrowLeft:'left', ArrowRight:'right',
  Enter:'ok', Escape:'back', Backspace:'back', PageUp:'ch+', PageDown:'ch-', '+':'ch+', '-':'ch-',
  m:'menu', i:'info', x:'mute', p:'power', '[':'vol-', ']':'vol+', ' ':'play', a:'pause', s:'stop', r:'rew', f:'ff'};
document.addEventListener('keydown', event => {
  if (el('deck-panel').open || el('settings').open || event.ctrlKey || event.altKey || event.metaKey || event.target.closest('button,select')) return;
  const target = event.target.closest('[data-key]');
  const key = target && ['Enter',' '].includes(event.key) ? target.dataset.key :
    /^\d$/.test(event.key) ? event.key : shortcuts[event.key];
  if (key) {event.preventDefault(); press(key);}
});
el('phone-action').textContent = phone ? 'Unlink this phone' : 'Get phone pairing link';
el('phone-action').onclick = async () => {
  const result = el('phone-result');
  try {
    const reply = await remoteFetch(phone ? '/unlink' : '/phone-link', {method:'POST',
      headers:{'Content-Type':'application/json'}, body:'{}'});
    if (!reply.ok) throw Error();
    if (phone) {localStorage.removeItem('roddy-box-session'); location.replace('./'); return;}
    const invite = await reply.json();
    const a = document.createElement('a');
    a.href = invite.url; a.textContent = 'Private pairing link'; a.target = '_blank'; a.rel = 'noreferrer';
    result.replaceChildren(document.createTextNode(invite.code + ' · '), a);
    if (invite.qr) {
      const qr = document.createElement('img');
      qr.src = invite.qr;
      qr.alt = 'Scan to prefill this box’s code on your phone';
      result.append(qr);
    }
  } catch {result.textContent = 'Couldn’t reach your box. Try again.';}
};
el('appearance').onclick = () => el('settings').showModal();
el('skin').selectedIndex = Math.min(5, Math.max(0, Number(localStorage.getItem('roddy-finish')) || 0));
el('skin').onchange = () => {localStorage.setItem('roddy-finish',el('skin').selectedIndex); loadFace();};
el('theme').onchange = () => enqueue({theme:el('theme').value});
for (const id of ['theme','skin']) {
  const selector = el(id);
  [...selector.options].forEach((option,index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = option.textContent;
    button.className = 'swatch ' + id + '-' + index;
    button.onclick = () => { selector.selectedIndex = index; selector.onchange(); };
    el(id + '-swatches').append(button);
  });
}
loadFace();
enqueue();
setInterval(() => {if (!pending && !document.hidden) enqueue();}, phone ? 2000 : 700);

const deckPanel=el('deck-panel'), deckStatus=el('deck-status');
async function simRequest(route, options) {
  const r=await remoteFetch('/simulation/'+route,options);
  if (r.status===401) throw Error('Pair this remote with the box first');
  if (!r.ok) {const body=await r.json().catch(()=>({}));throw Error(body.error || 'Simulation bench unavailable');}
  return r.json();
}
let deckRequest = 0, lastDeckResponse = 0, lastDeckLab;
function tapeTime(seconds) {
  const n=Math.floor(seconds);
  return [Math.floor(n/3600), Math.floor(n/60)%60, n%60].map(v=>String(v).padStart(2,'0')).join(':');
}
async function updateDeck() {
  const request=++deckRequest;
  const s=await simRequest('state');
  if(request<lastDeckResponse)return;
  lastDeckResponse=request;
  el('deck-cassette').classList.toggle('empty', !s.tape);
  el('deck-label').textContent=s.tape || 'No tape';
  const mode={ff:'FAST FORWARD',rew:'REWIND'}[s.deck.mode] || s.deck.mode.toUpperCase();
  el('deck-position').textContent=(s.tape ? mode+'  '+tapeTime(s.deck.position)+' / '+tapeTime(s.deck.duration)+' · ' : '')+'TV CH '+String(s.active.channel).padStart(2,'0');
  for(const b of el('deck-keys').querySelectorAll('button'))b.disabled=!s.tape;
  if(!el('deck-effect').options.length){
    for(const effect of s.effects)el('deck-effect').add(new Option(effect.replaceAll('_',' '),effect));
  }
  if(lastDeckLab!==s.lab)el('deck-effect').value=s.lab;
  lastDeckLab=s.lab;
  el('deck-game').checked=s.gameConnected;

}
function deckCommand(body) {
  deckStatus.textContent='';
  return simRequest('control',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
    .then(updateDeck).catch(e=>{deckStatus.textContent=e.message;});
}
setInterval(()=>{if(deckPanel.open && !document.hidden)updateDeck().catch(e=>{deckStatus.textContent=e.message;});},1000);
el('deck-open').onclick=()=>{deckStatus.textContent='';deckPanel.showModal();updateDeck().catch(e=>{deckStatus.textContent=e.message;});};
for(const k of ['play','pause','stop','rew','ff','eject']){
  const b=document.createElement('button');b.type='button';b.textContent=k.toUpperCase();b.onclick=()=>deckCommand({transport:k});el('deck-keys').append(b);
}
el('deck-trigger').onclick=()=>deckCommand({effect:el('deck-effect').value});
el('deck-clean').onclick=()=>deckCommand({effect:'clean'});
el('deck-restore').onclick=()=>deckCommand({effect:'normal'});
el('deck-game').onchange=e=>deckCommand({gameConnected:e.target.checked});
el('deck-tune').onclick=()=>deckCommand({channel:Number(el('deck-channel').value)});
el('deck-url').oninput=()=>{el('deck-file').value='';};el('deck-file').onchange=()=>{el('deck-url').value='';};
el('deck-insert').onclick=async()=>{
  const button=el('deck-insert');button.disabled=true;
  try{
    const {file:media,name}=await readTape(el('deck-file').files[0],el('deck-url').value);
    deckStatus.textContent='Loading tape…';
    await simRequest('insert?'+encodeURIComponent(name.slice(0,100)),{method:'POST',body:media});
    await updateDeck();
    deckStatus.textContent='Tape inserted';
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
      el('deck-cassette').animate([{transform:'translateY(-100%)'},{transform:'translateY(0)'}],450);
  }catch(e){deckStatus.textContent=e.message;}finally{button.disabled=false;}
};
