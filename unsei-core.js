/**
 * 月灯り 運勢計算コア（unsei-core.js）
 *
 * スプレッドシート「四柱推命_鑑定」のカレンダー／運勢シートの計算を移植したもの。
 * 日柱（日干支）を1つ入れると、年・月・日の運勢
 * （通変星・十二運星・バイオリズム・干支の関係）を返す。
 *
 * 依存ライブラリなし。ブラウザ（React など）でも Node.js でもそのまま import できる。
 * 日付はすべて日本時間（JST）として扱う。
 */

// ───────────────────────── 基本データ ─────────────────────────

export const STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
export const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

/** 六十干支（甲子=0 … 癸亥=59） */
export const KANSHI = Array.from({ length: 60 }, (_, i) => STEMS[i % 10] + BRANCHES[i % 12]);

export const TSUHEN = ['比肩', '劫財', '食神', '傷官', '偏財', '正財', '偏官', '正官', '偏印', '印綬'];

export const JUNIUN = ['胎', '養', '長生', '沐浴', '冠帯', '建禄', '帝旺', '衰', '病', '死', '墓', '絶'];

/** バイオリズム12期（運勢シート Q37:R48 と同じ順番・記号） */
export const BIORHYTHM = [
  { name: '夜明けの時期', mark: '○' },
  { name: '進化の時期', mark: '○' },
  { name: '決意の時期', mark: '○' },
  { name: '休息の時期', mark: '×' },
  { name: '青春の時期', mark: '◎' },
  { name: '空転の時期', mark: '××' },
  { name: '飛躍の時期', mark: '◎◎' },
  { name: '絶好調の時期', mark: '◎◎' },
  { name: '頂点の時期', mark: '◎◎' },
  { name: '忍耐の時期　運気の真空状態(入り)', mark: '天' },
  { name: '陰徳の時期　運気の真空状態(核)', mark: '中' },
  { name: '修行の時期　運気の真空状態(残)', mark: '殺' },
];

/** 干支の関係（スプレッドシートの列の並び順） */
export const RELATIONS = ['律音', '宿命大半会', '干合', '支合', '納音', '悔気', '天剋地中'];

// ───────────────────────── 干支の基本操作 ─────────────────────────

const mod = (a, n) => ((a % n) + n) % n;

/** '丙午' → 42。数値（0〜59）が来たらそのまま返す */
export function kanshiIndex(k) {
  if (typeof k === 'number') return mod(k, 60);
  const i = KANSHI.indexOf(k);
  if (i < 0) throw new Error(`干支ではありません: ${k}`);
  return i;
}

/** 天干番号・地支番号 → 干支番号（陰陽が合わない組み合わせは -1） */
export function kanshiFrom(stem, branch) {
  if (mod(stem, 2) !== mod(branch, 2)) return -1;
  return mod(6 * stem - 5 * branch, 60);
}

const stemOf = (i) => i % 10;
const branchOf = (i) => i % 12;

// ───────────────────────── 暦（干支の算出） ─────────────────────────

/** 西暦の年月日 → ユリウス通日（正午基準の整数） */
function jdn(y, m, d) {
  const a = Math.floor((14 - m) / 12);
  const yy = y + 4800 - a;
  const mm = m + 12 * a - 3;
  return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4)
    - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
}

/** 日干支（JSTの暦日で判定。0時で切り替え） */
export function dayKanshi(y, m, d) {
  return KANSHI[mod(jdn(y, m, d) + 49, 60)];
}

/* ---- 太陽黄経（Meeus『天文アルゴリズム』25章の簡易式。誤差おおむね数分〜15分） ---- */

const rad = (deg) => (deg * Math.PI) / 180;

