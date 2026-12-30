'use strict';
/* Music is streamed independently so that the whole 10 minute score never
   needs to be decoded into RAM. The effect bank works without fetch on file:. */
(() => {
 const cues = window.SerpentFoley,extra=window.SerpentSpellFoley;
 let second=null,decoding=false,lastEvent='',voicesStarted=0,pendingClick=null;
 function firstClick(){
   if(!pendingClick||performance.now()-pendingClick.time>600||!context||context.state!=='running')return;
   const now=pendingClick;pendingClick=null;play(now.kind);
 }
 const track = new Audio();
 track.preload = 'none';
 const scores={sanctum:'血誓与黎明',orbits:'霜星回响'};
 let score='sanctum',locationTheme='',retryTimer=0,retries=0,trackSerial=0,pendingPosition=0;
 let progressTimer=0,progressFrom=0,usingFallback=false;
 track.src = 'assets/music/sanctum.mp3';
 let context, bank, bus, compressor, trackGain, loading = false, wanted = false;
 let mode = 'menu', resumeAt = 0, fadeId = 0, failure = false, mutedTab = false;
 const listeners = new Map();
 const defaults = {music:74, scoreMode:"auto",effects:68, shake:true, painted:true,quality:innerWidth>=1150?'ultra':'balanced',
    reduced:!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches, numbers:true};
 const preferences = {...defaults};
 try {
   const saved = JSON.parse(localStorage.getItem('serpent-audio-v2'));
   for (const [k,v] of Object.entries(defaults)) {
     if(k==='scoreMode'){if(['auto','orbits','sanctum'].includes(saved?.[k]))preferences[k]=saved[k];continue;}
     if(k==='quality'){if(['ultra','balanced','lite'].includes(saved?.quality))preferences.quality=saved.quality;continue;}
     if (typeof saved?.[k] === typeof v) preferences[k] = typeof v === 'boolean' ? saved[k] : Math.min(100,Math.max(0,saved[k]));
   }
 } catch {}
 const announce=()=>document.dispatchEvent(new CustomEvent('soundtrack-change'));
 function stopWatching(){
   clearTimeout(progressTimer);progressTimer=0;
   clearTimeout(retryTimer);retryTimer=0;
 }
 const playing=()=>wanted&&!failure&&!track.paused&&!track.ended&&!track.error&&!track.seeking&&track.readyState>=3;
 function alertError(){
   if(failure)return;
   stopWatching();track.pause();failure=true;announce();
   document.dispatchEvent(new CustomEvent('music-failed'));
 }
 // A pending range request can leave play() unresolved without an error.
 // Measure the media clock, including while previewing music with the game paused.
 function watchProgress(){
   if(progressTimer||retryTimer||!wanted||failure||track.ended)return;
   const serial=trackSerial;
   progressFrom=track.currentTime;
   progressTimer=setTimeout(()=>{
     progressTimer=0;
     if(!wanted||mutedTab||document.hidden||track.ended||failure||serial!==trackSerial)return;
     if(track.currentTime-progressFrom<.05||track.readyState<2)recover();
     else {if(playing())retries=0;watchProgress();}
   },5000);
 }
 function seekTo(time){
   const target=Math.min(track.duration||610,time);
   // Exclude clock correction and save restoration from decoded playback.
   if(progressTimer)progressFrom+=target-track.currentTime;
   track.currentTime=target;
 }
 function redirect(next,time=0,fallback=false){
   stopWatching();trackSerial++;usingFallback=fallback;
   track.pause();score=next;
   track.src='assets/music/'+next+'.mp3';
   resumeAt=pendingPosition=Math.max(0,time);
   failure=false;retries=0;
   announce();
 }
 function resolveScore(){
   return preferences.scoreMode==='auto'?(['stars','ice','storm'].includes(locationTheme)?'orbits':'sanctum'):preferences.scoreMode;
 }
 function route(theme,time=0){
   locationTheme=theme||'';
   const desired=resolveScore();
   if(desired!==score||usingFallback||failure)redirect(desired,time);
 }
 function recover(){
   if(!wanted||mutedTab||document.hidden||track.ended||failure||retryTimer)return;
   clearTimeout(progressTimer);progressTimer=0;
   const position=()=>mode==='play'?pendingPosition:resumeAt||track.currentTime||pendingPosition||0;
   if(retries<2){
     retries++;
     retryTimer=setTimeout(()=>{
       retryTimer=0;
       if(!wanted||mutedTab||document.hidden||track.ended)return;
       resumeAt=position();trackSerial++;
       track.load();sync();
     },550*retries);
   }else if(!usingFallback){
     redirect(score==='orbits'?'sanctum':'orbits',position(),true);sync();
     document.dispatchEvent(new CustomEvent('score-fallback'));
   }else alertError();
 }
 track.addEventListener('error',recover);
 track.addEventListener('playing',()=>{
   if(!playing())return;
   clearTimeout(retryTimer);retryTimer=0;watchProgress();announce();
 });
 track.addEventListener('waiting',announce);
 track.addEventListener('ended',()=>{stopWatching();announce();});
 track.addEventListener('loadedmetadata', () => {
   if (resumeAt > 0)seekTo(resumeAt);
   resumeAt = 0;
 });
 const master = () => Math.min(1, preferences.music / 100 * (mode==='preview'?.71:mode==='dead'?.35:1));
 function volume(value) {
   if (trackGain) trackGain.gain.setTargetAtTime(value,context.currentTime,.026);
   else track.volume=value;
 }
 function startMixer() {
   try {
     if(!context) {
       const Context = window.AudioContext || window.webkitAudioContext;
       if(!Context) return;
       context = new Context();context.addEventListener("statechange",firstClick);
       compressor = context.createDynamicsCompressor();
       compressor.threshold.value = -10;
       compressor.knee.value = 6;
       compressor.ratio.value = 5;
       compressor.attack.value = .004;
       compressor.release.value = .13;
       compressor.connect(context.destination);
       bus = context.createGain();
       bus.gain.value = preferences.effects / 100;
       bus.connect(compressor);
       // Local media must stay attached to its native output on file://.
       if(location.protocol!=='file:' && context.createMediaElementSource) {
         const gain = context.createGain();
         gain.gain.value = master();
         gain.connect(compressor);
         context.createMediaElementSource(track).connect(gain);
         trackGain=gain;
         track.volume=1;
       }
     }
     if(context.state==='suspended'||context.state==='interrupted') context.resume().catch(()=>{});
     if(extra&&!second&&!decoding){
       decoding=true;
       const bytes=Uint8Array.from(atob(extra.mp3),c=>c.charCodeAt(0));
       context.decodeAudioData(bytes.buffer).then(clip=>{second=clip;decoding=false;firstClick();},()=>{decoding=false;});
     }
     if(cues&&!loading&&!bank) {
       loading = true;
       const bytes = Uint8Array.from(atob(cues.mp3),ch=>ch.charCodeAt(0));
       context.decodeAudioData(bytes.buffer).then(buffer=>{bank=buffer;loading=false;firstClick();},()=>{loading=false;});
     }
   } catch { /* Music still has a native output on older browsers. */ }
 }
 // Reuse the recorded hits at different rates for quieter UI and warning cues.
 const voices = {
   tail:['tail',.19,1.28,.21], poison:['tail',.1,1.7,.14], splash:['splash',.47,1,.15],
   curse:['curse',.42,.93,.29], legion:['legion',.31,1.2,.6], hurt:['hurt',.59,.87,.26],
   blast:['blast',.35,.94,.16], pickup:['pickup',.18,1.2,.12], level:['level',.68,1,.25],
   warning:['curse',.41,.68,.42], choose:['pickup',.45,.88,.07], click:['splash',.19,1.71,.08],
   sonic:['tail',.21,.82,.2], win:['level',.56,.74,.7], dead:['curse',.32,.55,.7],
   alert:['pickup',.28,.64,.34],
   bolt:['bolt',.48,.96,.28],orbit:['orbit',.14,1.13,.65],meteor:['meteor',.29,.91,.54],
   frost:['frost',.38,1.04,.25],gravity:['gravity',.39,.75,.54],lotus:['lotus',.25,.93,.54],
   archers:['archers',.21,1.05,.6],gale:['gale',.44,.90,.55],siphon:['siphon',.3,.89,.55],
   ward:['ward',.29,.77,.51],lance:['lance',.27,1.22,.51],stasis:['stasis',.4,.65,.45],
   select:['select',.44,.92,.07],awaken:['awaken',.56,.89,.4],drum:['drum',.6,.84,.54],beast:['beast',.22,.68,.95]
 };
 function play(kind) {
   const sound=voices[kind];
   if(!sound||!preferences.effects||document.hidden)return;
   if(['click','select','choose'].includes(kind)&&(context?.state!=='running'||!(extra?.cues[sound[0]]?second:bank))){
     pendingClick={kind,time:performance.now()};return;
   }
   if(context?.state!=='running')return;
   const [name,level,pitch,cooldown]=sound,now=context.currentTime;
   if((listeners.get(kind)??-10)+cooldown>now)return;
   listeners.set(kind,now);
   const useExtra=!!extra?.cues[name];
   const clip=useExtra?second:bank;if(!clip)return;
   const [offset,duration]=(useExtra?extra:cues).cues[name];
   const source=context.createBufferSource(),gain=context.createGain();
   source.buffer=clip;voicesStarted++;lastEvent=kind;
   source.playbackRate.value=pitch*(.97+Math.random()*.06);
   gain.gain.value=level;
   source.connect(gain);gain.connect(bus);
   source.onended=()=>{source.disconnect();gain.disconnect();};
   source.start(now,offset,duration);
 }
 function sync() {
   clearTimeout(fadeId);
   wanted = !document.hidden && !mutedTab && preferences.music>0 && ['play','preview','won'].includes(mode);
   if(!wanted) {
     stopWatching();
     if(mode==='dead'&&!track.paused&&!document.hidden&&preferences.music>0){
       const start=performance.now();
       const fade=()=>{
         const left=Math.max(0,1-(performance.now()-start)/1550);
         volume(preferences.music*.01*left);
         if(left>0)fadeId=setTimeout(fade,32);else track.pause();
       };
       fade();
     } else {track.pause();volume(0);}
     return;
   }
   volume(master());
   if(failure)return;
   if((track.paused||track.error) && !(mode==='won' && track.ended)) {
     if(track.error){recover();return;}
     const serial=trackSerial;
     track.play()?.catch(err=>{
       if(!wanted||serial!==trackSerial||err.name==='AbortError')return;
       if(err.name==='NotAllowedError')alertError();else recover();
     });
   }
   watchProgress();
 }
 function setTime(time) {
   pendingPosition=time;
   if(track.readyState>0) {
     seekTo(time);
     resumeAt=0;
   } else resumeAt=time;
 }
 function change(next,time=0) {
   if(next==='preview')setTime(time);
   const from=mode;mode=next;
   if (next==='menu') {setTime(0);route(null,0);}
   if(next==='play' && (from==='preview'||Math.abs((track.currentTime||0)-time)>.7)) setTime(time);
   if(next==='won' && time>=599 && Math.abs((track.currentTime||0)-600)>1.8)setTime(600);
   sync();
 }
 function set(k,value,time=0) {
   if(!(k in defaults))return;
   const prior=preferences[k];
   if(k==='scoreMode'){
     if(!['auto','orbits','sanctum'].includes(value))return;
     preferences[k]=value;
     if(playing()&&resolveScore()===score){usingFallback=false;retries=0;}
     else redirect(resolveScore(),time);
     setTime(time);sync();
   }
   else if(k==='quality'){if(!['ultra','balanced','lite'].includes(value))return;preferences.quality=value;}
   else preferences[k]=typeof defaults[k]==='number'?Math.max(0,Math.min(100,Number(value)||0)):!!value;
   try{localStorage.setItem('serpent-audio-v2',JSON.stringify(preferences));}catch{}
   if(k==='effects'&&bus)bus.gain.setTargetAtTime(preferences.effects/100,context.currentTime,.02);
   if(k==='music'){
     if(!prior&&value&&mode!=='menu'){
       if(failure)redirect(resolveScore(),time);
       setTime(time);
     }
     sync();announce();
   }
 }
 function reset(theme,time=0){
   pendingClick=null;startMixer();listeners.clear();mode='play';mutedTab=false;
   stopWatching();retries=0;
   route(theme,time);setTime(time);sync();
 }
 function background(hidden){
   clearTimeout(fadeId);
   mutedTab=hidden;
   if(hidden){wanted=false;stopWatching();track.pause();if(context?.state==='running')context.suspend().catch(()=>{});}
   else {if(mode!=='menu'&&context?.state==='suspended')context.resume().catch(()=>{});sync();}
 }
 // Correct a long decoding stall or a slow device without seeking on ordinary frames.
 let lastCheck=0;
 function follow(time){
   pendingPosition=time;
   if(!wanted||failure||retryTimer||mode!=='play'||performance.now()-lastCheck<3000||track.readyState<3)return;
   lastCheck=performance.now();
   if(!track.seeking&&track.currentTime-progressFrom>.05&&Math.abs(track.currentTime-time)>1.15)setTime(time);
   if(track.paused)sync();
 }
 route(null);
 window.SerpentSound={scores,preferences,startMixer,reset,change,background,follow,set,play,
   snapshot:()=>({mode,score,playing:playing(),loading:wanted&&!playing()&&!failure&&!track.ended,time:Math.round(track.currentTime*100)/100,
     duration:track.duration||0,music:preferences.music,effects:preferences.effects,
     effectsLoaded:!!bank,artsLoaded:!!second,lastEvent,voicesStarted,context:context?.state||'inactive',failure})};
})();
