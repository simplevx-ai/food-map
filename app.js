// 전국 방송 맛집 지도 v1.3.1 — 카카오 없이 동작 (키 필요 없음)
// 지도: 오픈스트리트맵(Leaflet) · 가게 목록·위치: tv.js (방송·유튜브에 나온 가게를 미리 모아 위치까지 넣어 둔 것)
// 저장하는 것은 이 폰의 설정·최근 검색어뿐.
const APP_VERSION = '1.4.4';
const $ = (s, r = document) => r.querySelector(s);
const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LS = { prefs: 'fm-prefs3', recent: 'fm-recent', my: 'fm-my' };

// 방송 이름·색·설명 (tv.js 의 s 값). 앞의 다섯 채널은 꼭 넣는 맛집 유튜브(사장님 지정 12-12)
const SHOWS = {
  mk: { label: '성시경 먹을텐데', short: '먹을텐데', c: '#6d28d9', pick: 1, desc: '오래된 노포와 숨은 맛집 발굴 · 음식에 대한 구체적인 설명 · 유명하지 않은 식당도 소개' },
  tg: { label: '풍자 또간집', short: '또간집', c: '#be185d', pick: 1, desc: '지역별 맛집 발굴 · 현지인 추천과 실제 방문 · 젊은 층 맛집 방문에 영향력' },
  tz: { label: '쯔양', short: '쯔양', c: '#ea580c', pick: 1, desc: '전국 지역 맛집 탐방 · 시장·골목식당·전통음식 · 지역별 맛집 찾을 때 유용' },
  cz: { label: '최자로드', short: '최자로드', c: '#7f1d1d', pick: 1, desc: '음식에 대한 전문적인 접근 · 고기·술집·노포 중심 · 음식 자체를 좋아하는 사람에게' },
  ks: { label: '김사원세끼', short: '김사원세끼', c: '#0f766e', pick: 1, desc: '직장인이 좋아하는 식당 · 가성비 좋은 식당 · 동네 숨은 맛집과 노포 발굴' },
  bb: { label: '허영만 백반기행', short: '백반기행', c: '#047857', desc: '허영만이 전국 백반·향토 음식집을 찾아감 (TV조선)' },
  dl: { label: '생활의 달인', short: '생활의달인', c: '#1d4ed8', desc: '한 가지 음식을 오래 만든 달인의 가게 (SBS)' },
  jh: { label: '전현무계획', short: '전현무계획', c: '#0e7490', desc: '전현무·곽튜브가 지역 맛집을 찾아감 (MBN·채널S)' },
  js: { label: '줄서는식당', short: '줄서는식당', c: '#b45309', desc: '줄 서서 먹는 인기 식당 (tvN)' },
  tb: { label: '토요일은 밥이 좋아', short: '토밥', c: '#4d7c0f', desc: '전국 맛집 먹방 여행' },
  mn: { label: '맛있는 녀석들', short: '맛있는녀석들', c: '#a16207', desc: '맛집 먹방 예능' },
  pk: { label: '백종원 시장 가오', short: '백종원', c: '#1e3a8a', desc: '백종원이 전국 시장 맛집을 찾아감 (유튜브)' },
  bw: { label: '흑백요리사', short: '흑백요리사', c: '#111827', desc: '넷플릭스 흑백요리사 시즌1 백수저 셰프의 식당' },
};
// 테마 지도 (v1.4.0) — 가게 이름·메뉴·방송 제목으로 나눔(tv.js 의 t 값)
const THEMES = {
  nopo: ['🏚 노포', '오래된 집 · 대를 이은 집'], gasung: ['💰 가성비', '양 많고 값 착한 집 (김사원세끼 가게 포함)'],
  honbap: ['🍚 혼밥', '혼자 먹기 편한 국밥·백반·면·덮밥'], date: ['💑 데이트·분위기', '파스타·스테이크·오마카세·브런치'],
  meat: ['🥩 고기', '갈비·삼겹·한우·곱창·막창'], sul: ['🍶 술집·포차', '안주 맛집 · 포차 · 가맥집'],
  gukbap: ['🍲 국밥·해장', '국밥·곰탕·감자탕·찌개'], noodle: ['🍜 면', '냉면·칼국수·짬뽕·라멘'],
  bunsik: ['🌶 분식·유행 음식', '떡볶이·마라·김밥·튀김'], dessert: ['🍰 디저트·카페·빵', '사진 찍기 좋은 카페·빵집·디저트'],
  sea: ['🐟 회·해산물', '회·게장·장어·해물'], baekban: ['🍱 백반·한식', '백반·한정식·가정식·비빔밥'],
  china: ['🥟 중식', '짜장·짬뽕·탕수육·만두'], west: ['🍕 양식·치킨', '돈가스·피자·버거·통닭'],
};
const hasT = (p, t) => p.th.includes(t);
const AGES = {
  a10: ['👧 10대 추천', '떡볶이·마라 같은 유행 음식, 디저트·카페 (친구랑 사진 찍기 좋은 곳)', (p) => hasT(p, 'bunsik') || hasT(p, 'dessert')],
  a20: ['🧑 20대 추천', '맛집 유튜버가 간 집 · 데이트 · 가성비', (p) => p.shows.some((x) => SHOWS[x] && SHOWS[x].pick) || hasT(p, 'date') || hasT(p, 'gasung')],
  a30: ['👨‍👩‍👧 30대 추천', '가족·직장 모임: 고기·회·한식·국밥 (여러 방송에 나온 집이 위로)', (p) => ['meat', 'sea', 'baekban', 'gukbap'].some((t) => hasT(p, t))],
};
const showOf = (s) => SHOWS[s] || { label: s, short: s, c: '#475569' };