/** ΔT（秒）：Espenak & Meeus の近似式 */
function deltaT(year) {
  const t = year - 2000;
  if (year < 1900) return -2.79 + 1.494119 * (year - 1900);
  if (year < 1920) { const u = year - 1900; return -2.79 + 1.494119 * u - 0.0598939 * u ** 2 + 0.0061966 * u ** 3 - 0.000197 * u ** 4; }
  if (year < 1941) { const u = year - 1920; return 21.20 + 0.84493 * u - 0.076100 * u ** 2 + 0.0020936 * u ** 3; }
  if (year < 1961) { const u = year - 1950; return 29.07 + 0.407 * u - u ** 2 / 233 + u ** 3 / 2547; }
  if (year < 1986) { const u = year - 1975; return 45.45 + 1.067 * u - u ** 2 / 260 - u ** 3 / 718; }
  if (year < 2005) { const u = t; return 63.86 + 0.3345 * u - 0.060374 * u ** 2 + 0.0017275 * u ** 3 + 0.000651814 * u ** 4 + 0.00002373599 * u ** 5; }
  if (year < 2050) return 62.92 + 0.32217 * t + 0.005589 * t ** 2;
  if (year < 2150) return -20 + 32 * ((year - 1820) / 100) ** 2 - 0.5628 * (2150 - year);
  return -20 + 32 * ((year - 1820) / 100) ** 2;
}

/** 太陽の視黄経（度）。jdTT は力学時のユリウス日 */
function sunLongitude(jdTT) {
  const T = (jdTT - 2451545.0) / 36525;
  const L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
  const M = rad(357.52911 + 35999.05029 * T - 0.0001537 * T * T);
  const C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(M)
    + (0.019993 - 0.000101 * T) * Math.sin(2 * M)
    + 0.000289 * Math.sin(3 * M);
  const omega = rad(125.04 - 1934.136 * T);
  return mod(L0 + C - 0.00569 - 0.00478 * Math.sin(omega), 360);
}

/** 太陽黄経が angle 度になる瞬間（JSTの Date 相当の「JSTユリウス日」）を、近い年から探す */
function solarTermJD(year, angle) {
  // 春分(0°)が3月20日ごろ。そこからの日数で初期値を置く
  let jd = jdn(year, 3, 20) - 0.5 + mod(angle, 360) / 360 * 365.2422;
  if (angle >= 270) jd -= 365.2422; // 小寒・大寒などはその年の1月側
  for (let i = 0; i < 20; i++) {
    const diff = mod(angle - sunLongitude(jd) + 180, 360) - 180;
    jd += (diff / 360) * 365.2422;
    if (Math.abs(diff) < 1e-7) break;
  }
  const jdUT = jd - deltaT(year) / 86400;
  return jdUT + 9 / 24; // JST
}

/** JSTユリウス日 → { y, m, d, hh, mm } */
function fromJD(jdJST) {
  const z = Math.floor(jdJST + 0.5);
  const f = jdJST + 0.5 - z;
  let a = z;
  if (z >= 2299161) { const al = Math.floor((z - 1867216.25) / 36524.25); a = z + 1 + al - Math.floor(al / 4); }
  const b = a + 1524, c = Math.floor((b - 122.1) / 365.25), d = Math.floor(365.25 * c), e = Math.floor((b - d) / 30.6001);
  const day = b - d - Math.floor(30.6001 * e);
  const m = e < 14 ? e - 1 : e - 13;
  const y = m > 2 ? c - 4716 : c - 4715;
  let mins = Math.round(f * 1440);
  return { y, m, d: day, hh: Math.floor(mins / 60), mm: mins % 60 };
}

/** 各月の「節」と太陽黄経（1月=小寒 … 12月=大雪） */
export const SETSU = [
  { month: 1, name: '小寒', angle: 285 }, { month: 2, name: '立春', angle: 315 },
  { month: 3, name: '啓蟄', angle: 345 }, { month: 4, name: '清明', angle: 15 },
  { month: 5, name: '立夏', angle: 45 }, { month: 6, name: '芒種', angle: 75 },
  { month: 7, name: '小暑', angle: 105 }, { month: 8, name: '立秋', angle: 135 },
  { month: 9, name: '白露', angle: 165 }, { month: 10, name: '寒露', angle: 195 },
  { month: 11, name: '立冬', angle: 225 }, { month: 12, name: '大雪', angle: 255 },
];

