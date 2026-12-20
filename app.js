/* Luyện Nói HSK — micro trực tiếp, chấm phát âm bằng Azure (key của người dùng, gói Free) + đường thanh điệu tính trên máy. */
{
const $=s=>document.querySelector(s), V=$('#view');
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const SPK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor" stroke="none"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>';
const ME='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>';
const KEY='luyennoi-v1';
let ST={prof:{name:'乔',lv:1},az:{key:'',region:'southeastasia',ok:false},hist:[],weak:{},done:{},rate:1};
try{ const s=JSON.parse(localStorage.getItem(KEY)||'null'); if(s) ST=Object.assign(ST,s); }catch(e){}
function save(){ try{ localStorage.setItem(KEY,JSON.stringify(ST)); }catch(e){} markDirty(); }
let tt; function toast(m,ms){ const el=$('#toast'); el.textContent=m; el.hidden=false; clearTimeout(tt); tt=setTimeout(()=>el.hidden=true,ms||2800); }
const scCls=v=>v==null?'':v>=80?'hi':v>=60?'mid':'lo';
const HZ=/[\u3400-\u9fff]/;
const chars=s=>[...(s||'')].filter(c=>HZ.test(c));

/* ---------- Dữ liệu ---------- */
const DV='28'; // tăng khi dữ liệu trong data/ thay đổi
let HSK=null, DLG=null, AUKEY={}, HZD={}, STK=null, STKP=null, GRAM={}, EV=[];
const lvLabel=lv=>lv==='CN'?'Chuyên ngành':'HSK '+lv;
function loadStrokes(){ if(STK) return Promise.resolve(STK); if(!STKP) STKP=fetch('data/strokes.json?v='+DV).then(r=>{ if(!r.ok) throw 0; return r.json(); }).then(j=>(STK=j)).catch(e=>{ STKP=null; throw e; }); return STKP; }
async function loadData(){
  const [h,d,hz,pth,gr]=await Promise.all([fetch('data/hsk.json?v='+DV).then(r=>r.json()),fetch('data/dlg.json?v='+DV).then(r=>r.json()).catch(()=>[]),fetch('data/hanzi.json?v='+DV).then(r=>r.json()).catch(()=>({})),fetch('data/path.json?v='+DV).then(r=>r.json()),fetch('data/grammar.json?v='+DV).then(r=>r.ok?r.json():{}).catch(()=>({}))]);
  HSK=h; DLG=d; HZD=hz||{}; GRAM=gr||{}; setupPath(pth);
  EV=await fetch('data/ev.json?v='+DV).then(r=>r.ok?r.json():[]).catch(()=>[]); AWC=null; WBH=null; DIDX=null; WDICT=null;
  for(const L of HSK) for(const les of L.lessons) for(const it of les.items){ AUKEY[it.hz]=les.au; if(it.ex) AUKEY[it.ex]=les.au; }
  for(const s of DLG) for(const t of s.turns){ AUKEY[t.a.zh]='dlg'; for(const u of t.u) AUKEY[u.zh]='dlg'; }
}

/* ---------- Âm thanh: giọng mẫu ---------- */
let actx=null; const ctx=()=>{ if(!actx) actx=new (window.AudioContext||window.webkitAudioContext)(); if(actx.state==='suspended') actx.resume().catch(()=>{}); return actx; };
const AUD={}, AUDP={}, BUF=new Map();
function audFile(k){ if(AUD[k]) return Promise.resolve(AUD[k]); if(!AUDP[k]) AUDP[k]=fetch('audio/'+k+'.json').then(r=>{ if(!r.ok) throw 0; return r.json(); }).then(j=>(AUD[k]=j)).catch(e=>{ delete AUDP[k]; throw e; }); return AUDP[k]; }
/* Giọng đọc Azure cho câu/từ chưa có file giọng mẫu: dùng key của người dùng, lưu cache trên máy */
const TTSC='luyennoi-tts-v1', TTSP=new Map();
async function ttsBuffer(text){
  text=String(text||'').trim(); if(!text||!/[\u3400-\u9fff]/.test(text)) return null;
  const key=location.origin+'/__tts/'+encodeURIComponent(text);
  let ab=null;
  try{ const c=await caches.open(TTSC); const hit=await c.match(key); if(hit) ab=await hit.arrayBuffer(); }catch(e){}
  if(!ab){ if(!azReady()) return null;
    if(!TTSP.has(text)) TTSP.set(text,(async()=>{
      const x=text.replace(/[<&>]/g,'');
      const r=await fetch(`https://${ST.az.region}.tts.speech.microsoft.com/cognitiveservices/v1`,{method:'POST',headers:{'Ocp-Apim-Subscription-Key':ST.az.key.trim(),'Content-Type':'application/ssml+xml','X-Microsoft-OutputFormat':'audio-24khz-48kbitrate-mono-mp3'},
        body:`<speak version='1.0' xml:lang='zh-CN'><voice name='zh-CN-XiaoxiaoNeural'><prosody rate='-10%'>${x}</prosody></voice></speak>`});
      if(!r.ok) throw new Error('tts '+r.status);
      const b=await r.arrayBuffer(); try{ const c=await caches.open(TTSC); await c.put(key,new Response(b.slice(0),{headers:{'Content-Type':'audio/mpeg'}})); }catch(e){} return b; })().finally(()=>TTSP.delete(text)));
    ab=await TTSP.get(text); }
  const buf=await ctx().decodeAudioData(ab.slice(0)); BUF.set(text,buf); return buf;
}
async function refBuffer(text){
  if(BUF.has(text)) return BUF.get(text);
  const k=AUKEY[text]; if(!k) return ttsBuffer(text).catch(()=>null); const j=await audFile(k); const b64=j[text]; if(!b64) return null;
  const bin=atob(b64), u=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) u[i]=bin.charCodeAt(i);
  const buf=await ctx().decodeAudioData(u.buffer); BUF.set(text,buf); return buf;
}
let playing=null;
function stopPlay(){ try{ if(playing) playing.stop(); }catch(e){} playing=null; }
async function playBuf(buf,rate){ stopPlay(); const c=ctx(), s=c.createBufferSource(); s.buffer=buf; s.playbackRate.value=rate||1; s.connect(c.destination); s.start(); playing=s; return new Promise(r=>s.onended=r); }
async function playRef(text){
  try{ const b=await refBuffer(text); if(b) return playBuf(b,ST.rate); }catch(e){}
  if('speechSynthesis' in window){ const v=speechSynthesis.getVoices().find(x=>/^zh/i.test(x.lang)); if(v){ const u=new SpeechSynthesisUtterance(text); u.lang='zh-CN'; u.voice=v; u.rate=.85; speechSynthesis.speak(u); return; } }
  toast(azReady()?'Chưa tạo được giọng đọc (kiểm tra mạng).':'Câu này chưa có giọng mẫu. Nhập key Azure trong Cài đặt để app tự đọc.');
}
async function to16k(buf){ // AudioBuffer → Float32 16 kHz mono
  const n=Math.ceil(buf.duration*16000), oc=new OfflineAudioContext(1,n,16000), s=oc.createBufferSource(); s.buffer=buf; s.connect(oc.destination); s.start(); const r=await oc.startRendering(); return r.getChannelData(0);
}

/* ---------- Ghi âm ---------- */
const REC={stream:null,src:null,node:null,chunks:[],on:false,t0:0,lvl:0};
async function micOpen(){
  if(REC.stream&&REC.stream.active) return true;
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){ toast('Trình duyệt này không cho dùng micro. Hãy mở bằng Chrome (Android) hoặc Safari (iPhone).',5000); return false; }
  try{ REC.stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true}}); return true; }
  catch(e){ toast('Chưa được phép dùng micro. Bấm biểu tượng ổ khóa cạnh địa chỉ trang → cho phép Micro, rồi thử lại.',6000); return false; }
}
function micClose(){ try{ if(REC.stream) REC.stream.getTracks().forEach(t=>t.stop()); }catch(e){} REC.stream=null; }
async function recStart(){
  if(!(await micOpen())) return false; const c=ctx(); stopPlay();
  REC.src=c.createMediaStreamSource(REC.stream); REC.node=c.createScriptProcessor(4096,1,1); REC.chunks=[]; REC.on=true; REC.t0=performance.now();
  REC.node.onaudioprocess=e=>{ if(!REC.on) return; const d=e.inputBuffer.getChannelData(0); REC.chunks.push(new Float32Array(d)); let s=0; for(let i=0;i<d.length;i+=8) s+=d[i]*d[i]; REC.lvl=Math.min(1,Math.sqrt(s/(d.length/8))*6); const b=$('#micb'); if(b) b.style.setProperty('--lv',REC.lvl.toFixed(2)); };
  REC.src.connect(REC.node); REC.node.connect(c.destination); return true;
}
async function recStop(){
  REC.on=false; try{ REC.src.disconnect(); REC.node.disconnect(); }catch(e){}
  const c=ctx(), n=REC.chunks.reduce((a,b)=>a+b.length,0); if(!n) return null;
  const buf=c.createBuffer(1,n,c.sampleRate); let o=0; for(const ch of REC.chunks){ buf.copyToChannel(ch,0,o); o+=ch.length; }
  let x=await to16k(buf);
  // cắt lặng hai đầu, chừa 0,25 s
  let a=0,b=x.length-1; const thr=0.02; const win=320;
  const rms=i=>{ let s=0; for(let k=i;k<Math.min(x.length,i+win);k++) s+=x[k]*x[k]; return Math.sqrt(s/win); };
  while(a<x.length-win&&rms(a)<thr) a+=win; while(b>win&&rms(b-win)<thr) b-=win;
  if(b-a<1600) return {x,buf,empty:true};
  x=x.slice(Math.max(0,a-4000),Math.min(x.length,b+4000));
  // chuẩn hóa mức
  let pk=0; for(const v of x) pk=Math.max(pk,Math.abs(v)); if(pk>0&&pk<0.5){ const g=0.6/pk; for(let i=0;i<x.length;i++) x[i]*=g; }
  const out=c.createBuffer(1,x.length,16000); out.copyToChannel(x,0); return {x,buf:out};
}
function toWav16(x){ const n=x.length, b=new ArrayBuffer(44+n*2), v=new DataView(b); const w=(o,s)=>{ for(let i=0;i<s.length;i++) v.setUint8(o+i,s.charCodeAt(i)); };
  w(0,'RIFF'); v.setUint32(4,36+n*2,true); w(8,'WAVE'); w(12,'fmt '); v.setUint32(16,16,true); v.setUint16(20,1,true); v.setUint16(22,1,true); v.setUint32(24,16000,true); v.setUint32(28,32000,true); v.setUint16(32,2,true); v.setUint16(34,16,true); w(36,'data'); v.setUint32(40,n*2,true);
  for(let i=0;i<n;i++){ const s=Math.max(-1,Math.min(1,x[i])); v.setInt16(44+i*2,s<0?s*0x8000:s*0x7fff,true); } return b; }

/* ---------- Azure Pronunciation Assessment ---------- */
const azReady=()=>!!(ST.az.key&&ST.az.region);
async function azRest(x,ref){
  const cfg={ReferenceText:ref||'',GradingSystem:'HundredMark',Granularity:'Phoneme',Dimension:'Comprehensive',EnableMiscue:!!ref,NBestPhonemeCount:5,PhonemeAlphabet:'SAPI'};
  const b64=btoa(unescape(encodeURIComponent(JSON.stringify(cfg))));
  const url=`https://${ST.az.region}.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1?language=zh-CN&format=detailed`;
  let r; try{ r=await fetch(url,{method:'POST',headers:{'Ocp-Apim-Subscription-Key':ST.az.key.trim(),'Content-Type':'audio/wav; codecs=audio/pcm; samplerate=16000','Pronunciation-Assessment':b64,'Accept':'application/json'},body:toWav16(x)}); }
  catch(e){ const er=new Error('Không kết nối được máy chủ Azure (mạng/tường lửa chặn?)'); er.net=true; throw er; }
  if(r.status===401||r.status===403) throw new Error('Key hoặc Region chưa đúng (HTTP '+r.status+'). Kiểm tra lại KEY 1 và Region = southeastasia.');
  if(r.status===429) throw new Error('Đã hết lượt miễn phí tạm thời (HTTP 429), thử lại sau ít phút.');
  if(!r.ok) throw new Error('Azure trả lỗi HTTP '+r.status);
  const j=await r.json(); if(j.RecognitionStatus&&j.RecognitionStatus!=='Success') return {nomatch:true}; return j;
}
async function azAssess(x,ref){ try{ return await azRest(x,ref); }catch(e){ if(e.net&&window.SpeechSDK) return azSdk(x,ref); throw e; } }
function azSdk(x,ref){
  return new Promise((resolve,reject)=>{
    const S=window.SpeechSDK; if(!S) return reject(new Error('SDK chưa tải xong'));
    const cfg=S.SpeechConfig.fromSubscription(ST.az.key.trim(),ST.az.region); cfg.speechRecognitionLanguage='zh-CN'; cfg.outputFormat=S.OutputFormat.Detailed;
    const fmt=S.AudioStreamFormat.getWaveFormatPCM(16000,16,1), push=S.AudioInputStream.createPushStream(fmt);
    push.write(toWav16(x).slice(44)); push.close();
    const rec=new S.SpeechRecognizer(cfg,S.AudioConfig.fromStreamInput(push));
    const pa=new S.PronunciationAssessmentConfig(ref||'',S.PronunciationAssessmentGradingSystem.HundredMark,S.PronunciationAssessmentGranularity.Phoneme,!!ref);
    try{ pa.nbestPhonemeCount=5; }catch(e){}
    pa.applyTo(rec);
    const to=setTimeout(()=>{ try{ rec.close(); }catch(e){} reject(new Error('timeout')); },25000);
    rec.recognizeOnceAsync(r=>{ clearTimeout(to); try{ rec.close(); }catch(e){}
      if(r.reason===S.ResultReason.Canceled){ const cd=S.CancellationDetails.fromResult(r); return reject(new Error(cd.errorDetails||'canceled')); }
      if(r.reason===S.ResultReason.NoMatch) return resolve({nomatch:true});
      let j=null; try{ j=JSON.parse(r.properties.getProperty(S.PropertyId.SpeechServiceResponse_JsonResult)); }catch(e){}
      resolve(j||{}); }, e=>{ clearTimeout(to); try{ rec.close(); }catch(_){} reject(new Error(String(e))); });
  });
}
// Đổi kết quả Azure thành từng chữ: {hz, acc, err, t0, t1, ph:[{p,acc,nb}]}
function azPerChar(j,target){
  const nb=j&&j.NBest&&j.NBest[0]; if(!nb) return null;
  const pa=nb.PronunciationAssessment||nb, out=[];
  for(const w of nb.Words||[]){
    const wp=w.PronunciationAssessment||w, cs=chars(w.Word), syl=w.Syllables||[], phs=w.Phonemes||[];
    const T=o=>o.Offset/1e7, D=o=>o.Duration/1e7;
    cs.forEach((hz,k)=>{
      const s=syl[k]; let t0,t1;
      if(s&&s.Offset!=null){ t0=T(s); t1=t0+D(s); } else if(w.Offset!=null){ const a=T(w), d=D(w)/Math.max(1,cs.length); t0=a+k*d; t1=t0+d; }
      const ph=phs.filter(p=>p.Offset!=null&&t0!=null?(T(p)>=t0-0.01&&T(p)<t1-0.005):false).map(p=>({p:p.Phoneme,acc:(p.PronunciationAssessment||p).AccuracyScore,nb:((p.PronunciationAssessment||p).NBestPhonemes||[]).map(x=>({p:x.Phoneme,s:x.Score}))}));
      out.push({hz,acc:s?(s.PronunciationAssessment||s).AccuracyScore:wp.AccuracyScore,err:wp.ErrorType||'None',t0,t1,ph,sy:s&&s.Syllable});
    });
  }
  // gióng theo câu đích (miscue có thể chèn/bỏ chữ)
  const tg=chars(target), res=[]; let i=0;
  for(const c of tg){
    let k=i; while(k<out.length&&out[k].hz!==c&&out[k].err==='Insertion') k++;
    if(k<out.length&&(out[k].hz===c||out[k].err==='Omission'||out[k].err==='Mispronunciation'||out[k].err==='None')){ res.push(Object.assign({},out[k],{hz:c})); i=k+1; }
    else res.push({hz:c,acc:0,err:'Omission',ph:[]});
  }
  return {chars:res,acc:pa.AccuracyScore,flu:pa.FluencyScore,comp:pa.CompletenessScore,pron:pa.PronScore,text:nb.Display||j.DisplayText||''};
}

/* ---------- Mẹo sửa cho người Việt ---------- */
const INI=['zh','ch','sh','b','p','m','f','d','t','n','l','g','k','h','j','q','x','r','z','c','s','y','w'];
const split=b=>{ for(const i of INI) if(b.startsWith(i)) return [i,b.slice(i.length)]; return ['',b]; };
const TIPI={zh:'zh: cong đầu lưỡi lên chạm vòm miệng phía sau lợi (uốn lưỡi), không bật hơi — khác "tr" tiếng Việt ở chỗ lưỡi cong nhiều hơn.',
 ch:'ch: uốn lưỡi như zh nhưng BẬT HƠI mạnh (để tay trước miệng thấy luồng hơi).',
 sh:'sh: uốn lưỡi, để hơi xì qua khe — như "s" miền Bắc nhưng lưỡi cong lên.',
 r:'r: uốn lưỡi như sh nhưng rung dây thanh, gần "r" nhẹ; không đọc thành "z" hay "l".',
 z:'z: đầu lưỡi chạm sau răng trên, đọc như "ch" tiếng Việt nhưng lưỡi phẳng ra trước, không bật hơi (ts).',
 c:'c: như z nhưng bật hơi mạnh (ts‘). Không đọc thành "x" hay "k".',
 s:'s: đầu lưỡi sau răng, lưỡi phẳng, như "x" tiếng Việt.',
 j:'j: mặt lưỡi chạm ngạc cứng, môi dẹt, không bật hơi — gần "ch" tiếng Việt nhưng lưỡi rộng hơn.',
 q:'q: như j nhưng bật hơi mạnh. Không đọc như "k" hay "c".',
 x:'x: mặt lưỡi gần ngạc cứng, môi dẹt, hơi xì nhẹ — mềm hơn "x" tiếng Việt.',
 p:'p: bật hơi mạnh (p‘). Tiếng Việt không có âm này ở đầu từ — đừng đọc thành "b".',
 t:'t: bật hơi mạnh như "th" tiếng Việt.',
 k:'k: bật hơi mạnh như "kh" nhưng ngắn và gọn, không xát.',
 b:'b: không bật hơi, không rung — gần "p" trong "pin" nhẹ; đừng đọc thành "b" Việt (có hơi ngậm).',
 d:'d: không bật hơi, như "t" tiếng Việt (không phải "đ").',
 g:'g: không bật hơi, như "c/k" tiếng Việt.',
 h:'h: xát ở cuống họng, mạnh hơn "h" tiếng Việt, gần "kh".',
 f:'f: răng trên chạm môi dưới như "ph".', n:'n: đầu lưỡi chạm lợi trên.', l:'l: đầu lưỡi chạm lợi, đừng lẫn với n.', m:'m: như "m".'};
const TIPF=f=>/ü|^u$/.test(f)?'ü: tròn môi như nói "u" nhưng lưỡi giữ vị trí "i".':/ng$/.test(f)?'-ng: kết thúc ở cuống lưỡi (như "ng" tiếng Việt), miệng mở, không khép môi.':/n$/.test(f)?'-n: kết thúc đầu lưỡi chạm lợi trên, đừng đọc thành -ng.':
 /^e$/.test(f)?'e: miệng hé, lưỡi lùi sau, gần "ơ" chuyển sang "ưa" — không đọc thành "e" Việt.':/^er$/.test(f)?'er: "ơ" rồi cong lưỡi lên.':/^i$/.test(f)?'i sau z/c/s/zh/ch/sh/r là âm "ư" ngắn, không phải "i".':/ian/.test(f)?'ian đọc gần "iên".':/ui/.test(f)?'ui đọc như "uây".':/iu/.test(f)?'iu đọc như "iêu".':/un/.test(f)?'un sau j/q/x/y là "uyn"; sau âm khác là "uân".':'';
const TIPT={1:'Thanh 1: giữ giọng CAO và BẰNG như đang hát một nốt dài; đừng để rơi xuống cuối.',2:'Thanh 2: đi từ giữa lên cao, như hỏi lại "hả?" hoặc dấu sắc kéo dài.',
 3:'Thanh 3: hạ giọng xuống thấp (gần dấu nặng nhưng kéo dài); đứng cuối câu thì hơi vòng lên.',4:'Thanh 4: rơi mạnh từ cao xuống thấp, dứt khoát như ra lệnh.',5:'Thanh nhẹ: đọc ngắn, nhẹ, không nhấn.'};
function tipsFor(item,tg){ // tg = {b,t:[...]}
  const out=[]; if(!tg) return out; const [ini,fin]=split(tg.b);
  const lowPh=(item.ph||[]).filter(p=>p.acc!=null&&p.acc<60);
  const phTxt=lowPh.map(p=>String(p.p||'').toLowerCase());
  const iniBad=ini&&phTxt.some(p=>p.replace(/[\s\d]/g,'')===ini), finBad=phTxt.some(p=>p.replace(/[\s\d]/g,'')===fin||(/\d/.test(p)&&p.replace(/[\s\d]/g,'')===fin));
  if(iniBad&&TIPI[ini]) out.push(TIPI[ini]);
  if(finBad&&TIPF(fin)) out.push(TIPF(fin));
  if(item.toneWrong&&tg.t[0]!==5) out.push(TIPT[tg.t[tg.t.length-1]]);
  if(!out.length&&item.acc!=null&&item.acc<60){ if(TIPI[ini]) out.push(TIPI[ini]); else if(TIPF(fin)) out.push(TIPF(fin)); if(tg.t[0]!==5) out.push(TIPT[tg.t[tg.t.length-1]]); }
  return out.slice(0,3);
}

/* ---------- So đường thanh điệu với giọng mẫu ---------- */
function toneCompare(userX,refX,tones,times){
  const ex=tones.map(t=>t.t[t.t.length-1]);
  const u=HZPitch.analyze(userX,ex,{times}), r=refX?HZPitch.analyze(refX,ex):null;
  return {u,r,notes:[]}; // luật tự kết luận sai thanh báo nhầm ~26% trên giọng chuẩn → chỉ dùng để vẽ
  if(!u.ok) return {u,r,notes:[]};
  const slope=s=>s&&s.chao?s.chao[4]-s.chao[0]:null, dip=s=>s&&s.chao?Math.min(...s.chao.slice(1,4))-Math.min(s.chao[0],s.chao[4]):null;
  const notes=u.syl.map((s,k)=>{ const t=ex[k]; if(t===5||!s.chao) return null; const sl=slope(s), rs=r&&r.ok?slope(r.syl[k]):null;
    if(t===4&&sl>-0.6) return {k,msg:'thanh 4 chưa rơi xuống'}; if(t===2&&sl<0.4) return {k,msg:'thanh 2 chưa đi lên'};
    if(t===1&&Math.abs(sl)>1.4) return {k,msg:sl>0?'thanh 1 đang bị lên giọng':'thanh 1 đang bị rơi giọng'};
    if(t===3&&sl>1.2&&k<ex.length-1) return {k,msg:'thanh 3 giữa câu nên hạ thấp, không vòng lên'};
    if(rs!=null&&Math.sign(rs)!==Math.sign(sl)&&Math.abs(rs-sl)>2) return {k,msg:'hướng giọng khác giọng mẫu'}; return null; }).filter(Boolean);
  return {u,r,notes};
}
function drawPitch(cv,cmp,n){
  const r=cv.getBoundingClientRect(), dpr=window.devicePixelRatio||1; cv.width=r.width*dpr; cv.height=r.height*dpr; const g=cv.getContext('2d'); g.scale(dpr,dpr);
  const W=r.width,H=r.height,pad=8,slot=(W-pad*2)/n, cs=getComputedStyle(document.documentElement);
  g.strokeStyle=cs.getPropertyValue('--line'); g.lineWidth=1; for(let k=1;k<n;k++){ g.beginPath(); g.moveTo(pad+k*slot,6); g.lineTo(pad+k*slot,H-6); g.stroke(); }
  const plot=(an,color,dash,w)=>{ if(!an||!an.ok) return; const fr=an.frames; g.strokeStyle=color; g.lineWidth=w; g.setLineDash(dash); g.lineJoin='round'; g.lineCap='round';
    an.syl.forEach((s,k)=>{ const sg=s.seg||an.segs[k]; if(!sg) return; const [a,b]=sg; const pts=[]; for(let i=a;i<=b;i++) if(fr[i]&&fr[i].f) pts.push([i,12*Math.log2(fr[i].f/an.base)]);
      if(pts.length<2) return; g.beginPath(); pts.forEach(([i,v],m)=>{ const x=pad+k*slot+slot*0.08+(i-a)/Math.max(1,b-a)*slot*0.84, y=H/2-v*(H/2-12)/7; m?g.lineTo(x,Math.max(4,Math.min(H-4,y))):g.moveTo(x,Math.max(4,Math.min(H-4,y))); }); g.stroke(); });
    g.setLineDash([]); };
  plot(cmp.r,cs.getPropertyValue('--ref'),[5,4],2.5); plot(cmp.u,cs.getPropertyValue('--seal'),[],3);
}

/* ---------- Thẻ luyện (dùng chung) ---------- */
let CUR=null; // {target:{zh,py,vi,t}, el, onDone, last}
function micUI(show){ const m=$('#mic'); m.hidden=!show; document.body.classList.toggle('has-mic',show); }
function micLabel(t){ const l=$('#micl'); if(l) l.textContent=t; }
function practiceHTML(tg,opt={}){
  const cs=chars(tg.zh), size=cs.length<=2?'big':cs.length>8?'sm':'';
  return `<div class="target"><div class="cells ${size}" id="cells">${cs.map((c,k)=>`<button class="cell" data-k="${k}"><span class="g">${esc(c)}</span><span class="s"></span></button>`).join('')}</div>
    ${opt.noText?'':`<div class="tpy">${esc(tg.py)}</div><div class="tvi">${esc(tg.vi)}</div>`}
    <div class="acts"><button class="btn sm" id="pref">${SPK} Nghe mẫu</button><button class="btn sm" id="pslow">Nghe chậm</button><button class="btn sm" id="pme" hidden>${ME} Nghe lại tôi</button></div></div>
    <div id="pres"></div>`;
}
function bindPractice(root,tg,onDone){
  CUR={tg,root,onDone,last:null,sel:null};
  root.querySelector('#pref').onclick=()=>playRef(tg.zh);
  root.querySelector('#pslow').onclick=async()=>{ const b=await refBuffer(tg.zh).catch(()=>null); if(b) playBuf(b,0.75); else playRef(tg.zh); };
  root.querySelector('#pme').onclick=()=>{ if(CUR.last&&CUR.last.buf) playBuf(CUR.last.buf,1); };
  root.querySelector('#cells').onclick=e=>{ const c=e.target.closest('.cell'); if(!c||!CUR.last) return; const k=+c.dataset.k; CUR.sel=CUR.sel===k?null:k; renderDetail(); };
  micUI(true); micLabel(azReady()?'Giữ nút đỏ để nói, thả ra để chấm':'Giữ nút đỏ để nói, thả ra để chấm (chưa có key Azure: chỉ so đường thanh điệu)');
}
async function assess(rec){
  const tg=CUR.tg, res=CUR.root.querySelector('#pres'), refX=await refBuffer(tg.zh).then(b=>b?to16k(b):null).catch(()=>null);
  res.innerHTML=`<div class="res"><div class="muted small"><span class="spin"></span> Đang chấm…</div></div>`;
  let az=null, err=null;
  if(azReady()){ try{ const j=await azAssess(rec.x,tg.zh); az=j.nomatch?{nomatch:true}:azPerChar(j,tg.zh); }catch(e){ err=e.message||String(e); } }
  const times=az&&az.chars&&az.chars.every(c=>c.t0!=null)?az.chars.map(c=>[c.t0,c.t1]):null;
  const cmp=toneCompare(rec.x,refX,tg.t,times);
  const per=chars(tg.zh).map((hz,k)=>{ const a=az&&az.chars?az.chars[k]:null, note=cmp.notes.find(n=>n.k===k);
    const it={hz,acc:a?a.acc:null,err:a?a.err:null,ph:a?a.ph:[],toneWrong:!!note,toneNote:note&&note.msg};
    return it; });
  const overall=az&&az.pron!=null?Math.round(az.pron):null;
  CUR.last={rec,az,cmp,per,overall,err,buf:rec.buf};
  renderResult();
  logAttempt(tg,CUR.last);
  if(CUR.onDone) CUR.onDone(CUR.last);
}
function renderResult(){
  const L=CUR.last, tg=CUR.tg, res=CUR.root.querySelector('#pres');
  CUR.root.querySelector('#pme').hidden=false;
  CUR.root.querySelectorAll('.cell').forEach((c,k)=>{ const p=L.per[k]; c.classList.remove('ok','mid','bad','miss');
    const v=p.err==='Omission'?null:p.acc; const cl=p.err==='Omission'?'miss':v==null?'':v>=80?'ok':v>=60?'mid':'bad'; if(cl) c.classList.add(cl);
    const py=tg.t[k]; c.querySelector('.s').textContent=p.err==='Omission'?'thiếu':v==null?'':Math.round(v); c.setAttribute('aria-pressed',CUR.sel===k); });
  if(L.rec.empty){ res.innerHTML='<div class="res"><div>Máy chưa nghe thấy tiếng. Giữ nút đỏ, nói to và rõ, rồi mới thả ra.</div></div>'; return; }
  const az=L.az, bars=az&&!az.nomatch?[['Chính xác',az.acc],['Trôi chảy',az.flu],['Đầy đủ',az.comp]]:[];
  const worst=L.per.map((p,k)=>({p,k})).filter(o=>o.p.acc!=null&&(o.p.acc<70||o.p.toneWrong)).sort((a,b)=>(a.p.acc||0)-(b.p.acc||0)).slice(0,2);
  const tips=[]; worst.forEach(o=>tipsFor(o.p,tg.t[o.k]).forEach(t=>{ if(!tips.includes(t)) tips.push(`<b class="han">${esc(o.p.hz)}</b> — ${t}`); }));
  res.innerHTML=`<div class="res">
    <div class="score"><div class="ring" style="--v:${L.overall||0};--c:var(--${L.overall>=80?'jade':L.overall>=60?'warn':'bad'})">${L.overall==null?'—':L.overall}</div>
      <div class="bars">${bars.map(([l,v])=>`<span>${l}</span><span class="bar"><i style="width:${v||0}%"></i></span><b>${v==null?'—':Math.round(v)}</b>`).join('')||`<span class="muted small" style="grid-column:1/-1">${L.err?'Azure lỗi: '+esc(L.err)+' — đang dùng chấm thanh điệu trên máy.':'Chưa có key Azure nên chưa chấm điểm. Xem đường giọng của anh so với giọng mẫu bên dưới; thêm key ở tab Cài đặt để chấm từng âm.'}</span>`}</div></div>
    ${az&&az.text?`<div class="heard">Máy nghe được: <b>${esc(az.text)}</b></div>`:''}
    ${az&&az.nomatch?'<div class="heard">Azure không nhận ra câu nào — nói to, rõ và sát micro hơn.</div>':''}
    ${tips.length?`<div class="tips">${tips.map(t=>`<div>${t}</div>`).join('')}</div>`:L.overall>=85?'<div class="tips"><div>Tốt lắm! Thử đọc nhanh và liền mạch hơn như người bản ngữ.</div></div>':''}
    ${L.cmp.notes.length?`<div class="note">Thanh điệu (đo trên máy, tham khảo): ${L.cmp.notes.map(n=>`<b class="han">${esc(L.per[n.k].hz)}</b> ${esc(n.msg)}`).join(' · ')}</div>`:''}
    <div><div class="legend"><span><i style="background:var(--ref)"></i>Giọng mẫu</span><span><i style="background:var(--seal)"></i>Giọng anh</span><span>Đường giọng: lên/xuống phải cùng hướng với mẫu</span></div>
      <div class="fig"><canvas id="pcv"></canvas></div></div>
    <div id="pdet"></div>
    <div class="acts"><button class="btn sm" id="pagain">↻ Đọc lại</button></div></div>`;
  const cv=res.querySelector('#pcv'); requestAnimationFrame(()=>drawPitch(cv,L.cmp,L.per.length));
  res.querySelector('#pagain').onclick=()=>{ res.innerHTML=''; CUR.root.querySelectorAll('.cell').forEach(c=>{ c.className='cell'; c.querySelector('.s').textContent=''; }); toast('Giữ nút đỏ và đọc lại.'); };
  renderDetail();
}
function renderDetail(){
  const d=CUR.root.querySelector('#pdet'); if(!d) return; CUR.root.querySelectorAll('.cell').forEach((c,k)=>c.setAttribute('aria-pressed',CUR.sel===k));
  if(CUR.sel==null){ d.innerHTML=''; return; }
  const k=CUR.sel, p=CUR.last.per[k], t=CUR.tg.t[k], tips=tipsFor(Object.assign({},p,{acc:p.acc==null?50:p.acc}),t);
  d.innerHTML=`<div class="detail"><div><b class="han" style="font-size:1.4rem">${esc(p.hz)}</b> · ${esc(t.b)} thanh ${t.t.join(' hoặc ')} · ${p.err==='Omission'?'<b class="lo">bỏ sót</b>':p.acc==null?'':'điểm <b class="'+scCls(p.acc)+'">'+Math.round(p.acc)+'</b>'}${p.toneNote?' · '+esc(p.toneNote):''}</div>
    ${p.ph&&p.ph.length?`<div class="ph">${p.ph.map(x=>`<span>${esc(x.p)} <b class="${scCls(x.acc)}">${x.acc==null?'':Math.round(x.acc)}</b>${x.nb&&x.nb[0]&&x.nb[0].p!==x.p&&x.acc<60?' → nghe giống '+esc(x.nb[0].p):''}</span>`).join('')}</div>`:''}
    ${tips.map(x=>`<div>${x}</div>`).join('')}
    <div class="acts" style="justify-content:flex-start"><button class="btn sm" id="pone">${SPK} Nghe mẫu chữ này</button></div></div>`;
  d.querySelector('#pone').onclick=()=>playRef(p.hz);
}
function logAttempt(tg,L){
  if(L.rec.empty||L.overall==null) return;
  ST.hist.push({t:Date.now(),zh:tg.zh,s:L.overall,a:L.az&&L.az.acc!=null?Math.round(L.az.acc):null,az:!!(L.az&&!L.az.nomatch)});
  if(ST.hist.length>2000) ST.hist=ST.hist.slice(-2000);
  L.per.forEach((p,k)=>{ const t=tg.t[k]; if(!t) return; const bad=(p.acc!=null&&p.acc<60)||p.toneWrong; const key=t.b+t.t[t.t.length-1];
    const w=ST.weak[key]||(ST.weak[key]={n:0,bad:0,hz:p.hz}); w.n++; if(bad) w.bad++; });
  ST.done[tg.zh]=Math.max(ST.done[tg.zh]||0,L.overall); save();
}
// nút micro: giữ để nói (hoặc chạm 1 lần để bắt đầu, chạm lần nữa để dừng)
{ const b=$('#micb'); let down=0, toggle=false, busy=false;
  const start=async()=>{ if(busy||REC.on) return; const ok=await recStart(); if(!ok) return; b.classList.add('on'); micLabel('Đang nghe… thả ra để chấm'); };
  const stop=async()=>{ if(!REC.on) return; b.classList.remove('on'); busy=true; b.disabled=true; micLabel('Đang xử lý…');
    const rec=await recStop(); b.disabled=false; busy=false; micLabel('Giữ nút đỏ để nói, thả ra để chấm');
    if(rec&&CUR) assess(rec); };
  b.addEventListener('pointerdown',e=>{ e.preventDefault(); if(!CUR) return; if(toggle&&REC.on){ toggle=false; stop(); return; } down=performance.now(); start(); });
  b.addEventListener('pointerup',()=>{ if(!REC.on&&!down) return; if(performance.now()-down<350&&!toggle){ toggle=true; micLabel('Đang nghe… chạm lần nữa để chấm'); down=0; return; } down=0; if(!toggle) stop(); });
  b.addEventListener('pointercancel',()=>{ if(!toggle) stop(); });
  b.addEventListener('contextmenu',e=>e.preventDefault());
  document.addEventListener('keydown',e=>{ if(e.code==='Space'&&CUR&&!e.target.matches('input,select,textarea')){ e.preventDefault(); if(!REC.on) start(); } });
  document.addEventListener('keyup',e=>{ if(e.code==='Space'&&CUR&&REC.on){ e.preventDefault(); stop(); } });
  setInterval(()=>{ if(REC.on&&performance.now()-REC.t0>15000){ toggle=false; stop(); } },500);
}

