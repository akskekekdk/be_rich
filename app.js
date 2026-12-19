'use strict';
const APP_VERSION = '1.0.12';
const KEY = 'berich.v1';
const NATIVE = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ───────── 데이터 ───────── */
const defaults = () => ({
  opening: 0,
  categories: [
    { id: 'saving', name: '저축', type: 'asset', color: '#22d3ee' },
    { id: 'stock', name: '주식', type: 'asset', color: '#a78bfa' },
    { id: 'fixed', name: '고정비', type: 'expense', color: '#f59e0b' },
    { id: 'living', name: '생활비', type: 'expense', color: '#34d399' },
    { id: 'leisure', name: '여가·쇼핑', type: 'expense', color: '#f472b6' },
    { id: 'etc', name: '기타', type: 'expense', color: '#60a5fa' },
  ],
  accounts: [], // {id,bank,name,kind,balance,rate,monthly,maturity,memo,color,hist:{'YYYY-MM':잔액}}
  months: {}, // 'YYYY-MM': { salary, other, amounts:{catId:number} }
});
let S = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || defaults(); } catch { return defaults(); } })();
const THEME_DEF = { mode: 'dark', acc: '#22d3ee', acc2: '#a3e635', pad: 28 };
const PRESETS = [['#22d3ee', '#a3e635', '시티'], ['#a78bfa', '#f472b6', '네온'], ['#fb923c', '#facc15', '선셋'], ['#34d399', '#22d3ee', '민트'], ['#60a5fa', '#a78bfa', '오션'], ['#fb7185', '#fbbf24', '로즈']];
const fixS = () => { S.theme = Object.assign({}, THEME_DEF, S.theme || {}); if (!Array.isArray(S.accounts)) S.accounts = []; };
fixS();
const txtColor = () => getComputedStyle(document.documentElement).getPropertyValue('--txt').trim() || '#e8eef8';
const onColor = hex => { const n = parseInt(hex.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) > 150 ? '#04141a' : '#ffffff'; };
const isLight = () => S.theme.mode === 'light' || (S.theme.mode === 'auto' && matchMedia('(prefers-color-scheme: light)').matches);
function applyTheme() {
  const t = S.theme, root = document.documentElement, light = isLight();
  root.dataset.theme = light ? 'light' : 'dark';
  root.style.setProperty('--acc', t.acc); root.style.setProperty('--acc2', t.acc2); root.style.setProperty('--on-acc', onColor(t.acc));
  root.style.setProperty('--sat-extra', (NATIVE ? t.pad : 0) + 'px');
  const bg = getComputedStyle(root).getPropertyValue('--bg').trim();
  document.querySelector('meta[name=theme-color]').setAttribute('content', bg);
  try { const sb = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.StatusBar; if (sb) sb.setStyle({ style: light ? 'LIGHT' : 'DARK' }); } catch (e) {}
}
applyTheme();
matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => { if (S.theme.mode === 'auto') { applyTheme(); render(); } });
const save = () => localStorage.setItem(KEY, JSON.stringify(S));

const now = new Date();
const ymOf = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
const U = { view: 'dash', period: 'month', ym: ymOf(now), chart: 'bar', mRange: 12, yRange: 5, aGran: 'month', aChart: 'area', inYm: ymOf(now) };
const UNALLOC = { id: '_un', name: '미배정', color: '#475569' };

/* ───────── 계산 ───────── */
const won = n => Math.round(n).toLocaleString('ko-KR') + '원';
function short(n) {
  const a = Math.abs(n), s = n < 0 ? '-' : '';
  if (a >= 1e8) return s + (a / 1e8).toFixed(a >= 1e9 ? 0 : 1).replace(/\.0$/, '') + '억';
  if (a >= 1e4) return s + Math.round(a / 1e4).toLocaleString('ko-KR') + '만';
  return Math.round(n).toLocaleString('ko-KR');
}
const pct = (a, b) => (b > 0 ? (a / b * 100) : 0);
const pctS = v => (Math.round(v * 10) / 10) + '%';
const mget = k => S.months[k] || { salary: 0, other: 0, amounts: {} };
function agg(keys) {
  const by = {}; S.categories.forEach(c => by[c.id] = 0);
  let income = 0;
  keys.forEach(k => {
    const m = S.months[k]; if (!m) return;
    income += (+m.salary || 0) + (+m.other || 0);
    S.categories.forEach(c => by[c.id] += +(m.amounts || {})[c.id] || 0);
  });
  const used = Object.values(by).reduce((a, b) => a + b, 0);
  const assets = S.categories.filter(c => c.type === 'asset').reduce((a, c) => a + by[c.id], 0);
  const spent = used - assets;
  return { income, by, used, assets, spent, unalloc: income - used };
}
const keysOfYear = y => Array.from({ length: 12 }, (_, i) => y + '-' + String(i + 1).padStart(2, '0'));
const allKeys = () => Object.keys(S.months).sort();
const items = a => [...S.categories.map(c => ({ ...c, value: a.by[c.id] })), { ...UNALLOC, value: a.unalloc }];

