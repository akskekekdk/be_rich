'use strict';
const APP_VERSION = '1.7.27';
const KEY = 'berich.v1';
const NATIVE = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const TODL = NATIVE && +(navigator.userAgent.match(/Android (\d+)/) || [])[1] >= 10; // 다운로드 폴더에 바로 저장되는 휴대폰(안드로이드 10 이상)
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ───────── 데이터 ───────── */
const PERK_LIMIT = 6000000, SHOPS = [['market', '더마켓', '#3987e5'], ['oy', '올리브영', '#199e70']];
// 연간 한도 기본값 (2026년 기준). kind: use=쓰는 한도, pay=넣는 한도. max: 그 항목만의 인정 한도
const CAP_DEF = () => [
  { id: 'pen', name: '연금저축·IRP', kind: 'pay', limit: 9000000, parts: [{ id: 'a', name: '연금저축', max: 6000000 }, { id: 'b', name: 'IRP', max: 0 }], months: {} },
  { id: 'isa', name: 'ISA', kind: 'pay', limit: 20000000, parts: [{ id: 'a', name: '납입', max: 0 }], months: {} }];
const CAP_NOTE = { pen: '세액공제를 받는 한도예요. 연금저축은 600만원까지만 인정돼요. (2026년 기준, 해마다 바뀔 수 있어요)', isa: '1년에 새로 넣을 수 있는 금액이에요. 지난해에서 넘어온 한도가 있으면 한도를 직접 고쳐 주세요. (2026년 기준)' };
const NTF_DEF = { on: false, hour: 9, mat: true, tr: true, sub: true, rec: true };
const FORMS = ['acc', 'goal', 'tr', 'bud', 'sub', 'cap', 'log'];
const defaults = () => ({
  opening: 0,
  categories: [
    { id: 'saving', name: '저축', type: 'asset', color: '#3987e5' },
    { id: 'stock', name: '주식', type: 'asset', color: '#d95926' },
    { id: 'fixed', name: '고정비', type: 'expense', color: '#199e70' },
    { id: 'living', name: '생활비', type: 'expense', color: '#c98500' },
    { id: 'leisure', name: '여가·쇼핑', type: 'expense', color: '#d55181' },
    { id: 'etc', name: '기타', type: 'expense', color: '#9085e9' },
  ],
  transfers: [], tlog: [], // 자동이체와 반영 내역
  goals: [], // {id,name,target,due:'YYYY-MM',src:'net'|'acct'|계좌id}
  accounts: [], // {id,bank,name,kind,balance,rate,monthly,maturity,memo,color,hist:{'YYYY-MM':잔액}}
  months: {}, // 'YYYY-MM': { salary, other, amounts:{catId:number} }
  subs: [], // 고정비·구독 {id,name,amount,day,cycle:'m'|'y',mon,cat,on}
  log: [], // 바로 적은 지출 {id,d:'YYYY-MM-DD',c:항목id,a:금액,m:메모}. 금액은 그달 amounts에도 더해 둠
  wcap: 'perk', // 둥근 한도 위젯에 보일 한도
  caps: CAP_DEF(), // 그 밖의 연간 한도 (연금·ISA·직접 추가)
  ntf: { ...NTF_DEF }, // 휴대폰 알림
  perk: { limit: PERK_LIMIT, months: {} }, // 임직원 할인 사용액 'YYYY-MM': { market, oy } — 자산·지출 계산에는 넣지 않음
});
const KINDS = [['checking', '입출금', '#3987e5'], ['deposit', '예금', '#d95926'], ['saving', '적금', '#199e70'], ['invest', '주식·투자', '#c98500'], ['pension', '연금', '#d55181'], ['cash', '현금', '#74829c'], ['etc', '기타', '#9085e9']];
const kindOf = id => KINDS.find(k => k[0] === id) || KINDS[6];
const TAXES = [['n', '일반과세 15.4%', .154], ['p', '세금우대 9.5%', .095], ['f', '비과세', 0]];
const PROJ_DEF = { add: 500000, rate: 3, years: 10 };
const THEME_DEF = { mode: 'dark', acc: '#22d3ee', acc2: '#a3e635', pad: 28 };
const PRESETS = [['#22d3ee', '#a3e635', '시티'], ['#a78bfa', '#f472b6', '네온'], ['#fb923c', '#facc15', '선셋'], ['#34d399', '#22d3ee', '민트'], ['#60a5fa', '#a78bfa', '오션'], ['#fb7185', '#fbbf24', '로즈']];
// 예전 기본색(서로 구분이 어려운 조합)을 그대로 쓰던 항목만 새 기본색으로 바꿈. 직접 고른 색은 유지
const OLD_CAT = { saving: '#22d3ee', stock: '#a78bfa', fixed: '#f59e0b', living: '#34d399', leisure: '#f472b6', etc: '#60a5fa' };
const OLD_KIND = { checking: '#60a5fa', deposit: '#34d399', saving: '#22d3ee', invest: '#a78bfa', pension: '#f59e0b', cash: '#94a3b8', etc: '#f472b6' };
const MAX = 999999999999999, SAFE = Number.MAX_SAFE_INTEGER; // 직접 입력 한도, 이체가 쌓여도 정확한 한도
const isYm = v => /^(19|20)\d\d-(0[1-9]|1[0-2])$/.test(v);
const isYmd = v => /^(19|20)\d\d-(0[1-9]|1[0-2])-\d\d$/.test(v) && +v.slice(8) >= 1 && +v.slice(8) <= new Date(+v.slice(0, 4), +v.slice(5, 7), 0).getDate();
// 저장 데이터나 백업에 빠지거나 잘못된 값이 있어도 화면이 멈추지 않게 정리
function norm(d) {
  const base = defaults(), obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  const list = v => Array.isArray(v) ? v.filter(x => x && typeof x === 'object' && !Array.isArray(x)) : [];
  const n = v => { v = typeof v === 'string' ? Number(v.replace(/[,\s원]/g, '')) : typeof v === 'number' ? v : 0; return isFinite(v) ? Math.max(-SAFE, Math.min(SAFE, v)) : 0; }, str = v => v == null ? '' : String(v);
  const sid = v => str(v).replace(/[^\w-]/g, ''), col = (c, f) => /^#[0-9a-f]{6}$/i.test(c) ? c : f;
  const map = (o, key, f) => Object.fromEntries(Object.entries(obj(o)).filter(([k]) => key(k)).map(([k, v]) => [sid(k), f(v)]));
  // id가 비었거나 겹치면 새로 붙여 서로 섞이지 않게 함
  const uniq = (a, p) => { const seen = new Set(['', '__proto__', 'ext', 'net', 'acct', 'new']); a.forEach((x, i) => { if (seen.has(x.id)) x.id = p + Date.now() + '_' + i; seen.add(x.id); }); return a; };
  d = { ...base, ...obj(d) }; d.opening = n(d.opening);
  d.categories = (Array.isArray(d.categories) ? list(d.categories) : base.categories).map(c => ({ ...c, id: sid(c.id), name: str(c.name) || '항목', type: c.type === 'asset' ? 'asset' : 'expense', color: col(c.color, '#94a3b8'), budget: Math.max(0, n(c.budget)) }));
  uniq(d.categories, 'c');
  d.months = map(d.months, isYm, m => ({ ...obj(m), fx: obj(m).fx ? 1 : undefined, salary: n(obj(m).salary), other: n(obj(m).other), amounts: map(obj(m).amounts, () => true, n), memo: str(obj(m).memo) }));
  d.accounts = list(d.accounts).map(x => ({ ...x, id: sid(x.id), bank: str(x.bank), name: str(x.name), kind: kindOf(x.kind)[0], balance: n(x.balance), cost: n(x.cost), rate: n(x.rate), monthly: n(x.monthly), start: isYmd(x.start) ? x.start : '', maturity: isYmd(x.maturity) ? x.maturity : '', comp: x.comp === 'm' ? 'm' : 's', tax: TAXES.some(t => t[0] === x.tax) ? x.tax : 'n', memo: str(x.memo), color: col(x.color, kindOf(x.kind)[2]), hist: map(x.hist, isYm, n) }));
  uniq(d.accounts, 'a');
  d.accounts.forEach(x => { if (!Object.keys(x.hist).length) x.hist[ymOf(new Date())] = x.balance; });
  const has = id => id === 'ext' || d.accounts.some(x => x.id === id);
  d.transfers = list(d.transfers).map(t => ({ ...t, id: sid(t.id), from: sid(t.from), to: sid(t.to), amount: n(t.amount), day: Math.min(31, Math.max(1, Math.round(n(t.day)) || 1)), end: isYm(t.end) ? t.end : '', last: isYmd(t.last) ? t.last : '', on: !!t.on }))
    .filter(t => has(t.from) && has(t.to) && t.from !== t.to && t.amount > 0).map(t => ({ ...t, next: isYmd(t.next) ? t.next : nextDate(t.day, dstr(new Date())) }));
  d.tlog = list(d.tlog).filter(l => isYmd(l.date)).map(l => ({ ...l, id: sid(l.id), tid: sid(l.tid), from: sid(l.from), to: sid(l.to), amount: n(l.amount), cf: n(l.cf), ct: n(l.ct) }));
  d.goals = list(d.goals).map(g => ({ ...g, id: sid(g.id), name: str(g.name), target: n(g.target), due: isYm(g.due) ? g.due : '', src: g.src === 'net' || (g.src !== 'ext' && has(sid(g.src))) ? sid(g.src) : 'acct' }));
  uniq(d.transfers, 't'); uniq(d.tlog, 'l'); uniq(d.goals, 'g');
  d.netSrc = d.netSrc === 'calc' ? 'calc' : 'acct';
  const pj = obj(d.proj);
  d.proj = { monthly: pj.monthly === null || pj.monthly === undefined || pj.monthly === '' ? null : n(pj.monthly), add: Math.max(0, pj.add === undefined ? PROJ_DEF.add : n(pj.add)), rate: Math.min(30, Math.max(0, pj.rate === undefined ? PROJ_DEF.rate : n(pj.rate))), years: [5, 10, 20, 30].includes(pj.years) ? pj.years : PROJ_DEF.years };
  const pk = obj(d.perk);
  const capM = (o, ids) => Object.fromEntries(Object.entries(map(o, isYm, m => Object.fromEntries(ids.filter(s => obj(m)[s] != null && obj(m)[s] !== '').map(s => [s, Math.round(Math.max(0, n(m[s])))])))).filter(([, m]) => Object.keys(m).length)), pos = v => Math.round(Math.max(0, n(v)));
  d.perk = { limit: pos(pk.limit) || PERK_LIMIT, months: capM(pk.months, SHOPS.map(s => s[0])) };
  d.caps = (Array.isArray(d.caps) ? list(d.caps) : base.caps).map(c => {
    const parts = list(c.parts).slice(0, 2).map((p, j) => ({ id: 'ab'[j], name: str(p.name) || '금액', max: pos(p.max) })); if (!parts.length) parts.push({ id: 'a', name: '금액', max: 0 });
    return { id: sid(c.id), name: str(c.name) || '한도', kind: c.kind === 'use' ? 'use' : 'pay', limit: pos(c.limit) || (base.caps.find(x => x.id === c.id) || { limit: 1000000 }).limit, parts, months: capM(c.months, parts.map(p => p.id)) };
  });
  { const seen = new Set(['', 'perk', 'new', '__proto__']); d.caps.forEach((c, i) => { if (seen.has(c.id)) c.id = 'k' + Date.now() + '_' + i; seen.add(c.id); }); }
  const mid = (v, lo, hi, def) => Math.min(hi, Math.max(lo, Math.round(n(v)) || def));
  d.subs = list(d.subs).map(x => ({ id: sid(x.id), name: str(x.name) || '고정비', amount: pos(x.amount), day: mid(x.day, 1, 31, 1), cycle: x.cycle === 'y' ? 'y' : 'm', mon: mid(x.mon, 1, 12, 1), cat: d.categories.some(c => c.id === sid(x.cat)) ? sid(x.cat) : '', on: x.on !== false })).filter(x => x.amount > 0);
  uniq(d.subs, 's');
  d.log = list(d.log).map(x => ({ id: sid(x.id), d: str(x.d), c: sid(x.c), a: pos(x.a), m: str(x.m) })).filter(x => isYmd(x.d) && x.a > 0 && d.categories.some(c => c.id === x.c));
  uniq(d.log, 'x');
  d.wcap = d.caps.some(c => c.id === d.wcap) ? d.wcap : 'perk';
  const nt = obj(d.ntf);
  d.ntf = { on: !!nt.on, hour: nt.hour === undefined ? NTF_DEF.hour : Math.min(23, Math.max(0, Math.round(n(nt.hour)))), mat: nt.mat !== false, tr: nt.tr !== false, sub: nt.sub !== false, rec: nt.rec !== false };
  const t = obj(d.theme);
  d.theme = { mode: ['dark', 'light', 'auto'].includes(t.mode) ? t.mode : THEME_DEF.mode, acc: col(t.acc, THEME_DEF.acc), acc2: col(t.acc2, THEME_DEF.acc2), pad: t.pad === undefined ? THEME_DEF.pad : Math.min(64, Math.max(0, n(t.pad))) };
  return d;
}
function load() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); return norm(JSON.parse(raw)); }
  catch { try { if (raw) localStorage.setItem(KEY + '.broken', raw); } catch {} return norm(null); } // 읽을 수 없는 데이터는 덮어쓰기 전에 따로 보관
}
/* 자동 백업: 업데이트·초기화·불러오기 전 데이터를 앱 안에 최근 3개까지 보관 */
const BAK = KEY + '.bak', VER = KEY + '.ver';
let bakL = []; // 화면에 보여 준 목록: 그 뒤에 새 백업이 끼어들어도 누른 줄의 백업으로 되돌림
function snaps() { try { const a = JSON.parse(localStorage.getItem(BAK)); return Array.isArray(a) ? a.filter(x => x && typeof x.data === 'string') : []; } catch { return []; } }
function snap(why) {
  let raw = null; try { raw = localStorage.getItem(KEY); } catch {}
  if (!raw) return false;
  const old = snaps(); if (old[0] && old[0].data === raw) return true;
  for (let n = 3; n > 0; n--) { // 공간이 모자라면 오래된 것부터 줄여서 저장
    try { localStorage.setItem(BAK, JSON.stringify([{ at: Date.now(), ver: APP_VERSION, why, data: raw }, ...old].slice(0, n))); return true; } catch {}
  }
  return false;
}
// 저장 공간이 모자라면 가장 최근 것만 남기고 옛 자동 백업을 비움
function trimBak() { const a = snaps(); if (a.length < 2) return false; try { localStorage.setItem(BAK, JSON.stringify(a.slice(0, 1))); return true; } catch { return false; } }
// 새 버전으로 처음 열렸으면 새 코드가 데이터를 건드리기 전에 보관
try { if (localStorage.getItem(VER) !== APP_VERSION) { snap('업데이트 직후'); localStorage.setItem(VER, APP_VERSION); } } catch {}
let S;
const fixS = () => {
  if (!S.pv) {
    const d = defaults().categories;
    S.categories.forEach(c => { if (OLD_CAT[c.id] === c.color) c.color = d.find(x => x.id === c.id).color; });
    S.accounts.forEach(x => { if (OLD_KIND[x.kind] === x.color) x.color = kindOf(x.kind)[2]; });
    S.pv = 2;
  }
};
S = load(); fixS();
const txtColor = () => getComputedStyle(document.documentElement).getPropertyValue('--txt').trim() || '#e8eef8';
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const lum = h => rgb(h).map(v => (v /= 255) <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4)).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
// 단추 글자색: 밝은 색 위에는 검게. 흰 글자의 대비가 3이 안 되는 색(선명한 초록 등)도 검게
const onColor = hex => { const [r, g, b] = rgb(hex); return 0.299 * r + 0.587 * g + 0.114 * b > 150 || 1.05 / (lum(hex) + .05) < 3 ? '#04141a' : '#ffffff'; };
// 고른 색이 배경에 묻히면 대비가 min 이상이 될 때까지만 밝게(라이트에서는 어둡게) 보정. 잘 보이는 색은 그대로
function legible(hex, bg, min) {
  const to = lum(bg) < .2 ? 255 : 0, L = lum(bg), c = rgb(hex); let out = hex;
  for (let t = 0; t <= 20; t++) { out = '#' + c.map(v => Math.round(v + (to - v) * t / 20).toString(16).padStart(2, '0')).join(''); const x = lum(out); if ((Math.max(x, L) + .05) / (Math.min(x, L) + .05) >= min) break; }
  return out;
}
const isLight = () => S.theme.mode === 'light' || (S.theme.mode === 'auto' && matchMedia('(prefers-color-scheme: light)').matches);
function applyTheme() {
  const t = S.theme, root = document.documentElement, light = isLight();
  root.dataset.theme = light ? 'light' : 'dark';
  const pan = light ? '#ffffff' : '#111826', acc = legible(t.acc, pan, light ? 1.4 : 2), acc2 = legible(t.acc2, pan, light ? 1.4 : 2);
  root.style.setProperty('--acc', acc); root.style.setProperty('--acc2', acc2); root.style.setProperty('--on-acc', onColor(acc));
  [['--acc-ink', t.acc], ['--acc2-ink', t.acc2]].forEach(([k, c]) => light ? root.style.removeProperty(k) : root.style.setProperty(k, legible(c, pan, 4.5)));
  root.classList.toggle('hide', !!S.hide);
  root.style.setProperty('--sat-extra', (NATIVE ? t.pad : 0) + 'px');
  const bg = getComputedStyle(root).getPropertyValue('--bg').trim();
  document.querySelector('meta[name=theme-color]').setAttribute('content', bg);
  try { const sb = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.StatusBar; if (sb) sb.setStyle({ style: light ? 'LIGHT' : 'DARK' }); } catch (e) {}
}
applyTheme();
matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => { if (S.theme.mode === 'auto') { applyTheme(); render(); wgSent = ''; queueWidget(); } }); // 위젯도 바뀐 밝기로 다시 그리게 함
function save() {
  const put = () => localStorage.setItem(KEY, JSON.stringify(S));
  try { try { put(); } catch (e) { if (!trimBak()) throw e; put(); } save.err = false; queueWidget(); return true; }
  catch (e) { if (!save.err) alert('저장 공간이 부족하거나 저장이 막혀 있어 변경 내용을 저장하지 못했어요. 설정에서 백업을 내보내 주세요.'); save.err = true; return false; }
}

let now = new Date();
function ymOf(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }
const U = { view: 'dash', period: 'month', ym: ymOf(now), chart: 'bar', mRange: 12, yRange: 5, aGran: 'month', aChart: 'area', inYm: ymOf(now), pYear: now.getFullYear(), goal: null, bud: false, tr: null, sub: null, cap: 'perk', capf: null, log: null, logCat: '', rYear: now.getFullYear() };
const formOf = () => ({ acc: U.edit, goal: U.goal, tr: U.tr, bud: U.bud, sub: U.sub, cap: U.capf, log: U.log });
const anyForm = () => Object.entries(formOf()).some(([k, v]) => v && !(k === 'log' && v === 'new')); // 늘 열려 있는 지출 적기 칸은 빼고 봄
const closeForms = () => { U.edit = U.goal = U.tr = U.sub = U.capf = U.log = null; U.bud = false; };
const UNALLOC = { id: '_un', name: '미배정', color: '#74829c' };

/* ───────── 계산 ───────── */
const won = n => Math.round(n).toLocaleString('ko-KR') + '원';
function short(n) {
  const a = Math.abs(n), s = n < 0 ? '-' : '';
  if (a >= 9.95e12) return s + Math.round(a / 1e12).toLocaleString('ko-KR') + '조';
  if (a >= 9.9995e11) return s + (a / 1e12).toFixed(1).replace(/\.0$/, '') + '조';
  if (a >= 9.95e8) return s + Math.round(a / 1e8).toLocaleString('ko-KR') + '억';
  if (a >= 99995000) return s + (a / 1e8).toFixed(1).replace(/\.0$/, '') + '억';
  if (a >= 99500) return s + Math.round(a / 1e4).toLocaleString('ko-KR') + '만';
  if (a >= 1e4) return s + (a / 1e4).toFixed(1).replace(/\.0$/, '') + '만'; // 1만 5천이 2만으로 보이지 않게
  return Math.round(n).toLocaleString('ko-KR');
}
const pct = (a, b) => (b > 0 ? (a / b * 100) : 0);
const pctS = v => (Math.round(v * 10) / 10) + '%';
// 나눌 값이 없을 때 0%로 잘못 보이지 않게 함 (예: 수입을 안 적은 달의 지출)
const part = (a, b) => a && !(b > 0) ? '-' : pctS(pct(a, b));
const ofInc = (t, v, inc) => v && !(inc > 0) ? '수입 기록 없음' : `${t} ${pctS(pct(v, inc))}`;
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
const hasNum = k => { const m = S.months[k]; return !!m && !!(m.salary || m.other || Object.values(m.amounts).some(Boolean)); };
const pastKeys = () => allKeys().filter(k => k <= ymOf(now) && hasNum(k)); // 미리 입력한 미래 달은 아직 자산에 넣지 않음
const tidyMonth = k => { if (S.months[k] && !hasNum(k) && !S.months[k].memo) delete S.months[k]; };
const items = a => [...S.categories.map(c => ({ ...c, value: a.by[c.id] })), { ...UNALLOC, value: a.unalloc }];