/** その年・その月の節入り日時（JST） */
export function setsuiri(year, month) {
  const s = SETSU[month - 1];
  const t = fromJD(solarTermJD(year, s.angle));
  return { name: s.name, ...t };
}

/** JSTの日時が節入りより前か */
function beforeSetsu(y, m, d, hh, mm, setsu) {
  const a = [y, m, d, hh, mm], b = [setsu.y, setsu.m, setsu.d, setsu.hh, setsu.mm];
  for (let i = 0; i < 5; i++) if (a[i] !== b[i]) return a[i] < b[i];
  return false; // ちょうど節入りの瞬間は新しい月
}

/** 年干支（立春で切り替え） */
export function yearKanshi(y, m, d, hh = 12, mm = 0) {
  const sy = (m < 2 || (m === 2 && beforeSetsu(y, m, d, hh, mm, setsuiri(y, 2)))) ? y - 1 : y;
  return KANSHI[mod(sy - 4, 60)];
}

/** 月干支（節入りで切り替え） */
export function monthKanshi(y, m, d, hh = 12, mm = 0) {
  // その月の節入り前なら前の節月
  let my = y, mm_ = m;
  if (beforeSetsu(y, m, d, hh, mm, setsuiri(y, m))) { mm_ = m - 1; if (mm_ === 0) { mm_ = 12; my = y - 1; } }
  // 節月の番号：寅月(2月節)=0 … 丑月(1月節)=11
  const idx = mod(mm_ - 2, 12);
  const solarYear = mm_ === 1 ? my - 1 : my; // 1月節（丑月）は前年扱い
  const yStem = mod(solarYear - 4, 10);
  const stem = mod((yStem % 5) * 2 + 2 + idx, 10);
  const branch = mod(2 + idx, 12);
  return KANSHI[kanshiFrom(stem, branch)];
}

// ───────────────────────── 星の算出 ─────────────────────────

/** 通変星：日干から見た相手の天干 */
export function tsuhen(dayStem, otherStem) {
  const ds = typeof dayStem === 'number' ? dayStem : STEMS.indexOf(dayStem);
  const os = typeof otherStem === 'number' ? otherStem : STEMS.indexOf(otherStem);
  const rel = mod(Math.floor(os / 2) - Math.floor(ds / 2), 5); // 0同じ 1生む 2剋す 3剋される 4生まれる
  const same = ds % 2 === os % 2;
  return TSUHEN[rel * 2 + (same ? 0 : 1)];
}

/**
 * 十二運星表：日干（行）× 地支（子〜亥）。値は JUNIUN の番号（16進1文字）。
 * 運勢シート C19:O30 の表（参照画像に準拠）をそのまま写したもの。
 * 一般的な表と違う箇所：戊×子=絶（一般には胎）、壬×亥=帝旺（一般には建禄）
 */
const JUNIUN_TABLE = [
  '3456789ab012', // 甲
  '876543210ba9', // 乙
  '0123456789ab', // 丙
  'ba9876543210', // 丁
  'b123456789ab', // 戊
  'ba9876543210', // 己
  '9ab012345678', // 庚
  '210ba9876543', // 辛
  '6789ab012346', // 壬
  '543210ba9876', // 癸
];

/** 十二運星：日干 × 相手の地支 */
export function juniun(dayStem, branch) {
  const ds = typeof dayStem === 'number' ? dayStem : STEMS.indexOf(dayStem);
  const b = typeof branch === 'number' ? branch : BRANCHES.indexOf(branch);
  return JUNIUN[parseInt(JUNIUN_TABLE[ds][b], 16)];
}

/** 空亡（日柱の旬から） */
export function kuubou(dayK) {
  const g = Math.floor(kanshiIndex(dayK) / 10);
  const a = mod(10 - 2 * g, 12);
  return BRANCHES[a] + BRANCHES[a + 1];
}

/** バイオリズム：日柱 × 相手の地支 */
export function biorhythm(dayK, branch) {
  const di = kanshiIndex(dayK);
  const b = typeof branch === 'number' ? branch : BRANCHES.indexOf(branch);
  const g = Math.floor(di / 10); // 旬（空亡グループ）
  const yin = di % 2;
  return BIORHYTHM[mod(b + 2 * g - yin, 12)];
}

