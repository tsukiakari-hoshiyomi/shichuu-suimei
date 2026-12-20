/**
 * 月灯り 今月と今日の運勢（unsei.js）
 *
 * 命式計算ページの「詳細はこちら（note）へ」の下に表示するブロック。
 *   import { renderUnsei } from './unsei.js';
 *   renderUnsei(document.getElementById('unsei'), r.dayKanshi);
 *
 * 必要なファイル：unsei-core.js / hitokoto-texts.js / unsei-texts.js（同じフォルダ）
 */
import { dayKanshi, monthKanshi, setsuiri, fortune, dayFortunes } from './unsei-core.js';
import { TSUHEN_TEXTS } from './unsei-texts.js';
import { hitokotoText, DAY_TYPES } from './hitokoto-texts.js';

const CSS = `
.unsei{margin-top:1.6rem;display:grid;gap:1.2rem}
.unsei h2{font-size:1.15rem;letter-spacing:.15em;font-weight:500;text-align:center;color:var(--accent,#d8b077);margin:.6rem 0 0}
.unsei .u-card{background:var(--panel,rgba(255,255,255,.045));border:1px solid var(--panel-border,rgba(230,220,200,.18));border-radius:14px;padding:1.4rem 1.4rem 1.3rem;backdrop-filter:blur(6px)}
.unsei .u-when{font-size:1.15rem;color:var(--ink,#efe7d6);letter-spacing:.08em;display:flex;flex-wrap:wrap;gap:.2rem .8rem;align-items:baseline}
.unsei .u-when small{font-size:.82rem;color:var(--sub,#93a0b8);letter-spacing:.1em}
.unsei .u-theme{font-size:1.2rem;line-height:1.5;margin:.6rem 0 .5rem;color:var(--accent,#d8b077)}
.unsei .u-text{margin:0;font-size:.98rem;line-height:1.95}
.unsei .u-badge{display:inline-block;margin-top:.8rem;font-size:.85rem;border-radius:999px;padding:.15rem .8rem}
.unsei .good{background:rgba(216,176,119,.18);color:#f0d3a2}
.unsei .care{background:rgba(147,160,184,.18);color:#c9d2e3}
.unsei .u-cal{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;margin:.9rem 0 1rem;text-align:center}
.unsei .u-cal .wd{font-size:.75rem;color:var(--sub,#93a0b8);padding-bottom:2px}
.unsei .u-cal .d{position:relative;border-radius:8px;padding:.35rem 0 .55rem;font-size:.95rem;border:1px solid transparent}
.unsei .u-cal .d small{display:block;font-size:.65rem;color:var(--sub,#93a0b8);line-height:1}
.unsei .u-cal .d.past{opacity:.4}
.unsei .u-cal .d.today{border-color:var(--ink,#efe7d6)}
.unsei .u-cal .d.good{background:rgba(216,176,119,.22)}
.unsei .u-cal .d.care{background:rgba(147,160,184,.2)}
.unsei .u-cal .d.good::after,.unsei .u-cal .d.care::after{content:"";position:absolute;left:50%;bottom:4px;width:5px;height:5px;margin-left:-2.5px;border-radius:50%;background:#d8b077}
.unsei .u-cal .d.care::after{background:#93a0b8}
.unsei .u-list{display:grid;gap:.9rem}
.unsei .u-list h3{font-size:.95rem;font-weight:500;margin:0 0 .3rem;letter-spacing:.1em}
.unsei .u-item{border-left:3px solid #d8b077;padding:.1rem 0 .1rem .8rem}
.unsei .u-item.care{border-color:#93a0b8;background:none;color:inherit}
.unsei .u-item .dates{font-size:1rem}
.unsei .u-item .term{font-size:.85rem;color:var(--sub,#93a0b8);margin-left:.4rem}
.unsei .u-item p{margin:.2rem 0 0;font-size:.9rem;line-height:1.8}
.unsei details{margin-top:1rem;font-size:.9rem}
.unsei summary{cursor:pointer;color:var(--sub,#93a0b8);min-height:44px;display:flex;align-items:center}
.unsei dl{margin:.4rem 0 0;display:grid;gap:.6rem}
.unsei dt{color:var(--accent,#d8b077)}
.unsei dt small{color:var(--sub,#93a0b8);margin-left:.4rem}
.unsei dd{margin:0;line-height:1.8}
.unsei .u-note{font-size:.78rem;color:var(--sub,#93a0b8);margin:.8rem 0 0;line-height:1.7}
`;

const WD = ['日', '月', '火', '水', '木', '金', '土'];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dnum = (y, m, d) => y * 10000 + m * 100 + d;

function addDays(y, m, d, n) {
  const t = new Date(y, m - 1, d + n);
  return { y: t.getFullYear(), m: t.getMonth() + 1, d: t.getDate() };
}