/* ───────── 차트 ───────── */
let PLOTS = [];
function chartW() { // 실제 화면 폭에 맞춰 그려 휴대폰에서도 글씨가 작아지지 않게 함
  const m = $('#main'), cs = getComputedStyle(m);
  return Math.max(260, Math.min(1000, m.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)) - 34);
}
function niceStep(v) {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  return [1, 2, 2.5, 5, 10].map(k => k * p).find(k => k >= v * 0.999);
}
const tipAttr = (name, v, extra) => `data-tip="${esc(name)}" data-tv="${won(v)}${extra ? ' · ' + extra : ''}"`;
function barChart(list) {
  const max = Math.max(...list.map(i => i.value), 1), tot = list.reduce((a, i) => a + Math.max(0, i.value), 0);
  return `<div class="hbars">${list.map(i => `<div class="hb" ${tipAttr(i.name, i.value, pctS(pct(i.value, tot)))}><span>${esc(i.name)}</span><div><i style="width:${Math.max(0, i.value) / max * 100}%;background:${i.color}"></i></div><b class="num amt">${short(i.value)}</b></div>`).join('')}</div>`;
}
function pieChart(list, centerLabel, centerValue) {
  const pos = list.filter(i => i.value > 0), tot = pos.reduce((a, i) => a + i.value, 0);
  if (!tot) return '<div class="empty">표시할 금액이 없어요.</div>';
  const R = 100, r = 70, c = 110;
  let a0 = -Math.PI / 2, paths = '';
  pos.forEach(it => {
    const f = it.value / tot, tip = tipAttr(it.name, it.value, pctS(f * 100));
    if (f > .9999) { paths += `<circle cx="${c}" cy="${c}" r="${(R + r) / 2}" fill="none" stroke="${it.color}" stroke-width="${R - r}" ${tip}/>`; return; }
    const a1 = a0 + f * Math.PI * 2, big = f > .5 ? 1 : 0;
    const p = (rad, a) => `${c + rad * Math.cos(a)} ${c + rad * Math.sin(a)}`;
    paths += `<path d="M${p(R, a0)} A${R} ${R} 0 ${big} 1 ${p(R, a1)} L${p(r, a1)} A${r} ${r} 0 ${big} 0 ${p(r, a0)}Z" fill="${it.color}" style="stroke:var(--panel)" stroke-width="2" ${tip}/>`;
    a0 = a1;
  });
  const svg = `<svg viewBox="0 0 220 220" role="img" aria-label="${esc(centerLabel)} 구성">${paths}<text x="110" y="100" text-anchor="middle" style="font-size:12px">${esc(centerLabel)}</text><text class="amt" x="110" y="126" text-anchor="middle" style="fill:var(--txt);font-size:22px;font-weight:800">${centerValue}</text></svg>`;
  const legend = pos.map(it => `<div class="lg"><i style="background:${it.color}"></i><span>${esc(it.name)}</span><b class="num amt">${short(it.value)}</b><em class="num">${pctS(it.value / tot * 100)}</em></div>`).join('');
  return `<div class="pie">${svg}<div class="legend">${legend}</div></div>`;
}
// mode: line | stack | area  /  series:[{name,color,values}]  /  ref:{name,value} 목표선
function seriesChart(labels, series, mode, ref) {
  const W = chartW(), H = W < 500 ? 250 : 300, L = 50, R = 12, T = 18, B = 28, n = labels.length, base0 = H - B;
  series = series.filter(s => s.values.some(v => v));
  if (!series.length) return '<div class="empty">이 기간에는 데이터가 없어요.</div>';
  let hi = 0, lo = 0;
  if (mode !== 'line') for (let i = 0; i < n; i++) hi = Math.max(hi, series.reduce((a, s) => a + Math.max(0, s.values[i] || 0), 0));
  else series.forEach(s => s.values.forEach(v => { hi = Math.max(hi, v); lo = Math.min(lo, v); }));
  if (ref && ref.value > hi * 2.5) ref = null; // 너무 먼 목표는 그래프를 납작하게 만들어 생략
  if (ref) hi = Math.max(hi, ref.value * 1.04);
  const step = niceStep((hi - lo) / 4), max = Math.ceil(hi / step - 1e-9) * step, min = Math.floor(lo / step + 1e-9) * step, span = (max - min) || 1;
  const Y = v => T + (base0 - T) * (1 - (v - min) / span);
  const band = (W - L - R) / n, X = i => L + band * (i + .5);
  let g = '';
  for (let k = 0; k <= Math.round(span / step); k++) {
    const v = min + step * k, y = Y(v);
    g += `<line x1="${L}" x2="${W - R}" y1="${y}" y2="${y}" style="stroke:var(--line)"/><text class="amt" x="${L - 8}" y="${y + 4}" text-anchor="end">${short(v)}</text>`;
  }
  const every = Math.ceil(n / Math.max(1, Math.floor((W - L - R) / 40)));
  labels.forEach((l, i) => { if ((n - 1 - i) % every === 0) g += `<text x="${X(i)}" y="${H - 8}" text-anchor="middle">${esc(l)}</text>`; });
  g += `<line class="xh" y1="${T}" y2="${base0}" style="stroke:var(--mut);opacity:0"/>`;
  if (mode === 'stack') {
    const bw = Math.min(24, band * .66);
    for (let i = 0; i < n; i++) {
      const segs = series.filter(s => s.values[i] > 0); let acc = 0;
      segs.forEach((s, j) => {
        const y1 = Y(acc), y0 = Y(acc += s.values[i]), top = j === segs.length - 1, h = Math.max(.5, y1 - y0 - (j ? 2 : 0)), x = X(i) - bw / 2, r = top ? Math.min(4, h, bw / 2) : 0;
        g += `<path class="grow" d="M${x} ${y0 + h}V${y0 + r}q0 ${-r} ${r} ${-r}h${bw - 2 * r}q${r} 0 ${r} ${r}V${y0 + h}Z" fill="${s.color}"/>`;
      });
    }
  } else if (mode === 'area') {
    const base = Array(n).fill(0);
    series.forEach(s => {
      const top = s.values.map((v, i) => base[i] + Math.max(0, v || 0)), line = top.map((v, i) => `${X(i)},${Y(v)}`);
      const back = base.map((v, i) => `${X(i)},${Y(v)}`).reverse();
      g += `<polygon points="${line.concat(back).join(' ')}" fill="${s.color}" fill-opacity=".3"/><polyline points="${line.join(' ')}" fill="none" stroke="${s.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
      top.forEach((v, i) => base[i] = v);
    });
  } else {
    series.forEach(s => {
      g += `<polyline points="${s.values.map((v, i) => `${X(i)},${Y(v || 0)}`).join(' ')}" fill="none" stroke="${s.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${X(n - 1)}" cy="${Y(s.values[n - 1] || 0)}" r="4" fill="${s.color}" style="stroke:var(--panel)" stroke-width="2"/>`;
    });
  }
  if (ref) g += `<line x1="${L}" x2="${W - R}" y1="${Y(ref.value)}" y2="${Y(ref.value)}" style="stroke:var(--mut)" stroke-width="1.5" stroke-dasharray="6 4"/><text x="${L + 4}" y="${Y(ref.value) - 6}">목표 ${esc([...ref.name].length > 12 ? [...ref.name].slice(0, 11).join('') + '…' : ref.name)} <tspan class="amt">${short(ref.value)}</tspan></text>`;
  const id = PLOTS.push({ labels, series, L, band, n, W, X, total: mode !== 'line' }) - 1;
  const legend = series.length > 1 ? `<div class="legrow">${series.map(s => `<div class="lg"><i style="background:${s.color}"></i><span>${esc(s.name)}</span></div>`).join('')}</div>` : '';
  const table = `<details class="tbl"><summary>표로 보기</summary><div><table><tr><th>기간</th>${series.map(s => `<th>${esc(s.name)}</th>`).join('')}</tr>${labels.map((l, i) => `<tr><td>${esc(l)}</td>${series.map(s => `<td class="num amt">${short(s.values[i] || 0)}</td>`).join('')}</tr>`).reverse().join('')}</table></div></details>`;
  return `<svg class="plot" data-plot="${id}" viewBox="0 0 ${W} ${H}" role="img" aria-label="기간별 그래프">${g}</svg>${legend}${table}`;
}
// 비율 띠: 전체 하나를 항목별로 나눠 보여줌
function flowBar(list) {
  const pos = list.filter(i => i.value > 0), tot = pos.reduce((a, i) => a + i.value, 0);
  return tot ? `<div class="flow">${pos.map(i => `<i style="flex:${i.value / tot};background:${i.color}" ${tipAttr(i.name, i.value, pctS(i.value / tot * 100))}></i>`).join('')}</div>` : '<div class="flow"></div>';
}
function hideTip() { const t = $('#tip'); if (t) t.classList.remove('on'); document.querySelectorAll('.xh').forEach(x => x.style.opacity = 0); }
function onPoint(e) {
  const tip = $('#tip'), pl = e.target.closest && e.target.closest('[data-plot]'), mk = !pl && e.target.closest && e.target.closest('[data-tip]');
  if (!pl && !mk) return hideTip();
  if (pl) {
    const p = PLOTS[pl.dataset.plot], box = pl.getBoundingClientRect();
    const i = Math.max(0, Math.min(p.n - 1, Math.floor(((e.clientX - box.left) * p.W / box.width - p.L) / p.band)));
    const xh = pl.querySelector('.xh'); xh.setAttribute('x1', p.X(i)); xh.setAttribute('x2', p.X(i)); xh.style.opacity = 1;
    const all = p.series.filter(s => s.values[i]), sum = all.reduce((a, s) => a + s.values[i], 0);
    // 항목이 많으면 큰 것만 보여 주고 나머지는 묶음
    const top = all.length > 9 ? [...all].sort((x, y) => Math.abs(y.values[i]) - Math.abs(x.values[i])).slice(0, 8) : all, rows = all.filter(s => top.includes(s));
    const rest = all.filter(s => !top.includes(s));
    tip.innerHTML = `<b>${esc(p.labels[i])}</b>` + ((rest.length ? [...rows, { name: `그 외 ${rest.length}개`, color: UNALLOC.color, values: { [i]: rest.reduce((a, s) => a + s.values[i], 0) } }] : rows).map(s => `<div class="lg"><i style="background:${s.color}"></i><span>${esc(s.name)}</span><b class="num amt">${won(s.values[i])}</b></div>`).join('') || '<span>데이터 없음</span>')
      + (p.total && rows.length > 1 ? `<div class="lg sum"><span>합계</span><b class="num amt">${won(sum)}</b></div>` : '');
  } else tip.innerHTML = `<b>${esc(mk.dataset.tip)}</b><span class="num amt">${esc(mk.dataset.tv)}</span>`;
  tip.classList.add('on');
  const w = tip.offsetWidth, h = tip.offsetHeight;
  tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, e.clientX - w / 2)) + 'px';
  tip.style.top = Math.max(8, e.clientY - h - 18 > 8 ? e.clientY - h - 18 : Math.min(innerHeight - h - 8, e.clientY + 22)) + 'px';
}
document.addEventListener('pointermove', onPoint);
document.addEventListener('pointerdown', onPoint);
addEventListener('scroll', hideTip, { passive: true });

/* ───────── 화면 공통 ───────── */
const icon = (n, s = 20) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n]}</svg>`;
const ICONS = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  in: '<path d="M12 4v12M7 11l5 5 5-5M5 20h14"/>', out: '<path d="M12 16V4M7 9l5-5 5 5M5 20h14"/>',
  save: '<path d="M4 18l5-6 4 3 7-9M15 6h5v5"/>', wait: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.8"/>',
  eyeoff: '<path d="M4 4l16 16M9.5 6a9 9 0 0 1 2.500-.4c6 0 9.500 6.400 9.500 6.400a16 16 0 0 1-3 3.700M6 7.800A16 16 0 0 0 2.500 12S6 18.500 12 18.500a9 9 0 0 0 4-1"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4"/><path d="M12 12h.01"/>', bulb: '<path d="M9 18h6M10 21h4M8.500 14.500a6 6 0 1 1 7 0V16h-7z"/>',
  bank: '<path d="M3 10l9-6 9 6M5 10v8M10 10v8M14 10v8M19 10v8M3 20h18"/>',
};
function hero(label, n, sub) {
  return `<div class="hero"><div class="ht"><h1>${label}</h1><button data-act="hide" aria-label="금액 가리기">${icon(S.hide ? 'eyeoff' : 'eye')}</button></div>
    <div class="big num amt ${won(n).length > 14 ? 'long' : ''}" data-n="${Math.round(n)}">${won(n)}</div><p>${sub}</p>${SKY}</div>`;
}
const amt = n => `<span class="num amt">${won(n)}</span>`;
// 증감 표시. goodUp: 늘어나는 게 좋은 값인지 (지출은 false)
function delta(cur, prev, goodUp, label) {
  if (prev === null) return '';
  const d = cur - prev; if (!d) return `<span class="dl">${label} 같음</span>`;
  return `<span class="dl ${goodUp === null ? '' : (d > 0) === goodUp ? 'up' : 'down'}">${d > 0 ? '▲' : '▼'} <span class="amt">${short(Math.abs(d))}</span></span>`;
}
const kpi = (ic, label, val, sub, cls = '') => `<div class="kpi"><small>${icon(ic, 16)}${label}</small><b class="num amt ${cls} ${won(val).length > 12 ? 'long' : ''}">${won(val)}</b><em>${sub}</em></div>`;

/* ───────── 목표 ───────── */
// 총 자산: 계좌가 있으면 계좌 잔액 합계(저축 입력은 이미 잔액에 든 돈이라 더하지 않음), 없으면 기초자산 + 월별 저축
const byAcct = () => S.accounts.length > 0 && S.netSrc !== 'calc';
const netNow = () => byAcct() ? S.accounts.reduce((s, x) => s + x.balance, 0) : S.opening + agg(pastKeys()).assets;
// ym 달 말 이후의 계좌 변화. 그때 기록이 있던 계좌만 비교해, 새로 등록한 계좌가 늘어난 돈으로 보이지 않게 함
function acctDiff(ym) {
  const A = S.accounts.filter(x => Object.keys(x.hist || {}).some(k => k <= ym)); if (!A.length) return null;
  const prev = A.reduce((s, x) => s + balAt(x, ym), 0);
  return { prev, diff: A.reduce((s, x) => s + x.balance, 0) - prev };
}
function goalInfo(g) {
  let cur, pace;
  if (g.src === 'net') {
    cur = netNow(); const ks = pastKeys().filter(k => agg([k]).income).slice(-6);
    pace = ks.length ? agg(ks).assets / ks.length : 0;
    if (!pace && byAcct()) pace = goalInfo({ ...g, src: 'acct' }).pace;
  } else {
    const A = g.src === 'acct' ? S.accounts : S.accounts.filter(x => x.id === g.src);
    cur = A.reduce((s, x) => s + x.balance, 0); pace = A.reduce((s, x) => s + (x.monthly || 0), 0);
    // 목표에 포함된 계좌 바깥에서 들어오는 자동이체가 있으면 그 순유입을 속도로 봄
    const inA = id => A.some(x => x.id === id), T = S.transfers.filter(t => t.on && !trEnded(t) && inA(t.from) !== inA(t.to));
    if (T.some(t => inA(t.to))) pace = T.reduce((s, t) => s + (inA(t.to) ? t.amount : -t.amount), 0);
  }
  const left = Math.max(0, g.target - cur), p = Math.max(0, Math.min(100, pct(cur, g.target)));
  const eta = left && pace > 0 ? Math.ceil(left / pace) : null;
  let months = null; if (g.due) { const [y, m] = g.due.split('-').map(Number); months = (y - now.getFullYear()) * 12 + m - 1 - now.getMonth(); }
  return { cur, pace, left, p, eta, months, need: months > 0 ? left / months : null };
}
function goalCard(g) {
  const i = goalInfo(g), C = 2 * Math.PI * 30;
  const etaT = i.eta === null ? '' : i.eta > 600 ? '지금 속도로는 50년 넘게 걸려요' : `지금 속도면 <b>${ymLabel(shiftYm(ymOf(now), i.eta))}</b> 도달`;
  let st = '';
  if (!i.left) st = '<span class="st good">✓ 달성</span>';
  else if (i.months !== null) st = i.months <= 0 ? '<span class="st bad">! 기한 도래</span>' : i.pace >= i.need ? '<span class="st good">✓ 순조로워요</span>' : '<span class="st warn">! 속도 부족</span>';
  return `<div class="goal" role="button" tabindex="0" data-act="editgoal" data-v="${g.id}"><svg viewBox="0 0 76 76" width="76" height="76"><circle cx="38" cy="38" r="30" fill="none" style="stroke:color-mix(in srgb,var(--acc) 20%,var(--panel))" stroke-width="8"/>${i.p > 0 ? `<circle cx="38" cy="38" r="30" fill="none" style="stroke:var(--acc)" stroke-width="8" stroke-linecap="round" stroke-dasharray="${C * i.p / 100} ${C}" transform="rotate(-90 38 38)"/>` : ''}<text x="38" y="43" text-anchor="middle" style="fill:var(--txt);font-size:14px;font-weight:800">${Math.floor(i.p)}%</text></svg>
    <div><div class="gt"><b>${esc(g.name)}</b>${st}</div><p>${amt(i.cur)} / ${amt(g.target)}</p>
    <small>${i.left ? [i.need !== null ? `${ymLabel(g.due)}까지 월 ${amt(i.need)} 필요` : '', etaT || '저축 기록이 쌓이면 도달 시점을 알려드려요'].filter(Boolean).join('<br>') : '축하해요! 목표를 이뤘어요.'}</small></div></div>`;
}
function goalForm() {
  const g = U.goal === 'new' ? { name: '', target: 0, due: '', src: 'net' } : S.goals.find(x => x.id === U.goal);
  if (!g) return '';
  const o = [['net', '총 자산'], ['acct', '계좌 전체 잔액'], ...S.accounts.map(x => [x.id, `${x.bank} ${x.name}`.trim()])];
  return `<div class="form" style="margin-bottom:12px">
    <div class="field"><label>목표 이름</label><input data-goal="name" value="${esc(g.name)}" placeholder="예) 1억 모으기"></div>
    <div class="field"><label>목표 금액</label><input inputmode="numeric" data-money data-goal="target" value="${g.target ? g.target.toLocaleString('ko-KR') : ''}" placeholder="0"><u>원</u></div>
    <div class="field"><label>기한 (선택)</label><input type="month" data-goal="due" value="${g.due}"></div>
    <div class="field"><label>기준</label><select class="sel" data-goal="src">${o.map(([k, n]) => `<option value="${k}" ${k === g.src ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></div>
    <div class="row"><button class="btn" data-act="savegoal">저장</button><button class="btn ghost" data-act="cancelgoal">취소</button>${U.goal === 'new' ? '' : '<button class="btn danger" data-act="delgoal">삭제</button>'}</div></div>`;
}
const goalsCard = () => `<div class="card"><div class="ch"><h2>목표</h2>${U.goal ? '' : '<button class="link" data-act="newgoal">+ 목표 추가</button>'}</div>${U.goal ? goalForm() : ''}${S.goals.map(goalCard).join('') || (U.goal ? '' : '<div class="empty sm">모으고 싶은 금액을 정하면<br>달성률과 예상 도달 시점을 보여드려요.</div>')}</div>`;

/* ───────── 예산 · 한눈에 보기 ───────── */
const budState = p => p > 100 ? ['bad', '! 초과'] : p >= 80 ? ['warn', '! 주의'] : ['good', '✓ 여유'];
function budgetCard(a) {
  const ex = S.categories.filter(c => c.type === 'expense'), set = ex.filter(c => c.budget > 0);
  if (U.bud) return `<div class="card"><h2>월 예산 정하기</h2><div class="form">${ex.map(c => `<div class="field"><label><i style="background:${c.color}"></i><span class="nm">${esc(c.name)}</span></label><input inputmode="numeric" data-money data-bud="${c.id}" value="${c.budget ? c.budget.toLocaleString('ko-KR') : ''}" placeholder="0"><u>원</u></div>`).join('')}<div class="row"><button class="btn" data-act="savebud">저장</button><button class="btn ghost" data-act="cancelbud">취소</button></div></div></div>`;
  const rows = set.map(c => {
    const v = a.by[c.id], p = pct(v, c.budget), [k, t] = budState(p), left = c.budget - v;
    return `<div class="bud"><div class="gt"><b>${esc(c.name)}</b><span class="st ${k}">${t}</span><em>${left >= 0 ? `${amt(left)} 남음` : `${amt(-left)} 넘음`}</em></div><div class="meter ${k}"><i style="width:${Math.max(0, Math.min(100, p))}%"></i></div><small>${amt(v)} / ${amt(c.budget)} · ${Math.round(p)}%</small></div>`;
  }).join('');
  return `<div class="card"><div class="ch"><h2>이달의 예산</h2><button class="link" data-act="editbud">${set.length ? '수정' : '+ 예산 정하기'}</button></div>${rows || '<div class="empty sm">항목별 한도를 정하면 남은 금액을 바로 볼 수 있어요.</div>'}</div>`;
}
function insights(a, pv) {
  const out = [], rate = pct(a.assets, a.income);
  const over = S.categories.filter(c => c.type === 'expense' && c.budget > 0 && a.by[c.id] > c.budget);
  if (over.length) out.push(`<b>${over.map(c => esc(c.name)).join(', ')}</b> 예산을 넘었어요.`);
  if (a.income && pv && pv.income) {
    const d = rate - pct(pv.assets, pv.income);
    if (Math.abs(d) >= .1) out.push(`저축률이 지난달보다 <b>${pctS(Math.abs(d))}p ${d > 0 ? '올랐어요' : '내렸어요'}</b>.`);
    const up = S.categories.filter(c => c.type === 'expense').map(c => [c.name, a.by[c.id] - pv.by[c.id]]).sort((x, y) => y[1] - x[1])[0];
    if (up && up[1] > 0) out.push(`가장 많이 늘어난 지출은 <b>${esc(up[0])}</b>, ${amt(up[1])} 늘었어요.`);
  }
  let run = 0; for (let k = U.ym; ; k = shiftYm(k, -1)) { const x = agg([k]); if (!x.income || pct(x.assets, x.income) < 30) break; run++; }
  if (run >= 2) out.push(`저축률 30% 이상을 <b>${run}개월째</b> 이어가고 있어요.`);
  if (a.unalloc > 0) out.push(`아직 ${amt(a.unalloc)}의 쓰임이 정해지지 않았어요.`);
  if (U.ym === ymOf(now)) S.accounts.forEach(x => { // 만기는 오늘 기준이므로 이번 달 화면에서만 알림
    const d = x.maturity ? daysTo(x.maturity) : -1;
    if (d >= 0 && d <= 30) out.unshift(`<b>${esc(accName(x.id))}</b> ${d ? `만기가 ${d}일 남았어요.` : '오늘이 만기예요.'}`);
  });
  const memo = (S.months[U.ym] || {}).memo;
  return out.length || memo ? `<div class="card tips"><h2>${icon('bulb', 16)}이달의 한눈에 보기</h2><ul>${out.slice(0, 4).map(t => `<li>${t}</li>`).join('')}</ul>${memo ? `<p class="memo">${esc(memo)}</p>` : ''}</div>` : '';
}

/* ───────── 화면 ───────── */
const CHARTS = [['bar', '막대'], ['pie', '원형'], ['line', '꺾은선'], ['stack', '누적막대'], ['area', '영역']];
const chips = (list, cur, act) => `<div class="chips">${list.map(([k, n]) => `<button data-act="${act}" data-v="${k}" class="${k === cur ? 'on' : ''}">${n}</button>`).join('')}</div>`;
const seg = (list, cur, act) => `<div class="seg">${list.map(([k, n]) => `<button data-act="${act}" data-v="${k}" class="${k === cur ? 'on' : ''}">${n}</button>`).join('')}</div>`;
const BANKS = ['국민은행', '신한은행', '우리은행', '하나은행', 'NH농협', '카카오뱅크', '토스뱅크', '케이뱅크', 'IBK기업은행', 'SC제일은행', '새마을금고', '우체국', '미래에셋증권', '삼성증권', '키움증권', '한국투자증권', 'NH투자증권'];
const PAL = ['#3987e5', '#d95926', '#199e70', '#c98500', '#d55181', '#9085e9'];
const balAt = (x, ym) => { const ks = Object.keys(x.hist || {}).filter(k => k <= ym).sort(); return ks.length ? x.hist[ks[ks.length - 1]] : 0; };
const daysTo = s => Math.round((new Date(s + 'T00:00:00') - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5);
const dday = s => { if (!s) return ''; const d = daysTo(s); return d > 0 ? `D-${d}` : d === 0 ? 'D-DAY' : `만기 ${-d}일 지남`; };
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
    <div class="field"><label>현재 잔액</label>${NEG}<input inputmode="numeric" data-money data-acc="balance" value="${fm(x.balance)}" placeholder="0"><u>원</u></div>
    <div class="field" data-inv><label>투자 원금 <small style="color:var(--mut)">주식·연금만</small></label><input inputmode="numeric" data-money data-acc="cost" value="${fm(Math.max(0, x.cost || 0))}" placeholder="0"><u>원</u></div>
    <div class="field"><label>금리(연)</label><input inputmode="decimal" data-acc="rate" value="${x.rate || ''}" placeholder="0"><u>%</u></div>
    <div class="field"><label>월 납입액</label><input inputmode="numeric" data-money data-acc="monthly" value="${fm(x.monthly)}" placeholder="0"><u>원</u></div>
    <div class="field" data-dep><label>가입일</label><input type="date" class="txt" data-acc="start" value="${x.start || ''}" style="width:auto;border:0"></div>
    <div class="field"><label>만기일</label><input type="date" class="txt" data-acc="maturity" value="${x.maturity || ''}" style="width:auto;border:0"></div>
    <div class="field" data-dep><label>이자 방식</label><select class="sel" data-acc="comp"><option value="s" ${x.comp === 'm' ? '' : 'selected'}>단리</option><option value="m" ${x.comp === 'm' ? 'selected' : ''}>월복리</option></select></div>
    <div class="field" data-dep><label>이자 세금</label><select class="sel" data-acc="tax">${TAXES.map(t => `<option value="${t[0]}" ${t[0] === (x.tax || 'n') ? 'selected' : ''}>${t[1]}</option>`).join('')}</select></div>
    <div class="field"><label>메모</label><input data-acc="memo" value="${esc(x.memo || '')}" placeholder="선택" style="width:190px"></div>
    <div class="field"><label>색상</label><input type="color" data-acc="color" value="${x.color}" style="width:44px;height:34px;padding:0"></div>
  </div><div class="row" style="margin-top:12px"><button class="btn" data-act="saveacc">저장</button><button class="btn ghost" data-act="cancelacc">취소</button>${U.edit === 'new' ? '' : '<button class="btn danger" data-act="delacc">삭제</button>'}</div></div>`;
}
/* ───────── 예·적금 만기 ───────── */
const isDep = x => ['deposit', 'saving'].includes(x.kind);
function syncAcc() { // 계좌 종류에 맞는 칸만 보이기
  const k = $('[data-acc="kind"]'); if (!k) return;
  document.querySelectorAll('[data-dep]').forEach(e => e.hidden = !isDep({ kind: k.value }));
  document.querySelectorAll('[data-inv]').forEach(e => e.hidden = !isInv({ kind: k.value }));
}
function span(a, b) { // 두 날짜 사이의 꽉 찬 개월 수와 남는 일수 (말일 가입은 말일을 한 달로 봄)
  const [y1, m1, d1] = a.split('-').map(Number), [y2, m2] = b.split('-').map(Number);
  const at = m => { const t = new Date(y1, m1 - 1 + m, 1); return dstr(new Date(t.getFullYear(), t.getMonth(), Math.min(d1, new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate()))); };
  let m = (y2 - y1) * 12 + m2 - m1; if (at(m) > b) m--;
  return { m, d: Math.round((new Date(b + 'T00:00:00') - new Date(at(m) + 'T00:00:00')) / 864e5) };
}
// 만기 예상: 예금은 원금 전체, 적금은 납입한 달마다 남은 기간만큼 이자가 붙음
function matInfo(x) {
  if (!isDep(x) || !x.maturity || !(x.rate > 0)) return null;
  const today = dstr(now), from = x.start && x.start < x.maturity ? x.start : today; if (from >= x.maturity) return null;
  const r = x.rate / 100, { m: N, d } = span(from, x.maturity), done = x.maturity <= today;
  const grow = (p, m, days) => x.comp === 'm' ? p * (Math.pow(1 + r / 12, m) * (1 + r * days / 365) - 1) : p * r * (m / 12 + days / 365);
  let principal = x.balance, interest = 0, M = 0;
  if (x.kind === 'deposit') interest = grow(principal, N, d);
  else {
    // 지금 잔액은 가입일부터 매달 고르게 넣은 것으로 봄. 가입일이 없으면 오늘 한 번에 넣은 것으로 계산
    const k = x.start ? Math.min(Math.max(N, 1), done ? Math.max(N, 1) : x.start > today ? 0 : span(x.start, today).m + 1) : 0;
    if (k) for (let i = 0; i < k; i++) interest += grow(x.balance / k, N - i, d); else interest = grow(x.balance, N, d);
    // 앞으로 넣을 돈: 이 계좌로 오는 자동이체가 있으면 만기 전 실제 이체일마다, 없으면 월 납입액을 매달
    // 마지막 달을 지나 끝난 이체도 '있는 것'으로 봐야 끝난 다음 날 예상 금액이 갑자기 늘지 않음
    const T = done ? [] : S.transfers.filter(t => t.on && t.to === x.id);
    T.forEach(t => {
      let any = 0;
      for (let q = t.next; q < x.maturity && !(t.end && q.slice(0, 7) > t.end); q = nextDate(t.day, q)) { const g = span(q, x.maturity); principal += t.amount; interest += grow(t.amount, g.m, g.d); any = t.amount; }
      M += any;
    });
    if (!T.length && !done && x.monthly) { M = x.monthly; for (let i = x.start ? k : 1; i < N; i++) { principal += M; interest += grow(M, N - i, d); } }
  }
  principal = Math.min(SAFE, principal); interest = Math.max(0, Math.min(SAFE - Math.max(0, principal), Math.floor(interest))); const tax = Math.floor(interest * (TAXES.find(t => t[0] === (x.tax || 'n')) || TAXES[0])[2]);
  const all = daysBetween(from, x.maturity), p = x.start ? Math.max(0, Math.min(100, daysBetween(from, today) / all * 100)) : null;
  return { principal, interest, tax, total: principal + interest - tax, p, done, M };
}
const daysBetween = (a, b) => Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 864e5);
function matCard() {
  const L = S.accounts.map(x => ({ x, i: matInfo(x) })).filter(o => o.i).sort((a, b) => a.x.maturity.localeCompare(b.x.maturity)), miss = S.accounts.filter(x => isDep(x) && !(x.maturity && x.rate > 0));
  if (!L.length && !miss.length) return '';
  const live = L.filter(o => !o.i.done), sum = k => live.reduce((s, o) => s + o.i[k], 0);
  const rows = L.map(({ x, i }) => `<div class="mat" role="button" tabindex="0" data-act="edit" data-v="${x.id}"><div class="gt"><b>${esc(accName(x.id))}</b><span class="st ${i.done ? 'warn' : 'good'}">${dday(x.maturity)}</span></div>
    ${i.p === null ? '' : `<div class="meter good"><i style="width:${i.p}%"></i></div>`}
    <div class="mt"><span>세후 수령액</span><b class="num amt">${won(i.total)}</b></div>
    <small>원금 ${amt(i.principal)} · 이자 ${amt(i.interest)} − 세금 ${amt(i.tax)}<br>만기 ${x.maturity} · 연 ${x.rate}% ${x.comp === 'm' ? '월복리' : '단리'}${i.M ? ` · 월 ${amt(i.M)} 납입` : ''}${x.start ? '' : ' · 가입일을 넣으면 더 정확해요'}</small></div>`).join('');
  return `<div class="card"><h2>예·적금 만기 계산</h2>${live.length > 1 ? `<p class="trs">모두 만기까지 유지하면 ${amt(sum('total'))} · 세후 이자 ${amt(sum('interest') - sum('tax'))}</p>` : ''}${rows || '<div class="empty sm">예금·적금에 금리와 만기일을 넣으면<br>만기에 받을 금액을 계산해 드려요.</div>'}
    ${L.length && miss.length ? `<p class="note">${miss.map(x => esc(accName(x.id))).join(', ')}: 금리와 만기일을 넣으면 함께 계산돼요.</p>` : ''}
    <p class="note">예상 금액이에요. 은행의 일할 계산이나 우대금리에 따라 조금 다를 수 있어요.</p></div>`;
}
/* ───────── 자동이체 ───────── */
// S.transfers: {id,from,to,amount,day,end:'YYYY-MM'|'',on,next:'YYYY-MM-DD'}  from/to: 계좌id 또는 'ext'(앱 밖)
// S.tlog: 반영 내역 {id,date,from,to,amount}
function dstr(d) { return ymOf(d) + '-' + String(d.getDate()).padStart(2, '0'); }
function nextDate(day, after) { // after 다음에 오는 이체일. 짧은 달은 말일로 맞춤
  let [y, m] = after.split('-').map(Number);
  for (; ; m++) { const last = new Date(y, m, 0).getDate(), s = dstr(new Date(y, m - 1, Math.min(day, last))); if (s > after) return s; }
}
// 고치거나 다시 켠 이체의 다음 날짜. 이번 달에 이미 이체했다면 다음 달부터라서 같은 달에 두 번 빠지지 않음
const nextFor = (day, t) => { const d = dstr(new Date()), m = d.slice(0, 7); return nextDate(day, t && t.last && t.last.slice(0, 7) === m ? m + '-31' : d); };
const ini = x => [...(x.bank || x.name || '?')][0]; // 이모지도 깨지지 않게 첫 글자만
const accOf = id => S.accounts.find(x => x.id === id);
const accName = id => { const x = accOf(id); return id === 'ext' ? '앱 밖' : x ? (`${x.bank} ${x.name}`).trim() : '삭제된 계좌'; };
const dayT = d => d >= 31 ? '말일' : d + '일';
const mdT = s => `${+s.slice(5, 7)}월 ${+s.slice(8)}일`;
const trEnded = t => !!t.end && t.next.slice(0, 7) > t.end;
const isInv = x => ['invest', 'pension'].includes(x.kind);
// 잔액과 ym 이후의 월별 기록을 함께 옮김. 투자 원금을 적어 두었거나 0원에서 시작한 투자 계좌는 입출금이 수익·손실로 보이지 않게 원금도 조정하고 그 변화량을 돌려줌
function moveMoney(id, d, ym, dc) {
  const x = accOf(id); if (!x) return 0;
  const before = x.balance; x.hist = x.hist || {};
  if (!(ym in x.hist)) x.hist[ym] = Object.keys(x.hist).some(k => k < ym) ? balAt(x, ym) : before;
  Object.keys(x.hist).forEach(k => { if (k >= ym) x.hist[k] += d; });
  x.balance += d;
  const c = x.cost || 0; // 입금을 출금보다 먼저 되돌리면 원금이 잠시 음수가 됨. 0으로 자르면 나중에 원금이 부풀어서 그대로 두고, 화면에는 양수일 때만 씀
  if (dc === undefined) dc = !isInv(x) ? 0 : d > 0 ? (c || before === 0 ? d : 0) : c > 0 && before > 0 ? Math.max(-c, Math.round(c * d / before)) : 0;
  x.cost = c + dc;
  return dc;
}
function runTransfers() { // 지난 이체일을 날짜 순서대로 빠짐없이 반영
  const today = dstr(new Date()); let n = 0;
  for (; ;) {
    const t = S.transfers.filter(x => x.on && x.next <= today && !trEnded(x)).sort((p, q) => p.next.localeCompare(q.next))[0];
    if (!t) break;
    const cf = moveMoney(t.from, -t.amount, t.next.slice(0, 7)), ct = moveMoney(t.to, t.amount, t.next.slice(0, 7));
    S.tlog.unshift({ id: 'l' + Date.now() + '_' + n, tid: t.id, date: t.next, from: t.from, to: t.to, amount: t.amount, cf, ct });
    t.last = t.next; t.next = nextDate(t.day, t.next); n++;
  }
  if (n) { S.tlog = S.tlog.slice(0, 100); save(); }
  return n;
}
const ava = id => { const x = accOf(id); return `<i class="ava" style="background:${x ? x.color : UNALLOC.color}">${x ? esc(ini(x)) : '↗'}</i>`; };
function trForm() {
  const t = U.tr === 'new' ? { from: S.accounts[0].id, to: S.accounts[1] ? S.accounts[1].id : 'ext', amount: 0, day: 25, end: '' } : S.transfers.find(x => x.id === U.tr);
  if (!t) return '';
  const opt = cur => S.accounts.map(x => `<option value="${x.id}" ${x.id === cur ? 'selected' : ''}>${esc(accName(x.id))}</option>`).join('') + `<option value="ext" ${cur === 'ext' ? 'selected' : ''}>앱 밖 (월급·카드값 등)</option>`;
  return `<div class="form" style="margin-bottom:12px">
    <div class="field"><label>보내는 통장</label><select class="sel" data-tr="from">${opt(t.from)}</select></div>
    <div class="field"><label>받는 통장</label><select class="sel" data-tr="to">${opt(t.to)}</select></div>
    <div class="field"><label>매달 금액</label><input inputmode="numeric" data-money data-tr="amount" value="${t.amount ? t.amount.toLocaleString('ko-KR') : ''}" placeholder="0"><u>원</u></div>
    <div class="field"><label>이체일</label><select class="sel" data-tr="day">${Array.from({ length: 31 }, (_, i) => `<option value="${i + 1}" ${i + 1 === t.day ? 'selected' : ''}>매달 ${dayT(i + 1)}</option>`).join('')}</select></div>
    <div class="field"><label>마지막 달 (선택)</label><input type="month" data-tr="end" value="${t.end || ''}"></div>
    <div class="row"><button class="btn" data-act="savetr">저장</button><button class="btn ghost" data-act="canceltr">취소</button>${U.tr === 'new' ? '' : '<button class="btn danger" data-act="deltr">삭제</button>'}</div></div>`;
}
function trCard() {
  const T = [...S.transfers].sort((p, q) => p.next.localeCompare(q.next)), live = T.filter(t => t.on && !trEnded(t));
  const rows = T.map(t => {
    const src = accOf(t.from), end = trEnded(t), low = t.on && !end && src && src.balance < t.amount;
    return `<div class="tr ${t.on && !end ? '' : 'off'}"><div class="trb" role="button" tabindex="0" data-act="edittr" data-v="${t.id}">
      <div class="trf">${ava(t.from)}<div class="trl"><b class="num amt">${won(t.amount)}</b><span></span></div>${ava(t.to)}</div>
      <p>${esc(accName(t.from))} → ${esc(accName(t.to))}</p>
      <small>매달 ${dayT(t.day)} · ${end ? '종료됨' : t.on ? `다음 ${mdT(t.next)}` : '멈춤'}${t.end && !end ? ` · ${ymLabel(t.end)}까지` : ''}</small>${low ? '<span class="st warn">! 잔액 부족</span>' : ''}</div>
      <button class="tg" role="switch" aria-checked="${!!t.on}" aria-label="자동이체 켜기/끄기" data-act="togtr" data-v="${t.id}"><i></i></button></div>`;
  }).join('');
  const log = S.tlog.length ? `<details class="tbl"><summary>최근 반영 내역</summary>${S.tlog.slice(0, 12).map(l => `<div class="tlog"><span>${mdT(l.date)}</span><div>${esc(accName(l.from))} → ${esc(accName(l.to))}<br><b class="num amt">${won(l.amount)}</b></div><button class="link" data-act="undotr" data-v="${l.id}">되돌리기</button></div>`).join('')}</details>` : '';
  return `<div class="card"><div class="ch"><h2>자동이체</h2>${U.tr || !S.accounts.length ? '' : '<button class="link" data-act="newtr">+ 이체 추가</button>'}</div>
    ${U.tr ? trForm() : ''}${live.length ? `<p class="trs">매달 ${live.length}건 · 총 ${amt(live.reduce((s, t) => s + t.amount, 0))}</p>` : ''}${rows || (U.tr ? '' : `<div class="empty sm">${S.accounts.length ? '매달 통장에서 통장으로 옮기는 금액을 정해 두면<br>이체일에 잔액이 자동으로 바뀌어요.' : '계좌를 먼저 추가하면 자동이체를 정할 수 있어요.'}</div>`)}${log}
    <p class="note">앱 안의 잔액만 바뀌고, 실제 은행 이체는 일어나지 않아요.</p></div>`;
}

function viewAcct() {
  const A = S.accounts, tot = A.reduce((s, x) => s + x.balance, 0), ym = ymOf(now);
  const sumK = ks => A.filter(x => ks.includes(x.kind)).reduce((s, x) => s + x.balance, 0);
  const inv = A.filter(x => x.cost > 0 && isInv(x)), cost = inv.reduce((s, x) => s + x.cost, 0), val = inv.reduce((s, x) => s + x.balance, 0);
  let main;
  if (!A.length) main = '<div class="empty">아직 등록한 계좌가 없어요.<br>위의 ‘+ 계좌 추가’&#8288;로 통장과 적금을 등록해 보세요.</div>';
  else if (U.aview === 'kind') main = pieChart(KINDS.map(k => ({ name: k[1], color: k[2], value: sumK([k[0]]) })), '총 잔액', short(tot));
  else if (U.aview === 'bank') {
    const m = {}; A.forEach(x => m[x.bank || '기타'] = (m[x.bank || '기타'] || 0) + x.balance);
    let e = Object.entries(m); // 색은 6개까지만: 나머지는 '그 외'로 묶음
    if (e.length > 6) { const keep = [...e].sort((p, q) => q[1] - p[1]).slice(0, 5).map(p => p[0]); e = [...e.filter(p => keep.includes(p[0])), ['그 외', e.filter(p => !keep.includes(p[0])).reduce((s, p) => s + p[1], 0)]]; }
    main = pieChart(e.map(([n, v], i) => ({ name: n, color: n === '그 외' ? UNALLOC.color : PAL[i], value: v })), '총 잔액', short(tot));
  } else if (U.aview === 'acct') main = barChart(A.map(x => ({ name: x.name || x.bank, color: x.color, value: x.balance })));
  else {
    const n = U.mRange || 12, list = []; for (let i = n - 1; i >= 0; i--) list.push(shiftYm(ym, -i));
    const same = list.every(k => k.slice(0, 4) === list[0].slice(0, 4));
    main = rangeChips(true) + seriesChart(list.map(k => same ? (+k.slice(5)) + '월' : k.slice(2).replace('-', '.')),
      KINDS.map(k => ({ name: k[1], color: k[2], values: list.map(m => A.filter(x => x.kind === k[0]).reduce((s, x) => s + balAt(x, m), 0)) })).filter(s => s.values.some(v => v)), 'stack');
  }
  const list = [...A].sort((p, q) => q.balance - p.balance).map(x => {
    const k = kindOf(x.kind), gain = x.cost > 0 && isInv(x) ? x.balance - x.cost : null, bits = [x.rate ? `연 ${x.rate}%` : '', x.monthly ? `월 ${amt(x.monthly)}` : '', x.maturity ? `만기 ${x.maturity} (${dday(x.maturity)})` : '', esc(x.memo || '')].filter(Boolean).join(' · ');
    return `<div class="acc" role="button" tabindex="0" data-act="edit" data-v="${x.id}"><i style="background:${x.color}">${esc(ini(x))}</i><div class="ai"><b>${x.bank ? esc(x.bank) + ` <span style="font-weight:500">${esc(x.name)}</span>` : esc(x.name)}</b><small>${k[1]}${bits ? ' · ' + bits : ''}</small></div><div class="num ab"><span class="amt">${won(x.balance)}</span><small>${gain === null ? part(x.balance, tot) : `<span class="${gain >= 0 ? 'up' : 'down'}">${gain >= 0 ? '▲' : '▼'} ${pctS(Math.abs(gain) / x.cost * 100)}</span>`}</small></div></div>`;
  }).join('');
  return `
  ${hero('내 계좌 총 잔액', tot, `계좌 ${A.length}개 · 월 납입 ${amt(A.reduce((s, x) => s + (x.monthly || 0), 0))}${cost ? ` · 투자 수익 <b class="${val >= cost ? 'up' : 'down'}">${val >= cost ? '▲' : '▼'} <span class="amt">${short(Math.abs(val - cost))}</span> (${pctS(Math.abs(val - cost) / cost * 100)})</b>` : ''}`)}
  <div class="kpis">
    ${kpi('wait', '입출금·현금', sumK(['checking', 'cash']), part(sumK(['checking', 'cash']), tot))}
    ${kpi('bank', '예금·적금', sumK(['deposit', 'saving']), part(sumK(['deposit', 'saving']), tot))}
    ${kpi('save', '주식·투자', sumK(['invest']), part(sumK(['invest']), tot))}
    ${kpi('target', '연금·기타', sumK(['pension', 'etc']), part(sumK(['pension', 'etc']), tot))}
  </div>
  ${U.edit ? accForm() : '<div class="row" style="margin-bottom:14px"><button class="btn" data-act="newacc">+ 계좌 추가</button></div>'}
  ${trCard()}
  ${matCard()}
  <div class="card"><h2>계좌 그래프</h2>${chips([['kind', '종류별'], ['bank', '은행별'], ['acct', '계좌별'], ['trend', '추이']], U.aview, 'aview')}<div class="chart">${main}</div></div>
  <div class="card"><h2>내 계좌 목록 · 눌러서 수정</h2>${list || '<div class="empty">계좌가 없어요.</div>'}</div>`;
}
const RANGES = { month: [[3, '3개월'], [6, '6개월'], [12, '12개월'], [24, '24개월'], [0, '전체']], year: [[3, '3년'], [5, '5년'], [10, '10년'], [0, '전체']] };
const rangeChips = isM => `<div class="chips" style="margin-bottom:0"><span style="align-self:center;font-size:12px;color:var(--mut);padding-right:4px;white-space:nowrap">기간</span>${RANGES[isM ? 'month' : 'year'].map(([k, n]) => `<button data-act="range" data-v="${k}" class="${(isM ? U.mRange : U.yRange) === k ? 'on' : ''}">${n}</button>`).join('')}</div>`;
const SKY = `<svg class="sky" viewBox="0 0 1000 64" preserveAspectRatio="xMinYMax slice" aria-hidden="true"><g class="bd"><rect x="0" y="37" width="23" height="27"/><rect x="26" y="44" width="19" height="20"/><rect x="48" y="41" width="19" height="23"/><rect x="70" y="43" width="31" height="21"/><rect x="104" y="11" width="23" height="53"/><rect x="130" y="27" width="31" height="37"/><rect x="164" y="8" width="23" height="56"/><rect x="190" y="43" width="27" height="21"/><rect x="220" y="38" width="23" height="26"/><rect x="246" y="37" width="19" height="27"/><rect x="268" y="35" width="31" height="29"/><rect x="302" y="21" width="31" height="43"/><rect x="336" y="37" width="27" height="27"/><rect x="366" y="41" width="23" height="23"/><rect x="392" y="13" width="19" height="51"/><rect x="414" y="32" width="23" height="32"/><rect x="440" y="34" width="19" height="30"/><rect x="462" y="24" width="31" height="40"/><rect x="496" y="22" width="15" height="42"/><rect x="514" y="17" width="27" height="47"/><rect x="544" y="34" width="27" height="30"/><rect x="574" y="13" width="31" height="51"/><rect x="608" y="34" width="19" height="30"/><rect x="630" y="26" width="27" height="38"/><rect x="660" y="21" width="15" height="43"/><rect x="678" y="37" width="23" height="27"/><rect x="704" y="32" width="19" height="32"/><rect x="726" y="45" width="23" height="19"/><rect x="752" y="25" width="27" height="39"/><rect x="782" y="37" width="27" height="27"/><rect x="812" y="45" width="23" height="19"/><rect x="838" y="42" width="19" height="22"/><rect x="860" y="29" width="27" height="35"/><rect x="890" y="29" width="19" height="35"/><rect x="912" y="14" width="19" height="50"/><rect x="934" y="25" width="19" height="39"/><rect x="956" y="19" width="23" height="45"/><rect x="982" y="44" width="19" height="20"/></g><path class="wn" d="M10 43h2.5v3h-2.5zM4 51h2.5v3h-2.5zM30 50h2.5v3h-2.5zM58 47h2.5v3h-2.5zM92 49h2.5v3h-2.5zM80 57h2.5v3h-2.5zM86 57h2.5v3h-2.5zM92 57h2.5v3h-2.5zM114 17h2.5v3h-2.5zM108 33h2.5v3h-2.5zM114 33h2.5v3h-2.5zM120 33h2.5v3h-2.5zM120 41h2.5v3h-2.5zM120 49h2.5v3h-2.5zM120 57h2.5v3h-2.5zM152 33h2.5v3h-2.5zM140 41h2.5v3h-2.5zM134 49h2.5v3h-2.5zM146 49h2.5v3h-2.5zM152 57h2.5v3h-2.5zM180 14h2.5v3h-2.5zM168 22h2.5v3h-2.5zM174 22h2.5v3h-2.5zM168 30h2.5v3h-2.5zM180 30h2.5v3h-2.5zM194 49h2.5v3h-2.5zM200 49h2.5v3h-2.5zM206 57h2.5v3h-2.5zM236 44h2.5v3h-2.5zM250 43h2.5v3h-2.5zM256 43h2.5v3h-2.5zM256 51h2.5v3h-2.5zM272 41h2.5v3h-2.5zM278 41h2.5v3h-2.5zM284 57h2.5v3h-2.5zM306 35h2.5v3h-2.5zM324 35h2.5v3h-2.5zM312 43h2.5v3h-2.5zM318 51h2.5v3h-2.5zM324 51h2.5v3h-2.5zM340 51h2.5v3h-2.5zM370 47h2.5v3h-2.5zM396 35h2.5v3h-2.5zM396 43h2.5v3h-2.5zM418 46h2.5v3h-2.5zM444 48h2.5v3h-2.5zM450 48h2.5v3h-2.5zM444 56h2.5v3h-2.5zM450 56h2.5v3h-2.5zM472 38h2.5v3h-2.5zM478 38h2.5v3h-2.5zM484 38h2.5v3h-2.5zM466 46h2.5v3h-2.5zM484 54h2.5v3h-2.5zM506 36h2.5v3h-2.5zM536 23h2.5v3h-2.5zM518 31h2.5v3h-2.5zM524 31h2.5v3h-2.5zM518 39h2.5v3h-2.5zM530 47h2.5v3h-2.5zM536 47h2.5v3h-2.5zM554 40h2.5v3h-2.5zM560 40h2.5v3h-2.5zM566 40h2.5v3h-2.5zM548 48h2.5v3h-2.5zM560 48h2.5v3h-2.5zM548 56h2.5v3h-2.5zM584 27h2.5v3h-2.5zM596 27h2.5v3h-2.5zM578 35h2.5v3h-2.5zM590 35h2.5v3h-2.5zM590 51h2.5v3h-2.5zM612 40h2.5v3h-2.5zM652 48h2.5v3h-2.5zM652 56h2.5v3h-2.5zM670 27h2.5v3h-2.5zM664 35h2.5v3h-2.5zM670 35h2.5v3h-2.5zM670 51h2.5v3h-2.5zM682 43h2.5v3h-2.5zM688 43h2.5v3h-2.5zM688 51h2.5v3h-2.5zM708 38h2.5v3h-2.5zM708 54h2.5v3h-2.5zM714 54h2.5v3h-2.5zM762 31h2.5v3h-2.5zM774 31h2.5v3h-2.5zM762 39h2.5v3h-2.5zM774 39h2.5v3h-2.5zM756 47h2.5v3h-2.5zM768 47h2.5v3h-2.5zM786 51h2.5v3h-2.5zM798 51h2.5v3h-2.5zM828 51h2.5v3h-2.5zM842 48h2.5v3h-2.5zM848 48h2.5v3h-2.5zM842 56h2.5v3h-2.5zM870 35h2.5v3h-2.5zM870 43h2.5v3h-2.5zM876 43h2.5v3h-2.5zM876 51h2.5v3h-2.5zM900 35h2.5v3h-2.5zM894 43h2.5v3h-2.5zM900 43h2.5v3h-2.5zM916 28h2.5v3h-2.5zM938 31h2.5v3h-2.5zM944 39h2.5v3h-2.5zM944 55h2.5v3h-2.5zM960 25h2.5v3h-2.5zM966 25h2.5v3h-2.5zM972 33h2.5v3h-2.5zM960 41h2.5v3h-2.5zM966 41h2.5v3h-2.5zM960 49h2.5v3h-2.5zM972 49h2.5v3h-2.5zM992 50h2.5v3h-2.5z"/></svg>`;
const shiftYm = (ym, d) => { const [y, m] = ym.split('-').map(Number); return ymOf(new Date(y, m - 1 + d, 1)); };
const ymLabel = ym => ym.replace('-', '년 ') + '월';

function viewDash() {
  const year = +U.ym.slice(0, 4), isM = U.period === 'month';
  const keys = isM ? [U.ym] : keysOfYear(year);
  const a = agg(keys);
  // 연도 비교는 두 해 모두 기록한 달끼리만 비교 (작년에 몇 달만 썼으면 올해도 그 달만)
  const both = isM ? [] : keys.filter(k => hasNum(k) && hasNum(shiftYm(k, -12))), cmp = isM ? a : agg(both);
  const p0 = agg(isM ? [shiftYm(U.ym, -1)] : both.map(k => shiftYm(k, -12))), pv = p0.income || p0.used ? p0 : null, vs = isM ? '전월과' : '전년과';
  let main;
  if (!a.income && !a.used) main = `<div class="empty">아직 입력된 데이터가 없어요.<br>‘입력’ 탭에서 월급과 항목별 금액을 넣어보세요.</div>`;
  else if (U.chart === 'bar') main = barChart(items(a).filter(i => i.value !== 0 || i.id !== '_un'));
  else if (U.chart === 'pie') main = pieChart(items(a), isM ? '월급 사용' : '연간 수입', short(a.income));
  else {
    let labels, perKeys;
    if (isM) {
      const n = U.mRange, list = [];
      if (n) for (let i = n - 1; i >= 0; i--) list.push(shiftYm(U.ym, -i));
      else for (let ks = allKeys().filter(hasNum), k = ks[0] && ks[0] < U.ym ? ks[0] : shiftYm(U.ym, -5); k <= U.ym; k = shiftYm(k, 1)) list.push(k);
      const sameYear = list.every(k => k.slice(0, 4) === list[0].slice(0, 4));
      labels = list.map(k => sameYear ? (+k.slice(5)) + '월' : k.slice(2).replace('-', '.')); perKeys = list.map(k => [k]);
    } else {
      const n = U.yRange, ys = allKeys().filter(hasNum).map(k => +k.slice(0, 4));
      const y0 = n ? year - n + 1 : Math.min(...ys, year - 2);
      const yrs = Array.from({ length: year - y0 + 1 }, (_, i) => y0 + i);
      labels = yrs.map(y => y + ''); perKeys = yrs.map(y => keysOfYear(y));
    }
    const per = perKeys.map(agg);
    const series = [...S.categories.map(c => ({ name: c.name, color: c.color, values: per.map(p => p.by[c.id]) })),
      { name: UNALLOC.name, color: UNALLOC.color, values: per.map(p => p.unalloc) }];
    if (U.chart === 'line') series.push({ name: '수입', color: txtColor(), values: per.map(p => p.income) });
    main = seriesChart(labels, series, U.chart);
  }
  const list = items(a).filter(i => i.id !== '_un' || i.value !== 0);
  const rows = list.map(i => `<tr>
    <td><span class="lg"><i style="background:${i.color}"></i>${esc(i.name)}</span></td>
    <td class="num amt">${won(i.value)}</td><td class="num">${part(i.value, a.income)}</td>
    ${pv ? `<td class="num">${i.id === '_un' ? '' : delta(cmp.by[i.id], pv.by[i.id], i.type === 'asset', '')}</td>` : ''}</tr>`).join('');
  const net = netNow(), ad = byAcct() && acctDiff(shiftYm(ymOf(now), -1)), mv = byAcct() ? (ad ? ad.diff : 0) : agg([ymOf(now)]).assets;
  const mvT = byAcct() ? `계좌 ${S.accounts.length}개 잔액 합계` + (mv ? ' · ' : '') : mv ? '' : '이번 달 저축을 입력하면 변화가 보여요';
  const d = (k, up) => pv ? ' ' + delta(cmp[k], pv[k], up, vs) : '';
  return `
  ${hero('총 자산', net, mvT + (mv ? `이번 달 <b class="${mv > 0 ? 'up' : 'down'}">${mv > 0 ? '▲' : '▼'} <span class="amt">${short(Math.abs(mv))}</span></b>` : ''))}
  <button class="qk" data-act="golog">${icon('plus', 20)}<span><b>지출 적기</b><small>오늘 쓴 돈 ${amt(logDay(dstr(now)))}</small></span><i>›</i></button>
  ${isM ? yearBanner() : ''}
  <div class="bar">${seg([['month', '월별'], ['year', '연도별']], U.period, 'period')}
    <div class="stepper"><button data-act="step" data-v="-1" aria-label="이전">‹</button><span>${isM ? ymLabel(U.ym) : year + '년'}</span><button data-act="step" data-v="1" aria-label="다음">›</button></div></div>
  <div class="kpis">
    ${kpi('in', '수입', a.income, (isM ? '월급 + 기타' : '연간 합계') + d('income', true))}
    ${kpi('save', '저축·투자', a.assets, ofInc('저축률', a.assets, a.income) + d('assets', true))}
    ${kpi('out', '지출', a.spent, ofInc('수입의', a.spent, a.income) + d('spent', false))}
    ${kpi('wait', '미배정 잔액', a.unalloc, a.unalloc < 0 ? '수입보다 많이 배정됨' : '쓰임을 정해 보세요', a.unalloc < 0 ? 'down' : '')}
  </div>
  ${isM ? insights(a, pv) + (U.ym === ymOf(now) ? upcomingCard() : '') : reportBtn(year, '모은 돈, 많이 쓴 항목, 자산 변화를 한 장으로')}
  <div class="card"><h2>${isM ? '월급이 간 곳' : '한 해 월급이 간 곳'}</h2>${chips(CHARTS, U.chart, 'chart')}${['line', 'stack', 'area'].includes(U.chart) ? rangeChips(isM) : ''}<div class="chart">${main}</div></div>
  ${isM ? budgetCard(a) : ''}
  <div class="card"><h2>항목별 수치</h2><table><tr><th>항목</th><th>금액</th><th>비중</th>${pv ? `<th>${isM ? '전월 대비' : '전년 대비'}</th>` : ''}</tr>${rows}</table>${pv && !isM && both.length < keys.filter(hasNum).length ? `<p class="note">전년 대비는 두 해 모두 기록한 ${both.map(k => +k.slice(5)).join('·')}월만 비교했어요.</p>` : ''}</div>
  ${S.goals.length && !U.goal ? `<div class="card"><h2>목표</h2>${S.goals.slice(0, 2).map(goalCard).join('')}</div>` : ''}`;
}

const NEG = '<button class="neg" data-act="neg" aria-label="마이너스 전환">±</button>';
function viewInput() {
  const m = mget(U.inYm);
  const fields = S.categories.map(c => `<div class="field"><label><i style="background:${c.color}"></i><span class="nm">${esc(c.name)}</span><small style="color:var(--mut)">${c.type === 'asset' ? '자산' : '지출'}</small></label>${c.type === 'asset' ? NEG : ''}
    <input inputmode="numeric" data-in="${c.id}" value="${m.amounts[c.id] ? m.amounts[c.id].toLocaleString('ko-KR') : ''}" placeholder="0"><u>원</u></div>${logRow(c.id)}${subSum(c.id, U.inYm) ? `<button class="link fx" data-act="fillsub" data-v="${c.id}" hidden>${logSum(c.id, U.inYm) ? '목록과 기록' : '목록'} 합계 ${amt(autoSum(c.id, U.inYm))} 넣기</button>` : ''}`).join('');
  return `
  <div class="bar"><h1 style="font-size:20px">월별 입력</h1>
    <div class="stepper"><button data-act="instep" data-v="-1" aria-label="이전 달">‹</button><span>${ymLabel(U.inYm)}</span><button data-act="instep" data-v="1" aria-label="다음 달">›</button></div></div>
  ${inSeg()}
  <div class="card"><div class="form">
    <div class="field"><label>월급</label><input inputmode="numeric" data-in="salary" value="${m.salary ? m.salary.toLocaleString('ko-KR') : ''}" placeholder="0"><u>원</u></div>
    <div class="field"><label>기타 수입 <small style="color:var(--mut)">상여·부수입</small></label><input inputmode="numeric" data-in="other" value="${m.other ? m.other.toLocaleString('ko-KR') : ''}" placeholder="0"><u>원</u></div>
  </div></div>
  <div class="card"><h2>이 달의 쓰임 (자산 항목은 ±로 마이너스를 넣으면 인출·손실)</h2><div class="form">${fields}</div>
    <div id="iflow" style="margin-top:14px"></div><div class="remain"><span>미배정 잔액</span><span class="num" id="remain"></span></div>
    <div class="row" style="margin-top:12px"><button class="btn ghost" data-act="copyprev">전월 값 복사</button><button class="btn ghost" data-act="clearmonth">이 달 비우기</button></div></div>
  ${subCard()}
  <div class="card"><h2>메모</h2><textarea class="txt" id="memo" aria-label="메모" rows="2" placeholder="예) 상여금 받음, 이사 비용">${esc(m.memo || '')}</textarea></div>`;
}
function updateRemain() {
  const a = agg([U.inYm]), el = $('#remain'); if (!el) return;
  $('#iflow').innerHTML = flowBar(items(a));
  el.textContent = won(a.unalloc); el.className = 'num ' + (a.unalloc < 0 ? 'down' : 'up');
  document.querySelectorAll('[data-act=fillsub]').forEach(b => { const v = mget(U.inYm).amounts[b.dataset.v] || 0; b.hidden = v === autoSum(b.dataset.v, U.inYm) || (!!v && U.inYm < ymOf(now)); });
}

/* ───────── 연간 한도 (임직원 할인·연금·ISA·직접 추가) ───────── */
const capList = () => [['perk', '임직원 할인'], ...S.caps.map(c => [c.id, esc(c.name)])];
// 임직원 할인과 나머지 한도를 같은 모양으로 다룸. box는 실제로 저장되는 자리
function capGet(id = U.cap) {
  const c = id !== 'perk' && S.caps.find(x => x.id === id);
  if (!c) return { id: 'perk', name: '임직원 할인', kind: 'use', limit: S.perk.limit, months: S.perk.months, box: S.perk, parts: SHOPS.map(([id, name, color]) => ({ id, name, color, max: 0 })) };
  return { ...c, box: c, parts: c.parts.map((p, j) => ({ ...p, color: SHOPS[j][2] })) };
}
const CAP_W = {
  use: { chart: '한도 사용', used: '사용한 금액', rest: '남은 한도', past: '쓰지 않은 한도', avg: '남은 달에 한 달 평균 쓸 수 있는 금액', full: '한도를 모두 썼어요', tab: '월별 사용 금액 (원)', cell: '사용 금액' },
  pay: { chart: '한도 채움', used: '넣은 금액', rest: '더 넣을 수 있는 금액', past: '채우지 않은 한도', avg: '남은 달에 한 달 평균 넣을 수 있는 금액', full: '한도를 모두 채웠어요', tab: '월별 넣은 금액 (원)', cell: '넣은 금액' } };
// 남은 달: 이번 달부터 12월까지 가운데 아직 금액을 적지 않은 달. 지난달의 빈칸은 0원으로 봄
function perkInfo(y, c = capGet()) {
  const ks = keysOfYear(y), P = c.months, cur = ymOf(new Date()), limit = c.limit;
  const by = c.parts.map(p => ks.reduce((a, k) => a + ((P[k] || {})[p.id] || 0), 0)), eff = by.map((v, j) => c.parts[j].max ? Math.min(v, c.parts[j].max) : v);
  const used = eff.reduce((a, b) => a + b, 0), left = ks.filter(k => k >= cur && !P[k]).map(k => +k.slice(5)), rest = limit - used;
  return { ks, by, eff, used, limit, rest, left, past: ks[11] < cur, p: limit > 0 ? used / limit * 100 : 0, avg: left.length ? Math.floor(Math.max(0, rest) / left.length) : null };
}
const pkSum = (k, c = capGet()) => { const m = c.months[k]; return m ? c.parts.reduce((a, p) => a + (m[p.id] || 0), 0) : 0; };
function perkOut() {
  const c = capGet(), T = CAP_W[c.kind], i = perkInfo(U.pYear, c), L = i.left, n = L.length, over = i.rest < 0;
  const list = c.parts.map((p, j) => ({ name: p.name, color: p.color, value: i.eff[j] })); if (i.rest > 0) list.push({ name: '남은 한도', color: 'var(--rest)', value: i.rest });
  const span = n === 1 ? `${L[0]}월` : L[n - 1] - L[0] === n - 1 ? `${L[0]}월~${L[n - 1]}월` : L.map(m => m + '월').join(', ');
  const tile = i.past ? '' : `<div class="hi" style="grid-column:1/-1"><small>${T.avg}</small><b class="num amt" id="pkavg">${n ? won(i.avg) : '-'}</b><em>${!n ? '12월까지 모두 입력했어요' : i.rest <= 0 ? T.full : `${span} · ${n}개월로 나눈 금액`}</em></div>`;
  const cut = c.parts.map((p, j) => i.by[j] > i.eff[j] ? `<p class="note">${esc(p.name)}: ${amt(p.max)}까지만 인정돼서, 넘은 ${amt(i.by[j] - i.eff[j])}은 위 계산에서 뺐어요.</p>` : '').join('');
  return `<div class="chart">${pieChart(list, T.chart, Math.floor(i.p + 1e-9) + '%')}</div>
    <div class="pj" style="margin:16px 0 0;grid-template-columns:repeat(auto-fit,minmax(max(130px,40%),1fr))"><div><small>${T.used}</small><b class="num amt">${won(i.used)}</b><em>한도 ${amt(i.limit)}</em></div>
    <div><small>${over ? '한도 초과' : i.past ? T.past : T.rest}</small><b class="num amt ${over ? 'down' : ''}">${won(Math.abs(i.rest))}</b><em>${over ? '한도를 넘었어요' : pctS(100 - Math.min(100, i.p)) + ' 남음'}</em></div>${tile}</div>${cut}`;
}
function capForm() {
  const c = U.capf === 'new' ? { name: '', kind: 'use', limit: 0, parts: [{ name: '', max: 0 }] } : S.caps.find(x => x.id === U.capf); if (!c) return '';
  const [a, b = { name: '', max: 0 }] = c.parts, fm = v => v ? v.toLocaleString('ko-KR') : '', f = (l, k, v, ph, m) => `<div class="field"><label>${l}</label><input ${m ? 'inputmode="numeric" data-money ' : ''}data-cap="${k}" value="${esc(v)}" placeholder="${ph}">${m ? '<u>원</u>' : ''}</div>`;
  return `<div class="card"><h2>${U.capf === 'new' ? '한도 추가' : '한도 수정'}</h2><div class="form">
    ${f('이름', 'name', c.name, '예) 복지포인트')}
    <div class="field"><label>종류</label><select class="sel" data-cap="kind"><option value="use" ${c.kind === 'use' ? 'selected' : ''}>쓰는 한도 (할인·포인트)</option><option value="pay" ${c.kind === 'pay' ? 'selected' : ''}>넣는 한도 (저축·납입)</option></select></div>
    ${f('1년 한도', 'limit', fm(c.limit), '0', 1)}${f('항목 1', 'n1', a.name, '예) 온라인몰')}${f('항목 1만의 한도 (선택)', 'm1', fm(a.max), '없음', 1)}${f('항목 2 (선택)', 'n2', b.name, '없음')}${f('항목 2만의 한도 (선택)', 'm2', fm(b.max), '없음', 1)}
  </div><div class="row" style="margin-top:12px"><button class="btn" data-act="savecap">저장</button><button class="btn ghost" data-act="cancelcap">취소</button>${U.capf === 'new' ? '' : '<button class="btn danger" data-act="delcap">삭제</button>'}</div></div>`;
}
function viewPerk() {
  const y = U.pYear, c = capGet(), T = CAP_W[c.kind], i = perkInfo(y, c), cur = ymOf(new Date());
  const rows = i.ks.map(k => { const m = +k.slice(5), v = c.months[k] || {}; return `<div class="pk ${k === cur ? 'now' : ''}"><span>${m}월</span>${c.parts.map(p => `<input class="txt" inputmode="numeric" data-pk="${k}" data-shop="${p.id}" aria-label="${m}월 ${esc(p.name)}" value="${v[p.id] === undefined ? '' : v[p.id].toLocaleString('ko-KR')}" placeholder="-">`).join('')}<b class="num amt" data-pks="${k}">${short(pkSum(k, c))}</b></div>`; }).join('');
  return `
  <div class="bar"><h1 style="font-size:20px">연간 한도</h1>
    <div class="stepper"><button data-act="pkyear" data-v="-1" aria-label="이전 해">‹</button><span>${y}년</span><button data-act="pkyear" data-v="1" aria-label="다음 해">›</button></div></div>
  <div class="chips caps">${capList().map(([k, n]) => `<button data-act="cap" data-v="${k}" class="${k === c.id && U.capf !== 'new' ? 'on' : ''}">${n}</button>`).join('')}<button data-act="newcap">+ 추가</button></div>
  ${U.capf ? capForm() : ''}
  <div class="card"><h2>1월~12월 ${T.chart}</h2><div id="perkout">${perkOut()}</div></div>
  <div class="card"><h2>${T.tab}</h2>
    <div class="pks ${c.parts.length < 2 ? 'one' : ''}"><div class="pk hd"><span></span>${c.parts.map(p => `<span><i style="background:${p.color}"></i>${esc(p.name)}</span>`).join('')}<b>합계</b></div>${rows}
    <div class="pk ft"><span>합계</span>${c.parts.map((p, j) => `<b class="num amt" data-pkt="${p.id}">${i.by[j].toLocaleString('ko-KR')}</b>`).join('')}<b class="num amt" data-pkt="all">${short(i.by.reduce((a, b) => a + b, 0))}</b></div></div>
    <p class="note">이번 달은 ${T.cell}을 적기 전까지 남은 달로 계산해요. 여기 적은 금액은 총 자산이나 월별 지출에 더해지지 않아요.</p></div>
  <div class="card"><div class="ch"><h2>1년 한도 (${c.parts.map(p => esc(p.name)).join(' + ')})</h2>${c.id === 'perk' || U.capf ? '' : '<button class="link" data-act="editcap">이름·항목 수정</button>'}</div>
    <div class="field"><label>한도</label><input inputmode="numeric" id="pklimit" value="${c.limit.toLocaleString('ko-KR')}"><u>원</u></div>${CAP_NOTE[c.id] ? `<p class="note">${CAP_NOTE[c.id]}</p>` : ''}</div>`;
}
function updatePerk(k) {
  const c = capGet(), i = perkInfo(U.pYear, c), e = document.activeElement, y0 = e.getBoundingClientRect().top; $('#perkout').innerHTML = perkOut();
  if (k) $(`[data-pks="${k}"]`).textContent = short(pkSum(k, c));
  c.parts.forEach((p, j) => { $(`[data-pkt="${p.id}"]`).textContent = i.by[j].toLocaleString('ko-KR'); }); $('[data-pkt=all]').textContent = short(i.by.reduce((a, b) => a + b, 0));
  fit(); if (isTyping()) scrollBy(0, e.getBoundingClientRect().top - y0); // 위 카드 높이가 달라져도 적는 칸은 제자리에
}

/* ───────── 고정비·구독 ───────── */
const dueIn = (x, ym) => x.on && (x.cycle === 'm' || x.mon === +ym.slice(5));
const subSum = (cat, ym) => Math.min(MAX, S.subs.reduce((s, x) => s + (x.cat === cat && dueIn(x, ym) ? x.amount : 0), 0)); // 입력 칸과 같은 한도
const subYear = () => S.subs.reduce((s, x) => s + (x.on ? x.amount * (x.cycle === 'm' ? 12 : 1) : 0), 0);
function subDates(x, from, to) { // from~to 사이의 결제일. 짧은 달은 말일
  const out = []; if (!x.on) return out;
  for (let k = from.slice(0, 7); k <= to.slice(0, 7); k = shiftYm(k, 1)) {
    if (!dueIn(x, k)) continue;
    const d = k + '-' + String(Math.min(x.day, new Date(+k.slice(0, 4), +k.slice(5), 0).getDate())).padStart(2, '0'); if (d >= from && d <= to) out.push(d);
  }
  return out;
}
function subForm() {
  const x = U.sub === 'new' ? { name: '', amount: 0, day: 1, cycle: 'm', mon: +ymOf(now).slice(5), cat: (S.categories.find(c => c.id === 'fixed' && c.type === 'expense') || S.categories.find(c => c.type === 'expense') || { id: '' }).id, on: true } : S.subs.find(y => y.id === U.sub); if (!x) return '';
  const opt = (l, cur) => l.map(([k, n]) => `<option value="${k}" ${String(k) === String(cur) ? 'selected' : ''}>${n}</option>`).join('');
  return `<div class="form" style="margin-bottom:12px">
    <div class="field"><label>이름</label><input data-sub="name" value="${esc(x.name)}" placeholder="예) 넷플릭스, 통신비"></div>
    <div class="field"><label>금액</label><input inputmode="numeric" data-money data-sub="amount" value="${x.amount ? x.amount.toLocaleString('ko-KR') : ''}" placeholder="0"><u>원</u></div>
    <div class="field"><label>결제 주기</label><select class="sel" data-sub="cycle">${opt([['m', '매달'], ['y', '1년에 한 번']], x.cycle)}</select></div>
    <div class="field" data-yr ${x.cycle === 'y' ? '' : 'hidden'}><label>결제하는 달</label><select class="sel" data-sub="mon">${opt(Array.from({ length: 12 }, (_, i) => [i + 1, i + 1 + '월']), x.mon)}</select></div>
    <div class="field"><label>결제일</label><select class="sel" data-sub="day">${opt(Array.from({ length: 31 }, (_, i) => [i + 1, dayT(i + 1)]), x.day)}</select></div>
    <div class="field"><label>항목</label><select class="sel" data-sub="cat">${opt([...S.categories.filter(c => c.type === 'expense' || c.id === x.cat).map(c => [c.id, esc(c.name)]), ['', '항목 없음']], x.cat)}</select></div>
    <div class="field"><label>상태</label><select class="sel" data-sub="on">${opt([['1', '사용 중'], ['0', '멈춤']], x.on ? '1' : '0')}</select></div>
    <div class="row"><button class="btn" data-act="savesub">저장</button><button class="btn ghost" data-act="cancelsub">취소</button>${U.sub === 'new' ? '' : '<button class="btn danger" data-act="delsub">삭제</button>'}</div></div>`;
}
function subCard() {
  const on = S.subs.filter(x => dueIn(x, U.inYm)), cn = id => { const c = S.categories.find(y => y.id === id); return c ? esc(c.name) : '항목 없음'; };
  const rows = [...S.subs].sort((a, b) => b.on - a.on || a.day - b.day || a.name.localeCompare(b.name)).map(x => `<div class="sb ${x.on ? '' : 'off'}" role="button" tabindex="0" data-act="editsub" data-v="${x.id}"><div><b>${esc(x.name)}</b><small>${x.cycle === 'm' ? '매달' : `해마다 ${x.mon}월`} ${dayT(x.day)} · ${cn(x.cat)}${x.on ? '' : ' · 멈춤'}</small></div><b class="num amt">${won(x.amount)}</b></div>`).join('');
  return `<div class="card"><div class="ch"><h2>고정비·구독 목록</h2>${U.sub ? '' : '<button class="link" data-act="newsub">+ 추가</button>'}</div>${U.sub ? subForm() : ''}
    ${S.subs.length ? `<p class="trs">${+U.inYm.slice(5)}월 ${on.length}건 · ${amt(on.reduce((s, x) => s + x.amount, 0))} / 1년 ${amt(subYear())}</p>` : ''}${rows || (U.sub ? '' : '<div class="empty sm">통신비, 보험료, 구독료를 하나씩 적어 두면<br>고정비가 자동으로 채워지고 결제일도 알려드려요.</div>')}
    ${S.subs.length ? '<p class="note">그달에 처음 금액을 적을 때 비어 있는 항목을 목록 합계로 채워요. 지난달은 바꾸지 않아요.</p>' : ''}</div>`;
}
// 목록을 고치면, 이번 달부터 목록 합계 그대로였던 칸(처음 추가할 때는 빈칸)도 새 합계로 맞춤. 직접 적은 금액은 그대로 둠
function syncSubs(fn) {
  const ks = Object.keys(S.months).filter(k => k >= ymOf(new Date()) && hasNum(k)), old = ks.map(k => S.categories.map(c => subSum(c.id, k))); let did = 0;
  fn();
  ks.forEach((k, i) => { const m = S.months[k]; S.categories.forEach((c, j) => { const nv = subSum(c.id, k); if (nv === old[i][j] || (m.amounts[c.id] || 0) - logSum(c.id, k) !== old[i][j]) return; const t = nv + logSum(c.id, k); if (t) m.amounts[c.id] = t; else delete m.amounts[c.id]; m.fx = 1; did++; }); tidyMonth(k); });
  return did;
}
const syncSub = () => { const c = $('[data-sub="cycle"]'); if (c) $('[data-yr]').hidden = c.value !== 'y'; };
// 그달에 처음 금액을 적을 때 한 번만, 비어 있는 항목을 목록 합계로 채움
function autoFill(ym, skip) {
  const m = S.months[ym]; if (!m || m.fx || ym < ymOf(new Date()) || !S.subs.length) return [];
  m.fx = 1; const did = [];
  S.categories.forEach(c => { const L = logSum(c.id, ym), v = subSum(c.id, ym) + L; if (v === L || c.id === skip || (m.amounts[c.id] || 0) !== L) return; m.amounts[c.id] = v; did.push(c.name); const el = $(`[data-in="${c.id}"]`); if (el) el.value = v.toLocaleString('ko-KR'); });
  if (did.length) toast(`${did.join(', ')} 금액을 목록 합계로 채웠어요`);
  return did;
}

/* ───────── 지출 바로 적기 ───────── */
// 기록은 S.log에 남기고, 금액은 그달 항목 합계(amounts)에 더해 둠. 합계를 직접 고치면 고친 금액이 그대로 쓰임
const logOf = ym => S.log.filter(x => x.d.startsWith(ym));
const logSum = (cat, ym) => S.log.reduce((s, x) => s + (x.c === cat && x.d.startsWith(ym) ? x.a : 0), 0);
const logDay = d => S.log.reduce((s, x) => s + (x.d === d ? x.a : 0), 0);
const autoSum = (cat, ym) => subSum(cat, ym) + logSum(cat, ym);
const catOf = id => S.categories.find(c => c.id === id);
function logAdd(cat, d, a) { // 그달 항목 합계에 더하거나(a>0) 뺌(a<0). 직접 적은 합계보다 많이 빼서 마이너스가 되지는 않게 함
  const ym = d.slice(0, 7), m = S.months[ym] || (S.months[ym] = { salary: 0, other: 0, amounts: {} }), old = m.amounts[cat] || 0, v = old + a;
  if (a < 0 && old >= 0 && v <= 0) delete m.amounts[cat]; else m.amounts[cat] = v;
  tidyMonth(ym);
}
const inSeg = () => `<div class="inseg">${seg([['input', '월별 입력'], ['log', '지출 적기']], U.view, 'inseg')}</div>`;
const logRow = id => { const n = logOf(U.inYm).filter(x => x.c === id).length; return n ? `<button class="link fx" data-act="inseg" data-v="log">바로 적은 지출 ${n}건 · ${amt(logSum(id, U.inYm))}</button>` : ''; };
// 처음 고를 항목: 이번에 고른 것 → 마지막으로 적은 항목 → 생활비 → 첫 지출 항목
const logCats = cur => S.categories.filter(c => c.type === 'expense' || c.id === cur);
function logPick() {
  const ok = id => logCats().some(c => c.id === id), last = S.log[S.log.length - 1];
  return [U.logCat, last && last.c, 'living', (logCats()[0] || {}).id].find(ok) || '';
}
function logForm() {
  const x = S.log.find(y => y.id === U.log) || { d: dstr(now), c: logPick(), a: 0, m: '' }, ed = U.log !== 'new', L = logCats(ed ? x.c : '');
  if (!L.length) return '<div class="card"><div class="empty sm">설정에서 지출 항목을 먼저 만들어 주세요.</div></div>';
  return `<div class="card"><h2>${ed ? '지출 고치기' : '얼마를 썼나요?'}</h2><div class="form">
    <div class="field big"><label>금액</label><input inputmode="numeric" data-money data-log="a" aria-label="금액" value="${x.a ? x.a.toLocaleString('ko-KR') : ''}" placeholder="0"><u>원</u></div>
    <div class="chips caps lc" role="group" aria-label="항목">${L.map(c => `<button data-act="logcat" data-v="${c.id}" class="${c.id === x.c ? 'on' : ''}" aria-pressed="${c.id === x.c}"><i style="background:${c.color}"></i>${esc(c.name)}</button>`).join('')}</div><input data-log="c" value="${x.c}" hidden>
    <div class="field"><label>메모 (선택)</label><input data-log="m" value="${esc(x.m)}" placeholder="예) 점심" maxlength="60"></div>
    <div class="field"><label>날짜</label><input type="date" data-log="d" value="${x.d}" max="${dstr(now)}"></div>
    <div class="row"><button class="btn wide" data-act="savelog">${ed ? '저장' : '적기'}</button>${ed ? '<button class="btn ghost" data-act="cancellog">취소</button><button class="btn danger" data-act="dellog">삭제</button>' : ''}</div></div></div>`;
}
const syncLog = () => { const h = $('[data-log="c"]'); if (h) document.querySelectorAll('.lc button').forEach(b => { const on = b.dataset.v === h.value; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); };
const resetLog = () => document.querySelectorAll('[data-log]').forEach(i => { i.value = i.defaultValue; });
function viewLog() {
  const ym = U.inYm, L = logOf(ym), today = dstr(now), days = [...new Set(L.map(x => x.d))].sort().reverse(), sum = l => l.reduce((s, x) => s + x.a, 0), wk = d => '일월화수목금토'[new Date(d + 'T00:00:00').getDay()];
  const row = x => { const c = catOf(x.c); return `<div class="sb ${x.id === U.log ? 'cur' : ''}" role="button" tabindex="0" data-act="editlog" data-v="${x.id}"><i class="dot" style="background:${c.color}"></i><div><b>${esc(x.m || c.name)}</b>${x.m ? `<small>${esc(c.name)}</small>` : ''}</div><b class="num amt">${won(x.a)}</b></div>`; };
  const list = days.map(d => { const l = L.filter(x => x.d === d).reverse(); return `<div class="ld"><span>${d === today ? '오늘 · ' : ''}${mdT(d)} (${wk(d)})</span>${amt(sum(l))}</div>${l.map(row).join('')}`; }).join('');
  return `
  <div class="bar"><h1 style="font-size:20px">지출 적기</h1>
    <div class="stepper"><button data-act="instep" data-v="-1" aria-label="이전 달">‹</button><span>${ymLabel(ym)}</span><button data-act="instep" data-v="1" aria-label="다음 달">›</button></div></div>
  ${inSeg()}
  ${logForm()}
  <div class="card"><div class="ch"><h2>${+ym.slice(5)}월에 적은 지출</h2>${S.log.length ? '<button class="link" data-act="logcsv">엑셀로 내보내기</button>' : ''}</div>
    ${L.length ? `<p class="trs">${L.length}건 · ${amt(sum(L))}</p>${list}` : '<div class="empty sm">이 달에 적은 지출이 없어요.</div>'}
    <p class="note">적은 금액은 그달 항목 합계에 바로 더해져요. 합계를 ‘월별 입력’에서 직접 고치면 고친 금액이 그대로 쓰여요.</p></div>`;
}
function logCsv() { return csvOf([['날짜', '항목', '금액', '메모'], ...[...S.log].sort((a, b) => a.d.localeCompare(b.d)).map(x => [x.d, catOf(x.c).name, x.a, x.m])]); }

/* ───────── 다가오는 일정 ───────── */
const EV = { mat: '만기', tr: '자동이체', sub: '결제일' };
function upcomingCard() {
  const L = upcoming(31); if (!L.length) return '';
  const row = e => { const d = daysTo(e.d); return `<div class="ev"><span class="st ${d <= 3 ? 'warn' : 'good'}">${d ? 'D-' + d : '오늘'}</span><div><b>${esc(e.t)}</b><small>${e.d.slice(0, 4) === dstr(now).slice(0, 4) ? '' : e.d.slice(0, 4) + '년 '}${mdT(e.d)} · ${EV[e.k]}</small></div><b class="num amt">${won(e.a)}</b></div>`; };
  return `<div class="card"><div class="ch"><h2>다가오는 일정</h2>${getLn() ? `<button class="link" data-act="goset">${S.ntf.on ? '알림 설정' : '알림 켜기'}</button>` : ''}</div>${L.slice(0, 4).map(row).join('')}${L.length > 4 ? `<details class="tbl evm"><summary>${L.length - 4}건 더 보기</summary>${L.slice(4).map(row).join('')}</details>` : ''}</div>`;
}

/* ───────── 연말 결산 ───────── */
function reportInfo(y) {
  const cur = ymOf(now), ks = keysOfYear(y).filter(k => k <= cur), rec = ks.filter(hasNum), a = agg(rec), per = ks.map(k => ({ k, ...agg([k]) }));
  const top = S.categories.filter(c => c.type === 'expense' && a.by[c.id] > 0).map(c => ({ ...c, value: a.by[c.id] })).sort((p, q) => q.value - p.value);
  const best = f => per.filter(p => p[f] > 0).sort((p, q) => q[f] - p[f])[0] || null;
  // 자산 변화: 지난해 말부터. 그때 기록이 없으면 올해 처음 기록한 달부터, 그때 있던 계좌끼리만 비교
  let from = y - 1 + '-12', asset = null; const end = ks[ks.length - 1];
  if (end) {
    if (byAcct()) {
      const has = k => S.accounts.filter(x => Object.keys(x.hist || {}).some(q => q <= k));
      if (!has(from).length) from = S.accounts.flatMap(x => Object.keys(x.hist || {})).filter(k => k <= end).sort()[0];
      const A = from && has(from), at = (x, k) => k >= cur ? x.balance : balAt(x, k);
      if (from && from < end) asset = { from, n: A.length, a: A.reduce((s, x) => s + at(x, from), 0), b: A.reduce((s, x) => s + at(x, end), 0) };
    } else if (rec.length) asset = { from, n: 0, a: netAt(from), b: netAt(end) };
  }
  const both = rec.filter(k => hasNum(shiftYm(k, -12)));
  return { ks, rec, a, per, top, asset, end, save: best('assets'), out: best('spent'), both, now2: agg(both), prev: both.length ? agg(both.map(k => shiftYm(k, -12))) : null };
}
const reportBtn = (y, sub) => `<button class="yb" data-act="report" data-v="${y}">${icon('bulb', 20)}<span><b>${y}년 결산 보기</b><small>${sub}</small></span><i>›</i></button>`;
// 12월에는 올해, 1월에는 지난해 결산을 홈에서 바로 열 수 있게 함
function yearBanner() {
  const m = now.getMonth(), y = now.getFullYear() - (m ? 0 : 1);
  return (m === 11 || m === 0) && keysOfYear(y).some(hasNum) ? reportBtn(y, '한 해 동안 모은 돈과 많이 쓴 곳을 확인해 보세요') : '';
}
function viewReport() {
  const y = U.rYear, r = reportInfo(y), a = r.a, ml = k => +k.slice(5) + '월', done = y < now.getFullYear();
  const head = `<div class="bar"><div class="row"><button class="btn ghost sm" data-act="back">‹ 홈</button><h1 style="font-size:20px">결산</h1></div>
    <div class="stepper"><button data-act="ryear" data-v="-1" aria-label="이전 해">‹</button><span>${y}년</span><button data-act="ryear" data-v="1" aria-label="다음 해">›</button></div></div>`;
  const caps = capList().map(([id, n]) => ({ n, c: capGet(id) })).map(o => ({ ...o, i: perkInfo(y, o.c) })).filter(o => o.i.used > 0);
  if (!r.rec.length && !r.asset && !caps.length) return head + '<div class="card"><div class="empty">이 해에는 아직 기록이 없어요.</div></div>';
  const row = (l, v, s) => `<div class="rp"><span>${l}</span><div><b>${v}</b>${s ? `<small>${s}</small>` : ''}</div></div>`, d = r.asset && r.asset.b - r.asset.a, tot = a.spent;
  const vs = (f, up, t) => r.prev ? (r.now2[f] === r.prev[f] ? '' : '지난해보다 ') + delta(r.now2[f], r.prev[f], up, '지난해와') : t;
  return `${head}
  ${hero(done ? `${y}년에 모은 돈` : `${y}년에 지금까지 모은 돈`, a.assets, r.rec.length ? `${r.rec.length}개월 기록 · ${ofInc('저축률', a.assets, a.income)}` : '월별 입력이 없어요')}
  <div class="kpis" style="grid-template-columns:1fr 1fr">${kpi('in', '수입', a.income, vs('income', true, '연간 합계'))}${kpi('out', '지출', a.spent, vs('spent', false, ofInc('수입의', a.spent, a.income)))}</div>
  <div class="card"><h2>${y}년의 기록</h2>
    ${r.rec.length ? row('한 달 평균 저축', amt(a.assets / r.rec.length)) : ''}
    ${r.save ? row('가장 많이 모은 달', ml(r.save.k), amt(r.save.assets)) : ''}
    ${r.out ? row('가장 많이 쓴 달', ml(r.out.k), amt(r.out.spent)) : ''}
    ${r.top[0] ? row('가장 많이 쓴 항목', esc(r.top[0].name), `${amt(r.top[0].value)} · 지출의 ${pctS(pct(r.top[0].value, tot))}`) : ''}
    ${r.asset ? row('자산 변화', d ? `<span class="${d > 0 ? 'up' : 'down'}">${d > 0 ? '▲' : '▼'} ${amt(Math.abs(d))}</span>` : '변화 없음', `${ymLabel(r.asset.from)} 말 ${amt(r.asset.a)} → ${done ? ml(r.end) + ' 말' : '지금'} ${amt(r.asset.b)}`) : ''}
    ${S.subs.length && !done ? row('고정비·구독', amt(subYear()), '지금 목록으로 1년 동안') : ''}
    ${r.prev && r.both.length < r.rec.length ? `<p class="note">지난해와의 비교는 두 해 모두 기록한 ${r.both.map(k => +k.slice(5)).join('·')}월만 계산했어요.</p>` : ''}
    ${r.asset && r.asset.n && r.asset.n < S.accounts.length ? `<p class="note">자산 변화는 ${ymLabel(r.asset.from)}에 있던 계좌 ${r.asset.n}개로 비교했어요.</p>` : ''}</div>
  ${r.top.length ? `<div class="card"><h2>어디에 많이 썼을까</h2><div class="chart">${barChart(r.top)}</div></div>` : ''}
  ${r.rec.length ? `<div class="card"><h2>월별 저축과 지출</h2><div class="chart">${seriesChart(r.ks.map(ml), [{ name: '저축·투자', color: PAL[0], values: r.per.map(p => p.assets) }, { name: '지출', color: PAL[1], values: r.per.map(p => p.spent) }], 'line')}</div></div>` : ''}
  ${caps.length ? `<div class="card"><h2>연간 한도</h2>${caps.map(({ n, c, i }) => `<div class="bud"><div class="gt"><b>${n}</b><em>${Math.floor(i.p + 1e-9)}%</em></div><div class="meter ${c.kind === 'use' && i.p > 100 ? 'bad' : 'good'}"><i style="width:${Math.min(100, i.p)}%"></i></div><small>${amt(i.used)} / ${amt(i.limit)}</small></div>`).join('')}</div>` : ''}`;
}

function assetSeries() {
  const ac = byAcct(), last = ymOf(now), ks = ac ? S.accounts.flatMap(x => Object.keys(x.hist || {})).filter(k => k <= last).sort() : pastKeys(), first = ks.length ? ks[0] : shiftYm(last, -11);
  const months = []; for (let k = first; k <= last; k = shiftYm(k, 1)) months.push(k);
  while (months.length < 6) months.unshift(shiftYm(months[0], -1));
  const assetCats = ac ? KINDS.filter(k => S.accounts.some(x => x.kind === k[0])).map(k => ({ id: k[0], name: k[1], color: k[2] })) : S.categories.filter(c => c.type === 'asset');
  const kindAt = (id, k) => S.accounts.reduce((s, x) => s + (x.kind !== id ? 0 : k === last ? x.balance : balAt(x, k)), 0);
  const run = Object.fromEntries(assetCats.map(c => [c.id, 0]));
  const rows = months.map(k => { if (ac) return { k, v: Object.fromEntries(assetCats.map(c => [c.id, kindAt(c.id, k)])) }; const a = agg([k]); assetCats.forEach(c => run[c.id] += a.by[c.id]); return { k, v: { ...run }, inc: a.income }; });
  let pick = rows, labels = rows.map(r => r.k.slice(2).replace('-', '.'));
  if (U.aGran === 'year') {
    pick = []; const ys = [...new Set(rows.map(r => r.k.slice(0, 4)))];
    ys.forEach(y => pick.push([...rows].reverse().find(r => r.k.startsWith(y))));
    labels = ys.map(y => y + '');
  }
  const n = U.aGran === 'year' ? U.yRange : U.mRange;
  if (n && pick.length > n) { pick = pick.slice(-n); labels = labels.slice(-n); }
  const series = [...(ac ? [] : [{ name: '기초자산', color: '#74829c', values: pick.map(() => S.opening) }]),
    ...assetCats.map(c => ({ name: c.name, color: c.color, values: pick.map(r => r.v[c.id]) }))];
  return { labels, series, pick, assetCats };
}
/* ───────── 미래 자산 예측 ───────── */
const autoPace = () => Math.round(goalInfo({ src: 'net', target: 0, due: '' }).pace) || 0;
// 매달 말에 monthly를 더하고, 지금 자산 전체가 연 rate%로 월복리로 자란다고 가정
function project(start, monthly, rate, months) { const r = rate / 1200, out = [start]; let v = start; for (let i = 1; i <= months; i++) { v = v + Math.max(0, v) * r + monthly; out.push(v); } return out; }
function projOut() {
  const p = S.proj, net = netNow(), base = p.monthly === null ? autoPace() : p.monthly, n = p.years * 12;
  if (!net && !base && !p.add) return '<div class="empty sm">저축이나 계좌를 입력하면 미래 자산을 보여드려요.</div>';
  const A = project(net, base, p.rate, 720), B = project(net, base + p.add, p.rate, 720), ys = Array.from({ length: p.years + 1 }, (_, i) => i), y0 = now.getFullYear();
  const series = [{ name: '지금대로', color: '#3987e5', values: ys.map(y => A[y * 12]) }]; if (p.add) series.push({ name: '더 모으면', color: '#c98500', values: ys.map(y => B[y * 12]) });
  const hit = (P, t) => { const i = P.findIndex(v => v >= t); return i < 0 ? null : i; }, when = i => i === null ? '60년 넘게' : i === 0 ? '달성' : ymLabel(shiftYm(ymOf(now), i));
  const goals = S.goals.filter(g => (g.src === 'net' || (g.src === 'acct' && byAcct())) && g.target > net).sort((a, b) => a.target - b.target);
  const marks = goals.length ? goals.slice(0, 4).map(g => [g.name, g.target]) : [1e7, 5e7, 1e8, 3e8, 5e8, 1e9, 2e9, 5e9, 1e10, 1e11, 1e12].filter(t => t > net).slice(0, 3).map(t => [short(t) + '원', t]);
  const put = net + base * n, gain = A[n] - put;
  return `<div class="pj"><div><small>${p.years}년 뒤 지금대로</small><b class="num amt">${short(A[n])}원</b><em>이 중 수익 <span class="amt">${short(gain)}원</span></em></div>
    ${p.add ? `<div class="hi"><small>월 <span class="amt">${short(p.add)}원</span> 더 모으면</small><b class="num amt">${short(B[n])}원</b><em class="up">▲ <span class="amt">${short(B[n] - A[n])}원</span></em></div>` : ''}</div>
    <div class="chart">${seriesChart(ys.map(y => y0 + y + ''), series, 'line', goals[0] && { name: goals[0].name, value: goals[0].target })}</div>
    ${marks.length ? `<table class="pjt"><tr><th>${goals.length ? '목표' : '금액'}</th><th>지금대로</th>${p.add ? '<th>더 모으면</th>' : ''}</tr>${marks.map(([name, t]) => { const a = hit(A, t), b = hit(B, t); return `<tr><td${goals.length ? '' : ' class="amt"'}>${esc(name)}</td><td>${when(a)}</td>${p.add ? `<td>${when(b)}${a !== null && b !== null && a > b ? `<br><small class="up">${a - b >= 12 ? Math.floor((a - b) / 12) + '년 ' : ''}${(a - b) % 12 ? (a - b) % 12 + '개월 ' : ''}빨라요</small>` : ''}</td>` : ''}</tr>`; }).join('')}</table>` : ''}`;
}
function projCard() {
  const p = S.proj, f = n => n ? n.toLocaleString('ko-KR') : '';
  return `<div class="card"><h2>미래 자산 예측</h2><div class="form" style="margin-bottom:14px">
    <div class="field"><label>매달 저축</label><input inputmode="numeric" data-proj="monthly" value="${p.monthly === null ? '' : p.monthly.toLocaleString('ko-KR')}" placeholder="자동 ${autoPace().toLocaleString('ko-KR')}"><u>원</u></div>
    <div class="field"><label>추가 저축</label><input inputmode="numeric" data-proj="add" value="${f(p.add)}" placeholder="0"><u>원</u></div>
    <div class="field"><label>연 수익률</label><input inputmode="decimal" data-proj="rate" value="${p.rate || ''}" placeholder="0"><u>%</u></div></div>
    ${chips([[5, '5년'], [10, '10년'], [20, '20년'], [30, '30년']], p.years, 'pyears')}<div id="projout">${projOut()}</div>
    <p class="note">지금 총 자산이 매년 같은 수익률로 늘어난다고 본 단순 예측이에요. 실제 수익은 오르내리고 물가와 세금은 반영하지 않아요. ‘매달 저축’&#8288;을 비우면 최근 기록으로 자동 계산해요.</p></div>`;
}
function viewAssets() {
  const { labels, series, pick, assetCats } = assetSeries();
  const tot = i => series.reduce((a, s) => a + s.values[i], 0), n = pick.length;
  const ac = byAcct(), net = netNow(), yr = U.aGran === 'year';
  const ad = ac ? acctDiff(yr ? now.getFullYear() - 1 + '-12' : shiftYm(ymOf(now), -1)) : null;
  const prev = ad ? ad.prev : n > 1 ? tot(n - 2) : S.opening, diff = ad ? ad.diff : net - prev;
  const t = agg(pastKeys()), future = allKeys().some(k => k > ymOf(now) && hasNum(k));
  const ref = S.goals.filter(g => g.src === 'net' && g.target > net).sort((p, q) => p.target - q.target)[0];
  let chartSeries = series, mode = U.aChart;
  if (mode === 'line') chartSeries = [{ name: '총 자산', color: txtColor(), values: pick.map((_, i) => tot(i)) }, ...(ac ? series : series.slice(1))];
  const val = c => ac ? pick[n - 1].v[c.id] : t.by[c.id], sum = ac ? net : t.assets;
  const cats = assetCats.map(c => {
    const v = val(c); return `<tr><td><span class="lg"><i style="background:${c.color}"></i>${esc(c.name)}</span></td><td class="num amt">${won(v)}</td><td class="num">${part(v, sum)}</td></tr>`;
  }).join('');
  return `
  ${hero('내 총 자산', net, ac && !ad ? `계좌 ${S.accounts.length}개 잔액 합계` : (U.aGran === 'year' ? '전년' : '전월') + (diff ? ` 대비 <b class="${diff > 0 ? 'up' : 'down'}">${diff > 0 ? '▲' : '▼'} <span class="amt">${short(Math.abs(diff))}</span></b>${prev ? ` (${pctS(pct(Math.abs(diff), Math.abs(prev)))})` : ''}` : '과 같음'))}
  ${goalsCard()}
  <div class="kpis">
    ${ac ? kpi('bank', '계좌 잔액', net, `계좌 ${S.accounts.length}개 합계`) : kpi('bank', '기초자산', S.opening, '설정에서 변경')}
    ${kpi('in', '누적 수입', t.income, '전체 기간')}
    ${kpi('save', '누적 저축·투자', t.assets, ofInc('수입의', t.assets, t.income))}
    ${kpi('out', '누적 지출', t.spent, ofInc('수입의', t.spent, t.income))}
  </div>
  <div class="card"><h2>자산 누적 그래프</h2>
    <div class="bar" style="margin-bottom:10px">${seg([['month', '월별'], ['year', '연도별']], U.aGran, 'agran')}</div>
    ${chips([['area', '영역'], ['stack', '누적막대'], ['line', '꺾은선']], U.aChart, 'achart')}
    ${rangeChips(U.aGran === 'month')}<div class="chart">${seriesChart(labels, chartSeries, mode, ref && { name: ref.name, value: ref.target })}</div>${ac ? '<p class="note">계좌 잔액 기준이에요. 월별 저축 입력은 이미 잔액에 들어 있는 돈으로 보고 따로 더하지 않아요. 기준은 설정에서 바꿀 수 있어요.</p>' : future ? '<p class="note">다음 달 이후로 미리 입력한 금액은 그 달이 되면 반영돼요.</p>' : ''}</div>
  ${projCard()}
  <div class="card"><h2>자산 구성 (${ac ? '계좌 종류별' : '누적 증가분'})</h2>
    ${sum > 0 ? pieChart(assetCats.map(c => ({ ...c, value: val(c) })), ac ? '총 자산' : '누적 자산화', short(sum)) : '<div class="empty">저축/주식 금액을 입력하면 구성이 표시돼요.</div>'}
    <table style="margin-top:12px"><tr><th>항목</th><th>${ac ? '잔액' : '누적'}</th><th>비중</th></tr>${cats}</table></div>`;
}

function viewSettings() {
  const cats = S.categories.map((c, i) => `<div class="cat">
    <input type="color" value="${c.color}" data-cat="${i}" data-f="color" aria-label="${esc(c.name)} 색">
    <input class="txt" value="${esc(c.name)}" data-cat="${i}" data-f="name" aria-label="항목 이름">
    <select class="sel" data-cat="${i}" data-f="type" aria-label="${esc(c.name)} 종류"><option value="asset" ${c.type === 'asset' ? 'selected' : ''}>자산(누적)</option><option value="expense" ${c.type === 'expense' ? 'selected' : ''}>지출</option></select>
    <button data-act="delcat" data-v="${i}" aria-label="삭제">✕</button></div>`).join('');
  return `
  <h1 style="font-size:20px;margin-bottom:14px">설정</h1>
  <div class="card"><h2>앱 업데이트</h2>
    <div class="ver"><div><b>v${APP_VERSION}<span class="badge" id="vbadge">현재 버전</span></b><p id="vmsg">새 버전이 있는지 확인하고 바로 적용할 수 있어요.</p></div>
    <button class="btn" id="upbtn" data-act="update">업데이트 확인</button></div>
    ${NATIVE ? '<p style="color:var(--mut);font-size:12px;margin-top:10px">' + (TODL ? '업데이트를 누르면 데이터가 자동으로 백업돼요. “앱이 설치되지 않음”이 나오면 다운로드 폴더에 berich-auto-backup 파일이 있는지 확인한 뒤' : '업데이트해도 데이터는 그대로 유지돼요. “앱이 설치되지 않음”이 나오면 아래 ‘백업 내보내기’&#8288;로 파일을 먼저 저장한 뒤') + ' 앱을 지우고 최신 APK를 설치해, 아래 ‘백업 불러오기’&#8288;로 되살려 주세요. (서명이 다른 옛 버전에서만 발생해요)</p>' : ''}</div>
  <div class="card"><h2>테마 · 색상</h2>
    ${seg([['dark', '다크'], ['light', '라이트'], ['auto', '기기 설정']], S.theme.mode, 'tmode')}
    <div style="height:14px"></div>
    <div class="sw">${PRESETS.map((p, i) => `<button data-act="preset" data-v="${i}" class="${S.theme.acc === p[0] && S.theme.acc2 === p[1] ? 'on' : ''}" style="background:linear-gradient(135deg,${p[0]},${p[1]})"><span>${p[2]}</span></button>`).join('')}</div>
    <div class="colors"><label>포인트 색 <input type="color" data-theme="acc" value="${S.theme.acc}"></label><label>보조 색 <input type="color" data-theme="acc2" value="${S.theme.acc2}"></label></div>
    ${NATIVE ? `<div class="rng"><span>상단 여백</span><input type="range" aria-label="상단 여백" min="0" max="64" value="${S.theme.pad}" data-theme="pad"><b class="num" id="padv">${S.theme.pad}px</b></div><p style="color:var(--mut);font-size:12px;margin-top:6px">상태 표시줄에 화면이 가리면 여백을 늘려 주세요.</p>` : ''}</div>
  ${wgCard()}
  ${ntfCard()}
  ${S.accounts.length ? `<div class="card"><h2>총 자산 계산 기준</h2>${seg([['acct', '계좌 잔액'], ['calc', '기초자산 + 저축']], S.netSrc, 'netsrc')}
    <p class="note">${byAcct() ? '계좌 탭의 잔액을 모두 더해요. 기초자산과 월별 저축 입력은 더하지 않아요.' : '기초자산에 매달 입력한 저축·투자를 더해요. 계좌 잔액은 더하지 않아요.'}</p></div>` : ''}
  <div class="card"><h2>기초자산 (앱 사용 전 이미 가진 자산)</h2>
    <div class="field"><label>기초자산</label>${NEG}<input inputmode="numeric" data-money id="opening" value="${S.opening ? S.opening.toLocaleString('ko-KR') : ''}" placeholder="0"><u>원</u></div></div>
  <div class="card"><h2>항목 관리 — ‘자산’&#8288;은 매달 누적되고, ‘지출’&#8288;은 쓰고 사라지는 돈이에요</h2>${cats}
    <button class="btn ghost" data-act="addcat">+ 항목 추가</button></div>
  <div class="card"><h2>데이터</h2><p style="color:var(--mut);font-size:13px;margin-bottom:12px">데이터는 이 기기에만 저장돼요. 업데이트할 때는 자동으로 백업되고, 휴대폰을 바꿀 때는 백업 파일을 내보내 옮겨 주세요.</p>
    <div class="row"><button class="btn ghost" data-act="export">백업 내보내기</button>
    <button class="btn ghost" data-act="csv">엑셀용(CSV) 내보내기</button>
    <button class="btn ghost" data-act="import">백업 불러오기</button>
    <button class="btn danger" data-act="reset">전체 초기화</button></div>
    <input type="file" id="file" accept=".json,application/json,text/plain,application/octet-stream" hidden>
    ${(bakL = snaps()).length ? `<h2 style="margin:18px 0 4px">자동 백업</h2>${bakL.map((b, i) => `<div class="tlog"><div>${esc(new Date(b.at).toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short' }))}<br><small style="color:var(--mut)">${esc(b.why)} · v${esc(b.ver)}</small></div><button class="link" data-act="restore" data-v="${i}">되돌리기</button></div>`).join('')}
    <p class="note">업데이트·초기화·불러오기 전 데이터를 앱 안에 최근 3개까지 보관해요. <button class="link" data-act="clearbak" style="font-size:12px">모두 지우기</button></p>` : ''}</div>`;
}

const VIEWS = { acct: viewAcct, dash: viewDash, input: viewInput, log: viewLog, assets: viewAssets, perk: viewPerk, report: viewReport, settings: viewSettings };
// 폼에서 직접 고친 칸인지
const edited = i => i.value !== (i.options ? ([...i.options].find(x => x.defaultSelected) || i.options[0] || {}).value : i.defaultValue);
// 새 지출은 금액이나 메모를 적었을 때만 작성 중으로 봄
const dirty = (...fs) => fs.some(f => [...document.querySelectorAll(f === 'log' && U.log === 'new' ? '#main [data-log="a"],#main [data-log="m"]' : `#main [data-${f}]`)].some(edited));
const leaveOk = (...fs) => !dirty(...fs) || confirm('작성 중인 내용이 저장되지 않았어요. 그만둘까요?');
// 다시 그려도 작성 중인 입력값·펼친 내역·가로 스크롤·키보드 초점이 사라지지 않게 함
function keepUi(m) {
  const at = render.at; if (!at || at.view !== U.view) return () => {};
  const cur = formOf(), vals = [];
  Object.keys(cur).forEach(f => { if (cur[f] && cur[f] === at[f]) m.querySelectorAll(`[data-${f}]`).forEach(i => { // 직접 고친 칸만 유지하고, 손대지 않은 칸은 최신 값으로 보여 줌
    if (edited(i)) vals.push([`[data-${f}="${i.dataset[f]}"]`, i.value]);
  }); });
  const each = (q, f) => [...m.querySelectorAll(q)].map(f), sc = each('.chips', x => x.scrollLeft), dt = each('details', x => x.open);
  const a = document.activeElement, foc = a && m.contains(a) && a.dataset.act ? `[data-act="${a.dataset.act}"]` + (a.dataset.v !== undefined ? `[data-v="${a.dataset.v}"]` : '') : '';
  return () => {
    vals.forEach(([q, v]) => { const i = m.querySelector(q); if (!i) return; i.value = v; if (i.selectedIndex < 0) i.value = ''; }); // 고른 통장이 그 사이 지워졌으면 빈칸으로 두고 저장할 때 다시 고르게 함
    const c = m.querySelectorAll('.chips'), d = m.querySelectorAll('details');
    if (c.length === sc.length) c.forEach((x, i) => x.scrollLeft = sc[i]);
    if (d.length === dt.length) d.forEach((x, i) => x.open = dt[i]);
    const f = foc && m.querySelector(foc); if (f) f.focus({ preventScroll: true });
  };
}
// 적은 금액이 칸보다 길면 줄의 빈자리만큼 칸을 넓히고, 그래도 모자라면 글자를 조금 줄여 끝자리까지 보이게 함
function fitIn(e) {
  if (!e.inputMode || !e.closest('#main .field')) return;
  e.style.flex = e.style.zoom = '';
  if (e.scrollWidth <= e.clientWidth) { // 금액은 다 보이는데 이름이 잘렸으면, 금액 칸의 빈자리를 필요한 만큼 이름에 내줌
    const n = e.closest('.field').querySelector('.nm'), d = n ? n.scrollWidth - n.clientWidth : 0, w = e.clientWidth; if (d <= 0) return;
    e.style.flex = '0 0 64px'; e.style.flex = `0 0 ${Math.max(e.scrollWidth + 3, w - d - 1)}px`; return;
  }
  const l = e.closest('.field').querySelector('label'), w = e.scrollWidth + 3; e.style.flex = `0 1 ${w}px`;
  const r = (e.clientWidth - Math.max(0, l ? l.scrollWidth - l.clientWidth : 0)) / w; if (r < .99) { e.style.zoom = Math.max(.5, r * .98); if (r > .52) e.style.flexShrink = 0; }
}
// 휴대폰 글자 크기를 키우거나 금액이 길 때, 숫자나 이름이 중간에서 끊기는 대신 칸에 맞게 조금 줄임
function fit() {
  document.querySelectorAll('#main .field input[inputmode]').forEach(fitIn);
  const E = [...document.querySelectorAll('#main .kpi b,#main .hero .big,#main .pj b,#main .card table')].filter(e => !e.closest('.tbl')), tb = e => e.tagName === 'TABLE';
  E.forEach(e => { e.style.zoom = ''; if (tb(e)) e.classList.remove('tight'); else e.style.whiteSpace = 'nowrap'; });
  const R = E.map(e => { if (!tb(e)) return e.clientWidth / e.scrollWidth; const c = getComputedStyle(e.parentElement); return (e.parentElement.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight)) / e.offsetWidth; });
  E.forEach((e, i) => { const r = R[i]; if (!(r > 0 && r < .995)) return; e.style.zoom = Math.max(.6, r * .985); if (r < .6) { if (tb(e)) e.classList.add('tight'); else e.style.whiteSpace = ''; } });
  const k = $('#main .pks'); if (!k) return; // 할인 금액표: 좁으면 합계 칸을 접고, 그래도 넘치면 표 전체를 조금 줄임
  const room = () => Math.min(...[...k.querySelectorAll('.pk,.pk input')].map(e => e.clientWidth / e.scrollWidth));
  k.classList.remove('slim'); k.style.zoom = '';
  if (room() < .995) { k.classList.add('slim'); const r = room(); if (r < .995) k.style.zoom = Math.max(.6, r * .97); }
}
// 칸 이름을 칸과 이어서 이름을 눌러도 칸이 선택되게 하고, 화면 읽어주기에 칸 이름과 고른 단추를 알려 줌
function tie(m) {
  m.querySelectorAll('.field>label').forEach((l, i) => { const f = l.parentElement, c = f.querySelector('input,select,textarea'), g = f.querySelector('.neg'); if (!c) return; if (!c.id) c.id = 'fd' + i; l.htmlFor = c.id; if (g) g.setAttribute('aria-label', (l.querySelector('.nm') || l).textContent.trim() + ' 마이너스 전환'); });
  m.querySelectorAll('.seg button,.chips button,.sw button').forEach(b => b.setAttribute('aria-pressed', b.classList.contains('on')));
}
function render(enter) {
  PLOTS = []; hideTip();
  // 지워진 대상의 편집 창은 닫음
  if (U.edit && U.edit !== 'new' && !accOf(U.edit)) U.edit = null;
  if (U.goal && U.goal !== 'new' && !S.goals.some(g => g.id === U.goal)) U.goal = null;
  if (U.tr && (!S.accounts.length || (U.tr !== 'new' && !S.transfers.some(t => t.id === U.tr)))) U.tr = null;
  if (U.sub && U.sub !== 'new' && !S.subs.some(x => x.id === U.sub)) U.sub = null;
  if (U.cap !== 'perk' && !S.caps.some(c => c.id === U.cap)) U.cap = 'perk';
  if (U.capf && U.capf !== 'new' && U.capf !== U.cap) U.capf = null;
  U.log = U.view !== 'log' ? null : S.log.some(x => x.id === U.log) ? U.log : 'new';
  const m = $('#main'), keep = keepUi(m);
  m.innerHTML = VIEWS[U.view](); tie(m); fit(); keep();
  render.at = { view: U.view, ...formOf() };
  m.classList.toggle('enter', !!enter);
  document.querySelectorAll('#nav button').forEach(b => { const on = b.dataset.view === ({ report: 'dash', log: 'input' }[U.view] || U.view); b.classList.toggle('on', on); on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); });
  if (U.view === 'input') updateRemain();
  if (enter && upState && upState.end && upState.seen) upState = null;
  if (U.view === 'settings') { if (upState) showUp(); wgPreviews(); }
  if (U.view === 'acct') syncAcc();
  if (U.view === 'input') syncSub();
  if (U.view === 'log') syncLog();
  if (enter && !matchMedia('(prefers-reduced-motion: reduce)').matches) countUp(m.querySelector('[data-n]'));
}
function countUp(el) {
  if (!el) return; const n = +el.dataset.n, t0 = performance.now();
  const f = t => { const p = Math.max(0, Math.min(1, (t - t0) / 700)); /* 휴대폰이 바쁘면 t가 t0보다 앞서서 음수 금액이 번쩍임 */ el.textContent = won(n * (1 - Math.pow(1 - p, 3))); if (p < 1 && el.isConnected) requestAnimationFrame(f); };
  requestAnimationFrame(f);
}
let lastW = innerWidth;
addEventListener('resize', () => { if (innerWidth !== lastW) { lastW = innerWidth; if (!['input', 'log', 'perk', 'settings'].includes(U.view) && !anyForm()) render(); } });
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
function getPlugin() {
  const C = window.Capacitor;
  return apkPlugin = apkPlugin || (C && C.registerPlugin ? C.registerPlugin('ApkInstaller') : C && C.Plugins && C.Plugins.ApkInstaller);
}
async function saveText(name, text, mime) {
  if (NATIVE) { // 앱 안에서는 웹 다운로드가 안 되므로 네이티브로 저장
    try { const r = await getPlugin().saveText({ name, text, mime }); toast(r && r.shared ? '저장할 곳을 골라 주세요' : '다운로드 폴더에 저장했어요'); }
    catch (e) { toast('저장하지 못했어요: ' + ((e && e.message) || e)); }
    return;
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: mime })); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
function csvOf(rows) {
  const q = v => { v = String(v == null ? '' : v); if (/^[=+@\t\r]|^-(?![\d.]+$)/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
  return '\ufeff' + rows.map(r => r.map(q).join(',')).join('\r\n');
}
function toCsv() {
  const rows = [['월', '월급', '기타수입', ...S.categories.map(c => c.name), '미배정', '메모']];
  allKeys().forEach(k => { const m = S.months[k], a = agg([k]); rows.push([k, m.salary || 0, m.other || 0, ...S.categories.map(c => a.by[c.id]), a.unalloc, m.memo]); });
  return csvOf(rows);
}
let installing = false, checking = false, upState = null;
// 확인하거나 내려받는 동안 화면이 다시 그려지거나 다른 탭에 다녀와도 진행 상태와 결과를 보여 줌
function showUp(o) { // end: 한 번 보고 나갔다 오면 지울 확인 결과, ready: 받아 둔 새 버전을 적용할 차례
  upState = { ...upState, ...o };
  const btn = $('#upbtn'), u = upState; if (!btn) return;
  btn.disabled = installing || checking; btn.textContent = u.btn; if (u.msg) $('#vmsg').textContent = u.msg; if (u.badge) $('#vbadge').textContent = u.badge;
  if (u.ready) btn.dataset.ready = '1'; u.seen = true;
}
// 앱을 지웠다 다시 깔아도 남도록 다운로드 폴더에도 백업 파일을 저장 (안드로이드 9 이하는 공유 창이 떠서 앱 안에만 보관)
let filed = '';
async function autoBackup() {
  snap('업데이트 전');
  const data = JSON.stringify(S, null, 1);
  if (!TODL) return false;
  if (filed === data) return true;
  try { await getPlugin().saveText({ name: `berich-auto-backup-${stamp()}.json`, text: data, mime: 'application/json' }); filed = data; return true; } catch { return false; }
}
async function nativeInstall(v) {
  installing = true; getPlugin();
  showUp({ btn: '백업 중…', badge: '업데이트 가능', msg: '업데이트 전에 데이터를 자동으로 백업하고 있어요…' });
  let h, msg;
  try {
    const file = await autoBackup();
    showUp({ btn: '다운로드 중…', msg: `새 버전(v${v})을 내려받는 중이에요…` });
    h = await apkPlugin.addListener('progress', e => { if (installing) showUp({ btn: e.percent + '%', msg: `새 버전 v${v} 다운로드 중… ${e.percent}%` }); });
    await apkPlugin.install({ url: APK_URL });
    msg = '설치 화면이 뜨면 “설치(업데이트)”를 눌러 주세요. ' + (file ? '데이터는 다운로드 폴더에도 백업해 뒀어요.' : '데이터는 그대로 유지돼요.');
  } catch (err) {
    const m = String((err && err.message) || err);
    if (m.includes('permission')) msg = '설정 화면에서 “이 출처 허용”을 켠 뒤 돌아와 업데이트를 다시 눌러 주세요.';
    else if (m.includes('not implemented') || m.includes('UNIMPLEMENTED') || !apkPlugin) { msg = '브라우저에서 새 버전을 내려받아 설치해 주세요.'; location.href = APK_URL; }
    else msg = '다운로드에 실패했어요. 인터넷 연결을 확인하고 다시 눌러 주세요. (' + m + ')';
  } finally { installing = false; if (h) h.remove(); }
  showUp({ btn: '업데이트 확인', msg });
  if (U.view !== 'settings') toast(msg);
}
// 서버가 대답 없이 멈춰도 '확인 중…'에 묶이지 않게 기다리는 시간을 정해 둠
const within = (p, ms) => Promise.race([p, new Promise(r => setTimeout(r, ms, null))]);
async function getJson(url) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 15000);
  try { const r = await fetch(url, { cache: 'no-store', signal: c.signal }); if (!r.ok) throw new Error(r.status); return await r.json(); } finally { clearTimeout(t); }
}
// 깃허브는 확인 요청을 인터넷 주소 하나당 1시간에 60번만 받음. 통신사 데이터처럼 여럿이 주소를 같이 써서 막히면, 제한이 없는 웹 주소가 알려 주는 최신 버전을 씀
async function latestTag() {
  try { const r = await getJson('https://api.github.com/repos/akskekekdk/be_rich/releases/latest'); if (r.tag_name) return String(r.tag_name); } catch {}
  const C = window.Capacitor, p = C.registerPlugin ? C.registerPlugin('CapacitorHttp') : C.Plugins.CapacitorHttp;
  const { headers: h = {} } = await p.request({ url: 'https://github.com/akskekekdk/be_rich/releases/latest', method: 'HEAD', disableRedirects: true, connectTimeout: 15000, readTimeout: 15000 });
  const m = String(h.Location || h.location || '').match(/\/tag\/(v[\d.]+)$/); if (!m) throw new Error('no tag');
  return m[1];
}
async function checkUpdate() {
  if (upState && upState.ready) { // 설치 완료된 새 버전 적용
    const btn = $('#upbtn'); btn.disabled = true; btn.textContent = '적용 중…'; snap('업데이트 전');
    const w = swReg && swReg.waiting;
    if (w) { navigator.serviceWorker.addEventListener('controllerchange', () => location.reload()); w.postMessage('SKIP_WAITING'); setTimeout(() => location.reload(), 4000); }
    else location.reload();
    return;
  }
  if (installing) return toast('새 버전을 이미 내려받는 중이에요');
  if (checking) return;
  const end = o => { checking = false; showUp({ end: true, seen: false, ...o }); };
  checking = true; upState = null; showUp({ btn: '확인 중…' });
  try {
    if (NATIVE) { // 앱(APK) 안: 최신 릴리스와 비교 후 바로 내려받아 설치 화면 띄우기
      const v = (await latestTag()).replace(/^v/, '');
      if (!newer(v, APP_VERSION)) return end({ btn: '업데이트 확인', msg: '최신 버전을 사용 중이에요.', badge: '최신' });
      checking = false; return nativeInstall(v);
    }
    const info = await getJson('version.json?t=' + Date.now());
    if (swReg) await within(swReg.update().catch(() => {}), 20000);
    if (!newer(info.version, APP_VERSION)) return end({ btn: '업데이트 확인', msg: '최신 버전을 사용 중이에요.', badge: '최신' });
    showUp({ btn: swReg ? '내려받는 중…' : '확인 중…', msg: `새 버전(v${info.version})이 있어요. ${info.notes || ''}`, badge: '업데이트 가능' });
    if (swReg && !await within(waitWorker(swReg), 60000)) return end({ btn: '다시 확인', msg: '새 버전이 아직 배포되는 중이에요. 몇 분 뒤 다시 확인해 주세요.' });
    end({ end: false, ready: true, btn: `v${info.version} 업데이트` });
  } catch { end({ btn: '다시 확인', msg: '확인하지 못했어요. 인터넷 연결을 확인해 주세요.' }); }
}

/* ───────── 홈 화면 위젯 (안드로이드 앱) ───────── */
const WIDGETS = [['total', '총 자산 카드', '4×2 · 추이 그래프'], ['pill', '총 자산 알약', '4×1 · 한 줄'], ['flower', '총 자산 꽃', '2×2 · 꽃 모양'], ['budget', '남은 예산', '2×2 · 원형'], ['goal', '목표 달성률', '2×2 · 육각형'], ['mix', '자산 구성', '4×2 · 도넛'], ['save', '월별 저축', '4×2 · 막대'], ['events', '다가오는 일정', '4×2 · 이체·결제·만기'], ['accts', '계좌 잔액', '4×3 · 목록'], ['quick', '빠른 실행', '4×1 · 버튼 3개'], ['spend', '지출 적기', '4×1 · 오늘 쓴 돈'], ['cap', '연간 한도', '2×2 · 둥근 그래프'], ['caps', '연간 한도 목록', '4×2 · 막대']];
let wgPlugin;
function getWg() {
  if (!NATIVE) return null; const C = window.Capacitor;
  if (C.isPluginAvailable && !C.isPluginAvailable('BerichWidget')) return null;
  return wgPlugin = wgPlugin || (C.registerPlugin ? C.registerPlugin('BerichWidget') : C.Plugins && C.Plugins.BerichWidget);
}
const netAt = k => byAcct() ? S.accounts.reduce((s, x) => s + (k >= ymOf(now) ? x.balance : balAt(x, k)), 0) : S.opening + agg(allKeys().filter(q => q <= k)).assets;
function evAll(days) { // 앞으로의 이체·결제일·만기
  const today = dstr(now), end = dstr(new Date(now.getFullYear(), now.getMonth(), now.getDate() + days)), out = [];
  S.transfers.filter(t => t.on).forEach(t => { for (let d = t.next; d <= end && !(t.end && d.slice(0, 7) > t.end); d = nextDate(t.day, d)) if (d >= today) out.push({ d, k: 'tr', t: `${accName(t.from)} → ${accName(t.to)}`, a: t.amount }); });
  S.accounts.forEach(x => { if (x.maturity && x.maturity >= today) { const i = matInfo(x); out.push({ d: x.maturity, k: 'mat', t: accName(x.id) + ' 만기', a: i ? i.total : x.balance }); } });
  S.subs.forEach(x => subDates(x, today, end).forEach(d => out.push({ d, k: 'sub', t: x.name, a: x.amount })));
  return out.sort((a, b) => a.d.localeCompare(b.d));
}
const upcoming = days => evAll(days).slice(0, 40);
const wcap = () => S.caps.some(c => c.id === S.wcap) ? S.wcap : 'perk';
function widgetData() {
  const cur = ymOf(now), m = agg([cur]), ex = S.categories.filter(c => c.type === 'expense' && c.budget > 0), ad = byAcct() ? acctDiff(shiftYm(cur, -1)) : null;
  const ks = byAcct() ? S.accounts.flatMap(x => Object.keys(x.hist || {})).sort() : pastKeys(), first = ks[0] || cur;
  const trend = []; for (let i = 11; i >= 0; i--) { const k = shiftYm(cur, -i); if (k >= first) trend.push(Math.round(netAt(k))); }
  const mix = (byAcct() ? KINDS.map(k => ({ n: k[1], c: k[2], v: S.accounts.filter(x => x.kind === k[0]).reduce((s, x) => s + x.balance, 0) })) : [{ n: '기초자산', c: UNALLOC.color, v: S.opening }, ...S.categories.filter(c => c.type === 'asset').map(c => ({ n: c.name, c: c.color, v: agg(pastKeys()).by[c.id] }))]).filter(x => x.v > 0).sort((a, b) => b.v - a.v);
  const top = mix.length > 5 ? [...mix.slice(0, 4), { n: '그 외', c: '#8a6d5a', v: mix.slice(4).reduce((s, x) => s + x.v, 0) }] : mix;
  const gs = S.goals.map(g => ({ g, i: goalInfo(g) })), pick = gs.find(o => o.i.left) || gs[0];
  return { v: 1, at: dstr(now), hide: !!S.hide, mode: S.theme.mode, acc: S.theme.acc, acc2: S.theme.acc2, total: Math.round(netNow()), diff: byAcct() ? (ad ? Math.round(ad.diff) : 0) : Math.round(m.assets),
    trend, mix: top, save: Array.from({ length: 6 }, (_, i) => { const k = shiftYm(cur, i - 5); return { m: +k.slice(5) + '월', v: Math.round(agg([k]).assets) }; }),
    budget: ex.length ? { ym: cur, limit: ex.reduce((s, c) => s + c.budget, 0), used: ex.reduce((s, c) => s + m.by[c.id], 0) } : null,
    goal: pick ? { n: pick.g.name, p: Math.floor(pick.i.p * 10) / 10, cur: Math.round(pick.i.cur), target: pick.g.target } : null,
    spend: { d: dstr(now), day: logDay(dstr(now)), ym: cur, month: Math.round(m.spent) }, cap: wcap(),
    caps: ['perk', ...S.caps.map(c => c.id)].slice(0, 12).map(id => { const c = capGet(id), i = perkInfo(now.getFullYear(), c); return { id, n: c.name, k: c.kind, y: now.getFullYear(), limit: i.limit, used: i.used, left: i.left, parts: c.parts.map((p, j) => ({ c: p.color, v: i.eff[j] })) }; }),
    events: upcoming(120), accts: [...S.accounts].sort((a, b) => b.balance - a.balance).slice(0, 10).map(x => ({ n: accName(x.id), b: ini(x), c: x.color, v: x.balance })) };
}
let wgSent = '', wgTimer = 0, lnTimer = 0;
function pushWidget() {
  clearTimeout(wgTimer); wgTimer = 0; const p = getWg(); if (!p) return;
  let json; try { json = JSON.stringify(widgetData()); } catch { return; }
  if (json === wgSent) return; wgSent = json;
  Promise.resolve(p.sync({ json })).catch(() => { wgSent = ''; });
}
function queueWidget() { if (!NATIVE) return; if (!wgTimer) wgTimer = setTimeout(pushWidget, 400); if (!lnTimer) lnTimer = setTimeout(pushNtf, 500); }

/* ───────── 휴대폰 알림 (안드로이드 앱) ───────── */
const NTF = [['mat', '예·적금 만기', '7일 전과 당일'], ['tr', '자동이체', '하루 전'], ['sub', '고정비·구독 결제', '하루 전'], ['rec', '월말 입력', '매달 마지막 날 저녁 8시']];
const NTF_BASE = { channelId: 'berich', smallIcon: 'ic_stat_berich' };
let lnPlugin, lnOk = null, lnSent = '', lnRun = Promise.resolve();
function getLn() {
  if (!NATIVE) return null; const C = window.Capacitor;
  if (C.isPluginAvailable && !C.isPluginAvailable('LocalNotifications')) return null;
  return lnPlugin = lnPlugin || (C.registerPlugin ? C.registerPlugin('LocalNotifications') : C.Plugins && C.Plugins.LocalNotifications);
}
// 앞으로 보낼 알림. 같은 날 일정은 한 번에 묶고, 잠금 화면에 보이므로 금액은 적지 않음
function ntfList() {
  const N = S.ntf, cut = Date.now() + 1000, day = {}, out = [], dt = (d, h, m = 0) => new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8) + m, h);
  const put = (d, back, k, title, name, short) => { const at = dt(d, N.hour, -back), id = dstr(at); (day[id] = day[id] || { at, l: [] }).l.push({ k, title, name, short }); };
  evAll(190).forEach(e => {
    if (!N[e.k]) return;
    if (e.k === 'mat') { put(e.d, 7, 'mat', '만기가 7일 남았어요', e.t, e.t + ' 7일 전'); put(e.d, 0, 'mat', '오늘이 만기예요', e.t, e.t); }
    else put(e.d, 1, e.k, e.k === 'tr' ? '내일 자동이체가 있어요' : '내일 결제일이에요', e.t, e.t + (e.k === 'tr' ? ' 이체' : ' 결제'));
  });
  Object.keys(day).forEach(d => { const { at, l } = day[d], one = l.length === 1; out.push({ id: +(d.replace(/-/g, '') + '1'), title: one ? l[0].title : `챙길 일정이 ${l.length}건 있어요`, body: one ? l[0].name : l.map(x => x.short).join(', '), at, extra: { view: l.some(x => x.k !== 'sub') ? 'acct' : 'input' } }); });
  if (N.rec) for (let i = 0, k = ymOf(new Date()); i < 12; i++, k = shiftYm(k, 1)) { const at = new Date(+k.slice(0, 4), +k.slice(5), 0, 20); out.push({ id: +(dstr(at).replace(/-/g, '') + '2'), title: `${+k.slice(5)}월 기록을 마무리해 볼까요?`, body: '월급과 지출을 적으면 이번 달 저축률을 볼 수 있어요.', at, extra: { view: 'input', ym: k } }); }
  return out.filter(x => x.at.getTime() > cut).sort((a, b) => a.at - b.at).slice(0, 60).map(({ at, ...x }) => ({ ...NTF_BASE, ...x, largeBody: x.body, schedule: { at, allowWhileIdle: true } }));
}
function pushNtf() { // 예약해 둔 알림을 지우고 지금 데이터로 다시 예약. 앞의 작업이 끝난 뒤에 이어서 함
  clearTimeout(lnTimer); lnTimer = 0; const p = getLn(); if (!p || (S.ntf.on && lnOk === false)) return;
  const list = S.ntf.on ? ntfList() : [], json = JSON.stringify(list); if (json === lnSent) return; lnSent = json;
  lnRun = lnRun.then(async () => {
    const old = ((await p.getPending()) || {}).notifications || [];
    if (old.length) await p.cancel({ notifications: old.map(x => ({ id: x.id })) });
    if (list.length) await p.schedule({ notifications: list });
  }).catch(() => { lnSent = ''; });
}
async function checkLn() { // 휴대폰 설정에서 알림을 껐다 켰는지 확인
  const p = getLn(); if (!p) return; let ok; try { ok = (await p.checkPermissions()).display === 'granted'; } catch { return; }
  if (ok === lnOk) return; lnOk = ok; lnSent = ''; pushNtf(); if (U.view === 'settings' && S.ntf.on && !isTyping()) render();
}
function ntfCard() {
  if (!getLn()) return NATIVE ? '' : '<div class="card" id="ntf"><h2>알림</h2><p class="note" style="margin:0">만기·이체·결제일 알림은 안드로이드 앱에서 받을 수 있어요. 다가오는 일정은 홈에서 볼 수 있어요.</p></div>';
  const N = S.ntf, row = (k, t, s) => `<div class="nt"><div><b>${t}</b><small>${s}</small></div><button class="tg" role="switch" aria-checked="${N[k]}" aria-label="${t} 켜기/끄기" data-act="ntf" data-v="${k}"><i></i></button></div>`;
  const nx = N.on && ntfList()[0], hr = h => (h < 12 ? '오전 ' : '오후 ') + (h % 12 || 12) + '시';
  return `<div class="card" id="ntf"><h2>알림</h2>${row('on', '알림 받기', '일정이 다가오면 휴대폰으로 알려드려요')}
    ${N.on ? `${lnOk === false ? '<p class="note warnt">휴대폰 설정에서 이 앱의 알림이 꺼져 있어요. 설정 → 애플리케이션 → 부자되기 → 알림에서 켜 주세요.</p>' : ''}${NTF.map(x => row(...x)).join('')}
    <div class="field" style="margin-top:10px"><label>알림 시각</label><select class="sel" data-ntf="hour">${Array.from({ length: 24 }, (_, h) => `<option value="${h}" ${h === N.hour ? 'selected' : ''}>${hr(h)}</option>`).join('')}</select></div>
    <p class="note" id="ntnext">${nx ? `다음 알림: ${mdT(dstr(nx.schedule.at))} ${hr(nx.schedule.at.getHours())} · ${esc(nx.title)}` : '예정된 알림이 없어요'}</p>
    <p class="note" style="margin-top:4px">금액은 알림에 적지 않아요. 휴대폰이 배터리를 아끼느라 최대 1시간쯤 늦게 보낼 수 있어요.</p>
    <button class="btn ghost" style="margin-top:12px" data-act="testntf">시험 알림 보내기</button>` : ''}</div>`;
}
const focusLog = () => { const i = $('[data-log="a"]'); if (i) i.focus({ preventScroll: true }); };
function openView(r) { // 위젯을 눌러 들어온 화면으로 이동
  const v = r && r.view; if (v === 'log' && U.view === 'log' && dirty('log')) return focusLog(); // 적던 지출이 있으면 이어서 적게 함
  if (!VIEWS[v] || !leaveOk(...FORMS)) return; late();
  U.view = v; closeForms(); if (v === 'input' || v === 'log') U.inYm = isYm(r.ym || '') ? r.ym : ymOf(now); if (v === 'perk') { U.cap = wcap(); U.pYear = now.getFullYear(); }
  render(true); scrollTo(0, 0); if (v === 'log') focusLog();
}
const wgCard = () => getWg() ? `<div class="card"><h2>홈 화면 위젯</h2><div class="wgs">${WIDGETS.map(w => `<div class="wg"><div class="wgp"><img data-wg="${w[0]}" alt="${w[1]} 미리보기"></div><b>${w[1]}</b><small>${w[2]}</small>${w[0] === 'cap' ? `<select class="sel" id="wcap" aria-label="위젯에 보일 한도">${capList().map(([k, n]) => `<option value="${k}" ${k === wcap() ? 'selected' : ''}>${n}</option>`).join('')}</select>` : ''}<button class="btn ghost" data-act="pin" data-v="${w[0]}">추가</button></div>`).join('')}</div>
  <p class="note">‘추가’&#8288;가 안 되면 홈 화면의 빈 곳을 길게 눌러 위젯 → 부자되기에서 고르세요. 위젯 가장자리를 끌어 크기를 바꿀 수 있고, 금액 가리기를 켜면 위젯의 금액도 가려져요.</p></div>` : '';
