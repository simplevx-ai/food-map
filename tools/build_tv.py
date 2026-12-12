# -*- coding: utf-8 -*-
"""방송 맛집 목록(tv.js) 만들기 — 카카오 없이 (v1.3.0, 2026-12-12)

모아 둔 방송별 자료(json)를 합쳐서
 1) 주소 → 위치(위도·경도)를 오픈스트리트맵 Nominatim 으로 찾고 (1초에 1번, geo_cache.json 에 기억)
 2) 같은 가게(같은 주소 또는 120m 안 + 이름 비슷)를 하나로 묶어 '여러 방송에 나온 곳'을 만든다.
사용: python tools/build_tv.py <자료 폴더>
  자료 폴더: mukgetende_spots.json · ttogan_spots.json · src_*.json (방송별 수집 결과)
"""
import json, math, os, re, sys, time, urllib.parse, urllib.request, datetime

sys.stdout.reconfigure(encoding='utf-8')
SRC = sys.argv[1]
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(SRC, 'geo_cache.json')
SIDO = ['서울', '부산', '대구', '인천', '광주', '대전', '울산', '세종', '경기', '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주']
LONG = {'서울특별시': '서울', '서울시': '서울', '부산광역시': '부산', '대구광역시': '대구', '인천광역시': '인천', '광주광역시': '광주', '대전광역시': '대전',
        '울산광역시': '울산', '세종특별자치시': '세종', '경기도': '경기', '강원특별자치도': '강원', '강원도': '강원', '충청북도': '충북', '충청남도': '충남',
        '전북특별자치도': '전북', '전라북도': '전북', '전라남도': '전남', '경상북도': '경북', '경상남도': '경남', '제주특별자치도': '제주', '제주도': '제주'}


def norm(a):
    a = re.sub(r'\s+', ' ', str(a or '')).strip()
    for k, v in LONG.items():
        if a.startswith(k + ' ') or a == k:
            a = v + a[len(k):]
    return a


def core(a):
    a = re.sub(r'\(.*?\)', ' ', a)
    a = re.sub(r'\s+', ' ', a).strip()
    m = re.match(r'^(.*?(?:로|길)\s*\d+(?:-\d+)?)(?=\s|,|$)', a) or re.match(r'^(.*?(?:동|리|가)\s*\d+(?:-\d+)?)(?=\s|,|$)', a)
    return m.group(1) if m else a


def key_name(n):
    n = re.sub(r'\(.*?\)|\[.*?\]', '', n)
    n = re.sub(r'(본점|본관|직영점|\d+호점)$', '', n.strip())
    return re.sub(r'[\s·.,\'"!&-]', '', n).lower()


def dist(a, b):
    r = math.pi / 180
    h = math.sin((b[0] - a[0]) * r / 2) ** 2 + math.cos(a[0] * r) * math.cos(b[0] * r) * math.sin((b[1] - a[1]) * r / 2) ** 2
    return 2 * 6371000 * math.asin(math.sqrt(h))


# ── 1. 자료 읽기 ──
E = []
def add(s, n, a='', h='', t='', d='', v='', m='', src='', sn='', ll=None):
    n = str(n or '').strip(); a = norm(a); h = norm(h)
    if not n or (not a and not h):
        return
    if a and not any(a.startswith(x + ' ') for x in SIDO):
        return
    try:
        ll = (float(ll[0]), float(ll[1])) if ll and ll[0] and ll[1] else None
        if ll and not (33 < ll[0] < 39 and 124 < ll[1] < 132):
            ll = None
    except (TypeError, ValueError):
        ll = None
    E.append(dict(s=s, n=n, a=a, h=h, t=str(t or '').strip(), d=str(d or ''), v=v or '', m=str(m or '').strip(), src=src or '', sn=sn or '', ll=ll))

def load(name):
    p = os.path.join(SRC, name)
    return json.load(open(p, encoding='utf-8')) if os.path.exists(p) else []

for r in load('mukgetende_spots.json'):
    add('mk', r['n'], r['a'], t=re.sub(r'^\[sub\]\s*', '', r['title']), d=r['date'], v=r['v'], src='https://www.youtube.com/watch?v=' + r['v'], sn='유튜브 설명란')
for r in ([] if os.path.exists(os.path.join(SRC, 'src_ttogan2.json')) else load('ttogan_spots.json')):  # 주소 있는 또간집 목록(v1.4.0)이 있으면 옛 목록은 안 씀
    add('tg', r['n'], '', r['area'], t=r['title'], d=r['date'], v=r['v'], m=r.get('menu', ''), src='https://namu.wiki/w/또간집', sn='나무위키 방영 목록')
