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
Q(()=>T('무작위 자료가 한쪽으로 치우치지 않음',base({}),'2026-02-10',async p=>{for(const x of [11,22,33,44,55,66,77,88,99,111]){const m=Object.values(mk(x).months),n=f=>m.filter(f).length;if(m.length<20||n(a=>a.amounts.saving>0)<8||n(a=>a.amounts.stock<0)<1||n(a=>a.salary>0)<15||n(a=>!a.salary)<1)return '자료 '+x+' 치우침'}return true}));
// 1) 홈 화면: 월별 14개월 + 연도별 4년, 화면 글자를 독립 계산과 비교
for(const seed of [11,22,33,44,77,88])Q(()=>T('홈 숫자=독립 계산 (자료 '+seed+')',mk(seed),'2026-02-10',async p=>{const s=mk(seed);
 const cmp=async(o,isM,tag,pv,cu=o)=>{/* cu: 증감을 비교할 올해 쪽 금액 */const g=await p.evaluate(()=>({k:[...document.querySelectorAll('.kpis .kpi')].map(e=>[e.querySelector('b').textContent,e.querySelector('em').textContent]),r:[...document.querySelectorAll('#main .card')].find(c=>/항목별 수치/.test(c.textContent)).innerText,b:[...document.querySelectorAll('.bud')].map(e=>e.innerText.replace(/\s+/g,' ')),t:(document.querySelector('.tips')||{}).innerText||''}));
  const pc=(a,b)=>P1(b>0?a/b*100:0),/* 수입이 없는 달에 쓴 돈·모은 돈이 있으면 0%가 아니라 비율이 없다고 보여야 함 */pr=(t,a,b)=>a&&!(b>0)?'수입 기록 없음':t+' '+pc(a,b),pt=(a,b)=>a&&!(b>0)?'-':pc(a,b),ks=[o.inc,o.as,o.ex,o.un];
  for(let i=0;i<4;i++)if(g.k[i][0]!==W(ks[i]))return `${tag} KPI${i} ${g.k[i][0]} 기대 ${W(ks[i])}`;
  if(!g.k[1][1].startsWith(pr('저축률',o.as,o.inc)))return tag+' 저축률 '+g.k[1][1];if(!g.k[2][1].startsWith(pr('수입의',o.ex,o.inc)))return tag+' 지출률 '+g.k[2][1];
  for(const c of s.categories){const l=g.r.split('\n').join(' ');if(!l.includes(c.name)||!l.includes(W(o.by[c.id])))return `${tag} 표 ${c.name} ${W(o.by[c.id])} 없음`}
  if(isM){const set=s.categories.filter(c=>c.type==='expense'&&c.budget>0);for(const [i,c] of set.entries()){const v=o.by[c.id],q=v/c.budget*100,x=`${c.name} ${q>100?'! 초과':q>=80?'! 주의':'✓ 여유'} ${v<=c.budget?W(c.budget-v)+' 남음':W(v-c.budget)+' 넘음'} ${W(v)} / ${W(c.budget)} · ${Math.round(q)}%`;if(g.b[i]!==x)return `${tag} 예산 ${g.b[i]} 기대 ${x}`}
   const ov=set.filter(c=>o.by[c.id]>c.budget).map(c=>c.name).join(', ');if(!!ov!==g.t.includes('예산을 넘었어요')||ov&&!g.t.includes(ov))return tag+' 초과 안내 '+g.t}
  // 전월·전년 대비
  if(pv&&(pv.inc||pv.as||pv.ex)){for(const [i,n,d] of [[0,'수입',cu.inc-pv.inc],[1,'저축',cu.as-pv.as],[2,'지출',cu.ex-pv.ex]]){const w=d?(d>0?'▲ ':'▼ ')+await p.evaluate(v=>short(v),Math.abs(d)):'같음';if(!g.k[i][1].endsWith(w))return `${tag} ${n} 증감 ${g.k[i][1]} 기대 ${w}`}for(const c of s.categories){const d=cu.by[c.id]-pv.by[c.id],w=d?(d>0?'▲ ':'▼ ')+await p.evaluate(v=>short(v),Math.abs(d)):'같음',l=g.r.replace(/\s+/g,' ');if(!l.includes(`${c.name} ${W(o.by[c.id])} ${pt(o.by[c.id],o.inc)} ${w}`))return `${tag} 표 ${c.name} 증감 기대 ${w}: ${l}`}}else if(/[▲▼]/.test(g.k[0][1]))return tag+' 비교할 달이 없는데 증감 표시';
  return true};
 let k='2026-02';for(let i=0;i<14;i++){const r=await cmp(Ag(s,[k]),true,k,Ag(s,[sh(k,-1)]));if(r!==true)return r;await act(p,'step','-1');k=sh(k,-1)}
 for(let i=0;i<14;i++)await act(p,'step','1');await act(p,'period','year');for(let y=2026;y>2022;y--){const ks=Array.from({length:12},(_,i)=>YM(y,i+1));const both=ks.filter(k=>has(s,k)&&has(s,sh(k,-12)));/* 두 해 모두 기록한 달끼리만 비교 */const r=await cmp(Ag(s,ks),false,y+'년',Ag(s,both.map(k=>sh(k,-12))),Ag(s,both));if(r!==true)return r;await act(p,'step','-1')}return clean(p)}));
