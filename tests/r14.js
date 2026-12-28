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
const DAY=864e5,dn=n=>new Date(Date.UTC(2026,0,10)+n*DAY).toISOString().slice(0,10);
const at=(p,d,h='09:00')=>p.clock.setFixedTime(new Date(`${d}T${h}:00+09:00`));
// 1) 같은 조작을 (가) 폼을 연 채 날짜를 넘기고 저장 (나) 날짜를 넘겨 새로 연 뒤 저장: 결과가 완전히 같아야 함
const plan=seed=>{const R=rng(seed*131+7),K=['bal','bal','memo','newacc','newtr','newtr','amt','day','day','end','tog','tog','undo','undo','del','cancel','kind'];let d=0;return Array.from({length:24},()=>{d+=[0,1,3,9,17,31,40][R(7)];return{d:dn(d),k:K[R(K.length)],a:R(1e6),b:R(1e6),v:1000*(1+R(900)),day:1+R(31),end:R(2)?'':sh(dn(d).slice(0,7),R(6))}})};
const shape=s=>{const ti=Object.fromEntries(s.transfers.map((t,i)=>[t.id,i])),ai={ext:'ext',...Object.fromEntries(s.accounts.map((x,i)=>[x.id,i]))},an=id=>ai[id]??'지움';return{acc:s.accounts.map(x=>[x.balance,x.cost||0,x.memo,x.kind,x.hist]),tr:s.transfers.map(t=>[an(t.from),an(t.to),t.amount,t.day,t.end,t.on,t.next,t.last||'']),log:s.tlog.map(l=>[l.tid in ti?ti[l.tid]:'지움',l.date,an(l.from),an(l.to),l.amount,l.cf||0,l.ct||0])}};
const play=async(p,steps,early)=>{const out=[];await nav(p,'acct');const open=()=>p.evaluate(()=>{const d=document.querySelector('details:has([data-act=undotr])');if(d)d.open=true});
 for(const s of steps){const S0=await st(p),T=S0.transfers,A=S0.accounts,t=T[s.a%Math.max(1,T.length)],x=A[s.a%A.length],l=S0.tlog[s.a%Math.max(1,Math.min(4,S0.tlog.length))];
  const go=async()=>{await at(p,s.d,'09:'+String(steps.indexOf(s)).padStart(2,'0'));if(!early){await p.reload();await nav(p,'acct')}};const form=async f=>{if(early){await f();await go()}else{await go();await f()}};const need=['amt','day','end','tog','del'].includes(s.k)&&!t||s.k==='undo'&&!l||s.k==='newtr'&&T.length>4||s.k==='newacc'&&A.length>5;
  if(need){await go();await p.clock.runFor(early?31000:0)}
  else if(s.k==='bal'){await form(()=>act(p,'edit',x.id));await p.fill('[data-acc=balance]',String(s.v*7));await act(p,'saveacc')}
  else if(s.k==='memo'){await form(()=>act(p,'edit',x.id));await p.fill('[data-acc=memo]','m'+s.a);await act(p,'saveacc')}
  else if(s.k==='kind'){await form(()=>act(p,'edit',x.id));await p.selectOption('[data-acc=kind]',['invest','checking','saving'][s.b%3]);await act(p,'saveacc')}
  else if(s.k==='newacc'){await form(()=>act(p,'newacc'));await p.fill('[data-acc=name]','새'+s.a);await p.fill('[data-acc=balance]',String(s.v));await act(p,'saveacc')}
  else if(s.k==='newtr'){await p.clock.fastForward(3);await form(()=>act(p,'newtr'));const ids=A.map(q=>q.id),f=s.a%ids.length;await p.selectOption('[data-tr=from]',ids[f]);await p.selectOption('[data-tr=to]',[...ids.filter((_,i)=>i!==f),'ext'][s.b%ids.length]);await p.fill('[data-tr=amount]',String(s.v));await p.selectOption('[data-tr=day]',String(s.day));await p.fill('[data-tr=end]',s.end);await act(p,'savetr')}
  else if(['amt','day','end'].includes(s.k)){await form(()=>act(p,'edittr',t.id));if(s.k==='amt')await p.fill('[data-tr=amount]',String(s.v));if(s.k==='day')await p.selectOption('[data-tr=day]',String(s.day));if(s.k==='end')await p.fill('[data-tr=end]',s.end);await act(p,'savetr')}
  else if(s.k==='tog'){await form(()=>act(p,'edit',x.id));await act(p,'togtr',t.id);await act(p,'cancelacc')}
  else if(s.k==='undo'){await form(()=>act(p,'edit',x.id));await open();await act(p,'undotr',l.id);await act(p,'cancelacc')}
  else if(s.k==='del'){await form(()=>act(p,'edittr',t.id));if(await p.locator('[data-act=deltr]').count())await act(p,'deltr')}
  else{await form(()=>act(p,'edit',x.id));await p.fill('[data-acc=balance]','1');await act(p,'cancelacc')}
  if(await p.locator('[data-act=canceltr]').count())await act(p,'canceltr');if(await p.locator('[data-act=cancelacc]').count())await act(p,'cancelacc');if(early)await p.clock.runFor(31000);
  const s1=await st(p),hero=+await p.getAttribute('[data-n]','data-n');if(hero!==sum(s1))return[`${s.d} ${s.k} 화면 ${hero}≠${sum(s1)}`];out.push([s.d+' '+s.k,shape(s1)])}return out};