for r in load('bw_spots.json'):
    add('bw', r['n'], r['a'], t=r['t'], d=r['d'], src=r['src'], sn=r['sn'])
SHOWFILE = {'src_baekban.json': 'bb', 'src_dalin.json': 'dl', 'src_jhm.json': 'jh', 'src_choiza.json': 'cz', 'src_kimsawon.json': 'ks', 'src_ttogan2.json': 'tg'}
for f, s in SHOWFILE.items():
    for r in load(f):
        add(s, r.get('n'), r.get('a'), t=r.get('ep', ''), d=r.get('d', ''), v=r.get('v', ''), m=r.get('m', ''), src=r.get('src', ''), sn=r.get('srcName', ''), ll=(r.get('lat'), r.get('lng')))
YT = {'tzuyang': 'tz', 'julseo': 'js', 'tobap': 'tb', 'matnyeo': 'mn', 'paik': 'pk'}
for r in load('src_youtubers.json') + load('src_tz2.json'):
    s = YT.get(r.get('show'))
    if s:
        add(s, r.get('n'), r.get('a'), t=r.get('ep', ''), d=r.get('d', ''), v=r.get('v', ''), m=r.get('m', ''), src=r.get('src', ''), sn=r.get('srcName', ''), ll=(r.get('lat'), r.get('lng')))
print('자료', len(E), {s: sum(1 for e in E if e['s'] == s) for s in sorted({e['s'] for e in E})})

# ── 2. 위치 찾기 (오픈스트리트맵 Nominatim·Photon 번갈아, 각각 1초에 1번 이하, geo_cache.json 에 기억) ──
import threading
from concurrent.futures import ThreadPoolExecutor
cache = json.load(open(CACHE, encoding='utf-8')) if os.path.exists(CACHE) else {}
UA = {'User-Agent': 'food-map-pwa/1.3 (personal hobby app; github.com/simplevx-ai/food-map)', 'Accept-Language': 'ko'}
class Gate:  # 요청 시작 간격을 1.1초 이상으로
    def __init__(self): self.lock = threading.Lock(); self.t = 0
    def wait(self):
        with self.lock:
            d = self.t + 1.1 - time.time()
            if d > 0: time.sleep(d)
            self.t = time.time()
GATES = {'n': Gate(), 'p': Gate()}
def get(kind, q):
    GATES[kind].wait()
    if kind == 'n':
        url = 'https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=kr&q=' + urllib.parse.quote(q)
    else:
        url = 'https://photon.komoot.io/api/?limit=1&lat=36.3&lon=127.8&q=' + urllib.parse.quote(q)
    for k in range(3):
        try:
            j = json.load(urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30)); break
        except Exception as e:  # noqa: BLE001
            print('  다시', kind, q, str(e)[:50], flush=True); time.sleep(5 * (k + 1)); GATES[kind].wait(); j = None
    if kind == 'n':
        return [float(j[0]['lat']), float(j[0]['lon']), j[0].get('display_name', '')] if j else None
    f = (j or {}).get('features') or []
    if not f or f[0]['properties'].get('countrycode') not in ('KR', None):
        return None
    pr = f[0]['properties']
    return [f[0]['geometry']['coordinates'][1], f[0]['geometry']['coordinates'][0], ', '.join(str(pr.get(k)) for k in ('name', 'street', 'district', 'city', 'state') if pr.get(k))]
def nomi(q, first):
    other = 'p' if first == 'n' else 'n'
    if cache.get(q) is None and q in cache:  # 지난번에 못 찾은 곳 → 다른 곳에서 한 번 더
        r = get('p', q)
    else:
        r = get(first, q) or get(other, q)
    # 그래도 없고 작은 길(…길 12) 주소면 그 길 위치로(가게까지 수백 m 안쪽) — 대략 위치 표시
    m = re.match(r'^(.*\d*길)\s*\d+(?:-\d+)?$', q) if not r else None
    if not m and not r:  # 지번 주소(…동 12-3) → 그 동네 위치로
        m = re.match(r'^(.*?(?:동|리|가)\d*)\s*(?:산\s*)?\d+(?:-\d+)?$', q)
    if m:
        r = get('n', m.group(1)) or get('p', m.group(1))
        if r:
            r = r[:3] + ['approx']
    cache[q] = r if r else False
    return r

