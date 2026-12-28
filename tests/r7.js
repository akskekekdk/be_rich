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
const sav=o=>acc('D',{kind:'saving',balance:0,rate:3.5,start:'2026-02-10',maturity:'2027-02-10',hist:{'2026-02':0},...o});
const go=async(p,d)=>{await p.clock.setFixedTime(new Date(d+'T10:00:00+09:00'));await p.reload()};
const D=(p)=>p.evaluate(()=>{const x=S.accounts.find(x=>x.id==='D'),i=matInfo(x);return{b:x.balance,i}});
// 1) 오늘의 만기 원금 예측 = 실제로 날짜를 만기일까지 돌렸을 때의 잔액
const T1=(n,ts,at,o={})=>Q(()=>T('시간여행: 만기 원금 예측=실제 '+n,base({accounts:[sav(o),acc('A',{balance:1e8}),acc('B',{balance:1e8})],transfers:ts}),at,async p=>{const x=[];const a=(await D(p)).i.principal;x.push(a);for(const d of ['2026-06-11','2026-09-30','2027-01-01']){await go(p,d);x.push((await D(p)).i.principal)}const dy=new Date((o.maturity||'2027-02-10')+'T10:00:00+09:00');dy.setDate(dy.getDate()-1);await go(p,dy.toLocaleDateString('sv'));const f=(await D(p)).b;return x.every(v=>v===f)||`예측 ${x} 실제 ${f}`}));
T1('매월 25일',[tr({to:'D',amount:5e5})],'2026-02-10');
T1('종료월이 만기 전',[tr({to:'D',amount:5e5,end:'2026-07'})],'2026-02-10');
T1('두 통장에서 따로',[tr({to:'D',amount:3e5}),tr({id:'t2',from:'B',to:'D',amount:2e5,day:5,next:'2026-03-05',end:'2026-12'})],'2026-02-10');
T1('말일 이체·만기가 말일',[tr({to:'D',amount:1e5,day:31,next:'2026-02-28'})],'2026-02-10',{maturity:'2027-02-28'});
T1('가입일 없음',[tr({to:'D',amount:1e5})],'2026-02-10',{start:''});
T1('첫 납입 뒤 매달 10일',[tr({to:'D',amount:1e6,day:10,next:'2026-03-10'})],'2026-02-10',{balance:1e6,hist:{'2026-02':1e6}});
// 7) 무작위 150건: 일 단위로 따로 짠 계산(납입일마다 원금·경과 개월·남은 날)과 원 단위까지 비교
const DIM=(y,m)=>new Date(Date.UTC(y,m,0)).getUTCDate(),ds=(y,m,d)=>`${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
const addM=(a,k)=>{let[y,m,d]=a.split('-').map(Number);m+=k;while(m>12){m-=12;y++}return ds(y,m,Math.min(d,DIM(y,m)))};
const gap=(a,b)=>{let k=0;while(addM(a,k+1)<=b)k++;return[k,(Date.parse(b)-Date.parse(addM(a,k)))/864e5]};
let sd=7;const R=k=>{sd=sd+0x6D2B79F5|0;let t=Math.imul(sd^sd>>>15,1|sd);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)%k};
const RND=Array.from({length:150},()=>{const mat=ds(2026+R(4),1+R(12),1+R(28)),end=R(3)?'':ds(2026+R(3),1+R(12),1).slice(0,7),n=1+R(3);const ts=Array.from({length:n},(_,i)=>{const day=1+R(31);let nx=ds(2026,2,Math.min(day,28));if(nx<='2026-02-10')nx=ds(2026,3,day);return tr({id:'t'+i,to:'D',amount:1000+R(9e5),day,next:nx,end:i?'':end})});return{x:{maturity:mat<='2026-02-11'?'2026-09-09':mat,start:'2026-02-10',comp:R(2)?'m':'s',tax:'npf'[R(3)],rate:(1+R(900))/100,balance:0},ts}});
Q(()=>T('무작위 150건: 만기 금액 = 독립 계산',base({accounts:[sav(),acc('A',{balance:1e12})]}),'2026-02-10',async p=>{for(const [n,c] of RND.entries()){const r=c.x.rate/100;let P=0,I=0;for(const t of c.ts)for(let y=2026,m=2;;m++){if(m>12){m=1;y++}const d=ds(y,m,Math.min(t.day,DIM(y,m)));if(d>=c.x.maturity||t.end&&d.slice(0,7)>t.end)break;if(d<='2026-02-10')continue;const[k,e]=gap(d,c.x.maturity);P+=t.amount;I+=c.x.comp==='m'?t.amount*((1+r/12)**k*(1+r*e/365)-1):t.amount*r*(k/12+e/365)}
 const g=await p.evaluate(c=>{S.transfers=c.ts;Object.assign(S.accounts[0],c.x);const i=matInfo(S.accounts[0]);return[i.principal,i.interest]},c);if(g[0]!==P||Math.abs(g[1]-Math.floor(I))>1)return `${n}번 ${g} 기대 ${P},${Math.floor(I)} ${JSON.stringify(c)}`}return true}));
// 2) 이자: 납입일마다 따로 계산한 값과 비교 (단리)
Q(()=>T('이자: 월 100만 매달 10일 1년 = 표준식 227,500',base({accounts:[sav({balance:1e6,hist:{'2026-02':1e6}}),acc('A',{balance:1e8})],transfers:[tr({to:'D',amount:1e6,day:10,next:'2026-03-10'})]}),'2026-02-10',async p=>{const i=(await D(p)).i;return eq([i.principal,i.interest,i.total],[1.2e7,227500,12192465])}));
Q(()=>T('이자: 멈춘 이체는 월 납입액으로, 켜면 이체로',base({accounts:[sav({balance:1e6,monthly:2e5}),acc('A',{balance:1e8})],transfers:[tr({to:'D',amount:1e6,day:10,next:'2026-03-10',on:false})]}),'2026-02-10',async p=>{const a=(await D(p)).i.principal;await nav(p,'acct');await act(p,'togtr','t1');return eq([a,(await D(p)).i.principal],[1e6+11*2e5,1.2e7])}));
// 3) 위젯 일정 = 실제 반영 내역
Q(()=>T('시간여행: 위젯 일정 120일치=실제 이체 기록',base({accounts:[acc('A',{balance:1e8}),acc('B'),acc('C')],transfers:[tr({day:31,next:'2026-02-28'}),tr({id:'t2',from:'B',to:'ext',day:29,next:'2026-02-28',amount:7}),tr({id:'t3',from:'ext',to:'C',day:1,next:'2026-03-01',end:'2026-04',amount:9}),tr({id:'t4',from:'A',to:'C',on:false})]}),'2026-02-10',async p=>{const e=await p.evaluate(()=>upcoming(120).map(x=>x.d+x.a));await go(p,'2026-06-10');const l=(await st(p)).tlog.map(x=>x.date+x.amount);return eq(e.sort(),l.sort())}));
// 4) 극단값
Q(()=>T('극단: 금리 999% 월복리 2099년·1000조',base({accounts:[sav({kind:'deposit',balance:999999999999999,rate:999,comp:'m',maturity:'2099-12-31'}),sav({id:'E',balance:5,rate:999,maturity:'2099-12-31',monthly:999999999999999})]}),'2026-02-10',async p=>{await wnat(p);await nav(p,'acct');const w=await p.evaluate(()=>[Math.max(...[...document.querySelectorAll('.mat .amt,.trs .amt')].map(e=>e.textContent.length)),document.documentElement.scrollWidth<=innerWidth,Math.max(...sent.at(-1).events.map(e=>e.a))<=9007199254740991]);return all(async()=>eq([w[0]<=23,w[1],w[2]],[true,true,true])===true||'글자수·가로넘침·위젯 '+w,()=>clean(p))}));
Q(()=>T('극단: 예측 1000조·30%·30년 표시',base({accounts:[acc('A',{balance:999999999999999})],proj:{monthly:999999999999999,add:999999999999999,rate:30,years:30}}),'2026-02-10',async p=>{await nav(p,'assets');const t=await p.innerText('#projout');return all(()=>clean(p),async()=>!/e\+|\d{9}조/.test(t)||t.slice(0,200),async()=>p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth||'가로 넘침'))}));
// 5) 입력 표시와 계산이 같은 값
Q(()=>T('예측 입력: 범위 밖·글자·음수는 칸에도 실제 값으로',base({accounts:[acc('A')]}),'2026-02-10',async p=>{await nav(p,'assets');const o=[];for(const [k,v] of [['rate','99'],['rate','abc'],['rate','4,5'],['add','-5000'],['monthly','-']]){await p.fill(`[data-proj=${k}]`,v);await p.press(`[data-proj=${k}]`,'Tab');o.push(await p.inputValue(`[data-proj=${k}]`))}return eq([o,(await st(p)).proj],[['30','','4.5','5,000',''],{monthly:null,add:5000,rate:4.5,years:10}])}));
Q(()=>T('계좌 날짜: 2100년 이후는 조용히 사라지지 않음',base({accounts:[acc('A')]}),'2026-02-10',async p=>{await nav(p,'acct');await act(p,'edit','A');await p.selectOption('[data-acc=kind]','deposit');await p.fill('[data-acc=maturity]','2120-01-01');await act(p,'saveacc');const open=await p.locator('[data-acc=maturity]').count();const s=(await st(p)).accounts[0].maturity;await p.reload();return open===1||(await p.evaluate(()=>S.accounts[0].maturity))===s||'저장 '+s+' → 새로고침 뒤 사라짐'}));
Q(()=>T('이모지 이름: 아이콘·위젯·목표선에서 깨지지 않음',base({accounts:[acc('A',{bank:'🏦은행'})],transfers:[tr({to:'ext'})],goals:[{id:'g',name:'🏠🏠🏠🏠🏠🏠🏠🏠🏠🏠🏠🏠🏠🏠',target:1e9,due:'',src:'net'}]}),'2026-02-10',async p=>{await wnat(p);for(const v of ['acct','assets']){await nav(p,v);const t=await p.evaluate(()=>document.querySelector('#main').textContent);if(!t.isWellFormed())return v+' 깨진 글자'}return eq(await p.evaluate(()=>sent.at(-1).accts[0].b),'🏦')}));
// 6) 복합: 새 필드가 백업·CSV·초기화·되돌리기를 거쳐 유지
Q(()=>T('복합: 백업 왕복에 가입일·세금·예측 설정 유지, 되돌리기까지',base({accounts:[sav({comp:'m',tax:'p',balance:5}),acc('A')],proj:{monthly:-7,add:0,rate:4.25,years:20}}),'2026-02-10',async p=>{const pick=s=>{const x=s.accounts[0];return[x.start,x.maturity,x.comp,x.tax,s.proj]};const e=['2026-02-10','2027-02-10','m','p',{monthly:-7,add:0,rate:4.25,years:20}];const [,t]=await dl(p,'export');await act(p,'reset');const z=(await st(p)).proj;await imp(p,JSON.parse(t));const a=pick(await st(p));await act(p,'reset');await nav(p,'settings');await act(p,'restore','0');return eq([a,pick(await st(p)),z],[e,e,{monthly:null,add:500000,rate:3,years:10}])}));
Q(()=>T('복합: 만기일 자정 넘김·만기 뒤 표시·예측 월 갱신',base({accounts:[sav({kind:'deposit',balance:1e7,maturity:'2026-03-01'})]}),'2026-02-28',async p=>{await wnat(p);await nav(p,'acct');const a=await p.innerText('.mat .st');await p.clock.setFixedTime(new Date('2026-03-01T00:00:10+09:00'));await p.evaluate(()=>rollover());const b=await p.innerText('.mat .st');await p.clock.setFixedTime(new Date('2026-03-02T00:00:10+09:00'));await p.evaluate(()=>{rollover();pushWidget()});return eq([a,b,await p.innerText('.mat .st'),await p.evaluate(()=>sent.at(-1).events.length)],['D-1','D-DAY','만기 1일 지남',0])}));
Q(()=>T('복합: 예측 입력 중 다른 탭 변경·화면 회전에도 값 유지',base({accounts:[acc('A')]}),'2026-02-10',async p=>{await nav(p,'assets');await p.fill('[data-proj=monthly]','1234567');await p.setViewportSize({width:844,height:390});await p.waitForTimeout(300);const s=await st(p);s.accounts[0].balance=77;await p.evaluate(d=>{localStorage['berich.v1']=d;dispatchEvent(new StorageEvent('storage',{key:'berich.v1'}))},JSON.stringify(s));return eq([await p.inputValue('[data-proj=monthly]'),await p.evaluate(()=>netNow())],['1,234,567',77])}));
Q(()=>T('목표: 99.99%는 100%·달성으로 보이지 않음',base({accounts:[acc('A',{balance:99999999})],goals:[{id:'g',name:'x',target:1e8,due:'',src:'net'}]}),'2026-02-10',async p=>{await nav(p,'assets');const t=await p.innerText('#main');return !/100%/.test(t.split('미래 자산')[0])||t.match(/.{0,20}100%.{0,20}/)[0]}));
await Promise.all([1,2,3,4].map(async()=>{let f;while(f=qs.shift())await f()}));
console.log(ok,'통과',bad,'실패');await b.close();srv.close()})();
