// 전국 맛집 지도 (카카오 무료판) — 고른 지역의 맛집을 카카오맵에서 그때그때 찾아 표시.
// 카카오는 별점을 넘겨주지 않으므로, 가게마다 [카카오맵]·[네이버 지도] 버튼으로 별점·리뷰를 바로 확인한다.
// 카카오 약관: 장소 검색 결과는 실시간으로만 쓰고 따로 모아 저장하지 않는다. 저장하는 것은 이 폰의 설정·최근 지역뿐.
const APP_VERSION = '1.1.3';
const $ = (s, r = document) => r.querySelector(s);
const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LS = { key: 'fm-kakao-key', prefs: 'fm-prefs', recent: 'fm-recent' };
const DEMO = /[?&]demo=1/.test(location.search);

// [키, 버튼 글자, 검색어, 카카오 분류(FD6 음식점 · CE7 카페)]
const CATS = [
  ['all', '🍽 맛집', '맛집', 'FD6'], ['kr', '🍚 한식', '한식', 'FD6'], ['meat', '🥩 고기', '고기', 'FD6'], ['soup', '🍲 국밥·탕', '국밥', 'FD6'],
  ['noodle', '🍜 면', '국수', 'FD6'], ['jp', '🍣 일식', '일식', 'FD6'], ['cn', '🥟 중식', '중식', 'FD6'], ['west', '🍝 양식', '양식', 'FD6'],
  ['snack', '🍢 분식', '분식', 'FD6'], ['chicken', '🍗 치킨', '치킨', 'FD6'], ['cafe', '☕ 카페', '카페', 'CE7'], ['bakery', '🥐 빵집', '베이커리', 'CE7'],
];