/* ---------- Màn hình ---------- */
let view=['hoi-thoai','luyen','on-tu','tu-dien','viet','tien-bo','cai-dat'].includes(location.hash.slice(1))?location.hash.slice(1):'hoi-thoai', SUB=null;
function go(v,sub){ view=v; SUB=sub||null; CUR=null; micUI(false); stopPlay(); try{ history.replaceState(null,'','#'+v); }catch(e){} render(); window.scrollTo(0,0); }
document.querySelectorAll('nav.tabs button').forEach(b=>b.onclick=()=>go(b.dataset.v));
function render(){
  document.querySelectorAll('nav.tabs button').forEach(b=>b.setAttribute('aria-selected',b.dataset.v===view));
  const azb=$('#azb'); azb.textContent=ST.az.ok?'Chấm Azure':'Chấm cơ bản'; azb.classList.toggle('on',!!ST.az.ok);
  if(!HSK){ V.innerHTML='<p class="muted"><span class="spin"></span> Đang tải dữ liệu…</p>'; return; }
  if(view==='hoi-thoai') return SUB?renderChat():renderScenarios();
  if(view==='luyen') return SUB&&SUB.topic?renderTopic():SUB&&SUB.gram?renderGrammar():SUB&&SUB.ptest?renderPTest():SUB&&SUB.item!=null?renderDrill():SUB&&SUB.lesson?renderLesson():renderLessons();
  if(view==='on-tu') return renderSRS();
  if(view==='tu-dien') return renderDict();
  if(view==='viet') return renderWrite();
  if(view==='tien-bo') return renderProgress();
  return renderSettings();
}
/* Hội thoại */
const KIND={s:'Đơn giản',n:'Tự nhiên',p:'Phong cách của anh'};
function renderScenarios(){
  V.innerHTML=`<h2>Hội thoại theo tình huống</h2><p class="muted small">Đối phương nói trước. Anh chọn một trong 3 câu trả lời (đơn giản, tự nhiên, hoặc theo phong cách của anh), giữ micro và nói. Máy chấm từng chữ rồi đi tiếp.</p>
  ${ST.az.ok?'':'<div class="tip" style="margin:10px 0">Chưa có key Azure nên chưa chấm điểm, chỉ so đường thanh điệu. <a href="#cai-dat" id="gs">Thêm key miễn phí</a> để chấm từng âm như ELSA.</div>'}
  <div class="scn">${DLG.map(s=>{ const best=s.turns.flatMap(t=>t.u.map(u=>ST.done[u.zh]||0)).filter(Boolean); return `<button data-s="${s.id}"><strong>${esc(s.title)}</strong><span>${esc(s.who)}</span>${best.length?`<em>Đã luyện ${best.length} câu · TB ${Math.round(best.reduce((a,b)=>a+b,0)/best.length)}</em>`:''}</button>`; }).join('')}</div>
  ${DLG.length?'':'<p class="muted">Chưa có kịch bản.</p>'}`;
  V.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>go('hoi-thoai',{s:DLG.find(s=>s.id===b.dataset.s),i:0,log:[],pick:null}));
  const gs=$('#gs'); if(gs) gs.onclick=e=>{ e.preventDefault(); go('cai-dat'); };
}
function renderChat(){
  const S=SUB, sc=S.s, T=sc.turns, i=S.i;
  const hist=S.log.map(l=>`<div class="msg ai"><span class="who">${esc(sc.who.split(',')[0])}</span><div class="zh">${esc(l.a.zh)}</div><div class="vil">${esc(l.a.vi)}</div></div>
     ${l.u?`<div class="msg me"><span class="who">Anh · ${KIND[l.u.k]||''} · ${l.s==null?'—':l.s} điểm</span><div class="zh">${esc(l.u.zh)}</div></div>`:''}`).join('');
  const t=T[i], last=i===T.length-1;
  if(!t){ return renderSummary(); }
  V.innerHTML=`<div class="row" style="justify-content:space-between"><div><h2>${esc(sc.title)}</h2><div class="muted small">${esc(sc.who)} · lượt ${i+1}/${T.length}</div></div><button class="btn sm" id="back">← Tình huống khác</button></div>
   ${sc.words.length?`<div class="note" style="margin:8px 0">Từ mới: ${sc.words.map(w=>`<b class="han">${esc(w.hz)}</b> ${esc(w.py)} – ${esc(w.vi)}`).join(' · ')}</div>`:''}
   <div class="chat">${hist}
    <div class="msg ai"><span class="who">${esc(sc.who.split(',')[0])}</span><div class="line"><button class="spk" id="ai">${SPK}</button><div><div class="zh">${esc(t.a.zh)}</div><div class="pyl">${esc(t.a.py)}</div><div class="vil">${esc(t.a.vi)}</div></div></div></div>
    ${last?`<div class="acts"><button class="btn pri" id="fin">Kết thúc &amp; xem tổng kết</button></div>`:`
    ${S.pick==null?`<h3>Anh trả lời thế nào?</h3><div class="opts">${t.u.map((u,k)=>`<button class="opt" data-k="${k}"><div style="flex:1"><div class="k">${KIND[u.k]||''}</div><div class="zh">${esc(u.zh)}</div><div class="pyl">${esc(u.py)}</div><div class="vil">${esc(u.vi)}</div><div class="why">${esc(u.why)}</div></div></button>`).join('')}</div>${t.tip?`<div class="tip" style="margin-top:8px">💡 ${esc(t.tip)}</div>`:''}`
    :`<div class="card" id="prac">${practiceHTML(t.u[S.pick])}<div class="acts" style="margin-top:10px"><button class="btn sm" id="other">Chọn câu khác</button><button class="btn pri" id="next">Tiếp tục →</button></div></div>`}`}
   </div>`;
  $('#back').onclick=()=>go('hoi-thoai');
  $('#ai').onclick=()=>playRef(t.a.zh);
  if(!S.played){ S.played=true; playRef(t.a.zh); }
  V.querySelectorAll('.opt').forEach(b=>b.onclick=()=>{ S.pick=+b.dataset.k; S.score=null; renderChat(); });
  const fin=$('#fin'); if(fin) fin.onclick=()=>{ S.log.push({a:t.a}); S.i++; renderChat(); };
  if(S.pick!=null){ const u=t.u[S.pick]; bindPractice($('#prac'),u,L=>{ S.score=L.overall; });
    $('#other').onclick=()=>{ S.pick=null; CUR=null; micUI(false); renderChat(); };
    $('#next').onclick=()=>{ S.log.push({a:t.a,u,s:S.score}); S.i++; S.pick=null; S.played=false; CUR=null; micUI(false); renderChat(); window.scrollTo(0,document.body.scrollHeight); };
    $('#prac').scrollIntoView({block:'nearest'}); }
}
function renderSummary(){
  const S=SUB, sc=S.s, said=S.log.filter(l=>l.u), sco=said.map(l=>l.s).filter(v=>v!=null), avg=sco.length?Math.round(sco.reduce((a,b)=>a+b,0)/sco.length):null;
  micUI(false); CUR=null;
  V.innerHTML=`<h2>Tổng kết: ${esc(sc.title)}</h2>
   <div class="score card" style="margin:10px 0"><div class="ring" style="--v:${avg||0};--c:var(--${avg>=80?'jade':avg>=60?'warn':'bad'})">${avg==null?'—':avg}</div><div><b>${said.length} câu đã nói</b><div class="muted small">${avg==null?'':avg>=85?'Rất tốt — thử phương án "Phong cách của anh" ở lượt sau.':avg>=70?'Khá — luyện lại các câu dưới 70 điểm.':'Cần luyện thêm — dùng tab Luyện từ & câu cho các âm yếu.'}</div></div></div>
   <div class="list">${said.map(l=>`<div class="item"><div><div class="z">${esc(l.u.zh)}</div><div class="p">${esc(l.u.py)}</div></div><span class="sc ${scCls(l.s)}">${l.s==null?'—':l.s}</span></div>`).join('')}</div>
   <div class="acts" style="margin-top:14px"><button class="btn" id="again">Làm lại tình huống</button><button class="btn" id="copy">Chép tóm tắt gửi Claude</button><button class="btn pri" id="home">Tình huống khác</button></div>`;
  $('#again').onclick=()=>go('hoi-thoai',{s:sc,i:0,log:[],pick:null});
  $('#home').onclick=()=>go('hoi-thoai');
  $('#copy').onclick=()=>copyText(`Tôi vừa luyện nói tiếng Trung tình huống "${sc.title}" (HSK ${ST.prof.lv}). Điểm từng câu:\n`+said.map(l=>`- ${l.u.zh} (${l.u.py}): ${l.s??'—'}`).join('\n')+`\nÂm hay sai: ${weakList(6).map(w=>w.key).join(', ')||'chưa đủ dữ liệu'}.\nHãy nhận xét và cho tôi bài luyện tiếp theo.`);
}
/* Luyện từ & câu */
function renderLesson(){
  const les=SUB.lesson, rows=[]; les.items.forEach((it,i)=>{ rows.push({i,kind:'w',zh:it.hz,py:it.py,vi:it.vi,t:it.tw,ex:it.ex,exp:it.exp,exv:it.exv}); if(it.ex) rows.push({i,kind:'e',zh:it.ex,py:it.exp,vi:it.exv,t:it.te}); });
  SUB.rows=rows;
  V.innerHTML=`<div class="row" style="justify-content:space-between"><h2>Bài ${les.k} · ${esc(les.title)}</h2><button class="btn sm" id="back">← Danh sách bài</button></div>
   <div class="acts" style="justify-content:flex-start;margin:8px 0"><button class="btn pri" id="start">Luyện lần lượt từ đầu</button></div>
   <div class="list">${rows.map((r,k)=>{ const s=ST.done[r.zh]; return `<button class="item" data-r="${k}"><div><div class="z">${esc(r.zh)}</div><div class="p">${esc(r.py)}</div><div class="v">${esc(r.vi)}</div></div><span class="sc ${scCls(s)}">${s==null?'':s}</span></button>`; }).join('')}</div>`;
  $('#back').onclick=()=>go('luyen');
  $('#start').onclick=()=>{ SUB.item=0; render(); };
  V.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>{ SUB.item=+b.dataset.r; render(); });
}
function renderDrill(){
  const r=SUB.rows[SUB.item], n=SUB.rows.length;
  V.innerHTML=`<div class="row" style="justify-content:space-between"><div class="muted small">Bài ${SUB.lesson.k} · ${SUB.item+1}/${n} · ${r.kind==='w'?'Từ':'Câu ví dụ'}</div><button class="btn sm" id="back">← Bài học</button></div>
   <div class="card" id="prac" style="margin-top:8px">${practiceHTML(r)}</div>
   ${r.kind==='w'?`<div class="card" style="margin-top:8px">${studyHTML(r.zh,r.ex?{zh:r.ex,exp:r.exp,exv:r.exv}:null)}<div class="row" style="justify-content:center;flex-wrap:wrap;margin-top:12px"><button class="btn sm" data-wr="${esc(r.zh)}">🖌 Luyện viết chữ này</button>${r.ex?`<button class="btn sm" data-ws="${esc(r.ex)}">🖌 Viết câu ví dụ</button>`:''}</div></div>`:''}
   <div class="acts" style="margin-top:10px"><button class="btn" id="prev" ${SUB.item?'':'disabled'}>← Trước</button><button class="btn pri" id="next">${SUB.item<n-1?'Tiếp →':'Xong bài'}</button></div>`;
  $('#back').onclick=()=>{ SUB.item=null; CUR=null; micUI(false); render(); };
  $('#prev').onclick=()=>{ SUB.item--; render(); };
  $('#next').onclick=()=>{ if(SUB.item<n-1){ SUB.item++; render(); } else { SUB.item=null; CUR=null; micUI(false); render(); toast('Đã xong bài!'); } };
  bindPractice($('#prac'),r); playRef(r.zh);
  if(r.kind==='w'){ bindStudy(r.zh,r.ex?{zh:r.ex}:null); ensureWD(()=>{ if(view==='luyen'&&SUB&&SUB.item!=null) render(); }); }
}
/* ---------- Lộ trình HSK theo bài + bài kiểm tra (theo Sổ Từ HSK) ---------- */
const PKEY='luyennoi-path-v1', PASS=.9;
const shuf2=a=>{ a=a.slice(); for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; };
let PT={passed:{}}; try{ PT=Object.assign(PT,JSON.parse(localStorage.getItem(PKEY)||'null')||{}); }catch(e){}
function pSave(){ try{ localStorage.setItem(PKEY,JSON.stringify(PT)); }catch(e){} markDirty(); }
let PATH=[], PREAD={}, WBH=null, NOF={};
function setupPath(j){
  PATH=j.L; PREAD=j.R; const cnt={};
  PATH.forEach(L=>{ cnt[L.lv]=(cnt[L.lv]||0)+1; L.k=cnt[L.lv]; L.w.forEach(h=>NOF[h]=L.n); });
}
function pIdx(n){ return PATH.findIndex(x=>x.n===n); }
function pUnlocked(n){ const i=pIdx(n); if(i<0) return false; const L=PATH[i]; if(L.k===1) return L.lv===1||!!PT.passed['f'+(L.lv-1)]; return !!PT.passed[PATH[i-1].n]; }
function pFinalUnlocked(lv){ return PATH.filter(x=>x.lv===lv).every(x=>PT.passed[x.n]); }
function wordsByHz(){ if(!WBH){ WBH={}; allWords().forEach(w=>{ if(!WBH[w.hz]) WBH[w.hz]=w; }); } return WBH; }
function hskLessonFor(L){ const G=HSK.find(x=>x.lv===L.lv); return G.lessons.find(x=>x.title===L.t)||G.lessons[L.k-1]; }
function rd(x){ // đọc một câu đọc hiểu thành câu hỏi
  const t=x[0];
  if(t==='F'){ const o=x[2].split('/'), ans=o[+x[3]], so=shuf2(o); return {sec:'read',type:'F',title:'Chọn từ điền vào chỗ trống',text:x[1],opts:so.map(v=>({t:v,han:true})),correct:so.indexOf(ans),answerText:ans,explain:x[4]}; }
  if(t==='T'){ return {sec:'read',type:'T',title:'Đọc và phán đoán đúng hay sai',passage:x[1],text:x[2],opts:[{t:'Đúng'},{t:'Sai'}],correct:x[3]==='1'?0:1,answerText:x[3]==='1'?'Đúng':'Sai',explain:x[4]}; }
  const o=x[3].split('/'), ans=o[+x[4]], so=shuf2(o);
  return {sec:'read',type:'R',title:'Đọc hiểu: chọn câu trả lời đúng',passage:x[1],text:x[2],opts:so.map(v=>({t:v,han:/[一-鿿]/.test(v)})),correct:so.indexOf(ans),answerText:ans,explain:x[5]};
}
function vq(w,pool,sec){
  const types=['hz2vi','vi2hz','py2hz']; const type=types[Math.floor(Math.random()*types.length)];
  const dis=[]; for(const x of shuf2(pool.filter(v=>v.hz!==w.hz&&v.vi!==w.vi))){ if(dis.length===3) break; if(!dis.some(y=>y.vi===x.vi||y.hz===x.hz||y.py===x.py)) dis.push(x); }
  const opts=shuf2([w,...dis]), han=type!=='hz2vi';
  const title={hz2vi:'Chữ này nghĩa là gì?',vi2hz:'Chọn chữ Hán đúng',py2hz:'Pinyin này là chữ nào?'}[type];
  return {sec,type,w,title,opts:opts.map(o=>({t:han?o.hz:o.vi,han})),correct:opts.indexOf(w),answerText:han?w.hz:w.vi,explain:`${w.hz} · ${w.py} · ${w.vi}`};
}
function buildTest(id){
  const pool=wordsByHz(); let qs=[], name, key, lv;
  if(String(id)[0]==='f'){
    lv=+String(id).slice(1); key=id; name='Thi thử HSK '+lv;
    const lw=PATH.filter(x=>x.lv===lv).flatMap(x=>x.w).map(h=>pool[h]).filter(Boolean);
    const all=Object.values(pool).filter(w=>w.lv===lv);
    qs=shuf2(lw).slice(0,40).map(w=>vq(w,all,'vocab'));
    const rs=PATH.filter(x=>x.lv===lv).flatMap(x=>(PREAD[x.n]||[]));
    qs=qs.concat(shuf2(rs).slice(0,10).map(rd));
    qs=qs.concat(shuf2(PATH.filter(x=>x.lv===lv).flatMap(x=>(GRAM[x.n]&&GRAM[x.n].q)||[])).slice(0,8).map(gq));
  } else {
    const n=+id, L=PATH.find(x=>x.n===n); lv=L.lv; key=n; name=`HSK ${L.lv} · Bài ${L.k} · ${L.t}`;
    const cur=L.w.map(h=>pool[h]).filter(Boolean), prev=PATH.slice(0,pIdx(n)).flatMap(x=>x.w).map(h=>pool[h]).filter(Boolean);
    const all=Object.values(pool).filter(w=>w.lv===lv);
    qs=shuf2(cur).map(w=>vq(w,all,'vocab'));
    const rv=Math.min(prev.length,Math.max(4,Math.ceil(cur.length*.4)));
    const weak=prev.map(w=>({w,s:(SR.c[w.hz]&&SR.c[w.hz].q==='review'?Math.min(5,SR.c[w.hz].iv)/5:0)+Math.random()*.6})).sort((a,b)=>a.s-b.s).slice(0,rv).map(x=>x.w);
    qs=qs.concat(shuf2(weak).map(w=>vq(w,all,'review')));
    qs=qs.concat((PREAD[n]||[]).map(rd));
    qs=qs.concat(shuf2((GRAM[n]&&GRAM[n].q)||[]).slice(0,3).map(gq));
  }
  return {id,key,name,qs,i:0,ans:[],done:false,pass:false,score:0};
}
function startPathTest(id){ SUB={ptest:buildTest(id)}; render(); window.scrollTo(0,0); }
function speakHz(h){ playRef(h); }
function renderPTest(){
  const T=SUB.ptest, N=T.qs.length;
  if(T.done) return renderPResult();
  const q=T.qs[T.i];
  let prompt='';
  if(q.sec==='vocab'||q.sec==='review'){ const w=q.w; prompt = q.type==='hz2vi'?`<div style="font-family:'Noto Serif SC',serif;font-size:4.5rem;line-height:1.1">${esc(w.hz)}</div>`:q.type==='vi2hz'?`<div style="font-size:1.6rem;font-weight:600">${esc(w.vi)}</div>`:`<div style="font-size:2rem;color:var(--jade);font-weight:600">${esc(w.py)}</div>`; }
  else if(q.type==='F'||q.type==='G') prompt=`<div style="font-family:'Noto Serif SC',serif;font-size:1.3rem;line-height:1.8">${esc(q.text).replace('＿＿','<span style="display:inline-block;min-width:3em;border-bottom:2px solid var(--seal)"></span>')}</div>`;
  else prompt=`<div style="font-family:'Noto Serif SC',serif;font-size:1.1rem;line-height:1.8;background:var(--sunk);border-radius:10px;padding:10px">${esc(q.passage)}</div><div style="font-family:'Noto Serif SC',serif;font-size:1.25rem;margin-top:8px">${q.type==='T'?'★ ':''}${esc(q.text)}</div>`;
  const secName={vocab:'Từ vựng của bài',review:'Ôn từ bài trước',read:'Đọc hiểu',gram:'Ngữ pháp'}[q.sec];
  V.innerHTML=`<div class="row" style="justify-content:space-between"><div class="small muted">${esc(T.name)} · ${T.i+1}/${N}</div><button class="btn sm" id="pquit">Thoát</button></div>
   <div style="height:6px;border-radius:99px;background:var(--line);overflow:hidden;margin:8px 0"><i style="display:block;height:100%;width:${T.i/N*100}%;background:var(--jade)"></i></div>
   <div class="card" style="text-align:center;padding:20px 14px"><span class="small muted">${secName}</span><h3 style="margin:6px 0 10px;text-transform:none;letter-spacing:0;color:var(--ink);font-size:1rem">${q.title}</h3>${prompt}
     ${q.type==='py2hz'||q.type==='hz2vi'?'':''}</div>
   <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px">${q.opts.map((o,i)=>`<button class="btn" data-i="${i}" style="${o.han?"font-family:'Noto Serif SC',serif;font-size:1.3rem":''}"><small style="opacity:.6;margin-right:6px">${i+1}</small>${esc(o.t)}</button>`).join('')}</div>
   <p class="muted small" style="margin-top:8px">Cần từ 90% để qua bài. Bấm phím <b>1</b>–<b>4</b> để chọn đáp án.</p>`;
  $('#pquit').onclick=()=>{ SUB=null; render(); };
  V.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{ T.ans[T.i]=+b.dataset.i; T.i++; if(T.i>=N) finishPTest(); renderPTest(); });
}
function finishPTest(){
  const T=SUB.ptest; T.done=true; let ok=0; const wrong=[];
  T.qs.forEach((q,k)=>{ if(T.ans[k]===q.correct) ok++; else if(q.w) wrong.push(q.w); });
  T.score=ok/T.qs.length; T.pass=T.score>=PASS;
  const now=Date.now();
  wrong.forEach(w=>{ const c=SR.c[w.hz]; if(!c) return; SR.c[w.hz]={...c, q:c.q==='review'?'relearn':c.q, due:now}; });
  if(T.pass){ const p=PT.passed[T.key]; PT.passed[T.key]={best:Math.max(T.score,p?p.best:0),date:Date.now()}; }
  pSave(); srsSave(); T.wrong=wrong.length;
}
function nextTestOf(id){
  if(String(id)[0]==='f'){ const lv=+String(id).slice(1); const nx=PATH.find(x=>x.lv===lv+1&&x.k===1); return nx?{id:nx.n,name:`Bài 1 · ${nx.t} (HSK ${nx.lv})`}:null; }
  const n=+id, L=PATH.find(x=>x.n===n); if(!L) return null;
  const nx0=PATH[pIdx(n)+1], nx=nx0&&nx0.lv===L.lv?nx0:null;
  if(nx) return {id:nx.n,name:`Bài ${nx.k} · ${nx.t}`};
  return {id:'f'+L.lv,name:`Thi thử HSK ${L.lv}`};
}
function renderPResult(){
  const T=SUB.ptest, N=T.qs.length, need=Math.ceil(PASS*N), ok=T.qs.filter((q,k)=>T.ans[k]===q.correct).length;
  const nx=T.pass?nextTestOf(T.id):null;
  const grp=(sec,lbl)=>{ const a=T.qs.map((q,k)=>q).filter(q=>q.sec===sec); if(!a.length) return ''; const c=a.filter(q=>T.ans[T.qs.indexOf(q)]===q.correct).length; return `<span>${lbl}: <b>${c}/${a.length}</b></span>`; };
  const wrong=T.qs.map((q,k)=>({q,a:T.ans[k],k})).filter(x=>x.a!==x.q.correct);
  const reason=q=>{
    if(q.sec==='read'||q.sec==='gram') return esc(q.explain||'');
    const w=q.w; const ex=w.ex?`<div class="small" style="margin-top:4px">Ví dụ: <span style="font-family:'Noto Serif SC',serif">${esc(w.ex)}</span> <span class="muted">${esc(w.exv||'')}</span></div>`:'';
    return `<div class="small muted">${esc(w.hz)} · ${esc(w.py)} · ${esc(w.vi)}</div>${ex}`;
  };
  V.innerHTML=`<div class="card" style="text-align:center;padding:22px 14px">
    <span class="badge ${T.pass?'b-rev':'b-learn'}">${T.pass?'ĐẠT':'CHƯA ĐẠT'}</span>
    <div style="font-size:2.6rem;font-weight:700;margin:6px 0">${Math.round(T.score*100)}%</div>
    <p class="muted small">Đúng ${ok}/${N} · cần ${need} câu (≥ ${PASS*100}%)</p>
    <div class="row" style="justify-content:center;gap:14px" class="small">${grp('vocab','Từ vựng')} ${grp('review','Ôn từ cũ')} ${grp('read','Đọc hiểu')} ${grp('gram','Ngữ pháp')}</div>
    <p style="max-width:52ch;margin:10px auto">${T.pass?(nx?`Đã mở ${nx.name}.`:'Chúc mừng, bạn đã qua hết lộ trình hiện có.'):'Các từ làm sai đã được đưa lên mục Ôn hôm nay. Ôn lại rồi làm lại bài.'}</p>
    <div class="row" style="justify-content:center;margin-top:10px;gap:8px">
      ${nx?`<button class="btn pri" id="pnext">Bài kiểm tra tiếp theo</button>`:''}
      <button class="btn" id="pretry">Làm lại bài này</button>
      ${T.pass?'':'<button class="btn" id="pstudy">Ôn hôm nay</button>'}
      <button class="btn" id="pback">Về màn hình chính</button></div></div>
   <h3 style="margin:14px 0 6px">Câu làm sai (${wrong.length}/${N})</h3>
   ${wrong.length?`<div class="list">${wrong.map(({q,a})=>`<div class="item" style="flex-direction:column;align-items:flex-start;gap:4px;border-left:4px solid var(--bad)">
      <span class="small"><b>${esc(q.title)}</b> · ${q.sec==='read'?'Đọc hiểu':q.sec==='gram'?'Ngữ pháp':q.sec==='review'?'Ôn từ cũ':'Từ vựng'}</span>
      ${q.sec==='read'||q.sec==='gram'?`<span class="small muted">${esc((q.passage?q.passage+' ':'')+q.text)}</span>`:''}
      <span class="small">Bạn chọn: <b style="color:var(--bad)">${esc(q.opts[a]?q.opts[a].t:'(bỏ trống)')}</b> · Đáp án đúng: <b style="color:var(--jade)">${esc(q.answerText)}</b></span>
      ${reason(q)}</div>`).join('')}</div>`:'<p class="muted small">Không có câu nào làm sai.</p>'}`;
  $('#pretry').onclick=()=>startPathTest(T.id);
  $('#pback').onclick=()=>{ SUB=null; render(); window.scrollTo(0,0); };
  const pn=$('#pnext'); if(pn) pn.onclick=()=>startPathTest(nx.id);
  const ps=$('#pstudy'); if(ps) ps.onclick=()=>go('on-tu');
}
function renderLessons(){
  const lvs=[...new Set(PATH.map(x=>x.lv))], lv=ST.prof.lvView||1, L=PATH.filter(x=>x.lv===lv);
  const fin=PT.passed['f'+lv], fu=pFinalUnlocked(lv);
  V.innerHTML=`<h2>Lộ trình HSK</h2><p class="muted small">Qua bài (≥ 90%) mới mở bài sau. Cuối mỗi cấp có thi thử. Từ của bài mở sẽ vào mục Ôn hôm nay.</p>
   ${topicsCardHTML()}
   <div class="row" style="margin:10px 0">${lvs.map(x=>`<button class="chip" data-lv="${x}" aria-pressed="${x===lv}">HSK ${x} · ${PATH.filter(y=>y.lv===x&&PT.passed[y.n]).length}/${PATH.filter(y=>y.lv===x).length}</button>`).join('')}</div>
   <div class="list">${L.map(les=>{ const un=pUnlocked(les.n), p=PT.passed[les.n], seen=les.w.filter(h=>SR.c[h]).length;
     return `<div class="card" style="padding:12px;${un?'':'opacity:.6'}"><div class="row" style="justify-content:space-between"><b>${les.k}. ${esc(les.t)}</b><span class="small" style="color:${p?'var(--jade)':'var(--muted)'}">${p?'✓ Đã qua':un?`${seen}/${les.w.length} từ`:'🔒 Khóa'}</span></div>
     ${un?`<div class="row" style="margin-top:8px"><button class="btn sm" data-learn="${les.n}">Học từ</button>${GRAM[les.n]?`<button class="btn sm" data-gram="${les.n}">Học ngữ pháp${PT.gram&&PT.gram[les.n]&&PT.gram[les.n].best>=.8?' ✓':''}</button>`:''}<button class="btn sm pri" data-test="${les.n}">${p?'Làm lại':'Kiểm tra'}</button></div>`:'<p class="small muted" style="margin:6px 0 0">Qua bài trước để mở</p>'}</div>`; }).join('')}
   <div class="card" style="padding:12px;${fu?'':'opacity:.6'}"><div class="row" style="justify-content:space-between"><b>Thi thử HSK ${lv}</b><span class="small" style="color:${fin?'var(--jade)':'var(--muted)'}">${fin?'✓ Đã qua':fu?'Mở':'🔒 Khóa'}</span></div>
     ${fu?`<div class="row" style="margin-top:8px"><button class="btn sm pri" data-test="f${lv}">${fin?'Thi lại':'Thi thử'}</button></div>`:'<p class="small muted" style="margin:6px 0 0">Qua hết bài của cấp để mở</p>'}</div></div>`;
  V.querySelectorAll('[data-lv]').forEach(b=>b.onclick=()=>{ ST.prof.lvView=+b.dataset.lv; save(); render(); });
  V.querySelectorAll('[data-learn]').forEach(b=>b.onclick=()=>{ const les=PATH.find(x=>x.n===+b.dataset.learn); const H=hskLessonFor(les); go('luyen',{lesson:H}); });
  V.querySelectorAll('[data-test]').forEach(b=>b.onclick=()=>startPathTest(b.dataset.test));
  V.querySelectorAll('[data-gram]').forEach(b=>b.onclick=()=>openGrammar(+b.dataset.gram));
  V.querySelectorAll('[data-topic]').forEach(b=>b.onclick=()=>openTopic(b.dataset.topic));
}
/* ---------- Chuyên đề: Lượng từ & 214 bộ thủ ---------- */
const TKEY='luyennoi-topic-v1'; let TP={mw:{best:0,n:0},rad:{best:0,n:0,ok:{}}};
try{ const s=JSON.parse(localStorage.getItem(TKEY)||'null'); if(s) TP=Object.assign(TP,s); }catch(e){}
const tSave=()=>{ try{ localStorage.setItem(TKEY,JSON.stringify(TP)); }catch(e){} markDirty(); };
let MWD=null, RADD=null, RFORM=null;
async function loadTopic(k){
  if(k==='mw'&&!MWD) MWD=await (await fetch('data/measure.json?v='+DV)).json();
  if(k==='rad'&&!RADD){ RADD=await (await fetch('data/radicals.json?v='+DV)).json(); RFORM={}; RADD.forEach((r,i)=>r.f.forEach(f=>(RFORM[f]=RFORM[f]||[]).push(i))); }
  if(k==='rad'&&!WD) await loadWD().catch(()=>{});
}
function radOfChar(c){ const d=WD&&WD[c]; if(!d||!d.rad||!RFORM) return -1;
  let r={'⺀':'冫','⺼':'肉','母':'毋','民':'氏','肀':'聿','虎':'虍','西':'襾'}[d.rad]||d.rad;
  if(r==='阝') r=String(d.comp||'').startsWith('阝')?'阜':'邑';
  const x=RFORM[r]; return x?x[0]:-1; }