/** 干支の関係：日柱 × 相手の干支。該当するものをすべて配列で返す */
export function relations(dayK, otherK) {
  const a = kanshiIndex(dayK), b = kanshiIndex(otherK);
  const ds = stemOf(a), os = stemOf(b), db = branchOf(a), ob = branchOf(b);
  const stemDiff = mod(os - ds, 10), branchDiff = mod(ob - db, 12);
  const kango = stemDiff === 5;
  const shigo = mod(db + ob, 12) === 1;
  const hits = [];
  if (a === b) hits.push('律音');
  if (ds === os && (branchDiff === 4 || branchDiff === 8)) hits.push('宿命大半会');
  if (kango) hits.push('干合');
  if (shigo) hits.push('支合');
  if (ds === os && branchDiff === 6) hits.push('納音');
  if (kango && shigo) hits.push('悔気');
  if (stemDiff === 6 && branchDiff === 6) hits.push('天剋地中');
  return hits;
}

/** 表示用の関係名（スプレッドシートの P 列と同じ：悔気を優先、それ以外は連結） */
export function relationLabel(hits) {
  if (hits.includes('悔気')) return '悔気';
  return hits.join('');
}

// ───────────────────────── 運勢のまとめ ─────────────────────────

/**
 * 日柱 × ある干支（年・月・日のどれでも）の運勢
 * @returns {{kanshi, tsuhen, juniun, biorhythm, mark, relations, relation}}
 */
export function fortune(dayK, targetK) {
  const di = kanshiIndex(dayK), ti = kanshiIndex(targetK);
  const bio = biorhythm(di, branchOf(ti));
  const hits = relations(di, ti);
  return {
    kanshi: KANSHI[ti],
    tsuhen: tsuhen(stemOf(di), stemOf(ti)),
    juniun: juniun(stemOf(di), branchOf(ti)),
    biorhythm: bio.name,
    mark: bio.mark,
    relations: hits,
    relation: relationLabel(hits),
  };
}

/** 年運（fromYear〜toYear）。年は立春切り替えの年干支 */
export function yearFortunes(dayK, fromYear, toYear) {
  const out = [];
  for (let y = fromYear; y <= toYear; y++) {
    out.push({ year: y, ...fortune(dayK, mod(y - 4, 60)) });
  }
  return out;
}

/** 月運：指定年の12か月（各月の節入り以降の節月。スプレッドシートの「2026/1=己丑」と同じ並び） */
export function monthFortunes(dayK, year) {
  const out = [];
  for (let m = 1; m <= 12; m++) {
    const s = setsuiri(year, m);
    const k = monthKanshi(s.y, s.m, s.d, s.hh, s.mm);
    out.push({ year, month: m, setsuiri: s, ...fortune(dayK, k) });
  }
  return out;
}

/** 日運：from〜to（{y,m,d}）の毎日 */
export function dayFortunes(dayK, from, to) {
  const out = [];
  const end = jdn(to.y, to.m, to.d);
  for (let j = jdn(from.y, from.m, from.d); j <= end; j++) {
    const { y, m, d } = fromJD(j); // 正午のJD → 日付
    out.push({ date: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`, ...fortune(dayK, mod(j + 49, 60)) });
  }
  return out;
}

/** 生年月日（JST）から命式の四柱を出す。時刻が無ければ時柱は null */
export function pillars(y, m, d, hh = null, mm = 0) {
  const t = hh == null ? 12 : hh;
  const day = dayKanshi(y, m, d);
  let hour = null;
  if (hh != null) {
    const hb = mod(Math.floor((hh + 1) / 2), 12);
    const ds = STEMS.indexOf(day[0]);
    // 23時以降は翌日の日干で時干を出す流派もあるが、ここでは当日の日干を使う
    const hs = mod((ds % 5) * 2 + hb, 10);
    hour = KANSHI[kanshiFrom(hs, hb)];
  }
  return {
    year: yearKanshi(y, m, d, t, mm),
    month: monthKanshi(y, m, d, t, mm),
    day,
    hour,
  };
}
