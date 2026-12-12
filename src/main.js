import { $, t, download, ready, read, store, toast, sound } from './ui.js';
import {
  chapters,
  create,
  tick,
  price,
  buy,
  suggest,
  undo,
  snapshot,
  resume,
  points,
  line as active,
  MAX_QUEUE,
} from './valley.ts';
import { W, H, backdrop, inks, circle, curve, tracks, engine, label } from './art.js';
import './style.css';

$('#app').innerHTML = `
<header class="row"><svg viewBox="0 0 42 38" width="38" aria-hidden="true"><rect x="7" y="2" width="28" height="27" rx="8" fill="#ffe2a6"/><path stroke="currentColor" stroke-width="3" d="M14 28L7 36 M28 28L35 36 M12 33H30"/><rect x="11" y="7" width="20" height="10" rx="3" fill="#427361"/><circle cx="14" cy="23" r="2" fill="#254238"/><circle cx="28" cy="23" r="2" fill="#254238"/></svg>
<h1>Meadowline</h1>
<select id="chapter" class="push" aria-label="${t('Mapa', 'Map')}">${chapters.map((c, i) => '<option value="' + i + '">' + (i + 1) + ' · ' + t(...c.title) + '</option>').join('')}</select>
<button id="audio" aria-pressed="false">${t('Zvuk', 'Audio')}</button></header>
<section class="numbers">
<div><small>${t('Rozpočet', 'Budget')}</small><strong id="budget"></strong></div>
<div><small>${t('V cieli', 'Arrivals')}</small><strong id="goal"></strong></div>
<div><small>${t('Čakajú', 'Waiting')}</small><strong id="waiting"></strong></div>
<div><small>${t('Prestupy', 'Transfers')}</small><strong id="changes"></strong></div>
<div><small>${t('Čas', 'Time left')}</small><strong id="time"></strong></div></section>
<div class="landscape"><canvas id="board" width="1920" height="1072" aria-label="${t('Sieť železníc. Spoje vyberieš aj pod mapou.', 'Valley network. All routes can also be selected below the map.')}"></canvas>
<div id="done" hidden><div><h2 id="result"></h2><p id="summary"></p><small id="verify" role="status"></small><div class="row"><button id="review">${t('Pozrieť mapu', 'Inspect map')}</button><button id="next" class="primary"></button></div></div></div>
</div>
<div class="transport row"><button id="go" class="primary"></button><button id="rate">1×</button><button id="undo">↶ ${t('Späť', 'Undo')}</button>
<button id="suggest" class="push">${t('Tip na spoj', 'Suggest line')}</button><button id="reset">↺ ${t('Odznova', 'Reset')}</button></div>
<div class="purchase row"><select id="route" aria-label="${t('Spoj', 'Route')}"></select>
<button id="build"></button><span id="detail"></span></div>
<p id="flag" role="status"></p>
<details><summary>${t('Ako hrať a zdieľať sieť', 'Railway guide and sharing')}</summary>
<p>${t('Najprv prepoj obce. Číslo v bielej značke je cena trate, zelená značka ukazuje kapacitu vlaku. Vyber spoj na mape alebo v zozname a potvrď stavbu. Vlak má tri miesta. Za 19 mincí mu pridáš ďalší vozeň.', 'Connect the villages. A cream sign shows the cost of a new line. A green sign shows train capacity. Select a line on the map or in the list and confirm the build. Each train starts with three seats. Add a carriage for 19 coins.')}</p>
<p>${t('Bodka pri stanici má farbu cieľa cestujúceho. Vlaky jazdia v oboch smeroch a ľudia prestupujú automaticky. Každý príchod zarobí šesť mincí. Ak na niektorej stanici čaká viac ako deväť ľudí sedem sekúnd, doprava sa zastaví.', 'Each dot has the colour of the destination. Trains shuttle in both directions. Passengers change automatically and earn six coins on arrival. Keep queues below ten. Seven continuous seconds of overcrowding anywhere will end the run.')}</p>
<div class="row"><button id="export">${t('Uložiť plán', 'Export plan')}</button><button id="load">${t('Načítať plán', 'Load plan')}</button><input type="file" id="file" hidden accept=".json,application/json"><span id="record"></span></div>
</details>`;
const canvas = $('#board'),
  ctx = canvas.getContext('2d');
ctx.scale(2, 2);
ctx.lineJoin = 'round';
ctx.lineCap = 'round';
const bell = sound();
let g,
  background,
  paths,
  selected,
  playing = false,
  rate = 1,
  acc = 0,
  last = 0,
  sequence = 0,
  alerted = false;