const radOther=r=>[r.r,...r.v].filter((v,i,a)=>v!==r.p&&a.indexOf(v)===i);
const radLabel=r=>esc(r.p)+(radOther(r).length?`<span style="font-size:.55em;opacity:.7"> ${esc(radOther(r).join(' '))}</span>`:'');
const capW=s=>String(s||'').replace(/(^|\s)(\S)/g,(m,a,b)=>a+b.toUpperCase());
function openTopic(k,extra){ go('luyen',{topic:Object.assign({k,mode:k==='rad'?'list':'learn',grp:k==='ev'?(EV[0]&&EV[0].g):'Tất cả',filt:'common'},extra||{})}); }
function topicsCardHTML(){
  const B='flex-direction:column;align-items:flex-start;justify-content:flex-start;gap:3px;padding:10px;min-width:0;width:100%;white-space:normal;text-align:left;overflow:hidden;height:auto';
  return `<div class="card" style="padding:12px;margin:10px 0"><b>Chuyên đề</b> <span class="small muted">· học riêng, không khoá theo bài</span>
    <div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px;margin-top:8px">
     <button class="btn" data-topic="ev" style="${B};grid-column:1/-1"><span style="font-family:'Noto Serif SC',serif;font-size:1.3rem;line-height:1.2">充电桩 · 换电柜</span><b>Từ chuyên ngành trạm sạc &amp; đổi pin</b><span class="small muted" style="line-height:1.3">${EV.length} từ · câu ví dụ công việc${TP.ev&&TP.ev.n?` · tốt nhất ${Math.round(TP.ev.best*100)}%`:''}</span></button>
     <button class="btn" data-topic="mw" style="${B}"><span style="font-family:'Noto Serif SC',serif;font-size:1.3rem;line-height:1.2">个 本 张</span><b>Lượng từ</b><span class="small muted" style="line-height:1.3">46 lượng từ${TP.mw.n?` · tốt nhất ${Math.round(TP.mw.best*100)}%`:''}</span></button>
     <button class="btn" data-topic="rad" style="${B}"><span style="font-family:'Noto Serif SC',serif;font-size:1.3rem;line-height:1.2">亻 氵 扌</span><b>214 bộ thủ</b><span class="small muted" style="line-height:1.3">Hán Việt · trò chơi${TP.rad.n?` · tốt nhất ${Math.round(TP.rad.best*100)}%`:''}</span></button>
    </div></div>`;
}
function renderTopic(){
  const T=SUB.topic;
  if((T.k==='mw'&&!MWD)||(T.k==='rad'&&(!RADD||!WD))){ V.innerHTML='<p class="muted"><span class="spin"></span> Đang tải chuyên đề…</p>'; loadTopic(T.k).then(()=>{ if(SUB&&SUB.topic===T) render(); }).catch(()=>{ V.innerHTML='<p class="muted">Không tải được dữ liệu (cần mạng lần đầu).</p>'; }); return; }
  const tabs=(T.k==='mw'?[['learn','Học'],['rules','Quy tắc'],['quiz','Luyện tập']]:T.k==='ev'?[['learn','Học'],['quiz','Luyện tập']]:[['list','Danh sách'],['quiz','Trò chơi']]);
  const head=`<div class="row" style="justify-content:space-between;margin-bottom:8px"><button class="btn sm" id="tback">← Lộ trình</button><h2 style="margin:0">${T.k==='mw'?'Lượng từ':T.k==='ev'?'Chuyên ngành':'214 bộ thủ'}</h2><span></span></div>
    <div class="row" style="gap:6px;margin-bottom:10px">${tabs.map(([m,l])=>`<button class="chip" data-tm="${m}" aria-pressed="${T.mode===m||(m==='quiz'&&T.mode==='quiz')}">${l}</button>`).join('')}</div>`;
  let body='';
  if(T.mode==='quiz') body=T.q?tQuizHTML(T):tQuizStartHTML(T);
  else if(T.k==='ev') body=evLearnHTML(T);
  else if(T.k==='mw') body=T.mode==='rules'?mwRulesHTML():mwLearnHTML(T);
  else body=T.sel!=null?radDetailHTML(T):radListHTML(T);
  V.innerHTML=head+body;
  $('#tback').onclick=()=>go('luyen');
  V.querySelectorAll('[data-tm]').forEach(b=>b.onclick=()=>{ T.mode=b.dataset.tm; T.q=null; T.sel=null; render(); window.scrollTo(0,0); });
  V.querySelectorAll('[data-tg]').forEach(b=>b.onclick=()=>{ T.grp=b.dataset.tg; render(); });
  V.querySelectorAll('[data-tf]').forEach(b=>b.onclick=()=>{ T.filt=b.dataset.tf; render(); });
  V.querySelectorAll('[data-say]').forEach(b=>b.onclick=()=>playRef(b.dataset.say));
  V.querySelectorAll('[data-dict]').forEach(b=>b.onclick=()=>{ DQ=b.dataset.dict; DSEL=b.dataset.dict; go('tu-dien'); });
  V.querySelectorAll('[data-rsel]').forEach(b=>b.onclick=()=>{ T.sel=+b.dataset.rsel; render(); window.scrollTo(0,0); });
  const rb=$('#rback'); if(rb) rb.onclick=()=>{ T.sel=null; render(); };
  const rs=$('#rq'); if(rs){ rs.oninput=()=>{ T.qs=rs.value; const p=rs.selectionStart; render(); const n=$('#rq'); n.focus(); n.setSelectionRange(p,p); }; }
  V.querySelectorAll('[data-qs]').forEach(b=>b.onclick=()=>tQuizStart(T,b.dataset.qs));
  V.querySelectorAll('[data-qo]').forEach(b=>b.onclick=()=>tPick(+b.dataset.qo));
  const nx=$('#qnext'); if(nx) nx.onclick=tNext;
  V.querySelectorAll('[data-evadd]').forEach(b=>b.onclick=()=>{ const L=b.dataset.evadd==='*'?EV.filter(x=>x.g===T.grp).map(x=>x.hz):[b.dataset.evadd]; let n=0; L.forEach(h=>{ if(!SR.c[h]){ SR.c[h]=srsSchedule(null,0,Date.now()); n++; } }); srsSave(); toast(n?`Đã thêm ${n} từ vào Ôn từ.`:'Các từ này đã có trong Ôn từ.'); render(); });
}
function evLearnHTML(T){
  const G=[...new Set(EV.map(x=>x.g))], L=EV.filter(x=>x.g===T.grp), notIn=L.filter(x=>!SR.c[x.hz]).length;
  return `<div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:8px">${G.map(g=>`<button class="chip" data-tg="${esc(g)}" aria-pressed="${g===T.grp}">${esc(g)} (${EV.filter(x=>x.g===g).length})</button>`).join('')}</div>
   <div class="row" style="justify-content:space-between;margin-bottom:8px"><span class="small muted">${L.length} từ · ${L.length-notIn} đã có trong Ôn từ</span>${notIn?`<button class="btn sm pri" data-evadd="*">＋ Thêm cả nhóm vào Ôn từ</button>`:''}</div>
   <div class="list">${L.map(m=>`<div class="card" style="padding:12px">
    <div class="row" style="justify-content:space-between;align-items:flex-start;flex-wrap:nowrap;gap:8px"><div style="min-width:0"><b style="font-family:'Noto Serif SC',serif;font-size:1.7rem;line-height:1.2">${esc(m.hz)}</b> <span style="color:var(--jade);font-weight:600">${esc(m.py)}</span> ${hvTag(m.hz)}<div style="font-weight:600;margin-top:2px">${esc(m.vi)}</div>${m.u?'<div class="small" style="color:#b7791f">⚠ Cách dùng trong ngành nên xác minh với đồng nghiệp/đối tác.</div>':''}</div>
     <div class="row" style="flex-wrap:nowrap;gap:6px"><button class="btn sm" data-say="${esc(m.hz)}">🔊</button>${SR.c[m.hz]?'<span class="small" style="color:var(--jade)">✓ Ôn</span>':`<button class="btn sm" data-evadd="${esc(m.hz)}">＋ Ôn</button>`}</div></div>
    <div style="background:var(--sunk);border-radius:10px;padding:8px 10px;margin-top:8px"><div class="row" style="justify-content:space-between;flex-wrap:nowrap"><span style="font-family:'Noto Serif SC',serif;font-size:1.1rem">${esc(m.ex)}</span><button class="btn sm" data-say="${esc(m.ex)}">🔊</button></div><div class="small" style="color:var(--jade)">${esc(m.exp)}</div><div class="small muted">${esc(m.exv)}</div></div>
    <div class="row" style="margin-top:6px"><button class="btn sm" data-dict="${esc(m.hz)}">Tra chữ, bộ thủ, nét viết</button></div></div>`).join('')}</div>
   <p class="small muted">Câu ví dụ do Claude soạn. Những từ có dấu ⚠ là cách gọi phổ biến nhưng mỗi công ty có thể dùng từ khác. Từ chưa có file giọng mẫu sẽ được đọc bằng giọng Azure khi bạn đã nhập key.</p>`;
}
/* Lượng từ */
function mwLearnHTML(T){
  const G=['Tất cả',...new Set(MWD.m.map(x=>x.g))], L=MWD.m.filter(x=>T.grp==='Tất cả'||x.g===T.grp);
  return `<div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:10px">${G.map(g=>`<button class="chip" data-tg="${esc(g)}" aria-pressed="${g===T.grp}">${esc(g)}</button>`).join('')}</div>
  <div class="list">${L.map(m=>`<div class="card" style="padding:12px">
    <div class="row" style="justify-content:space-between;align-items:flex-start;flex-wrap:nowrap"><div class="row" style="gap:10px;align-items:baseline;flex-wrap:wrap"><b style="font-family:'Noto Serif SC',serif;font-size:2rem;line-height:1">${esc(m.w)}</b><span style="color:var(--jade);font-weight:600">${esc(m.py)}</span><span style="color:var(--seal);font-weight:700;letter-spacing:.05em">${esc(m.hv.toUpperCase())}</span></div><button class="btn sm" data-say="${esc(m.w)}">🔊</button></div>
    <p class="small" style="margin:6px 0">${esc(m.use)}</p>
    <div class="row" style="gap:6px;flex-wrap:wrap">${m.n.map(([z,v])=>`<button class="btn sm" data-dict="${esc(z)}" title="Tra từ điển">${m.g==='Động lượng'?esc(z)+' + '+esc(m.w):'一'+esc(m.w)+esc(z)} <span class="small muted">${esc(v)}</span></button>`).join('')}</div>
    <div style="background:var(--sunk);border-radius:10px;padding:8px 10px;margin-top:8px"><div class="row" style="justify-content:space-between;flex-wrap:nowrap"><span style="font-family:'Noto Serif SC',serif;font-size:1.1rem">${esc(m.ex[0])}</span><button class="btn sm" data-say="${esc(m.ex[0])}">🔊</button></div><div class="small" style="color:var(--jade)">${esc(m.ex[1])}</div><div class="small muted">${esc(m.ex[2])}</div></div>
  </div>`).join('')}</div>`;
}
function mwRulesHTML(){
  return `<div class="list">${MWD.rules.map(([t,d,e],i)=>`<div class="card" style="padding:12px"><b>${i+1}. ${esc(t)}</b><p class="small" style="margin:6px 0">${esc(d)}</p><div class="row" style="justify-content:space-between;background:var(--sunk);border-radius:10px;padding:8px 10px;flex-wrap:nowrap"><span style="font-family:'Noto Serif SC',serif;font-size:1.1rem">${esc(e)}</span><button class="btn sm" data-say="${esc(e.replace(/[\s/·]+/g,'，'))}">🔊</button></div></div>`).join('')}</div>`;
}
/* Bộ thủ */
function radListHTML(T){
  const q=unmark(T.qs||'').trim();
  let L=RADD.map((r,i)=>[r,i]);
  if(q) L=L.filter(([r])=>unmark(r.hv).includes(q)||unmark(r.vi).includes(q)||r.f.includes(T.qs.trim())||String(r.n)===q);
  else if(T.filt==='common') L=L.filter(([r])=>r.cnt>=3).sort((a,b)=>b[0].cnt-a[0].cnt);
  const known=Object.keys(TP.rad.ok||{}).filter(k=>TP.rad.ok[k]>=2).length;
  const tile=([r,i])=>`<button class="btn" data-rsel="${i}" style="flex-direction:column;gap:0;padding:6px 4px;min-height:84px;overflow:hidden;min-width:0"><span style="font-family:'Noto Serif SC',serif;font-size:1.7rem;line-height:1.1">${radLabel(r)}</span><b class="small" style="color:var(--seal)">${esc(capW(r.hv))}</b><span class="small muted" style="font-size:.7rem;line-height:1.2;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(r.vi.replace(/\s*\(.*\)/,''))}</span>${TP.rad.ok&&TP.rad.ok[r.n]>=2?'<span class="small" style="color:var(--jade);font-size:.7rem">✓ thuộc</span>':''}</button>`;
  const grid=a=>`<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(78px,1fr));gap:6px">${a.map(tile).join('')}</div>`;
  let body;
  if(!q&&T.filt==='stroke'){ const S=[...new Set(RADD.map(r=>r.s))]; body=S.map(s=>`<div class="small muted" style="font-weight:700;margin:12px 0 6px">${s} nét</div>`+grid(L.filter(([r])=>r.s===s))).join(''); }
  else body=grid(L);
  return `<input id="rq" type="search" placeholder="Tìm theo tên Hán Việt, nghĩa, chữ hoặc số thứ tự…" value="${esc(T.qs||'')}" style="width:100%;padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:var(--surface);color:var(--ink);margin-bottom:8px">
   <div class="row" style="gap:6px;margin-bottom:6px"><button class="chip" data-tf="common" aria-pressed="${T.filt==='common'}">Hay gặp trong HSK (${RADD.filter(r=>r.cnt>=3).length})</button><button class="chip" data-tf="stroke" aria-pressed="${T.filt==='stroke'}">Đủ 214 bộ theo số nét</button></div>
   <p class="small muted" style="margin:0 0 8px">Đã thuộc ${known}/214 bộ (đúng ≥ 2 lần trong trò chơi). Chữ to là dạng hay gặp trong chữ giản thể, chữ nhỏ là dạng gốc hoặc biến thể khác.</p>${body}`;
}
function radDetailHTML(T){
  const r=RADD[T.sel];
  return `<div class="card" style="padding:0;overflow:hidden"><div class="row" style="justify-content:space-between;padding:10px 14px"><button class="btn sm" id="rback">← Danh sách</button><span class="small muted">Bộ số ${r.n} · ${r.s} nét</span></div>
   <div style="text-align:center;padding:6px 14px 14px"><div style="font-family:'Noto Serif SC',serif;font-size:5rem;line-height:1.1;color:var(--seal)">${esc(r.p)}</div>
    <div style="font-size:1.3rem;font-weight:700;letter-spacing:.06em;color:var(--seal)">BỘ ${esc(r.hv.toUpperCase())}</div><div style="font-size:1.1rem;margin-top:2px">${esc(r.vi)}</div>
    ${radOther(r).length||r.t?`<div class="small muted" style="margin-top:6px">${radOther(r).length?`Các dạng khác: <b style="font-family:'Noto Serif SC',serif;font-size:1.3rem;color:var(--ink)">${esc(radOther(r).join(' '))}</b>`:''}${r.t?` · Phồn thể: <b style="font-family:'Noto Serif SC',serif;font-size:1.2rem">${esc(r.t)}</b>`:''}</div>`:''}</div>
   <div style="border-top:1px dashed var(--line);padding:14px"><div class="small muted" style="font-weight:700;letter-spacing:.06em;text-transform:uppercase;margin-bottom:6px">Chữ trong app có bộ này (${r.cnt})</div>
    ${r.ex.length?`<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(66px,1fr));gap:6px">${r.ex.map(c=>{ const d=WD[c]||{}; return `<button class="btn" data-dict="${esc(c)}" style="flex-direction:column;gap:0;padding:6px 2px"><span style="font-family:'Noto Serif SC',serif;font-size:1.6rem;line-height:1.1">${esc(c)}</span><b class="small" style="color:var(--seal);font-size:.7rem">${esc(d.hv||'')}</b><span class="small muted" style="font-size:.68rem;line-height:1.15">${esc(String(d.vi||'').split(/[,;]/)[0].slice(0,14))}</span></button>`; }).join('')}</div>${r.cnt>r.ex.length?`<p class="small muted" style="margin:6px 0 0">Hiện ${r.ex.length} chữ dễ nhất. Bấm chữ để tra từ điển.</p>`:'<p class="small muted" style="margin:6px 0 0">Bấm chữ để tra từ điển.</p>'}`:'<p class="small muted">Chưa có chữ nào trong 1.524 chữ của app dùng bộ này làm bộ chính.</p>'}
   </div></div>`;
}
/* Luyện tập chung */
function tQuizStartHTML(T){
  if(T.k==='ev') return `<div class="card" style="padding:14px"><p style="margin:0 0 8px">10 câu trộn: nhìn từ chọn nghĩa, nhìn nghĩa chọn từ, nghe chọn từ. Phím 1–4 để chọn, Space hoặc Enter để sang câu sau.</p><div class="row" style="gap:6px;margin-bottom:8px"><button class="chip" data-tf="grp" aria-pressed="${T.filt!=='all'}">Nhóm đang chọn</button><button class="chip" data-tf="all" aria-pressed="${T.filt==='all'}">Tất cả ${EV.length} từ</button></div><button class="btn pri" data-qs="ev">Bắt đầu</button>${TP.ev&&TP.ev.n?`<p class="small muted" style="margin:8px 0 0">Đã làm ${TP.ev.n} lượt · tốt nhất ${Math.round(TP.ev.best*100)}%</p>`:''}</div>`;
  if(T.k==='mw') return `<div class="card" style="padding:14px"><p style="margin:0 0 8px">10 câu: chọn lượng từ đúng cho danh từ hoặc câu. Phím 1–4 để chọn, Space hoặc Enter để sang câu sau.</p><button class="btn pri" data-qs="mw">Bắt đầu</button>${TP.mw.n?`<p class="small muted" style="margin:8px 0 0">Đã làm ${TP.mw.n} lượt · tốt nhất ${Math.round(TP.mw.best*100)}%</p>`:''}</div>`;
  return `<div class="card" style="padding:14px"><p style="margin:0 0 10px">Mỗi lượt 10 câu. Phím 1–4 để chọn, Space hoặc Enter để sang câu sau.</p>
   <div class="list"><button class="btn" data-qs="r2m" style="justify-content:flex-start">🧩 Nhìn bộ → chọn tên Hán Việt và nghĩa</button><button class="btn" data-qs="c2r" style="justify-content:flex-start">🔍 Nhìn chữ → tìm bộ thủ của chữ</button><button class="btn" data-qs="r2c" style="justify-content:flex-start">🎯 Nhìn bộ → chọn chữ có bộ đó</button></div>
   <div class="row" style="gap:6px;margin-top:10px"><button class="chip" data-tf="common" aria-pressed="${T.filt!=='all'}">Bộ hay gặp</button><button class="chip" data-tf="all" aria-pressed="${T.filt==='all'}">Cả 214 bộ</button></div>
   ${TP.rad.n?`<p class="small muted" style="margin:8px 0 0">Đã chơi ${TP.rad.n} lượt · tốt nhất ${Math.round(TP.rad.best*100)}%</p>`:''}</div>`;
}
const pick=(a,n,ex=[])=>shuf2(a.filter(x=>!ex.includes(x))).slice(0,n);
function tQuizStart(T,kind){
  const Q=[];
  if(kind==='ev'){ const pool=T.filt==='all'||EV.filter(x=>x.g===T.grp).length<4?EV:EV.filter(x=>x.g===T.grp);
    shuf2(pool).slice(0,10).forEach((w,i)=>{ const d=shuf2(EV.filter(x=>x.hz!==w.hz&&x.vi!==w.vi)).slice(0,3), o=shuf2([w,...d]), ty=i%3;
      if(ty===0) Q.push({p:`<span style="font-family:'Noto Serif SC',serif;font-size:2.2rem">${esc(w.hz)}</span>`,sub:esc(w.py),o:o.map(x=>esc(x.vi)),a:o.indexOf(w),e:`${w.hz} (${w.py}): ${w.vi}. ${w.ex} ${w.exv}`,say:w.hz});
      else if(ty===1) Q.push({p:`<span style="font-size:1.4rem;font-weight:700">${esc(w.vi)}</span>`,sub:'Chọn từ tiếng Trung đúng',o:o.map(x=>`<span style="font-family:'Noto Serif SC',serif;font-size:1.4rem">${esc(x.hz)}</span>`),a:o.indexOf(w),e:`${w.hz} (${w.py}): ${w.vi}.`,say:w.hz});
      else Q.push({p:`<button class="btn pri" data-say="${esc(w.hz)}">🔊 Nghe từ</button>`,sub:'Bạn nghe thấy từ nào?',o:o.map(x=>`<span style="font-family:'Noto Serif SC',serif;font-size:1.4rem">${esc(x.hz)}</span> <span class="small muted">${esc(x.vi)}</span>`),a:o.indexOf(w),e:`${w.hz} (${w.py}): ${w.vi}.`,say:w.hz,auto:1}); });
  } else if(kind==='mw'){
    const valid={}; MWD.m.forEach(m=>m.n.forEach(([z])=>(valid[z]=valid[z]||new Set()).add(m.w)));
    const pool=MWD.m.filter(m=>m.g!=='Động lượng'), all=MWD.m.map(m=>m.w);
    shuf2(pool).slice(0,10).forEach((m,i)=>{
      if(i%3===2){ const s=m.ex[0]; if(s.includes(m.w)){ const wrong=pick(all,3,[m.w]); const o=shuf2([m.w,...wrong]); Q.push({p:`<span style="font-family:'Noto Serif SC',serif;font-size:1.4rem">${esc(s).replace(esc(m.w),'<u>　　</u>')}</span>`,sub:esc(m.ex[2]),o:o.map(esc),a:o.indexOf(m.w),e:`${m.w} (${m.py}): ${m.use}`,say:s}); return; } }
      const [z,v]=m.n[Math.floor(Math.random()*m.n.length)]; const wrong=pick(all,3,[...valid[z]]); const o=shuf2([m.w,...wrong]);
      Q.push({p:`<span style="font-family:'Noto Serif SC',serif;font-size:1.6rem">一 <u>　　</u> ${esc(z)}</span>`,sub:esc(v),o:o.map(esc),a:o.indexOf(m.w),e:`${m.w} (${m.py}): ${m.use}${valid[z].size>1?` Cũng nói được: ${[...valid[z]].filter(x=>x!==m.w).join(', ')}.`:''}`,say:'一'+m.w+z});
    });
  } else {
    const pool=RADD.map((r,i)=>i).filter(i=>T.filt==='all'||RADD[i].cnt>=3), withEx=pool.filter(i=>RADD[i].ex.length);
    const opt=i=>`<span style="font-family:'Noto Serif SC',serif;font-size:1.3rem">${esc(RADD[i].p)}</span> ${esc(capW(RADD[i].hv))}`;
    for(let k=0;k<10;k++){
      if(kind==='r2m'){ const i=pool[Math.floor(Math.random()*pool.length)], o=shuf2([i,...pick(pool,3,[i])]);
        Q.push({p:`<span style="font-family:'Noto Serif SC',serif;font-size:3.2rem;color:var(--seal)">${radLabel(RADD[i])}</span>`,sub:'Bộ này tên gì, nghĩa là gì?',o:o.map(j=>`<b>${esc(capW(RADD[j].hv))}</b> · ${esc(RADD[j].vi)}`),a:o.indexOf(i),e:`Bộ ${capW(RADD[i].hv)} (số ${RADD[i].n}, ${RADD[i].s} nét): ${RADD[i].vi}.`,rn:RADD[i].n});
      } else if(kind==='c2r'){ const i=withEx[Math.floor(Math.random()*withEx.length)], c=RADD[i].ex[Math.floor(Math.random()*RADD[i].ex.length)], d=WD[c]||{}, o=shuf2([i,...pick(withEx,3,[i])]);
        Q.push({p:`<span style="font-family:'Noto Serif SC',serif;font-size:3.2rem">${esc(c)}</span>`,sub:`${esc(d.hv||'')} · ${esc(d.py||'')} · ${esc(String(d.vi||'').split(/[;]/)[0])}<br>Chữ này thuộc bộ nào?`,o:o.map(opt),a:o.indexOf(i),e:`${c} thuộc bộ ${capW(RADD[i].hv)} (${RADD[i].vi}).${d.mn?' Cách nhớ: '+d.mn:''}`,rn:RADD[i].n,say:c});
      } else { const i=withEx[Math.floor(Math.random()*withEx.length)], c=RADD[i].ex[Math.floor(Math.random()*RADD[i].ex.length)];
        const others=shuf2(withEx.filter(j=>j!==i)).slice(0,3).map(j=>RADD[j].ex[Math.floor(Math.random()*RADD[j].ex.length)]).filter(x=>radOfChar(x)!==i);
        if(others.length<3){ k--; continue; } const o=shuf2([c,...others]);
        Q.push({p:`<span style="font-family:'Noto Serif SC',serif;font-size:3.2rem;color:var(--seal)">${radLabel(RADD[i])}</span>`,sub:`Bộ ${esc(capW(RADD[i].hv))} (${esc(RADD[i].vi)}): chữ nào có bộ này?`,o:o.map(x=>`<span style="font-family:'Noto Serif SC',serif;font-size:1.6rem">${esc(x)}</span> <span class="small muted">${esc((WD[x]||{}).hv||'')}</span>`),a:o.indexOf(c),e:`${c} (${(WD[c]||{}).hv||''}): ${(WD[c]||{}).vi||''}.`,rn:RADD[i].n,say:c}); }
    }
  }
  T.q={kind,qs:Q,i:0,pick:null,ok:0,done:false,wrong:[]}; render(); window.scrollTo(0,0); if(Q[0]&&Q[0].auto) playRef(Q[0].say);
}
function tQuizHTML(T){
  const Z=T.q;
  if(Z.done){ const sc=Z.ok/Z.qs.length;
    return `<div class="card" style="padding:16px;text-align:center"><h2 style="margin:0">${Z.ok}/${Z.qs.length} câu đúng</h2><p class="muted small">${sc>=.9?'Rất tốt!':sc>=.7?'Khá tốt, ôn lại các câu sai bên dưới.':'Xem lại phần Học rồi thử lại nhé.'}</p>
     ${Z.wrong.length?`<div style="text-align:left;margin:10px 0">${Z.wrong.map(e=>`<p class="small" style="margin:4px 0">✗ ${esc(e)}</p>`).join('')}</div>`:''}
     <div class="row" style="justify-content:center"><button class="btn pri" data-qs="${Z.kind}">Làm lượt mới</button><button class="btn" data-tm="${T.k==='rad'?'list':'learn'}">${T.k==='rad'?'Về danh sách':'Về phần Học'}</button></div></div>`; }
  const q=Z.qs[Z.i];
  return `<div class="small muted" style="margin-bottom:6px">Câu ${Z.i+1}/${Z.qs.length} · đúng ${Z.ok}</div>
   <div class="card" style="padding:16px;text-align:center"><div>${q.p}</div>${q.sub?`<div class="small muted" style="margin-top:6px">${q.sub}</div>`:''}</div>
   <div class="list" style="margin-top:10px">${q.o.map((t,k)=>{ const st=Z.pick==null?'':k===q.a?'border-color:var(--jade);background:color-mix(in srgb,var(--jade) 14%,transparent)':k===Z.pick?'border-color:var(--seal);background:color-mix(in srgb,var(--seal) 12%,transparent)':'opacity:.6';
     return `<button class="btn" data-qo="${k}" style="justify-content:flex-start;gap:10px;${st}" ${Z.pick!=null?'disabled':''}><small class="muted">${k+1}</small> ${t}</button>`; }).join('')}</div>
   ${Z.pick!=null?`<div class="card" style="padding:12px;margin-top:10px"><b style="color:${Z.pick===q.a?'var(--jade)':'var(--seal)'}">${Z.pick===q.a?'Chính xác!':'Chưa đúng.'}</b> <span class="small">${esc(q.e)}</span>${q.say?` <button class="btn sm" data-say="${esc(q.say)}">🔊</button>`:''}<div class="row" style="justify-content:flex-end;margin-top:8px"><button class="btn pri" id="qnext">${Z.i+1<Z.qs.length?'Câu tiếp':'Xem kết quả'} <small style="opacity:.7">(Space / Enter)</small></button></div></div>`:''}`;
}
function tPick(k){ const T=SUB.topic, Z=T.q; if(Z.pick!=null||Z.done) return; Z.pick=k; const q=Z.qs[Z.i];
  if(k===q.a){ Z.ok++; if(q.rn){ TP.rad.ok=TP.rad.ok||{}; TP.rad.ok[q.rn]=(TP.rad.ok[q.rn]||0)+1; } } else { Z.wrong.push(q.e); if(q.rn&&TP.rad.ok&&TP.rad.ok[q.rn]) TP.rad.ok[q.rn]=Math.max(0,TP.rad.ok[q.rn]-1); }
  if(q.say) playRef(q.say); tSave(); render(); }
function tNext(){ const T=SUB.topic, Z=T.q; if(Z.pick==null) return; Z.i++; Z.pick=null;
  if(Z.i>=Z.qs.length){ Z.done=true; const P=TP[T.k]=TP[T.k]||{best:0,n:0}; P.n=(P.n||0)+1; P.best=Math.max(P.best||0,Z.ok/Z.qs.length); tSave(); }
  render(); window.scrollTo(0,0); const nq=Z.qs[Z.i]; if(nq&&nq.auto&&!Z.done) playRef(nq.say); }
function topicKey(e){ const Z=SUB.topic.q; if(!Z||Z.done) return;
  if(['1','2','3','4'].includes(e.key)&&Z.pick==null){ e.preventDefault(); tPick(+e.key-1); }
  else if((e.key==='Enter'||e.key===' ')&&Z.pick!=null){ e.preventDefault(); tNext(); } }
function forecastHTML(){
  const t=todayN(), cnt=Array(7).fill(0);
  Object.values(SR.c).forEach(c=>{ if(!c||c.q!=='review') return; const off=Math.max(0,c.dd-t); if(off<7) cnt[off]++; });
  const mx=Math.max(1,...cnt), wd=['CN','T2','T3','T4','T5','T6','T7'];
  return `<div class="card" style="margin-bottom:12px"><span class="small muted">Lịch ôn 7 ngày tới</span><div style="display:grid;grid-template-columns:repeat(7,1fr);gap:6px;align-items:end;height:90px;margin-top:8px">${cnt.map((n,i)=>{ const d=new Date(); d.setDate(d.getDate()+i); return `<div style="display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;font-size:.72rem;color:var(--muted)"><span>${n}</span><i style="display:block;width:100%;max-width:32px;background:${n?'var(--jade)':'var(--line)'};border-radius:4px 4px 0 0;height:${Math.max(2,n/mx*56)}px"></i><span>${i===0?'Nay':wd[d.getDay()]}</span></div>`; }).join('')}</div></div>`;
}

/* ---------- Ngữ pháp theo bài ---------- */
const hasHan=t=>/[㐀-鿿]/.test(t);
function gq(x){ const ans=x.o[x.a], so=shuf2(x.o); return {sec:'gram',type:'G',title:'Ngữ pháp: chọn đáp án đúng',text:x.q,opts:so.map(v=>({t:v,han:hasHan(v)})),correct:so.indexOf(ans),answerText:ans,explain:x.e}; }
function openGrammar(n){ SUB={gram:{n,mode:'learn'}}; render(); window.scrollTo(0,0); }
function gramStartQuiz(){ const G=SUB.gram, D=GRAM[G.n]; G.mode='quiz'; G.qs=shuf2(D.q).map(x=>{ const ans=x.o[x.a], so=shuf2(x.o); return {q:x.q,o:so,a:so.indexOf(ans),e:x.e}; }); G.i=0; G.pick=null; G.ok=0; G.done=false; render(); window.scrollTo(0,0); }
function gramPick(k){ const G=SUB.gram; if(G.pick!=null||G.done) return; G.pick=k; if(k===G.qs[G.i].a) G.ok++; render(); }
function gramNext(){ const G=SUB.gram; if(G.pick==null) return; G.i++; G.pick=null; if(G.i>=G.qs.length){ G.done=true; const sc=G.ok/G.qs.length; PT.gram=PT.gram||{}; const p=PT.gram[G.n]; PT.gram[G.n]={best:Math.max(sc,p?p.best:0),date:Date.now()}; pSave(); } render(); window.scrollTo(0,0); }
function gramKey(e){ const G=SUB.gram; if(G.done) return;
  if(G.pick==null&&['1','2','3','4'].includes(e.key)){ e.preventDefault(); gramPick(+e.key-1); }
  else if(G.pick!=null&&(e.key==='Enter'||e.key===' ')){ e.preventDefault(); gramNext(); } }
function gramTokBind(){
  V.querySelectorAll('.gp .tk').forEach(el=>el.onclick=()=>{ const card=el.closest('.gp'), box=card.querySelector('.tokbox'); const same=box.dataset.t===el.dataset.t;
    card.querySelectorAll('.tk').forEach(x=>x.style.background=''); if(same){ box.innerHTML=''; box.dataset.t=''; return; }
    el.style.background='var(--jade-soft)'; box.dataset.t=el.dataset.t; box.innerHTML=tokInfoHTML(el.dataset.t); });
}
function renderGrammar(){
  const G=SUB.gram, L=PATH.find(x=>x.n===G.n), D=GRAM[G.n];
  const head=`<div class="row" style="justify-content:space-between"><div class="small muted">HSK ${L.lv} · Bài ${L.k} · ${esc(L.t)}</div><button class="btn sm" id="gback">← Lộ trình</button></div>`;
  const back=()=>{ SUB=null; render(); window.scrollTo(0,0); };
  if(!D){ V.innerHTML=head+'<div class="card" style="margin-top:10px"><p>Ngữ pháp của bài này đang được soạn.</p></div>'; $('#gback').onclick=back; return; }
  if(G.mode==='learn'){
    const say=[];
    V.innerHTML=head+`<h2 style="margin:6px 0 2px">Ngữ pháp · ${esc(L.t)}</h2>
     <p class="muted small">${D.p.length} điểm ngữ pháp · bấm vào từ trong câu để xem pinyin, Hán Việt, nghĩa · bấm ▶ để nghe.</p>
     <div class="list" style="margin-top:8px">${D.p.map((p,i)=>`<div class="card gp" style="padding:14px">
       <div class="small muted">Điểm ${i+1}/${D.p.length}</div>
       <h3 style="margin:2px 0 8px;text-transform:none;letter-spacing:0;color:var(--ink);font-size:1.08rem">${esc(p.t)}</h3>
       <div style="font-family:'Noto Serif SC',serif;background:var(--sunk);border-left:4px solid var(--jade);border-radius:8px;padding:8px 12px;font-size:1.05rem">${esc(p.f)}</div>
       <p style="margin:8px 0">${esc(p.e)}</p>
       ${p.v?`<p class="small" style="margin:6px 0;background:var(--jade-soft);border-radius:8px;padding:6px 10px"><b>So với tiếng Việt:</b> ${esc(p.v)}</p>`:''}
       <div style="display:flex;flex-direction:column;gap:8px;margin-top:8px">${p.ex.map(x=>{ say.push(x[0]); return `<div class="row" style="gap:10px;align-items:flex-start;flex-wrap:nowrap"><div style="display:flex;flex-direction:column;gap:4px"><button class="btn sm" data-say="${say.length-1}" aria-label="Nghe">▶</button><button class="btn sm" data-ws="${esc(x[0])}" aria-label="Luyện viết câu này" title="Luyện viết câu này">🖌</button></div><div><div style="font-family:'Noto Serif SC',serif;font-size:1.2rem;line-height:1.6">${segHTML(x[0])}</div><div style="color:var(--jade);font-size:.88rem">${esc(x[1])}</div><div class="muted small">${esc(x[2])}</div></div></div>`; }).join('')}</div>
       ${p.m?`<div class="small" style="margin-top:10px;display:grid;gap:4px"><div><b style="color:var(--bad)">✗</b> <span style="font-family:'Noto Serif SC',serif;text-decoration:line-through;color:var(--bad)">${esc(p.m[0])}</span></div><div><b style="color:var(--jade)">✓</b> <span style="font-family:'Noto Serif SC',serif">${esc(p.m[1])}</span></div></div>`:''}
       <div class="tokbox" data-t=""></div></div>`).join('')}</div>
     <div class="card" style="margin-top:12px;text-align:center;padding:16px">
       <p style="margin:0 0 10px">Luyện ${D.q.length} câu ngữ pháp, có giải thích ngay sau mỗi câu.${PT.gram&&PT.gram[G.n]?` Điểm cao nhất: <b>${Math.round(PT.gram[G.n].best*100)}%</b>.`:''}</p>
       <div class="row" style="justify-content:center;gap:8px"><button class="btn pri" id="gquiz">Luyện ngữ pháp</button><button class="btn" id="gtest">Kiểm tra bài này</button></div></div>`;
    $('#gback').onclick=back;
    $('#gquiz').onclick=gramStartQuiz;
    $('#gtest').onclick=()=>startPathTest(G.n);
    V.querySelectorAll('[data-say]').forEach(b=>b.onclick=()=>playRef(say[+b.dataset.say]));
    gramTokBind(); return;
  }
  if(G.done){
    const N=G.qs.length, sc=G.ok/N;
    V.innerHTML=head+`<div class="card" style="text-align:center;padding:22px 14px;margin-top:10px">
      <div class="small muted">Luyện ngữ pháp</div><div style="font-size:2.6rem;font-weight:700;margin:6px 0">${Math.round(sc*100)}%</div>
      <p class="muted small">Đúng ${G.ok}/${N}. ${sc>=.8?'Bạn đã nắm được ngữ pháp bài này, có thể làm bài kiểm tra.':'Xem lại các điểm ngữ pháp rồi luyện lại.'}</p>
      <div class="row" style="justify-content:center;gap:8px;margin-top:10px">${sc>=.8?'<button class="btn pri" id="gtest">Kiểm tra bài này</button>':''}<button class="btn${sc>=.8?'':' pri'}" id="glearn">Xem lại ngữ pháp</button><button class="btn" id="gagain">Luyện lại</button><button class="btn" id="gback2">Về lộ trình</button></div></div>`;
    $('#gback').onclick=back; $('#gback2').onclick=back;
    const t=$('#gtest'); if(t) t.onclick=()=>startPathTest(G.n);
    $('#glearn').onclick=()=>{ G.mode='learn'; render(); window.scrollTo(0,0); };
    $('#gagain').onclick=gramStartQuiz; return;
  }
  const q=G.qs[G.i], N=G.qs.length, ans=G.pick!=null;
  const qhtml=esc(q.q).replace('＿＿','<span style="display:inline-block;min-width:3em;border-bottom:2px solid var(--seal)"></span>');
  V.innerHTML=head+`<div style="height:6px;border-radius:99px;background:var(--line);overflow:hidden;margin:8px 0"><i style="display:block;height:100%;width:${(G.i+(ans?1:0))/N*100}%;background:var(--jade)"></i></div>
   <div class="card" style="text-align:center;padding:20px 14px"><span class="small muted">Luyện ngữ pháp · ${G.i+1}/${N}</span>
     <div style="font-family:'Noto Serif SC',serif;font-size:1.3rem;line-height:1.8;margin-top:8px">${qhtml}</div></div>
   <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px">${q.o.map((o,i)=>{ const st=!ans?'':i===q.a?'border-color:var(--jade);background:var(--jade-soft)':i===G.pick?'border-color:var(--bad);color:var(--bad)':'opacity:.55';
     return `<button class="btn" data-gi="${i}" ${ans?'disabled':''} style="${hasHan(o)?"font-family:'Noto Serif SC',serif;font-size:1.2rem;":''}${st}"><small style="opacity:.6;margin-right:6px">${i+1}</small>${esc(o)}</button>`; }).join('')}</div>
   ${ans?`<div class="card" style="margin-top:10px;border-left:4px solid ${G.pick===q.a?'var(--jade)':'var(--bad)'}"><b style="color:${G.pick===q.a?'var(--jade)':'var(--bad)'}">${G.pick===q.a?'Đúng rồi!':'Chưa đúng.'}</b> ${G.pick===q.a?'':`Đáp án: <b style="font-family:'Noto Serif SC',serif">${esc(q.o[q.a])}</b>. `}${esc(q.e)}
     <div style="text-align:right;margin-top:8px"><button class="btn pri" id="gnext">${G.i<N-1?'Câu tiếp':'Xem kết quả'} <small style="opacity:.7">(Space / Enter)</small></button></div></div>`:'<p class="muted small" style="margin-top:8px">Bấm phím <b>1</b>–<b>4</b> để chọn đáp án.</p>'}`;
  $('#gback').onclick=back;
  V.querySelectorAll('[data-gi]').forEach(b=>b.onclick=()=>gramPick(+b.dataset.gi));
  const nb=$('#gnext'); if(nb){ nb.onclick=gramNext; nb.focus({preventScroll:true}); }
}

/* ---------- Luyện viết chữ Hán ---------- */
// Lưu riêng: luyennoi-write-v1 = {v, writing:{[chữ]:{card, step, best, n, last}}, hist:[{t,c,g,m}], set:{grid, newPerDay, day, newToday, lv, hwOnly}}
const WKEY='luyennoi-write-v1', WV=1;
let WD=null, WDP=null, WORDER=null;
function wMigrate(o){
  if(!o||typeof o!=='object') o={};
  if(!o.v){ o.writing=o.writing||o.c||{}; delete o.c; o.v=1; }
  o.writing=o.writing||{}; o.hist=Array.isArray(o.hist)?o.hist:[];
  o.set=Object.assign({grid:'tian',newPerDay:8,day:null,newToday:0,lv:1,hwOnly:false,tab:'char',smode:'copy'},o.set||{});
  o.sent=o.sent||{}; o.shist=Array.isArray(o.shist)?o.shist:[];
  return o;
}
let WR=wMigrate((()=>{ try{ return JSON.parse(localStorage.getItem(WKEY)||'null'); }catch(e){ return null; } })());
function wSave(){ try{ if(WR.hist.length>3000) WR.hist=WR.hist.slice(-3000); localStorage.setItem(WKEY,JSON.stringify(WR)); }catch(e){} markDirty(); }
function loadWD(){ if(WD) return Promise.resolve(WD); if(!WDP) WDP=fetch('data/write.json?v='+DV).then(r=>{ if(!r.ok) throw 0; return r.json(); }).then(j=>(WD=j)).catch(e=>{ WDP=null; throw e; }); return WDP; }
function wOrder(){ // thứ tự chữ theo lộ trình bài học
  if(WORDER) return WORDER; const seen=new Set(), out=[];
  PATH.forEach(L=>L.w.forEach(w=>[...w].forEach(c=>{ if(WD[c]&&!seen.has(c)){ seen.add(c); out.push(c); } })));
  Object.keys(WD).forEach(c=>{ if(!seen.has(c)){ seen.add(c); out.push(c); } });
  return (WORDER=out);
}
function wToday(){ const t=todayN(); if(WR.set.day!==t){ WR.set.day=t; WR.set.newToday=0; } return t; }
function wState(c){ const x=WR.writing[c]; return x&&x.card?x.card:null; }
function wIsDue(c,now,t){ const k=wState(c); if(!k) return false; return (k.q==='learn'||k.q==='relearn')?k.due<=now:k.dd<=t; }
function wPool(){ const s=WR.set; return wOrder().filter(c=>WD[c].lv<=s.lv&&(!s.hwOnly||WD[c].hw)); }
function wQueue(){
  const now=Date.now(), t=wToday();
  const due=Object.keys(WR.writing).filter(c=>WD[c]&&wIsDue(c,now,t)).sort((a,b)=>{ const A=wState(a),B=wState(b); return (A.due||A.dd*864e5)-(B.due||B.dd*864e5); });
  const left=Math.max(0,WR.set.newPerDay-WR.set.newToday);
  const fresh=wPool().filter(c=>!WR.writing[c]).slice(0,left);
  return {due,fresh};
}
function wGrade(m,hint,gaveUp){ return gaveUp||m>5?0:m>=3?1:m>=1?2:3; } // 0 lỗi → Easy; 1–2 → Good; 3–5 → Hard; >5 / bỏ cuộc → Again
const WGN=['Học lại','Khó','Được','Dễ'];
function wRecord(c,g,m,isNew){
  const x=WR.writing[c]||(WR.writing[c]={n:0,best:null,step:0});
  if(isNew&&!x.card){ wToday(); WR.set.newToday++; }
  x.card=srsSchedule(x.card,g,Date.now()); x.n=(x.n||0)+1; x.last=Date.now(); x.best=x.best==null?m:Math.min(x.best,m); x.step=5;
  WR.hist.push({t:Date.now(),c,g,m}); wSave();
}
function wTok(n){ return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); }
function wGridSVG(sz){
  const c=wTok('--line')||'#ccc', mi=WR.set.grid==='mi';
  return `<svg width="${sz}" height="${sz}" style="position:absolute;inset:0;pointer-events:none" aria-hidden="true"><rect x="1" y="1" width="${sz-2}" height="${sz-2}" fill="none" stroke="${c}" stroke-width="2"/>
   <g stroke="${c}" stroke-dasharray="6 6" stroke-width="1"><line x1="${sz/2}" y1="0" x2="${sz/2}" y2="${sz}"/><line x1="0" y1="${sz/2}" x2="${sz}" y2="${sz/2}"/>${mi?`<line x1="0" y1="0" x2="${sz}" y2="${sz}"/><line x1="${sz}" y1="0" x2="0" y2="${sz}"/>`:''}</g></svg>`;
}
function wCanvasSize(){ return Math.max(220,Math.min(340,(V.clientWidth||360)-8)); }
let WW=null; // HanziWriter hiện tại
function wMount(c,opt){
  const box=$('#wbox'); if(!box) return null; const sz=wCanvasSize();
  box.style.width=box.style.height=sz+'px'; box.innerHTML=wGridSVG(sz)+'<div id="wtarget" style="position:absolute;inset:0"></div>';
  ['touchstart','touchmove'].forEach(ev=>box.addEventListener(ev,e=>{ if(e.cancelable) e.preventDefault(); },{passive:false}));
  try{ WW=HanziWriter.create($('#wtarget'),c,Object.assign({width:sz,height:sz,padding:Math.round(sz*.06),strokeColor:wTok('--ink'),radicalColor:wTok('--seal'),outlineColor:wTok('--line'),
    highlightColor:wTok('--jade'),drawingColor:wTok('--ink'),drawingWidth:Math.max(6,Math.round(sz/38)),strokeAnimationSpeed:1,delayBetweenStrokes:250,
    charDataLoader:(ch,ok,err)=>loadStrokes().then(D=>D[ch]?ok(D[ch]):fetch('https://cdn.jsdelivr.net/npm/hanzi-writer-data@2.0/'+encodeURIComponent(ch)+'.json').then(r=>{ if(!r.ok) throw 0; return r.json(); }).then(ok)).catch(err)},opt)); }catch(e){ WW=null; }
  return WW;
}
const WSTEPS=['Hiểu chữ','Xem nét','Tô theo','Viết có gợi ý','Viết nhớ'];
function wCardHTML(c){
  const d=WD[c], hw=d.hw?`<span class="badge b-rev" title="Thuộc danh sách viết tay HSK 3.0">Viết tay ${['','sơ cấp','trung cấp','cao cấp'][d.hw]}</span>`:'';
  const ver=d.verify?`<p class="small" style="margin:6px 0 0;color:var(--warn)">⚠ Cần đối chiếu: ${d.verify.map(v=>({hv:'âm Hán Việt'+(d.hvRef?' (tài liệu khác ghi: '+esc(d.hvRef)+')':''),vi:'nghĩa đơn chữ',rad:'tên bộ thủ'}[v])).join(', ')}.</p>`:'';
  return `<div class="card" style="padding:14px">
    <div class="row" style="gap:14px;align-items:center;flex-wrap:nowrap"><div style="font-family:'Noto Serif SC',serif;font-size:4.2rem;line-height:1">${esc(c)}</div>
     <div><div style="color:var(--jade);font-weight:700;font-size:1.3rem">${esc(d.py)}</div><div style="color:var(--seal);font-weight:800;letter-spacing:.06em">${esc(d.hv)}</div><div>${esc(d.vi)}</div>
     <div class="row" style="gap:6px;margin-top:4px"><span class="badge">HSK ${d.lv}</span>${hw}</div></div></div>
    <div class="small" style="display:grid;grid-template-columns:auto 1fr;gap:4px 10px;margin-top:10px">
     <span class="muted">Bộ thủ</span><span><b style="font-family:'Noto Serif SC',serif;color:var(--seal)">${esc(d.rad)}</b> ${esc(d.rn)}${d.rv?' · '+esc(d.rv):''}</span>
     <span class="muted">Cấu trúc</span><span>${esc(d.idc==='？'?'':d.idc)} ${esc(d.st)}</span>
     <span class="muted">Số nét</span><span>${d.n}</span>
     ${d.comp?`<span class="muted">Thành phần</span><span>${esc(d.comp)}</span>`:''}
     ${d.mn?`<span class="muted">Móc nhớ</span><span>${esc(d.mn)}</span>`:''}</div>
    ${d.ex.length?`<div style="margin-top:10px;display:flex;flex-direction:column;gap:4px">${d.ex.map((x,i)=>`<button class="item" data-wex="${i}" style="min-height:44px"><div><span style="font-family:'Noto Serif SC',serif;font-size:1.1rem">${esc(x[0])}</span> <span style="color:var(--jade)">${esc(x[1])}</span> <span class="muted small">${esc(x[2])}</span></div><span>🔊</span></button>`).join('')}</div>`:''}
    ${ver}</div>`;
}
function wStartLearn(chars,opts){ const q=[...new Set([...chars].filter(c=>WD&&WD[c]))]; if(!q.length){ toast('Chưa có dữ liệu viết cho chữ này.'); return; }
  go('viet',{learn:{q,i:0,step:(opts&&opts.step)||1,review:!!(opts&&opts.review),stats:[]}}); }
function wOpen(chars){ loadWD().then(()=>wStartLearn(chars)).catch(()=>toast('Không tải được dữ liệu viết (cần mạng lần đầu).')); }
function wSession(){ const {due,fresh}=wQueue(); const items=due.map(c=>({c,rev:true})).concat(fresh.map(c=>({c,rev:false})));
  if(!items.length){ toast('Hôm nay đã xong. Có thể học thêm chữ mới bằng cách bấm vào chữ.'); return; }
  go('viet',{learn:{q:items.map(x=>x.c),rev:items.map(x=>x.rev),i:0,step:0,session:true,stats:[]}}); }
function renderWrite(){
  if(!WD){ V.innerHTML='<p class="muted"><span class="spin"></span> Đang tải dữ liệu chữ…</p>'; Promise.all([loadWD(),loadStrokes(),loadHW()]).then(render).catch(()=>{ V.innerHTML='<div class="card"><p>Không tải được dữ liệu luyện viết. Lần đầu cần có mạng; sau đó dùng được khi offline.</p><button class="btn" id="wre">Thử lại</button></div>'; $('#wre').onclick=render; }); return; }
  if(SUB&&SUB.learn) return renderWLearn();
  if(SUB&&SUB.sent) return renderSent();
  const tabs=`<div class="row" style="gap:6px;margin:8px 0 4px"><button class="chip" data-wtab="char" aria-pressed="${WR.set.tab!=='sent'}" style="flex:1;min-height:44px">Từng chữ</button><button class="chip" data-wtab="sent" aria-pressed="${WR.set.tab==='sent'}" style="flex:1;min-height:44px">Viết câu</button></div>`;
  const bindTabs=()=>V.querySelectorAll('[data-wtab]').forEach(b=>b.onclick=()=>{ WR.set.tab=b.dataset.wtab; wSave(); render(); });
  if(WR.set.tab==='sent'){ V.innerHTML=`<h2>Luyện viết chữ Hán</h2>`+tabs+`<div class="row" style="gap:6px;margin-top:6px">${[1,2,3,4,5].map(l=>`<button class="chip" data-wlv="${l}" aria-pressed="${l===WR.set.lv}">Đến HSK ${l}</button>`).join('')}</div>`+renderSentHome(); bindTabs(); V.querySelectorAll('[data-wlv]').forEach(b=>b.onclick=()=>{ WR.set.lv=+b.dataset.wlv; WR.set.sgroup=null; wSave(); render(); }); bindSentHome(); return; }
  const s=WR.set, now=Date.now(), t=wToday(), {due,fresh}=wQueue();
  const pool=wPool(), learned=Object.keys(WR.writing).filter(c=>WR.writing[c].card).length;
  const lvs=[1,2,3,4,5], st=c=>{ const k=wState(c); if(!k) return ''; if(wIsDue(c,now,t)) return 'due'; return k.q==='review'&&k.iv>=21?'mat':'lrn'; };
  const col={due:'background:var(--warn-soft);border-color:var(--warn)',mat:'background:var(--jade);color:var(--surface);border-color:var(--jade)',lrn:'background:var(--jade-soft);border-color:var(--jade)','':''};
  V.innerHTML=`<h2>Luyện viết chữ Hán</h2>${tabs}
   <p class="muted small">Mỗi chữ học qua 5 bước: hiểu chữ → xem nét → tô → viết có gợi ý → viết nhớ. Lịch ôn viết tách riêng với ôn nhận diện ở tab Ôn từ.</p>
   <div class="kpi" style="margin:10px 0"><div><b>${due.length}</b><span>chữ đến hạn ôn</span></div><div><b>${s.newToday}/${s.newPerDay}</b><span>chữ mới hôm nay</span></div><div><b>${learned}</b><span>chữ đã học viết</span></div></div>
   <button class="btn pri" id="wgo" style="width:100%">${due.length+fresh.length?`Bắt đầu: ôn ${due.length} chữ + học ${fresh.length} chữ mới`:'Hôm nay đã xong ✓'}</button>
   <h3 style="margin-top:16px">Chọn phạm vi</h3>
   <div class="row" style="gap:6px">${lvs.map(l=>`<button class="chip" data-wlv="${l}" aria-pressed="${l===s.lv}">Đến HSK ${l}</button>`).join('')}</div>
   <div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap">
    <label class="chip" style="cursor:pointer;min-height:44px;display:inline-flex;align-items:center;gap:6px"><input type="checkbox" id="whw" ${s.hwOnly?'checked':''}> Chỉ chữ viết tay HSK 3.0</label>
    <label class="small">Ô lưới <select id="wgrid" style="min-height:44px"><option value="tian" ${s.grid==='tian'?'selected':''}>田 điền tự cách</option><option value="mi" ${s.grid==='mi'?'selected':''}>米 mễ tự cách</option></select></label>
    <label class="small">Chữ mới/ngày <select id="wnpd" style="min-height:44px">${[...new Set([0,5,8,10,15,20,s.newPerDay])].sort((a,b)=>a-b).map(n=>`<option ${n===s.newPerDay?'selected':''}>${n}</option>`).join('')}</select></label></div>
   <h3 style="margin-top:16px">${pool.length} chữ · bấm vào chữ để học</h3>
   <p class="small muted" style="margin:0 0 6px"><span style="padding:0 6px;border-radius:4px;${col.lrn}">đang học</span> <span style="padding:0 6px;border-radius:4px;${col.due}">đến hạn</span> <span style="padding:0 6px;border-radius:4px;${col.mat}">đã vững</span></p>
   <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(48px,1fr));gap:6px">${pool.map(c=>`<button class="btn" data-wc="${esc(c)}" style="font-family:'Noto Serif SC',serif;font-size:1.35rem;padding:4px;${col[st(c)]}" title="${esc(WD[c].py+' · '+WD[c].hv)}">${esc(c)}</button>`).join('')}</div>`;
  bindTabs(); $('#wgo').onclick=wSession;
  V.querySelectorAll('[data-wlv]').forEach(b=>b.onclick=()=>{ WR.set.lv=+b.dataset.wlv; wSave(); render(); });
  $('#whw').onchange=e=>{ WR.set.hwOnly=e.target.checked; wSave(); render(); };
  $('#wgrid').onchange=e=>{ WR.set.grid=e.target.value; wSave(); };
  $('#wnpd').onchange=e=>{ WR.set.newPerDay=+e.target.value; wSave(); render(); };
  V.querySelectorAll('[data-wc]').forEach(b=>b.onclick=()=>wStartLearn(b.dataset.wc));
}
function renderWLearn(){
  const L=SUB.learn;
  if(L.i>=L.q.length) return renderWDone();
  const c=L.q[L.i], d=WD[c], rev=L.rev?L.rev[L.i]:L.review;
  if(L.step===0) L.step=rev?5:1;
  const step=L.step, N=L.q.length;
  const head=`<div class="row" style="justify-content:space-between"><div class="small muted">${L.session?'Ôn viết hôm nay':'Luyện viết'} · ${L.i+1}/${N}${rev?' · ôn tập':''}</div><button class="btn sm" id="wback">← Danh sách chữ</button></div>
   <div class="row" style="gap:4px;margin:8px 0;flex-wrap:nowrap">${WSTEPS.map((n,k)=>`<button class="chip" data-wst="${k+1}" aria-pressed="${k+1===step}" style="flex:1;font-size:.72rem;padding:6px 2px;min-height:40px" ${rev&&k<4&&!L.peek?'disabled':''}>${k+1}. ${n}</button>`).join('')}</div>`;
  let body='';
  if(step===1){ body=wCardHTML(c)+`<div class="acts" style="margin-top:10px"><button class="btn" id="wsay">🔊 Nghe</button><button class="btn pri" id="wnext">Xem nét →</button></div>`; }
  else {
    const tip={2:`Xem thứ tự ${d.n} nét. Bộ thủ <b style="color:var(--seal)">${esc(d.rad)}</b> tô màu đỏ.`,3:'Tô lên nét mờ theo đúng thứ tự. Sai sẽ được chỉ nét đúng.',4:'Viết khi không có nét mờ. Sai 2 lần ở một nét sẽ hiện gợi ý.',5:'Viết từ trí nhớ, không có gợi ý.'}[step];
    const cue=step===5?`<div style="text-align:center;margin-bottom:6px"><div style="color:var(--jade);font-weight:700;font-size:1.25rem">${esc(d.py)} <button class="btn sm" id="wsay" aria-label="Nghe">🔊</button></div><div>${esc(d.vi)}${d.ex[0]?` <span class="muted small">· trong từ ${esc(d.ex[0][0].replace(c,'＿'))}</span>`:''}</div></div>`
      :`<div class="row" style="justify-content:center;gap:10px;margin-bottom:6px;align-items:baseline"><b style="font-family:'Noto Serif SC',serif;font-size:1.6rem">${esc(c)}</b><span style="color:var(--jade);font-weight:700">${esc(d.py)}</span><span style="color:var(--seal);font-weight:700">${esc(d.hv)}</span><span class="small">${esc(d.vi)}</span><button class="btn sm" id="wsay" aria-label="Nghe">🔊</button></div>`;
    body=`<div class="card" style="padding:12px">${cue}<p class="small muted" style="text-align:center;margin:0 0 8px">${tip}</p>
      <div id="wbox" style="position:relative;margin:0 auto;touch-action:none;user-select:none;-webkit-user-select:none;background:var(--surface);border-radius:8px"></div>
      <div id="wfb" class="small" style="text-align:center;min-height:1.6em;margin-top:6px"></div>
      <div class="acts" style="margin-top:6px;flex-wrap:wrap" id="wacts"></div></div>`;
  }
  V.innerHTML=head+body;
  $('#wback').onclick=()=>{ WW=null; go('viet'); };
  V.querySelectorAll('[data-wst]').forEach(b=>b.onclick=()=>{ L.step=+b.dataset.wst; render(); });
  const say=$('#wsay'); if(say) say.onclick=()=>playRef(c);
  V.querySelectorAll('[data-wex]').forEach(b=>b.onclick=()=>playRef(d.ex[+b.dataset.wex][0]));
  const nx=()=>{ L.step++; render(); window.scrollTo(0,0); };
  if(step===1){ $('#wnext').onclick=nx; playRef(c); return; }
  const acts=$('#wacts'), fb=$('#wfb');
  const setActs=h=>{ acts.innerHTML=h; };
  if(step===2){
    const w=wMount(c,{showCharacter:false,showOutline:true}); if(!w){ fb.textContent='Không khởi tạo được bộ vẽ.'; return; }
    const play=()=>{ w.hideCharacter(); w.animateCharacter(); };
    setActs(`<button class="btn" id="wplay">▶ Xem lại</button><button class="btn" id="wone">Từng nét</button><button class="btn pri" id="wnext">Tô theo →</button>`);
    let k=0; $('#wplay').onclick=()=>{ k=0; play(); };
    $('#wone').onclick=()=>{ if(k===0) w.hideCharacter(); if(k>=d.n){ k=0; w.hideCharacter(); } w.animateStroke(k); fb.textContent=`Nét ${k+1}/${d.n}`; k++; };
    $('#wnext').onclick=nx; setTimeout(play,250); return;
  }
  // 3, 4, 5: viết (quiz)
  const cfg={3:{showOutline:true,showHintAfterMisses:1,highlightOnComplete:true},4:{showOutline:false,showHintAfterMisses:2},5:{showOutline:false,showHintAfterMisses:false}}[step];
  const w=wMount(c,Object.assign({showCharacter:false},cfg)); if(!w){ fb.textContent='Không khởi tạo được bộ vẽ.'; return; }
  let miss=0, hints=0, done=false;
  const finish=(gaveUp)=>{ if(done) return; done=true;
    if(step<5){ fb.innerHTML=miss?`Xong, sai ${miss} lần${hints?`, dùng ${hints} gợi ý`:''}.`:'<b style="color:var(--jade)">Chính xác!</b>';
      setActs(`<button class="btn" id="wagain">Làm lại</button><button class="btn pri" id="wnext">${step===3?'Viết có gợi ý':'Viết nhớ'} →</button>`);
      $('#wagain').onclick=()=>render(); $('#wnext').onclick=nx; setTimeout(()=>{ const b=$('#wnext'); if(b) b.focus({preventScroll:true}); },50); return; }
    const g=wGrade(miss,hints,gaveUp); const isNew=!wState(c); wRecord(c,g,miss,isNew); L.stats.push({c,g,m:miss});
    if(gaveUp){ w.cancelQuiz(); w.showCharacter(); w.animateCharacter(); }
    fb.innerHTML=`<b style="color:${g>=2?'var(--jade)':g===1?'var(--warn)':'var(--bad)'}">${WGN[g]}</b> · ${gaveUp?'bỏ qua':`sai ${miss} nét`} · ôn lại sau ${(()=>{ const k=wState(c); return k.q==='review'?fmtDaysN(k.iv):Math.max(1,Math.round((k.due-Date.now())/MINS))+' phút'; })()}`;
    setActs(`<button class="btn" id="wagain">Viết lại</button><button class="btn pri" id="wnext">${L.i<N-1?'Chữ tiếp':'Xong'} <small style="opacity:.7">(Space / Enter)</small></button>`);
    $('#wagain').onclick=()=>{ L.step=5; render(); };
    $('#wnext').onclick=()=>{ L.i++; L.step=0; L.peek=false; render(); window.scrollTo(0,0); };
    setTimeout(()=>{ const b=$('#wnext'); if(b) b.focus({preventScroll:true}); },50);
  };
  w.quiz({onMistake:s=>{ miss++; if(cfg.showHintAfterMisses&&s.mistakesOnStroke===cfg.showHintAfterMisses) hints++; fb.innerHTML=`<span style="color:var(--bad)">Chưa đúng nét ${s.strokeNum+1}</span> · sai ${miss}`; },
    onCorrectStroke:s=>{ fb.innerHTML=`<span style="color:var(--jade)">Nét ${s.strokeNum+1}/${d.n} ✓</span>${miss?` · sai ${miss}`:''}`; },
    onComplete:()=>finish(false)});
  setActs(step===5?`<button class="btn" id="wgive">Không nhớ, xem đáp án</button>`:`<button class="btn" id="wshow">Xem lại nét</button>`);
  const gb=$('#wgive'); if(gb) gb.onclick=()=>finish(true);
  const sb=$('#wshow'); if(sb) sb.onclick=()=>{ L.step=2; render(); };
}
function renderWDone(){
  const L=SUB.learn, S=L.stats, cnt=[0,0,0,0]; S.forEach(x=>cnt[x.g]++);
  V.innerHTML=`<div class="card" style="text-align:center;padding:22px 14px"><div class="small muted">${L.session?'Ôn viết hôm nay':'Luyện viết'}</div>
    <div style="font-size:2.2rem;font-weight:700;margin:6px 0">${S.length} chữ</div>
    <p class="small">${WGN.map((n,g)=>`${n}: <b>${cnt[g]}</b>`).join(' · ')}</p>
    ${cnt[0]?`<p class="small muted">Chữ cần học lại: <span style="font-family:'Noto Serif SC',serif;font-size:1.2rem">${S.filter(x=>x.g===0).map(x=>esc(x.c)).join(' ')}</span> (sẽ quay lại sau 10 phút)</p>`:''}
    <div class="row" style="justify-content:center;gap:8px;margin-top:10px"><button class="btn pri" id="wmore">Tiếp tục ôn</button><button class="btn" id="wlist">Về danh sách chữ</button></div></div>`;
  $('#wmore').onclick=wSession; $('#wlist').onclick=()=>go('viet');
}
function wKey(e){
  if(SUB&&SUB.sent){ if(e.key==='Enter'||e.key===' '){ const b=$('#snext'); if(b&&document.activeElement!==b){ e.preventDefault(); b.click(); } } return true; }
  if(!(SUB&&SUB.learn)) return false;
  if(e.key==='Enter'||e.key===' '){ const b=$('#wnext'); if(b&&document.activeElement!==b){ e.preventDefault(); b.click(); return true; } }
  return false;
}
function writeStats(){
  const now=Date.now(), t=todayN(), ks=Object.keys(WR.writing).filter(c=>WR.writing[c].card);
  const due=WD?ks.filter(c=>wIsDue(c,now,t)).length:null, mat=ks.filter(c=>{ const k=wState(c); return k.q==='review'&&k.iv>=21; }).length;
  const h30=WR.hist.filter(x=>x.t>now-30*864e5), ok=h30.filter(x=>x.g>=2).length;
  const DAY=864e5, days=[...Array(14)].map((_,k)=>{ const d0=new Date(now-(13-k)*DAY); d0.setHours(0,0,0,0); return {d:d0,n:WR.hist.filter(x=>x.t>=+d0&&x.t<+d0+DAY).length}; });
  return {learned:ks.length,due,mat,acc:h30.length?Math.round(ok/h30.length*100):null,days};
}
function writeProgressHTML(){
  const s=writeStats(), mx=Math.max(1,...s.days.map(d=>d.n));
  return `<h3>Luyện viết</h3>
   <div class="kpi" style="margin:10px 0"><div><b>${s.learned}</b><span>chữ đã học viết</span></div><div><b>${s.mat}</b><span>chữ viết vững (≥ 21 ngày)</span></div><div><b>${s.acc==null?'—':s.acc+'%'}</b><span>viết nhớ đạt (30 ngày)</span></div></div>
   <div class="card"><div class="days">${s.days.map(d=>`<div style="height:${d.n/mx*100}%" title="${d.n} lượt viết"><span>${d.d.getDate()}</span></div>`).join('')}</div><div style="height:18px"></div></div>
   <p class="small muted" style="margin:6px 0 0">Viết câu: <b>${Object.keys(WR.sent||{}).length}</b> câu đã viết${(WR.shist||[]).length?` · điểm TB 20 lần gần nhất <b>${Math.round(WR.shist.slice(-20).reduce((a,x)=>a+x.sc,0)/Math.min(20,WR.shist.length))}%</b>`:''}</p>
   <div class="acts" style="justify-content:flex-start;margin-top:8px"><button class="btn" id="pw-go">Mở Luyện viết</button></div>`;
}
document.addEventListener('click',e=>{ const b=e.target.closest&&e.target.closest('[data-wr]'); if(!b) return; e.preventDefault(); wOpen(b.dataset.wr); });