// 2) 자산 탭(기초자산+저축 기준): 그래프 표의 매달 누적 = 독립 계산
for(const seed of [55,66,99,111])Q(()=>T('자산 누적=독립 계산 (자료 '+seed+')',mk(seed),'2026-02-10',async p=>{const s=mk(seed);await nav(p,'assets');await act(p,'range','0');const g=await p.evaluate(()=>{const a=assetSeries();return a.pick.map((r,i)=>[r.k,a.series.reduce((t,x)=>t+x.values[i],0)])});let ks=Object.keys(s.months).filter(k=>k<='2026-02'&&has(s,k)).sort();for(const [k,v] of g){const e=s.opening+Ag(s,ks.filter(q=>q<=k)).as;if(v!==e)return `${k} ${v} 기대 ${e}`}const net=s.opening+Ag(s,ks).as,pr=s.opening+Ag(s,ks.filter(k=>k<'2026-02')).as;const t=await p.innerText('.hero');return all(async()=>+await p.getAttribute('[data-n]','data-n')===net||'총액',async()=>(net===pr?t.includes('전월과 같음')&&!/[▲▼]/.test(t):t.includes('전월 대비 '+(net>pr?'▲':'▼')))||t)}));
// 3) 1년 사용: 매달 접속해 수입·저축 입력, 잔액 수정, 이체, 되돌리기, 위젯까지 별도 장부와 대조
Q(()=>T('1년 사용: 매달 입력·이체·수정·되돌리기 장부 대조',base({accounts:[acc('A',{balance:5e6,hist:{'2026-01':5e6}}),acc('B',{kind:'saving',balance:0,rate:4,start:'2026-01-20',maturity:'2027-01-20',hist:{'2026-01':0}}),acc('C',{kind:'invest',balance:2e6,cost:2e6,hist:{'2026-01':2e6}})],transfers:[tr({amount:3e5,day:31,next:'2026-01-31'}),tr({id:'t2',from:'A',to:'C',amount:1e5,day:5,next:'2026-02-05',end:'2026-09'}),tr({id:'t3',from:'ext',to:'A',amount:25e5,day:25,next:'2026-01-25'})],goals:[{id:'g',name:'목표',target:3e7,due:'2027-06',src:'net'}]}),'2026-01-20',async p=>{
 await wnat(p);const L={A:5e6,B:0,C:2e6};let cost=2e6;const H={};
 for(let i=0;i<13;i++){const ym=YM(2026,1+i),nx=YM(2026,2+i),d=nx+'-10';
  // 다음 달 10일에 접속: 그 사이 25일, 말일, 5일 이체
  L.A+=25e5;L.A-=3e5;L.B+=3e5;H[ym]={...L};if(nx<='2026-09'){L.A-=1e5;L.C+=1e5;cost+=1e5}
  await go(p,d);let s=await st(p);const bal=Object.fromEntries(s.accounts.map(x=>[x.id,x.balance]));let r=eq(bal,L);if(r!==true)return d+' 잔액 '+r;if(s.accounts[2].cost!==cost)return d+' 원금 '+s.accounts[2].cost+' 기대 '+cost;
  for(const x of s.accounts){const v=x.hist[Object.keys(x.hist).filter(k=>k<=ym).sort().pop()];if(v!==H[ym][x.id])return `${d} ${x.id} ${ym} 기록 ${v} 기대 ${H[ym][x.id]}`} // 변동 없는 달은 직전 기록이 그 달 값
  await nav(p,'input');await p.fill('[data-in=salary]','2500000');await p.fill('[data-in=saving]',String(3e5+i*1000));
  if(i%4===1){await nav(p,'acct');await act(p,'edit','C');const v=L.C+(i%8===1?55555:-77777);await p.fill('[data-acc=balance]',String(v));await act(p,'saveacc');L.C=v}
  if(i%5===2){await nav(p,'acct');await p.evaluate(()=>document.querySelector('.tbl details, details.tbl').open=true);const l=(await st(p)).tlog[0];await act(p,'undotr',l.id);if(l.from!=='ext')L[l.from]+=l.amount;L[l.to]-=l.amount;if(l.ct)cost-=l.ct;const m=l.date.slice(0,7);if(H[m]){if(l.from!=='ext')H[m][l.from]+=l.amount;H[m][l.to]-=l.amount}}
  r=await inv(p);if(r!==true)return d+' '+r;await p.evaluate(()=>pushWidget());
  const w=await p.evaluate(()=>sent.at(-1)),T0=L.A+L.B+L.C;if(w.total!==T0)return d+' 위젯 총액 '+w.total+' 기대 '+T0;const pv=H[ym].A+H[ym].B+H[ym].C;if(w.diff!==T0-pv)return `${d} 위젯 증감 ${w.diff} 기대 ${T0-pv}`;if(w.trend.at(-2)!==pv)return d+' 위젯 추이';
  if(w.save.at(-1).v!==3e5+i*1000)return d+' 위젯 저축';if(w.goal.cur!==T0)return d+' 위젯 목표';
 }return clean(p)}));