const fz=()=>base({accounts:[acc('A',{balance:9e6,hist:{'2026-01':9e6}}),acc('B',{balance:2e6,hist:{'2026-01':2e6}}),acc('V',{kind:'invest',balance:3e6,cost:25e5,hist:{'2026-01':3e6}})],transfers:[tr({day:25,next:'2026-01-25'}),tr({id:'t2',from:'A',to:'V',amount:3e5,day:31,next:'2026-01-31'}),tr({id:'t3',from:'V',to:'ext',amount:7e4,day:5,next:'2026-02-05',end:'2026-06'})]});
const other=[];for(const seed of [1,2,3,4,5,6,7,8])Q(()=>T('폼을 연 채 날짜 넘기기=날짜 넘긴 뒤 열기 (24단계, 자료 '+seed+')',fz(),'2026-01-10',async p=>{const L=plan(seed);const a=await play(p,L,true);await p.evaluate(d=>{localStorage.clear();localStorage.setItem('berich.v1',d)},JSON.stringify(fz()));await at(p,'2026-01-10','10:00');await p.reload();const c=await play(p,L,false);if(a.length<2||c.length<2)return a[0]+' / '+c[0];for(let i=0;i<L.length;i++){const x=JSON.stringify(a[i]),y=JSON.stringify(c[i]);if(x!==y){let k=0;while(x[k]===y[k])k++;return `${i}번째 ${a[i][0]} …${x.slice(Math.max(0,k-60),k+60)} / ${y.slice(Math.max(0,k-60),k+60)}`}}
 // 같은 이체는 한 달에 한 번만
 return true}));
// 2) 입력 칸에 커서를 둔 채 앱을 닫았다가 다음 날 열어 다른 탭으로 이동·위젯으로 진입: 바로 반영된 값이 보임
Q(()=>T('커서를 둔 채 다음 날: 탭을 옮기면 바로 이체 뒤 잔액·이번 달이 보임',base({accounts:[acc('A'),acc('B')],transfers:[tr({day:31,next:'2026-01-31'}),tr({id:'t2',to:'ext',day:31,amount:5e5,next:'2026-01-31'})]}),'2026-01-30',async p=>{await nav(p,'input');await p.fill('[data-in=salary]','3000000');await p.focus('[data-in=salary]');await at(p,'2026-02-01');const o=[];await nav(p,'dash');o.push(await p.getAttribute('[data-n]','data-n'),await p.innerText('.stepper span'));await nav(p,'input');o.push(await p.innerText('.stepper span'));const s=await st(p);return eq([o,s.tlog.length,s.months],[['1500000','2026년 02월','2026년 02월'],2,{'2026-01':{salary:3e6,other:0,amounts:{}}}])}));
Q(()=>T('폼을 연 채 다음 날 취소하면 바로 이체 뒤 잔액이 보임',base({accounts:[acc('A'),acc('B')],transfers:[tr({day:31,to:'ext',next:'2026-01-31'})]}),'2026-01-30',async p=>{await nav(p,'acct');await act(p,'edit','A');await at(p,'2026-02-01');await act(p,'cancelacc');const a=await p.getAttribute('[data-n]','data-n');await at(p,'2026-02-27');await act(p,'edittr','t1');await at(p,'2026-03-01');await act(p,'canceltr');return eq([a,await p.getAttribute('[data-n]','data-n')],['1900000','1800000'])}));
// 3) 연도별 화면: 전년 대비는 두 해 모두 기록한 달끼리만
Q(()=>T('연도별 전년 대비: 작년에 10~12월만 기록했으면 올해도 그 달끼리만 비교',(()=>{const m={};for(let k=10;k<=12;k++)m[YM(2025,k)]={salary:3e6,other:0,amounts:{saving:1e6,fixed:5e5}};for(let k=1;k<=12;k++)m[YM(2026,k)]={salary:32e5,other:0,amounts:{saving:12e5,fixed:4e5}};return base({months:m})})(),'2026-12-28',async p=>{await act(p,'period','year');const t=(await p.innerText('.kpis')).replace(/\s+/g,' '),tb=(await p.locator('table').last().innerText()).replace(/\s+/g,' ');const E=[[t,'38,400,000원'],[t,'▲ 60만'],[t,'▼ 30만'],[tb,'14,400,000원 37.5% ▲ 60만'],[tb,'4,800,000원 12.5% ▼ 30만']];const bad=E.filter(([x,e])=>!x.includes(e)).map(e=>e[1]);if(!/두 해 모두 기록한 10·11·12월만/.test(await p.innerText('#main')))return '안내 없음';return !bad.length||'없음 '+bad+' ← '+t+' | '+tb}));
Q(()=>T('연도별 전년 대비: 겹치는 달이 없으면 비교를 보여 주지 않음',base({months:{'2025-11':{salary:3e6,other:0,amounts:{}},'2026-02':{salary:32e5,other:0,amounts:{}}}}),'2026-02-10',async p=>{await act(p,'period','year');const t=await p.innerText('#main');return !/전년|▲ |▼ /.test(t.replace(/이번 달.*/,''))||t.match(/.{0,20}(전년|▲|▼).{0,20}/)[0]}));
await Promise.all([1,2,3,4].map(async()=>{let f;while(f=qs.shift())await f()}));
console.log(ok,'통과',bad,'실패');await b.close();srv.close()})();
