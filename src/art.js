// Original landscape illustration. Only the trains, queues and track overlays
// are redrawn per tick. The fields and settlements form one cached canvas.
export const W = 960,
  H = 536;
export const inks = [
  '#d05335',
  '#338795',
  '#8a61b2',
  '#c89721',
  '#388051',
  '#c26583',
  '#3c5a95',
  '#936040',
];
export const styles = [
  ['#b2d489', '#99c775', '#d4e395', '#e8d585', '#659d55', '#327657', '#eb7b49', '#87c9cb'],
  ['#e1ba62', '#eabc69', '#dea05d', '#f3d880', '#bc672f', '#7c7950', '#ba503d', '#63b9c9'],
  ['#e1ede5', '#c6dfd8', '#e6efe6', '#c3d6c6', '#629187', '#37685e', '#ac4841', '#88c5d3'],
];
function begin(g) {
  g.beginPath();
  return g;
}
export function line(g, points, color, width) {
  begin(g);
  for (const [x, y] of points) g.lineTo(x, y);
  g.lineWidth = width;
  g.strokeStyle = color;
  g.stroke();
}
function shape(g, points, color) {
  begin(g);
  for (const [x, y] of points) g.lineTo(x, y);
  g.closePath();
  g.fillStyle = color;
  g.fill();
}
export function circle(g, x, y, w, color, h = w) {
  begin(g).ellipse(x, y, w, h, 0, 0, Math.PI * 2);
  g.fillStyle = color;
  g.fill();
}
export function label(g, x, y, w, h, r, col) {
  begin(g).roundRect(x - w / 2, y - h / 2, w, h, r);
  g.fillStyle = col;
  g.fill();
}
export function backdrop(state) {
  const c = document.createElement('canvas');
  c.width = W * 2;
  c.height = H * 2;
  const g = c.getContext('2d');
  g.scale(2, 2);
  const season = state.id,
    ice = season === 2;
  let seed = 381 + season * 13;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const [grass, low, high, crop, green, dark, clay, water] = styles[season];
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.fillStyle = grass;
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 78; i++) {
    const x = rand() * W,
      y = rand() * H,
      w = 30 + rand() * 117;
    circle(g, x, y, w, i % 3 === 0 ? high + '77' : low + '97', w * 0.45);
  }
  for (let i = 0; i < 31; i++) {
    const x = rand() * W,
      y = rand() * H,
      w = 55 + rand() * 46,
      h = 28 + rand() * 42;
    g.save();
    g.translate(x, y);
    g.rotate(rand() * 0.7 - 0.35);
    label(g, 0, 0, w, h, 7, i % 3 === 0 ? crop : high);
    for (let k = 6; k < w - 2; k += 8)
      line(
        g,
        [
          [-w / 2 + k, -h / 2 + 5],
          [-w / 2 + k, h / 2 - 5],
        ],
        i % 3 === 0 ? '#b37b353d' : '#7a9c5e40',
        2
      );
    g.restore();
  }
  for (let i = 0; i < 1230; i++) {
    const x = rand() * W,
      y = rand() * H;
    if (i % 7) circle(g, x, y, 1 + rand() * 2.5, rand() > 0.5 ? '#fffbd480' : '#44634435', 1);
    else
      line(
        g,
        [
          [x - 3, y - 3],
          [x, y + 1],
          [x + 2, y - 3],
        ],
        '#4773336b',
        1.3
      );
  }
  // Meanders are gently offset in the three districts.
  const river = Array.from({ length: 145 }, (_, i) => [
    460 +
      26 * Math.sin(i / 11 + season) +
      24 * Math.cos(i / 17 + 1.6) +
      40 * Math.sin(i / 21 - 1.6),
    i * 4 - 12,
  ]);
  if (season === 1) for (const p of river) p[0] -= 32;
  for (const [color, w] of [
    ['#83a568', 58],
    ['#f5e2a6', 53],
    [water, 44],
    ['#489eb550', 33],
  ])
    line(g, river, color, w);
  for (let i = 0; i < 100; i++) {
    const p = river[Math.floor(rand() * river.length)],
      x = p[0] + rand() * 27 - 14;
    line(
      g,
      [
        [x, p[1]],
        [x + 2, p[1] + rand() * 10],
      ],
      '#ffffff90',
      1.5
    );
  }
  for (let i = 0; i < 25; i++) {
    const x = rand() * W,
      y = (i > 16 ? H - 6 : 12) + rand() * 28,
      w = 16 + rand() * 40;
    if (Math.abs(x - 450) < 60) continue;
    shape(
      g,
      [
        [x - w, y + 4],
        [x, y - w * 1.08],
        [x + w, y + 4],
      ],
      '#879473'
    );
    shape(
      g,
      [
        [x - w, y + 4],
        [x, y - w * 1.08],
        [x + 4, y],
        [x + w, y + 4],
      ],
      '#5a836e'
    );
    shape(
      g,
      [
        [x - 0.46 * w, y - 0.57 * w],
        [x, y - w * 1.08],
        [x + 0.54 * w, y - 0.49 * w],
        [x + 0.12 * w, y - 0.63 * w],
        [x - 0.06 * w, y - 0.42 * w],
        [x - 0.25 * w, y - 0.68 * w],
      ],
      '#fff9e6'
    );
  }
  function tree(x, y, w) {
    circle(g, x + 3, y + 1, w * 0.92, '#395e4542', w * 0.44);
    line(
      g,
      [
        [x, y],
        [x, y - w],
      ],
      '#754c36',
      w * 0.22
    );
    if (ice || rand() > 0.55) {
      shape(
        g,
        [
          [x - w, y - 3],
          [x, y - w * 2.7],
          [x + w, y - 3],
        ],
        dark
      );
      shape(
        g,
        [
          [x - w * 0.8, y - w],
          [x, y - w * 2.9],
          [x + w * 0.8, y - w],
        ],
        ice ? '#fafdf3' : green
      );
    } else {
      circle(g, x, y - w * 1.4, w, dark, w * 1.16);
      circle(g, x - w * 0.19, y - w * 1.78, w * 0.9, green);
      circle(g, x - w * 0.55, y - w * 2.1, w * 0.34, season === 1 ? '#f1a154' : '#83b759');
    }
  }
  for (let i = 0; i < 68; i++) {
    const X = rand() * W,
      Y = rand() * H;
    for (let j = 0; j < 13; j++) {
      const x = X + rand() * 67 - 34,
        y = Y + j * 3;
      if (
        Math.abs(x - river[Math.min(144, Math.max(0, Math.round((y + 12) / 4)))][0]) < 34 ||
        state.sites.some((s) => Math.hypot(s.x - x, s.y - y) < 60)
      )
        continue;
      tree(x, y, 4 + rand() * 5.8);
    }
  }
  for (const s of state.sites) {
    circle(g, s.x, s.y, 57, '#ffecb88a', 36);
    for (let i = 0; i < 12; i++) {
      const x = s.x + Math.cos(i * 0.52) * (45 + rand() * 16),
        y = s.y + Math.sin(i * 0.52) * (26 + rand() * 18);
      if (i % 4 === 0) {
        tree(x, y, 7);
        continue;
      }
      const w = 12 + rand() * 10,
        h = 8 + rand() * 8;
      label(g, x + 4, y + 1, w + 5, h, 2, '#67452a38');
      g.fillStyle = '#ffedbe';
      g.fillRect(x - w * 0.5, y - h, w, h);
      g.fillStyle = '#b49a7e';
      g.fillRect(x + w * 0.16, y - h, w * 0.34, h);
      g.fillStyle = dark;
      g.fillRect(x - 4, y - 6, 3, 6);
      shape(
        g,
        [
          [x - w * 0.65, y - h + 1],
          [x - w * 0.4, y - h - 6],
          [x + w * 0.4, y - h - 6],
          [x + w * 0.65, y - h + 1],
        ],
        ice ? '#fffbef' : i % 3 ? clay : '#9d5842'
      );
    }
  }
  return c;
}
export function curve(g, i, t) {
  const e = g.edges[i],
    a = g.sites[e.a],
    b = g.sites[e.b];
  const dx = b.x - a.x,
    dy = b.y - a.y,
    d = Math.hypot(dx, dy),
    off = Math.sin(t * Math.PI) * (i % 2 ? 1 : -1) * d * 0.095;
  return [a.x + dx * t - (dy / d) * off, a.y + dy * t + (dx / d) * off];
}
export function tracks(ctx, state, path, active, bridge, selected) {
  if (active) {
    if (bridge) line(ctx, path, '#4c493f', 21);
    line(ctx, path, '#f3d8a1', 15);
    ctx.setLineDash([3.5, 6]);
    line(ctx, path, '#735342', 13);
    ctx.setLineDash([]);
    line(ctx, path, '#344a44', 8.5);
    line(ctx, path, '#f8e6bb', 4.6);
  } else {
    line(ctx, path, '#fff8dd88', 10);
    ctx.setLineDash([5, 8]);
    line(ctx, path, selected ? '#bf4828' : '#616148', 3);
    ctx.setLineDash([]);
  }
}
export function engine(ctx, g, t, fraction) {
  const edge = g.edges[t.route],
    phase = Math.max(0, Math.min(1, (t.clock - 3 + fraction) / edge.travel)),
    offset = Math.min(0.25, (t.capacity === 6 ? 68 : 54) / (edge.travel * 21)),
    travel = offset + phase * (1 - 2 * offset),
    u = edge.a === t.from ? travel : 1 - travel;
  const [x, y] = curve(g, t.route, u),
    [x2, y2] = curve(g, t.route, u + 0.005);

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(y2 - y, x2 - x) + (edge.a === t.from ? 0 : Math.PI));
  for (let i = 0; i < t.capacity / 3; i++) {
    const X = -21 - i * 18;
    label(ctx, X, 1, 18, 14, 3, '#283532');
    label(ctx, X, 0, 15, 10, 2, '#fff3c8');
    for (let j = 0; j < 3; j++)
      circle(
        ctx,
        X - 4 + j * 4,
        0,
        1.8,
        t.load[i * 3 + j] ? inks[t.load[i * 3 + j].to] : '#ccbfa4'
      );
  }
  label(ctx, 0, 1, 27, 17, 4, '#293b33');
  label(ctx, -1, 0, 22, 12, 2, '#d94c27');
  label(ctx, -6, 0, 9, 11, 1, '#fff5cf');
  circle(ctx, 5, 0, 3.8, '#2d3743');
  circle(ctx, 5, 0, 1.8, '#6b7362');
  ctx.restore();
}
