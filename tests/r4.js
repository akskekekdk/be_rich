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
for(let sd=1;sd<=12;sd++)Q(()=>T(`무작위 조작 시드 ${sd} (날짜 이동 8회 × 80번)`,seedD(),'2026-02-10',async p=>{await p.addInitScript(()=>addEventListener('error',e=>{window.__err='JS '+e.message}));let d=new Date('2026-02-10T10:00:00+09:00'),info;for(let k=0;k<8;k++){info=await p.evaluate(`(${fuzz})(${sd*1000+k*77},80)`);if(info.e)return `구간${k} `+JSON.stringify(info).slice(0,1200);d=new Date(+d+[1,17,31,3,45,1,90,9][k]*864e5+sd*36e5);await p.clock.setSystemTime(d);
  if(k%2){const a=await p.evaluate(()=>JSON.stringify([S.accounts.map(x=>x.balance),S.months]));void a;await p.reload()}else await p.evaluate(()=>{if(document.activeElement)document.activeElement.blur();window.confirm=()=>true;document.querySelector('#nav button').click();rollover()});
  const e=await p.evaluate(()=>S.transfers.some(t=>t.on&&!trEnded(t)&&t.next<=dstr(new Date())));if(e)return '밀린 이체 미반영'}return true}));
const nat=(o)=>async p=>{let calls=0;await p.route('**/releases/latest',r=>r.fulfill({status:200,headers:{'access-control-allow-origin':'*'},contentType:'application/json',body:JSON.stringify({tag_name:o.v||'v99.0.0'})}));await p.addInitScript(o=>{window.calls=0;window.Capacitor={isNativePlatform:()=>true,Plugins:{ApkInstaller:{addListener:async(n,f)=>{window.prog=f;return{remove(){window.removed=1}}},install:()=>{window.calls++;return new Promise((a,b)=>{window.done=a;window.fail=m=>b(new Error(m))})},saveText:async x=>{window.saved=x;if(o.sf)throw new Error('disk');return{shared:false}}}}}},o);await p.reload();await nav(p,'settings')};
Q(()=>T('앱 업데이트: 진행률→성공 안내, 리스너 해제',base({}),'2026-02-10',async p=>{await nat({})(p);await act(p,'update');await p.waitForFunction(()=>window.done);await p.evaluate(()=>prog({percent:42}));const a=await p.innerText('#upbtn');await p.evaluate(()=>done());await p.waitForTimeout(50);return eq([a,(await p.innerText('#vmsg')).includes('설치 화면'),await p.isEnabled('#upbtn'),await p.evaluate(()=>removed)],['42%',true,true,1])}));
for(const [m,w] of [['permission','이 출처 허용'],['timeout','다운로드에 실패'],['incomplete download','다운로드에 실패']])Q(()=>T('앱 업데이트 실패 후 재시도: '+m,base({}),'2026-02-10',async p=>{await nat({})(p);await act(p,'update');await p.waitForFunction(()=>window.fail);await p.evaluate(m=>fail(m),m);await p.waitForTimeout(50);const a=(await p.innerText('#vmsg')).includes(w);await act(p,'update');await p.waitForFunction(()=>calls===2);return a||await p.innerText('#vmsg')}));
Q(()=>T('내려받는 중 테마 변경·탭 이동해도 진행률과 결과가 보이고 중복 다운로드 없음',base({}),'2026-02-10',async p=>{await nat({})(p);await act(p,'update');await p.waitForFunction(()=>window.done);await act(p,'tmode','light');await p.evaluate(()=>prog({percent:55}));const a=await p.innerText('#upbtn');await nav(p,'dash');await p.evaluate(()=>prog({percent:80}));await nav(p,'settings');const c=await p.innerText('#upbtn');await p.locator('#upbtn').click({force:true,timeout:500}).catch(()=>{});await p.waitForTimeout(50);const n=await p.evaluate(()=>calls);await nav(p,'dash');await p.evaluate(()=>fail('timeout'));await p.waitForTimeout(50);await nav(p,'settings');return eq([a,c,n,(await p.innerText('#vmsg')).includes('다운로드에 실패'),await p.isEnabled('#upbtn')],['55%','80%',1,true,true])}));
Q(()=>T('앱이 최신이면 내려받지 않음',base({}),'2026-02-10',async p=>{await nat({v:'v0.0.1'})(p);await act(p,'update');await p.waitForTimeout(100);return eq([await p.evaluate(()=>calls),(await p.innerText('#vmsg')).includes('최신 버전')],[0,true])}));
Q(()=>T('앱: 확인 중 다른 탭으로 이동해도 오류 없음',base({}),'2026-02-10',async p=>{await nat({v:'v0.0.1'})(p);await act(p,'update');await nav(p,'dash');await p.waitForTimeout(150);await nav(p,'settings');return p.isEnabled('#upbtn')}));
for(const sf of [false,true])Q(()=>T('앱 백업 저장 '+(sf?'실패 안내':'성공'),base({opening:3}),'2026-02-10',async p=>{await nat({sf})(p);await act(p,'export');await p.waitForTimeout(50);return eq([JSON.parse(await p.evaluate(()=>saved.text)).opening,(await p.innerText('#toast')).includes(sf?'저장하지 못':'다운로드 폴더')],[3,true])}));
Q(()=>T('웹: 오프라인 업데이트 확인 안내 후 재시도 가능',base({}),'2026-02-10',async p=>{await nav(p,'settings');await p.context().setOffline(true);await act(p,'update');await p.waitForTimeout(150);const a=(await p.innerText('#vmsg')).includes('확인하지 못');await p.context().setOffline(false);await act(p,'update');await p.waitForTimeout(200);return eq([a,(await p.innerText('#vmsg')).includes('최신 버전')],[true,true])}));
Q(()=>T('웹: 배포 전파 중(새 version.json, 옛 sw)이면 기다리라고 안내',base({}),'2026-02-10',async p=>{await p.evaluate(()=>navigator.serviceWorker.ready);await p.route('**/version.json*',r=>r.fulfill({contentType:'application/json',body:'{"version":"99.0.0"}'}));await nav(p,'settings');await act(p,'update');await p.waitForTimeout(500);return (await p.innerText('#vmsg')).includes('배포되는 중')||await p.innerText('#vmsg')},{serviceWorkers:'allow'}));
Q(()=>T('웹: 오프라인에서 새로 열고 입력·저장',base({}),'2026-02-10',async p=>{await p.evaluate(()=>navigator.serviceWorker.ready);await p.reload();await p.context().setOffline(true);await p.reload();await nav(p,'input');await p.fill('[data-in=salary]','77');await p.goto(p.url()+'?x=1');return eq((await st(p)).months['2026-02'].salary,77)},{serviceWorkers:'allow'}));
await Promise.all([1,2,3,4].map(async()=>{let f;while(f=qs.shift())await f()}));
console.log(ok,'통과',bad,'실패');await b.close();srv.close()})();