/* ---------- Luyện viết câu ---------- */
// 3 chế độ: Chép (có nét mờ) → Nghe viết (pinyin + âm thanh) → Dịch viết (chỉ nghĩa tiếng Việt)
const SMODES={copy:{n:'Chép câu',d:'Nhìn câu chữ Hán, viết theo nét mờ.'},dict:{n:'Nghe viết',d:'Nghe và nhìn pinyin, tự viết chữ Hán.'},tran:{n:'Dịch viết',d:'Chỉ xem nghĩa tiếng Việt, tự viết cả câu.'}};
let SENTS=null;
function sentAll(){
  if(SENTS) return SENTS; const seen=new Set(), out=[];
  const add=(zh,py,vi,lv,src,ord)=>{ if(!zh||seen.has(zh)) return; const cs=[...zh].filter(c=>HANRE.test(c)); if(cs.length<2||cs.length>16) return; seen.add(zh); out.push({zh,py:py||'',vi:vi||'',lv,src,ord,cs}); };
  HSK.forEach(G=>G.lessons.forEach((L,li)=>L.items.forEach(it=>add(it.ex,it.exp,it.exv,G.lv,`HSK ${G.lv} · ${L.title}`,G.lv*1000+li))));
  PATH.forEach(L=>{ const g=GRAM[L.n]; if(g) g.p.forEach(p=>p.ex.forEach(x=>add(x[0],x[1],x[2],L.lv,`Ngữ pháp · ${L.t}`,L.lv*1000+500+L.k))); });
  return (SENTS=out.sort((a,b)=>a.ord-b.ord));
}
function sentLearnedRatio(s){ const k=s.cs.filter(c=>WR.writing[c]&&WR.writing[c].card).length; return k/s.cs.length; }
function sentPick(n){
  const lv=WR.set.lv, S=WR.sent||{}, pool=sentAll().filter(s=>s.lv<=lv);
  const fresh=pool.filter(s=>!S[s.zh]).sort((a,b)=>sentLearnedRatio(b)-sentLearnedRatio(a)||a.ord-b.ord);
  const weak=pool.filter(s=>S[s.zh]&&S[s.zh].best<.8).sort((a,b)=>S[a.zh].last-S[b.zh].last);
  return weak.slice(0,Math.ceil(n/3)).concat(fresh).slice(0,n);
}
function wOpenSent(zh){ loadWD().then(()=>{ const s=sentAll().find(x=>x.zh===zh)||{zh,py:'',vi:'',lv:0,src:'',cs:[...zh].filter(c=>HANRE.test(c))}; go('viet',{sent:{q:[s],i:0,mode:WR.set.smode||'copy'}}); }).catch(()=>toast('Không tải được dữ liệu viết (cần mạng lần đầu).')); }
function sentStart(list){ if(!list.length){ toast('Không còn câu phù hợp trong phạm vi này.'); return; } go('viet',{sent:{q:list,i:0,mode:WR.set.smode||'copy'}}); }
function renderSentHome(){
  const S=WR.sent||{}, lv=WR.set.lv, pool=sentAll().filter(s=>s.lv<=lv), done=pool.filter(s=>S[s.zh]), mode=WR.set.smode||'copy';
  const avg=done.length?Math.round(done.reduce((a,s)=>a+S[s.zh].best,0)/done.length*100):null;
  const groups={}; pool.forEach(s=>{ (groups[s.src]=groups[s.src]||[]).push(s); });
  const keys=Object.keys(groups); const cur=WR.set.sgroup&&groups[WR.set.sgroup]?WR.set.sgroup:keys[0];
  return `<div class="kpi" style="margin:10px 0"><div><b>${done.length}</b><span>câu đã viết</span></div><div><b>${avg==null?'—':avg+'%'}</b><span>độ chính xác TB</span></div><div><b>${pool.length}</b><span>câu trong phạm vi</span></div></div>
   <h3>Chế độ</h3><div class="row" style="gap:6px">${Object.entries(SMODES).map(([k,m])=>`<button class="chip" data-smode="${k}" aria-pressed="${k===mode}" style="min-height:44px">${m.n}</button>`).join('')}</div>
   <p class="small muted" style="margin:6px 0 10px">${SMODES[mode].d} Nên đi theo thứ tự: chép → nghe viết → dịch viết.</p>
   <button class="btn pri" id="sgo" style="width:100%">Viết 5 câu (ưu tiên câu có chữ đã học viết)</button>
   <h3 style="margin-top:16px">Chọn câu theo bài</h3>
   <select id="sgrp" style="width:100%;min-height:44px">${keys.map(k=>`<option ${k===cur?'selected':''}>${esc(k)}</option>`).join('')}</select>
   <div class="list" style="margin-top:8px">${(groups[cur]||[]).map(s=>{ const r=S[s.zh]; const col=!r?'':r.best>=.9?'var(--jade)':r.best>=.6?'var(--warn)':'var(--bad)';
     return `<button class="item" data-sz="${esc(s.zh)}" style="min-height:48px"><div><div style="font-family:'Noto Serif SC',serif;font-size:1.1rem">${esc(s.zh)}</div><div class="small muted">${esc(s.vi)}</div></div><span class="small" style="color:${col};font-weight:700">${r?Math.round(r.best*100)+'%':''}</span></button>`; }).join('')}</div>`;
}
function bindSentHome(){
  V.querySelectorAll('[data-smode]').forEach(b=>b.onclick=()=>{ WR.set.smode=b.dataset.smode; wSave(); render(); });
  $('#sgo').onclick=()=>sentStart(sentPick(5));
  $('#sgrp').onchange=e=>{ WR.set.sgroup=e.target.value; wSave(); render(); };
  V.querySelectorAll('[data-sz]').forEach(b=>b.onclick=()=>{ const s=sentAll().find(x=>x.zh===b.dataset.sz); sentStart([s]); });
}
function sentRecord(T){
  const s=T.s, res=T.res, ok=res.filter(r=>r.m<=2&&!r.skip).length, sc=ok/res.length;
  WR.sent=WR.sent||{}; const p=WR.sent[s.zh]; WR.sent[s.zh]={best:Math.max(sc,p?p.best:0),n:(p?p.n:0)+1,last:Date.now(),mode:T.mode};
  WR.shist=WR.shist||[]; WR.shist.push({t:Date.now(),s:s.zh,sc:Math.round(sc*100),mode:T.mode}); if(WR.shist.length>1000) WR.shist=WR.shist.slice(-1000);
  // chữ đã học viết và đang đến hạn: tính luôn là một lượt ôn viết (chỉ khi viết không có nét mờ)
  if(T.mode!=='copy'){ const now=Date.now(), t=todayN(); res.forEach(r=>{ if(r.dup) return; if(WR.writing[r.c]&&WR.writing[r.c].card&&wIsDue(r.c,now,t)) wRecord(r.c,wGrade(r.m,0,r.skip),r.m,false); }); }
  wSave(); return sc;
}
function renderSent(){
  const Q=SUB.sent; if(Q.i>=Q.q.length) return renderSentDone();
  const s=Q.q[Q.i];
  if(!Q.cur||Q.cur.s!==s||Q.cur.mode!==Q.mode){ const seen=new Set(); Q.cur={s,mode:Q.mode,k:0,res:[],peek:false,done:false,units:[...s.zh].map(ch=>({ch,han:HANRE.test(ch)}))}; Q.cur.units.forEach(u=>{ if(u.han){ u.dup=seen.has(u.ch); seen.add(u.ch); } }); }
  const T=Q.cur, hz=T.units.filter(u=>u.han), N=hz.length, cur=hz[T.k], mode=T.mode;
  const head=`<div class="row" style="justify-content:space-between"><div class="small muted">Viết câu · ${SMODES[mode].n} · ${Q.i+1}/${Q.q.length}</div><button class="btn sm" id="sback">← Danh sách câu</button></div>`;
  let hz_i=-1;
  const strip=`<div style="display:flex;flex-wrap:wrap;gap:4px;justify-content:center;margin:10px 0">${T.units.map(u=>{ if(!u.han) return `<span style="font-family:'Noto Serif SC',serif;font-size:1.4rem;align-self:flex-end">${esc(u.ch)}</span>`;
     hz_i++; const r=T.res[hz_i], isCur=hz_i===T.k&&!T.done, show=r||mode==='copy'||T.done;
     const col=r?(r.skip?'var(--bad)':r.m===0?'var(--jade)':r.m<=2?'var(--warn)':'var(--bad)'):'var(--muted)';
     return `<span style="width:36px;height:40px;display:grid;place-items:center;border:${isCur?'2px solid var(--jade)':'1px solid var(--line)'};border-radius:6px;background:var(--surface);font-family:'Noto Serif SC',serif;font-size:1.35rem;color:${r?col:'var(--muted)'};${!r&&mode==='copy'&&!isCur?'opacity:.45':''}">${show?esc(u.ch):''}</span>`; }).join('')}</div>`;
  const prompt=mode==='copy'?`<div style="font-family:'Noto Serif SC',serif;font-size:1.25rem">${esc(s.zh)}</div><div class="small" style="color:var(--jade)">${esc(s.py)}</div><div class="small muted">${esc(s.vi)}</div>`
    :mode==='dict'?`<div style="color:var(--jade);font-weight:600">${esc(s.py)}</div><div class="small muted">${esc(s.vi)}</div>`
    :`<div style="font-weight:600">${esc(s.vi)}</div>${T.peek?`<div class="small" style="color:var(--jade)">${esc(s.py)}</div>`:''}`;
  V.innerHTML=head+`<div class="card" style="padding:12px;text-align:center">${prompt}
     <div class="row" style="justify-content:center;gap:6px;margin-top:6px"><button class="btn sm" id="ssay">🔊 Nghe câu</button>${mode==='tran'&&!T.peek?'<button class="btn sm" id="speek">Gợi ý pinyin</button>':''}</div></div>
   ${strip}
   ${T.done?'':`<div class="card" style="padding:10px"><div class="small muted" style="text-align:center;margin-bottom:6px">Chữ ${T.k+1}/${N}${cur.dup?' · đã viết ở trên, viết lại':''}</div>
     <div id="wbox" style="position:relative;margin:0 auto;touch-action:none;user-select:none;-webkit-user-select:none;background:var(--surface);border-radius:8px"></div>
     <div id="wfb" class="small" style="text-align:center;min-height:1.6em;margin-top:6px"></div>
     <div class="acts" style="margin-top:4px"><button class="btn" id="sskip">${mode==='copy'?'Bỏ qua chữ':'Không nhớ chữ này'}</button></div></div>`}
   <div id="sres"></div>`;
  $('#sback').onclick=()=>{ WW=null; WR.set.tab='sent'; go('viet'); };
  $('#ssay').onclick=()=>playRef(s.zh);
  const pk=$('#speek'); if(pk) pk.onclick=()=>{ T.peek=true; render(); };
  if(T.done) return sentShowResult();
  if(T.k===0&&!T.res.length&&mode!=='copy') playRef(s.zh);
  const cfg=mode==='copy'?{showOutline:true,showHintAfterMisses:1}:{showOutline:false,showHintAfterMisses:3};
  const w=wMount(cur.ch,Object.assign({showCharacter:false},cfg)); const fb=$('#wfb');
  if(!w){ fb.textContent='Không tải được nét của chữ này.'; return; }
  let miss=0, ended=false;
  const next=(skip)=>{ if(ended) return; ended=true; T.res.push({c:cur.ch,m:skip?99:miss,skip:!!skip,dup:cur.dup});
    const go2=()=>{ T.k++; if(T.k>=N){ T.done=true; T.sc=sentRecord(T); } render(); };
    if(skip){ try{ w.cancelQuiz(); }catch(e){} w.showCharacter(); fb.innerHTML=`Chữ đúng: <b style="font-family:'Noto Serif SC',serif;font-size:1.2rem">${esc(cur.ch)}</b>`; setTimeout(go2,1100); }
    else setTimeout(go2,miss?650:350); };
  w.quiz({onMistake:st=>{ miss++; fb.innerHTML=`<span style="color:var(--bad)">Sai nét ${st.strokeNum+1}</span> · ${miss} lỗi`; },
    onCorrectStroke:st=>{ fb.innerHTML=`<span style="color:var(--jade)">✓ nét ${st.strokeNum+1}</span>${miss?` · ${miss} lỗi`:''}`; },
    onComplete:()=>next(false)});
  $('#sskip').onclick=()=>next(true);
}
function sentShowResult(){
  const Q=SUB.sent, T=Q.cur, bad=[...new Set(T.res.filter(r=>r.skip||r.m>=3).map(r=>r.c))];
  const nextMode=T.mode==='copy'?'dict':T.mode==='dict'?'tran':null;
  $('#sres').innerHTML=`<div class="card" style="text-align:center;padding:16px">
    <div style="font-size:2.2rem;font-weight:700">${Math.round(T.sc*100)}%</div>
    <p class="small muted" style="margin:2px 0 8px">${T.res.filter(r=>r.m<=2&&!r.skip).length}/${T.res.length} chữ viết đạt (sai ≤ 2 nét)${T.mode!=='copy'?' · chữ đến hạn ôn viết đã được tính lượt ôn':''}</p>
    ${bad.length?`<p class="small">Chữ cần luyện thêm: <span style="font-family:'Noto Serif SC',serif;font-size:1.3rem;color:var(--bad)">${bad.map(esc).join(' ')}</span></p>`:''}
    <div class="row" style="justify-content:center;gap:8px;flex-wrap:wrap">
     <button class="btn pri" id="snext">${Q.i<Q.q.length-1?'Câu tiếp':'Xong'} <small style="opacity:.7">(Space / Enter)</small></button>
     <button class="btn" id="sagain">Viết lại</button>
     ${nextMode&&T.sc>=.8?`<button class="btn" id="sup">Thử ${SMODES[nextMode].n}</button>`:''}
     ${bad.length?`<button class="btn" id="sbad">Luyện riêng chữ sai</button>`:''}</div></div>`;
  $('#snext').onclick=()=>{ Q.i++; Q.cur=null; render(); window.scrollTo(0,0); };
  $('#sagain').onclick=()=>{ Q.cur=null; render(); };
  const up=$('#sup'); if(up) up.onclick=()=>{ Q.mode=nextMode; Q.cur=null; render(); };
  const sb=$('#sbad'); if(sb) sb.onclick=()=>wStartLearn(bad.join(''));
  setTimeout(()=>{ const b=$('#snext'); if(b) b.focus({preventScroll:true}); },50);
}
function renderSentDone(){
  const Q=SUB.sent, S=WR.sent||{}, rows=Q.q.map(s=>({s,r:S[s.zh]}));
  V.innerHTML=`<div class="card" style="text-align:center;padding:20px 14px"><div class="small muted">Viết câu · ${SMODES[Q.mode].n}</div><div style="font-size:2rem;font-weight:700;margin:6px 0">${Q.q.length} câu</div>
    <div class="list" style="text-align:left;margin-top:8px">${rows.map(({s,r})=>`<div class="item"><div><div style="font-family:'Noto Serif SC',serif">${esc(s.zh)}</div><div class="small muted">${esc(s.vi)}</div></div><b class="small">${r?Math.round(r.best*100)+'%':''}</b></div>`).join('')}</div>
    <div class="row" style="justify-content:center;gap:8px;margin-top:12px"><button class="btn pri" id="smore">Viết 5 câu nữa</button><button class="btn" id="slist">Về danh sách</button></div></div>`;
  $('#smore').onclick=()=>sentStart(sentPick(5)); $('#slist').onclick=()=>{ WR.set.tab='sent'; go('viet'); };
}
document.addEventListener('click',e=>{ const b=e.target.closest&&e.target.closest('[data-ws]'); if(!b) return; e.preventDefault(); wOpenSent(b.dataset.ws); });