async function wgPreviews() {
  const p = getWg(); if (!p) return; pushWidget();
  for (const im of document.querySelectorAll('[data-wg]')) { try { const r = await p.preview({ type: im.dataset.wg }); if (r && r.png) im.src = 'data:image/png;base64,' + r.png; } catch {} }
}

/* ───────── 이벤트 ───────── */
const stamp = () => { const d = new Date(), p = x => String(x).padStart(2, '0'); return ymOf(d) + '-' + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()); };
const num = v => { // 소수점 아래는 버리고, 맨 앞의 -만 부호로 인정
  const t = String(v).normalize('NFKC').split('.')[0], n = Math.min(MAX, +t.replace(/\D/g, '') || 0);
  return n && /^\D*[-−]/.test(t) ? -n : n;
};
const rateOf = v => parseFloat((v.normalize('NFKC').replace(',', '.').match(/-?\d*\.?\d+/) || [0])[0]) || 0; // '연 3.5%'처럼 붙여 넣어도 숫자만 읽음
const MINUS = '[data-in],#opening,[data-acc="balance"],[data-proj="monthly"]'; // 마이너스에 뜻이 있는 칸
function moneyInput(el, e) { // 천 단위 쉼표를 넣으면서 커서 위치를 유지
  const src = el.value.normalize('NFKC'), raw = el.matches(MINUS) ? src : src.replace(/[-−]/g, ''); // 전각 숫자도 받음. 은행 앱에서 복사한 출금(-15,000원)은 금액만 남김
  if (!/\d/.test(raw)) { el.value = /[-−]/.test(raw) ? '-' : ''; return 0; }
  const right = src.slice(el.selectionEnd).replace(/\D/g, '').length, n = num(raw), out = n.toLocaleString('ko-KR');
  if (out === el.value) return n;
  el.value = out;
  let i = out.length; for (let c = 0; i > 0 && c < right; i--) if (/\d/.test(out[i - 1])) c++;
  if (out[i - 1] === ',' && !(e && e.inputType === 'deleteContentForward')) i--; // Delete 키로 쉼표를 만나면 쉼표를 넘어가야 다음 숫자가 지워짐
  if (document.activeElement === el) el.setSelectionRange(i, i);
  return n;
}
const isTyping = () => { const a = document.activeElement; return !!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName); };
/* 한글을 조합하던 채로 멀리 있는 단추를 누르면, 브라우저가 조합을 끝내며 적던 칸으로 화면을 되돌려 단추가 손가락 밑에서 빠져나감 → 누르는 동안엔 제자리에 둠 */
let pressY = null;
addEventListener('mousedown', () => { pressY = scrollY; }, true);
addEventListener('focusout', () => { if (pressY !== null && scrollY !== pressY) scrollTo(0, pressY); }, true);
for (const t of ['mouseup', 'click', 'touchstart']) addEventListener(t, () => { pressY = null; }, { capture: true, passive: true });
document.addEventListener('click', e => {
  const nav = e.target.closest('#nav button');
  if (nav) { if (!leaveOk(...FORMS)) return; late(); U.view = nav.dataset.view; closeForms(); render(true); scrollTo(0, 0); return; }
  const b = e.target.closest('[data-act]'); if (!b) return;
  const v = b.dataset.v, act = b.dataset.act;
  const form = { newacc: 'acc', edit: 'acc', newgoal: 'goal', editgoal: 'goal', newtr: 'tr', edittr: 'tr', editbud: 'bud', newsub: 'sub', editsub: 'sub', newcap: 'cap', editcap: 'cap', editlog: 'log' }[act];
  if (form && !leaveOk(form)) return;
  if (act === 'neg') {
    const i = b.parentElement.querySelector('input'); i.value = /^-/.test(i.value) ? i.value.slice(1) : '-' + i.value;
    i.focus(); i.setSelectionRange(i.value.length, i.value.length); i.dispatchEvent(new Event('input', { bubbles: true })); return;
  }
  // 폼을 열어 둔 채 이체일이 지났으면 밀린 이체부터 반영. 직접 고친 칸은 render가 유지하고, 손대지 않은 잔액은 이체 뒤 값이 됨
  if (/^(save|cancel|del)(acc|tr|goal|bud|sub|cap|log)$|^(tog|undo)tr$/.test(act)) late();
  switch (act) {
    case 'period': U.period = v; break;
    case 'chart': U.chart = v; break;
    case 'step': U.ym = U.period === 'month' ? shiftYm(U.ym, +v) : shiftYm(U.ym, 12 * +v); break;
    case 'instep': U.inYm = shiftYm(U.inYm, +v); break;
    case 'pkyear': U.pYear = Math.max(2000, Math.min(2099, U.pYear + +v)); break;
    case 'cap': if (!leaveOk('cap')) return; U.capf = null; U.cap = v; break;
    case 'newcap': U.capf = 'new'; break;
    case 'editcap': U.capf = U.cap; break;
    case 'cancelcap': U.capf = null; break;
    case 'delcap': { const c = S.caps.find(x => x.id === U.capf); if (!c || !confirm(`‘${c.name}’ 한도와 적어 둔 금액을 삭제할까요?`)) return; S.caps = S.caps.filter(x => x !== c); U.capf = null; U.cap = 'perk'; save(); break; }
    case 'savecap': {
      const g = f => $('[data-cap="' + f + '"]').value.trim(), limit = Math.max(0, num(g('limit'))), old = S.caps.find(x => x.id === U.capf);
      if (!g('name')) return toast('이름을 입력해 주세요');
      if (!limit) return toast('1년 한도를 입력해 주세요');
      const parts = [{ id: 'a', name: g('n1') || '금액', max: Math.max(0, num(g('m1'))) }]; if (g('n2')) parts.push({ id: 'b', name: g('n2'), max: Math.max(0, num(g('m2'))) });
      if (old && parts.length < 2 && Object.values(old.months).some(m => m.b !== undefined)) {
        if (!confirm(`항목 ‘${old.parts[1].name}’에 적어 둔 금액도 함께 지워져요. 계속할까요?`)) return;
        Object.keys(old.months).forEach(k => { delete old.months[k].b; if (!Object.keys(old.months[k]).length) delete old.months[k]; });
      }
      const o = { name: g('name'), kind: g('kind') === 'pay' ? 'pay' : 'use', limit, parts };
      if (old) Object.assign(old, o); else { U.cap = 'k' + Date.now(); S.caps.push({ id: U.cap, ...o, months: {} }); }
      U.capf = null; save(); toast('저장했어요'); break;
    }
    case 'golog': case 'inseg':
      if (!leaveOk(...FORMS)) return; closeForms(); late(); U.view = act === 'golog' ? 'log' : v; if (act === 'golog') U.inYm = ymOf(now);
      render(true); scrollTo(0, 0); if (act === 'golog') focusLog(); return;
    case 'logcat': { const h = $('[data-log="c"]'); h.value = v; if (U.log === 'new') { U.logCat = v; h.defaultValue = v; } syncLog(); return; } // 다시 그리지 않아 키보드가 닫히지 않음
    case 'editlog': U.log = v; break;
    case 'cancellog': U.log = 'new'; break;
    case 'dellog': { const x = S.log.find(y => y.id === U.log); if (!x || !confirm(`${mdT(x.d)} ‘${x.m || catOf(x.c).name}’ 지출을 지울까요? 그달 합계에서도 빠져요.`)) return; S.log = S.log.filter(y => y !== x); logAdd(x.c, x.d, -x.a); U.log = 'new'; save(); toast('지웠어요'); break; }
    case 'savelog': {
      const g = f => $('[data-log="' + f + '"]').value, o = { d: g('d'), c: g('c'), a: num(g('a')), m: g('m').trim() }, old = S.log.find(x => x.id === U.log);
      if (o.a <= 0) { toast('금액을 입력해 주세요'); return focusLog(); }
      if (!isYmd(o.d)) return toast('날짜를 확인해 주세요');
      if (o.d > dstr(new Date()) && !(old && old.d === o.d)) return toast('오늘까지의 지출만 적을 수 있어요');
      if (!catOf(o.c)) return toast('항목을 골라 주세요');
      if ((mget(o.d.slice(0, 7)).amounts[o.c] || 0) + o.a > MAX) return toast('금액이 너무 커요');
      let did = [];
      if (!old) { const ym = o.d.slice(0, 7); S.months[ym] = S.months[ym] || { salary: 0, other: 0, amounts: {} }; did = autoFill(ym); let t = Date.now(); while (S.log.some(x => x.id === 'x' + t)) t++; S.log.push({ id: 'x' + t, ...o }); }
      logAdd(o.c, o.d, o.a); if (old) { logAdd(old.c, old.d, -old.a); Object.assign(old, o); }
      resetLog(); U.log = 'new'; U.inYm = o.d.slice(0, 7); save();
      const c = catOf(o.c), left = (c.budget || 0) - (mget(U.inYm).amounts[o.c] || 0);
      toast(old ? '저장했어요' : `${c.name}에 적었어요` + (did.length ? `. ${did.join(', ')}도 목록 합계로 채웠어요` : c.budget > 0 && U.inYm === ymOf(now) && !S.hide ? ` · 예산 ${left < 0 ? short(-left) + '원 넘음' : short(left) + '원 남음'}` : '')); break;
    }
    case 'logcsv': saveText(`berich-log-${stamp()}.csv`, logCsv(), 'text/csv'); return;
    case 'newsub': U.sub = 'new'; break;
    case 'editsub': U.sub = v; break;
    case 'cancelsub': U.sub = null; break;
    case 'delsub': { if (!confirm('이 항목을 목록에서 삭제할까요? 지난달에 적은 금액은 그대로예요.')) return; syncSubs(() => { S.subs = S.subs.filter(x => x.id !== U.sub); }); U.sub = null; save(); break; }
    case 'savesub': {
      const g = f => $('[data-sub="' + f + '"]').value, o = { name: g('name').trim(), amount: Math.max(0, num(g('amount'))), day: +g('day'), cycle: g('cycle'), mon: +g('mon'), cat: g('cat'), on: g('on') === '1' };
      if (!o.name) return toast('이름을 입력해 주세요');
      if (!o.amount) return toast('금액을 입력해 주세요');
      const n = syncSubs(() => { const old = S.subs.find(x => x.id === U.sub); if (old) Object.assign(old, o); else S.subs.push({ id: 's' + Date.now(), ...o }); });
      U.sub = null; save(); toast(n ? '저장하고 이번 달 금액도 맞췄어요' : '저장했어요'); break;
    }
    case 'fillsub': { const m = S.months[U.inYm] || (S.months[U.inYm] = { salary: 0, other: 0, amounts: {} }); m.amounts[v] = autoSum(v, U.inYm); save(); break; }
    case 'report': case 'back': case 'goset': {
      if (!leaveOk(...FORMS)) return; closeForms(); U.view = { report: 'report', back: 'dash', goset: 'settings' }[act]; if (act === 'report') U.rYear = +v;
      render(true); const c = act === 'goset' && $('#ntf'); scrollTo(0, c ? c.getBoundingClientRect().top + scrollY - 70 : 0); return;
    }
    case 'ryear': U.rYear = Math.max(2000, Math.min(2099, U.rYear + +v)); break;
    case 'ntf':
      if (v === 'on' && !S.ntf.on) { getLn().requestPermissions().then(r => { lnOk = !!r && r.display === 'granted'; if (!lnOk) return toast('휴대폰 설정에서 이 앱의 알림을 허용해 주세요'); S.ntf.on = true; lnSent = ''; save(); render(); toast('알림을 켰어요'); }).catch(() => toast('알림을 켜지 못했어요')); return; }
      S.ntf[v] = !S.ntf[v]; save(); break;
    case 'testntf': getLn().schedule({ notifications: [{ ...NTF_BASE, id: 1, title: '알림이 잘 도착했어요', body: '앞으로 일정이 다가오면 이렇게 알려드릴게요.', extra: { view: 'dash' } }] }).then(() => toast('시험 알림을 보냈어요')).catch(() => toast('알림을 보내지 못했어요. 휴대폰 설정을 확인해 주세요')); return;
    case 'netsrc': S.netSrc = v; save(); break;
    case 'tmode': S.theme.mode = v; save(); applyTheme(); break;
    case 'preset': S.theme.acc = PRESETS[v][0]; S.theme.acc2 = PRESETS[v][1]; save(); applyTheme(); break;
    case 'range': if (U.view === 'acct') U.mRange = +v; else if (U.view === 'assets' ? U.aGran === 'month' : U.period === 'month') U.mRange = +v; else U.yRange = +v; break;
    case 'hide': S.hide = !S.hide; save(); applyTheme(); break;
    case 'newgoal': U.goal = 'new'; break;
    case 'editgoal': U.view = 'assets'; U.goal = v; break;
    case 'cancelgoal': U.goal = null; break;
    case 'delgoal': if (!confirm('이 목표를 삭제할까요?')) return; S.goals = S.goals.filter(g => g.id !== U.goal); U.goal = null; save(); break;
    case 'savegoal': {
      const g = f => $('[data-goal="' + f + '"]').value, target = num(g('target')), due = g('due').trim();
      if (due && !isYm(due)) return toast('기한을 2027-03 형식으로 입력해 주세요');
      if (target <= 0) return toast('목표 금액을 입력해 주세요');
      if (!g('src')) return toast('기준을 골라 주세요');
      const o = { name: g('name').trim() || '내 목표', target, due, src: g('src') };
      if (U.goal === 'new') S.goals.push({ id: 'g' + Date.now(), ...o }); else Object.assign(S.goals.find(x => x.id === U.goal), o);
      U.goal = null; save(); toast('저장했어요'); break;
    }
    case 'newtr': U.tr = 'new'; break;
    case 'edittr': U.tr = v; break;
    case 'canceltr': U.tr = null; break;
    case 'deltr': if (!confirm('이 자동이체를 삭제할까요? 이미 반영된 잔액은 그대로예요.')) return; S.transfers = S.transfers.filter(t => t.id !== U.tr); U.tr = null; save(); break;
    case 'togtr': { const t = S.transfers.find(x => x.id === v); const nx = nextFor(t.day, t); if (!t.on && t.end && nx.slice(0, 7) > t.end) return toast('마지막 달이 지났어요. 눌러서 기간을 늘려 주세요'); t.on = !t.on; if (t.on) t.next = nx; save(); break; }
    case 'undotr': {
      const l = S.tlog.find(x => x.id === v); if (!l) break;
      const gone = [l.from, l.to].some(id => id !== 'ext' && !accOf(id));
      if (!confirm(`${mdT(l.date)} 이체 ${won(l.amount)}을 되돌릴까요?` + (gone ? ' 삭제된 계좌 쪽은 되돌릴 수 없어요.' : ''))) return;
      moveMoney(l.from, l.amount, l.date.slice(0, 7), -(l.cf || 0)); moveMoney(l.to, -l.amount, l.date.slice(0, 7), -(l.ct || 0));
      S.tlog = S.tlog.filter(x => x !== l);
      const lt = S.transfers.find(t => t.id === l.tid); if (lt && lt.last === l.date) lt.last = ''; // 되돌린 달은 이체일을 미루면 다시 이체할 수 있게 함
      save(); toast('되돌렸어요'); break;
    }
    case 'savetr': {
      const g = f => $('[data-tr="' + f + '"]').value, o = { from: g('from'), to: g('to'), amount: num(g('amount')), day: +g('day'), end: g('end').trim() };
      if (o.end && !isYm(o.end)) return toast('마지막 달을 2027-03 형식으로 입력해 주세요');
      if (!o.from || !o.to) return toast('통장을 골라 주세요');
      if (o.from === o.to) return toast('보내는 통장과 받는 통장이 같아요');
      if (o.amount <= 0) return toast('금액을 입력해 주세요');
      const old = S.transfers.find(x => x.id === U.tr), today = dstr(new Date());
      // 이체일을 바꾸거나 멈춤·종료 상태에서 고치면 오늘 이후로 다시 계산
      if (!old || old.day !== o.day || old.next <= today) o.next = nextFor(o.day, old);
      if (o.end && o.end < (o.next || old.next).slice(0, 7)) return toast('마지막 달이 다음 이체일보다 빨라요');
      if (old) Object.assign(old, o); else S.transfers.push({ id: 't' + Date.now(), on: true, last: '', ...o });
      U.tr = null; save(); toast(!old || old.on ? `저장했어요. 다음 이체는 ${mdT(o.next || old.next)}` : '저장했어요. 지금은 멈춘 이체예요'); break;
    }
    case 'editbud': U.bud = true; break;
    case 'cancelbud': U.bud = false; break;
    case 'savebud': document.querySelectorAll('[data-bud]').forEach(i => { S.categories.find(c => c.id === i.dataset.bud).budget = Math.max(0, num(i.value)); }); U.bud = false; save(); toast('저장했어요'); break;
    case 'aview': U.aview = v; break;
    case 'newacc': U.edit = 'new'; break;
    case 'edit': if (U.edit !== v) U.edit = null; render(); U.edit = v; break;
    case 'cancelacc': U.edit = null; break;
    case 'delacc': { const used = S.transfers.filter(t => t.from === U.edit || t.to === U.edit).length, gs = S.goals.filter(g => g.src === U.edit).length; if (!confirm('이 계좌를 삭제할까요?' + (used ? ` 연결된 자동이체 ${used}건도 함께 삭제돼요.` : '') + (gs ? ` 이 계좌를 기준으로 한 목표 ${gs}개는 ‘계좌 전체 잔액’ 기준으로 바뀌어요.` : ''))) return; } S.transfers = S.transfers.filter(t => t.from !== U.edit && t.to !== U.edit); S.accounts = S.accounts.filter(y => y.id !== U.edit); S.goals.forEach(g => { if (g.src === U.edit) g.src = 'acct'; }); U.edit = null; save(); break;
    case 'saveacc': {
      const g = f => $('[data-acc="' + f + '"]').value, bal = num(g('balance'));
      if (!g('bank').trim() && !g('name').trim()) return toast('은행이나 상품명을 입력해 주세요');
      const o = { bank: g('bank').trim(), name: g('name').trim(), kind: g('kind'), balance: bal, cost: Math.max(0, num(g('cost'))), rate: Math.max(0, Math.min(999, rateOf(g('rate')))), monthly: Math.max(0, num(g('monthly'))), start: g('start'), maturity: g('maturity'), comp: g('comp'), tax: g('tax'), memo: g('memo').trim(), color: g('color') };
      if ([o.start, o.maturity].some(v => v && !isYmd(v))) return toast('날짜의 연도를 확인해 주세요 (2099년까지)');
      if (isDep(o) && o.start && o.maturity && o.maturity <= o.start) return toast('만기일이 가입일보다 빨라요');
      let ac; if (U.edit === 'new') { ac = { id: 'a' + Date.now(), hist: {}, ...o }; S.accounts.push(ac); } else { ac = S.accounts.find(y => y.id === U.edit); if (!o.cost && ac.cost < 0) o.cost = ac.cost; Object.assign(ac, o); }
      { const k = ymOf(new Date()); ac.hist = ac.hist || {}; Object.keys(ac.hist).forEach(q => { if (q > k) delete ac.hist[q]; }); ac.hist[k] = bal; } // 시차 등으로 날짜가 전달로 돌아왔으면 뒤 달에 남은 옛 잔액을 지움
      U.edit = null; save(); toast('저장했어요'); break;
    }
    case 'pyears': S.proj.years = +v; save(); break;
    case 'agran': U.aGran = v; break;
    case 'achart': U.aChart = v; break;
    case 'copyprev': { const pk = shiftYm(U.inYm, -1), p = S.months[pk]; if (!hasNum(pk)) return toast('전월 데이터가 없어요'); if (hasNum(U.inYm) && !confirm(`${ymLabel(U.inYm)}에 이미 입력한 금액을 전월 값으로 덮어쓸까요?`)) return; const old = S.months[U.inYm], m = { ...JSON.parse(JSON.stringify(p)), fx: undefined, memo: old && old.memo || '' }, lg = logOf(pk).length;
      // 전월에 바로 적은 지출은 빼고, 이 달에 바로 적은 지출은 그대로 더해 둠
      S.categories.forEach(c => { const was = m.amounts[c.id] || 0, L = logSum(c.id, pk), v = (L ? Math.max(0, was - L) : was) + logSum(c.id, U.inYm); if (v) m.amounts[c.id] = v; else delete m.amounts[c.id]; });
      S.months[U.inYm] = m; toast(lg ? '바로 적은 지출은 빼고 전월 값을 복사했어요' : '전월 값을 복사했어요'); autoFill(U.inYm); tidyMonth(U.inYm); save(); break; }
    case 'clearmonth': { const n = logOf(U.inYm).length; if ((S.months[U.inYm] || n) && !confirm(`${ymLabel(U.inYm)}에 입력한 내용을 모두 지울까요?` + (n ? ` 바로 적은 지출 ${n}건도 함께 지워져요.` : ''))) return; delete S.months[U.inYm]; S.log = S.log.filter(x => !x.d.startsWith(U.inYm)); save(); break; }
    case 'addcat': S.categories.push({ id: 'c' + Date.now(), name: '새 항목', type: 'expense', color: '#94a3b8' }); save(); break;
    case 'delcat': { const n = S.log.filter(x => x.c === S.categories[v].id).length; if (!confirm(`‘${S.categories[v].name}’ 항목과 입력된 금액을 삭제할까요?` + (n ? ` 바로 적은 지출 ${n}건도 함께 지워져요.` : ''))) return; }
      { const id = S.categories[v].id; S.categories.splice(v, 1); Object.values(S.months).forEach(m => delete m.amounts[id]); S.subs.forEach(x => { if (x.cat === id) x.cat = ''; }); S.log = S.log.filter(x => x.c !== id); save(); } break;
    case 'update': return checkUpdate();
    case 'export': saveText(`berich-backup-${stamp()}.json`, JSON.stringify(S, null, 1), 'application/json'); return;
    case 'csv': saveText(`berich-${stamp()}.csv`, toCsv(), 'text/csv'); return;
    case 'import': return $('#file').click();
    case 'pin': getWg().pin({ type: v }).then(r => toast(r && r.ok ? '홈 화면에 놓을 위젯을 확인해 주세요' : '이 홈 화면은 바로 추가할 수 없어요. 홈 화면을 길게 눌러 추가해 주세요')).catch(() => toast('위젯을 추가하지 못했어요')); return;
    case 'clearbak': if (!confirm('자동 백업을 모두 지울까요? 지금 데이터는 그대로예요.')) return; localStorage.removeItem(BAK); toast('자동 백업을 지웠어요'); break;
    case 'restore': {
      const b = bakL[v]; if (!b || !confirm('지금 데이터를 이 자동 백업으로 바꿀까요? 지금 데이터도 자동 백업에 남아요.')) return;
      const old = S; try { const d = norm(JSON.parse(b.data)); snap('되돌리기 전'); S = d; fixS(); } catch { return toast('이 백업은 읽을 수 없어요'); }
      runTransfers(); if (!save()) { S = old; return toast('저장하지 못해 되돌리지 않았어요'); }
      applyTheme(); toast('자동 백업으로 되돌렸어요'); break;
    }
    case 'reset': if (confirm('모든 데이터를 삭제합니다. 계속할까요? 지금 데이터는 자동 백업에 남아 되돌릴 수 있어요.')) { snap('초기화 전'); S = norm(null); fixS(); save(); applyTheme(); toast('초기화했어요'); } else return; break;
  }
  render();
  if (form) { // 연 폼이 화면 밖이면 보이게 이동
    const f = $(`#main [data-${form}]`), r = f && f.getBoundingClientRect();
    if (r && (r.top < 60 || r.bottom > innerHeight - 160)) scrollTo(0, scrollY + r.top - Math.min(120, innerHeight / 4));
  }
});
document.addEventListener('input', e => {
  const pf = e.target.dataset.proj;
  if (pf) {
    if (pf === 'rate') S.proj.rate = Math.max(0, Math.min(30, rateOf(e.target.value)));
    else { const n = moneyInput(e.target, e); S.proj[pf] = pf === 'add' ? Math.max(0, n) : /\d/.test(e.target.value) ? n : null; }
    save();
    const old = $('#projout [data-plot]'); if (old) PLOTS.length = +old.dataset.plot; // 예측 그래프는 늘 마지막에 그려지므로 그 자리에 다시 넣음
    $('#projout').innerHTML = projOut(); fit(); return;
  }
  if (e.target.dataset.cat !== undefined && e.target.dataset.f === 'name') { const c = S.categories[e.target.dataset.cat]; if (c) { c.name = e.target.value.trim() || '항목'; save(); } return; } // 칸을 벗어나기 전에 앱이 꺼져도 남게 함
  if (e.target.id === 'opening') { S.opening = moneyInput(e.target, e); save(); return; } // ±로 바꾼 값은 change가 오지 않으므로 바로 저장
  if (e.target.dataset.money !== undefined) { moneyInput(e.target, e); return; }
  if (e.target.id === 'pklimit') { // 비우면 기본 한도로. 직접 만든 한도는 기본값이 없으므로 고치기 전 금액으로 (한 글자씩 지우면 마지막 숫자가 남지 않게)
    const c = capGet(), n = Math.max(0, moneyInput(e.target, e)); c.box.limit = n || (c.id === 'perk' ? PERK_LIMIT : (CAP_DEF().find(x => x.id === c.id) || { limit: num(e.target.defaultValue) }).limit); save(); updatePerk(); return; }
  const pk = e.target.dataset.pk;
  if (pk) { // 0을 적은 달은 '안 쓴 달', 빈칸은 '아직 안 적은 달'
    const P = capGet().months, n = Math.max(0, moneyInput(e.target, e)), m = P[pk] || (P[pk] = {});
    if (/\d/.test(e.target.value)) m[e.target.dataset.shop] = n; else delete m[e.target.dataset.shop];
    if (!Object.keys(m).length) delete P[pk];
    save(); updatePerk(pk); return;
  }
  const th = e.target.dataset.theme;
  if (th === 'pad') { S.theme.pad = +e.target.value; $('#padv').textContent = e.target.value + 'px'; applyTheme(); return; }
  if (th) { S.theme[th] = e.target.value; applyTheme(); return; }
  if (e.target.id === 'memo') { const m = S.months[U.inYm] || (S.months[U.inYm] = { salary: 0, other: 0, amounts: {} }); m.memo = e.target.value; tidyMonth(U.inYm); save(); return; }
  const k = e.target.dataset.in; if (!k) return;
  const val = moneyInput(e.target, e);
  const m = S.months[U.inYm] || (S.months[U.inYm] = { salary: 0, other: 0, amounts: {} });
  if (k === 'salary' || k === 'other') m[k] = val; else m.amounts[k] = val;
  if (val) autoFill(U.inYm, k);
  tidyMonth(U.inYm); save(); updateRemain();
});
document.addEventListener('input', e => fitIn(e.target));
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.acc === 'kind') { const c = $('[data-acc="color"]'); if (c) c.value = kindOf(t.value)[2]; syncAcc(); }
  else if (t.dataset.proj) { const v = S.proj[t.dataset.proj]; t.value = t.dataset.proj === 'monthly' ? (v === null ? '' : v.toLocaleString('ko-KR')) : v ? v.toLocaleString('ko-KR', { maximumFractionDigits: 10 }) : ''; } // 칸에도 계산에 쓰는 값을 보여 줌
  else if (t.dataset.theme) { save(); render(); }
  else if (t.dataset.sub === 'cycle') syncSub();
  else if (t.dataset.ntf) { S.ntf.hour = +t.value; save(); render(); }
  else if (t.id === 'pklimit') { t.value = t.defaultValue = capGet().limit.toLocaleString('ko-KR'); toast('저장됨'); }
  else if (t.dataset.pk) { const v = (capGet().months[t.dataset.pk] || {})[t.dataset.shop]; t.value = v === undefined ? '' : v.toLocaleString('ko-KR'); }
  else if (t.id === 'wcap') { S.wcap = t.value; save(); wgPreviews(); toast('위젯에 보일 한도를 바꿨어요'); }
  else if (t.id === 'opening') { S.opening = num(t.value); save(); t.value = S.opening ? S.opening.toLocaleString('ko-KR') : ''; toast('저장됨'); }
  else if (t.dataset.cat !== undefined) { const x = t.value.trim() || '항목'; if (!S.categories[t.dataset.cat]) return; S.categories[t.dataset.cat][t.dataset.f] = x; if (t.value !== x) t.value = x; save(); toast('저장됨'); }
  else if (t.id === 'file' && t.files[0]) {
    t.files[0].text().then(txt => {
      const d = JSON.parse(txt);
      if (!d || !Array.isArray(d.categories) || !d.months || typeof d.months !== 'object' || Array.isArray(d.months)) throw 0;
      const next = norm(d);
      if ((allKeys().length || S.accounts.length || S.goals.length || S.opening || S.subs.length || S.log.length || [S.perk, ...S.caps].some(c => Object.keys(c.months).length)) && !confirm('지금 데이터를 지우고 백업 내용으로 바꿀까요?')) return;
      snap('불러오기 전');
      const old = S; S = next; fixS(); const n = runTransfers();
      if (!save()) { S = old; return toast('저장하지 못해 백업을 불러오지 않았어요'); }
      applyTheme(); render(); toast('불러왔어요' + (n ? ` · 자동이체 ${n}건 반영` : ''));
    }).catch(() => toast('올바른 백업 파일이 아니에요')).finally(() => { t.value = ''; });
  }
});