function jget(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
const jset = (k, v) => localStorage.setItem(k, JSON.stringify(v));
let P = Object.assign({ cat: 'all', sort: 'acc' }, jget(LS.prefs, {}));
const saveP = () => jset(LS.prefs, P);

// 친구 연결 링크(#k=키)로 들어오면 키를 이 폰에 저장하고 주소창에서 지운다
(function takeKeyFromLink() {
  const m = location.hash.match(/[#&]k=([^&]+)/);
  if (!m) return;
  try { localStorage.setItem(LS.key, decodeURIComponent(m[1]).trim()); } catch (e) { /* 무시 */ }
  history.replaceState(null, '', location.pathname + location.search);
  setTimeout(() => toast('🔑 카카오 키를 이 폰에 저장했어요'), 300);
})();
const getKey = () => (localStorage.getItem(LS.key) || '').trim();

let toastT;
function toast(t, ms = 2400) { const el = $('#toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), ms); }

// ── 카카오 지도 불러오기(공식 방식: sdk.js + autoload=false + kakao.maps.load) ──
function loadKakao(key) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://dapi.kakao.com/v2/maps/sdk.js?appkey=' + encodeURIComponent(key) + '&libraries=services&autoload=false';
    s.onload = () => { try { kakao.maps.load(resolve); } catch (e) { reject(e); } };
    s.onerror = () => reject(new Error('카카오 지도를 불러오지 못했어요'));
    document.head.appendChild(s);
  });
}

let map = null, ps = null, overlays = [], results = [], pager = null, searched = false, lastQuery = null;

async function initMap() {
  if (DEMO) {
    $('#map').innerHTML = '<div class="demo-map">🧪 예시 화면입니다<br><span class="small">카카오 키가 없어서 지도 대신 무늬만 보여요. 아래 가게도 모두 가짜 예시예요.</span></div>';
    return;
  }
  const key = getKey();
  if (!key) { $('#map').innerHTML = '<div class="demo-map">🗺 카카오 키를 넣으면 지도가 나와요<br><span class="small">⚙️ 설정 → 카카오 키 넣기</span></div>'; openSettings(true); return; }
  try {
    await loadKakao(key);
    map = new kakao.maps.Map($('#map'), { center: new kakao.maps.LatLng(36.3, 127.9), level: 12 });
    map.addControl(new kakao.maps.ZoomControl(), kakao.maps.ControlPosition.RIGHT);
    ps = new kakao.maps.services.Places();
    kakao.maps.event.addListener(map, 'dragend', () => { if (searched) $('#redo').classList.remove('hide'); });
    kakao.maps.event.addListener(map, 'zoom_changed', () => { if (searched) $('#redo').classList.remove('hide'); });
  } catch (e) {
    $('#map').innerHTML = '<div class="demo-map">⚠️ 카카오 지도를 불러오지 못했어요<br><span class="small">카카오 키가 맞는지, 키에 이 주소가 등록됐는지, [카카오맵] 사용이 켜졌는지 ⚙️ 설정의 순서를 확인해 주세요</span></div>';
    openSettings(true);
  }
}

// ── 찾기 ──
const catOf = () => CATS.find((c) => c[0] === P.cat) || CATS[0];
function addRecent(a) { let r = jget(LS.recent, []).filter((x) => x !== a); r.unshift(a); jset(LS.recent, r.slice(0, 6)); drawRecent(); }
function drawRecent() {
  $('#recent').innerHTML = jget(LS.recent, []).map((a) => `<button type="button" data-a="${esc(a)}">🕘 ${esc(a)}</button>`).join('');
  $('#recent').querySelectorAll('button').forEach((b) => (b.onclick = () => { $('#area').value = b.dataset.a; search({ area: b.dataset.a }); }));
}

function search({ area = '', nearby = false } = {}) {
  area = area.trim();
  if (!area && !nearby) { toast('지역을 입력해 주세요. 예) 대구 수성구'); $('#area').focus(); return; }
  $('#area').blur(); closeDetail(); $('#redo').classList.add('hide');
  const c = catOf();
  const q = (area ? area + ' ' : '') + c[2];
  lastQuery = { area, nearby, q };
  results = []; pager = null;
  $('#sumline').innerHTML = `<span class="spin">⏳</span> “${esc(q)}” 찾는 중…`;
  if (DEMO) { setTimeout(() => onResult(demoPlaces(area || '내 주변'), 'OK', null, true), 200); return; }
  if (!ps) { toast('카카오 키를 먼저 넣어 주세요'); openSettings(true); $('#sumline').textContent = '카카오 키가 필요해요'; return; }
  const opt = { category_group_code: c[3], size: 15 };
  if (nearby) {
    opt.bounds = map.getBounds();
    if (P.sort === 'dist') { opt.location = map.getCenter(); opt.sort = kakao.maps.services.SortBy.DISTANCE; }
  } // 지역 이름으로 찾을 때는 늘 정확도순(가까운 순은 내 주변 찾기에서만 의미가 있음)
  ps.keywordSearch(q, (data, status, pg) => onResult(data, status, pg, true), opt);
}

function onResult(data, status, pg, first) {
  const S = window.kakao && kakao.maps && kakao.maps.services ? kakao.maps.services.Status : { OK: 'OK', ZERO_RESULT: 'ZERO_RESULT' };
  if (status === S.ZERO_RESULT) { if (first) { results = []; draw(true); } else toast('더 없어요'); return; }
  if (status !== S.OK) {
    $('#sumline').textContent = '찾지 못했어요. 잠시 뒤 다시 해 주세요';
    toast('⚠️ 카카오 검색 오류 — 하루 무료 사용량을 다 썼거나 인터넷이 끊겼을 수 있어요', 4500); return;
  }
  pager = pg;
  results = results.concat(data.map(plain));
  if (first && lastQuery.area) addRecent(lastQuery.area);
  searched = true;
  draw(first && !lastQuery.nearby);
  if (results.length) $('#sheet').classList.add('open');
}

function plain(p) {
  const cats = String(p.category_name || '').split('>').map((x) => x.trim()).filter(Boolean);
  return {
    id: p.id, name: p.place_name, addr: p.road_address_name || p.address_name || '', jibun: p.address_name || '',
    lat: +p.y, lng: +p.x, type: cats.slice(-1)[0] || '', cat: cats.slice(1).join(' › '), phone: p.phone || '',
    url: p.place_url || ('https://place.map.kakao.com/' + p.id), dist: p.distance ? +p.distance : null,
  };
}

function clearOverlays() { overlays.forEach((o) => o.setMap(null)); overlays = []; }
function draw(fit) {
  clearOverlays();
  if (map) {
    const bounds = new kakao.maps.LatLngBounds();
    results.forEach((p, i) => {
      const el = document.createElement('div');
      el.className = 'pin' + (i < 3 ? ' top' : '');
      el.textContent = (i + 1) + ' ' + (p.name.length > 8 ? p.name.slice(0, 8) + '…' : p.name);
      el.onclick = () => openDetail(i);
      const ov = new kakao.maps.CustomOverlay({ position: new kakao.maps.LatLng(p.lat, p.lng), content: el, yAnchor: 1.2, zIndex: 100 - i, clickable: true });
      ov.setMap(map); overlays.push(ov); bounds.extend(new kakao.maps.LatLng(p.lat, p.lng));
    });
    if (fit && results.length) map.setBounds(bounds, 80, 30, 260, 30);
  }
  const q = lastQuery ? lastQuery.q : '';
  $('#sumline').innerHTML = results.length
    ? `<b>${results.length}곳</b> <span class="muted small">· ${lastQuery && lastQuery.nearby && P.sort === 'dist' ? '가까운 순' : '정확도순'} · 별점은 가게를 눌러 확인</span>`
    : '찾은 곳이 없어요';
  const more = pager && pager.hasNextPage ? '<button class="btn block" id="more">⬇️ 더 보기 (15곳씩, 최대 45곳)</button>' : '';
  $('#list').innerHTML = results.length
    ? results.map((p, i) => `
      <div class="item" data-i="${i}"><div class="rank">${i + 1}</div>
        <div><div class="nm">${esc(p.name)}</div>
          <div class="sub">${esc(p.type)}${p.dist != null && lastQuery && lastQuery.nearby ? ' · ' + fmtDist(p.dist) : ''}</div>
          <div class="sub">${esc(shortAddr(p.addr, 4))}</div></div></div>`).join('') + more +
      `<div class="attr">장소 정보: 카카오맵 (실시간) · ${DEMO ? '가짜 예시' : '찾은 시각 ' + new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })}</div>`
    : `<div class="empty">“${esc(q)}”로 찾은 곳이 없어요.<br>· 지역 이름을 바꿔 보거나(예: “대구 수성구” → “수성구 범어동”)<br>· 다른 종류를 눌러 보세요.</div>`;
  $('#list').querySelectorAll('.item').forEach((d) => (d.onclick = () => openDetail(+d.dataset.i)));
  if ($('#more')) $('#more').onclick = () => { $('#more').textContent = '⏳ 불러오는 중…'; pager.nextPage(); };
}
// pager.nextPage()는 같은 콜백(onResult, first=true)을 다시 부르므로, 첫 페이지가 아닐 때를 구분한다
const _onResult = onResult;
onResult = function (data, status, pg, first) { // eslint-disable-line no-func-assign
  const isNext = pg && pg.current > 1;
  return _onResult(data, status, pg, first && !isNext);
};

const fmtDist = (m) => (m >= 1000 ? (m / 1000).toFixed(1) + 'km' : m + 'm');
const shortAddr = (a, n) => String(a || '').split(' ').slice(0, n).join(' ');

function openDetail(i) {
  const p = results[i]; if (!p) return;
  overlays.forEach((o, k) => { const el = o.getContent(); if (el && el.classList) el.classList.toggle('sel', k === i); });
  if (map) { map.panTo(new kakao.maps.LatLng(p.lat, p.lng)); if (map.getLevel() > 4) map.setLevel(4); }
  const area3 = shortAddr(p.jibun || p.addr, 3);
  const nv = 'https://map.naver.com/p/search/' + encodeURIComponent(p.name + ' ' + area3);
  const route = `https://map.kakao.com/link/to/${encodeURIComponent(p.name)},${p.lat},${p.lng}`;
  $('#detail').innerHTML = `
    <button class="x" id="dx" aria-label="닫기">✕</button>
    ${p.type ? `<span class="type">${esc(p.type)}</span>` : ''}
    <h2>${esc(p.name)}</h2>
    <div class="muted small" style="margin:4px 0 6px">${esc(p.cat)}${p.dist != null && lastQuery && lastQuery.nearby ? ' · 지도 가운데서 ' + fmtDist(p.dist) : ''}</div>
    <div class="kv"><b>주소</b><span>${esc(p.addr) || '-'}${p.jibun && p.jibun !== p.addr ? `<br><span class="muted small">지번 ${esc(p.jibun)}</span>` : ''}</span></div>
    <div class="kv"><b>전화</b><span>${p.phone ? `<a href="tel:${esc(p.phone.replace(/[^\d+]/g, ''))}">📞 ${esc(p.phone)}</a>` : '-'}</span></div>
    <div class="links">
      <a class="kk" href="${esc(p.url)}" target="_blank" rel="noopener">카카오맵<br><span class="small">별점·리뷰·메뉴</span></a>
      <a class="nv" href="${nv}" target="_blank" rel="noopener">네이버 지도<br><span class="small">별점·리뷰</span></a>
      <a class="gg" href="${route}" target="_blank" rel="noopener">길찾기<br><span class="small">카카오맵</span></a>
    </div>
    <div class="warn">카카오는 별점을 앱에 넘겨주지 않아요. 별점 4.5 이상인지는 [카카오맵]이나 [네이버 지도]를 눌러 확인해 주세요 (네이버는 가게가 공개한 곳만 보여요).<br>영업시간·휴무는 바뀔 수 있으니 가기 전에 전화로 확인하세요.</div>`;
  $('#detail').classList.remove('hide');
  $('#dx').onclick = closeDetail;
}
function closeDetail() { $('#detail').classList.add('hide'); overlays.forEach((o) => { const el = o.getContent(); if (el && el.classList) el.classList.remove('sel'); }); }

// ── 설정 ──
function openSettings(first) {
  const has = !!getKey();
  const base = location.origin + location.pathname.replace(/[^/]*$/, '');
  $('#modal').innerHTML = `<div class="box">
    <button class="btn" id="mx" style="position:absolute;right:12px;top:12px;padding:6px 12px">닫기</button>
    <h2>⚙️ 설정</h2>
    ${first && !has ? '<div class="note">처음 쓰실 때 <b>카카오 키</b>를 한 번 넣어야 지도가 나와요. <b>무료</b>이고 카드 등록이 필요 없어요. 만드는 법은 아래에 있어요.</div>' : ''}
    <h3>🔑 카카오 JavaScript 키 ${has ? '<span class="ok">· 저장됨 ✓</span>' : '<span style="color:#dc2626">· 없음</span>'}</h3>
    <input id="kin" class="input" type="password" autocomplete="off" placeholder="${has ? '새 키로 바꿀 때만 붙여 넣기' : '여기에 카카오 JavaScript 키 붙여 넣기'}">
    <div class="row2"><button class="btn primary block" id="ksave">저장</button>${has ? '<button class="btn danger block" id="kdel">키 지우기</button>' : ''}</div>
    ${has ? '<button class="btn block" id="klink">👥 친구에게 보낼 연결 링크 복사</button><div class="muted small" style="margin-top:4px">친구가 링크를 한 번 열면 그 폰에 키가 저장돼요. 무료 사용량을 다 쓰면 그날만 멈추고 돈은 나가지 않아요.</div>' : ''}
    <h3>🧭 카카오 키 만드는 법 (무료, 처음 한 번)</h3>
    <ol>
      <li><a href="https://developers.kakao.com/console/app" target="_blank" rel="noopener">카카오 개발자 사이트 → 내 애플리케이션</a>에 카카오 계정으로 로그인 (처음이면 개발자 등록 동의)</li>
      <li><b>이미 카카오맵을 켠 앱이 있으면 그 앱을 쓰세요</b> (무료 사용량은 계정마다 처음 켠 앱 1개에만 줘요). 없으면 [애플리케이션 추가하기] → 앱 이름 예) 맛집지도 · 회사명·카테고리 아무거나 → 저장</li>
      <li>앱 왼쪽 메뉴 <b>[카카오맵] → [사용 설정]</b> → 상태를 <b>ON</b></li>
      <li>왼쪽 메뉴 <b>[앱] → [플랫폼 키] → [JavaScript 키]</b> → <b>JavaScript SDK 도메인</b>에 <code>${esc(location.origin)}</code> 추가 (깃허브에 올린 뒤에는 <code>https://simplevx-ai.github.io</code>도)</li>
      <li>JavaScript 키 복사 → 위 칸에 붙여 넣고 [저장]</li>
    </ol>
    <div class="muted small">메뉴 이름은 카카오 화면 개편으로 조금 다를 수 있어요. 유료 설정을 직접 켜지 않으면 돈이 나가지 않아요.</div>
    <h3>앱 정보</h3>
    <div class="muted">전국 맛집 지도 v${APP_VERSION} (카카오 무료판)<br>장소 정보: 카카오맵 실시간 (따로 모아 두지 않음)<br>참고한 공개 프로그램: Oojiyn5/seoul-food-map(MIT), junho85/wawoojeongsa-food<br>폰 홈 화면에 추가: 크롬 ⋮ → '홈 화면에 추가'</div>
    ${typeof updButton === 'function' ? updButton(APP_VERSION) : ''}
  </div>`;
  $('#modal').classList.remove('hide');
  $('#mx').onclick = () => $('#modal').classList.add('hide');
  $('#modal').onclick = (e) => { if (e.target.id === 'modal') $('#modal').classList.add('hide'); };
  $('#ksave').onclick = () => {
    const v = $('#kin').value.trim();
    if (!v) { toast('키를 붙여 넣어 주세요'); return; }
    localStorage.setItem(LS.key, v); $('#kin').value = '';
    toast('🔑 저장했어요. 지도를 다시 불러옵니다'); setTimeout(() => location.reload(), 900);
  };
  if ($('#kdel')) $('#kdel').onclick = () => { if (confirm('이 폰에 저장한 카카오 키를 지울까요?')) { localStorage.removeItem(LS.key); location.reload(); } };
  if ($('#klink')) $('#klink').onclick = async () => {
    const link = base + '#k=' + encodeURIComponent(getKey());
    try { await navigator.clipboard.writeText(link); toast('📋 연결 링크를 복사했어요. 카톡으로 친구에게 보내세요'); }
    catch (e) { prompt('아래 링크를 길게 눌러 복사하세요', link); }
  };
}

// ── 화면 연결 ──
function drawCats() {
  $('#cats').innerHTML = CATS.map(([k, l]) => `<button type="button" class="${P.cat === k ? 'on' : ''}" data-c="${k}">${l}</button>`).join('');
  $('#cats').querySelectorAll('button').forEach((b) => (b.onclick = () => {
    P.cat = b.dataset.c; saveP(); drawCats();
    if (searched) { const a = $('#area').value.trim(); if (a) search({ area: a }); else search({ nearby: true }); }
  }));
}
$('#sform').onsubmit = (e) => { e.preventDefault(); search({ area: $('#area').value }); };
$('#setBtn').onclick = () => openSettings();
$('#handle').onclick = () => $('#sheet').classList.toggle('open');
$('#redo').onclick = () => { $('#area').value = ''; search({ nearby: true }); };
$('#sort').value = P.sort;
$('#sort').onchange = () => { P.sort = $('#sort').value; saveP(); if (searched && lastQuery) search(lastQuery); };
$('#nearBtn').onclick = () => {
  if (DEMO) { search({ nearby: true }); return; }
  if (!navigator.geolocation) { toast('이 브라우저는 위치를 지원하지 않아요'); return; }
  toast('📍 내 위치 확인 중…');
  navigator.geolocation.getCurrentPosition((pos) => {
    if (!map) { toast('지도가 아직 준비되지 않았어요'); return; }
    map.setLevel(4); map.setCenter(new kakao.maps.LatLng(pos.coords.latitude, pos.coords.longitude));
    $('#area').value = '';
    setTimeout(() => search({ nearby: true }), 300);
  }, (err) => toast(err.code === 1 ? '위치 권한을 허용해 주세요 (주소창 왼쪽 자물쇠)' : '위치를 찾지 못했어요'), { enableHighAccuracy: true, timeout: 10000 });
};

// ── 예시(가짜) 가게 — ?demo=1 로 열 때만. 실제 가게가 아님 ──
function demoPlaces(area) {
  const names = ['예시 한우집', '예시 국밥', '예시 손칼국수', '예시 초밥', '예시 중화요리', '예시 파스타', '예시 분식', '예시 카페'];
  const types = ['육류,고기', '해장국', '칼국수', '초밥,롤', '중식', '이탈리안', '분식', '커피전문점'];
  return names.map((nm, i) => ({
    id: 'demo' + i, place_name: nm + ' (가짜)', road_address_name: area + ' 예시로 ' + (i + 1) + '길', address_name: area + ' 예시동 ' + (100 + i),
    x: 128.6, y: 35.85, category_name: '음식점 > ' + (i < 7 ? '한식' : '카페') + ' > ' + types[i], phone: '010-0000-00' + String(i).padStart(2, '0'),
    place_url: 'https://place.map.kakao.com/', distance: String(150 * (i + 1)),
  }));
}

drawCats(); drawRecent(); initMap();
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