/* Tiến bộ */
function weakList(n){ return Object.entries(ST.weak).filter(([k,w])=>w.n>=2&&w.bad>0).map(([k,w])=>({key:k,rate:w.bad/w.n,...w})).sort((a,b)=>b.rate-a.rate||b.bad-a.bad).slice(0,n); }
/* ---------- Dashboard từ vựng: theo cấp, theo ngày, ước tính thi HSK ---------- */
const HSK30=[0,500,1272,2245,3245,4316,5456]; // số từ tích lũy theo chuẩn HSK 3.0 (2021)
const dayKey=t=>{ const d=new Date(t); return d.getFullYear()*10000+(d.getMonth()+1)*100+d.getDate(); };
function wordStage(c){ if(!c) return 'none'; if(c.q==='review') return c.iv>=MATURE?'mature':'young'; if(c.q==='new') return 'none'; return 'learn'; }
function firstDates(){ // ngày bắt đầu học từng từ: c.fd (từ v29); bản cũ thì lấy lần nói đầu tiên hoặc ngày qua bài
  const fh={}; for(const x of ST.hist){ if(x.zh&&!(x.zh in fh)) fh[x.zh]=x.t; }
  const out={};
  for(const [k,c] of Object.entries(SR.c)){ if(k.startsWith('r:')||!c||c.q==='new') continue;
    let t=c.fd||fh[k]; if(!t){ const p=PT.passed[NOF[k]]; if(p&&p.date>1e12) t=p.date; }
    out[k]=t||0; }
  return out; }
let DASHT=null;
function dashboardHTML(){
  const W=allWords(), byLv={};
  for(const w of W){ const L=w.lv; const b=byLv[L]=byLv[L]||{tot:0,mature:0,young:0,learn:0,none:0}; b.tot++; b[wordStage(SR.c[w.id])]++; }
  const lvs=Object.keys(byLv).filter(l=>l!=='CN').map(Number).sort((a,b)=>a-b);
  const known=b=>b.mature+b.young;
  // theo ngày (30 ngày)
  const fd=firstDates(), DAY=864e5, now=Date.now(), days=[...Array(30)].map((_,i)=>{ const d=new Date(now-(29-i)*DAY); d.setHours(0,0,0,0); return {d,k:dayKey(+d),n:0,r:0}; });
  const idx={}; days.forEach((x,i)=>idx[x.k]=i); let unknownDate=0;
  for(const t of Object.values(fd)){ if(!t){ unknownDate++; continue; } const i=idx[dayKey(t)]; if(i!=null) days[i].n++; }
  for(const [k,v] of Object.entries(SR.log||{})){ const i=idx[k]; if(i!=null) days[i].r=v.r||0; }
  const sum=a=>a.reduce((x,y)=>x+y,0), n7=sum(days.slice(-7).map(d=>d.n)), n30=sum(days.map(d=>d.n));
  const rate=n7>0?n7/7:n30>0?n30/30:0, mxN=Math.max(1,...days.map(d=>d.n));
  // mục tiêu
  const tgt=DASHT&&lvs.includes(DASHT)?DASHT:Math.max(lvs[0]||1,...lvs.filter(l=>known(byLv[l])>0));
  const cum=lv=>lvs.filter(l=>l<=lv).reduce((a,l)=>({tot:a.tot+byLv[l].tot,k:a.k+known(byLv[l]),m:a.m+byLv[l].mature}),{tot:0,k:0,m:0});
  const C=cum(tgt), remain=C.tot-C.k, remainM=C.tot-C.m, perDay=rate||SR.newPerDay||10;
  const eta=d=>{ if(d<=0) return 'đã đủ'; const n=Math.ceil(d/perDay); const t=new Date(now+n*DAY); return `~${n} ngày (khoảng ${t.getDate()}/${t.getMonth()+1}/${t.getFullYear()})`; };
  const totalKnown=sum(lvs.map(l=>known(byLv[l]))), cn=byLv.CN;
  const seg=(b,k,col)=>b[k]?`<i style="width:${b[k]/b.tot*100}%;background:${col}" title="${b[k]}"></i>`:'';
  const COL={mature:'var(--jade)',young:'#7fb89a',learn:'#e0b252',none:'var(--line)'};
  return `<h2>Tiến bộ</h2>
   <div class="kpi" style="margin:10px 0"><div><b>${totalKnown}</b><span>từ HSK đã học</span></div><div><b>${n7}</b><span>từ mới 7 ngày qua</span></div><div><b>${rate?rate.toFixed(1):'—'}</b><span>từ/ngày (TB ${n7?'7':'30'} ngày)</span></div></div>
   <h3>Từ vựng theo cấp</h3>
   <div class="card" style="padding:12px">
    <div class="row small" style="gap:12px;flex-wrap:wrap;margin-bottom:8px"><span><b style="color:${COL.mature}">■</b> Đã thuộc vững (ôn cách ≥ ${MATURE} ngày)</span><span><b style="color:${COL.young}">■</b> Đang nhớ</span><span><b style="color:${COL.learn}">■</b> Đang học</span><span><b style="color:var(--line);-webkit-text-stroke:.5px var(--muted)">■</b> Chưa học</span></div>
    ${lvs.map(l=>{ const b=byLv[l], pct=Math.round(known(b)/b.tot*100); return `<div style="margin:8px 0"><div class="row small" style="justify-content:space-between"><b>HSK ${l}</b><span><b>${known(b)}</b>/${b.tot} từ · ${pct}%${b.learn?` · ${b.learn} đang học`:''}</span></div>
      <div style="height:12px;border-radius:99px;overflow:hidden;display:flex;background:var(--line);margin-top:4px">${seg(b,'mature',COL.mature)}${seg(b,'young',COL.young)}${seg(b,'learn',COL.learn)}</div></div>`; }).join('')}
    ${cn?`<div class="row small muted" style="justify-content:space-between;border-top:1px dashed var(--line);margin-top:8px;padding-top:8px"><span>Chuyên ngành sạc &amp; đổi pin</span><span>${known(cn)}/${cn.tot} từ</span></div>`:''}
   </div>
   <h3>Từ mới mỗi ngày (30 ngày)</h3>
   <div class="card"><div class="days" style="gap:2px">${days.map(d=>`<div style="height:${d.n/mxN*100}%" title="${d.d.getDate()}/${d.d.getMonth()+1}: ${d.n} từ mới${d.r?`, ${d.r} lượt ôn`:''}"><span>${d.d.getDate()%5===0?d.d.getDate()+'/'+(d.d.getMonth()+1):''}</span></div>`).join('')}</div><div style="height:18px"></div>
    <p class="small muted" style="margin:6px 0 0">30 ngày: <b>${n30}</b> từ mới · hôm nay: <b>${days[29].n}</b>${days[29].r?` · ${days[29].r} lượt ôn`:''}. Chạm vào cột để xem số liệu.${unknownDate?` ${unknownDate} từ học trước khi app ghi ngày học nên không hiện trên biểu đồ.`:''}</p></div>
   <h3>Ước tính để thi HSK</h3>
   <div class="card" style="padding:12px">
    <div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:10px">${lvs.map(l=>`<button class="chip" data-dt="${l}" aria-pressed="${l===tgt}">HSK ${l}</button>`).join('')}</div>
    <div class="kpi"><div><b>${C.k}</b><span>/${C.tot} từ HSK 1–${tgt} đã học</span></div><div><b>${remain}</b><span>từ cần học thêm</span></div><div><b>${remainM}</b><span>từ chưa thuộc vững</span></div></div>
    <div style="height:10px;border-radius:99px;overflow:hidden;background:var(--line);margin:10px 0 6px"><i style="display:block;height:100%;width:${C.tot?C.k/C.tot*100:0}%;background:var(--jade)"></i></div>
    <p class="small" style="margin:6px 0">Với tốc độ <b>${perDay.toFixed(1)} từ/ngày</b>${rate?'':' (chưa đủ dữ liệu, tạm lấy giới hạn từ mới mỗi ngày trong Cài đặt)'}:<br>• Học hết từ HSK 1–${tgt}: <b>${eta(remain)}</b><br>• Để tất cả thuộc vững, cộng thêm khoảng 3–4 tuần ôn cho các từ học sau cùng.</p>
    <p class="small muted" style="margin:6px 0 0">Theo chuẩn HSK 3.0 (2021), thi HSK ${tgt} cần khoảng <b>${HSK30[tgt]||'—'}</b> từ tích lũy; app hiện có ${C.tot} từ xếp vào HSK 1–${tgt}. App chia cấp theo đề cương HSK mới nhất nên một số từ của chuẩn 2021 nằm ở cấp trên; con số chỉ để tham khảo. Ngoài từ vựng còn cần ngữ pháp, nghe và đọc: hãy làm Thi thử cuối cấp để kiểm tra.</p>
   </div>
   <h3>Luyện nói</h3>`;
}
try{ DASHT=+localStorage.getItem('luyennoi-dasht')||null; }catch(e){}
function renderProgress(){
  const now=Date.now(), DAY=864e5, days=[...Array(14)].map((_,k)=>{ const d0=new Date(now-(13-k)*DAY); d0.setHours(0,0,0,0); const d1=+d0+DAY; const h=ST.hist.filter(x=>x.t>=+d0&&x.t<d1); return {d:d0,n:h.length,avg:h.length?Math.round(h.reduce((a,b)=>a+b.s,0)/h.length):null}; });
  const mx=Math.max(1,...days.map(d=>d.n)), recent=ST.hist.slice(-50), avg=recent.length?Math.round(recent.reduce((a,b)=>a+b.s,0)/recent.length):null;
  const wk=weakList(12);
  V.innerHTML=`${dashboardHTML()}
   <div class="kpi" style="margin:10px 0"><div><b>${ST.hist.length}</b><span>lần nói</span></div><div><b class="${scCls(avg)}">${avg==null?'—':avg}</b><span>điểm TB 50 lần gần nhất</span></div><div><b>${Object.keys(ST.done).length}</b><span>câu/từ đã luyện</span></div></div>
   <h3>14 ngày qua (số lần nói)</h3><div class="card"><div class="days">${days.map(d=>`<div style="height:${d.n/mx*100}%" title="${d.n} lần${d.avg!=null?', TB '+d.avg:''}"><span>${d.d.getDate()}</span></div>`).join('')}</div><div style="height:18px"></div></div>
   <h3>Âm hay sai nhất</h3>${wk.length?`<div class="weak">${wk.map(w=>`<span><b class="han">${esc(w.hz)}</b> ${esc(w.key)} · sai ${w.bad}/${w.n}</span>`).join('')}</div><div class="acts" style="justify-content:flex-start"><button class="btn pri" id="pw-weak">🎯 Luyện các âm này</button></div>`:'<p class="muted small">Chưa đủ dữ liệu.</p>'}
   ${writeProgressHTML()}
   <div class="acts" style="justify-content:flex-start;margin-top:14px"><button class="btn" id="copy">Chép tóm tắt gửi Claude</button></div>`;
  V.querySelectorAll('[data-dt]').forEach(b=>b.onclick=()=>{ DASHT=+b.dataset.dt; try{ localStorage.setItem('luyennoi-dasht',DASHT); }catch(e){} renderProgress(); });
  $('#pw-go').onclick=()=>go('viet');
  const pwk=$('#pw-weak'); if(pwk) pwk.onclick=()=>{ SR.mode='weak'; WK=null; go('on-tu'); };
  $('#copy').onclick=()=>copyText(`Tiến bộ luyện nói tiếng Trung của tôi: ${ST.hist.length} lần nói, điểm trung bình gần đây ${avg??'—'}/100.\nÂm hay sai: ${wk.map(w=>`${w.hz} ${w.key} (sai ${w.bad}/${w.n})`).join(', ')||'chưa có'}.\nHãy giải thích vì sao người Việt hay sai những âm này và cho tôi bài luyện 10 phút.`);
}
function importExtra(d){ // gộp phần mở rộng: lấy bản có nhiều lượt ôn hơn
  if(d._topic){ const X=d._topic; Object.keys(X).forEach(k=>{ if(X[k]&&typeof X[k]==='object'){ TP[k]=TP[k]||{best:0,n:0}; TP[k].best=Math.max(TP[k].best||0,X[k].best||0); TP[k].n=Math.max(TP[k].n||0,X[k].n||0); } }); if(X.rad&&X.rad.ok){ TP.rad.ok=TP.rad.ok||{}; for(const k in X.rad.ok) TP.rad.ok[k]=Math.max(TP.rad.ok[k]||0,X.rad.ok[k]); } tSave(); }
  if(d._srs&&d._srs.c){ for(const k in d._srs.c){ const a=d._srs.c[k], l=SR.c[k]; if(!l||(a.r||0)>(l.r||0)||((a.r||0)===(l.r||0)&&(a.lr||0)>(l.lr||0))){ const fd=Math.min(a.fd||Infinity,(l&&l.fd)||Infinity); SR.c[k]=isFinite(fd)?{...a,fd}:a; } } SR.log=SR.log||{}; for(const k in (d._srs.log||{})){ const a=d._srs.log[k], l=SR.log[k]; SR.log[k]={n:Math.max(a.n||0,(l&&l.n)||0),r:Math.max(a.r||0,(l&&l.r)||0)}; } srsSave(); }
  if(d._path){ const P=d._path; for(const k in (P.passed||{})){ const a=P.passed[k], l=PT.passed[k]; if(!l||(a.best||0)>(l.best||0)) PT.passed[k]=a; }
    PT.gram=PT.gram||{}; for(const k in (P.gram||{})){ const a=P.gram[k], l=PT.gram[k]; if(!l||(a.best||0)>(l.best||0)) PT.gram[k]=a; } pSave(); }
  if(d._write){ const W=wMigrate(JSON.parse(JSON.stringify(d._write))); for(const c in W.writing){ const a=W.writing[c], l=WR.writing[c]; if(!l||(a.n||0)>(l.n||0)) WR.writing[c]=a; }
    const seen=new Set(WR.hist.map(x=>x.t+x.c)); W.hist.forEach(x=>{ if(!seen.has(x.t+x.c)) WR.hist.push(x); }); WR.hist.sort((a,b)=>a.t-b.t);
    for(const z in W.sent){ const a=W.sent[z], l=WR.sent[z]; if(!l||(a.n||0)>(l.n||0)) WR.sent[z]=a; }
    const ss=new Set(WR.shist.map(x=>x.t+x.s)); W.shist.forEach(x=>{ if(!ss.has(x.t+x.s)) WR.shist.push(x); }); WR.shist.sort((a,b)=>a.t-b.t); wSave(); }
}
/* ---------- Đồng bộ giữa các thiết bị qua GitHub Gist (bí mật) ---------- */
const SYKEY='luyennoi-sync-v1', SYFILE='luyen-noi-hsk-sync.json';
var SY={token:'',gist:'',last:0,err:''}; try{ Object.assign(SY,JSON.parse(localStorage.getItem(SYKEY)||'{}')); }catch(e){}
const sySave=()=>{ try{ localStorage.setItem(SYKEY,JSON.stringify(SY)); }catch(e){} };
var SYNCING=false, DIRTY=false, syT=null, syBusy=null;
function markDirty(){ if(SYNCING||!SY||!SY.token) return; DIRTY=true; clearTimeout(syT); syT=setTimeout(()=>syncNow(true),15000); }
function snap(){ return {_v:3,at:Date.now(),prof:ST.prof,hist:ST.hist.slice(-3000),done:ST.done,weak:ST.weak,
  _srs:{c:SR.c,newPerDay:SR.newPerDay,revPerDay:SR.revPerDay,setAt:SR.setAt||0,log:SR.log||{}},_path:PT,_write:WR,_topic:TP}; }
