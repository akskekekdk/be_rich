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
const clean=async p=>{for(const v of ['dash','input','acct','assets','settings']){await nav(p,v);const t=await p.innerText('#main');if(/NaN|undefined|Infinity|∞|Invalid|\[object/.test(t))return v+' 이상값: '+t.match(/.{0,25}(NaN|undefined|Infinity|∞|Invalid|\[object).{0,10}/)[0]}return true};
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
// 화면을 눈으로 봤을 때 어색한 곳을 자동으로 찾는 검사
const LOOK=()=>{const o=new Set();const w=document.createTreeWalker(document.querySelector('#main'),4);let n;const line=(n,a,b)=>{const r=document.createRange();r.setStart(n,a);r.setEnd(n,b);return new Set([...r.getClientRects()].filter(x=>x.width>.5).map(x=>Math.round(x.top/4))).size};
 while(n=w.nextNode()){const e=n.parentElement;if(e.closest('svg,textarea,option')||!e.getClientRects().length)continue;const box=e.closest('p,li,td,small,b,span,h1,h2,div').getBoundingClientRect().width;
  for(const m of n.data.matchAll(/\S+/g)){if(m[0].length>14)continue;if(line(n,m.index,m.index+m[0].length)>1)for(const q of m[0].matchAll(/[^·/]+/g))if(line(n,m.index+q.index,m.index+q.index+q[0].length)>1)o.add('갈라짐 '+m[0])}}
 for(const e of document.querySelectorAll('#main .nm,#main .cat .txt'))if(e.scrollWidth>e.clientWidth+1&&(e.value||e.textContent).length<=6)o.add('잘림 '+(e.value||e.textContent));
 for(const e of document.querySelectorAll('#main .acc .ai b'))if(/^-\s/.test(e.textContent))o.add('빈 은행 '+e.textContent);return [...o]};
const DEMO=()=>base({pv:2,categories:[{id:'saving',name:'저축',type:'asset',color:'#3987e5'},{id:'stock',name:'주식·투자',type:'asset',color:'#d95926'},{id:'fixed',name:'고정비',type:'expense',color:'#199e70',budget:650000},{id:'living',name:'생활비',type:'expense',color:'#c98500',budget:800000},{id:'leisure',name:'여가·쇼핑',type:'expense',color:'#d55181',budget:2e5}],
 months:{'2026-01':{salary:3398000,other:1200000,amounts:{saving:9e5,stock:4e5,fixed:62e4,living:71e4,leisure:18e4}},'2026-02':{salary:3435000,other:0,amounts:{saving:95e4,stock:-25e4,fixed:633500,living:883089,leisure:203503}}},
 accounts:[acc('a',{bank:'국민은행',name:'월급통장',balance:3449000,hist:{'2026-01':3326000,'2026-02':3449000}}),acc('b',{bank:'카카오뱅크',name:'26주적금 with 라이언',kind:'saving',balance:7e6,rate:4.5,monthly:5e5,start:'2025-01-10',maturity:'2026-03-20'}),acc('c',{bank:'토스뱅크',name:'먼저 이자 받는 정기예금',kind:'deposit',balance:2e7,rate:3.2,start:'2025-04-01',maturity:'2026-04-01'}),acc('d',{bank:'미래에셋증권',name:'종합계좌',kind:'invest',balance:13530000,cost:11e6}),acc('e',{bank:'삼성증권',name:'연금저축펀드',kind:'pension',balance:9900000,cost:10500000,monthly:3e5}),acc('f',{bank:'',name:'비상금',kind:'cash',balance:3e5})],
 goals:[{id:'g1',name:'전세 보증금 1억',target:1e8,due:'2028-06',src:'net'},{id:'g2',name:'유럽 여행',target:8e6,due:'2026-07',src:'b'},{id:'g3',name:'비상금',target:3e5,due:'',src:'f'}],
 transfers:[tr({id:'t1',from:'a',to:'b',amount:5e5,day:10,end:'2027-01',next:'2026-03-10'}),tr({id:'t2',from:'a',to:'e',amount:3e5,day:25,next:'2026-02-25'}),tr({id:'t3',from:'ext',to:'a',amount:3250000,day:31,next:'2026-02-28'}),tr({id:'t4',from:'a',to:'d',amount:4e6,on:false})],tlog:[{id:'l1',tid:'t1',date:'2026-02-10',from:'a',to:'b',amount:5e5,cf:0,ct:0}]});
for(const w of [320,344,360,375,384,393,412,430])Q(()=>T('낱말·금액이 두 줄로 갈라지지 않고 이름이 잘리지 않음: 폭 '+w,DEMO(),'2026-02-10',async p=>{await p.setViewportSize({width:w,height:780});const o=[];for(const v of ['dash','input','acct','assets','settings']){await nav(p,v);await p.evaluate(()=>document.querySelectorAll('details').forEach(d=>d.open=true));const r=await p.evaluate(LOOK);if(r.length)o.push(v+': '+r.join(' / '))}
 await nav(p,'acct');await p.locator('.acc').first().click();let r=await p.evaluate(LOOK);if(r.length)o.push('계좌 폼: '+r.join(' / '));await act(p,'cancelacc');await act(p,'newtr');r=await p.evaluate(LOOK);if(r.length)o.push('이체 폼: '+r.join(' / '));
 await nav(p,'dash');await act(p,'period','year');r=await p.evaluate(LOOK);if(r.length)o.push('연도별: '+r.join(' / '));const c=await clean(p);if(c!==true)o.push(c);return !o.length||o.join(' | ')}));
const BIG=k=>{const E=[...document.querySelectorAll('#main *')].filter(e=>!e.closest('svg')&&!e.dataset.big),f=E.map(e=>parseFloat(getComputedStyle(e).fontSize));E.forEach((e,i)=>{e.style.fontSize=f[i]*k+'px';e.dataset.big=1});if(window.fit)fit()};
for(const [w,k] of [[360,1.15],[360,1.3],[412,1.3],[412,1.5]])Q(()=>T(`휴대폰 글자 크기 ${Math.round(k*100)}%·폭 ${w}: 낱말·금액이 갈라지지 않고 넘치지 않음`,DEMO(),'2026-02-10',async p=>{await p.setViewportSize({width:w,height:780});const o=[];for(const v of ['dash','input','acct','assets','settings']){await nav(p,v);await p.evaluate(BIG,k);const r=(await p.evaluate(LOOK)).filter(x=>!x.startsWith('잘림'));/* 이름 줄임표는 100%에서만 금지 */if(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth))r.push('가로 넘침');
 r.push(...await p.evaluate(()=>[...document.querySelectorAll('#main input[inputmode]')].filter(e=>e.value&&e.scrollWidth>e.clientWidth+1).map(e=>'금액 잘림 '+e.value)));if(r.length)o.push(v+': '+r.join(' / '))}return !o.length||o.join(' | ')}));
Q(()=>T('띄어쓰기 없는 아주 긴 한글·영문 이름도 화면을 넘치지 않음 (폭 320·360)',(()=>{const d=DEMO(),L='가나다라마바사아자차카타파하'.repeat(3),M='Supercalifragilisticexpialidocious'.repeat(2);d.accounts[0].name=L;d.accounts[1].bank=M;d.accounts[2].memo=L;d.goals[0].name=L;d.goals[1].name=M;d.categories[1].name=L;d.categories[4].name=M;d.months['2026-02'].memo=L+M;return d})(),'2026-02-10',async p=>{const o=[];for(const w of [320,360]){await p.setViewportSize({width:w,height:780});for(const v of ['dash','input','acct','assets','settings']){await nav(p,v);const r=await p.evaluate(()=>{const o=[];if(document.documentElement.scrollWidth>innerWidth)o.push('가로 넘침');for(const e of document.querySelectorAll('#main .card *')){if(e.closest('svg,.chips,.tbl,select')||!e.getClientRects().length)continue;const c=e.closest('.card').getBoundingClientRect(),r=e.getBoundingClientRect();if(r.right>c.right+1&&getComputedStyle(e).position!=='absolute'){o.push('칸 밖 '+e.className+' '+e.textContent.slice(0,12));break}}
 for(const f of document.querySelectorAll('.field')){const l=f.querySelector('.nm'),i=f.querySelector('input');if(l&&(l.getBoundingClientRect().right>i.getBoundingClientRect().left+1||l.getBoundingClientRect().width<20))o.push('이름 겹침/안 보임 '+l.getBoundingClientRect().width)}return o});if(r.length)o.push(w+' '+v+': '+r.join(' / '))}}return !o.length||o.join(' | ')}));
Q(()=>T('입력 화면: 원 표시가 한 줄로 맞고 은행 없는 계좌는 이름만 굵게',DEMO(),'2026-02-10',async p=>{const o=[];for(const w of [360,384,412]){await p.setViewportSize({width:w,height:780});await nav(p,'input');o.push(await p.evaluate(()=>new Set([...document.querySelectorAll('.field:has(.nm) input')].map(e=>Math.round(e.getBoundingClientRect().right))).size))}await nav(p,'acct');return eq([o,await p.locator('.acc[data-v=f] .ai b').innerHTML(),await p.locator('.acc[data-v=a] .ai b').innerText()],[[1,1,1],'비상금','국민은행 월급통장'])}));
Q(()=>T('이체 카드 문구: 켜짐·멈춤·끝남·종료월 있음·없음이 서로 섞이지 않음',base({accounts:[acc('A',{balance:9e6}),acc('B')],transfers:[tr({id:'a',day:25,next:'2026-02-25'}),tr({id:'b',day:31,next:'2026-02-28',end:'2026-05'}),tr({id:'c',day:5,on:false,next:'2026-03-05'}),tr({id:'d',day:5,on:false,next:'2026-03-05',end:'2026-07'}),tr({id:'e',day:5,next:'2026-02-05',end:'2026-01'})]}),'2026-02-10',async p=>{await nav(p,'acct');const r=await p.evaluate(()=>Object.fromEntries([...document.querySelectorAll('.tr')].map(e=>[e.querySelector('[data-act=edittr]').dataset.v,[e.classList.contains('off'),e.querySelector('.trb small').textContent.trim()]])));return eq(Object.fromEntries(Object.entries(r).sort()),{a:[false,'매달 25일 · 다음 2월 25일'],b:[false,'매달 말일 · 다음 2월 28일 · 2026년 05월까지'],c:[true,'매달 5일 · 멈춤'],d:[true,'매달 5일 · 멈춤 · 2026년 07월까지'],e:[true,'매달 5일 · 종료됨']})}));
Q(()=>T('자산 그래프 시작 달: 계좌 순서와 상관없이 가장 오래된 기록부터, 이번 달 기록뿐이면 6개월만',base({accounts:[acc('A',{hist:{'2025-12':5e5,'2026-02':1e6}}),acc('B',{hist:{'2026-01':3e5,'2025-03':2e5,'2026-02':1e6}}),acc('C',{hist:{'2025-07':1,'2026-02':1e6}})]}),'2026-02-10',async p=>{const g=()=>p.evaluate(()=>{const a=assetSeries();return [a.series[0].values.length,a.series[0].values[0],a.series[0].values.at(-1)]});const a=await g();await p.evaluate(()=>{S.accounts=S.accounts.slice(0,1);S.accounts[0].hist={'2026-02':1e6}});return eq([a,await g()],[[12,2e5,3e6],[6,0,1e6]])}));
Q(()=>T('글자 크기를 키우고 앱으로 돌아오면 바로 칸에 맞춰지고, 되돌리면 원래 크기로 돌아옴',DEMO(),'2026-02-10',async p=>{await p.setViewportSize({width:360,height:780});await nav(p,'acct');const z=()=>p.evaluate(()=>[...document.querySelectorAll('.kpi b')].map(e=>+e.style.zoom||1));const a=await z();await p.evaluate(()=>{const s=document.createElement('style');s.id='big';s.textContent='.kpi b{font-size:26px!important}';document.head.append(s);document.dispatchEvent(new Event('visibilitychange'))});const c=await z(),ok2=await p.evaluate(()=>[...document.querySelectorAll('.kpi b')].every(e=>e.scrollWidth<=e.clientWidth+1&&e.getBoundingClientRect().height<40));await p.evaluate(()=>{document.querySelector('#big').remove();document.dispatchEvent(new Event('visibilitychange'))});return eq([a,c.some(x=>x<1),ok2,await z()],[[1,1,1,1],true,true,[1,1,1,1]])}));
Q(()=>T('만기 계산 안내: 금리 0%이거나 만기일이 없는 예·적금만 이름을 알려 줌',base({accounts:[acc('A',{kind:'deposit',rate:3,start:'2025-05-01',maturity:'2026-05-01'}),acc('B',{kind:'saving',rate:0,maturity:'2026-06-01'}),acc('C',{kind:'deposit',rate:2}),acc('D',{rate:0}),acc('E',{kind:'invest'})]}),'2026-02-10',async p=>{await nav(p,'acct');const g=()=>p.locator('.card',{hasText:'예·적금 만기 계산'}).innerText();const a=await g();await p.evaluate(()=>{S.accounts[1].rate=1;S.accounts[2].maturity='2026-07-01';render()});const c=await g();return eq([/은행B 통장B, 은행C 통장C: 금리와/.test(a),/은행D|은행E/.test(a),/넣으면 함께/.test(c),(c.match(/세후 수령액/g)||[]).length],[true,false,false,3])}));
await Promise.all([1,2,3,4].map(async()=>{let f;while(f=qs.shift())await f()}));
console.log(ok,'통과',bad,'실패');await b.close();srv.close()})();