/* ───────── 차트 (SVG) ───────── */
function niceMax(v) { // 4칸으로 나눴을 때 눈금이 깔끔한 최댓값
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v / 4)));
  const st = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map(k => k * p).find(k => k * 4 >= v * 0.999);
  return st * 4;
}
function barChart(list) {
  const W = 640, H = 280, L = 52, R = 10, T = 26, B = 34;
  const max = niceMax(Math.max(...list.map(i => i.value), 1));
  const bw = (W - L - R) / list.length;
  let g = '';
  for (let i = 0; i <= 4; i++) {
    const y = T + (H - T - B) * (1 - i / 4);
    g += `<line x1="${L}" x2="${W - R}" y1="${y}" y2="${y}" style="stroke:var(--line)"/><text x="${L - 6}" y="${y + 4}" text-anchor="end">${short(max * i / 4)}</text>`;
  }
  list.forEach((it, i) => {
    const h = Math.max(0, it.value) / max * (H - T - B), x = L + i * bw + bw * .2, w = bw * .6, y = H - B - h;
    g += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${it.color}"><title>${esc(it.name)} ${won(it.value)}</title></rect>
      <text x="${x + w / 2}" y="${y - 6}" text-anchor="middle" style="fill:var(--txt)">${short(it.value)}</text>
      <text x="${x + w / 2}" y="${H - 12}" text-anchor="middle">${esc(it.name)}</text>`;
  });
  return `<svg viewBox="0 0 ${W} ${H}">${g}</svg>`;
}
function pieChart(list, centerLabel, centerValue) {
  const pos = list.filter(i => i.value > 0), tot = pos.reduce((a, i) => a + i.value, 0);
  const R = 100, r = 62, c = 110;
  let a0 = -Math.PI / 2, paths = '';
  pos.forEach(it => {
    const f = it.value / tot;
    if (f > .9999) { paths += `<circle cx="${c}" cy="${c}" r="${(R + r) / 2}" fill="none" stroke="${it.color}" stroke-width="${R - r}"/>`; return; }
    const a1 = a0 + f * Math.PI * 2, big = f > .5 ? 1 : 0;
    const p = (rad, a) => `${c + rad * Math.cos(a)} ${c + rad * Math.sin(a)}`;
    paths += `<path d="M${p(R, a0)} A${R} ${R} 0 ${big} 1 ${p(R, a1)} L${p(r, a1)} A${r} ${r} 0 ${big} 0 ${p(r, a0)}Z" fill="${it.color}" style="stroke:var(--panel)" stroke-width="2"><title>${esc(it.name)} ${won(it.value)} (${pctS(f * 100)})</title></path>`;
    a0 = a1;
  });
  const svg = `<svg viewBox="0 0 220 220">${paths}<text x="110" y="104" text-anchor="middle" style="font-size:11px">${esc(centerLabel)}</text><text x="110" y="126" text-anchor="middle" style="fill:var(--txt);font-size:17px;font-weight:800">${centerValue}</text></svg>`;
  const legend = pos.map(it => `<div class="lg"><i style="background:${it.color}"></i><span>${esc(it.name)}</span><b class="num">${short(it.value)}</b><em class="num">${pctS(it.value / tot * 100)}</em></div>`).join('');
  return `<div class="pie">${svg}<div class="legend">${legend}</div></div>`;
}
// mode: line | stack | area  /  series:[{name,color,values,dash?}]
function seriesChart(labels, series, mode) {
  const W = 640, H = 290, L = 52, R = 14, T = 14, B = 30, n = labels.length;
  const stacked = mode !== 'line';
  let hi = 0, lo = 0;
  if (stacked) {
    for (let i = 0; i < n; i++) hi = Math.max(hi, series.reduce((a, s) => a + Math.max(0, s.values[i] || 0), 0));
  } else series.forEach(s => s.values.forEach(v => { hi = Math.max(hi, v); lo = Math.min(lo, v); }));
  const max = niceMax(hi), min = lo < 0 ? -niceMax(-lo) : 0, span = (max - min) || 1;
  const Y = v => T + (H - T - B) * (1 - (v - min) / span);
  const band = (W - L - R) / n, X = i => L + band * (i + .5);
  let g = '';
  for (let i = 0; i <= 4; i++) {
    const v = min + span * i / 4, y = Y(v);
    g += `<line x1="${L}" x2="${W - R}" y1="${y}" y2="${y}" style="stroke:var(--line)"/><text x="${L - 6}" y="${y + 4}" text-anchor="end">${short(v)}</text>`;
  }
  const step = Math.ceil(n / 12);
  labels.forEach((l, i) => { if (i % step === 0) g += `<text x="${X(i)}" y="${H - 9}" text-anchor="middle">${esc(l)}</text>`; });
  if (mode === 'stack') {
    const acc = Array(n).fill(0);
    series.forEach(s => s.values.forEach((v, i) => {
      const h = Math.max(0, v || 0) / span * (H - T - B); if (!h) return;
      acc[i] += Math.max(0, v); const y = Y(acc[i]);
      g += `<rect x="${X(i) - band * .32}" y="${y}" width="${band * .64}" height="${h}" fill="${s.color}"><title>${esc(labels[i])} ${esc(s.name)} ${won(v)}</title></rect>`;
    }));
  } else if (mode === 'area') {
    const base = Array(n).fill(0);
    series.forEach(s => {
      const top = s.values.map((v, i) => base[i] + Math.max(0, v || 0));
      const pts = top.map((v, i) => `${X(i)},${Y(v)}`).concat(base.map((v, i) => `${X(n - 1 - i)},${Y(base[n - 1 - i])}`)).join(' ');
      g += `<polygon points="${pts}" fill="${s.color}" fill-opacity=".78" stroke="${s.color}"><title>${esc(s.name)}</title></polygon>`;
      top.forEach((v, i) => base[i] = v);
    });
  } else {
    series.forEach(s => {
      const pts = s.values.map((v, i) => `${X(i)},${Y(v || 0)}`).join(' ');
      g += `<polyline points="${pts}" fill="none" stroke="${s.color}" stroke-width="2.5" stroke-linejoin="round" ${s.dash ? 'stroke-dasharray="6 5"' : ''}/>`;
      if (n <= 40) s.values.forEach((v, i) => g += `<circle cx="${X(i)}" cy="${Y(v || 0)}" r="3.5" fill="${s.color}"><title>${esc(labels[i])} ${esc(s.name)} ${won(v || 0)}</title></circle>`);
    });
  }
  const legend = `<div class="row" style="margin-top:8px;gap:14px">${series.map(s => `<div class="lg"><i style="background:${s.color}"></i><span>${esc(s.name)}</span></div>`).join('')}</div>`;
  return `<svg viewBox="0 0 ${W} ${H}">${g}</svg>${legend}`;
}

/* ───────── 화면 ───────── */
const CHARTS = [['bar', '막대'], ['pie', '원형'], ['line', '꺾은선'], ['stack', '누적막대'], ['area', '영역']];
const chips = (list, cur, act) => `<div class="chips">${list.map(([k, n]) => `<button data-act="${act}" data-v="${k}" class="${k === cur ? 'on' : ''}">${n}</button>`).join('')}</div>`;
const seg = (list, cur, act) => `<div class="seg">${list.map(([k, n]) => `<button data-act="${act}" data-v="${k}" class="${k === cur ? 'on' : ''}">${n}</button>`).join('')}</div>`;
const KINDS = [['checking', '입출금', '#60a5fa'], ['deposit', '예금', '#34d399'], ['saving', '적금', '#22d3ee'], ['invest', '주식·투자', '#a78bfa'], ['pension', '연금', '#f59e0b'], ['cash', '현금', '#94a3b8'], ['etc', '기타', '#f472b6']];
const kindOf = id => KINDS.find(k => k[0] === id) || KINDS[6];
const BANKS = ['국민은행', '신한은행', '우리은행', '하나은행', 'NH농협', '카카오뱅크', '토스뱅크', '케이뱅크', 'IBK기업은행', 'SC제일은행', '새마을금고', '우체국', '미래에셋증권', '삼성증권', '키움증권', '한국투자증권', 'NH투자증권'];
const PAL = ['#22d3ee', '#a78bfa', '#f59e0b', '#34d399', '#f472b6', '#60a5fa', '#fb7185', '#facc15', '#2dd4bf', '#c084fc'];
const balAt = (x, ym) => { const ks = Object.keys(x.hist || {}).filter(k => k <= ym).sort(); return ks.length ? x.hist[ks[ks.length - 1]] : 0; };
const dday = s => { if (!s) return ''; const d = Math.ceil((new Date(s + 'T00:00:00') - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5); return d > 0 ? `D-${d}` : d === 0 ? 'D-DAY' : `만기 ${-d}일 지남`; };
U.aview = 'kind'; U.edit = null;

function accForm() {
  const x = U.edit === 'new' ? { bank: '', name: '', kind: 'saving', balance: 0, rate: '', monthly: 0, maturity: '', memo: '', color: kindOf('saving')[2] } : S.accounts.find(y => y.id === U.edit);
  if (!x) return '';
  const fm = n => n ? Number(n).toLocaleString('ko-KR') : '';
  return `<div class="card"><h2>${U.edit === 'new' ? '계좌 추가' : '계좌 수정'}</h2><div class="form">
    <div class="field"><label>은행·증권사</label><input list="banks" data-acc="bank" value="${esc(x.bank)}" placeholder="예) 카카오뱅크" style="width:190px"></div>
    <datalist id="banks">${BANKS.map(b => `<option value="${b}">`).join('')}</datalist>
    <div class="field"><label>상품명</label><input data-acc="name" value="${esc(x.name)}" placeholder="예) 자유적금, 월급통장" style="width:190px"></div>
    <div class="field"><label>종류</label><select class="sel" data-acc="kind">${KINDS.map(k => `<option value="${k[0]}" ${k[0] === x.kind ? 'selected' : ''}>${k[1]}</option>`).join('')}</select></div>
    <div class="field"><label>현재 잔액</label><input inputmode="numeric" data-money data-acc="balance" value="${fm(x.balance)}" placeholder="0"><u>원</u></div>
    <div class="field"><label>금리(연)</label><input inputmode="decimal" data-acc="rate" value="${x.rate || ''}" placeholder="0"><u>%</u></div>
    <div class="field"><label>월 납입액</label><input inputmode="numeric" data-money data-acc="monthly" value="${fm(x.monthly)}" placeholder="0"><u>원</u></div>
    <div class="field"><label>만기일</label><input type="date" class="txt" data-acc="maturity" value="${x.maturity || ''}" style="width:auto;border:0"></div>
    <div class="field"><label>메모</label><input data-acc="memo" value="${esc(x.memo || '')}" placeholder="선택" style="width:190px"></div>
    <div class="field"><label>색상</label><input type="color" data-acc="color" value="${x.color}" style="width:44px;height:34px;padding:0"></div>
  </div><div class="row" style="margin-top:12px"><button class="btn" data-act="saveacc">저장</button><button class="btn ghost" data-act="cancelacc">취소</button>${U.edit === 'new' ? '' : '<button class="btn danger" data-act="delacc">삭제</button>'}</div></div>`;
}
function viewAcct() {
  const A = S.accounts, tot = A.reduce((s, x) => s + x.balance, 0), ym = ymOf(now);
  const sumK = ks => A.filter(x => ks.includes(x.kind)).reduce((s, x) => s + x.balance, 0);
  let main;
  if (!A.length) main = '<div class="empty">아직 등록한 계좌가 없어요.<br>위의 ‘+ 계좌 추가’로 통장과 적금을 등록해 보세요.</div>';
  else if (U.aview === 'kind') main = pieChart(KINDS.map(k => ({ name: k[1], color: k[2], value: sumK([k[0]]) })), '총 잔액', short(tot));
  else if (U.aview === 'bank') {
    const m = {}; A.forEach(x => m[x.bank || '기타'] = (m[x.bank || '기타'] || 0) + x.balance);
    main = pieChart(Object.entries(m).map(([n, v], i) => ({ name: n, color: PAL[i % PAL.length], value: v })), '총 잔액', short(tot));
  } else if (U.aview === 'acct') main = barChart(A.map(x => ({ name: (x.name || x.bank).slice(0, 6), color: x.color, value: x.balance })));
  else {
    const n = U.mRange || 12, list = []; for (let i = n - 1; i >= 0; i--) list.push(shiftYm(ym, -i));
    const same = list.every(k => k.slice(0, 4) === list[0].slice(0, 4));
    main = rangeChips(true) + seriesChart(list.map(k => same ? (+k.slice(5)) + '월' : k.slice(2).replace('-', '.')),
      KINDS.map(k => ({ name: k[1], color: k[2], values: list.map(m => A.filter(x => x.kind === k[0]).reduce((s, x) => s + balAt(x, m), 0)) })).filter(s => s.values.some(v => v)), 'stack');
  }
  const list = [...A].sort((p, q) => q.balance - p.balance).map(x => {
    const k = kindOf(x.kind), bits = [x.rate ? `연 ${x.rate}%` : '', x.monthly ? `월 ${won(x.monthly)}` : '', x.maturity ? `만기 ${x.maturity} (${dday(x.maturity)})` : '', x.memo].filter(Boolean).join(' · ');
    return `<div class="acc" data-act="edit" data-v="${x.id}"><i style="background:${x.color}"></i><div class="ai"><b>${esc(x.bank || '-')} <span style="font-weight:500">${esc(x.name)}</span></b><small>${k[1]}${bits ? ' · ' + esc(bits) : ''}</small></div><div class="num ab">${won(x.balance)}<small>${pctS(pct(x.balance, tot))}</small></div></div>`;
  }).join('');
  return `
  <div class="hero">${SKY}<h1>내 계좌 총 잔액</h1><div class="big num">${won(tot)}</div><p>계좌 ${A.length}개 · 월 납입 합계 ${won(A.reduce((s, x) => s + (x.monthly || 0), 0))}</p></div>
  <div class="kpis">
    <div class="kpi"><small>입출금·현금</small><b class="num">${won(sumK(['checking', 'cash']))}</b><em>${pctS(pct(sumK(['checking', 'cash']), tot))}</em></div>
    <div class="kpi"><small>예금·적금</small><b class="num">${won(sumK(['deposit', 'saving']))}</b><em>${pctS(pct(sumK(['deposit', 'saving']), tot))}</em></div>
    <div class="kpi"><small>주식·투자</small><b class="num">${won(sumK(['invest']))}</b><em>${pctS(pct(sumK(['invest']), tot))}</em></div>
    <div class="kpi"><small>연금·기타</small><b class="num">${won(sumK(['pension', 'etc']))}</b><em>${pctS(pct(sumK(['pension', 'etc']), tot))}</em></div>
  </div>
  ${U.edit ? accForm() : '<div class="row" style="margin-bottom:14px"><button class="btn" data-act="newacc">+ 계좌 추가</button></div>'}
  <div class="card"><h2>계좌 그래프</h2>${chips([['kind', '종류별'], ['bank', '은행별'], ['acct', '계좌별'], ['trend', '추이']], U.aview, 'aview')}<div class="chart">${main}</div></div>
  <div class="card"><h2>내 계좌 목록 · 눌러서 수정</h2>${list || '<div class="empty">계좌가 없어요.</div>'}</div>`;
}
const RANGES = { month: [[3, '3개월'], [6, '6개월'], [12, '12개월'], [24, '24개월'], [0, '전체']], year: [[3, '3년'], [5, '5년'], [10, '10년'], [0, '전체']] };
const rangeChips = isM => `<div class="chips" style="margin-bottom:0"><span style="align-self:center;font-size:12px;color:var(--mut);padding-right:4px">기간</span>${RANGES[isM ? 'month' : 'year'].map(([k, n]) => `<button data-act="range" data-v="${k}" class="${(isM ? U.mRange : U.yRange) === k ? 'on' : ''}">${n}</button>`).join('')}</div>`;
const SKY = `<svg class="sky" viewBox="0 0 300 120" preserveAspectRatio="xMaxYMax slice"><g fill="currentColor"><rect x="10" y="60" width="26" height="60"/><rect x="42" y="30" width="30" height="90"/><rect x="78" y="70" width="22" height="50"/><rect x="108" y="10" width="34" height="110"/><rect x="148" y="50" width="28" height="70"/><rect x="182" y="36" width="24" height="84"/><rect x="212" y="64" width="34" height="56"/><rect x="252" y="20" width="30" height="100"/></g></svg>`;
const shiftYm = (ym, d) => { const [y, m] = ym.split('-').map(Number); return ymOf(new Date(y, m - 1 + d, 1)); };
const ymLabel = ym => ym.replace('-', '년 ') + '월';

function viewDash() {
  const year = +U.ym.slice(0, 4), isM = U.period === 'month';
  const keys = isM ? [U.ym] : keysOfYear(year);
  const a = agg(keys);
  const saveRate = pct(a.assets, a.income);
  let main;
  if (!a.income && !a.used) main = `<div class="empty">아직 입력된 데이터가 없어요.<br>‘입력’ 탭에서 월급과 항목별 금액을 넣어보세요.</div>`;
  else if (U.chart === 'bar') main = barChart(items(a).filter(i => i.value !== 0 || i.id !== '_un'));
  else if (U.chart === 'pie') main = pieChart(items(a), isM ? '월급 사용' : '연간 수입', short(a.income));
  else {
    let labels, perKeys;
    if (isM) {
      const n = U.mRange, list = [];
      if (n) for (let i = n - 1; i >= 0; i--) list.push(shiftYm(U.ym, -i));
      else for (let k = allKeys()[0] && allKeys()[0] < U.ym ? allKeys()[0] : shiftYm(U.ym, -5); k <= U.ym; k = shiftYm(k, 1)) list.push(k);
      const sameYear = list.every(k => k.slice(0, 4) === list[0].slice(0, 4));
      labels = list.map(k => sameYear ? (+k.slice(5)) + '월' : k.slice(2).replace('-', '.')); perKeys = list.map(k => [k]);
    } else {
      const n = U.yRange, ys = allKeys().map(k => +k.slice(0, 4));
      const y0 = n ? year - n + 1 : Math.min(...ys, year - 2);
      const yrs = Array.from({ length: year - y0 + 1 }, (_, i) => y0 + i);
      labels = yrs.map(y => y + ''); perKeys = yrs.map(y => keysOfYear(y));
    }
    const per = perKeys.map(agg);
    const series = [...S.categories.map(c => ({ name: c.name, color: c.color, values: per.map(p => p.by[c.id]) })),
      { name: UNALLOC.name, color: UNALLOC.color, values: per.map(p => p.unalloc) }];
    if (U.chart === 'line') series.push({ name: '수입', color: txtColor(), dash: true, values: per.map(p => p.income) });
    main = seriesChart(labels, series, U.chart);
  }
  const rows = items(a).filter(i => i.id !== '_un' || i.value !== 0).map(i => `<tr>
    <td><span class="lg"><i style="background:${i.color}"></i>${esc(i.name)}</span></td>
    <td class="num">${won(i.value)}</td><td class="num">${pctS(pct(i.value, a.income))}</td>
    <td style="width:22%"><div class="meter"><i style="width:${Math.min(100, Math.max(0, pct(i.value, a.income)))}%;background:${i.color}"></i></div></td></tr>`).join('');
  const total = agg(allKeys()), net = S.opening + total.assets;
  return `
  <div class="hero">${SKY}<h1>총 자산</h1><div class="big num">${won(net)}</div>
    <p>누적 수입 ${won(total.income)} · 자산화 ${won(total.assets)}</p></div>
  <div class="bar">${seg([['month', '월별'], ['year', '연도별']], U.period, 'period')}
    <div class="stepper"><button data-act="step" data-v="-1">‹</button><span>${isM ? ymLabel(U.ym) : year + '년'}</span><button data-act="step" data-v="1">›</button></div></div>
  <div class="kpis">
    <div class="kpi"><small>수입</small><b class="num">${won(a.income)}</b><em>${isM ? '월급 + 기타수입' : '연간 합계'}</em></div>
    <div class="kpi"><small>저축·투자</small><b class="num up">${won(a.assets)}</b><em>저축률 ${pctS(saveRate)}</em></div>
    <div class="kpi"><small>지출</small><b class="num">${won(a.spent)}</b><em>수입의 ${pctS(pct(a.spent, a.income))}</em></div>
    <div class="kpi"><small>미배정 잔액</small><b class="num ${a.unalloc < 0 ? 'down' : ''}">${won(a.unalloc)}</b><em>${a.unalloc < 0 ? '수입보다 많이 배정됨' : '아직 쓰임이 정해지지 않은 돈'}</em></div>
  </div>
  <div class="card"><h2>${isM ? '월급 사용 비중' : '연간 사용 비중'} · 그래프</h2>${chips(CHARTS, U.chart, 'chart')}${['line', 'stack', 'area'].includes(U.chart) ? rangeChips(isM) : ''}<div class="chart">${main}</div></div>
  <div class="card"><h2>항목별 수치</h2><table><tr><th>항목</th><th>금액</th><th>비중</th><th></th></tr>${rows}</table></div>`;
}

function viewInput() {
  const m = mget(U.inYm);
  const fields = S.categories.map(c => `<div class="field"><label><i style="background:${c.color}"></i>${esc(c.name)}<small style="color:var(--mut)">${c.type === 'asset' ? '자산' : '지출'}</small></label>
    <input inputmode="numeric" data-in="${c.id}" value="${m.amounts[c.id] ? m.amounts[c.id].toLocaleString('ko-KR') : ''}" placeholder="0"><u>원</u></div>`).join('');
  return `
  <div class="bar"><h1 style="font-size:20px">월별 입력</h1>
    <div class="stepper"><button data-act="instep" data-v="-1">‹</button><span>${ymLabel(U.inYm)}</span><button data-act="instep" data-v="1">›</button></div></div>
  <div class="card"><div class="form">
    <div class="field"><label>월급</label><input inputmode="numeric" data-in="salary" value="${m.salary ? m.salary.toLocaleString('ko-KR') : ''}" placeholder="0"><u>원</u></div>
    <div class="field"><label>기타 수입 <small style="color:var(--mut)">상여·부수입</small></label><input inputmode="numeric" data-in="other" value="${m.other ? m.other.toLocaleString('ko-KR') : ''}" placeholder="0"><u>원</u></div>
  </div></div>
  <div class="card"><h2>이번 달 쓰임 (자산 항목은 마이너스 입력 시 인출/손실)</h2><div class="form">${fields}</div>
    <div class="remain"><span>미배정 잔액</span><span class="num" id="remain"></span></div>
    <div class="row" style="margin-top:12px"><button class="btn ghost" data-act="copyprev">전월 값 복사</button><button class="btn ghost" data-act="clearmonth">이 달 비우기</button></div></div>`;
}
function updateRemain() {
  const m = mget(U.inYm), a = agg([U.inYm]), el = $('#remain'); if (!el) return;
  el.textContent = won(a.unalloc); el.className = 'num ' + (a.unalloc < 0 ? 'down' : 'up');
}

function assetSeries() {
  const ks = allKeys(), cur = ymOf(now);
  const first = ks.length ? ks[0] : shiftYm(cur, -11), last = ks.length && ks[ks.length - 1] > cur ? ks[ks.length - 1] : cur;
  const months = []; for (let k = first; k <= last; k = shiftYm(k, 1)) months.push(k);
  while (months.length < 6) months.unshift(shiftYm(months[0], -1));
  const assetCats = S.categories.filter(c => c.type === 'asset');
  const run = Object.fromEntries(assetCats.map(c => [c.id, 0]));
  const rows = months.map(k => { const a = agg([k]); assetCats.forEach(c => run[c.id] += a.by[c.id]); return { k, v: { ...run }, inc: a.income }; });
  let pick = rows, labels = rows.map(r => r.k.slice(2).replace('-', '.'));
  if (U.aGran === 'year') {
    pick = []; const ys = [...new Set(rows.map(r => r.k.slice(0, 4)))];
    ys.forEach(y => pick.push([...rows].reverse().find(r => r.k.startsWith(y))));
    labels = ys.map(y => y + '');
  }
  const n = U.aGran === 'year' ? U.yRange : U.mRange;
  if (n && pick.length > n) { pick = pick.slice(-n); labels = labels.slice(-n); }
  const series = [{ name: '기초자산', color: '#475569', values: pick.map(() => S.opening) },
    ...assetCats.map(c => ({ name: c.name, color: c.color, values: pick.map(r => r.v[c.id]) }))];
  return { labels, series, pick, assetCats };
}
function viewAssets() {
  const { labels, series, pick, assetCats } = assetSeries();
  const tot = i => series.reduce((a, s) => a + s.values[i], 0), n = pick.length;
  const net = tot(n - 1), prev = n > 1 ? tot(n - 2) : S.opening, diff = net - prev;
  const t = agg(allKeys());
  let chartSeries = series, mode = U.aChart;
  if (mode === 'line') chartSeries = [{ name: '총 자산', color: txtColor(), values: pick.map((_, i) => tot(i)) }, ...series.filter(s => s.name !== '기초자산')];
  const cats = assetCats.map(c => {
    const v = t.by[c.id]; return `<tr><td><span class="lg"><i style="background:${c.color}"></i>${esc(c.name)}</span></td><td class="num">${won(v)}</td><td class="num">${pctS(pct(v, t.assets))}</td></tr>`;
  }).join('');
  return `
  <div class="hero">${SKY}<h1>내 총 자산</h1><div class="big num">${won(net)}</div>
    <p>${U.aGran === 'year' ? '전년 대비' : '전월 대비'} <b class="${diff >= 0 ? 'up' : 'down'}">${diff >= 0 ? '+' : ''}${won(diff)}</b> (${pctS(pct(diff, Math.abs(prev)))})</p></div>
  <div class="kpis">
    <div class="kpi"><small>기초자산</small><b class="num">${won(S.opening)}</b><em>설정에서 변경</em></div>
    <div class="kpi"><small>누적 수입</small><b class="num">${won(t.income)}</b><em>전체 기간</em></div>
    <div class="kpi"><small>누적 저축·투자</small><b class="num up">${won(t.assets)}</b><em>수입의 ${pctS(pct(t.assets, t.income))}</em></div>
    <div class="kpi"><small>누적 지출</small><b class="num">${won(t.spent)}</b><em>수입의 ${pctS(pct(t.spent, t.income))}</em></div>
  </div>
  <div class="card"><h2>자산 누적 그래프</h2>
    <div class="bar" style="margin-bottom:0">${seg([['month', '월별'], ['year', '연도별']], U.aGran, 'agran')}</div>
    ${chips([['area', '영역'], ['stack', '누적막대'], ['line', '꺾은선']], U.aChart, 'achart')}
    ${rangeChips(U.aGran === 'month')}<div class="chart">${seriesChart(labels, chartSeries, mode)}</div></div>
  <div class="card"><h2>자산 구성 (누적 증가분)</h2>
    ${t.assets > 0 ? pieChart(assetCats.map(c => ({ ...c, value: t.by[c.id] })), '누적 자산화', short(t.assets)) : '<div class="empty">저축/주식 금액을 입력하면 구성이 표시돼요.</div>'}
    <table style="margin-top:12px"><tr><th>항목</th><th>누적</th><th>비중</th></tr>${cats}</table></div>`;
}

function viewSettings() {
  const cats = S.categories.map((c, i) => `<div class="cat">
    <input type="color" value="${c.color}" data-cat="${i}" data-f="color">
    <input class="txt" value="${esc(c.name)}" data-cat="${i}" data-f="name">
    <select class="sel" data-cat="${i}" data-f="type"><option value="asset" ${c.type === 'asset' ? 'selected' : ''}>자산(누적)</option><option value="expense" ${c.type === 'expense' ? 'selected' : ''}>지출</option></select>
    <button data-act="delcat" data-v="${i}" aria-label="삭제">✕</button></div>`).join('');
  return `
  <h1 style="font-size:20px;margin-bottom:14px">설정</h1>
  <div class="card"><h2>앱 업데이트</h2>
    <div class="ver"><div><b>v${APP_VERSION}<span class="badge" id="vbadge">현재 버전</span></b><p id="vmsg">새 버전이 있는지 확인하고 바로 적용할 수 있어요.</p></div>
    <button class="btn" id="upbtn" data-act="update">업데이트 확인</button></div>
    ${NATIVE ? '<p style="color:var(--mut);font-size:12px;margin-top:10px">설치 화면에서 “앱이 설치되지 않음”이 나오면 설정에서 백업을 내보낸 뒤 앱을 삭제하고 최신 APK를 다시 설치해 주세요. (서명이 다른 옛 버전에서만 발생해요)</p>' : ''}</div>
  <div class="card"><h2>테마 · 색상</h2>
    ${seg([['dark', '다크'], ['light', '라이트'], ['auto', '기기 설정']], S.theme.mode, 'tmode')}
    <div style="height:14px"></div>
    <div class="sw">${PRESETS.map((p, i) => `<button data-act="preset" data-v="${i}" class="${S.theme.acc === p[0] && S.theme.acc2 === p[1] ? 'on' : ''}" style="background:linear-gradient(135deg,${p[0]},${p[1]})"><span>${p[2]}</span></button>`).join('')}</div>
    <div class="colors"><label>포인트 색 <input type="color" data-theme="acc" value="${S.theme.acc}"></label><label>보조 색 <input type="color" data-theme="acc2" value="${S.theme.acc2}"></label></div>
    ${NATIVE ? `<div class="rng"><span>상단 여백</span><input type="range" min="0" max="64" value="${S.theme.pad}" data-theme="pad"><b class="num" id="padv">${S.theme.pad}px</b></div><p style="color:var(--mut);font-size:12px;margin-top:6px">상태 표시줄에 화면이 가리면 여백을 늘려 주세요.</p>` : ''}</div>
  <div class="card"><h2>기초자산 (앱 사용 전 이미 가진 자산)</h2>
    <div class="field"><label>기초자산</label><input inputmode="numeric" id="opening" value="${S.opening ? S.opening.toLocaleString('ko-KR') : ''}" placeholder="0"><u>원</u></div></div>
  <div class="card"><h2>항목 관리 — ‘자산’은 매달 누적되고, ‘지출’은 쓰고 사라지는 돈이에요</h2>${cats}
    <button class="btn ghost" data-act="addcat">+ 항목 추가</button></div>
  <div class="card"><h2>데이터</h2><p style="color:var(--mut);font-size:13px;margin-bottom:12px">데이터는 이 기기의 브라우저에만 저장돼요. 정기적으로 백업하세요.</p>
    <div class="row"><button class="btn ghost" data-act="export">백업 내보내기</button>
    <button class="btn ghost" data-act="import">백업 불러오기</button>
    <button class="btn danger" data-act="reset">전체 초기화</button></div>
    <input type="file" id="file" accept="application/json" hidden></div>`;
}

const VIEWS = { acct: viewAcct, dash: viewDash, input: viewInput, assets: viewAssets, settings: viewSettings };
function render() {
  $('#main').innerHTML = VIEWS[U.view]();
  document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('on', b.dataset.view === U.view));
  if (U.view === 'input') updateRemain();
}
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 1800); }

/* ───────── 업데이트 ───────── */
let swReg = null;
const APK_URL = 'https://github.com/akskekekdk/be_rich/releases/latest/download/berich.apk';
const newer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };
function waitWorker(reg) {
  return new Promise(res => {
    if (reg.waiting) return res(reg.waiting);
    const w = reg.installing; if (!w) return res(null);
    w.addEventListener('statechange', () => { if (w.state === 'installed') res(reg.waiting || w); if (w.state === 'redundant') res(null); });
  });
}
let apkPlugin;
async function nativeInstall(v, btn, msg) {
  const C = window.Capacitor;
  apkPlugin = apkPlugin || (C && C.registerPlugin ? C.registerPlugin('ApkInstaller') : C && C.Plugins && C.Plugins.ApkInstaller);
  btn.disabled = true; btn.textContent = '다운로드 중…'; msg.textContent = `새 버전 v${v}을 내려받는 중이에요…`;
  let h;
  try {
    h = await apkPlugin.addListener('progress', e => { btn.textContent = e.percent + '%'; msg.textContent = `새 버전 v${v} 다운로드 중… ${e.percent}%`; });
    await apkPlugin.install({ url: APK_URL });
    msg.textContent = '설치 화면이 뜨면 “설치(업데이트)”를 눌러 주세요.';
  } catch (err) {
    const m = String((err && err.message) || err);
    if (m.includes('permission')) msg.textContent = '설정 화면에서 “이 출처 허용”을 켠 뒤 돌아와 업데이트를 다시 눌러 주세요.';
    else if (m.includes('not implemented') || m.includes('UNIMPLEMENTED') || !apkPlugin) { location.href = APK_URL; return; }
    else msg.textContent = '다운로드에 실패했어요. 인터넷 연결을 확인하고 다시 눌러 주세요. (' + m + ')';
  } finally { if (h) h.remove(); btn.disabled = false; btn.textContent = '업데이트 확인'; }
}
async function checkUpdate() {
  const btn = $('#upbtn'), msg = $('#vmsg'), badge = $('#vbadge');
  if (btn.dataset.ready) { // 설치 완료된 새 버전 적용
    btn.disabled = true; btn.textContent = '적용 중…';
    const w = swReg && swReg.waiting;
    if (w) { navigator.serviceWorker.addEventListener('controllerchange', () => location.reload()); w.postMessage('SKIP_WAITING'); setTimeout(() => location.reload(), 4000); }
    else location.reload();
    return;
  }
  btn.disabled = true; btn.textContent = '확인 중…';
  try {
    if (NATIVE) { // 앱(APK) 안: 최신 릴리스와 비교 후 바로 내려받아 설치 화면 띄우기
      const rel = await (await fetch('https://api.github.com/repos/akskekekdk/be_rich/releases/latest', { cache: 'no-store' })).json();
      const v = String(rel.tag_name || '').replace(/^v/, '');
      if (!newer(v, APP_VERSION)) { msg.textContent = '최신 버전을 사용 중이에요.'; badge.textContent = '최신'; btn.textContent = '업데이트 확인'; btn.disabled = false; return; }
      badge.textContent = '업데이트 가능';
      return nativeInstall(v, btn, msg);
    }
    const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' });
    const info = await r.json();
    if (swReg) await swReg.update().catch(() => {});
    if (newer(info.version, APP_VERSION)) {
      msg.textContent = `새 버전 v${info.version}이 있어요. ${info.notes || ''}`; badge.textContent = '업데이트 가능';
      if (swReg) { btn.textContent = '내려받는 중…'; await waitWorker(swReg); }
      btn.dataset.ready = '1'; btn.textContent = `v${info.version}으로 업데이트`;
    } else { msg.textContent = '최신 버전을 사용 중이에요.'; badge.textContent = '최신'; btn.textContent = '업데이트 확인'; }
  } catch { msg.textContent = '확인하지 못했어요. 인터넷 연결을 확인해 주세요.'; btn.textContent = '다시 확인'; }
  btn.disabled = false;
}

/* ───────── 이벤트 ───────── */
const num = v => { const n = parseInt(String(v).replace(/[^\d-]/g, ''), 10); return isFinite(n) ? n : 0; };
document.addEventListener('click', e => {
  const nav = e.target.closest('#nav button');
  if (nav) { U.view = nav.dataset.view; render(); scrollTo(0, 0); return; }
  const b = e.target.closest('[data-act]'); if (!b) return;
  const v = b.dataset.v, act = b.dataset.act;
  switch (act) {
    case 'period': U.period = v; break;
    case 'chart': U.chart = v; break;
    case 'step': U.ym = U.period === 'month' ? shiftYm(U.ym, +v) : shiftYm(U.ym, 12 * +v); break;
    case 'instep': U.inYm = shiftYm(U.inYm, +v); break;
    case 'tmode': S.theme.mode = v; save(); applyTheme(); break;
    case 'preset': S.theme.acc = PRESETS[v][0]; S.theme.acc2 = PRESETS[v][1]; save(); applyTheme(); break;
    case 'range': if (U.view === 'acct') U.mRange = +v; else if (U.view === 'assets' ? U.aGran === 'month' : U.period === 'month') U.mRange = +v; else U.yRange = +v; break;
    case 'aview': U.aview = v; break;
    case 'newacc': U.edit = 'new'; break;
    case 'edit': U.edit = v; break;
    case 'cancelacc': U.edit = null; break;
    case 'delacc': if (!confirm('이 계좌를 삭제할까요?')) return; S.accounts = S.accounts.filter(y => y.id !== U.edit); U.edit = null; save(); break;
    case 'saveacc': {
      const g = f => $('[data-acc="' + f + '"]').value, bal = num(g('balance'));
      if (!g('bank').trim() && !g('name').trim()) return toast('은행이나 상품명을 입력해 주세요');
      const o = { bank: g('bank').trim(), name: g('name').trim(), kind: g('kind'), balance: bal, rate: parseFloat(g('rate')) || 0, monthly: num(g('monthly')), maturity: g('maturity'), memo: g('memo').trim(), color: g('color') };
      let ac; if (U.edit === 'new') { ac = { id: 'a' + Date.now(), hist: {}, ...o }; S.accounts.push(ac); } else { ac = S.accounts.find(y => y.id === U.edit); Object.assign(ac, o); }
      ac.hist = ac.hist || {}; ac.hist[ymOf(now)] = bal; U.edit = null; save(); toast('저장했어요'); break;
    }
    case 'agran': U.aGran = v; break;
    case 'achart': U.aChart = v; break;
    case 'copyprev': { const p = S.months[shiftYm(U.inYm, -1)]; if (!p) return toast('전월 데이터가 없어요'); S.months[U.inYm] = JSON.parse(JSON.stringify(p)); save(); toast('전월 값을 복사했어요'); break; }
    case 'clearmonth': delete S.months[U.inYm]; save(); break;
    case 'addcat': S.categories.push({ id: 'c' + Date.now(), name: '새 항목', type: 'expense', color: '#94a3b8' }); save(); break;
    case 'delcat': if (!confirm(`‘${S.categories[v].name}’ 항목과 입력된 금액을 삭제할까요?`)) return;
      { const id = S.categories[v].id; S.categories.splice(v, 1); Object.values(S.months).forEach(m => delete m.amounts[id]); save(); } break;
    case 'update': return checkUpdate();
    case 'export': { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' })); a.download = `berich-backup-${ymOf(now)}.json`; a.click(); return; }
    case 'import': return $('#file').click();
    case 'reset': if (confirm('모든 데이터를 삭제합니다. 계속할까요?')) { S = defaults(); fixS(); save(); applyTheme(); toast('초기화했어요'); } else return; break;
  }
  render();
  if (act === 'newacc' || act === 'edit') scrollTo(0, 0);
});
document.addEventListener('input', e => {
  if (e.target.dataset.money !== undefined) { const n = num(e.target.value); if (e.target.value && e.target.value !== '-') e.target.value = n.toLocaleString('ko-KR'); return; }
  const th = e.target.dataset.theme;
  if (th === 'pad') { S.theme.pad = +e.target.value; $('#padv').textContent = e.target.value + 'px'; applyTheme(); return; }
  if (th) { S.theme[th] = e.target.value; applyTheme(); return; }
  const k = e.target.dataset.in; if (!k) return;
  const val = num(e.target.value); if (e.target.value && e.target.value !== '-') e.target.value = val.toLocaleString('ko-KR');
  const m = S.months[U.inYm] || (S.months[U.inYm] = { salary: 0, other: 0, amounts: {} });
  if (k === 'salary' || k === 'other') m[k] = val; else m.amounts[k] = val;
  save(); updateRemain();
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.acc === 'kind') { const c = $('[data-acc="color"]'); if (c) c.value = kindOf(t.value)[2]; }
  else if (t.dataset.theme) { save(); render(); }
  else if (t.id === 'opening') { S.opening = num(t.value); save(); t.value = S.opening ? S.opening.toLocaleString('ko-KR') : ''; toast('저장됨'); }
  else if (t.dataset.cat !== undefined) { S.categories[t.dataset.cat][t.dataset.f] = t.value || '항목'; save(); toast('저장됨'); }
  else if (t.id === 'file' && t.files[0]) {
    t.files[0].text().then(txt => { const d = JSON.parse(txt); if (!Array.isArray(d.categories) || typeof d.months !== 'object') throw 0; S = d; fixS(); save(); applyTheme(); render(); toast('불러왔어요'); }).catch(() => toast('올바른 백업 파일이 아니에요'));
  }
});

render();
if (!NATIVE && 'serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').then(r => { swReg = r; }).catch(() => {});
}