// 4) 목표 도달 시점: 목표 카드 = 예측(수익률 0) = 위젯
for(const [n,d] of [['저축 기록',{months:{'2026-01':{salary:3e6,other:0,amounts:{saving:7e5}},'2025-12':{salary:3e6,other:0,amounts:{saving:3e5}}}}],['월 납입액',{accounts:[acc('A',{balance:1e7,monthly:3e5})]}],['바깥 이체',{accounts:[acc('A',{balance:1e7}),acc('B')],transfers:[tr({from:'ext',to:'A',amount:450000}),tr({id:'t2',from:'A',to:'B'}),tr({id:'t3',from:'B',to:'ext',amount:50000})]}]])Q(()=>T('목표 시점: 카드=예측 ('+n+')',base({opening:123,...d,proj:{monthly:null,add:0,rate:0,years:10},goals:[{id:'g',name:'집',target:33333333,due:'2029-05',src:'net'}]}),'2026-02-10',async p=>{await nav(p,'assets');const a=(await p.innerText('.goal')).match(/지금 속도면 (.+?) 도달/),b=(await p.innerText('.pjt')).match(/집\s+(\d+년 \d+월)/);return !!a&&!!b&&a[1]===b[1]||`${a&&a[1]} / ${b&&b[1]}`}));
// 5) 이름이 겹치는 항목
Q(()=>T('항목 이름이 기초자산·총 자산·미배정이어도 그래프에 모두 나옴',base({opening:1000,categories:[{id:'x1',name:'기초자산',type:'asset',color:'#3987e5'},{id:'x2',name:'미배정',type:'expense',color:'#199e70'}],months:{'2026-01':{salary:3e6,other:0,amounts:{x1:5e5,x2:2e5}}}}),'2026-02-10',async p=>{await nav(p,'assets');await act(p,'achart','line');const a=await p.innerText('#main .card:has([data-act=achart]) .chart');return a.includes('기초자산')||'꺾은선에서 사라짐: '+a.replace(/\s+/g,' ').slice(0,150)}));
// 6) 휴대폰 글자 크기 130%: 넘침·겹침
for(const w of [360,320])Q(()=>T(`글자 130% ${w}px: 가로 넘침·버튼 글자 잘림·칸 겹침 없음`,base({accounts:[acc('A',{bank:'한국투자증권',name:'자유입출금통장',balance:123456789}),acc('D',{kind:'saving',bank:'카카오뱅크',name:'26주적금',balance:12345678,rate:3.55,monthly:1e6,start:'2026-01-05',maturity:'2027-01-05'})],transfers:[tr({to:'D'})],goals:[{id:'g',name:'내 집 마련 자금',target:5e8,due:'2031-05',src:'net'}],months:{'2026-01':{salary:3456789,other:0,amounts:{saving:1234567,fixed:234567}},'2026-02':{salary:3456789,other:0,amounts:{saving:1234567,fixed:234567}}}}),'2026-02-10',async p=>{await wnat(p);const bad=[];const chk=async tag=>{bad.push(...await p.evaluate(tag=>{const o=[];const E=[...document.querySelectorAll('#main *, #nav *')].filter(e=>!e.closest('svg')&&!e.dataset.big);const f=E.map(e=>parseFloat(getComputedStyle(e).fontSize));E.forEach((e,i)=>{e.style.fontSize=f[i]*1.3+'px';e.dataset.big=1});fit();/* 실제 폰은 글자가 커진 상태에서 그리므로 맞춤도 그 크기로 */if(document.documentElement.scrollWidth>innerWidth)o.push(tag+' 가로 넘침 '+document.documentElement.scrollWidth);
  for(const e of document.querySelectorAll('#main button,#nav button,.kpi b,.hero b,.st,.pj b,.mt b')){if(e.closest('.chips'))continue;const r=e.getBoundingClientRect();if(!r.width)continue;if(e.scrollWidth>e.clientWidth+2&&getComputedStyle(e).display!=='inline')o.push(`${tag} 잘림 ${e.className||e.tagName} "${e.textContent.trim().slice(0,20)}" ${e.scrollWidth}>${e.clientWidth}`);if(r.right>innerWidth+1)o.push(tag+' 화면 밖 '+e.textContent.trim().slice(0,20))}
  for(const f of document.querySelectorAll('.field')){const l=f.querySelector('label'),i=f.querySelector('input,select');if(!l||!i||!f.offsetParent)continue;const a=l.getBoundingClientRect(),b=i.getBoundingClientRect();if(a.right>b.left+1&&a.bottom>b.top+2&&b.bottom>a.top+2)o.push(tag+' 겹침 '+l.textContent.trim())}return o},tag))};
 for(const v of ['dash','input','acct','assets','settings']){await nav(p,v);await chk(v)}await nav(p,'acct');await act(p,'edit','D');await chk('계좌폼');await act(p,'cancelacc');await act(p,'edittr','t1');await chk('이체폼');await act(p,'canceltr');await nav(p,'assets');await act(p,'editgoal','g');await chk('목표폼');return !bad.length||bad.slice(0,12).join(' | ')}));
