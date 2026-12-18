'use strict';
const by=id=>document.getElementById(id);
const ui=Object.fromEntries(['edition','date','photo','image','zoom','heading','steps','guess','answer','status','guesses','result','share','copy','clock','dialog','dialogTitle','dialogText','help','about','hintBox','askHint','hintText'].map(x=>[x,by(x)]));
const tz='Europe/Madrid', MS=86400000, start=Date.UTC(2026,11,10)/MS, maximum=5;
const isoFmt=new Intl.DateTimeFormat('sv-SE',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit'});
const longFmt=new Intl.DateTimeFormat('es-ES',{timeZone:tz,day:'numeric',month:'long',year:'numeric'});
const params=new URLSearchParams(location.search);
const modes={
  normal:{label:'Normal',puzzles:PUZZLES,zoom:[2.4,1.95,1.45,1.22,1.08],note:'Objetos cotidianos, zoom normal.'},
  dificil:{label:'Difícil',puzzles:HARD_PUZZLES,zoom:[3.3,2.85,1.99,1.48,1.15],note:'Objetos menos comunes y más zoom.'}
};
let mode=params.get('modo')==='dificil'?'dificil':'normal';
let day='', puzzle, number, next, state, transient='';
const iso=t=>isoFmt.format(t);
function midnight(now,key){let lo=now,hi=now+26*3600000;while(hi-lo>1){let mid=Math.floor((hi+lo)/2);if(iso(mid)===key)lo=mid;else hi=mid;}return hi;}
function normalize(s){return s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9 ]/g,' ').trim().replace(/^(la|el|una|un|los|las)\s+/,'').replace(/\s+/g,' ');}
function isMatch(s){return puzzle.names.some(x=>normalize(x)===normalize(s));}
function finished(){return state.guesses.some(isMatch)||state.guesses.length===maximum;}
function storageKey(which=mode,date=day){return 'queseso-v1:'+(which==='dificil'?'dificil:':'')+date;}
function savedGuesses(which,date){
  try{
    const stored=JSON.parse(localStorage.getItem(storageKey(which,date)));
    return Array.isArray(stored?.guesses)?stored.guesses.filter(s=>typeof s==='string'&&s.length<=70).slice(0,maximum):[];
  }catch{return [];}
}
function updateTryHard(){
  by('tryHard').hidden=mode!=='normal'||!finished()||savedGuesses('dificil',day).length!==0;
}
function collectStats(which){
  const prefix=storageKey(which,'');
  const catalog=modes[which].puzzles;
  let wins=0, first=0, attempts=0;
  try{
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);
      if(!key?.startsWith(prefix))continue;
      const date=key.slice(prefix.length);
      if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date>day)continue;
      const stamp=Date.parse(date+'T00:00:00Z');
      if(!Number.isFinite(stamp)||new Date(stamp).toISOString().slice(0,10)!==date)continue;
      const ordinal=stamp/MS-start;
      if(ordinal<0)continue;
      const names=catalog[ordinal%catalog.length].names.map(normalize);
      const hit=savedGuesses(which,date).findIndex(guess=>names.includes(normalize(guess)));
      if(hit<0)continue;
      wins++;
      attempts+=hit+1;
      if(hit===0)first++;
    }
  }catch{}
  return {wins,first,attempts};
}
const statsFmt=new Intl.NumberFormat('es-ES',{maximumFractionDigits:1});
function renderStats(){
  for(const which of Object.keys(modes)){
    const {wins,first,attempts}=collectStats(which);
    by('stats-'+which+'-wins').textContent=String(wins);
    by('stats-'+which+'-avg').textContent=wins?statsFmt.format(attempts/wins):'—';
    by('stats-'+which+'-first').textContent=String(first);
  }
}
by('openStats').addEventListener('click',()=>{tick();renderStats();by('statsDialog').showModal();});
by('tryHard').addEventListener('click',()=>{
  tick();
  if(by('tryHard').hidden)return;
  chooseMode('dificil');
  ui.answer.focus();
});
function save(){try{localStorage.setItem(storageKey(),JSON.stringify(state));}catch{}}
function read(){try{let x=JSON.parse(localStorage.getItem(storageKey()));if(Array.isArray(x?.guesses)){let list=x.guesses.filter(s=>typeof s==='string'&&s.length<=70).slice(0,maximum);const match=list.findIndex(isMatch);return {guesses:match<0?list:list.slice(0,match+1),hintShown:x.hintShown===true&&list.length>=2};}}catch{}return {guesses:[]};}
function refreshDay(now,key){day=key;number=Math.max(0,Math.round(Date.parse(key+'T00:00:00Z')/MS-start));const catalog=modes[mode].puzzles;puzzle=catalog[number%catalog.length];next=midnight(now,key);state=read();transient='';ui.copy.hidden=true;ui.answer.value='';ui.image.src=puzzle.image;ui.edition.textContent='RETO #'+String(number+1).padStart(2,'0');ui.date.textContent=longFmt.format(now);render();}
function render(){
  const done=finished(), wins=state.guesses.some(isMatch), count=state.guesses.length, magnitudes=modes[mode].zoom;
  by('play').setAttribute('data-state',done?(wins?'win':'loss'):'playing');
  by('stateLabel').textContent=done?'RESULTADO':'TU RESPUESTA';
  by('remaining').textContent=(maximum-count)+' / '+maximum;
  by('remaining').setAttribute('aria-label',(maximum-count)+' intentos restantes de '+maximum);
  const bars=done?0:maximum-count;
  by('zoomLevels').setAttribute('aria-label',done?'Foto completa, sin zoom':'Zoom en nivel '+bars+' de '+maximum);
  for(let i=1;i<=maximum;i++)by('meter'+i).className=i<=bars?'on':'';
  ui.photo.toggleAttribute('data-finished',done);
  ui.photo.style.setProperty('--magnify',done?1:magnitudes[count]);
  const focus=puzzle.focus??[50,50];
  ui.photo.style.setProperty('--focus',done?'50% 50%':focus.map(v=>(v+(50-v)*count*.18)+'%').join(' '));
  if(typeof photoView!=='undefined')photoView.show(puzzle.image,done?[50,50]:focus.map(v=>v+(50-v)*count*.10),done?1:magnitudes[count],done);
  ui.image.alt=done?'Foto completa: '+puzzle.answer:'Foto del reto con zoom';
  ui.zoom.textContent=done?'FOTO COMPLETA':'ZOOM ×'+String(magnitudes[count]).replace('.',',');
  ui.steps.replaceChildren();
  for(let i=0;i<maximum;i++){
    const li=document.createElement('li');
    if(i<count){const hit=isMatch(state.guesses[i]);li.className=hit?'hit':'miss';li.textContent=hit?'✓':'×';li.setAttribute('aria-label','Intento '+(i+1)+(hit?': acierto':': fallo'));}
    else {li.className=!done&&i===count?'current':'';li.textContent=i+1;li.setAttribute('aria-label','Intento '+(i+1)+(!done&&i===count?': actual':': sin usar'));}
    ui.steps.append(li);
  }
  ui.guess.hidden=done;ui.result.hidden=!done;updateTryHard();
  const hintAvailable=!done&&count>=2&&Boolean(puzzle.hint);
  const hinted=hintAvailable&&state.hintShown===true;
  ui.hintBox.hidden=!hintAvailable||hinted;
  ui.askHint.hidden=hinted;
  ui.askHint.setAttribute('aria-expanded',String(hinted));
  ui.hintText.hidden=!hinted;
  ui.hintText.textContent=hinted?'💡 Pista: '+puzzle.hint:'';

  ui.heading.textContent=done?(wins?'¡Has acertado!':'¡Se acabó el zoom!'):'¿Qué ves?';
  ui.status.textContent=transient||(done?'La respuesta era: '+puzzle.answer+'.':count===0?'Escribe lo que crees que aparece en la imagen.':'No era eso. Tienes '+(maximum-count)+((maximum-count)===1?' intento más.':' intentos más.'));
  ui.guesses.replaceChildren(...state.guesses.map(g=>{const li=document.createElement('li');li.textContent=g;li.className=isMatch(g)?'correct':'';return li;}));
}
function tick(){const now=Date.now(),key=iso(now);if(key!==day)refreshDay(now,key);let s=Math.max(0,Math.ceil((next-now)/1000));ui.clock.textContent=[Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(n=>String(n).padStart(2,'0')).join(':');}
ui.guess.addEventListener('submit',e=>{e.preventDefault();const before=day;tick();if(before!==day||finished())return;const guess=ui.answer.value.trim();if(!normalize(guess)){transient='Escribe el nombre de un objeto.';render();return;}if(state.guesses.some(g=>normalize(g)===normalize(guess))){transient='Ya probaste esa respuesta. No has gastado un intento.';render();ui.answer.select();return;}state.guesses.push(guess);save();transient='';ui.answer.value='';render();if(finished())(by('tryHard').hidden?ui.share:by('tryHard')).focus();else ui.answer.focus();});
ui.askHint.addEventListener('click',()=>{
  if(finished()||state.guesses.length<2||state.hintShown||!puzzle.hint)return;
  state.hintShown=true;save();render();ui.hintText.focus({preventScroll:true});
});
function shareText(){const row=Array.from({length:5},(_,i)=>i>=state.guesses.length?'⬜':isMatch(state.guesses[i])?'🟩':'🟧').join('');return '¿Qué es eso? #'+(number+1)+' · '+modes[mode].label+' · '+(state.guesses.some(isMatch)?state.guesses.length:'X')+'/5\n'+row+'\n'+location.origin+location.pathname+(mode==='dificil'?'?modo=dificil':'');}
ui.share.addEventListener('click',async()=>{if(!finished())return;const text=shareText();try{if(navigator.share){await navigator.share({text});return;}}catch(e){if(e.name==='AbortError')return;}try{await navigator.clipboard.writeText(text);transient='Resultado copiado. ¡Pásaselo a alguien!';render();}catch{ui.copy.hidden=false;ui.copy.value=text;ui.copy.focus();ui.copy.select();}});
function dialog(title,text){ui.dialogTitle.textContent=title;ui.dialogText.textContent=text;ui.dialog.showModal();}
ui.help.addEventListener('click',()=>dialog('Cómo se juega','Adivina qué hay en la imagen escribiendo el nombre del objeto. Tienes cinco intentos. Con cada fallo, la foto se aleja para que veas más del objeto. Después de dos fallos puedes pedir una pista sin gastar un intento. Cuando termines puedes compartir tu resultado sin revelar la solución. Cada dificultad tiene su propia imagen y sus propios intentos. Ambos retos cambian a las 00:00, hora peninsular española.'));
ui.about.addEventListener('click',()=>dialog('Sobre las imágenes','Las imágenes del juego se han generado para estos retos. Los intentos se guardan en este navegador; no necesitas crear una cuenta para jugar.'));
document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick();});
window.addEventListener('storage',e=>{
  if(e.key===null||e.key===storageKey()){state=read();transient='';render();}
  else if(e.key===storageKey('dificil',day))updateTryHard();
  if(by('statsDialog').open)renderStats();
});
function applyMode(){
  by('shell').setAttribute('data-mode',mode);
  by('modeNormal').setAttribute('aria-pressed',String(mode==='normal'));
  by('modeHard').setAttribute('aria-pressed',String(mode==='dificil'));
  by('modeNote').textContent=modes[mode].note;
}
function chooseMode(value){
  if(mode===value)return;
  mode=value;
  if(mode==='dificil')params.set('modo',mode);else params.delete('modo');
  const query=params.toString();
  try{history.replaceState(null,'',location.pathname+(query?'?'+query:'')+(location.hash||''));}catch{}
  applyMode();
  const now=Date.now();refreshDay(now,iso(now));tick();
}
by('modeNormal').addEventListener('click',()=>chooseMode('normal'));
by('modeHard').addEventListener('click',()=>chooseMode('dificil'));
applyMode();tick();setInterval(tick,1000);