const time = (steps) =>
  Math.floor(Math.ceil(steps / 4) / 60) + ':' + String(Math.ceil(steps / 4) % 60).padStart(2, '0');
const key = (id) => 'valley.1.' + id;
const station = (i) => t(...g.sites[i].name);
function persist() {
  store(key(g.id), snapshot(g));
  store('meadow-map', g.id);
}
function name(i) {
  const e = g.edges[i];
  return station(e.a) + ' – ' + station(e.b);
}
function load(id, fresh = false, external = null) {
  try {
    g = external || (!fresh && resume(read(key(id), null))) || create(id);
    if (g.id !== id) g = create(id);
  } catch {
    g = create(id);
  }
  sequence++;
  playing = false;
  acc = 0;
  rate = 1;
  alerted = false;
  $('#rate').textContent = '1×';
  $('#chapter').value = id;
  background = backdrop(g);
  paths = g.edges.map((_, i) => Array.from({ length: 41 }, (_, j) => curve(g, i, j / 40)));
  selected = Math.max(0, suggest(g));
  $('#done').hidden = true;
  rebuild();
  hud();
  paint();
  if (g.end) complete(false);
}
function rebuild() {
  const select = $('#route');
  select.replaceChildren();
  g.edges.forEach((e, i) => {
    const o = document.createElement('option'),
      l = active(g, i);
    o.textContent =
      (l ? '● ' : '') +
      name(i) +
      ' · ' +
      (l ? l.capacity + ' ' + t('miest', 'seats') : price(g, i));
    o.value = i;
    select.append(o);
  });
  select.value = selected;
  $('#record').textContent = t('Najviac bodov', 'High score') + ' ' + read('best.' + key(g.id), 0);
}
function hud() {
  $('#budget').textContent = '● ' + g.money;
  $('#goal').textContent = g.delivered + ' / ' + g.map.target;
  $('#time').textContent = time(g.map.limit - g.steps);
  $('#waiting').textContent = g.waiting.reduce((s, q) => s + q.length, 0);
  $('#changes').textContent = g.transfers;
  $('#go').textContent = g.end
    ? t('Výsledok', 'Result')
    : playing
      ? t('Ⅱ Pauza', 'Ⅱ Pause')
      : g.steps
        ? t('▶ Pokračovať', '▶ Resume')
        : t('▶ Spustiť', '▶ Start');
  $('#undo').disabled = !!g.end || !g.actions.length;
  $('#suggest').disabled = !!g.end;
  $('#route').value = selected;
  const edge = g.edges[selected],
    train = active(g, selected),
    cost = price(g, selected);
  $('#build').disabled = !!g.end || cost > g.money;
  $('#build').textContent = !train
    ? t('Postaviť', 'Build') + ' · ' + cost
    : train.capacity < 6
      ? t('Pridať vozeň', 'Add carriage') + ' · 19'
      : t('Plná kapacita', 'Max capacity');
  $('#detail').textContent =
    (edge.bridge ? t('Most', 'Bridge') : t('Trať', 'Line')) +
    ' · ' +
    ((edge.travel + 3) / 4).toFixed(2) +
    ' s' +
    (train ? ' · ' + train.load.length + '/' + train.capacity + ' ' + t('miest', 'seats') : '');
  const issue = $('#flag');
  issue.classList.toggle('danger', g.danger > 0);
  issue.textContent = g.end
    ? t(
        'Jazda skončila. Výsledok si otvoríš tlačidlom nad zoznamom spojov.',
        'Run complete. Open the results above the lines list.'
      )
    : g.danger
      ? t('Preplnená stanica! Zostáva ', 'Overcrowded! Time left ') +
        Math.ceil((28 - g.danger) / 4) +
        ' s'
      : g.sites.some((_, i) => i && g.paths[0][i] < 0)
        ? t(
            'Niektoré obce sú odrezané. Vyber cenu na mape a postav spoj.',
            'Some villages are isolated. Select a price on the map and build a line.'
          )
        : t(
            'Všetky obce sú prepojené. Sleduj rady na staniciach a pridávaj vozne.',
            'All villages are connected. Watch queues and add carriages.'
          );
  $('#app').dataset.state = g.end || (playing ? 'running' : 'planning');
}
function text(str, x, y, size, c = '#254137', weight = 750) {
  ctx.fillStyle = c;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.font = weight + ' ' + size + 'px "Segoe UI",sans-serif';
  ctx.fillText(String(str), x, y);
}
function paint() {
  ctx.drawImage(background, 0, 0, W, H);
  for (const live of [false, true])
    paths.forEach((path, i) => {
      if (!!active(g, i) === live) tracks(ctx, g, path, live, g.edges[i].bridge, i === selected);
    });
  for (const t of g.trains) engine(ctx, g, t, acc / 250);
  for (let i = 0; i < paths.length; i++) {
    const [mx, my] = paths[i][20],
      steep =
        Math.abs(paths[i][0][0] - paths[i][40][0]) < Math.abs(paths[i][0][1] - paths[i][40][1]),
      x = mx + (active(g, i) && steep ? 33 : 0),
      y = my - (active(g, i) && !steep ? 29 : 0),
      tr = active(g, i);
    if (i === selected) {
      label(ctx, x, y, 64, 43, 20, '#fffada');
      label(ctx, x, y, 58, 38, 19, '#eb6629');
    }
    label(ctx, x, y + 2, 49, 29, 14, '#5e512d99');
    label(ctx, x, y, 47, 28, 14, tr ? '#26483b' : '#fff9dc');
    text(tr ? '×' + tr.capacity : g.edges[i].cost, x, y, 18, tr ? '#fffbd9' : '#453b2f');
  }
  g.sites.forEach(({ x, y }, i) => {
    const n = station(i),
      q = g.waiting[i];
    circle(ctx, x + 1, y + 3, 23, '#243b33a8');
    circle(ctx, x, y, 22, '#fffbe6');
    circle(ctx, x, y, 17, inks[i]);
    text(i + 1, x, y - 1, 18, '#fffcee');
    const w = Math.max(n.length * 11 + 23, 66);
    label(ctx, x, y - 40, w, 28, 7, '#fff9e3');
    text(n, x, y - 41, 18);
    const width = 28 + 13 * Math.min(q.length, 7);
    label(ctx, x, y + 39, width, 24, 11, q.length > MAX_QUEUE ? '#b63626' : '#fffcf0');
    text(q.length, x - width / 2 + 13, y + 39, 15, q.length > MAX_QUEUE ? 'white' : '#1c4234');
    for (let j = 0; j < Math.min(q.length, 7); j++)
      circle(ctx, x - width / 2 + 29 + j * 13, y + 39, 5.3, inks[q[j].to]);
  });
}
function choose(index) {
  if (index < 0) return;
  selected = index;
  hud();
  paint();
}
canvas.onclick = (e) => {
  const rect = canvas.getBoundingClientRect(),
    x = ((e.clientX - rect.x) * W) / rect.width,
    y = ((e.clientY - rect.y) * H) / rect.height;
  const distance = (p) => Math.hypot(x - p[0], y - p[1]);
  const nearest = paths
    .map((v, i) => ({ i, d: Math.min(...v.slice(6, 35).map(distance)) + 0.35 * distance(v[20]) }))
    .sort((a, b) => a.d - b.d)[0];
  if (nearest.d < 48) choose(nearest.i);
  else {
    const city = g.sites.findIndex((c) => Math.hypot(c.x - x, c.y - y) < 47);
    if (city < 0) return;
    const queue = g.waiting[city];
    toast(
      station(city) +
        ' · ' +
        (queue.length
          ? queue.map((p) => station(p.to)).join(', ')
          : t('Nikto nečaká', 'No waiting passengers'))
    );
  }
};
$('#route').onchange = (e) => choose(+e.target.value);
$('#build').onclick = () => {
  if (!buy(g, selected)) return;
  bell.play(380, 0.16, 'triangle', 760);
  persist();
  rebuild();
  hud();
  paint();
};
$('#suggest').onclick = () => {
  const id = suggest(g);
  if (id < 0) {
    toast(t('Teraz sa oplatí počkať na ďalšie tržby.', 'Wait for the next fare before investing.'));
    return;
  }
  choose(id);
  toast(name(id) + ' · ' + price(g, id));
};
$('#undo').onclick = () => {
  playing = false;
  const changed = undo(g);
  if (changed === g) toast(t('Táto zmena by ukončila jazdu.', 'That change would end the run.'));
  g = changed;
  persist();
  rebuild();
  hud();
  paint();
};
$('#audio').onclick = () => {
  $('#audio').setAttribute('aria-pressed', String(bell.toggle()));
  bell.play(380, 0.25, 'sine', 510);
};
$('#chapter').onchange = (e) => {
  persist();
  load(+e.target.value);
  persist();
};
$('#go').onclick = () => {
  if (g.end) {
    $('#done').hidden = false;
    return;
  }
  playing = !playing;
  last = performance.now();
  persist();
  hud();
};
$('#rate').onclick = () => {
  rate = rate === 1 ? 2 : rate === 2 ? 4 : 1;
  $('#rate').textContent = rate + '×';
};
$('#reset').onclick = () => {
  load(g.id, true);
  persist();
};
$('#review').onclick = () => ($('#done').hidden = true);
$('#next').onclick = () => {
  load(g.end === 'won' && g.id < 2 ? g.id + 1 : g.id, true);
  persist();
};
$('#export').onclick = () =>
  download('meadow-' + (g.id + 1) + '.json', JSON.stringify(snapshot(g)), 'application/json');
