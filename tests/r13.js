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

const bal=async p=>Object.fromEntries((await st(p)).accounts.map(x=>[x.id,x.balance]));
const at=(p,d,h='09:00')=>p.clock.setFixedTime(new Date(`${d}T${h}:00+09:00`));
const AB=(o={},...x)=>base({accounts:[acc('A',{balance:1e6,hist:{'2026-01':1e6}}),acc('B',{balance:0,hist:{'2026-01':0}}),...x],transfers:[tr({amount:1e5,next:'2026-01-25'})],...o});
// 1) 계좌·이체 폼을 열어 둔 채 이체일을 넘긴 경우 (앱을 며칠 뒤 다시 봄)
Q(()=>T('계좌 폼을 연 채 이체일이 지난 뒤 실제 잔액으로 고쳐 저장: 이체가 또 빠지지 않음',AB(),'2026-01-24',async p=>{await nav(p,'acct');await act(p,'edit','A');await at(p,'2026-01-26');await p.fill('[data-acc=balance]','900000');await act(p,'saveacc');await p.clock.runFor(31000);const a=await bal(p);await p.reload();return eq([a,await bal(p),(await st(p)).transfers[0].next],[{A:9e5,B:1e5},{A:9e5,B:1e5},'2026-02-25'])}));
Q(()=>T('계좌 폼을 연 채 이체일이 지난 뒤 메모만 고쳐 저장: 이체가 한 번 반영됨',AB(),'2026-01-24',async p=>{await nav(p,'acct');await act(p,'edit','A');await at(p,'2026-01-26');await p.fill('[data-acc=memo]','메모');await act(p,'saveacc');await p.clock.runFor(31000);await p.reload();const s=await st(p);return eq([await bal(p),s.accounts[0].memo,s.tlog.length,s.accounts[0].hist],[{A:9e5,B:1e5},'메모',1,{'2026-01':9e5}])}));
Q(()=>T('계좌 폼을 연 채 달이 바뀐 뒤 저장: 지난달 기록은 지난달 이체만, 이번 달 기록은 입력값',AB(),'2026-01-24',async p=>{await nav(p,'acct');await act(p,'edit','A');await at(p,'2026-02-03');await p.fill('[data-acc=balance]','850,000');await act(p,'saveacc');await p.clock.runFor(31000);await p.reload();const s=await st(p);return eq(s.accounts.map(x=>[x.balance,x.hist]),[[85e4,{'2026-01':9e5,'2026-02':85e4}],[1e5,{'2026-01':1e5}]])}));
Q(()=>T('투자 계좌 폼을 연 채 입금일이 지난 뒤 메모만 저장: 원금도 함께 늘어 수익이 그대로',AB({transfers:[tr({amount:1e5,to:'V',next:'2026-01-25'})]},acc('V',{kind:'invest',balance:12e5,cost:1e6,hist:{'2026-01':12e5}})),'2026-01-24',async p=>{await nav(p,'acct');await act(p,'edit','V');await at(p,'2026-01-26');await p.fill('[data-acc=memo]','m');await act(p,'saveacc');await p.clock.runFor(31000);await p.reload();const v=(await st(p)).accounts[2];return eq([v.balance,v.cost,v.memo],[13e5,11e5,'m'])}));
Q(()=>T('이체 폼을 연 채 이체일이 지난 뒤 금액을 고쳐 저장: 지난 이체가 사라지지 않음',AB(),'2026-01-24',async p=>{await nav(p,'acct');await act(p,'edittr','t1');await at(p,'2026-01-26');await p.fill('[data-tr=amount]','200000');await act(p,'savetr');await p.clock.runFor(31000);await p.reload();const t=(await st(p)).transfers[0];return eq([await bal(p),t.next,t.amount],[{A:9e5,B:1e5},'2026-02-25',2e5])}));
Q(()=>T('이체 폼을 연 채 이체일이 지난 뒤 다른 이체 끄기·삭제: 지난 이체는 반영됨',AB({transfers:[tr({amount:1e5,next:'2026-01-25'}),tr({id:'t2',amount:1000,from:'B',to:'ext',day:25,next:'2026-01-25'})]}),'2026-01-24',async p=>{await nav(p,'acct');await act(p,'edittr','t1');await at(p,'2026-01-26');await act(p,'togtr','t2');await act(p,'deltr');await p.clock.runFor(31000);await p.reload();const s=await st(p);return eq([await bal(p),s.transfers.map(t=>[t.id,t.on])],[{A:9e5,B:99000},[['t2',false]]])}));
Q(()=>T('이체일이 지난 뒤 삭제를 취소해도 화면 잔액·내역이 이체 뒤 값, 작성 중이던 칸은 유지',AB(),'2026-01-24',async p=>{await nav(p,'acct');await act(p,'edittr','t1');await p.fill('[data-tr=amount]','77,000');await at(p,'2026-01-26');p.answer=false;await act(p,'deltr');const a=[await p.locator('.acc .ab>.amt').allInnerTexts(),await p.locator('.tlog').count(),await p.inputValue('[data-tr=amount]')];p.answer=true;await act(p,'savetr');return eq([a,await bal(p),(await st(p)).transfers[0].amount],[[['900,000원','100,000원'],1,'77,000'],{A:9e5,B:1e5},77000])}));
Q(()=>T('이체 두 달치가 밀린 채 지난 이체를 되돌리기: 밀린 것부터 반영하고 고른 것만 되돌림',AB(),'2026-01-24',async p=>{await at(p,'2026-01-26');await p.reload();await nav(p,'acct');await p.click('.tbl summary');await act(p,'edittr','t1');const id=(await st(p)).tlog[0].id;await at(p,'2026-03-26');await p.evaluate(()=>document.querySelector('details:has([data-act=undotr])').open=true);await act(p,'undotr',id);const s=await st(p);return eq([await bal(p),s.tlog.map(l=>l.date),s.accounts[0].hist],[{A:8e5,B:2e5},['2026-03-25','2026-02-25'],{'2026-01':1e6,'2026-02':9e5,'2026-03':8e5}])}));
// 2) 이번 달에 이미 이체했으면 껐다 켜도 같은 달에 또 이체하지 않음
Q(()=>T('이체한 달에 이체일을 뒤로 미루고 껐다 켜도 같은 달 두 번 이체 없음',AB(),'2026-01-24',async p=>{await at(p,'2026-01-26');await p.reload();await nav(p,'acct');await act(p,'edittr','t1');await p.selectOption('[data-tr=day]','28');await act(p,'savetr');const a=(await st(p)).transfers[0].next;await act(p,'togtr','t1');await act(p,'togtr','t1');const c=(await st(p)).transfers[0].next;await at(p,'2026-01-31');await p.reload();const e=await bal(p);await at(p,'2026-02-28');await p.reload();return eq([a,c,e,await bal(p)],['2026-02-28','2026-02-28',{A:9e5,B:1e5},{A:8e5,B:2e5}])}));
Q(()=>T('이체 전에 껐다 켜면 이번 달 이체는 그대로, 되돌린 뒤 껐다 켜면 이번 달에 다시 이체',AB(),'2026-01-24',async p=>{await nav(p,'acct');await act(p,'togtr','t1');await act(p,'togtr','t1');const a=(await st(p)).transfers[0].next;await at(p,'2026-01-26');await p.reload();await nav(p,'acct');await p.click('.tbl summary');await act(p,'undotr',(await st(p)).tlog[0].id);await act(p,'edittr','t1');await p.selectOption('[data-tr=day]','28');await act(p,'savetr');await act(p,'togtr','t1');await act(p,'togtr','t1');return eq([a,(await st(p)).transfers[0].next],['2026-01-25','2026-01-28'])}));
Q(()=>T('멈춘 이체를 고치면 "다음 이체는 …"이라고 안내하지 않음',AB({transfers:[tr({amount:1e5,on:false,next:'2026-01-25'})]}),'2026-01-24',async p=>{await nav(p,'acct');await act(p,'edittr','t1');await p.fill('[data-tr=amount]','5000');await act(p,'savetr');const t=await p.innerText('#toast');const s=(await st(p)).transfers[0];return eq([/저장했어요/.test(t),/다음 이체/.test(t),s.on,s.amount],[true,false,false,5000])}));
// 3) 적금으로 가는 이체가 마지막 달을 지나 끝나도 만기 예상이 갑자기 늘지 않음
Q(()=>T('적금 이체가 마지막 달을 지나 끝난 뒤에도 만기 원금 예상이 그대로',base({accounts:[acc('A',{balance:1e8,hist:{'2026-01':1e8}}),acc('D',{kind:'saving',balance:3e5,monthly:3e5,rate:4,start:'2026-01-10',maturity:'2027-01-10',hist:{'2026-01':3e5}})],transfers:[tr({to:'D',amount:3e5,day:10,end:'2026-04',next:'2026-02-10',last:'2026-01-10'})]}),'2026-01-15',async p=>{const o=[];for(const d of ['2026-01-15','2026-03-15','2026-04-09','2026-04-15','2026-08-15']){await at(p,d);await p.reload();o.push(await p.evaluate(()=>matInfo(S.accounts[1]).principal))}return eq(o,[12e5,12e5,12e5,12e5,12e5])}));
// 4) 잘못된 값이 섞인 백업: 이체의 마지막 날짜·원금 변화량
Q(()=>T('이체 기록이 깨진 백업: 고치기·켜기·되돌리기가 모두 동작',null,'2026-02-10',async p=>{await imp(p,base({accounts:[acc('A'),acc('V',{kind:'invest',cost:5e5})],transfers:[tr({to:'V',last:20260125}),tr({id:'t2',to:'V',last:{a:1},on:false})],tlog:[{id:'l1',tid:'t1',date:'2026-01-25',from:'A',to:'V',amount:1e5,cf:'abc',ct:{x:1}},{id:'l2',tid:'t2',date:'2026-01-24',from:'V',to:'A',amount:1e5,cf:null,ct:[]}]}));await nav(p,'acct');await act(p,'edittr','t1');await p.fill('[data-tr=amount]','7000');await p.selectOption('[data-tr=day]','20');await act(p,'savetr');await act(p,'togtr','t2');await p.click('.tbl summary');await act(p,'undotr','l1');await act(p,'undotr','l2');const s=await st(p);const c=await clean(p);return c!==true?c:eq([s.transfers.map(t=>[t.amount,t.on]),s.tlog.length,s.accounts.map(x=>[x.balance,x.cost])],[[[7000,true],[1e5,true]],0,[[1e6,0],[1e6,5e5]]])}));
// 5) 모든 계좌 잔액이 0원·마이너스일 때 네 가지 그래프와 자산 탭
Q(()=>T('잔액이 모두 0원·마이너스: 계좌 그래프 4종·자산 그래프·예측이 깨지지 않음',base({accounts:[acc('A',{balance:0,hist:{'2026-02':0}}),acc('B',{balance:0,hist:{}})]}),'2026-02-10',async p=>{for(const z of [0,-5e5]){await p.evaluate(z=>{S.accounts.forEach(x=>{x.balance=z;x.hist={'2026-02':z}});save();render()},z);await nav(p,'acct');for(const v of ['kind','bank','acct','trend']){await act(p,'aview',v);const h=await p.innerHTML('.chart');if(/NaN|Infinity|undefined/.test(h))return v+' '+z}await nav(p,'assets');for(const v of ['area','stack','line']){await act(p,'achart',v);if(/NaN|Infinity|undefined/.test(await p.innerHTML('#main')))return v+' 자산 '+z}}return true}));
// 6) 해외 시간대(서머타임·자정이 없는 날 포함)에서도 이체일·만기·남은 날이 한국과 같음
const TZ=['Asia/Seoul','America/New_York','America/Santiago','Asia/Beirut','Africa/Cairo','Pacific/Auckland','Pacific/Kiritimati','America/St_Johns','Europe/London'];const tzr={};
for(const z of TZ)Q(()=>T('시간대 '+z,base({accounts:[acc('A',{balance:1e8}),acc('D',{kind:'saving',balance:5e5,monthly:1e5,rate:4.1,start:'2025-10-31',maturity:'2027-10-31'})],transfers:[tr({to:'D',day:31,next:'2026-02-28'})]}),'2026-02-10',async p=>{const r=await p.evaluate(()=>{const o=[];for(let d='2026-02-10',i=0;i<700;i++){const [y,m,q]=d.split('-').map(Number);now=new Date(y,m-1,q);o.push([d,nextDate(31,d),nextDate(6,d),daysTo('2027-10-31'),JSON.stringify(span('2025-10-31',d)),(x=>x&&[x.principal,x.interest,Math.round(x.p*1e6)])(matInfo(S.accounts[1]))]);d=dstr(new Date(y,m-1,q+1))}return JSON.stringify(o)});tzr.ref=tzr.ref||r;if(r===tzr.ref)return true;const a=JSON.parse(r),b=JSON.parse(tzr.ref);const i=a.findIndex((x,i)=>JSON.stringify(x)!==JSON.stringify(b[i]));return JSON.stringify(a[i])+' 기대 '+JSON.stringify(b[i])},{timezoneId:z}));
await Promise.all([1,2,3,4].map(async()=>{let f;while(f=qs.shift())await f()}));
console.log(ok,'통과',bad,'실패');await b.close();srv.close()})();