/** いまの節月（開始日〜終了日）を返す */
function currentSetsuMonth(now) {
  const y = now.getFullYear(), m = now.getMonth() + 1, d = now.getDate();
  const mins = now.getHours() * 60 + now.getMinutes();
  const cur = setsuiri(y, m);
  const started = d > cur.d || (d === cur.d && mins >= cur.hh * 60 + cur.mm);
  const sy = started ? y : (m === 1 ? y - 1 : y);
  const sm = started ? m : (m === 1 ? 12 : m - 1);
  const s = setsuiri(sy, sm);
  const ny = sm === 12 ? sy + 1 : sy, nm = sm === 12 ? 1 : sm + 1;
  const n = setsuiri(ny, nm);
  return { month: sm, start: { y: s.y, m: s.m, d: s.d }, end: addDays(n.y, n.m, n.d, -1), setsu: s };
}

function card(when, sub, f, badge) {
  return `<section class="u-card">
    <div class="u-when">${esc(when)}<small>${esc(sub)}</small></div>
    <div class="u-theme">${esc(TSUHEN_TEXTS[f.tsuhen].theme)}</div>
    <p class="u-text">${esc(hitokotoText(f))}</p>
    ${badge || ''}
  </section>`;
}

export function renderUnsei(el, nicchu, now = new Date()) {
  if (!document.getElementById('unsei-style')) {
    const st = document.createElement('style');
    st.id = 'unsei-style';
    st.textContent = CSS;
    document.head.appendChild(st);
  }
  const ty = now.getFullYear(), tm = now.getMonth() + 1, td = now.getDate();
  const today = dnum(ty, tm, td);
  const sm = currentSetsuMonth(now);

  // 今月（節月）と今日
  const mk = monthKanshi(ty, tm, td, now.getHours(), now.getMinutes());
  const dk = dayKanshi(ty, tm, td);
  const mf = fortune(nicchu, mk), df = fortune(nicchu, dk);
  const range = `${sm.start.m}/${sm.start.d}〜${sm.end.m}/${sm.end.d}`;

  // 今月の日ごと
  const days = dayFortunes(nicchu, sm.start, sm.end).map((r) => {
    const [y, m, d] = r.date.split('-').map(Number);
    const t = DAY_TYPES[r.relation];
    return { ...r, y, m, d, n: dnum(y, m, d), wd: new Date(y, m - 1, d).getDay(), kind: t ? t.kind : '' };
  });
  const todayRow = days.find((r) => r.n === today);
  const todayType = todayRow && DAY_TYPES[todayRow.relation];
  const badge = todayType
    ? `<span class="u-badge ${todayType.kind}">${todayType.kind === 'good' ? 'ちょっといい日' : '気をつけたい日'}（${esc(todayRow.relation)}）</span>`
    : '';

  // カレンダー
  const lead = days[0].wd;
  const cells = WD.map((w) => `<div class="wd">${w}</div>`).join('')
    + '<div></div>'.repeat(lead)
    + days.map((r) => {
      const cls = ['d', r.kind, r.n < today ? 'past' : '', r.n === today ? 'today' : ''].filter(Boolean).join(' ');
      const lab = r.d === 1 || r === days[0] ? `<small>${r.m}月</small>` : '<small>&nbsp;</small>';
      return `<div class="${cls}" title="${esc(r.relation)}">${lab}${r.d}</div>`;
    }).join('');

  // 種類ごとに日付をまとめる
  const group = (kind) => Object.entries(DAY_TYPES).filter(([, t]) => t.kind === kind).map(([name, t]) => {
    const ds = days.filter((r) => r.relation === name);
    if (!ds.length) return '';
    return `<div class="u-item ${kind}"><span class="dates">${ds.map((r) => `${r.m}/${r.d}（${WD[r.wd]}）`).join('、')}</span><span class="term">${esc(name)}</span><p>${esc(t.note)}</p></div>`;
  }).join('');
  const good = group('good'), care = group('care');

  const glossary = Object.entries(DAY_TYPES).map(([name, t]) => `<dt>${esc(name)}<small>${esc(t.reading)}</small></dt><dd>${esc(t.note)}</dd>`).join('');

  el.innerHTML = `<div class="unsei">
    <h2>今月と今日の運勢</h2>
    ${card(`◇今月（${sm.month}月）の運勢`, `${range}　${mk}`, mf)}
    ${card(`◇今日（${tm}月${td}日（${WD[now.getDay()]}））の運勢`, dk, df, badge)}
    <section class="u-card">
      <div class="u-when">◇今月（${sm.month}月）の気になる日<small>${range}</small></div>
      <div class="u-cal">${cells}</div>
      <div class="u-list">
        <div><h3>ちょっといい日</h3>${good || '<p class="u-text">今月はありません。</p>'}</div>
        <div><h3>気をつけたい日</h3>${care || '<p class="u-text">今月はありません。</p>'}</div>
      </div>
      <details><summary>言葉の説明</summary><dl>
        ${glossary}
        <dt>節入り<small>せついり</small></dt><dd>四柱推命の暦で月が切り替わる日。毎月4〜8日ごろで、${sm.month}月は${sm.setsu.m}月${sm.setsu.d}日です。</dd>
      </dl></details>
      <p class="u-note">日柱の干支と、その日の干支の組み合わせから出しています。</p>
    </section>
  </div>`;
}