function mergeAll(d){
  if(d.hist){ const seen=new Set(ST.hist.map(x=>x.t+'|'+x.zh)); d.hist.forEach(x=>{ if(!seen.has(x.t+'|'+x.zh)){ ST.hist.push(x); seen.add(x.t+'|'+x.zh); } }); ST.hist.sort((a,b)=>a.t-b.t); }
  for(const k in (d.done||{})) ST.done[k]=Math.max(ST.done[k]||0,d.done[k]||0);
  for(const k in (d.weak||{})){ const a=d.weak[k], l=ST.weak[k]; if(!l||(a.n||0)>(l.n||0)) ST.weak[k]=a; }
  save();
  if(d._srs&&(d._srs.setAt||0)>(SR.setAt||0)){ SR.newPerDay=d._srs.newPerDay??SR.newPerDay; SR.revPerDay=d._srs.revPerDay??SR.revPerDay; SR.setAt=d._srs.setAt; }
  importExtra(d);
}
async function ghApi(path,opt={}){
  const r=await fetch('https://api.github.com'+path,{cache:'no-store',...opt,headers:{'Accept':'application/vnd.github+json','Authorization':'Bearer '+SY.token,...(opt.body?{'Content-Type':'application/json'}:{})}});
  if(r.status===401) throw new Error('Token không hợp lệ hoặc đã hết hạn.');
  if(r.status===403||r.status===404) throw new Error('Token chưa có quyền Gist (cần quyền "gist").');
  if(!r.ok) throw new Error('GitHub trả lỗi '+r.status+'.');
  return r.status===204?null:r.json();
}
async function syncNow(silent){
  if(!SY.token) return false;
  if(syBusy) return syBusy;
  syBusy=(async()=>{
    SYNCING=true; const before=JSON.stringify(snap()._srs.c).length+JSON.stringify(PT).length+JSON.stringify(WR.writing).length+JSON.stringify(TP).length+ST.hist.length;
    try{
      if(!SY.gist){ const L=await ghApi('/gists?per_page=100'); const g=(L||[]).find(x=>x.files&&x.files[SYFILE]); if(g){ SY.gist=g.id; sySave(); } }
      let remote=null;
      if(SY.gist){ const g=await ghApi('/gists/'+SY.gist); const f=g.files&&g.files[SYFILE];
        if(f){ let txt=f.content; if(f.truncated&&f.raw_url) txt=await (await fetch(f.raw_url,{cache:'no-store'})).text(); try{ remote=JSON.parse(txt); }catch(e){} } }
      if(remote) mergeAll(remote);
      const body=JSON.stringify({files:{[SYFILE]:{content:JSON.stringify(snap())}}});
      if(SY.gist) await ghApi('/gists/'+SY.gist,{method:'PATCH',body});
      else { const g=await ghApi('/gists',{method:'POST',body:JSON.stringify({description:'Luyện Nói HSK: tiến độ học (đồng bộ tự động)',public:false,files:{[SYFILE]:{content:JSON.stringify(snap())}}})}); SY.gist=g.id; }
      DIRTY=false; SY.last=Date.now(); SY.err=''; sySave();
      const after=JSON.stringify(SR.c).length+JSON.stringify(PT).length+JSON.stringify(WR.writing).length+JSON.stringify(TP).length+ST.hist.length;
      if(!silent) toast('Đã đồng bộ tiến độ.');
      return after!==before;
    }catch(e){ SY.err=e.message||String(e); sySave(); if(!silent) toast('Đồng bộ lỗi: '+SY.err,4500); return false; }
    finally{ SYNCING=false; syBusy=null; const s=$('#systat'); if(s) s.innerHTML=syStatHTML(); }
  })();
  return syBusy;
}
const safeToRerender=()=>!CUR&&(SUB==null||view==='tien-bo'||view==='cai-dat');
document.addEventListener('visibilitychange',()=>{ if(!SY.token) return;
  if(document.visibilityState==='hidden'){ if(DIRTY) syncNow(true); }
  else if(Date.now()-(SY.last||0)>60000) syncNow(true).then(ch=>{ if(ch&&safeToRerender()) render(); }); });
function syStatHTML(){ if(!SY.token) return 'Chưa kết nối.';
  const t=SY.last?new Date(SY.last).toLocaleString('vi-VN',{hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit'}):'chưa lần nào';
  return `Đã kết nối · đồng bộ lần cuối: <b>${t}</b>${SY.err?`<br><span style="color:var(--seal)">Lỗi gần nhất: ${esc(SY.err)}</span>`:''}`; }
function syncSettingsHTML(){
  return `<h3>Đồng bộ giữa các thiết bị</h3>
   <div class="card list">
    <p class="note" style="margin:0">Tiến độ (ôn từ, bài đã qua, ngữ pháp, luyện viết, chuyên đề, lịch sử luyện nói) được gộp hai chiều qua một Gist bí mật trong tài khoản GitHub của bạn. App tự đồng bộ khi mở, 15 giây sau mỗi lần học và khi chuyển sang ứng dụng khác. Key Azure <b>không</b> được gửi lên.</p>
    <p class="small" id="systat" style="margin:0">${syStatHTML()}</p>
    ${SY.token?`<div class="row"><button class="btn pri" id="sygo">Đồng bộ ngay</button><button class="btn" id="syoff">Ngắt kết nối trên máy này</button></div>`:
    `<ol class="small" style="margin:0;padding-left:18px;line-height:1.6"><li>Mở <a href="https://github.com/settings/tokens/new?scopes=gist&description=Luyen%20Noi%20HSK%20sync" target="_blank" rel="noopener">trang tạo token GitHub</a> (đã chọn sẵn quyền <b>gist</b>). Expiration: chọn <b>No expiration</b> hoặc 1 năm, bấm <b>Generate token</b>.</li><li>Chép token (bắt đầu bằng <code>ghp_</code>) và dán vào ô dưới, bấm <b>Kết nối</b>.</li><li>Trên thiết bị còn lại, dán <b>cùng token đó</b>. App tự tìm đúng Gist và gộp tiến độ.</li></ol>
     <div class="field">GitHub token<input id="sytok" type="password" autocomplete="off" placeholder="ghp_…"></div>
     <div class="row"><button class="btn pri" id="syon">Kết nối</button></div>`}
   </div>`;
}
function bindSyncSettings(){
  const on=$('#syon'); if(on) on.onclick=async()=>{ const t=$('#sytok').value.trim(); if(!/^(ghp_|github_pat_|gho_)/.test(t)){ toast('Token GitHub phải bắt đầu bằng ghp_ hoặc github_pat_.'); return; }
    SY={token:t,gist:'',last:0,err:''}; sySave(); on.disabled=true; on.textContent='Đang kết nối…';
    await syncNow(false); if(SY.err){ SY.token=''; sySave(); } render(); };
  const go=$('#sygo'); if(go) go.onclick=async()=>{ go.disabled=true; await syncNow(false); render(); };
  const off=$('#syoff'); if(off) off.onclick=()=>{ SY={token:'',gist:'',last:0,err:''}; sySave(); toast('Đã ngắt kết nối trên máy này. Tiến độ trên máy vẫn giữ nguyên.'); render(); };
}
function copyText(t){ (navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(()=>toast('Đã chép. Mở Claude và dán vào khung chat.'),()=>{ const a=document.createElement('textarea'); a.value=t; document.body.appendChild(a); a.select(); try{ document.execCommand('copy'); toast('Đã chép.'); }catch(e){ toast('Không chép được.'); } a.remove(); }); }
/* Cài đặt */
const REGIONS=['southeastasia','eastasia','japaneast','koreacentral','centralindia','australiaeast','westeurope','northeurope','eastus','eastus2','westus','westus2','centralus'];
function renderSettings(){
  V.innerHTML=`<h2>Cài đặt</h2>
   <h3>Chấm phát âm bằng Azure (miễn phí 5 giờ/tháng)</h3>
   <div class="card list">
    <div class="field">Key (Key 1 của tài nguyên Speech)<input id="k" type="password" autocomplete="off" value="${esc(ST.az.key)}" placeholder="Dán key vào đây"></div>
    <div class="field">Khu vực (Region)<select id="rg">${REGIONS.map(r=>`<option ${r===ST.az.region?'selected':''}>${r}</option>`).join('')}</select></div>
    <div class="row"><button class="btn pri" id="test">Lưu &amp; kiểm tra</button><span id="tr" class="small muted">${ST.az.ok?'✓ Đã kết nối':''}</span></div>
    <p class="note">Key chỉ lưu trên máy này, không gửi đi đâu ngoài máy chủ Azure của Microsoft. Lần kiểm tra dùng một câu giọng mẫu có sẵn, không cần nói.</p>
    <details><summary><b>Cách lấy key miễn phí (5 phút)</b></summary><ol class="steps">
     <li>Vào <b>portal.azure.com</b>, đăng ký tài khoản Microsoft Azure miễn phí (cần thẻ để xác minh; gói Free không trừ tiền).</li>
     <li>Ô tìm kiếm trên cùng → gõ <b>Speech services</b> → <b>Create</b>.</li>
     <li>Resource group: tạo mới (ví dụ <i>luyen-noi</i>). Region: <b>Southeast Asia</b>. Name: tên bất kỳ. <b>Pricing tier: Free F0</b>.</li>
     <li>Create → đợi xong → <b>Go to resource</b> → mục <b>Keys and Endpoint</b> → chép <b>KEY 1</b> và <b>Location/Region</b>.</li>
     <li>Dán key ở trên, chọn đúng Region, bấm <b>Lưu &amp; kiểm tra</b>.</li></ol>
     <p class="note">Gói F0 tự dừng khi hết 5 giờ/tháng (không tính tiền). Mỗi câu khoảng 2–5 giây → vài nghìn lần chấm/tháng.</p></details>
   </div>
${syncSettingsHTML()}
   <h3>Giới hạn mỗi ngày</h3>
   <div class="card list">
    <div class="field">Từ mới tối đa mỗi ngày (Ôn từ)<input id="lnew" type="number" inputmode="numeric" min="0" max="200" value="${SR.newPerDay}"></div>
    <div class="field">Lượt ôn tối đa mỗi ngày (Ôn từ), 0 = không giới hạn<input id="lrev" type="number" inputmode="numeric" min="0" max="1000" value="${SR.revPerDay||0}"></div>
    <div class="field">Chữ mới tối đa mỗi ngày (Luyện viết)<input id="lwnew" type="number" inputmode="numeric" min="0" max="100" value="${WR.set.newPerDay}"></div>
    <p class="note" style="margin:0">Hôm nay: đã học ${dayS().n} từ mới, ôn ${dayS().rv||0} lượt; luyện viết ${WR.set.newToday||0} chữ mới. Từ đang học dở (bước 1 phút / 10 phút) luôn được ôn tiếp, không tính vào giới hạn. Từ quá hạn do giới hạn sẽ dồn sang hôm sau.</p>
    <div class="row"><button class="btn pri" id="lsv">Lưu giới hạn</button></div>
   </div>
   <h3>Hồ sơ</h3>
   <div class="card list">
    <div class="field">Tên tiếng Trung<input id="nm" value="${esc(ST.prof.name)}"></div>
    <div class="field">Tốc độ giọng mẫu<select id="rt">${[[0.8,'Chậm'],[0.9,'Hơi chậm'],[1,'Bình thường']].map(([v,l])=>`<option value="${v}" ${ST.rate==v?'selected':''}>${l}</option>`).join('')}</select></div>
    <div class="row"><button class="btn" id="sv">Lưu</button><button class="btn" id="exp">Xuất tiến độ</button><label class="btn" style="cursor:pointer">Nhập tiến độ từ file<input type="file" id="imp" accept=".json,.txt,application/json,text/plain" hidden></label></div>
    <div class="field">Đồng bộ từ Sổ Từ HSK: dán đoạn đã sao chép từ mục “Xuất tiến trình sang ứng dụng Luyện nói”<textarea id="swin" placeholder="Dán đoạn JSON vào đây" style="min-height:90px;font-size:.8rem"></textarea></div>
    <div class="row"><button class="btn" id="swgo">Nhập đoạn đã dán</button><label class="btn" style="cursor:pointer">Chọn file Sổ Từ HSK<input type="file" id="swf" accept=".json,.txt,application/json,text/plain" hidden></label></div>
    <p class="note" style="margin-top:0">Nút “Nhập tiến độ từ file” nhận cả file xuất của ứng dụng này lẫn file tiến trình Sổ Từ HSK (.json hoặc .txt), tự nhận ra loại file.</p>
    <p class="note">Tiến độ lưu trong trình duyệt của máy này. Dùng Xuất/Nhập để chuyển sang máy khác. Phiên bản ứng dụng: v30.</p>
   </div>`;
  $('#test').onclick=async()=>{ ST.az.key=$('#k').value.trim(); ST.az.region=$('#rg').value; ST.az.ok=false; save(); const tr=$('#tr');
    if(!ST.az.key){ tr.textContent='Chưa nhập key.'; render(); return; }
    
    tr.innerHTML='<span class="spin"></span> Đang kiểm tra…';
    try{ const T='您好！我叫乔。'; const b=await refBuffer(T); if(!b) throw new Error('chưa tải được giọng mẫu, kiểm tra mạng rồi thử lại'); const x=await to16k(b); const j=await azAssess(x,T); if(j&&j.nomatch) throw new Error('Azure không nhận ra giọng mẫu'); const r=azPerChar(j,T);
      if(!r) throw new Error('Không có kết quả'); ST.az.ok=true; save(); tr.textContent=`✓ Kết nối được. Giọng mẫu “您好！我叫乔。” đạt ${Math.round(r.pron)} điểm.`; $('#azb').textContent='Chấm Azure'; $('#azb').classList.add('on'); }
    catch(e){ tr.textContent='✗ Chưa được: '+(/401|403|Unauthorized|invalid subscription/i.test(e.message)?'key hoặc region chưa đúng.':e.message); } };
  bindSyncSettings();
  $('#lsv').onclick=()=>{ const cl=(v,a,b,d)=>{ v=parseInt(v,10); return isNaN(v)?d:Math.min(b,Math.max(a,v)); };
    SR.newPerDay=cl($('#lnew').value,0,200,20); SR.revPerDay=cl($('#lrev').value,0,1000,0); WR.set.newPerDay=cl($('#lwnew').value,0,100,8);
    SR.setAt=Date.now(); SR.cur=null; SR.shown=false; srsSave(); wSave(); toast(`Đã lưu: ${SR.newPerDay} từ mới, ${SR.revPerDay||'không giới hạn'} lượt ôn, ${WR.set.newPerDay} chữ viết mới mỗi ngày.`); render(); };
  $('#sv').onclick=()=>{ ST.prof.name=$('#nm').value.trim()||'乔'; ST.rate=+$('#rt').value; save(); toast('Đã lưu.'); };
  $('#exp').onclick=()=>{ const d={...ST,az:{region:ST.az.region},_v:2,_srs:{c:SR.c,newPerDay:SR.newPerDay,revPerDay:SR.revPerDay,log:SR.log||{}},_path:PT,_write:WR,_topic:TP}; const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([JSON.stringify(d)],{type:'application/json'})); a.download='luyen-noi-tien-do.json'; a.click(); };
  const swImport=d=>{
    if(!d||d.src!=='so-tu-hsk'||!d.c){ toast('Đây không phải tiến trình của Sổ Từ HSK.'); return false; }
    let nc=0, np=0;
    for(const k in d.c){ const hz=k.replace(/^w:/,''); if(!/^[\u3400-\u9fff]+$/.test(hz)) continue; const a=d.c[k], l=SR.c[hz];
      if(!l || (a.r||0)>(l.r||0)){ SR.c[hz]={q:a.q,st:a.st||0,iv:a.iv||0,ef:a.ef||2.5,r:a.r||0,l:a.l||0,due:a.due,dd:a.dd}; nc++; } }
    for(const k in (d.passed||{})){ const a=d.passed[k], l=PT.passed[k]; if(!l||(a.best||0)>(l.best||0)){ PT.passed[k]={best:a.best||0,date:a.date||Date.now()}; np++; } }
    pSave(); srsSave(); toast(`Đã nhập ${nc} thẻ và ${np} bài đã qua từ Sổ Từ HSK.`); render(); return true;
  };
  const parseTxt=t=>{ t=String(t||'').replace(/^\uFEFF/,'').trim(); try{ return JSON.parse(t); }catch(e){} const i=t.indexOf('{'), j=t.lastIndexOf('}'); if(i>=0&&j>i){ try{ return JSON.parse(t.slice(i,j+1)); }catch(e){} } return null; };
  $('#swgo').onclick=()=>{ const d=parseTxt($('#swin').value); if(!d){ toast('Đoạn dán không phải JSON hợp lệ.'); return; } if(swImport(d)) $('#swin').value=''; };
  $('#swf').onchange=async e=>{ const f=e.target.files[0]; e.target.value=''; if(!f) return; const d=parseTxt(await f.text()); if(!d){ toast('File không đọc được (không phải JSON).'); return; } swImport(d); };
  $('#imp').onchange=async e=>{ const f=e.target.files[0]; e.target.value=''; if(!f) return; const d=parseTxt(await f.text());
    if(!d){ toast('File không hợp lệ (không phải JSON).'); return; }
    if(d.src==='so-tu-hsk'){ swImport(d); return; }
    if(!(d.hist||d.done||d._srs||d._path||d._write||d._topic)){ toast('File này không chứa tiến độ của ứng dụng.'); return; }
    try{ mergeAll(d);
      const n=d._srs&&d._srs.c?Object.keys(d._srs.c).length:0; toast(`Đã nhập tiến độ${n?` (${n} thẻ ôn từ)`:''}.`); render(); }catch(err){ toast('File không hợp lệ.'); } };
}
window.addEventListener('hashchange',()=>{ const h=location.hash.slice(1); if(h&&h!==view&&['hoi-thoai','luyen','on-tu','tu-dien','viet','tien-bo','cai-dat'].includes(h)) go(h); });
document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey) return;
  const tg=e.target; if(tg&&(/^(INPUT|TEXTAREA|SELECT)$/.test(tg.tagName)||tg.isContentEditable)) return;
  if(view==='viet'){ wKey(e); return; }
  if(view==='luyen'&&SUB&&SUB.gram&&SUB.gram.mode==='quiz'){ gramKey(e); return; }
  if(view==='luyen'&&SUB&&SUB.topic&&SUB.topic.mode==='quiz'){ topicKey(e); return; }
  if(view==='luyen'&&SUB&&SUB.ptest&&!SUB.ptest.done){
    if(['1','2','3','4'].includes(e.key)){ const b=V.querySelector(`[data-i="${+e.key-1}"]`); if(b){ e.preventDefault(); b.click(); } }
    return;
  }
  if(view!=='on-tu'||SUB) return;
  const t=e.target; if(t&&(/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)||t.isContentEditable)) return;
  if(SR.mode==='listen'||SR.mode==='weak'){ modeKey(e); return; }
  if(!SR.cur) return;
  if(e.key==='z'||e.key==='Z'){ if(SR.undo){ e.preventDefault(); srsUndo(); } return; }
  if(!SR.shown){ if(e.key===' '||e.key==='Enter'){ e.preventDefault(); SR.shown=true; renderSRS(); if(SR.cur) playRef(SR.cur.hz); } return; }
  if(['1','2','3','4'].includes(e.key)){ e.preventDefault(); srsGrade(+e.key-1); return; }
  const k=e.key.toLowerCase();
  if(k==='s'){ e.preventDefault(); playRef(SR.cur.hz); }
  else if(k==='e'&&SR.cur.ex){ e.preventDefault(); playRef(SR.cur.ex); }
});
document.addEventListener('visibilitychange',()=>{ if(document.hidden&&!REC.on) micClose(); });

/* ---------- Hán Việt, bộ thủ, thứ tự nét ---------- */
/* ---------- Bảng học chữ theo mẫu Sổ Từ HSK: câu ví dụ, thứ tự viết, bộ thủ + Hán Việt + cách nhớ ---------- */
const capF=s=>{ s=String(s||''); return s.charAt(0).toUpperCase()+s.slice(1); };
function ensureWD(fn){ if(!WD) loadWD().then(fn).catch(()=>{}); }
function radCardHTML(c){
  const D=WD||{}, d=D[c]; if(!d) return '';
  const parts=String(d.comp||'').split('+').map(p=>{ const m=p.trim().match(/^(\S)\s*(.*)$/u); return m?{ch:m[1],mean:m[2]}:null; }).filter(Boolean);
  const chip=(ch,label,mean,red)=>`<div style="display:flex;align-items:center;gap:8px;background:var(--surface);border:1px solid var(--line);border-radius:8px;padding:5px 9px"><b style="font-family:'Noto Serif SC',serif;font-size:1.35rem;line-height:1;${red?'color:var(--seal)':''}">${esc(ch)}</b><span class="small"><b style="${red?'color:var(--seal)':''}">${esc(label)}</b>${mean?`: ${esc(mean)}`:''}</span></div>`;
  const rows=[];
  if(d.rad) rows.push(chip(d.rad,'bộ '+capF(d.rn),d.rv,true));
  parts.filter(p=>p.ch!==d.rad).forEach(p=>{ const e=D[p.ch]; rows.push(chip(p.ch,e?'chữ '+capF(String(e.hv).toLowerCase()):'thành phần',p.mean,false)); });
  return `<div style="display:flex;gap:12px;align-items:flex-start;border:1px solid var(--line);border-radius:12px;padding:10px 12px;background:var(--sunk)">
    <div style="font-family:'Noto Serif SC',serif;font-size:2.6rem;line-height:1">${esc(c)}</div>
    <div style="display:flex;flex-direction:column;gap:6px;flex:1;min-width:0">
      <div><b style="color:var(--seal);letter-spacing:.06em">${esc(d.hv)}</b> <span class="small" style="color:var(--jade)">${esc(d.py)}</span> <span class="small muted">· ${esc(d.vi)}</span></div>
      ${rows.map((r,k)=>(k?'<span class="small muted" style="margin:-3px 0 -3px 4px">+</span>':'')+r).join('')}
      <div class="small muted">Cấu trúc: ${esc(d.st||'')} · ${d.n} nét</div>
      ${d.mn?`<div class="small"><b>Cách nhớ:</b> ${esc(d.mn)}</div>`:''}
    </div></div>`;
}
function studyHTML(hz,ex){
  const cs=[...new Set([...hz].filter(c=>HANRE.test(c)))];
  const lab=t=>`<div class="small muted" style="font-weight:700;letter-spacing:.06em;text-transform:uppercase;margin-bottom:6px">${t}</div>`;
  const exH=ex&&ex.zh?`<div>${lab('Câu ví dụ')}<div style="background:var(--sunk);border-radius:10px;padding:10px 12px"><div class="row" style="justify-content:space-between;align-items:flex-start;flex-wrap:nowrap"><div style="font-family:'Noto Serif SC',serif;font-size:1.25rem;line-height:1.9">${segHTML(ex.zh)}</div><button class="btn sm" id="stu-exs" title="Nghe câu ví dụ (E)">🔊</button></div><div id="tok-info"></div><div class="small" style="color:var(--jade)">${esc(ex.exp||'')}</div><div class="small muted">${esc(ex.exv||'')}</div></div></div>`:'';
  const radH=WD?cs.map(radCardHTML).join(''):'<p class="small muted"><span class="spin"></span> Đang tải bộ thủ…</p>';
  return `<div style="display:flex;flex-direction:column;gap:14px">${exH}
    <div>${lab('Thứ tự viết')}<div id="stu-strokes"></div><div class="small muted" style="margin-top:4px">Nét đỏ là bộ thủ.</div></div>
    <div>${lab('Nhớ chữ theo bộ thủ')}<div class="small muted" style="margin-bottom:6px"><b style="color:var(--seal)">bộ</b> = một trong 214 bộ thủ · <b>chữ</b> = thành phần là một chữ riêng, thường gợi âm</div><div style="display:flex;flex-direction:column;gap:8px">${radH}</div></div></div>`;
}
function bindStudy(hz,ex){
  bindTokens();
  const b=$('#stu-exs'); if(b) b.onclick=()=>{ if(ex&&ex.zh) playRef(ex.zh); };
  if($('#stu-strokes')) showStrokes(hz,'#stu-strokes',true);
}
/* ---------- Từ điển: tra theo chữ Hán / pinyin / tiếng Việt / Hán Việt ---------- */
let DIDX=null, DQ='', DSEL=null;
const unmark=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').toLowerCase();
const words_=s=>' '+String(s||'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()+' ';
function dictIndex(){
  if(DIDX) return DIDX;
  const m=new Map();
  for(const w of allWords()){ if(!m.has(w.hz)) m.set(w.hz,{hz:w.hz,py:w.py,vi:w.vi,em:w.em,ex:w.ex,exp:w.exp,exv:w.exv,lv:w.lv,hsk:true}); else { const e=m.get(w.hz); if(!e.ex&&w.ex) Object.assign(e,{ex:w.ex,exp:w.exp,exv:w.exv}); } }
  for(const [c,d] of Object.entries(WD||{})){ if(!m.has(c)) m.set(c,{hz:c,py:d.py,vi:d.vi,lv:d.lv,hsk:false}); }
  DIDX=[...m.values()].map(e=>{ const hv=[...e.hz].map(c=>HZD[c]?HZD[c].hv:(WD&&WD[c]?WD[c].hv:'')).filter(Boolean).join(' ');
    return Object.assign(e,{hv,_py:unmark(e.py).replace(/[\s'’·-]/g,''),_pyt:String(e.py||'').toLowerCase().replace(/[\s'’·-]/g,''),_vi:words_(e.vi),_viu:words_(unmark(e.vi)),_vis:String(e.vi||'').toLowerCase().split(/[,;，；()（）]/).map(x=>x.trim()).filter(Boolean),_hv:words_(hv),_hvu:words_(unmark(hv))}); });
  return DIDX;
}
function dictSearch(q){
  q=String(q||'').trim(); if(!q) return [];
  const I=dictIndex(), out=[];
  if(HANRE.test(q)){
    const h=[...q].filter(c=>HANRE.test(c)).join('');
    for(const e of I){ let s=0;
      if(e.hz===h) s=1000; else if(e.hz.startsWith(h)) s=600; else if(e.hz.includes(h)) s=400; else if([...h].some(c=>e.hz===c)) s=300;
      if(s) out.push([s-e.hz.length,e]); }
  } else {
    const ql=q.toLowerCase(), marked=ql!==unmark(ql), vn=/[ơưđăâêô]|[\u0309\u0303\u0323]/.test(ql.normalize('NFD')), qp=vn?'':unmark(ql).replace(/[\s'’·\-0-9]/g,''), qpt=ql.replace(/[\s'’·\-0-9]/g,'');
    const qw=' '+ql.replace(/[^\p{L}\p{N}]+/gu,' ').trim()+' ', qwu=unmark(qw);
    for(const e of I){ let s=0;
      if(qp){ if(marked&&e._pyt===qpt) s=Math.max(s,950); if(e._py===qp) s=Math.max(s,marked?700:900); else if(qp.length>=2&&e._py.startsWith(qp)) s=Math.max(s,500); }
      if(e._vis.includes(ql)) s=Math.max(s,850);
      if(e._vi.includes(qw)) s=Math.max(s,800); else if(!marked&&e._viu.includes(qwu)) s=Math.max(s,600);
      if(e._hv.includes(qw)) s=Math.max(s,e.hz.length===1?780:650); else if(!marked&&e._hvu.includes(qwu)) s=Math.max(s,e.hz.length===1?560:450);
      if(!s&&ql.length>=3&&(marked?e._vi:e._viu).includes(marked?ql:unmark(ql))) s=200;
      if(s) out.push([s+(e.hsk?20:0)-e.hz.length*3-(e.lv||6),e]); }
  }
  return out.sort((a,b)=>b[0]-a[0]).slice(0,60).map(x=>x[1]);
}
function dictListHTML(q){
  if(!q.trim()) return `<div class="card"><p class="small muted" style="margin:0 0 8px">Gõ chữ Hán, pinyin (có hoặc không dấu) hoặc tiếng Việt. Ví dụ:</p><div class="row" style="flex-wrap:wrap;gap:6px">${['便宜','pianyi','rẻ','tiện','xiànzài','cảm ơn'].map(x=>`<button class="btn sm" data-dq="${esc(x)}">${esc(x)}</button>`).join('')}</div></div>`;
  const r=dictSearch(q);
  if(!r.length) return `<div class="card"><p class="muted small" style="margin:0">Không tìm thấy “${esc(q)}” trong bộ từ HSK 1–6 và ${Object.keys(WD||{}).length} chữ Hán thường dùng.</p></div>`;
  return `<p class="small muted" style="margin:0 0 6px">${r.length>=60?'60+':r.length} kết quả</p><div class="list">${r.map(e=>`<button class="item" data-dsel="${esc(e.hz)}"><div><div class="z">${esc(e.hz)} <span class="small" style="color:var(--seal);font-weight:700;letter-spacing:.05em">${esc(e.hv)}</span></div><div class="p">${esc(e.py)}</div><div class="v">${esc(e.vi)}</div></div><span class="badge">${e.hsk?lvLabel(e.lv):'chữ'}</span></button>`).join('')}</div>`;
}
function dictEx(e){ if(e.ex) return {zh:e.ex,exp:e.exp,exv:e.exv}; const w=dictIndex().find(x=>x.ex&&x.hz.includes(e.hz)); return w?{zh:w.ex,exp:w.exp,exv:w.exv}:null; }
function dictDetailHTML(e){
  const X=dictEx(e);
  const cs=[...e.hz].filter(c=>HANRE.test(c));
  const comp=cs.length===1&&WD&&WD[e.hz]&&WD[e.hz].ex&&WD[e.hz].ex.length?`<div><div class="small muted" style="font-weight:700;letter-spacing:.06em;text-transform:uppercase;margin-bottom:6px">Từ ghép thường gặp</div><div class="row" style="flex-wrap:wrap;gap:6px">${WD[e.hz].ex.map(x=>`<button class="btn sm" data-dsel="${esc(x[0])}" style="flex-direction:column;align-items:flex-start;gap:0"><b style="font-family:'Noto Serif SC',serif;font-size:1.05rem">${esc(x[0])}</b><span class="small" style="color:var(--jade)">${esc(x[1])}</span><span class="small muted">${esc(x[2])}</span></button>`).join('')}</div></div>`:'';
  const inSrs=e.hsk&&SR.c[e.hz];
  return `<div class="card" style="padding:0;overflow:hidden">
    <div class="row" style="justify-content:space-between;padding:10px 14px"><button class="btn sm" id="dback">← Kết quả</button><span class="small muted">${e.hsk?lvLabel(e.lv):'Chữ Hán thường dùng'}</span></div>
    <div style="text-align:center;padding:6px 14px 12px"><div style="font-size:5rem;line-height:1.1;font-family:'Noto Serif SC',serif">${esc(e.hz)}</div>
      <div style="margin-top:6px;color:var(--jade);font-weight:600;font-size:1.2rem">${esc(e.py)}</div>
      <div style="font-size:1.15rem;font-weight:600;margin-top:4px">${esc(e.vi)} <span style="font-size:1.5rem">${esc(e.em||'')}</span></div>
      <div style="margin-top:6px">${hvTag(e.hz)}</div>
      <div class="row" style="justify-content:center;margin-top:10px;flex-wrap:wrap"><button class="btn sm" id="dplay">${SPK} Nghe</button><button class="btn sm" id="dslow">Nghe chậm</button>${e.hsk?`<button class="btn sm" id="dsrs" ${inSrs?'disabled':''}>${inSrs?'✓ Đã có trong Ôn từ':'＋ Thêm vào Ôn từ'}</button>`:''}</div></div>
    <div style="border-top:1px dashed var(--line);padding:14px;display:flex;flex-direction:column;gap:14px">
      ${studyHTML(e.hz,X)}
      ${comp}
      <div class="row" style="justify-content:center;flex-wrap:wrap"><button class="btn sm" data-wr="${esc(cs.join(''))}">🖌 Luyện viết chữ này</button>${X?`<button class="btn sm" data-ws="${esc(X.zh)}">🖌 Viết câu ví dụ</button>`:''}</div>
    </div></div>`;
}
function dictShow(){
  const box=$('#dres'); if(!box) return;
  if(DMODE==='check'&&!DSEL){ box.innerHTML=checkHTML(); bindCheck(); return; }
  const e=DSEL&&dictIndex().find(x=>x.hz===DSEL);
  if(e){ box.innerHTML=dictDetailHTML(e);
    $('#dback').onclick=()=>{ DSEL=null; dictShow(); };
    $('#dplay').onclick=()=>playRef(e.hz);
    $('#dslow').onclick=async()=>{ const b=await refBuffer(e.hz).catch(()=>null); if(b) playBuf(b,0.75); else playRef(e.hz); };
    const a=$('#dsrs'); if(a) a.onclick=()=>{ if(SR.c[e.hz]) return; SR.c[e.hz]=srsSchedule(null,0,Date.now()); srsSave(); a.disabled=true; a.textContent='✓ Đã có trong Ôn từ'; toast('Đã thêm vào Ôn từ'); };
    bindStudy(e.hz,dictEx(e));
    window.scrollTo(0,0);
  } else box.innerHTML=dictListHTML(DQ);
}
/* ---------- Nhận dạng chữ viết tay (tự viết, dùng medians trong strokes.json) ---------- */
const HWK=10; let HWREF=null;
function hwResample(pts,k=HWK){
  if(pts.length===1) return Array(k).fill(pts[0]);
  const L=[0]; for(let i=1;i<pts.length;i++) L.push(L[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));
  const T=L[L.length-1]||1, out=[]; let j=0;
  for(let i=0;i<k;i++){ const t=T*i/(k-1); while(j<L.length-2&&L[j+1]<t) j++; const seg=(L[j+1]-L[j])||1, a=Math.min(1,Math.max(0,(t-L[j])/seg)); out.push([pts[j][0]+(pts[j+1][0]-pts[j][0])*a,pts[j][1]+(pts[j+1][1]-pts[j][1])*a]); }
  return out;
}
function hwNorm(strokes){ // strokes: [[x,y],...] màn hình (y xuống dưới) → khung 0..1, giữ tỉ lệ
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9; for(const s of strokes) for(const [x,y] of s){ x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y); }
  const sz=Math.max(x1-x0,y1-y0,1e-6), ox=(sz-(x1-x0))/2, oy=(sz-(y1-y0))/2;
  return strokes.map(s=>hwResample(s.map(([x,y])=>[(x-x0+ox)/sz,(y-y0+oy)/sz])));
}
function hwBuild(){ if(HWREF) return HWREF; HWREF=[];
  for(const [c,d] of Object.entries(STK||{})){ if(!d.medians||!d.medians.length) continue; HWREF.push({c,s:hwNorm(d.medians.map(m=>m.map(([x,y])=>[x,900-y])))}); }
  return HWREF; }