need = sorted({core(e['a']) for e in E if e['a'] and not e['ll']} | {e['h'] + ' ' + e['n'] for e in E if not e['a'] and not e['ll']})
todo = [q for q in need if q not in cache or cache[q] is None]
print('위치 찾을 곳', len(need), '새로', len(todo), f'(약 {len(todo) * 0.6 / 60:.0f}분)', flush=True)
done = [0]
def job(k_q):
    k, q = k_q
    nomi(q, 'n' if k % 2 == 0 else 'p')
    done[0] += 1
    if done[0] % 50 == 0:
        print('  ', done[0], '/', len(todo), flush=True)
        json.dump(cache, open(CACHE, 'w', encoding='utf-8'), ensure_ascii=False)
with ThreadPoolExecutor(10) as ex:
    list(ex.map(job, enumerate(todo)))
json.dump(cache, open(CACHE, 'w', encoding='utf-8'), ensure_ascii=False)

def where(e):
    if e['ll']:  # 출처가 준 위치(네이버 장소 카드 등)를 먼저 씀
        return [e['ll'][0], e['ll'][1], '']
    if e['a']:
        return cache.get(core(e['a'])) or None
    # 주소 없이 이름으로 찾은 곳은 찾은 곳 이름에 가게 이름이 들어 있을 때만 (엉뚱한 호텔·역 등 막기)
    g = cache.get(e['h'] + ' ' + e['n']) or None
    nm = re.sub(r'[\s()]', '', e['n'])
    if g and len(nm) >= 2 and nm[:3] in re.sub(r'\s', '', g[2].split(',')[0]):
        return g
    return None

# ── 3. 같은 가게 묶기 ──
P = []
for e in E:
    g = where(e)
    ll = (round(g[0], 6), round(g[1], 6)) if g else None
    approx = bool(g and len(g) > 3)
    dn = g[2] if g else ''
    kn, ca = key_name(e['n']), core(e['a']) if e['a'] else ''
    hit = None
    for p in P:
        same_name = kn and (kn == p['kn'] or (len(kn) >= 3 and len(p['kn']) >= 3 and (kn in p['kn'] or p['kn'] in kn)))
        if not same_name:
            continue
        if (ca and ca == p['ca']) or (ll and p['ll'] and dist(ll, p['ll']) < 150):
            hit = p; break
        # 한쪽이 주소 없이 지역만 있는 가게(또간집 목록)면 같은 시·군·구 + 같은 이름이면 묶음
        if (not ca or not p['ca']) and ' '.join((e['a'] or e['h']).split()[:2]) == ' '.join((p['a'] or p['h']).split()[:2]):
            hit = p; break
    ent = {k: e[k] for k in ('s', 't', 'd', 'v', 'm', 'src', 'sn') if e[k]}
    if hit:
        dup = next((x for x in hit['e'] if x['s'] == ent['s'] and ((ent.get('v') and x.get('v') == ent.get('v')) or (ent.get('t') and x.get('t') == ent.get('t')))), None)
        if dup:
            for k2, v2 in ent.items():
                dup.setdefault(k2, v2)
        else:
            hit['e'].append(ent)
        from_addr = bool(e['a'] and not hit['ca'])  # 주소 없던 가게에 주소가 생김 → 그 위치를 씀
        if not hit['a'] and e['a']:
            hit['a'], hit['ca'] = e['a'], ca
        if ll and (from_addr or not hit['ll'] or (hit['ap'] and not approx)):
            hit['ll'], hit['ap'], hit['dn'] = ll, approx, dn
    else:
        P.append({'n': e['n'], 'kn': kn, 'a': e['a'], 'ca': ca, 'h': e['h'], 'll': ll, 'ap': approx, 'dn': dn, 'e': [ent]})

import statistics
grp = {}
for p in P:
    if p['ll'] and p['a']:
        grp.setdefault(' '.join(p['a'].split()[:2]), []).append(p)
dropped = 0
for k, L in grp.items():
    if len(L) < 3:
        continue
    my = statistics.median(q['ll'][0] for q in L); mx = statistics.median(q['ll'][1] for q in L)
    sg = re.sub(r'(시|군|구)$', '', k.split()[1]) if len(k.split()) > 1 else ''
    for q in L:
        if dist((my, mx), q['ll']) > 60000 and sg not in (q.get('dn') or ''):
            q['ll'] = None; dropped += 1
print('멀리 튄 핀 뺌', dropped)
out = []
for p in P:
    p['e'].sort(key=lambda x: x.get('d', ''), reverse=True)
    o = {'n': p['n'], 'a': p['a'] or p['h'], 'e': p['e']}
    if not p['a']:
        o['na'] = 1  # 정확한 주소 없음(지역만)
    if p['ll']:
        o['y'], o['x'] = p['ll']
        if p['ap']:
            o['ap'] = 1  # 대략 위치(같은 길 위)
    out.append(o)