function jget(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
const jset = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { toast('폰 저장 공간이 꽉 차서 저장하지 못했어요'); } };
let P = Object.assign({ show: 'all', sort: 'multi', theme: '' }, jget(LS.prefs, {}));
const saveP = () => jset(LS.prefs, P);

let toastT;
function toast(t, ms = 2400) { const el = $('#toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), ms); }

// ── 가게 목록 준비 ──
const LONG = [['서울특별시', '서울'], ['부산광역시', '부산'], ['대구광역시', '대구'], ['인천광역시', '인천'], ['광주광역시', '광주'], ['대전광역시', '대전'], ['울산광역시', '울산'],
  ['세종특별자치시', '세종'], ['경기도', '경기'], ['강원특별자치도', '강원'], ['강원도', '강원'], ['충청북도', '충북'], ['충청남도', '충남'], ['전북특별자치도', '전북'],
  ['전라북도', '전북'], ['전라남도', '전남'], ['경상북도', '경북'], ['경상남도', '경남'], ['제주특별자치도', '제주']];
function normArea(t) { let s = ' ' + String(t || '').replace(/[,()]/g, ' ') + ' '; LONG.forEach(([a, b]) => { s = s.split(' ' + a + ' ').join(' ' + b + ' '); }); return s.replace(/\s+/g, ' ').trim(); }
// "수성구"→"수성", "경산시"→"경산" (두 글자 이름은 그대로)
const stem = (w) => (w.length > 2 ? w.replace(/(특별시|광역시|특별자치시|특별자치도|시|군|구|읍|면|동)$/, '') : w);
// 가게 고유 번호(이름+주소) — 목록을 다시 만들어도 같은 가게는 같은 번호 → 내 지도·공유 링크에 씀
function keyOf(p) { let h = 0x811c9dc5; const t = p.n + '|' + p.a; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h.toString(36); }
const PL = (window.TV_PLACES || []).map((p, i) => {
  const shows = [...new Set(p.e.map((x) => x.s))];
  const last = p.e.reduce((m, x) => (x.d && x.d > m ? x.d : m), '');
  return Object.assign(p, { i, shows, last, words: normArea(p.a).split(' '), nk: p.n.replace(/\s/g, '').toLowerCase(), has: p.y != null, th: p.t ? p.t.split(',') : [], key: keyOf(p) });
});

// 지역 이름(시·도, 시·군·구, 읍·면·동) 모음 — 지역 이름으로 찾을 때는 주소만 봄 ("대구" 가 "대구탕" 에 걸리지 않게)
const AREA = new Set();
PL.forEach((p) => p.words.slice(0, 4).forEach((w) => { if (/(시|군|구|읍|면|동|가|리)$/.test(w) || /^(서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주)$/.test(w)) AREA.add(stem(w)); }));
const isArea = (t) => { const st = stem(t); for (const a of AREA) if (a.startsWith(st)) return true; return false; };
function matchQuery(p, q) {
  const toks = normArea(q).split(' ').filter(Boolean);
  if (!toks.length) return true;
  const nq = q.replace(/\s/g, '').toLowerCase();
  if (nq.length >= 2 && !toks.every(isArea) && p.nk.includes(nq)) return true; // 가게 이름 그대로
  return toks.every((t) => {
    const st = stem(t);
    if (p.words.some((w) => w.startsWith(st))) return true;
    return !isArea(t) && t.length >= 2 && p.nk.includes(t.toLowerCase()); // 지역 이름이 아닐 때만 가게 이름에서 찾기
  });
}
const showOk = (p) => P.show === 'all' || (P.show === 'multi' ? p.shows.length >= 2 : P.show === 'my' ? myKeys().has(p.key) : P.show === 'shared' ? !!SHARED && SHARED.keys.includes(p.key) : p.shows.includes(P.show));
const themeOk = (p) => !P.theme || P.show === 'my' || P.show === 'shared' || (AGES[P.theme] ? AGES[P.theme][2](p) : hasT(p, P.theme));

// ── 내 맛집 지도 (직접 만들어 공유하는 테마 지도) ──
let MY = jget(LS.my, null) || { cur: '가고 싶은 곳', lists: { '가고 싶은 곳': [], '가 봤어요': [] } };
const saveMy = () => jset(LS.my, MY);
const myKeys = () => new Set(MY.lists[MY.cur] || []);
const inAnyMy = (k) => Object.values(MY.lists).some((l) => l.includes(k));
let SHARED = null; // 받은 지도 { name, keys }
(function readShare() {
  const m = location.hash.match(/^#my=([^~]*)~([0-9a-z.]+)$/);
  if (!m) return;
  try { SHARED = { name: decodeURIComponent(m[1]).slice(0, 40) || '받은 맛집 지도', keys: m[2].split('.').filter(Boolean).slice(0, 300) }; P.show = 'shared'; } catch (e) { SHARED = null; }
})();
function shareLink(name, keys) { return location.origin + location.pathname + '#my=' + encodeURIComponent(name) + '~' + keys.join('.'); }
async function shareMy(name, keys) {
  if (!keys.length) { toast('담은 가게가 없어요. 가게를 눌러 ❤️ 내 지도에 담기를 먼저 해 주세요'); return; }
  const url = shareLink(name, keys);
  const text = `📍 ${name} — 맛집 ${keys.length}곳 (전국 방송 맛집 지도)`;
  try { if (navigator.share) { await navigator.share({ title: name, text, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text + '\n' + url); toast('🔗 공유 링크를 복사했어요. 카톡에 붙여넣기 하세요'); } catch (e) { prompt('이 링크를 복사하세요', url); }
}
function openMyPick(p) {
  const names = Object.keys(MY.lists);
  $('#modal').innerHTML = `<div class="box">
    <h2>❤️ 내 지도에 담기</h2>
    <div class="note"><b>${esc(p.n)}</b>을(를) 담을 지도를 고르세요. 지도는 여러 개 만들 수 있어요. 예: 대구 노포 지도, 혼밥 지도, 데이트 코스</div>
    ${names.map((n, i) => `<label class="mycheck"><input type="checkbox" data-n="${i}" ${MY.lists[n].includes(p.key) ? 'checked' : ''}> ${esc(n)} <span class="muted small">${MY.lists[n].length}곳</span></label>`).join('')}
    <div class="row2"><input id="newMy" maxlength="30" placeholder="새 지도 이름 (예: 대구 노포 지도)"><button class="btn" id="addMy">+ 만들기</button></div>
    <button class="btn primary block" id="myOk">확인</button>
  </div>`;
  $('#modal').classList.remove('hide');
  $('#addMy').onclick = () => {
    const n = $('#newMy').value.trim().replace(/[~#]/g, '');
    if (!n) return;
    if (!MY.lists[n]) MY.lists[n] = [p.key];
    saveMy(); openMyPick(p);
  };
  $('#myOk').onclick = () => {
    $('#modal').querySelectorAll('[data-n]').forEach((c) => {
      const l = MY.lists[names[+c.dataset.n]]; const at = l.indexOf(p.key);
      if (c.checked && at < 0) l.push(p.key); if (!c.checked && at >= 0) l.splice(at, 1);
    });
    saveMy(); $('#modal').classList.add('hide'); drawCats();
    const b = $('#myBtn'); if (b) b.textContent = inAnyMy(p.key) ? '❤️ 내 지도에 담김' : '🤍 내 지도에 담기';
    toast(inAnyMy(p.key) ? '❤️ 내 지도에 담았어요' : '내 지도에서 뺐어요');
    if (P.show === 'my') search(lastQ);
  };
  $('#modal').onclick = (e) => { if (e.target.id === 'modal') $('#modal').classList.add('hide'); };
}

// ── 지도 ──
let map, layer, meMarker, me = null, results = [], markers = [], lastQ = { q: '' }, autoT = 0;
const auto = () => { autoT = Date.now(); }; // 앱이 지도를 움직인 때(이때는 '지금 지도 안' 버튼을 띄우지 않음)
function initMap() {
  auto(); map = L.map('map', { zoomControl: false }).setView([36.2, 127.8], 7);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }).addTo(map);
  L.control.zoom({ position: 'bottomright' }).addTo(map);
  layer = L.layerGroup().addTo(map);
  const showRedo = () => $('#redo').classList.remove('hide');
  map.on('dragend', showRedo); // 손으로 끌었을 때
  map.on('zoomend', () => { if (Date.now() - autoT > 2500) showRedo(); }); // 손으로 확대·축소했을 때
  map.on('click', () => { closeDetail(); $('#sheet').classList.remove('open'); });
  map.on('moveend', () => drawPins());
}
function fitTo(list) {
  const pts = list.filter((p) => p.has).map((p) => [p.y, p.x]);
  if (me && lastQ.near) pts.push([me.y, me.x]);
  if (!pts.length) return;
  auto();
  if (pts.length === 1) map.setView(pts[0], 15, { animate: false }); else map.fitBounds(pts, { padding: [40, 40], maxZoom: 15, animate: false });
}
function pinIcon(p, k, sel) {
  const n = p.shows.length;
  const c = n >= 2 ? '#dc2626' : showOf(p.shows[0]).c;
  // 순위는 99위까지만 숫자로(큰 숫자는 묶음 수처럼 보여서), 그 뒤는 방송 이름
  const lab = k < 99 ? (k + 1) + '위' : esc(showOf(p.shows[0]).short);
  return L.divIcon({ className: '', iconSize: null, html: `<div class="pin${sel ? ' sel' : ''}" style="background:${c}">${lab}${n >= 2 ? `<small> 📺${n}</small>` : ''}</div>` });
}
// 지도 핀: 결과 전부를 그림. 화면에서 가까운 가게끼리는 숫자 동그라미로 묶고, 누르면 확대
const CELL = 76; // 묶는 칸 크기(화면 점)
function clusterIcon(n, top) {
  const sz = n >= 1000 ? 54 : n >= 100 ? 46 : n >= 10 ? 38 : 32;
  return L.divIcon({ className: '', iconSize: [sz, sz], iconAnchor: [sz / 2, sz / 2], html: `<div class="clu${top ? ' top' : ''}" style="width:${sz}px;height:${sz}px">${n}</div>` });
}
function drawPins() {
  layer.clearLayers(); markers = [];
  if (!map) return;
  const z = map.getZoom(), b = map.getBounds().pad(0.25);
  const cells = new Map();
  results.forEach((p, k) => {
    if (!p.has || !b.contains([p.y, p.x])) return;
    const pt = map.project([p.y, p.x], z);
    const key = z >= 17 ? 'k' + k : Math.floor(pt.x / CELL) + ',' + Math.floor(pt.y / CELL);
    let c = cells.get(key); if (!c) { c = { ks: [] }; cells.set(key, c); }
    c.ks.push(k);
  });
  cells.forEach((c) => {
    if (c.ks.length === 1 || c.ks.includes(selK) && c.ks.length <= 3) {
      c.ks.forEach((k) => {
        const p = results[k];
        const m = L.marker([p.y, p.x], { icon: pinIcon(p, k, k === selK), zIndexOffset: (k === selK ? 20000 : 10000) - Math.min(k, 9999), keyboard: false }).addTo(layer);
        m.on('click', (e) => { L.DomEvent.stopPropagation(e); openDetail(k); });
        markers[k] = m;
      });
      return;
    }
    let y = 0, x = 0, top = false;
    c.ks.forEach((k) => { y += results[k].y; x += results[k].x; if (results[k].shows.length >= 2) top = true; });
    const n = c.ks.length;
    const m = L.marker([y / n, x / n], { icon: clusterIcon(n, top), zIndexOffset: n, keyboard: false }).addTo(layer);
    m.on('click', (e) => {
      L.DomEvent.stopPropagation(e);
      const pts = c.ks.map((k) => [results[k].y, results[k].x]);
      const bb = L.latLngBounds(pts);
      const tz = Math.min(18, Math.max(z + 1, Math.min(z + 3, map.getBoundsZoom(bb, false, L.point(100, 100)))));
      auto();
      map.setView(bb.getCenter(), tz, { animate: false });
    });
  });
}

// ── 찾기 ──
const distM = (a, b) => { const r = Math.PI / 180, h = Math.sin((b.y - a.y) * r / 2) ** 2 + Math.cos(a.y * r) * Math.cos(b.y * r) * Math.sin((b.x - a.x) * r / 2) ** 2; return Math.round(2 * 6371000 * Math.asin(Math.sqrt(h))); };
const fmtDist = (m) => (m >= 1000 ? (m / 1000).toFixed(m >= 10000 ? 0 : 1) + 'km' : m + 'm');
const byDate = (a, b) => (b.last > a.last ? 1 : b.last < a.last ? -1 : 0);
function sortList(list) {
  if ((P.sort === 'dist' && me) || lastQ.near) return list.sort((a, b) => a.dist - b.dist);
  if (P.sort === 'new') return list.sort((a, b) => byDate(a, b) || b.shows.length - a.shows.length);
  return list.sort((a, b) => b.shows.length - a.shows.length || b.e.length - a.e.length || byDate(a, b));
}
let findNo = 0; // 찾기를 할 때마다 1씩 — 늦게 잡힌 내 위치가 그사이 새로 찾은 화면을 덮어쓰지 않게
function search(opt = {}) {
  findNo++;
  closeDetail(); $('#redo').classList.add('hide');
  lastQ = Object.assign({ q: '' }, opt);
  let list = PL.filter((p) => showOk(p) && themeOk(p));
  let place = P.show === 'my' ? '❤️ ' + MY.cur : P.show === 'shared' && SHARED ? '📩 ' + SHARED.name : '전국';
  if (me) list.forEach((p) => { p.dist = p.has ? distM(me, p) : 1e9; });
  if (lastQ.bounds) {
    const b = lastQ.bounds; list = list.filter((p) => p.has && b.contains([p.y, p.x])); place = '지금 지도 안';
  } else if (lastQ.near && me) {
    let r = 5000; let near = list.filter((p) => p.dist <= r);
    while (near.length < 10 && r < 80000) { r *= 2; near = list.filter((p) => p.dist <= r); }
    list = near; place = `내 주변 ${fmtDist(r)}`;
  } else if (lastQ.q.trim()) {
    list = list.filter((p) => matchQuery(p, lastQ.q)); place = `“${lastQ.q.trim()}”`;
    addRecent(lastQ.q.trim());
  }
  results = sortList(list);
  lastQ.place = place;
  drawPins(); drawList();
  if (!lastQ.bounds) fitTo(results);
}

function sortName() { return lastQ.near || (P.sort === 'dist' && me) ? '가까운 순' : P.sort === 'new' ? '최신 방송순' : '방송 많이 나온 순'; }
function itemHTML(p, k) {
  const badges = p.shows.map((s) => `<span class="show" style="background:${showOf(s).c}">${esc(showOf(s).short)}</span>`).join(' ');
  const menu = (p.e.find((x) => x.m) || {}).m;
  const addr = p.a.split(' ').slice(0, 3).join(' ');
  return `<div class="item" data-k="${k}">
    <span class="rank${p.shows.length >= 2 ? ' multi' : ''}">${k + 1}</span>
    <div style="min-width:0;flex:1">
      <div class="nm">${esc(p.n)}${p.shows.length >= 2 ? ` <span class="multi-tag">📺 방송 ${p.shows.length}곳</span>` : ''}</div>
      <div class="sub">${badges}${menu ? ` · ${esc(menu)}` : ''}</div>
      <div class="sub">${esc(addr)}${p.dist != null && p.dist < 1e9 && (lastQ.near || P.sort === 'dist') ? ` · ${fmtDist(p.dist)}` : ''}${!p.has ? ' · <span class="nopin">지도 위치 없음</span>' : ''}</div>
    </div></div>`;
}
const PAGE = 100;
let shown = PAGE;
function drawList() {
  shown = PAGE;
  const multi = results.filter((p) => p.shows.length >= 2).length;
  $('#sumline').innerHTML = results.length
    ? `<b>📺 ${esc(lastQ.place)} ${results.length}곳</b> <span class="muted small">· ${sortName()}${multi ? ` · 🏆 여러 방송 ${multi}곳` : ''}</span>`
    : '방송에 나온 가게를 못 찾았어요';
  const sh = SHOWS[P.show];
  if (sh && sh.desc) $('#sumline').innerHTML += `<div class="showdesc"><span class="show" style="background:${sh.c}">${esc(sh.label)}</span> ${esc(sh.desc)}</div>`;
  const th = AGES[P.theme] || THEMES[P.theme];
  if (th && P.show !== 'my' && P.show !== 'shared') $('#sumline').innerHTML += `<div class="showdesc"><span class="tchip">${esc(th[0])}</span> ${esc(th[1])}</div>`;
  if (P.show === 'my') {
    $('#sumline').innerHTML += `<div class="mybar"><select id="mySel">${Object.keys(MY.lists).map((n) => `<option ${n === MY.cur ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
      <button class="btn" id="myShare">🔗 공유</button><button class="btn" id="myDel">🗑</button></div>`;
  } else if (P.show === 'shared' && SHARED) {
    $('#sumline').innerHTML += `<div class="mybar"><span class="small">📩 받은 지도 <b>${esc(SHARED.name)}</b></span><button class="btn" id="mySave">❤️ 내 지도로 저장</button></div>`;
  }
  const reg = !lastQ.near && !lastQ.bounds && lastQ.q.trim() && normArea(lastQ.q).split(' ').filter(Boolean).every(isArea) ? normArea(lastQ.q).split(' ').filter(Boolean).pop() : '';
  if (reg) {
    const r = stem(reg).length >= 2 ? stem(reg) : reg;
    const tags = ['맛집', '현지인맛집', '숨은맛집', '노포', '가성비맛집', '데이트맛집'].map((t) => `<a href="https://www.instagram.com/explore/tags/${encodeURIComponent(r + t)}/" target="_blank" rel="noopener">#${esc(r + t)}</a>`).join('');
    $('#sumline').innerHTML += `<div class="snsrow"><b>📱 SNS에서 더 찾기</b> ${tags}
      <a href="https://www.tiktok.com/search?q=${encodeURIComponent(r + ' 맛집')}" target="_blank" rel="noopener">틱톡</a>
      <a href="https://www.youtube.com/results?search_query=${encodeURIComponent(r + ' 맛집 shorts')}" target="_blank" rel="noopener">쇼츠</a></div>`;
  }
  wireMyBar();
  renderList();
}
function wireMyBar() {
  if ($('#mySel')) $('#mySel').onchange = (e) => { MY.cur = e.target.value; saveMy(); drawCats(); search(lastQ); };
  if ($('#myShare')) $('#myShare').onclick = () => shareMy(MY.cur, [...myKeys()]);
  if ($('#myDel')) $('#myDel').onclick = () => {
    if (Object.keys(MY.lists).length <= 1) { toast('지도가 하나뿐이라 지울 수 없어요'); return; }
    if (!confirm(`“${MY.cur}” 지도를 지울까요? 담은 가게 목록이 없어져요.`)) return;
    delete MY.lists[MY.cur]; MY.cur = Object.keys(MY.lists)[0]; saveMy(); drawCats(); search(lastQ);
  };
  if ($('#mySave')) $('#mySave').onclick = () => {
    let n = SHARED.name; while (MY.lists[n]) n += ' (받음)';
    MY.lists[n] = SHARED.keys.slice(); MY.cur = n; saveMy();
    SHARED = null; history.replaceState(null, '', location.pathname); P.show = 'my'; saveP(); drawCats(); search({ q: '' });
    toast('❤️ 내 지도에 저장했어요');
  };
}
function renderList() {
  $('#list').innerHTML = results.length
    ? results.slice(0, shown).map(itemHTML).join('') +
      (results.length > shown ? `<button class="btn block" id="more">더 보기 (${results.length - shown}곳 더)</button>` : '') +
      `<div class="attr">${P.show === 'my' ? '가게를 누르고 ❤️ 내 지도에 담기로 더 넣을 수 있어요<br>' : ''}${results.length > 1 ? '지도의 숫자 동그라미는 그 근처 가게 수예요. 누르면 크게 보여요<br>' : ''}가게 목록은 방송·유튜브 공개 정보에서 모았어요. 문을 닫았거나 옮겼을 수 있어요.</div>`
    : P.show === 'my' ? `<div class="empty">“${esc(MY.cur)}” 지도가 비어 있어요.<br>가게를 누른 뒤 <b>🤍 내 지도에 담기</b>로 나만의 맛집 지도를 만들고, 🔗 공유로 친구에게 보내 보세요.<br>예: 대구 노포 지도 · 혼밥 지도 · 데이트 코스 · 주차 편한 집</div>`
    : `<div class="empty">${esc(lastQ.place)}에서 방송에 나온 가게를 못 찾았어요.<br>· 더 넓은 지역으로 찾아 보세요 (예: “수성구” → “대구”)<br>· 위의 방송 칩을 “📺 전체”로 바꿔 보세요</div>`;
  $('#list').querySelectorAll('.item').forEach((d) => (d.onclick = () => openDetail(+d.dataset.k)));
  if ($('#more')) $('#more').onclick = () => { shown += PAGE; renderList(); };
}

// ── 가게 자세히 ──
const fmtDate = (d) => (!d ? '' : d.length >= 8 ? `${d.slice(0, 4)}.${d.slice(4, 6)}.${d.slice(6, 8)}` : d);
let selK = -1;
function openDetail(k) {
  const p = results[k]; if (!p) return;
  if (markers[selK]) markers[selK].setIcon(pinIcon(results[selK], selK));
  selK = k;
  if (p.has) { auto(); map.setView([p.y, p.x], Math.max(map.getZoom(), 15)); drawPins(); }
  const area = p.a.split(' ').slice(0, 3).join(' ');
  const nv = 'https://map.naver.com/p/search/' + encodeURIComponent(p.n + ' ' + area);
  const route = p.has ? `https://www.google.com/maps/dir/?api=1&destination=${p.y},${p.x}` : 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(p.n + ' ' + p.a);
  const q2 = p.n + ' ' + (p.a.split(' ')[1] || p.a.split(' ')[0] || '');
  const pickN = p.shows.filter((x) => SHOWS[x] && SHOWS[x].pick).length;
  const eps = p.e.map((x) => {
    const sh = showOf(x.s);
    const yt = x.v ? `https://www.youtube.com/watch?v=${encodeURIComponent(x.v)}` : 'https://www.youtube.com/results?search_query=' + encodeURIComponent(sh.label + ' ' + p.n);
    return `<div class="ep">
      <div><span class="show" style="background:${sh.c}">${esc(sh.label)}</span> <span class="muted small">${esc(fmtDate(x.d))}</span></div>
      ${x.t ? `<div class="ept">${esc(x.t)}</div>` : ''}
      ${x.m ? `<div class="small">🍽 ${esc(x.m)}</div>` : ''}
      <div class="eprow"><a class="ytbtn" href="${yt}" target="_blank" rel="noopener">▶ ${x.v ? '방송 영상 보기' : '유튜브에서 찾기'}</a>
      ${x.src ? `<a class="src" href="${esc(x.src)}" target="_blank" rel="noopener">출처 · ${esc(x.sn || '보기')}</a>` : ''}</div>
    </div>`;
  }).join('');
  $('#detail').innerHTML = `
    <button class="x" id="dx" aria-label="닫기">✕</button>
    ${p.shows.length >= 2 ? `<span class="multi-tag big">🏆 방송 ${p.shows.length}곳에 나온 집</span>` : ''}
    <h2>${esc(p.n)}</h2>
    <div class="kv"><b>주소</b><span>${esc(p.a)}${p.na ? '<br><span class="muted small">정확한 주소가 없어 지역만 적었어요 · 네이버 지도로 확인하세요</span>' : ''}${p.ap ? '<br><span class="muted small">📍 지도 핀은 같은 길 위 대략 위치예요</span>' : ''}${p.dist != null && p.dist < 1e9 && me ? `<br><span class="muted small">내 위치에서 ${fmtDist(p.dist)}</span>` : ''}</span></div>
    ${p.th.length ? `<div class="tline">${p.th.map((t) => THEMES[t] ? `<span class="tchip">${esc(THEMES[t][0])}</span>` : '').join(' ')}</div>` : ''}
    <button class="btn block mybtn" id="myBtn">${inAnyMy(p.key) ? '❤️ 내 지도에 담김' : '🤍 내 지도에 담기'}</button>
    <div class="links">
      <a class="nv" href="${nv}" target="_blank" rel="noopener">네이버 지도<br><span class="small">별점·리뷰·전화</span></a>
      <a class="gg" href="${route}" target="_blank" rel="noopener">길찾기<br><span class="small">구글 지도</span></a>
    </div>
    <div class="steps3">
      <h3>✅ 가기 전에 3단계로 확인</h3>
      <div class="st"><b>① SNS에서 요즘 모습 보기</b>
        <div class="lk"><a href="https://www.instagram.com/explore/tags/${encodeURIComponent(p.n.replace(/[^0-9A-Za-z가-힣]/g, ''))}/" target="_blank" rel="noopener">인스타 #${esc(p.n.replace(/[^0-9A-Za-z가-힣]/g, ''))}</a><a href="https://www.tiktok.com/search?q=${encodeURIComponent(q2)}" target="_blank" rel="noopener">틱톡</a><a href="https://www.youtube.com/results?search_query=${encodeURIComponent(q2 + ' shorts')}" target="_blank" rel="noopener">유튜브 쇼츠</a></div></div>
      <div class="st"><b>② 유튜브·방송으로 검증</b> <span class="muted small">아래 📺 나온 방송 ${p.e.length}번${pickN ? ` · 맛집 유튜버 ${pickN}곳` : ''}</span></div>
      <div class="st"><b>③ 지도에서 최종 확인</b> <span class="muted small">최근 1~3개월 리뷰 · 음식 사진 · 메뉴 가격 · 주차 · 영업시간 · 웨이팅</span>
        <div class="lk"><a href="${nv}" target="_blank" rel="noopener">네이버 지도</a><a href="https://search.naver.com/search.naver?ssc=tab.blog.all&nso=so%3Add%2Cp%3A3m&query=${encodeURIComponent(q2)}" target="_blank" rel="noopener">최근 3개월 블로그</a><a href="https://map.kakao.com/?q=${encodeURIComponent(q2)}" target="_blank" rel="noopener">카카오맵</a><a href="https://app.catchtable.co.kr/ct/search/total?keyword=${encodeURIComponent(p.n)}" target="_blank" rel="noopener">캐치테이블 예약</a><a href="https://www.diningcode.com/list.dc?query=${encodeURIComponent(q2)}" target="_blank" rel="noopener">다이닝코드</a></div></div>
    </div>
    <h3 class="eph">📺 나온 방송 ${p.e.length}번</h3>
    ${eps}
    <div class="warn">방송에 나온 뒤 문을 닫거나 옮겼을 수 있어요. 영업시간·휴무는 가기 전에 네이버 지도나 전화로 확인하세요.</div>`;
  $('#detail').classList.remove('hide');
  $('#detail').scrollTop = 0;
  $('#dx').onclick = closeDetail;
  $('#myBtn').onclick = () => openMyPick(p);
}
function closeDetail() {
  $('#detail').classList.add('hide');
  if (markers[selK]) markers[selK].setIcon(pinIcon(results[selK], selK));
  selK = -1;
}

// ── 정보 창 ──
function openInfo() {
  const cnt = {}; PL.forEach((p) => p.shows.forEach((s) => { cnt[s] = (cnt[s] || 0) + 1; }));
  const srcs = {}; PL.forEach((p) => p.e.forEach((x) => { if (x.sn) srcs[x.sn] = (srcs[x.sn] || 0) + 1; }));
  $('#modal').innerHTML = `<div class="box">
    <button class="btn" id="mx" style="position:absolute;right:12px;top:12px;padding:6px 12px">닫기</button>
    <h2>ⓘ 전국 방송 맛집 지도</h2>
    <div class="note">TV 예능·맛집 유튜브에 나온 가게를 지도에 모았어요. <b>키도 로그인도 필요 없어요.</b><br>🏆 빨간 핀 = 방송 여러 곳에 나온 집</div>
    <h3>요즘 맛집 찾는 법 (3단계)</h3>
    <div class="small" style="line-height:1.7">① <b>SNS에서 발견</b> — 인스타 해시태그·릴스, 틱톡, 유튜브 쇼츠 (지역을 찾으면 #지역맛집 버튼이 나와요)<br>② <b>유튜브로 검증</b> — 먹을텐데·또간집·쯔양·최자로드·김사원세끼가 간 집인지 이 지도로 확인<br>③ <b>지도에서 최종 확인</b> — 최근 1~3개월 리뷰·사진·가격·주차·영업시간·웨이팅 (가게 화면의 버튼)</div>
    <h3>테마 지도 · 나이별 추천 · 내 지도</h3>
    <div class="small" style="line-height:1.7">🍽 칸에서 노포·가성비·혼밥·데이트 같은 테마나 10·20·30대 추천을 고를 수 있어요. 가게 이름·메뉴·방송 제목 낱말로 나눈 거라 조금 틀릴 수 있어요.<br>❤️ 가게를 내 지도에 담아 “대구 노포 지도”처럼 나만의 지도를 만들고 🔗 링크로 친구에게 보낼 수 있어요.</div>
    <h3>담긴 방송 (가게 ${PL.length}곳)</h3>
    <div class="small" style="line-height:1.8">${Object.keys(SHOWS).filter((s) => cnt[s]).map((s) => `<div class="inforow"><span class="show" style="background:${showOf(s).c}">${esc(showOf(s).label)}</span> <b>${cnt[s]}곳</b>${SHOWS[s].pick ? ' ⭐' : ''}<br><span class="muted">${esc(SHOWS[s].desc || '')}</span></div>`).join('')}<div class="muted small">⭐ 맛집 찾을 때 꼭 보는 유튜브 다섯</div></div>
    <h3>출처</h3>
    <div class="muted small" style="line-height:1.6">${Object.entries(srcs).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${esc(k)} (${v})`).join(' · ')}<br>지도: © OpenStreetMap 기여자 · 위치 찾기: OpenStreetMap Nominatim<br>가게마다 '출처'를 누르면 원래 글을 볼 수 있어요.</div>
    <h3>앱 정보</h3>
    <div class="muted small">전국 방송 맛집 지도 v${APP_VERSION}<br>폰 홈 화면에 추가: 크롬 ⋮ → '홈 화면에 추가'</div>
    ${typeof updButton === 'function' ? updButton(APP_VERSION) : ''}
  </div>`;
  $('#modal').classList.remove('hide');
  $('#mx').onclick = () => $('#modal').classList.add('hide');
  $('#modal').onclick = (e) => { if (e.target.id === 'modal') $('#modal').classList.add('hide'); };
}

// ── 화면 연결 ──
function addRecent(a) { let r = jget(LS.recent, []).filter((x) => x !== a); r.unshift(a); jset(LS.recent, r.slice(0, 6)); drawRecent(); }
function drawRecent() {
  const r = jget(LS.recent, []);
  $('#recent').innerHTML = r.map((a) => `<button type="button">${esc(a)}</button>`).join('');
  $('#recent').querySelectorAll('button').forEach((b) => (b.onclick = () => { $('#area').value = b.textContent; search({ q: b.textContent }); }));
}
function drawCats() {
  const cnt = {}; let multi = 0;
  PL.forEach((p) => { p.shows.forEach((s) => { cnt[s] = (cnt[s] || 0) + 1; }); if (p.shows.length >= 2) multi++; });
  const opts = [['all', `📺 전체 ${PL.length}`]].concat(multi ? [['multi', `🏆 여러 방송 ${multi}`]] : [])
    .concat([['my', `❤️ 내 지도 ${myKeys().size}`]]).concat(SHARED ? [['shared', `📩 ${SHARED.name}`]] : [])
    .concat(Object.keys(SHOWS).filter((s) => cnt[s]).map((s) => [s, `${showOf(s).short} ${cnt[s]}`]));
  if (!opts.some(([k]) => k === P.show)) P.show = 'all';
  $('#cats').innerHTML = opts.map(([k, l]) => `<button type="button" class="${P.show === k ? 'on' : ''}" data-s="${k}">${l}</button>`).join('');
  const on = $('#cats button.on'); if (on) on.scrollIntoView({ inline: 'center', block: 'nearest' });
  updArrows();
  $('#cats').querySelectorAll('button').forEach((b) => (b.onclick = () => {
    if (chipDragged) return;
    P.show = b.dataset.s; if (P.show !== 'shared') saveP(); drawCats();
    if (P.show === 'my' || P.show === 'shared') { $('#area').value = ''; search({ q: '' }); return; }
    search(lastQ.bounds ? { bounds: map.getBounds() } : lastQ);
  }));
}
// 칩 줄 옆으로 넘기기 — 폰은 손가락으로 밀기, PC는 마우스로 끌기·휠, 어디서나 ◀ ▶
let chipDragged = false;
function updArrows() {
  const c = $('#cats'), w = c.parentElement;
  w.querySelector('.carr.l').classList.toggle('show', c.scrollLeft > 4);
  w.querySelector('.carr.r').classList.toggle('show', c.scrollLeft + c.clientWidth < c.scrollWidth - 4);
}
(function chipScroll() {
  const c = $('#cats'), w = c.parentElement;
  w.querySelector('.carr.l').onclick = () => c.scrollBy({ left: -c.clientWidth * 0.7, behavior: 'smooth' });
  w.querySelector('.carr.r').onclick = () => c.scrollBy({ left: c.clientWidth * 0.7, behavior: 'smooth' });
  c.addEventListener('scroll', updArrows, { passive: true });
  window.addEventListener('resize', updArrows);
  c.addEventListener('wheel', (e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { c.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
  let x0 = 0, s0 = 0, down = false;
  c.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') return; down = true; chipDragged = false; x0 = e.clientX; s0 = c.scrollLeft; });
  window.addEventListener('pointermove', (e) => {
    if (!down) return;
    const dx = e.clientX - x0;
    if (Math.abs(dx) > 5) { chipDragged = true; c.classList.add('drag'); }
    if (chipDragged) c.scrollLeft = s0 - dx;
  });
  window.addEventListener('pointerup', () => { if (!down) return; down = false; c.classList.remove('drag'); setTimeout(() => { chipDragged = false; }, 0); });
})();
function locate(then) {
  if (!navigator.geolocation) { toast('이 브라우저는 위치를 지원하지 않아요'); return; }
  toast('📍 내 위치 확인 중…');
  navigator.geolocation.getCurrentPosition((pos) => {
    me = { y: pos.coords.latitude, x: pos.coords.longitude };
    if (meMarker) meMarker.remove();
    meMarker = L.circleMarker([me.y, me.x], { radius: 8, color: '#fff', weight: 3, fillColor: '#2563eb', fillOpacity: 1 }).addTo(map);
    then();
  }, (err) => toast(err.code === 1 ? '위치 권한을 허용해 주세요 (주소창 왼쪽 자물쇠)' : '위치를 찾지 못했어요'), { enableHighAccuracy: true, timeout: 10000 });
}
$('#sform').onsubmit = (e) => { e.preventDefault(); $('#area').blur(); search({ q: $('#area').value }); };
$('#setBtn').onclick = openInfo;
$('#handle').onclick = () => $('#sheet').classList.toggle('open');
$('#redo').onclick = () => { $('#area').value = ''; search({ bounds: map.getBounds() }); };
$('#sort').value = P.sort;
$('#sort').onchange = () => {
  P.sort = $('#sort').value; saveP();
  if (P.sort === 'dist' && !me) { locate(() => search(lastQ)); return; }
  search(lastQ.bounds ? { bounds: map.getBounds() } : lastQ);
};
function drawThemes() {
  const cnt = {}; PL.forEach((p) => p.th.forEach((t) => { cnt[t] = (cnt[t] || 0) + 1; }));
  $('#theme').innerHTML = `<option value="">🍽 모든 음식·테마</option>
    <optgroup label="나이별 추천">${Object.entries(AGES).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join('')}</optgroup>
    <optgroup label="테마 지도">${Object.entries(THEMES).filter(([k]) => cnt[k]).map(([k, v]) => `<option value="${k}">${v[0]} (${cnt[k]})</option>`).join('')}</optgroup>`;
  $('#theme').value = P.theme || '';
}
$('#theme').onchange = () => { P.theme = $('#theme').value; saveP(); search(lastQ.bounds ? { bounds: map.getBounds() } : lastQ); };
$('#nearBtn').onclick = () => { const no = findNo; locate(() => { if (no !== findNo) return; $('#area').value = ''; search({ near: true }); }); };

initMap(); drawCats(); drawThemes(); drawRecent(); search({ q: '' });
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {}); // 인터넷이 느리거나 끊겨도 저장본으로 열리게
