const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');
const root=process.argv[2];
const srv=http.createServer((q,r)=>{let p=path.join(root,decodeURI(q.url.split('?')[0]));if(p.endsWith('/'))p+='index.html';fs.readFile(p,(e,b)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':{'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json'}[path.extname(p)]||'image/png'});r.end(b)})}).listen(0);
const cats=[{id:'saving',name:'저축',type:'asset',color:'#3987e5'},{id:'stock',name:'주식',type:'asset',color:'#d95926'},{id:'fixed',name:'고정비',type:'expense',color:'#199e70',budget:100000}];
const acc=(id,o={})=>({id,bank:'은행'+id,name:'통장'+id,kind:'checking',balance:1000000,rate:0,monthly:0,maturity:'',memo:'',color:'#3987e5',hist:{'2026-01':1000000},...o});
const base=o=>({opening:0,categories:cats,accounts:[],months:{},goals:[],transfers:[],tlog:[],pv:2,...o});
let b,ok=0,bad=0;
const qs=[];const Q=f=>qs.push(f);
async function T(name,data,at,fn,opt={}){
  const ctx=await b.newContext({viewport:{width:390,height:844},timezoneId:'Asia/Seoul',serviceWorkers:'block',...opt});const p=await ctx.newPage();p.setDefaultTimeout(2500);const errs=[];p.on('pageerror',e=>errs.push(e.message));p.dlg=[];p.answer=true;p.on('dialog',d=>{p.dlg.push(d.message());p.answer?d.accept():d.dismiss()});
  await p.clock.install({time:new Date(at+'T10:00:00+09:00')});
  await p.addInitScript(d=>{if(!sessionStorage.i){sessionStorage.i=1;if(d!==null)localStorage.setItem('berich.v1',d)}},typeof data==='string'||data===null?data:JSON.stringify(data));
  let r;try{await p.goto('http://localhost:'+srv.address().port+'/');r=await fn(p)}catch(e){r='예외 '+e.message.split('\n')[0]}
  if(errs.length)r=(r===true?'':r+' ')+'JS오류:'+errs[0];
  r===true?ok++:bad++;console.log(r===true?'PASS':'FAIL',name,r===true?'':'→ '+r);await ctx.close()}
const st=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('berich.v1')));
const nav=(p,v)=>p.click(`#nav [data-view=${v}]`), act=(p,a,v)=>p.click(`[data-act="${a}"]`+(v!==undefined?`[data-v="${v}"]`:''));
const eq=(a,e)=>JSON.stringify(a)===JSON.stringify(e)||`${JSON.stringify(a)} (기대 ${JSON.stringify(e)})`;
const tr=o=>({id:'t1',from:'A',to:'B',amount:100000,day:25,end:'',on:true,next:'2026-02-25',...o});

const nets=async p=>{const o=[];for(const v of ['dash','assets','acct']){await nav(p,v);o.push(+await p.getAttribute('[data-n]','data-n'))}return o};
const sum=s=>s.accounts.reduce((a,x)=>a+x.balance,0);
// 불변식: 세 화면 총액=잔액 합, 최신 월 기록=잔액, 자산 표 마지막 줄 합=총액, 이상값 없음
const inv=async p=>{const s=await st(p),t=sum(s),n=await nets(p);if(n.some(x=>x!==t))return '총액 '+n+' vs '+t;
 for(const x of s.accounts){const k=Object.keys(x.hist).sort().pop();if(x.hist[k]!==x.balance)return `${x.id} 기록 ${x.hist[k]}≠${x.balance}`}
 await nav(p,'assets');for(const g of ['month','year']){await act(p,'agran',g);await act(p,'range','0');const r=await p.evaluate(()=>{const a=assetSeries();return a.series.reduce((s,x)=>s+x.values.at(-1),0)});if(r!==t)return g+' 그래프 '+r+' vs '+t;if(/NaN|undefined|Infinity/.test(await p.innerHTML('#main')))return '이상값'}
 return true};
const all=async(...f)=>{for(const x of f){const r=await x();if(r!==true)return r}return true};
const undoAll=async(p,pick=()=>0)=>{await nav(p,'acct');await p.click('.tbl summary');for(let i=0;i<150;i++){const n=await p.locator('[data-act=undotr]').count();if(!n)break;await p.locator('[data-act=undotr]').nth(pick(n,i)).click()}};

const imp=async(p,d,raw)=>{await nav(p,'settings');await p.setInputFiles('#file',{name:'b.json',mimeType:'application/json',buffer:Buffer.from(raw||JSON.stringify(d))});await p.waitForTimeout(150)};
const dl=async(p,a)=>{await nav(p,'settings');const [d]=await Promise.all([p.waitForEvent('download'),act(p,a)]);return [d.suggestedFilename(),fs.readFileSync(await d.path(),'utf8')]};
const clean=async p=>{for(const v of ['dash','input','acct','assets','perk','settings']){await nav(p,v);const t=await p.innerText('#main');if(/NaN|undefined|Infinity|∞|Invalid|\[object/.test(t))return v+' 이상값: '+t.match(/.{0,25}(NaN|undefined|Infinity|∞|Invalid|\[object).{0,10}/)[0]}return true};
const csv=t=>{const R=[];let r=[],c='',q=false;t=t.replace(/^\ufeff/,'');for(let i=0;i<t.length;i++){const x=t[i];if(q){if(x==='"'){if(t[i+1]==='"'){c+=x;i++}else q=false}else c+=x}else if(x==='"')q=true;else if(x===','){r.push(c);c=''}else if(x==='\n'){r.push(c.replace(/\r$/,''));R.push(r);r=[];c=''}else if(x!=='\r')c+=x}r.push(c);R.push(r);return R};
const rich=()=>structuredClone(base({opening:12345,hide:false,netSrc:'calc',theme:{mode:'light',acc:'#fb7185',acc2:'#fbbf24',pad:10},categories:cats.concat({id:'c9',name:'a"b,c\n<i>',type:'expense',color:'#123456'}),accounts:[acc('A',{memo:'메모"x"',hist:{'2026-01':1000000}}),acc('B',{kind:'invest',cost:5,balance:-7,hist:{'2026-01':-7},maturity:'2027-02-28',rate:3.5})],transfers:[tr({next:'2026-02-25',last:'2026-01-25'})],tlog:[{id:'l1',tid:'t1',date:'2026-01-25',from:'A',to:'B',amount:5,cf:0,ct:5}],goals:[{id:'g1',name:'집 & <차>',target:1e9,due:'2030-01',src:'B'}],months:{'2025-12':{salary:3e6,other:5,amounts:{saving:-1000,c9:77},memo:'줄1\n줄2 "인용", 쉼표'},'2026-01':{salary:1,other:0,amounts:{},memo:'=1+1'}}}));
const srt=o=>Array.isArray(o)?o.map(srt):o&&typeof o==='object'?Object.fromEntries(Object.keys(o).sort().map(k=>[k,srt(o[k])])):o;

const fuzz=(seed,n)=>{ // 페이지 안에서 실행
 let r=seed;const R=k=>{r=(r*1103515245+12345)&0x7fffffff;return Math.floor(r/0x7fffffff*k)},P=a=>a[R(a.length)];window.confirm=()=>R(4)>0;window.alert=()=>{};
 const vals=['','0','-','-5000','1,234.56','999999999999999999','300000','50000','1000000','abc','12','한글 이름','<b>x</b>'],skip=['update','export','csv','import'];const log=[];
 const chk=()=>{const m=document.querySelector('#main'),t=m.innerText;if(/NaN|undefined|Infinity|∞|\[object/.test(t)||/NaN|undefined|Infinity/.test([...m.querySelectorAll('svg')].map(x=>x.outerHTML).join('')))return '이상값';
  if(!m.children.length)return '빈 화면';const ds=dstr(new Date());
  if(S.accounts.length&&S.netSrc!=='calc'&&netNow()!==S.accounts.reduce((a,x)=>a+x.balance,0))return '총액';
  for(const x of S.accounts){if(!Number.isFinite(x.balance)||!Number.isFinite(x.cost||0))return '잔액 숫자';const k=Object.keys(x.hist).sort().pop();if(x.hist[k]!==x.balance)return '기록≠잔액 '+JSON.stringify(x)}
  for(const t of S.transfers){if(t.from===t.to||!(t.amount>0)||(t.on&&!trEnded(t)&&t.next<=ds&&dstr(now)===ds))return '이체 '+JSON.stringify(t);for(const i of [t.from,t.to])if(i!=='ext'&&!accOf(i))return '없는 계좌 이체'}
  for(const g of S.goals)if(!['net','acct'].includes(g.src)&&!accOf(g.src))return '목표 기준';
  const a=assetSeries(),l=a.series.reduce((q,x)=>q+x.values.at(-1),0);if(Math.abs(l-netNow())>1e-3)return `자산그래프 ${l}≠${netNow()}`;
  if(localStorage.getItem(KEY)&&!log.at(-1).startsWith('theme')){const d=JSON.parse(localStorage.getItem(KEY));const q=o=>{o=norm(JSON.parse(JSON.stringify(o)));delete o.theme;return JSON.stringify(o)};if(q(d)!==q(S))return '저장≠메모리'}
  const c=o=>Array.isArray(o)?o.map(c):o&&typeof o==='object'?Object.fromEntries(Object.keys(o).sort().filter(k=>o[k]!==undefined).map(k=>[k,c(o[k])])):o;
  const s1=c(S),s2=c(norm(JSON.parse(JSON.stringify(S))));for(const k of Object.keys(s1)){if(k==='months')for(const z of [s1,s2])for(const q in z.months)if(!z.months[q].memo)delete z.months[q].memo;
   if(k==='accounts')for(const q of [...s1.accounts,...s2.accounts])for(const f of ['cost','rate','monthly'])q[f]=q[f]||0;if(k==='categories')for(const q of [...s1[k],...s2[k]])q.budget=q.budget||0;if(k==='tlog')for(const q of [...s1[k],...s2[k]])q.tid=q.tid||'';if(JSON.stringify(c(s1[k]))!==JSON.stringify(c(s2[k])))return `새로고침 후 달라짐 ${k}: ${JSON.stringify(s1[k]).slice(0,300)} // ${JSON.stringify(s2[k]).slice(0,300)}`}
  return ''};
 for(let i=0;i<n;i++){let a='';try{const z=R(10);
   if(z<2){const b=P([...document.querySelectorAll('#nav button')]);a='nav '+b.dataset.view;b.click()}
   else if(z<5){const e=[...document.querySelectorAll('#main input:not([type=file]),#main select,#main textarea')];if(e.length){const x=P(e);let v=P(vals);if(x.tagName==='SELECT')v=P([...x.options]).value;else if(x.type==='color')v='#12ab'+(10+R(80));else if(x.type==='month')v=P(['','2026-01','2027-03','2030-12']);else if(x.type==='date')v=P(['','2026-03-01','2028-02-29']);else if(x.type==='range')v=R(64)+'';a=(x.dataset.theme?'theme ':'입력 ')+JSON.stringify(x.dataset)+'='+v;x.focus();x.value=v;x.dispatchEvent(new Event('input',{bubbles:true}));x.dispatchEvent(new Event('change',{bubbles:true}))}else a='-'}
   else{const save=[...document.querySelectorAll('#main [data-act^=save]')];const e=save.length&&R(3)===0?save:[...document.querySelectorAll('#main [data-act]')].filter(x=>!skip.includes(x.dataset.act)&&!(x.dataset.act==='reset'&&R(10))&&!(x.dataset.act.startsWith('del')&&R(3)));if(e.length){const x=P(e);a='클릭 '+x.dataset.act+' '+(x.dataset.v||'');x.click()}else a='-'}
  }catch(e){log.push(a);return {e:'JS '+e.message,log:log.slice(-8)}}
  log.push(a);const e=window.__err||chk();if(e)return {e,i,log:log.slice(-8)}}
 return {ok:S.tlog.length+'/'+S.accounts.length+'/'+S.transfers.length}};
const seedD=()=>base({accounts:[acc('A'),acc('B',{kind:'invest',cost:500000}),acc('C',{balance:0,hist:{'2026-01':0}})],transfers:[tr(),tr({id:'t2',from:'ext',to:'A',day:31,next:'2026-02-28',amount:2e6}),tr({id:'t3',from:'B',to:'C',day:1,next:'2026-02-01'})],goals:[{id:'g1',name:'집',target:1e8,due:'2028-01',src:'B'}],months:{'2025-11':{salary:3e6,other:0,amounts:{saving:5e5}},'2026-01':{salary:3e6,other:0,amounts:{saving:5e5,fixed:2e5}}}});
(async()=>{b=await chromium.launch();
const nat=(o)=>async p=>{let calls=0;await p.route('**/releases/latest',r=>r.fulfill({status:200,headers:{'access-control-allow-origin':'*'},contentType:'application/json',body:JSON.stringify({tag_name:o.v||'v99.0.0'})}));await p.addInitScript(o=>{window.calls=0;window.Capacitor={isNativePlatform:()=>true,Plugins:{ApkInstaller:{addListener:async(n,f)=>{window.prog=f;return{remove(){window.removed=1}}},install:()=>{window.calls++;return new Promise((a,b)=>{window.done=a;window.fail=m=>b(new Error(m))})},saveText:async x=>{window.saved=x;if(o.sf)throw new Error('disk');return{shared:false}}}}}},o);await p.reload();await nav(p,'settings')};



const wnat=async(p,o={})=>{await p.addInitScript(o=>{window.sent=[];window.Capacitor={isNativePlatform:()=>true,isPluginAvailable:()=>true,Plugins:{ApkInstaller:{},BerichWidget:{sync:async x=>{sent.push(JSON.parse(x.json))},preview:async()=>({png:''}),pin:async()=>({ok:true}),addListener(){},launchView:async()=>({view:''})}}}},o);await p.reload();await p.waitForTimeout(100)};

const go=async(p,d)=>{await p.clock.setFixedTime(new Date(d+'T10:00:00+09:00'));await p.reload()};
const W=n=>Math.round(n).toLocaleString('ko-KR')+'원',P1=v=>Math.round(v*10)/10+'%';
const rng=s=>k=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)%k};
const YM=(y,m)=>{while(m>12){m-=12;y++}while(m<1){m+=12;y--}return `${y}-${String(m).padStart(2,'0')}`};
const sh=(ym,d)=>YM(+ym.slice(0,4),+ym.slice(5)+d);
// 무작위 3년치 자료 (난수가 고르게 섞이는지도 아래에서 확인)
const mk=seed=>{const R=rng(seed),C=[...cats,{id:'food',name:'식비',type:'expense',color:'#c98500',budget:400000}],months={};for(let i=-30;i<=2;i++){if(R(6)===0)continue;const a={};for(const c of C)if(R(4))a[c.id]=(R(3)===0&&c.type==='asset'?-1:1)*R(1500)*1000;months[sh('2026-02',i)]={salary:R(5)?R(6000)*1000:0,other:R(3)?0:R(900)*1000,amounts:a,memo:R(5)?'':'메모'+i}}return base({categories:C,months,opening:R(5e7)})};
const Ag=(s,ks)=>{const o={inc:0,by:{},as:0,ex:0};for(const c of s.categories)o.by[c.id]=0;for(const k of ks){const m=s.months[k];if(!m)continue;o.inc+=m.salary+m.other;for(const c of s.categories){const v=m.amounts[c.id]||0;o.by[c.id]+=v;c.type==='asset'?o.as+=v:o.ex+=v}}o.un=o.inc-o.as-o.ex;return o};
const has=(s,k)=>{const m=s.months[k];return!!m&&(m.salary||m.other||Object.values(m.amounts).some(Boolean))};

const sav=o=>acc('D',{kind:'saving',balance:0,rate:3.5,start:'2026-02-10',maturity:'2027-02-10',hist:{'2026-02':0},...o});


const PV=t=>{const m=t.replace(/,/g,'').match(/^(-?)([\d.]+)(조|억|만)?$/);return m?(m[1]?-1:1)*m[2]*({조:1e12,억:1e8,만:1e4}[m[3]]||1):NaN};

const DIM=(y,m)=>new Date(Date.UTC(y,m,0)).getUTCDate(),ds=(y,m,d)=>`${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
const plus=(d,n)=>new Date(Date.parse(d)+n*864e5).toISOString().slice(0,10);
// 매달 day일(짧은 달은 말일)에 해당하는지로만 판단하는 따로 짠 달력
const isDay=(d,day)=>+d.slice(8)===Math.min(day,DIM(+d.slice(0,4),+d.slice(5,7)));



const at=(p,d,h='09:00')=>p.clock.setFixedTime(new Date(`${d}T${h}:00+09:00`));
const toast=p=>p.innerText('#toast');
// 네이티브 앱 흉내: 플러그인을 registerPlugin으로 받는 실제 방식, 실패도 흉내 냄
const app=async(p,o={})=>{await p.route('**/releases/latest',r=>r.fulfill({status:200,headers:{'access-control-allow-origin':'*'},contentType:'application/json',body:JSON.stringify(o.rel||{tag_name:'v99.0.0'})}));p.apk=[];await p.route('**/berich.apk',r=>{p.apk.push(r.request().url());return r.fulfill({status:204})});
 await p.addInitScript(o=>{window.sent=[];window.reg=[];window.n=0;const fail=m=>async()=>{throw m==='빈'?undefined:new Error(m)};const P={ApkInstaller:{addListener:async()=>({remove(){}}),install:o.install?fail(o.install):()=>new Promise(a=>window.done=a),saveText:o.save?fail(o.save):async x=>{window.saved=x;return{shared:!!o.shared}}},BerichWidget:{sync:async x=>{if(window.syncFail)throw new Error('x');sent.push(JSON.parse(x.json))},preview:o.preview?fail('p'):async()=>({png:''}),pin:o.pin?fail('p'):async()=>({ok:true}),addListener:(n,f)=>{window.wopen=f;return{remove(){}}},launchView:o.launch?fail('l'):async()=>({view:''})}};
  window.Capacitor={isNativePlatform:()=>true,isPluginAvailable:()=>true,registerPlugin:o.none?()=>undefined:n=>{reg.push(n);return P[n]},Plugins:{}}},o);await p.reload();await p.waitForTimeout(60)};
const LOOK=()=>{const o=new Set();const w=document.createTreeWalker(document.querySelector('#main'),4);let n;const line=(n,a,b)=>{const r=document.createRange();r.setStart(n,a);r.setEnd(n,b);return new Set([...r.getClientRects()].filter(x=>x.width>.5).map(x=>Math.round(x.top/4))).size};
 while(n=w.nextNode()){const e=n.parentElement;if(e.closest('svg,textarea,option')||!e.getClientRects().length)continue;const box=e.closest('p,li,td,small,b,span,h1,h2,div').getBoundingClientRect().width;
  for(const m of n.data.matchAll(/\S+/g)){if(m[0].length>14)continue;if(line(n,m.index,m.index+m[0].length)>1)for(const q of m[0].matchAll(/[^·/]+/g))if(line(n,m.index+q.index,m.index+q.index+q[0].length)>1)o.add('갈라짐 '+m[0])}}
 for(const e of document.querySelectorAll('#main .nm,#main .cat .txt'))if(e.scrollWidth>e.clientWidth+1&&(e.value||e.textContent).length<=6)o.add('잘림 '+(e.value||e.textContent));
 for(const e of document.querySelectorAll('#main .acc .ai b'))if(/^-\s/.test(e.textContent))o.add('빈 은행 '+e.textContent);return [...o]};
const BIG=k=>{const E=[...document.querySelectorAll('#main *')].filter(e=>!e.closest('svg')&&!e.dataset.big),f=E.map(e=>parseFloat(getComputedStyle(e).fontSize));E.forEach((e,i)=>{e.style.fontSize=f[i]*k+'px';e.dataset.big=1});if(window.fit)fit()};
// 임직원 할인 한도 (더마켓+올리브영, 1월~12월)
const pk=(months,limit)=>base({perk:{...(limit===undefined?{}:{limit}),months}});
const put=async(p,k,s,v)=>{await p.fill(`[data-pk="${k}"][data-shop=${s}]`,v)};
const see=p=>p.evaluate(()=>{const t=[...document.querySelectorAll('#perkout .pj>div')].map(e=>[...e.children].map(x=>x.textContent.trim()));return {c:document.querySelector('#perkout svg text.amt')?.textContent,t,l:[...document.querySelectorAll('#perkout .lg')].map(e=>e.textContent.replace(/\s+/g,''))}});
const NAV=k=>{for(const e of document.querySelectorAll('#nav button,#nav button span,#nav .brand *'))if(!e.dataset.nb){e.style.fontSize=parseFloat(getComputedStyle(e).fontSize)*(e.matches('button')?1:k)+'px';e.dataset.nb=1}};
// 다가오는 일정, 휴대폰 알림, 연말 결산
const sub=(o={})=>({id:'s1',name:'통신비',amount:55000,day:21,cycle:'m',mon:1,cat:'fixed',on:true,...o});
const setF=async(p,f,o)=>{for(const [k,v] of Object.entries(o)){const q=`#main [data-${f}="${k}"]`;(await p.$eval(q,e=>e.tagName))==='SELECT'?await p.selectOption(q,String(v)):await p.fill(q,String(v))}};
const addSub=async(p,o)=>{await act(p,'newsub');await setF(p,'sub',o);await act(p,'savesub')};
const am=async(p,k,c='fixed')=>((await st(p)).months[k]||{amounts:{}}).amounts[c];
const inp=(p,k,v)=>p.fill(`[data-in="${k}"]`,v);
const fx=p=>p.$$eval('.fx',a=>a.filter(e=>!e.hidden).map(e=>e.textContent));
// 알림 플러그인 흉내: 예약 목록을 실제처럼 쌓고 지움
const ln=async(p,o={})=>{await p.addInitScript(o=>{window.pend=[];window.calls=[];window.shown=[];window.perm=o.perm||'granted';window.ask=o.ask||'granted';const j=x=>JSON.parse(JSON.stringify(x)),w=async n=>{calls.push(n);await new Promise(r=>setTimeout(r,o.slow||0));if(window.bad===n||o.bad===n)throw new Error('x')};
 const L={checkPermissions:async()=>{await w('check');return{display:perm}},requestPermissions:async()=>{await w('request');return{display:perm=ask}},getPending:async()=>{await w('pending');return{notifications:j(pend)}},cancel:async x=>{await w('cancel');const d=x.notifications.map(n=>n.id);pend=pend.filter(n=>!d.includes(n.id))},schedule:async x=>{await w('schedule');if(perm!=='granted')throw new Error('off');for(const n of j(x.notifications)){if(n.schedule){pend=pend.filter(q=>q.id!==n.id);pend.push(n)}else shown.push(n)}},createChannel:async x=>{window.chan=x;await w('channel')},addListener:(n,f)=>{window['on_'+n]=f;return{remove(){}}}};
 window.Capacitor={isNativePlatform:()=>true,isPluginAvailable:n=>o.none?false:n==='LocalNotifications',registerPlugin:()=>L}},o);await p.reload();await p.waitForTimeout(150)};
const wait=p=>p.waitForTimeout(700);
const pend=p=>p.evaluate(()=>pend.map(n=>[n.id,n.title,n.body,n.schedule.at]).sort((a,b)=>a[3]<b[3]?-1:1));
const kst=s=>new Date(Date.parse(s)+9*36e5).toISOString().slice(0,16).replace('T',' ');
// 따로 짠 달력: 하루씩 넘기며 그날 있는 일을 찾음
const EVS=(s,from,days)=>{const o=[];for(let i=0;i<=days;i++){const d=plus(from,i);for(const t of s.transfers)if(t.on&&d>=t.next&&isDay(d,t.day)&&!(t.end&&d.slice(0,7)>t.end))o.push([d,'tr',t.amount]);for(const x of s.subs)if(x.on&&isDay(d,x.day)&&(x.cycle==='m'||+d.slice(5,7)===x.mon))o.push([d,'sub',x.amount,x.name])}for(const x of s.accounts)if(x.maturity&&x.maturity>=from)o.push([x.maturity,'mat',0,x.bank+' '+x.name]);return o};
const rnd=seed=>{const R=rng(seed),A=['A','B','C'].map(i=>acc(i,{maturity:R(2)?plus('2026-01-31',R(500)):'',kind:'saving'})),T=[],U=[];for(let i=0;i<R(4);i++){const day=1+R(31);let d='2026-02-01';while(!isDay(d,day))d=plus(d,1);T.push(tr({id:'t'+i,from:P(R,['A','ext']),to:P(R,['B','C']),amount:1+R(9e6),day,next:d,end:R(3)?'':P(R,['2026-04','2026-08']),on:!!R(5)}))}for(let i=0;i<R(6);i++)U.push(sub({id:'s'+i,name:'구독'+i,amount:1+R(1e5),day:1+R(31),cycle:R(3)?'m':'y',mon:1+R(12),on:!!R(5)}));return base({accounts:A,transfers:T,subs:U})};const P=(R,a)=>a[R(a.length)];
const RP=p=>p.$$eval('.rp',a=>a.map(e=>e.innerText.replace(/\s+/g,' ')));const mo=(sal,sv,fx,o=0)=>({salary:sal,other:o,amounts:{saving:sv,fixed:fx}});
// 15회차: 지출 적기를 오래 쓰는 상황과 다른 기능의 조합
const C4=[...cats,{id:'living',name:'생활비',type:'expense',color:'#c98500',budget:100000},{id:'fun',name:'여가',type:'expense',color:'#d55181'}];
const lb=o=>base({categories:C4,...o}),lg=o=>({id:'x1',d:'2026-04-10',c:'living',a:10000,m:'',...o});
const F=(p,o)=>p.evaluate(o=>{for(const k in o){const i=document.querySelector(`[data-log="${k}"]`);i.value=o[k];i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}))}},o);
const add=async(p,a,c,o={})=>{await F(p,{a:String(a),...o});if(c)await act(p,'logcat',c);await act(p,'savelog')};
const open=async p=>{await nav(p,'dash');await act(p,'golog')};
const am2=async(p,k)=>((await st(p)).months[k]||{amounts:{}}).amounts;
const row=p=>p.$$eval('#main .sb',a=>a.map(e=>e.innerText.replace(/\s+/g,' ')));
const wn=async(p,o={})=>{await p.addInitScript(o=>{window.sent=[];window.Capacitor={isNativePlatform:()=>true,isPluginAvailable:n=>n!=='LocalNotifications',Plugins:{ApkInstaller:{},BerichWidget:{sync:async x=>{sent.push(JSON.parse(x.json))},preview:async()=>({png:'iVBORw0KGgo='}),pin:async x=>({ok:true}),addListener:(n,f)=>{window.wopen=f;return{remove(){}}},launchView:async()=>({view:o.view||''})}}}},o);await p.reload();await wait(p)};
const last=async p=>{await p.evaluate(()=>pushWidget());return p.evaluate(()=>sent.at(-1))};

// 14개월 동안 매일 쓰는 이야기: 따로 계산한 장부와 홈·결산·CSV·위젯이 모두 같아야 함
for(const seed of [1,2])Q(()=>T(`14개월 사용 ${seed}: 월급·구독·매일 지출·이체·한도를 이어 쓰면 월별·연도별·결산·CSV·위젯이 따로 계산한 장부와 같음`,lb({netSrc:'acct',accounts:[acc('A',{balance:1e7,hist:{'2025-11':1e7}}),acc('B',{balance:0,hist:{'2025-11':0}})],transfers:[tr({day:31,next:'2025-11-30',amount:250000})],subs:[sub({amount:55000,day:21}),sub({id:'s2',name:'보험',amount:300000,cycle:'y',mon:3,day:14,cat:'fixed'}),sub({id:'s3',name:'영상',amount:17000,cat:'fun',day:5})]}),'2025-11-03',async p=>{const R=rng(seed*991),A={},J=[];let day='2025-11-03',moved=0;const E=(f,a)=>p.evaluate(f,a);
 await wn(p);
 for(let n=0;n<425;n+=1+R(4)){day=plus('2025-11-03',n);const ym=day.slice(0,7);await p.clock.setFixedTime(new Date(day+'T21:10:00+09:00'));await E(()=>rollover());
  if(!A[ym])A[ym]={sal:0,fixed:0,living:0,fun:0,saving:0,fx:0};const M=A[ym],fill=()=>{if(!M.fx){M.fx=1;M.fixed+=55000+(ym.slice(5)==='03'?300000:0);M.fun+=17000}};
  if(+day.slice(8)>=10&&!M.sal){fill();M.sal=3e6+R(9)*1e4;M.saving=5e5;await E(([y,a])=>{U.view='input';U.inYm=y;closeForms();render();for(const [k,v] of Object.entries(a)){const e=document.querySelector(`[data-in="${k}"]`);e.value=String(v);e.dispatchEvent(new Event('input',{bubbles:true}))}},[ym,{salary:M.sal,saving:M.saving}])}
  const c=['living','fun','fixed'][R(3)],a=100+R(40)*250;fill();M[c]+=a;J.push([day,a]);await E(([c,a])=>{U.view='dash';closeForms();render();document.querySelector('[data-act=golog]').click();const g=f=>document.querySelector(`[data-log="${f}"]`);g('a').value=String(a);document.querySelector(`[data-act=logcat][data-v="${c}"]`).click();document.querySelector('[data-act=savelog]').click()},[c,a])}
 for(const k of Object.keys(A))if(plus(YM(+k.slice(0,4),+k.slice(5)+1)+'-01',-1)<=day)moved++;
 const ks=Object.keys(A).sort(),yr=y=>ks.filter(k=>k.startsWith(y)),ex=k=>A[k].fixed+A[k].living+A[k].fun,S1=(l,f)=>l.reduce((s,k)=>s+f(k),0);
 const got=await E(()=>{const r=reportInfo(2026);return {m:Object.fromEntries(allKeys().map(k=>{const a=agg([k]);return [k,[a.income,a.assets,a.spent]]})),r:[r.a.income,r.a.assets,r.a.spent,r.top.map(x=>[x.id,x.value])],prev:r.prev&&[r.both.length,r.prev.spent,r.now2.spent],net:netNow(),b:S.accounts[1].balance,log:S.log.length,csv:toCsv().split('\r\n').slice(1).map(l=>l.split(',').slice(0,8).map(x=>x.replace(/"/g,'')))}});
 const Y=yr('2026'),tops=['fixed','living','fun'].map(c=>[c,S1(Y,k=>A[k][c])]).filter(x=>x[1]).sort((x,y)=>y[1]-x[1]),both=Y.filter(k=>A[YM(+k.slice(0,4)-1,+k.slice(5))]);
 const exp={m:Object.fromEntries(ks.map(k=>[k,[A[k].sal,A[k].saving,ex(k)]])),r:[S1(Y,k=>A[k].sal),S1(Y,k=>A[k].saving),S1(Y,ex),tops],prev:[both.length,S1(both,k=>ex(YM(+k.slice(0,4)-1,+k.slice(5)))),S1(both,ex)],net:1e7,b:moved*250000,log:J.length,csv:ks.map(k=>[k,A[k].sal,0,A[k].saving,0,A[k].fixed,A[k].living,A[k].fun].map(String))};
 const w=await last(p),lm=day.slice(0,7);const ws=[w.spend.day,w.spend.month,w.budget.limit,w.budget.used];const x=eq(got,exp);if(x!==true)return x.slice(0,1500);
 return eq(ws,[J.filter(j=>j[0]===day).reduce((s,j)=>s+j[1],0),ex(lm),200000,A[lm].fixed+A[lm].living])}));
Q(()=>T('두 탭에서 번갈아 30건씩 적고 고쳐도 기록과 합계가 하나도 사라지지 않음',lb({}),'2026-04-10',async p=>{const q=await p.context().newPage();await q.goto(p.url());await open(p);await open(q);let n=0;for(let i=0;i<30;i++){const [x,y]=i%2?[p,q]:[q,p];await add(x,100+i,['living','fun'][i%3?0:1]);n+=100+i;await y.waitForFunction(k=>S.log.length===k,i+1)}await act(p,'editlog',(await st(p)).log[4].id);await F(p,{a:'9999'});await act(p,'savelog');n+=9999-104;await q.waitForFunction(()=>S.log[4].a===9999);const s=await st(q),m=s.months['2026-04'].amounts;return eq([s.log.length,m.living+m.fun,await q.evaluate(()=>S.log.reduce((a,x)=>a+x.a,0))],[30,n,n])}));
Q(()=>T('해외 이동: 한국에서 적은 오늘 기록을 날짜가 하루 늦은 곳에서도 메모를 고칠 수 있음, 새로 적는 건 그곳의 오늘까지',lb({log:[lg({d:'2026-04-11',m:'공항'})],months:{'2026-04':{salary:0,other:0,amounts:{living:10000}}}}),'2026-04-11',async p=>{await open(p);await act(p,'editlog','x1');await F(p,{m:'공항 커피',a:'9000'});await act(p,'savelog');const a=[await toast(p),(await st(p)).log[0].m,await am2(p,'2026-04')];await add(p,5,'fun',{d:'2026-04-11'});a.push(await toast(p));return eq(a,['저장했어요','공항 커피',{living:9000},'오늘까지의 지출만 적을 수 있어요'])},{timezoneId:'America/Los_Angeles'}));
Q(()=>T('적다가 홈 화면에 나가 지출 위젯을 다시 눌러도 적던 금액이 그대로, 묻지도 않음',lb({log:[lg()]}),'2026-04-10',async p=>{await wn(p);await act(p,'golog');await F(p,{a:'4500',m:'커피'});await p.evaluate(()=>wopen({view:'log'}));const a=[await p.inputValue('[data-log=a]'),await p.inputValue('[data-log=m]'),p.dlg.length,await p.evaluate(()=>document.activeElement.dataset.log)];await act(p,'savelog');await p.evaluate(()=>wopen({view:'log'}));return eq([a,(await st(p)).log.length,await p.inputValue('[data-log=a]')],[['4,500','커피',0,'a'],2,''])}));
Q(()=>T('기록을 고치던 중 지출 위젯을 눌러도 고치던 값이 남고, 손대지 않았으면 새로 적기로',lb({log:[lg()]}),'2026-04-10',async p=>{await wn(p);await act(p,'golog');await act(p,'editlog','x1');await p.evaluate(()=>wopen({view:'log'}));const a=await p.evaluate(()=>U.log);await act(p,'editlog','x1');await act(p,'logcat','fun');await p.evaluate(()=>wopen({view:'log'}));return eq([a,await p.evaluate(()=>[U.log,document.querySelector('.lc .on').innerText]),p.dlg.length],['new',['x1','여가'],0])}));
Q(()=>T('PC 엔터: 금액·메모 칸에서 저장, 한글 조합 중에는 저장 안 함, 빠르게 두 번 눌러도 한 건만',lb({}),'2026-04-10',async p=>{await open(p);await p.fill('[data-log=a]','１２，０００원');await p.keyboard.press('Enter');await p.fill('[data-log=a]','7');await p.fill('[data-log=m]','라면');await p.evaluate(()=>document.querySelector('[data-log=m]').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,isComposing:true})));const n=(await st(p)).log.length;await p.keyboard.press('Enter');await F(p,{a:'9'});await p.evaluate(()=>{const b=document.querySelector('[data-act=savelog]');b.click();document.querySelector('[data-act=savelog]').click()});return eq([n,(await st(p)).log.map(x=>[x.a,x.m]),await am2(p,'2026-04')],[1,[[12000,''],[7,'라면'],[9,'']],{living:12016}])}));
Q(()=>T('예산: 적을 때마다 80%·100%를 넘는 순간 홈 예산 표시와 위젯이 따라가고, 지우면 되돌아옴',lb({}),'2026-04-10',async p=>{await wn(p);const o=[],bud=async()=>{await nav(p,'dash');return (await p.locator('.bud',{hasText:'생활비'}).locator('.st').innerText()).trim()};for(const a of [79999,1,20000,1]){await open(p);await add(p,a,'living');const w=await last(p);o.push([w.budget.used,await bud()])}await open(p);await act(p,'editlog',(await st(p)).log[3].id);await act(p,'dellog');o.push([(await last(p)).budget.used,await bud()]);return eq(o,[[79999,'✓ 여유'],[80000,'! 주의'],[100000,'! 주의'],[100001,'! 초과'],[100000,'! 주의']])}));
Q(()=>T('항목 정리: 이름·색·종류를 바꿔도 기록이 따라가고, 항목을 새로 만들어 바로 골라 적을 수 있음',lb({log:[lg()],months:{'2026-04':{salary:0,other:0,amounts:{living:10000}}}}),'2026-04-10',async p=>{await nav(p,'settings');await p.fill('[data-cat="3"][data-f=name]','식비 <b>');await p.press('[data-cat="3"][data-f=name]','Tab');await act(p,'addcat');await p.fill('[data-cat="5"][data-f=name]','반려동물');await p.press('[data-cat="5"][data-f=name]','Tab');await open(p);const a=[await row(p),await p.$$eval('.lc button',b=>b.map(x=>x.innerText))];await act(p,'logcat',(await st(p)).categories[5].id);await F(p,{a:'31000'});await act(p,'savelog');return eq([a,await row(p),await toast(p),await clean(p)],[[['식비 <b> 10,000원'],['고정비','식비 <b>','여가','반려동물']],['반려동물 31,000원','식비 <b> 10,000원'],'반려동물에 적었어요',true])}));
Q(()=>T('불러오기: 기록이 있는 백업을 불러오면 밀린 이체도 반영되고, 고치던 폼은 닫힘. 기록만 있어도 덮어쓰기 전에 물어봄',lb({log:[lg()]}),'2026-04-10',async p=>{await imp(p,lb({accounts:[acc('A'),acc('B',{balance:0,hist:{'2026-01':0}})],transfers:[tr({next:'2026-03-25'})],log:[lg({id:'n1',a:77})],months:{'2026-04':{salary:0,other:0,amounts:{living:77}}}}));const s=await st(p);await open(p);return eq([p.dlg.length,s.accounts.map(x=>x.balance),s.log.map(x=>x.id),await row(p)],[1,[900000,100000],['n1'],['생활비 77원']])}));
Q(()=>T('위젯 한도: 한도 화면에서 적거나 한도를 바꾸면 위젯 자료가 바로 따라가고, 초과·다 채움·한도 삭제도 맞음',lb({}),'2026-11-10',async p=>{await wn(p);const f=async()=>{const w=await last(p);return w.caps.map(c=>[c.id,c.used,c.limit,c.left.length,c.parts.map(x=>x.v)])};await nav(p,'perk');await put(p,'2026-01','market','4000000');await put(p,'2026-11','oy','2500000');const a=(await f())[0];await act(p,'cap','pen');await put(p,'2026-11','a','7000000');await put(p,'2026-11','b','3000000');await p.fill('#pklimit','8000000');const b=(await f())[1];await act(p,'newcap');await setF(p,'cap',{name:'복지',limit:'100',n1:'몰'});await act(p,'savecap');const c=(await f()).length;await act(p,'editcap');await act(p,'delcap');return eq([a,b,c,(await f()).length],[['perk',6500000,6000000,1,[4000000,2500000]],['pen',9000000,8000000,1,[6000000,3000000]],4,3])}));
Q(()=>T('지출 화면 글자 대비: 다크·라이트·눈부신 색에서도 고른 항목과 단추 글자가 읽힘(3:1 이상)',lb({log:[lg()]}),'2026-04-10',async p=>{const o=[];for(const t of [{mode:'dark',acc:'#22d3ee',acc2:'#a3e635'},{mode:'light',acc:'#22d3ee',acc2:'#a3e635'},{mode:'light',acc:'#ffff00',acc2:'#ffffff'},{mode:'dark',acc:'#000080',acc2:'#000000'}]){await p.evaluate(t=>{S.theme={...S.theme,...t};applyTheme();closeForms();U.view='log';render()},t);await p.waitForTimeout(350);const r=await p.evaluate(()=>{const P=s=>{const c=document.createElement('canvas');c.width=c.height=1;const x=c.getContext('2d',{willReadFrequently:true});return a=>{x.clearRect(0,0,1,1);for(const q of a){x.fillStyle=q;x.fillRect(0,0,1,1)}return [...x.getImageData(0,0,1,1).data].slice(0,3)}},mix=P(),L=c=>{const f=c.map(v=>(v/=255)<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4));return .2126*f[0]+.7152*f[1]+.0722*f[2]};return [...document.querySelectorAll('.lc .on,.lc button:not(.on),.btn.wide,.inseg .on,.sb b,.sb small,.ld span')].map(e=>{const bg=[];for(let q=e;q;q=q.parentElement)bg.unshift(getComputedStyle(q).backgroundColor);const b=mix(bg),f=mix([...bg,getComputedStyle(e).color]),x=L(b),y=L(f);return [e.className||e.tagName,Math.round((Math.max(x,y)+.05)/(Math.min(x,y)+.05)*10)/10]}).filter(x=>x[1]<3)});if(r.length)o.push([t.mode,t.acc,r])}return o.length?JSON.stringify(o).slice(0,600):true}));
Q(()=>T('기록이 있는 달에 목록 주기를 바꾸거나 멈춰도 바로 적은 금액은 남고 목록 몫만 빠짐, 미래 달도 함께',lb({subs:[sub({amount:50000})],log:[lg({c:'fixed',a:3000})],months:{'2026-03':{salary:1,other:0,amounts:{fixed:50000}},'2026-04':{salary:1,other:0,amounts:{fixed:53000},fx:1},'2026-05':{salary:1,other:0,amounts:{fixed:50000},fx:1}}}),'2026-04-10',async p=>{const f=async()=>{const m=(await st(p)).months;return ['03','04','05'].map(k=>m['2026-'+k].amounts.fixed||0)};await nav(p,'input');await act(p,'editsub','s1');await setF(p,'sub',{on:'0'});await act(p,'savesub');const a=await f();await act(p,'editsub','s1');await setF(p,'sub',{on:'1'});await act(p,'savesub');const b=await f();await act(p,'editsub','s1');await setF(p,'sub',{cycle:'y',mon:'5'});await act(p,'savesub');return eq([a,b,await f()],[[50000,3000,0],[50000,53000,50000],[50000,3000,50000]])}));
await Promise.all([1,2,3,4].map(async()=>{let f;while(f=qs.shift())await f()}));
console.log(ok,'통과',bad,'실패');await b.close();srv.close()})();