function hwCost(a,b){ let s=0; for(let i=0;i<HWK;i++) s+=Math.hypot(a[i][0]-b[i][0],a[i][1]-b[i][1]); return s/HWK; }
function hwHung(C){ // Hungarian cho ma trận vuông n×n, trả tổng chi phí nhỏ nhất và phép gán
  const n=C.length,u=Array(n+1).fill(0),v=Array(n+1).fill(0),p=Array(n+1).fill(0),way=Array(n+1).fill(0);
  for(let i=1;i<=n;i++){ p[0]=i; let j0=0; const mv=Array(n+1).fill(Infinity),used=Array(n+1).fill(false);
    do{ used[j0]=true; const i0=p[j0]; let d=Infinity,j1=0;
      for(let j=1;j<=n;j++) if(!used[j]){ const cur=C[i0-1][j-1]-u[i0]-v[j]; if(cur<mv[j]){ mv[j]=cur; way[j]=j0; } if(mv[j]<d){ d=mv[j]; j1=j; } }
      for(let j=0;j<=n;j++){ if(used[j]){ u[p[j]]+=d; v[j]-=d; } else mv[j]-=d; } j0=j1; } while(p[j0]!==0);
    do{ const j1=way[j0]; p[j0]=p[j1]; j0=j1; } while(j0); }
  const asg=Array(n); for(let j=1;j<=n;j++) asg[p[j]-1]=j-1; let t=0; for(let i=0;i<n;i++) t+=C[i][asg[i]]; return {t,asg};
}
function hwRecognize(drawn,top=12){
  if(!STK||!drawn.length) return [];
  const D=hwNorm(drawn), n=D.length, MISS=0.35, res=[];
  for(const R of hwBuild()){ const m=R.s.length; if(Math.abs(m-n)>Math.max(2,Math.round(n*.25))) continue;
    const N=Math.max(n,m), C=[];
    for(let i=0;i<N;i++){ const row=[]; for(let j=0;j<N;j++) row.push(i<n&&j<m?hwCost(D[i],R.s[j]):MISS); C.push(row); }
    const {t,asg}=hwHung(C); let ord=0; for(let i=0;i<n;i++) if(asg[i]<m&&asg[i]!==i) ord++;
    res.push([t/N+0.02*ord/N+0.04*Math.abs(m-n)/N,R.c]); }
  res.sort((a,b)=>a[0]-b[0]); return res.slice(0,top).map(x=>x[1]);
}
let HWON=false;
function hwPanelHTML(){ return `<div id="hwp" class="card" style="margin-top:8px;padding:10px">
  <div class="row" style="justify-content:space-between;margin-bottom:6px"><span class="small muted">Viết một chữ vào ô, chọn chữ gợi ý để tra. Viết tiếp chữ sau để ghép từ.</span></div>
  <canvas id="hwc" style="display:block;width:100%;max-width:340px;aspect-ratio:1;margin:0 auto;border:1px solid var(--line);border-radius:12px;background:var(--surface);touch-action:none;cursor:crosshair"></canvas>
  <div id="hwcand" class="row" style="flex-wrap:wrap;gap:6px;justify-content:center;margin-top:8px;min-height:44px"></div>
  <div class="row" style="justify-content:center;gap:8px;margin-top:6px"><button class="btn sm" id="hwundo">↶ Xoá nét</button><button class="btn sm" id="hwclr">Xoá hết</button><button class="btn sm" id="hwbs">⌫ Xoá chữ cuối</button></div></div>`; }
function hwBind(){
  const cv=$('#hwc'); if(!cv) return; const ctx2=cv.getContext('2d'); let S=[],cur=null,tm=null;
  const fit=()=>{ const r=cv.getBoundingClientRect(),d=window.devicePixelRatio||1; cv.width=r.width*d; cv.height=r.width*d; ctx2.setTransform(d,0,0,d,0,0); draw(); };
  const draw=()=>{ const w=cv.getBoundingClientRect().width; ctx2.clearRect(0,0,w,w);
    ctx2.strokeStyle='rgba(176,58,46,.25)'; ctx2.setLineDash([5,5]); ctx2.lineWidth=1; ctx2.beginPath(); ctx2.moveTo(w/2,0);ctx2.lineTo(w/2,w);ctx2.moveTo(0,w/2);ctx2.lineTo(w,w/2);ctx2.moveTo(0,0);ctx2.lineTo(w,w);ctx2.moveTo(w,0);ctx2.lineTo(0,w);ctx2.stroke(); ctx2.setLineDash([]);
    ctx2.strokeStyle=getComputedStyle(document.body).getPropertyValue('--ink')||'#1d2a26'; ctx2.lineWidth=Math.max(4,w/45); ctx2.lineCap='round'; ctx2.lineJoin='round';
    for(const s of S.concat(cur?[cur]:[])){ ctx2.beginPath(); s.forEach(([x,y],i)=>i?ctx2.lineTo(x,y):ctx2.moveTo(x,y)); if(s.length===1) ctx2.lineTo(s[0][0]+.1,s[0][1]); ctx2.stroke(); } };
  const pos=e=>{ const r=cv.getBoundingClientRect(); return [e.clientX-r.left,e.clientY-r.top]; };
  cv.onpointerdown=e=>{ e.preventDefault(); cv.setPointerCapture(e.pointerId); cur=[pos(e)]; draw(); };
  cv.onpointermove=e=>{ if(!cur) return; e.preventDefault(); const p=pos(e),l=cur[cur.length-1]; if(Math.hypot(p[0]-l[0],p[1]-l[1])>=2){ cur.push(p); draw(); } };
  cv.onpointerup=cv.onpointercancel=()=>{ if(!cur) return; S.push(cur); cur=null; draw(); clearTimeout(tm); tm=setTimeout(recog,60); };
  const box=$('#hwcand');
  const recog=()=>{ if(!S.length){ box.innerHTML=''; return; }
    const r=hwRecognize(S,12); box.innerHTML=r.map(c=>`<button class="btn" data-hwc="${esc(c)}" style="font-family:'Noto Serif SC',serif;font-size:1.5rem;min-width:46px;padding:4px 8px">${esc(c)}</button>`).join('')||'<span class="small muted">Chưa nhận ra, viết tiếp hoặc xoá nét…</span>';
    box.querySelectorAll('[data-hwc]').forEach(b=>b.onclick=()=>{ const i=$('#dq'); i.value=(HANRE.test(i.value)?i.value.replace(/[^㐀-鿿]/g,''):'')+b.dataset.hwc; DQ=i.value; DSEL=null; S=[]; draw(); box.innerHTML=''; dictShow(); }); };
  $('#hwundo').onclick=()=>{ S.pop(); draw(); recog(); };
  $('#hwclr').onclick=()=>{ S=[]; draw(); recog(); };
  $('#hwbs').onclick=()=>{ const i=$('#dq'); i.value=[...i.value].slice(0,-1).join(''); DQ=i.value; DSEL=null; dictShow(); };
  fit(); loadStrokes().then(()=>{ hwBuild(); if(S.length) recog(); }).catch(()=>{ box.innerHTML='<span class="small muted">Không tải được dữ liệu nét chữ (cần mạng lần đầu).</span>'; });
}
/* ---------- A1 Kiểm tra trình độ đoạn văn ---------- */
let DMODE='tra', CKTXT='';
function wordStatus(hz){ // 'ok' đã học · 'lv' chưa học (có cấp) · 'char' chữ ngoài bộ từ HSK · 'out'
  const W=wordsByHz()[hz];
  if(W){ if(SR.c[hz]||PT.passed[NOF[hz]]) return {k:'ok',w:W}; return {k:'lv',w:W}; }
  if(WD&&WD[hz]) return {k:'char',w:{hz,py:WD[hz].py,vi:WD[hz].vi}};
  return {k:'out',w:null};
}
function segCheck(txt){ const I=dictIndex(), set=new Set(I.map(e=>e.hz)), out=[]; const a=[...txt];
  for(let i=0;i<a.length;){ if(!HANRE.test(a[i])){ let j=i; while(j<a.length&&!HANRE.test(a[j])) j++; out.push({t:a.slice(i,j).join(''),p:1}); i=j; continue; }
    let L=Math.min(4,a.length-i); for(;L>1;L--){ if(set.has(a.slice(i,i+L).join(''))) break; } const w=a.slice(i,i+L).join(''); out.push({t:w,...wordStatus(w)}); i+=L; }
  return out; }
const CKCOL={ok:['var(--jade)','Đã học'],lv:['#b7791f','Chưa học (có trong HSK)'],char:['#6b46c1','Chữ lẻ, ngoài bộ từ HSK'],out:['var(--seal)','Không có trong dữ liệu']};
function checkHTML(){
  const segs=CKTXT.trim()?segCheck(CKTXT):[], ws=segs.filter(s=>!s.p);
  const cnt={ok:0,lv:0,char:0,out:0}; ws.forEach(s=>cnt[s.k]++); const N=ws.length||1;
  const uniq=[...new Map(ws.filter(s=>s.k!=='ok').map(s=>[s.t,s])).values()].sort((a,b)=>((a.w&&a.w.lv)||9)-((b.w&&b.w.lv)||9));
  const lvc={}; ws.forEach(s=>{ if(s.w&&s.w.lv&&s.w.lv!=='CN') lvc[s.w.lv]=(lvc[s.w.lv]||0)+1; });
  const maxLv=Math.max(0,...Object.keys(lvc).map(Number));
  return `<textarea id="cktxt" rows="5" placeholder="Dán hoặc gõ đoạn văn tiếng Trung vào đây…" style="width:100%;font-family:'Noto Serif SC',serif;font-size:1.1rem;padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:var(--surface);color:var(--ink);resize:vertical">${esc(CKTXT)}</textarea>
   <div class="row" style="margin:8px 0"><button class="btn pri" id="ckgo">Kiểm tra</button><button class="btn" id="ckclr">Xoá</button>${CKTXT.trim()?`<button class="btn" id="cksay">🔊 Đọc cả đoạn</button>`:''}</div>
   ${ws.length?`<div class="card" style="padding:12px">
     <div class="row" style="gap:10px;flex-wrap:wrap;margin-bottom:8px">${Object.entries(CKCOL).map(([k,[c,l]])=>`<span class="small"><b style="color:${c}">■</b> ${l}: <b>${cnt[k]}</b></span>`).join('')}</div>
     <div style="height:8px;border-radius:99px;overflow:hidden;display:flex;margin-bottom:8px">${Object.entries(CKCOL).map(([k,[c]])=>`<i style="width:${cnt[k]/N*100}%;background:${c}"></i>`).join('')}</div>
     <p class="small" style="margin:0 0 8px">Đã học <b>${Math.round(cnt.ok/N*100)}%</b> số từ. ${maxLv?`Từ khó nhất thuộc <b>HSK ${maxLv}</b>. Phân bố: ${Object.keys(lvc).sort().map(l=>`HSK ${l}: ${lvc[l]}`).join(' · ')}.`:''} ${cnt.ok/N>=.9?'Đoạn văn vừa sức bạn.':cnt.ok/N>=.75?'Hơi khó: nên học các từ chưa biết bên dưới trước.':'Khá khó so với vốn từ hiện tại.'}</p>
     <div style="font-family:'Noto Serif SC',serif;font-size:1.25rem;line-height:2.1">${segs.map(s=>s.p?esc(s.t):`<span data-ckw="${esc(s.t)}" style="cursor:pointer;border-bottom:3px solid ${CKCOL[s.k][0]};padding:0 1px;margin:0 1px" title="${esc(s.w?s.w.vi:'')}">${esc(s.t)}</span>`).join('')}</div>
     <div id="ckinfo"></div></div>
   ${uniq.length?`<h3>Từ chưa học (${uniq.length})</h3><div class="list">${uniq.map(s=>`<button class="item" data-dsel="${esc(s.t)}"><div><div class="z">${esc(s.t)}</div><div class="p">${esc(s.w?s.w.py:'')}</div><div class="v">${esc(s.w?s.w.vi:'Không có trong dữ liệu của app')}</div></div><span class="badge" style="color:${CKCOL[s.k][0]}">${s.w&&s.w.lv?lvLabel(s.w.lv):s.k==='char'?'chữ':'?'}</span></button>`).join('')}</div>
     ${uniq.some(s=>s.k==='lv')?`<div class="row" style="margin-top:8px"><button class="btn" id="ckadd">＋ Thêm ${uniq.filter(s=>s.k==='lv').length} từ HSK chưa học vào Ôn từ</button></div>`:''}`:''}`:''}`;
}
function bindCheck(){
  const ta=$('#cktxt'); ta.oninput=()=>{ CKTXT=ta.value; };
  $('#ckgo').onclick=()=>{ CKTXT=ta.value; dictShow(); };
  $('#ckclr').onclick=()=>{ CKTXT=''; dictShow(); };
  const sy=$('#cksay'); if(sy) sy.onclick=()=>playRef(CKTXT.trim());
  V.querySelectorAll('[data-ckw]').forEach(el=>el.onclick=()=>{ const s=wordStatus(el.dataset.ckw); const box=$('#ckinfo'); box.innerHTML=`<div class="row" style="justify-content:space-between;border-top:1px dashed var(--line);margin-top:8px;padding-top:8px;flex-wrap:nowrap"><div><b style="font-family:'Noto Serif SC',serif;font-size:1.3rem">${esc(el.dataset.ckw)}</b> <span style="color:var(--jade)">${esc(s.w?s.w.py:'')}</span> <span class="small" style="color:${CKCOL[s.k][0]}">${CKCOL[s.k][1]}${s.w&&s.w.lv?' · '+lvLabel(s.w.lv):''}</span><div class="small">${esc(s.w?s.w.vi:'')}</div></div><div class="row" style="flex-wrap:nowrap"><button class="btn sm" data-say="${esc(el.dataset.ckw)}">🔊</button><button class="btn sm" data-dsel="${esc(el.dataset.ckw)}">Tra</button></div></div>`; box.querySelector('[data-say]').onclick=()=>playRef(el.dataset.ckw); });
  const ad=$('#ckadd'); if(ad) ad.onclick=()=>{ let n=0; segCheck(CKTXT).forEach(s=>{ if(s.k==='lv'&&!SR.c[s.t]){ SR.c[s.t]=srsSchedule(null,0,Date.now()); n++; } }); srsSave(); toast(`Đã thêm ${n} từ vào Ôn từ.`); dictShow(); };
}
function dictTabs(){ return `<div class="row" style="gap:6px;margin-bottom:8px"><button class="chip" data-dm="tra" aria-pressed="${DMODE==='tra'}">🔍 Tra từ</button><button class="chip" data-dm="check" aria-pressed="${DMODE==='check'}">📝 Kiểm tra đoạn văn</button></div>`; }
function bindDictTabs(){ V.querySelectorAll('[data-dm]').forEach(b=>b.onclick=()=>{ DMODE=b.dataset.dm; DSEL=null; renderDict(); }); }
function renderDict(){
  CUR=null; micUI(false);
  if(DMODE==='check'){ V.innerHTML=`<h2 style="margin-bottom:8px">Từ điển</h2>${dictTabs()}<div id="dres">${WD?'':'<p class="muted small"><span class="spin"></span> Đang tải…</p>'}</div>`; bindDictTabs(); if(!WD){ loadWD().then(()=>{ DIDX=null; if(view==='tu-dien') renderDict(); }); return; } dictShow(); return; }
  V.innerHTML=`<h2 style="margin-bottom:8px">Từ điển</h2>${dictTabs()}
    <div style="position:sticky;top:0;z-index:5;background:var(--bg);padding:4px 0 10px"><div style="position:relative"><input id="dq" type="search" inputmode="search" autocomplete="off" placeholder="Chữ Hán, pinyin hoặc tiếng Việt…" value="${esc(DQ)}" style="width:100%;font-size:1.05rem;padding:11px 56px 11px 12px;border:1px solid var(--line);border-radius:10px;background:var(--surface);color:var(--ink)"><button id="hwbtn" title="Tra bằng viết tay" aria-label="Tra bằng viết tay" style="position:absolute;right:6px;top:50%;transform:translateY(-50%);width:42px;height:38px;border:0;border-radius:8px;background:${HWON?'var(--jade)':'var(--sunk)'};color:${HWON?'#fff':'var(--ink)'};font-size:1.15rem;cursor:pointer">✍</button></div></div>${HWON?hwPanelHTML():''}
    <div id="dres">${WD?'':'<p class="muted small"><span class="spin"></span> Đang tải từ điển…</p>'}</div>`;
  if(!WD){ loadWD().then(()=>{ DIDX=null; if(view==='tu-dien') renderDict(); }).catch(()=>{ const b=$('#dres'); if(b) b.innerHTML='<p class="small muted">Không tải được dữ liệu chữ (cần mạng lần đầu).</p>'; }); return; }
  bindDictTabs();
  $('#hwbtn').onclick=()=>{ HWON=!HWON; renderDict(); };
  if(HWON) hwBind();
  const inp=$('#dq'); let t=null;
  inp.oninput=()=>{ clearTimeout(t); t=setTimeout(()=>{ DQ=inp.value; DSEL=null; dictShow(); },180); };
  inp.onkeydown=ev=>{ if(ev.key==='Enter'){ const r=dictSearch(inp.value); DQ=inp.value; if(r.length){ DSEL=r[0].hz; dictShow(); inp.blur(); } } };
  dictShow();
  if(!DSEL&&!DQ&&!HWON) setTimeout(()=>inp.focus(),50);
}
document.addEventListener('click',ev=>{ if(view!=='tu-dien') return;
  const s=ev.target.closest&&ev.target.closest('[data-dsel]'); if(s){ ev.preventDefault(); DSEL=s.dataset.dsel; if(!dictIndex().some(x=>x.hz===DSEL)){ DQ=DSEL; DSEL=null; const i=$('#dq'); if(i) i.value=DQ; } dictShow(); return; }
  const q=ev.target.closest&&ev.target.closest('[data-dq]'); if(q){ ev.preventDefault(); DQ=q.dataset.dq; const i=$('#dq'); if(i) i.value=DQ; DSEL=null; dictShow(); }
});
function hanInfoHTML(hz){
  const cs=[...new Set([...hz].filter(c=>HZD[c]))];
  if(!cs.length) return '';
  return `<div style="background:var(--sunk);border-radius:10px;padding:10px 12px;display:flex;flex-direction:column;gap:6px">${cs.map(c=>{ const d=HZD[c]; return `<div class="small"><b style="font-family:'Noto Serif SC',serif;font-size:1.2rem;color:var(--ink)">${esc(c)}</b> <span style="color:var(--seal);font-weight:700;letter-spacing:.08em">${esc(d.hv)}</span>${d.comp?` · <span class="muted">${esc(d.comp)}</span>`:''}${d.mn?`<div class="muted" style="margin-top:2px">${esc(d.mn)}</div>`:''}</div>`; }).join('')}</div>`;
}
/* ---------- Thứ tự nét: dùng HanziWriter như artifact Sổ Từ HSK ---------- */
let HWP=null;
function loadHW(){ if(window.HanziWriter) return Promise.resolve(); if(!HWP) HWP=new Promise((res,rej)=>{ const s=document.createElement('script'); s.src='lib/hanzi-writer.min.js'; s.onload=()=>res(); s.onerror=()=>{ const s2=document.createElement('script'); s2.src='https://cdn.jsdelivr.net/npm/hanzi-writer@3.7.2/dist/hanzi-writer.min.js'; s2.onload=()=>res(); s2.onerror=()=>{ HWP=null; rej(new Error('hw')); }; document.head.appendChild(s2); }; document.head.appendChild(s); }); return HWP; }
async function showStrokes(hz,sel='#srs-strokes',force=false){
  const box=$(sel); if(!box) return;
  if(!force&&box.dataset.open===hz){ box.innerHTML=''; box.dataset.open=''; return; }
  box.dataset.open=hz; box.innerHTML='<p class="muted small"><span class="spin"></span> Đang tải thứ tự nét…</p>';
  let D, ok=true; try{ [D]=await Promise.all([loadStrokes(),loadHW()]); }catch(e){ box.innerHTML='<p class="small muted">Không tải được dữ liệu nét (cần mạng). Thử lại sau.</p>'; return; }
  if(!box.isConnected||box.dataset.open!==hz) return;
  const cs=[...new Set([...hz].filter(c=>HANRE.test(c)))].filter(c=>D[c]);
  if(!cs.length){ box.innerHTML='<p class="small muted">Chưa có dữ liệu nét cho các chữ này.</p>'; return; }
  box.innerHTML=`<div style="display:flex;flex-wrap:wrap;gap:12px;justify-content:center;margin-top:8px">${cs.map((c,k)=>`<div style="display:flex;flex-direction:column;align-items:center;gap:6px"><div data-ch="${esc(c)}" style="width:150px;height:150px;border:1px solid var(--line);border-radius:10px;background:var(--surface)"></div><span class="small muted">${esc(c)} · ${D[c].strokes.length} nét</span></div>`).join('')}</div>
    <div class="row" style="justify-content:center;margin-top:8px"><button class="btn sm" id="sw-play">▶ Xem lại</button><button class="btn sm" id="sw-quiz" aria-pressed="false">✍ Tập viết</button></div>`;
  const tok=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const opts={width:150,height:150,padding:8,showCharacter:false,showOutline:true,strokeAnimationSpeed:1.1,delayBetweenStrokes:180,
    strokeColor:tok('--ink'),radicalColor:tok('--seal'),outlineColor:tok('--line'),highlightColor:tok('--jade'),drawingColor:tok('--jade'),drawingWidth:5,showHintAfterMisses:2,
    charDataLoader:(c,onLoad,onErr)=>D[c]?onLoad(D[c]):onErr()};
  let ws=[];
  try{ ws=[...box.querySelectorAll('[data-ch]')].map(el=>HanziWriter.create(el, el.dataset.ch, opts)); }catch(e){ box.innerHTML='<p class="small muted">Không khởi tạo được bộ vẽ nét.</p>'; return; }
  let run=0;
  const play=()=>{ const id=++run; let i=0; ws.forEach(x=>x.hideCharacter());
    const next=()=>{ if(id!==run||i>=ws.length) return; ws[i++].animateCharacter({onComplete:()=>setTimeout(next,250)}); }; next(); };
  box.querySelector('#sw-play').onclick=play;
  const qb=box.querySelector('#sw-quiz'); let quizzing=false, left=0, miss=0;
  const stopQuiz=()=>{ quizzing=false; qb.setAttribute('aria-pressed','false'); ws.forEach(x=>{ try{ x.cancelQuiz(); }catch(e){} }); };
  qb.onclick=()=>{ if(quizzing){ stopQuiz(); return; } quizzing=true; qb.setAttribute('aria-pressed','true'); left=ws.length; miss=0; run++;
    ws.forEach(x=>{ x.hideCharacter(); x.quiz({onMistake:()=>miss++, onComplete:()=>{ if(--left===0){ quizzing=false; qb.setAttribute('aria-pressed','false'); toast(miss?`Viết xong, sai ${miss} nét. Bấm Tập viết để thử lại.`:'Viết đúng toàn bộ nét!'); } }}); });
    toast('Vẽ từng nét theo đúng thứ tự lên ô chữ. Sai 2 lần sẽ có gợi ý.'); };
  setTimeout(play,300);
}


/* ---------- Tra từ trong câu mẫu: chạm vào từ để xem pinyin, Hán Việt, nghĩa ---------- */
let WDICT=null;
function wdict(){ if(!WDICT){ WDICT={}; allWords().forEach(w=>{ if(!WDICT[w.hz]) WDICT[w.hz]=w; }); } return WDICT; }
const HANRE=/[㐀-鿿]/;
function segSentence(s){
  const D=wdict(), arr=[...(s||'')], out=[]; let i=0;
  while(i<arr.length){
    let hit=null;
    for(let L=Math.min(4,arr.length-i); L>=2; L--){ const t=arr.slice(i,i+L).join(''); if(D[t]){ hit=L; break; } }
    if(hit){ out.push(arr.slice(i,i+hit).join('')); i+=hit; }
    else { out.push(arr[i]); i++; }
  }
  return out;
}
function segHTML(s){
  return segSentence(s).map(t=>HANRE.test(t)?`<span class="tk" data-t="${esc(t)}" style="cursor:pointer;border-bottom:1px dotted var(--muted);border-radius:3px;padding:0 1px">${esc(t)}</span>`:esc(t)).join('');
}
function tokInfoHTML(t){
  const D=wdict(), chars=[...t].filter(c=>HANRE.test(c)), d=D[t];
  const hv=chars.map(c=>HZD[c]?HZD[c].hv:'').filter(Boolean).join(' ');
  const per=chars.length>1?`<div class="small muted" style="margin-top:6px">${chars.map(c=>{ const dc=D[c]; const hc=HZD[c]; return `<span style="margin-right:12px"><b style="font-family:'Noto Serif SC',serif;color:var(--ink)">${esc(c)}</b> ${dc?`<span style="color:var(--jade)">${esc(dc.py)}</span> `:''}${hc?`<span style="color:var(--seal);font-weight:700">${esc(hc.hv)}</span>`:''}</span>`; }).join('')}</div>`:'';
  return `<div style="margin-top:10px;background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:10px 12px">
    <div class="row" style="gap:10px"><b style="font-family:'Noto Serif SC',serif;font-size:1.5rem">${esc(t)}</b>${d?`<span style="color:var(--jade);font-weight:600;font-size:1.1rem">${esc(d.py)}</span>`:'<span class="muted small">chưa có pinyin trong bộ từ</span>'}</div>
    <div class="small" style="margin-top:4px">Hán Việt: <b style="color:var(--seal);letter-spacing:.06em">${esc(hv||'—')}</b> <button class="btn sm" data-wr="${esc(chars.join(''))}" style="margin-left:6px">🖌 Luyện viết</button></div>
    <div style="margin-top:4px">Nghĩa: ${d?`<b>${esc(d.vi)}</b>`:'<span class="muted small">chưa có nghĩa trong bộ từ, xem từng chữ bên dưới</span>'}</div>${per}</div>`;
}
function bindTokens(){
  V.querySelectorAll('.tk').forEach(el=>el.onclick=()=>{
    const box=$('#tok-info'); if(!box) return;
    const same=box.dataset.t===el.dataset.t;
    V.querySelectorAll('.tk').forEach(x=>x.style.background='');
    if(same){ box.innerHTML=''; box.dataset.t=''; return; }
    el.style.background='var(--jade-soft)'; box.dataset.t=el.dataset.t; box.innerHTML=tokInfoHTML(el.dataset.t);
  });
}

/* ---------- Ôn từ: thẻ lặp lại ngắt quãng (SM-2 rút gọn, theo Sổ Từ HSK) ---------- */
const SRSKEY='luyennoi-srs-v1';
let SR={c:{}, day:null, newPerDay:20, revPerDay:0, cur:null, shown:false};
try{ const s=JSON.parse(localStorage.getItem(SRSKEY)||'null'); if(s) SR=Object.assign(SR,s); }catch(e){}
try{ SR.mode=localStorage.getItem('luyennoi-srsmode')||'fwd'; }catch(e){ SR.mode='fwd'; }
function srsSave(){ try{ localStorage.setItem(SRSKEY,JSON.stringify({c:SR.c,day:SR.day,newPerDay:SR.newPerDay,revPerDay:SR.revPerDay,setAt:SR.setAt||0,log:SR.log||{}})); }catch(e){} markDirty(); }
const MINS=6e4, DAYS=864e5, STEPS=[1,10], RELEARN=10, GRAD=1, EASY_GRAD=4, START_EF=2.5, MIN_EF=1.3, MATURE=21;
const todayN=()=>Math.floor((Date.now()-new Date().getTimezoneOffset()*MINS)/DAYS);
function dayS(){ const t=todayN(); if(!SR.day||SR.day.d!==t) SR.day={d:t,n:0,r:0,rv:0}; if(SR.day.rv==null) SR.day.rv=0; return SR.day; }
let AWC=null;
function allWords(){ if(AWC) return AWC; const out=[]; if(!HSK) return out; const seen=new Set();
  for(const L of HSK) for(const les of L.lessons) for(const it of les.items){ seen.add(it.hz); out.push({id:it.hz,hz:it.hz,py:it.py,vi:it.vi,em:it.em,ex:it.ex,exp:it.exp,exv:it.exv,tw:it.tw,te:it.te,lv:L.lv,lesson:les.k,title:les.title}); }
  for(const it of EV) if(!seen.has(it.hz)){ seen.add(it.hz); out.push({id:it.hz,hz:it.hz,py:it.py,vi:it.vi,em:it.em,ex:it.ex,exp:it.exp,exv:it.exv,tw:it.tw,lv:'CN',lesson:'',title:'Chuyên ngành · '+it.g,cn:1}); }
  return (AWC=out); }