// 7) 위젯·예산: 예산 0·지출→자산 전환·항목 삭제 뒤 위젯
Q(()=>T('위젯 예산: 항목 종류 변경·삭제·예산 0을 바로 반영',base({categories:[{id:'a',name:'식비',type:'expense',color:'#3987e5',budget:300000},{id:'b',name:'교통',type:'expense',color:'#199e70',budget:100000}],months:{'2026-02':{salary:1e6,other:0,amounts:{a:350000,b:20000}}}}),'2026-02-10',async p=>{await wnat(p);const o=[];const g=async()=>{await p.evaluate(()=>pushWidget());const b=await p.evaluate(()=>sent.at(-1).budget);o.push(b&&[b.limit,b.used])};await g();await nav(p,'settings');await p.selectOption('[data-cat="1"][data-f=type]','asset');await g();await act(p,'delcat','0');await g();await p.selectOption('[data-cat="0"][data-f=type]','expense');await g();await nav(p,'dash');await act(p,'editbud');await p.fill('[data-bud=b]','0');await act(p,'savebud');await g();return eq(o,[[400000,370000],[300000,350000],null,[100000,20000],null])}));
// 8) 위젯 도넛: 조각 색이 서로 다름
Q(()=>T('위젯 구성: 종류가 7개여도 조각 색이 모두 다르고 합계 유지',base({accounts:['checking','deposit','saving','invest','pension','cash','etc'].map((k,i)=>acc('x'+i,{kind:k,balance:(7-i)*1e6*(k==='cash'?9:1)}))}),'2026-02-10',async p=>{await wnat(p);const m=await p.evaluate(()=>[sent.at(-1).mix,sent.at(-1).total]);return eq([new Set(m[0].map(x=>x.c)).size,m[0].length,m[0].reduce((a,x)=>a+x.v,0)],[5,5,m[1]])}));
await Promise.all([1,2,3,4].map(async()=>{let f;while(f=qs.shift())await f()}));
console.log(ok,'통과',bad,'실패');await b.close();srv.close()})();