$('#load').onclick = () => $('#file').click();
$('#file').onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    if (file.size > 32768) throw Error();
    const plan = resume(JSON.parse(await file.text()));
    load(plan.id, false, plan);
    persist();
  } catch {
    toast(t('Neplatný cestovný plán', 'Invalid timetable'));
  }
};
async function complete(check = true) {
  playing = false;
  persist();
  hud();
  paint();
  const won = g.end === 'won',
    req = sequence;
  $('#done').hidden = false;
  $('#result').textContent = won
    ? t('Údolie je spojené', 'Valley connected')
    : g.end === 'jam'
      ? t('Stanice sú plné', 'Overcrowded')
      : t('Koniec zmeny', 'Shift ended');
  $('#summary').textContent =
    g.delivered +
    ' / ' +
    g.map.target +
    ' ' +
    t('v cieli', 'arrived') +
    ' · ' +
    points(g) +
    ' ' +
    t('bodov', 'points');
  $('#next').textContent =
    won && g.id < 2 ? t('Ďalšia mapa', 'Next map') : t('Ešte raz', 'Try again');
  const status = $('#verify');
  status.textContent = won
    ? t('Uložené v prehliadači', 'Saved in this browser')
    : t(
        'Postav spoj skôr, ako vyrazia prvé vlaky.',
        'Connect more villages before the first departure.'
      );
  if (!won) return;
  const best = 'best.' + key(g.id);
  if (points(g) > read(best, 0)) store(best, points(g));
  rebuild();
  if (!check) return;
  status.textContent = t('Kontrola cestovného plánu…', 'Checking timetable…');
  try {
    const result = await fetch(
      location.pathname.startsWith('/play/') ? '/api/meadow' : '/api/lab',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(snapshot(g)),
        signal: AbortSignal.timeout(7000),
      }
    );
    const data = await result.json();
    if (req !== sequence) return;
    if (
      !result.ok ||
      data.score !== points(g) ||
      data.delivered !== g.delivered ||
      data.transfers !== g.transfers ||
      data.steps !== g.steps
    )
      throw Error();
    status.textContent = t('Server potvrdil výsledok.', 'Server matched the timetable.');
  } catch {
    if (req === sequence) status.textContent = t('Len lokálny výsledok.', 'Local result only.');
  }
}
function update(now) {
  const dt = Math.max(0, Math.min(300, now - last));
  last = now;
  if (playing) {
    acc += dt * rate;
    while (acc >= 250 && !g.end) {
      const before = g.delivered;
      tick(g);
      acc -= 250;
      if (g.delivered > before) bell.play(630, 0.15, 'sine', 800, 0.035);
      if (g.steps % 8 === 0) persist();
      if (g.danger && !alerted) bell.play(250, 0.3, 'square', 160, 0.022);
      alerted = !!g.danger;
      hud();
    }
    if (g.end) complete();
    else paint();
  }
  requestAnimationFrame(update);
}
const previous = read('meadow-map', 0);
load(Number.isInteger(previous) && chapters[previous] ? previous : 0);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    playing = false;
    persist();
    hud();
  }
});
addEventListener('pagehide', persist);
addEventListener('keydown', (e) => {
  if (
    e.code === 'Space' &&
    !e.repeat &&
    !e.altKey &&
    !e.ctrlKey &&
    !e.metaKey &&
    !/BUTTON|SELECT|INPUT|SUMMARY/.test(e.target.tagName)
  ) {
    e.preventDefault();
    $('#go').click();
  }
});
ready();
requestAnimationFrame(update);