# 테마(음식 종류·분위기) — 가게 이름·메뉴·방송 제목 낱말로 나눔 (v1.4.0). 김사원세끼 가게는 '가성비'에도 넣음(채널 성격)
TH={
 'nopo':(r'노포|[0-9]+년 ?(전통|된|째|넘|간 |동안)|[0-9]+대째|3대|대를 이은|대물림|할매|할머니|옛날|오래된|원조', 1),
 'gasung':(r'가성비|저렴|착한 ?가격|[0-9,]+원|만원|천원|무한리필|양 ?많|푸짐|혜자|직장인', 1),
 'meat':(r'고기|갈비|삼겹|목살|한우|소고기|돼지|곱창|막창|대창|숯불|정육|양고기|족발|보쌈|닭갈비|불고기|차돌|육회|등심|안창|뭉티기|오리', 0),
 'sul':(r'주막|술집|포차|포장마차|이자카야|막걸리|안주|선술|와인|하이볼|노가리|호프|주점|가맥|슈퍼|바$', 0),
 'gukbap':(r'국밥|해장|순댓국|순대국|곰탕|설렁탕|감자탕|갈비탕|추어탕|삼계탕|육개장|해장국|내장탕|선지|수육|돼지국|소머리|찌개|두루치기', 0),
 'noodle':(r'면옥|면가|국수|냉면|라멘|라면|우동|짬뽕|짜장|칼국수|막국수|파스타|쌀국수|소바|밀면|콩국수|수제비', 0),
 'bunsik':(r'떡볶이|분식|김밥|마라|탕후루|튀김|어묵|핫도그|쫄면|라볶이|순대(?!국)', 0),
 'dessert':(r'카페|디저트|빵|베이커리|케이크|도넛|도너츠|아이스크림|빙수|커피|쿠키|마카롱|약과|붕어빵|호떡|젤라또|브런치|떡집|찹쌀', 0),
 'sea':(r'회집|세꼬시|수산|해녀|홍탁|횟집|활어|생선회|물회|회덮밥|(?<![가-힣0-9])회(?![가-힣])|해산물|초밥|스시|대게|게장|장어|생선|조개|굴(?!비)|전복|아구|아귀|복어|오징어|낙지|쭈꾸미|주꾸미|새우|해물|꽃게|갈치|고등어|매운탕|문어|멍게|과메기|꼬막', 0),
 'baekban':(r'백반|한식|정식|한정식|밥집|기사식당|가정식|비빔밥|쌈밥|청국장|된장|보리밥|집밥|돌솥', 0),
 'date':(r'파스타|스테이크|레스토랑|이탈리안|프렌치|오마카세|다이닝|와인|양식|비스트로|브런치|코스|분위기|데이트', 1),
 'honbap':(r'혼밥|혼자|1인|기사식당|국밥|백반|김밥|라멘|덮밥|돈가스|돈까스|우동|칼국수', 0),
 'west':(r'통닭|치킨|피자|버거|햄버거|돈가스|돈까스|경양식|스테이크|샌드위치|타코|파스타', 0),
 'china':(r'중식|중국집|반점|짜장|짬뽕|탕수육|만두|딤섬|마라|훠궈|양꼬치|교자|중화', 0),
}

def themes(o):
    full = o['n'] + ' ' + ' '.join(x.get('m', '') + ' ' + x.get('t', '') for x in o['e'])
    t = [k for k, (r, f) in TH.items() if re.search(r, full)]
    if 'gasung' not in t and any(x['s'] == 'ks' for x in o['e']):
        t.append('gasung')
    return t
for o in out:
    t = themes(o)
    if t:
        o['t'] = ','.join(t)
multi = [o for o in out if len({x['s'] for x in o['e']}) >= 2]
print('가게', len(out), '위치 있음', sum(1 for o in out if 'y' in o), '여러 방송', len(multi))
for o in multi[:15]:
    print('  ', o['n'], o['a'][:20], [x['s'] for x in o['e']])
js = ('// 방송 맛집 목록 — 자동 생성 ' + datetime.date.today().isoformat() + ' (tools/build_tv.py)\n'
      '// n 가게 · a 주소(na=1 이면 지역만) · y,x 위치(오픈스트리트맵 Nominatim) · e 방송 목록 [s 방송 · t 회차·제목 · d 날짜 · v 유튜브 · m 메뉴 · src 출처 주소 · sn 출처 이름]\n'
      'window.TV_PLACES = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')).replace('},{"n"', '},\n{"n"') + ';\n')
open(os.path.join(ROOT, 'tv.js'), 'w', encoding='utf-8').write(js)
print('tv.js', len(js), '바이트')