const applied = runTransfers();
render(true);
if (applied) toast(`자동이체 ${applied}건을 잔액에 반영했어요`);
// 앱을 켜 둔 채 날짜가 바뀌면 오늘 날짜와 이체를 반영 (입력 중이면 끝난 뒤에)
function rollover() {
  if (document.hidden || dstr(new Date()) === dstr(now)) return;
  if (U.view === 'perk' && isTyping()) updatePerk(); // 할인 칸에 적는 중이면 남은 달 계산만 새 날짜로 맞춤
  const d = $('[data-log="d"]'); if (d && U.log === 'new' && !edited(d)) { d.max = d.defaultValue = dstr(new Date()); d.value = d.defaultValue; } // 금액을 적는 중이어도 날짜는 오늘로
  if (anyForm() || isTyping()) return;
  catchUp();
}
const late = () => { if (dstr(new Date()) !== dstr(now)) catchUp(); }; // 자동 확인(30초)을 기다리지 않고 바로 반영
function catchUp() {
  const d = new Date(), old = ymOf(now), cur = ymOf(d); now = d;
  if (U.ym === old) U.ym = cur; if (U.inYm === old) U.inYm = cur; if (U.pYear === +old.slice(0, 4)) U.pYear = +cur.slice(0, 4); if (U.rYear === +old.slice(0, 4) && U.view !== 'report') U.rYear = +cur.slice(0, 4);
  const n = runTransfers(); render(); queueWidget(); if (n) toast(`자동이체 ${n}건을 잔액에 반영했어요`);
}
document.addEventListener('visibilitychange', rollover);
document.addEventListener('visibilitychange', () => { if (document.hidden) { pushWidget(); if (lnTimer) pushNtf(); } else { fit(); checkLn(); } });
if (getWg()) {
  pushWidget();
  try { getWg().addListener('open', openView); getWg().launchView().then(openView).catch(() => {}); } catch (e) {}
}
if (getLn()) {
  const p = getLn();
  try { p.addListener('localNotificationActionPerformed', e => openView(e && e.notification && e.notification.extra)); } catch (e) {}
  Promise.resolve(p.createChannel({ id: 'berich', name: '일정 알림', description: '만기·이체·결제일·월말 입력', importance: 3 })).catch(() => {}).then(checkLn);
}
setInterval(rollover, 30000);
// 다른 탭에서 바꾼 내용을 받아 와 서로 덮어쓰지 않게 함
addEventListener('storage', e => { if (e.key === KEY || e.key === null) {
  S = load(); fixS();
  if (U.view === 'settings' && isTyping()) document.activeElement.blur(); // 적던 값은 새 데이터 위에 저장
  applyTheme(); render();
} });
// 폼에서 엔터: PC는 저장, 휴대폰은 키보드만 닫음
document.addEventListener('keydown', e => {
  const d = e.target.dataset || {}, f = FORMS.find(k => d[k] !== undefined);
  if (e.key !== 'Enter' || e.isComposing || !f || e.target.tagName !== 'INPUT' || e.target.type === 'color') return;
  if (!matchMedia('(pointer:fine)').matches) return e.target.blur();
  if (!e.target.list) $(`[data-act=save${f}]`).click();
});
// 항목 칩을 눌러도 금액 칸의 키보드가 닫히지 않게 함
document.addEventListener('mousedown', e => { if (e.target.closest && e.target.closest('.lc button')) e.preventDefault(); });
// 눌러서 여는 카드도 키보드로 열 수 있게 함
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('div[role=button]')) { e.preventDefault(); e.target.click(); } });
if (!NATIVE && 'serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').then(r => { swReg = r; }).catch(() => {});
}