function srsSchedule(c0,g,now){
  const t=todayN(); const c=c0?{...c0}:{q:'new',st:0,iv:0,ef:START_EF,r:0,l:0}; if(!c.fd) c.fd=now;
  if(c.q==='new'||c.q==='learn'){
    if(g===0){ c.q='learn'; c.st=0; c.due=now+STEPS[0]*MINS; }
    else if(g===1){ c.q='learn'; c.due=now+(c.st===0?Math.round((STEPS[0]+STEPS[1])/2):STEPS[c.st])*MINS; }
    else if(g===2){ if(c.st+1<STEPS.length){ c.q='learn'; c.st++; c.due=now+STEPS[c.st]*MINS; } else { c.q='review'; c.iv=GRAD; c.dd=t+c.iv; } }
    else { c.q='review'; c.iv=EASY_GRAD; c.dd=t+c.iv; }
  } else if(c.q==='relearn'){
    if(g<=1){ c.due=now+RELEARN*MINS; } else { c.q='review'; if(g===3) c.iv+=1; c.dd=t+c.iv; }
  } else {
    if(g===0){ c.l++; c.ef=Math.max(MIN_EF,c.ef-.2); c.iv=1; c.q='relearn'; c.due=now+RELEARN*MINS; }
    else if(g===1){ c.ef=Math.max(MIN_EF,c.ef-.15); c.iv=Math.max(c.iv+1,Math.round(c.iv*1.2)); c.dd=t+c.iv; }
    else if(g===2){ c.iv=Math.max(c.iv+1,Math.round(c.iv*c.ef)); c.dd=t+c.iv; }
    else { c.ef+=.15; c.iv=Math.max(c.iv+2,Math.round(c.iv*c.ef*1.3)); c.dd=t+c.iv; }
  }
  c.r++; c.lr=now; return c;
}
function fmtDaysN(d){ return d<30?d+' ngày':d<365?(d/30).toFixed(1).replace('.',',')+' tháng':(d/365).toFixed(1).replace('.',',')+' năm'; }
function srsNext(c,g,now){ const n=srsSchedule(c,g,now); if(n.q==='learn'||n.q==='relearn'){ const m=Math.round((n.due-now)/MINS); return m<1?'< 1 phút':m<60?m+' phút':Math.round(m/60)+' giờ'; } return fmtDaysN(n.iv); }
const SRM=()=>SR.mode==='rev'?'rev':'fwd';
function srsBuckets(mode){
  mode=mode||SRM();
  const now=Date.now(), t=todayN(), learn=[], rev=[], fresh=[], W0=allWords();
  const W=mode==='rev'?W0.map(w=>({...w,id:'r:'+w.id,rev:true})):W0;
  for(const w of W){ const c=SR.c[w.id];
    if(!c){ if(mode==='rev'){ const f=SR.c[w.hz]; if(f&&f.q==='review') fresh.push(w); } else if(pUnlocked(NOF[w.id])) fresh.push(w); continue; }
    if(c.q==='review'){ if(c.dd<=t) rev.push(w); } else if(c.due<=now) learn.push(w);
  }
  return {learn,rev,fresh,total:W.length};
}
function srsPick(){
  const b=srsBuckets(), now=Date.now();
  const revOk=!SR.revPerDay||dayS().rv<SR.revPerDay;
  const due=[...b.learn.sort((x,y)=>SR.c[x.id].due-SR.c[y.id].due), ...(revOk?b.rev:[])];
  if(due.length) return due[0];
  if(dayS().n<SR.newPerDay && b.fresh.length) return b.fresh[Math.floor(Math.random()*Math.min(b.fresh.length,50))];
  return null;
}
function srsGrade(g){
  const w=SR.cur; if(!w||!SR.shown) return;
  const d=dayS(); SR.undo={w, id:w.id, had:!!SR.c[w.id], prev:SR.c[w.id]?{...SR.c[w.id]}:null, day:{...d}};
  if(!SR.c[w.id]) d.n++; else if(SR.c[w.id].q==='review') d.rv=(d.rv||0)+1; d.r++;
  SR.c[w.id]=srsSchedule(SR.c[w.id],g,Date.now()); SR.log=SR.log||{}; const lk=dayKey(Date.now()); SR.log[lk]={n:d.n,r:d.r}; srsSave();
  SR.shown=false; SR.cur=srsPick(); renderSRS();
}
function srsUndo(){
  const u=SR.undo; if(!u) return;
  if(u.had) SR.c[u.id]=u.prev; else delete SR.c[u.id];
  SR.day=u.day; SR.cur=u.w; SR.shown=true; SR.undo=null; srsSave(); renderSRS(); toast('Đã hoàn tác');
}
const HVX={仓:'THƯƠNG',伏:'PHỤC',偿:'THƯỜNG',启:'KHẢI',审:'THẨM',巡:'TUẦN',循:'TUẦN',托:'THÁC',拔:'BẠT',摩:'MA',枪:'THƯƠNG',瓦:'NGÕA',缆:'LÃM',芯:'TÂM',钮:'NỮU',锂:'LÝ',闸:'ÁP',障:'CHƯỚNG',馈:'QUỸ'};
const hvOf=c=>HZD[c]?HZD[c].hv:(typeof WD!=='undefined'&&WD&&WD[c])?String(WD[c].hv).toUpperCase():HVX[c]||'';
function hvTag(hz){ const cs=[...hz].filter(c=>HANRE.test(c)), hs=cs.map(hvOf); const hv=hs.some(Boolean)?hs.map(h=>h||'?').join(' · '):''; return hv?`<span style="color:var(--seal);font-weight:700;letter-spacing:.08em">${esc(hv)}</span>`:''; }
function srsTg(w){ return {zh:w.hz,py:w.py,vi:w.vi,t:w.tw||[]}; }
function srsDeckCard(){
  if(!HSK) return '<p class="muted"><span class="spin"></span> Đang tải dữ liệu…</p>';
  const b=srsBuckets(), d=dayS(), mature=Object.entries(SR.c).filter(([k,c])=>(SRM()==='rev')===k.startsWith('r:')&&c.q==='review'&&c.iv>=MATURE).length;
  const pct=b.total?Math.round(mature/b.total*100):0;
  const left=Math.max(0,SR.newPerDay-d.n);
  if(!SR.cur) SR.cur=srsPick();
  const w=SR.cur;
  let card;
  if(!w){
    card=`<div class="card" style="text-align:center;padding:28px 16px"><h2>Xong lượt hôm nay</h2><p class="muted small" style="margin:8px 0 0">Đã ôn ${d.r} lần${SR.revPerDay&&d.rv>=SR.revPerDay&&b.rev.length?`, đã chạm giới hạn ${SR.revPerDay} lượt ôn/ngày (còn ${b.rev.length} từ đến hạn để dành sang mai)`:''}. Hẹn lại vào ngày mai, hoặc đổi giới hạn từ mới / lượt ôn mỗi ngày trong Cài đặt.</p></div>`;
  } else {
    const c=SR.c[w.id], stage=!c?'Từ mới':c.q==='review'?(c.iv>=MATURE?'Đã thuộc':'Đang nhớ'):'Đang học';
    const now=Date.now();
    const grades=[[0,'Lại'],[1,'Khó'],[2,'Tốt'],[3,'Dễ']].map(([g,label])=>`<button class="btn ${g===2?'pri':''}" data-g="${g}" style="flex-direction:column;gap:2px;padding:8px 4px"><small style="opacity:.7">${g+1}</small><b>${label}</b><span class="small" style="font-weight:400;opacity:.85">${srsNext(c,g,now)}</span></button>`).join('');
    const body=`<div style="border-top:1px dashed var(--line);padding:14px;display:flex;flex-direction:column;gap:12px">
        <div class="row" style="justify-content:center;gap:12px;flex-wrap:wrap">${hvTag(w.hz)}</div>
        <div id="srs-prac">${practiceHTML(srsTg(w),{noText:true})}</div>
        ${studyHTML(w.hz,w.ex?{zh:w.ex,exp:w.exp,exv:w.exv}:null)}
        <div class="row" style="justify-content:center;flex-wrap:wrap"><button class="btn sm" data-wr="${esc(w.hz)}">🖌 Luyện viết chữ này</button>${w.ex?`<button class="btn sm" data-ws="${esc(w.ex)}">🖌 Viết câu ví dụ</button>`:''}</div>
        <div class="grades" style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px">${grades}</div></div>`;
    card=`<div class="card" style="padding:0;overflow:hidden">
      <div style="display:flex;justify-content:space-between;padding:10px 14px" class="small muted"><span>${w.cn?esc(w.title):`${esc(w.title)} · Bài ${w.lesson} · HSK ${w.lv}`}</span><span>${stage}</span></div>
      <div style="text-align:center;padding:14px 14px 10px">${w.rev&&!SR.shown?`<div style="font-size:1.7rem;font-weight:700;line-height:1.3">${esc(w.vi)} <span style="font-size:1.8rem">${esc(w.em||'')}</span></div>
        <div class="row" style="justify-content:center;gap:6px;margin-top:10px">${[...w.hz].map(()=>`<span style="display:inline-block;width:52px;height:52px;border:1.5px dashed var(--line);border-radius:8px"></span>`).join('')}</div>
        <p class="muted small" style="margin:10px 0 0">Nói to và viết ra giấy (hoặc tưởng tượng) chữ Hán, rồi mới lật thẻ.</p>
        ${w.exv?`<details style="margin-top:8px"><summary class="small muted" style="cursor:pointer">Gợi ý: câu ví dụ tiếng Việt</summary><p class="small" style="margin:4px 0 0">${esc(w.exv)}</p></details>`:''}`:`<div style="font-size:5rem;line-height:1.1;font-family:'Noto Serif SC',serif">${esc(w.hz)}</div>`}
        ${SR.shown?`<div style="margin-top:6px;color:var(--jade);font-weight:600;font-size:1.2rem">${esc(w.py)}</div><div style="font-size:1.15rem;font-weight:600;margin-top:4px">${esc(w.vi)} <span style="font-size:1.6rem">${esc(w.em||'')}</span></div>`:w.rev?'':'<p class="muted small" style="margin:6px 0 0">Tự nhớ nghĩa rồi bấm hiện đáp án</p>'}
      </div>
      ${SR.shown?body:`<div style="padding:0 14px 14px"><button class="btn pri" id="srs-show" style="width:100%">Hiện đáp án <small style="opacity:.7">(Space / Enter)</small></button></div>`}
    </div>`;
  }
  return `${srsModeBar()}<div class="row" style="justify-content:space-between;margin-bottom:8px"><h2>${SRM()==='rev'?'Ôn Việt → Hán':'Ôn hôm nay'}</h2><span class="small muted">Còn ${left}/${SR.newPerDay} từ mới${SR.revPerDay?` · ${Math.max(0,SR.revPerDay-(d.rv||0))}/${SR.revPerDay} lượt ôn`:''} hôm nay</span></div>
   <div class="card" style="margin-bottom:12px"><div class="row" style="justify-content:space-between" class="small">
     <span class="small">Cần ôn: <b>${b.learn.length+b.rev.length}</b></span><span class="small">Từ mới: <b>${b.fresh.length}</b></span><span class="small">Đã thuộc: <b>${mature}</b> (${pct}%)</span></div>
     <div style="height:6px;border-radius:99px;background:var(--line);overflow:hidden;margin-top:8px"><i style="display:block;height:100%;width:${pct}%;background:var(--jade)"></i></div></div>
   ${forecastHTML()}
   ${card}
   <p class="muted small" style="margin-top:10px">Phím tắt: <b>Space</b>/<b>Enter</b> hiện đáp án · <b>1</b> Lại · <b>2</b> Khó · <b>3</b> Tốt · <b>4</b> Dễ · <b>S</b> nghe mẫu · <b>E</b> nghe câu ví dụ · <b>Z</b> hoàn tác. Nghĩ trước khi xem đáp án, rồi chấm trung thực.</p>`;
}
/* ---------- A3 Luyện nghe hiểu & A4 Âm hay sai ---------- */
const pyBare=s=>unmark(String(s||'')).replace(/[^a-z]/g,'');
function pyTones(s){ // "nǐ hǎo" → "ni3hao3"; chấp nhận cả số
  const M={'ā':'a1','á':'a2','ǎ':'a3','à':'a4','ē':'e1','é':'e2','ě':'e3','è':'e4','ī':'i1','í':'i2','ǐ':'i3','ì':'i4','ō':'o1','ó':'o2','ǒ':'o3','ò':'o4','ū':'u1','ú':'u2','ǔ':'u3','ù':'u4','ǖ':'v1','ǘ':'v2','ǚ':'v3','ǜ':'v4','ü':'v0'};
  return String(s||'').toLowerCase().split(/[\s'’·,，。？?！!.]+/).filter(Boolean).map(sy=>{ let t=''; let b=''; for(const ch of sy){ if(M[ch]){ b+=M[ch][0]; if(M[ch][1]!=='0') t=M[ch][1]; } else if(/[1-5]/.test(ch)) t=ch; else if(/[a-zv]/.test(ch)) b+=ch; } return b+(t||''); }).join('');
}
function learnedWords(){ const W=allWords(); const seen=W.filter(w=>SR.c[w.id]); return seen.length>=12?seen:W.filter(w=>pUnlocked(NOF[w.id])); }
let LS=null;
function listenStart(){
  const W=learnedWords().filter(w=>w.hz);
  if(W.length<8){ toast('Cần học thêm vài bài để có đủ câu luyện nghe.'); return; }
  const S=W.filter(w=>w.ex&&w.exv), Q=[];
  const types=['sent','word','py','sent','word','py','sent','word','py','sent'];
  for(const ty of types){
    if(ty==='sent'&&S.length>=4){ const w=S[Math.floor(Math.random()*S.length)]; const o=shuf2([w,...shuf2(S.filter(x=>x.exv!==w.exv)).slice(0,3)]);
      Q.push({ty,say:w.ex,txt:w.ex,py:w.exp,vi:w.exv,o:o.map(x=>esc(x.exv)),a:o.indexOf(w)}); continue; }
    const w=W[Math.floor(Math.random()*W.length)];
    if(ty==='word'){ const b=pyBare(w.py); let sim=W.filter(x=>x.hz!==w.hz&&pyBare(x.py)===b); if(sim.length<3) sim=sim.concat(shuf2(W.filter(x=>x.hz!==w.hz&&[...x.hz].length===[...w.hz].length&&!sim.includes(x))));
      const o=shuf2([w,...shuf2(sim).slice(0,3)]); Q.push({ty,say:w.hz,txt:w.hz,py:w.py,vi:w.vi,o:o.map(x=>`<span style="font-family:'Noto Serif SC',serif;font-size:1.5rem">${esc(x.hz)}</span> <span class="small muted">${esc(x.vi.split(/[;,]/)[0])}</span>`),a:o.indexOf(w)}); }
    else Q.push({ty:'py',say:w.hz,txt:w.hz,py:w.py,vi:w.vi});
  }
  LS={Q,i:0,ok:0,pick:null,typed:'',done:false,wrong:[]}; renderListen(); const q0=LS.Q[0], L0=LS; setTimeout(()=>{ if(LS===L0&&LS.i===0) playRef(q0.say); },250);
}
function listenAnswer(ok){ const q=LS.Q[LS.i]; LS.pick=LS.pick??-1; q.res=ok; if(ok) LS.ok++; else LS.wrong.push(q); renderListen(); }
function listenNext(){ if(LS.pick==null) return; LS.i++; LS.pick=null; LS.typed='';
  if(LS.i>=LS.Q.length){ LS.done=true; TP.listen=TP.listen||{best:0,n:0}; TP.listen.n++; TP.listen.best=Math.max(TP.listen.best,LS.ok/LS.Q.length); tSave(); renderListen(); return; }
  renderListen(); const q=LS.Q[LS.i]; setTimeout(()=>{ if(LS&&!LS.done&&LS.Q[LS.i]===q) playRef(q.say); },200); }
function renderListen(){
  let body;
  if(!LS) body=`<div class="card" style="padding:14px"><h2 style="margin:0 0 6px">Luyện nghe hiểu</h2><p class="small" style="margin:0 0 8px">10 câu từ những từ bạn đã học, không hiện chữ:</p>
     <ul class="small" style="margin:0 0 10px;padding-left:18px;line-height:1.6"><li>Nghe câu → chọn nghĩa tiếng Việt</li><li>Nghe từ → chọn đúng chữ Hán (các đáp án nghe gần giống nhau)</li><li>Nghe từ → gõ pinyin, có dấu hoặc số thanh (ví dụ <code>ni3hao3</code>)</li></ul>
     <button class="btn pri" id="lsgo">Bắt đầu</button>${TP.listen&&TP.listen.n?`<p class="small muted" style="margin:8px 0 0">Đã làm ${TP.listen.n} lượt · tốt nhất ${Math.round(TP.listen.best*100)}%</p>`:''}</div>`;
  else if(LS.done) body=`<div class="card" style="padding:16px;text-align:center"><h2 style="margin:0">${LS.ok}/${LS.Q.length} câu đúng</h2>
     ${LS.wrong.length?`<div style="text-align:left;margin:10px 0">${LS.wrong.map(q=>`<div class="row" style="justify-content:space-between;flex-wrap:nowrap;border-top:1px solid var(--line);padding:6px 0"><div><span style="font-family:'Noto Serif SC',serif;font-size:1.1rem">${esc(q.txt)}</span><div class="small" style="color:var(--jade)">${esc(q.py)}</div><div class="small muted">${esc(q.vi)}</div></div><button class="btn sm" data-say="${esc(q.say)}">🔊</button></div>`).join('')}</div>`:'<p class="muted small">Không sai câu nào!</p>'}
     <div class="row" style="justify-content:center"><button class="btn pri" id="lsgo">Lượt mới</button></div></div>`;
  else { const q=LS.Q[LS.i], ans=LS.pick!=null;
    const prompt=q.ty==='sent'?'Câu này nghĩa là gì?':q.ty==='word'?'Bạn nghe thấy từ nào?':'Gõ pinyin của từ vừa nghe';
    let opts='';
    if(q.ty==='py') opts=`<input id="lspy" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="ví dụ: ni3hao3 hoặc nǐhǎo" value="${esc(LS.typed)}" ${ans?'disabled':''} style="width:100%;font-size:1.1rem;padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:var(--surface);color:var(--ink)">${ans?'':'<div class="row" style="margin-top:8px"><button class="btn pri" id="lscheck">Kiểm tra (Enter)</button><button class="btn" id="lsskip">Không biết</button></div>'}`;
    else opts=`<div class="list">${q.o.map((t,k)=>{ const st=!ans?'':k===q.a?'border-color:var(--jade);background:color-mix(in srgb,var(--jade) 14%,transparent)':k===LS.pick?'border-color:var(--seal);background:color-mix(in srgb,var(--seal) 12%,transparent)':'opacity:.6'; return `<button class="btn" data-lo="${k}" style="justify-content:flex-start;gap:10px;white-space:normal;text-align:left;${st}" ${ans?'disabled':''}><small class="muted">${k+1}</small> ${t}</button>`; }).join('')}</div>`;
    body=`<div class="small muted" style="margin-bottom:6px">Câu ${LS.i+1}/${LS.Q.length} · đúng ${LS.ok}</div>
     <div class="card" style="padding:16px;text-align:center"><div class="row" style="justify-content:center"><button class="btn pri" id="lsplay">🔊 Nghe <small style="opacity:.7">(S)</small></button><button class="btn" id="lsslow">🐢 Nghe chậm</button></div><p class="small muted" style="margin:10px 0 0">${prompt}</p>
      ${ans?`<div style="margin-top:10px"><div style="font-family:'Noto Serif SC',serif;font-size:1.5rem">${esc(q.txt)}</div><div style="color:var(--jade)">${esc(q.py)}</div><div class="small muted">${esc(q.vi)}</div></div>`:''}</div>
     <div style="margin-top:10px">${opts}</div>
     ${ans?`<div class="card" style="padding:12px;margin-top:10px"><b style="color:${q.res?'var(--jade)':'var(--seal)'}">${q.res?'Chính xác!':'Chưa đúng.'}</b>${q.ty==='py'&&!q.res&&LS.typed?` <span class="small">Bạn gõ: ${esc(LS.typed)}</span>`:''}<div class="row" style="justify-content:flex-end;margin-top:8px"><button class="btn pri" id="lsnext">${LS.i+1<LS.Q.length?'Câu tiếp':'Xem kết quả'} <small style="opacity:.7">(Space / Enter)</small></button></div></div>`:''}`; }
  V.innerHTML=srsModeBar()+body; bindModeBar();
  const g=$('#lsgo'); if(g) g.onclick=listenStart;
  V.querySelectorAll('[data-say]').forEach(b=>b.onclick=()=>playRef(b.dataset.say));
  if(!LS||LS.done) return;
  const q=LS.Q[LS.i];
  $('#lsplay').onclick=()=>playRef(q.say);
  $('#lsslow').onclick=async()=>{ const b=await refBuffer(q.say).catch(()=>null); if(b) playBuf(b,.7); else playRef(q.say); };
  V.querySelectorAll('[data-lo]').forEach(b=>b.onclick=()=>{ if(LS.pick!=null) return; LS.pick=+b.dataset.lo; listenAnswer(LS.pick===q.a); });
  const inp=$('#lspy'); if(inp&&LS.pick==null){ inp.oninput=()=>{ LS.typed=inp.value; }; inp.onkeydown=ev=>{ if(ev.key==='Enter'){ ev.preventDefault(); ev.stopPropagation(); checkPy(); } }; setTimeout(()=>inp.focus(),50); }
  const ck=$('#lscheck'); if(ck) ck.onclick=checkPy;
  const sk=$('#lsskip'); if(sk) sk.onclick=()=>{ LS.typed=''; LS.pick=-1; listenAnswer(false); };
  const nx=$('#lsnext'); if(nx) nx.onclick=listenNext;
}
function checkPy(){ const q=LS.Q[LS.i], v=LS.typed.trim(); if(!v) return;
  const want=pyTones(q.py), got=pyTones(v), hasTone=/[1-5\u0300-\u036f]/.test(v.normalize('NFD'));
  const ok=hasTone?got===want:pyBare(v)===pyBare(q.py);
  LS.pick=-1; listenAnswer(ok); if(ok&&!hasTone) toast('Đúng âm. Lần sau thử gõ cả thanh điệu (số 1–4).'); }
/* A4 */
const WEAKTIP={
 zh:'zh: cong đầu lưỡi lên chạm vòm cứng (sau chân răng), bật hơi nhẹ, không bật hơi mạnh như ch.',ch:'ch: như zh nhưng bật hơi mạnh; đặt tay trước miệng phải thấy hơi.',sh:'sh: cong lưỡi như zh nhưng không chạm, để hơi xì ra; khác s (lưỡi phẳng).',r:'r: cong lưỡi như sh, rung dây thanh, gần giống "r" nhẹ, không phải "z" hay "d".',
 z:'z: đầu lưỡi phẳng chạm sau răng cửa trên, như "ch" tiếng Việt nhưng không bật hơi.',c:'c: như z nhưng bật hơi mạnh, giống "ts" có hơi.',s:'s: lưỡi phẳng, giống "x" tiếng Việt.',
 j:'j: mặt lưỡi áp vòm cứng, môi dẹt, gần "ch" miền Bắc, không bật hơi.',q:'q: như j nhưng bật hơi mạnh.',x:'x: như j nhưng để hơi xì ra, gần "x" có môi dẹt.',
 v:'ü: tròn môi như nói "u" nhưng lưỡi đặt như "i"; sau j q x viết thành u.',
 t1:'Thanh 1: giữ cao và đều (5-5), đừng hạ cuối âm.',t2:'Thanh 2: đi lên từ giữa lên cao (3-5), giống dấu sắc kéo dài.',t3:'Thanh 3: xuống thấp rồi lên (2-1-4); khi nói nhanh chỉ cần xuống thấp. Hai thanh 3 liền nhau → thanh 3 đầu đọc thành thanh 2.',t4:'Thanh 4: rơi mạnh từ cao xuống thấp (5-1), dứt khoát như dấu huyền + nặng.'
};
function weakTips(key){ const m=key.match(/^([a-z]+?)([1-5])$/)||[null,key,'']; const b=m[1], t=m[2], out=[];
  const ini=b.match(/^(zh|ch|sh|r|z|c|s|j|q|x)/); if(ini) out.push(WEAKTIP[ini[1]]); if(/v|ü/.test(b)||(/^(j|q|x|y)u/.test(b))) out.push(WEAKTIP.v); if(WEAKTIP['t'+t]) out.push(WEAKTIP['t'+t]); return out; }
let WK=null;
function weakWordsFor(keys){ const W=learnedWords(), out=[];
  for(const w of W){ const tw=w.tw||[]; const hit=tw.find(s=>keys.includes(s.b+s.t[s.t.length-1])); if(hit) out.push({w,key:hit.b+hit.t[hit.t.length-1]}); }
  return out; }
function weakStart(keys){ const L=weakWordsFor(keys); if(!L.length){ toast('Chưa có từ đã học chứa các âm này.'); return; }
  const by={}; L.forEach(x=>(by[x.key]=by[x.key]||[]).push(x)); const pick=[]; let r=0;
  while(pick.length<10&&r<10){ for(const k of keys){ const a=by[k]; if(a&&a.length){ pick.push(a.splice(Math.floor(Math.random()*a.length),1)[0]); if(pick.length>=10) break; } } r++; }
  WK={L:pick,i:0}; renderWeak(); }
function renderWeak(){
  let body;
  const wk=weakList(8);
  if(!WK){ body=wk.length?`<div class="card" style="padding:14px"><h2 style="margin:0 0 6px">Âm hay sai của bạn</h2><p class="small muted" style="margin:0 0 8px">Tính từ các lần chấm phát âm (sai = điểm âm dưới 60 hoặc sai thanh). Chọn âm muốn luyện rồi bấm Bắt đầu: 10 từ đã học chứa các âm đó, mỗi từ nói và được chấm ngay.</p>
     <div class="list">${wk.map((w,k)=>`<label class="row" style="justify-content:space-between;flex-wrap:nowrap;border:1px solid var(--line);border-radius:10px;padding:8px 10px;gap:8px"><span class="row" style="gap:8px;flex-wrap:nowrap"><input type="checkbox" data-wk="${esc(w.key)}" ${k<3?'checked':''}><b style="font-family:'Noto Serif SC',serif;font-size:1.3rem">${esc(w.hz)}</b><b>${esc(w.key)}</b></span><span class="small" style="color:var(--seal)">sai ${w.bad}/${w.n} (${Math.round(w.rate*100)}%)</span></label>
       <div class="small muted" style="margin:-2px 0 4px 6px">${weakTips(w.key).map(esc).join('<br>')}</div>`).join('')}</div>
     <div class="row" style="margin-top:10px"><button class="btn pri" id="wkgo">Bắt đầu luyện</button></div></div>`
     :`<div class="card" style="padding:14px"><h2 style="margin:0 0 6px">Âm hay sai của bạn</h2><p class="small muted" style="margin:0">Chưa đủ dữ liệu. Hãy luyện nói vài bài (có bật chấm Azure càng tốt), app sẽ tự ghi lại âm nào bạn hay sai.</p></div>`; }
  else if(WK.i>=WK.L.length){ body=`<div class="card" style="padding:16px;text-align:center"><h2 style="margin:0">Xong ${WK.L.length} từ</h2><p class="small muted">Điểm từng âm đã được cập nhật vào thống kê "Âm hay sai".</p><div class="row" style="justify-content:center"><button class="btn pri" id="wkback">Chọn âm khác</button></div></div>`; }
  else { const x=WK.L[WK.i], w=x.w;
    body=`<div class="row" style="justify-content:space-between;margin-bottom:6px"><span class="small muted">Từ ${WK.i+1}/${WK.L.length} · âm đang luyện: <b>${esc(x.key)}</b></span><button class="btn sm" id="wkback">Dừng</button></div>
     <div class="card" style="padding:10px 12px;margin-bottom:8px"><div class="small">${weakTips(x.key).map(esc).join('<br>')}</div></div>
     <div class="card" id="wkprac">${practiceHTML({zh:w.hz,py:w.py,vi:w.vi,t:w.tw||[]})}</div>
     <div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn pri" id="wknext">Từ tiếp <small style="opacity:.7">(Enter)</small></button></div>`; }
  V.innerHTML=srsModeBar()+body; bindModeBar();
  const g=$('#wkgo'); if(g) g.onclick=()=>{ const keys=[...V.querySelectorAll('[data-wk]:checked')].map(c=>c.dataset.wk); if(!keys.length){ toast('Chọn ít nhất một âm.'); return; } weakStart(keys); };
  const bk=$('#wkback'); if(bk) bk.onclick=()=>{ WK=null; CUR=null; micUI(false); renderWeak(); };
  const nx=$('#wknext'); if(nx) nx.onclick=()=>{ WK.i++; renderWeak(); };
  if(WK&&WK.i<WK.L.length){ const w=WK.L[WK.i].w; bindPractice($('#wkprac'),{zh:w.hz,py:w.py,vi:w.vi,t:w.tw||[]}); playRef(w.hz); } else { CUR=null; micUI(false); }
}
function modeKey(e){
  if(SR.mode==='listen'&&LS&&!LS.done){ const q=LS.Q[LS.i];
    if((e.key==='s'||e.key==='S')){ e.preventDefault(); playRef(q.say); return; }
    if(LS.pick==null&&q.ty!=='py'&&['1','2','3','4'].includes(e.key)){ e.preventDefault(); LS.pick=+e.key-1; listenAnswer(LS.pick===q.a); return; }
    if(LS.pick!=null&&(e.key==='Enter'||e.key===' ')){ e.preventDefault(); listenNext(); } return; }
  if(SR.mode==='weak'&&WK&&WK.i<WK.L.length&&e.key==='Enter'){ e.preventDefault(); WK.i++; renderWeak(); }
}
function srsModeBar(){
  const M=[['fwd','Hán → Việt'],['rev','Việt → Hán'],['listen','🎧 Luyện nghe'],['weak','🎯 Âm hay sai']], cur=SR.mode||'fwd';
  const nr=srsBuckets('rev'); const revDue=nr.learn.length+nr.rev.length;
  return `<div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:10px">${M.map(([m,l])=>`<button class="chip" data-srm="${m}" aria-pressed="${cur===m}">${l}${m==='rev'&&revDue?` · ${revDue}`:''}</button>`).join('')}</div>`;
}
function bindModeBar(){ V.querySelectorAll('[data-srm]').forEach(b=>b.onclick=()=>{ SR.mode=b.dataset.srm; try{ localStorage.setItem('luyennoi-srsmode',SR.mode); }catch(e){} SR.cur=null; SR.shown=false; SR.undo=null; render(); }); }
function renderSRS(){
  if(SR.mode==='listen') return renderListen();
  if(SR.mode==='weak') return renderWeak();
  V.innerHTML=srsDeckCard(); bindModeBar();
  bindTokens();
  const w=SR.cur;
  if(w&&SR.shown){ const p=$('#srs-prac'); if(p) bindPractice(p,srsTg(w)); }
  else { CUR=null; micUI(false); }
  const sh=$('#srs-show'); if(sh) sh.onclick=()=>{ SR.shown=true; renderSRS(); if(SR.cur) playRef(SR.cur.hz); };
  if(w&&SR.shown){ bindStudy(w.hz,w.ex?{zh:w.ex}:null); ensureWD(()=>{ if(view==='on-tu'&&!SUB) renderSRS(); }); }
  V.querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>srsGrade(+b.dataset.g));
}

render(); loadData().then(()=>{ render(); if(SY.token) syncNow(true).then(ch=>{ if(ch&&safeToRerender()) render(); }); }).catch(e=>{ console.error('LN',e&&e.stack); V.innerHTML='<p>Không tải được dữ liệu. Kiểm tra mạng rồi tải lại trang.</p>'; });
if('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(()=>{});
window.__LN={ST,azPerChar,toneCompare,assess:x=>assess(x),get CUR(){return CUR;}};
}
