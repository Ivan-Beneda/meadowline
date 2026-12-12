/** One simulation tick is a quarter second at normal speed. Integer ticks also
 * serve as stable timestamps for replay and network validation. */
export type Site = { x: number; y: number; name: [string, string] };
export type Edge = { a: number; b: number; cost: number; travel: number; bridge: boolean };
export type Passenger = { to: number; born: number };
export type Train = {
  route: number;
  from: number;
  clock: number;
  capacity: number;
  load: Passenger[];
};
export type Move = [number, number];
type MapSpec = {
  title: [string, string];
  positions: [number, number][];
  pairs: [number, number][];
  built: number[];
  funds: number;
  target: number;
  limit: number;
  gap: number;
  seed: number;
};
export const chapters: MapSpec[] = [
  {
    title: ['Jarný sad', 'Spring Orchard'],
    positions: [
      [103, 202],
      [315, 108],
      [601, 160],
      [835, 101],
      [273, 405],
      [720, 396],
    ],
    pairs: [
      [0, 1],
      [1, 2],
      [2, 3],
      [0, 4],
      [1, 4],
      [2, 5],
      [3, 5],
      [4, 5],
      [2, 4],
    ],
    built: [0, 1],
    funds: 102,
    target: 18,
    limit: 420,
    gap: 12,
    seed: 137,
  },
  {
    title: ['Zlatá žatva', 'Harvest Gold'],
    positions: [
      [90, 137],
      [326, 195],
      [589, 108],
      [831, 198],
      [171, 401],
      [477, 390],
      [777, 426],
    ],
    pairs: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 6],
      [4, 5],
      [5, 6],
      [1, 4],
      [1, 5],
      [2, 5],
      [3, 5],
      [0, 4],
    ],
    built: [0, 2, 5],
    funds: 94,
    target: 32,
    limit: 480,
    gap: 9,
    seed: 378,
  },
  {
    title: ['Prvý sneh', 'First Snow'],
    positions: [
      [119, 108],
      [357, 123],
      [597, 104],
      [849, 116],
      [119, 394],
      [349, 365],
      [610, 417],
      [845, 374],
    ],
    pairs: [
      [0, 1],
      [1, 2],
      [2, 3],
      [4, 5],
      [5, 6],
      [6, 7],
      [0, 4],
      [1, 5],
      [2, 6],
      [3, 7],
      [0, 5],
      [1, 6],
      [3, 6],
    ],
    built: [1, 3, 5],
    funds: 97,
    target: 52,
    limit: 540,
    gap: 7,
    seed: 440,
  },
];
const names: [string, string][] = [
  ['Háje', 'Pines'],
  ['Mlyn', 'Mill'],
  ['Lúka', 'Meadow'],
  ['Skala', 'Cliff'],
  ['Sady', 'Orchard'],
  ['Prameň', 'Spring'],
  ['Dubina', 'Oakwood'],
  ['Jazero', 'Lake'],
];
export type Game = {
  id: number;
  map: MapSpec;
  sites: Site[];
  edges: Edge[];
  trains: Train[];
  waiting: Passenger[][];
  steps: number;
  money: number;
  delivered: number;
  transfers: number;
  timeSpent: number;
  random: number;
  danger: number;
  end: null | 'won' | 'jam' | 'late';
  actions: Move[];
  paths: number[][];
};
const spawn = (g: Game) => {
  const rand = (n: number) => {
    g.random = (Math.imul(g.random, 1664525) + 1013904223) >>> 0;
    return Math.floor((g.random / 4294967296) * n);
  };
  const a = rand(g.sites.length),
    b = (a + 1 + rand(g.sites.length - 1)) % g.sites.length;
  g.waiting[a].push({ to: b, born: g.steps });
};
function train(route: number, edge: Edge): Train {
  return { route, from: edge.a, clock: 0, capacity: 3, load: [] };
}
export function create(id: number): Game {
  if (!Number.isInteger(id) || !chapters[id]) throw Error('map');
  const map = chapters[id];
  const sites = map.positions.map(([x, y], i) => ({ x, y, name: names[i] }));
  const edges = map.pairs.map(([a, b]) => {
    const dx = sites[b].x - sites[a].x,
      dy = sites[b].y - sites[a].y;
    const d = Math.hypot(dx, dy),
      bridge = sites[a].x < 459 !== sites[b].x < 459;
    return {
      a,
      b,
      cost: 5 + Math.round(d / 12) + (bridge ? 9 : 0),
      travel: Math.ceil(d / 21) + 1,
      bridge,
    };
  });
  const g: Game = {
    id,
    map,
    sites,
    edges,
    trains: map.built.map((i) => train(i, edges[i])),
    waiting: sites.map(() => []),
    steps: 0,
    money: map.funds,
    delivered: 0,
    transfers: 0,
    timeSpent: 0,
    random: map.seed,
    danger: 0,
    end: null,
    actions: [],
    paths: [],
  };
  routes(g);
  for (let i = 0; i < sites.length; i++) spawn(g);
  return g;
}
/** Floyd–Warshall updates the first hop for every destination after a build.
 * Transfer times use the scheduled trip plus one dwell interval. */
function routes(g: Game) {
  const n = g.sites.length,
    dist = g.sites.map((_, i) => g.sites.map((_, j) => (i === j ? 0 : Infinity)));
  const next = g.sites.map(() => g.sites.map(() => -1));
  for (const t of g.trains) {
    const { a, b, travel } = g.edges[t.route];
    dist[a][b] = dist[b][a] = travel + 3;
    next[a][b] = b;
    next[b][a] = a;
  }
  for (let k = 0; k < n; k++)
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const d = dist[i][k] + dist[k][j];
        if (d < dist[i][j]) {
          dist[i][j] = d;
          next[i][j] = next[i][k];
        }
      }
  g.paths = next;
}
export function line(g: Game, index: number) {
  return g.trains.find((t) => t.route === index);
}
export function price(g: Game, index: number) {
  const current = line(g, index);
  return current ? (current.capacity === 3 ? 19 : Infinity) : (g.edges[index]?.cost ?? Infinity);
}
export function buy(g: Game, index: number) {
  const cost = price(g, index);
  if (g.end || !Number.isInteger(index) || !Number.isFinite(cost) || cost > g.money) return false;
  const t = line(g, index);
  if (t) t.capacity = 6;
  else {
    g.trains.push(train(index, g.edges[index]));
    routes(g);
  }
  g.money -= cost;
  g.actions.push([g.steps, index]);
  return true;
}
export function suggest(g: Game) {
  const options = g.edges
    .map((e, i) => {
      if (line(g, i) || price(g, i) > g.money) return { i, rank: -1 };
      let pairs = 0,
        demand = 0;
      for (let a = 0; a < g.sites.length; a++)
        for (let b = 0; b < g.sites.length; b++) {
          if (a === b || g.paths[a][b] !== -1) continue;
          if ((a === e.a || g.paths[a][e.a] !== -1) && (b === e.b || g.paths[b][e.b] !== -1)) {
            pairs++;
            demand +=
              g.waiting[a].filter((p) => p.to === b).length +
              g.waiting[b].filter((p) => p.to === a).length;
          }
        }
      return { i, rank: (pairs + demand * 2) / e.cost };
    })
    .sort((a, b) => b.rank - a.rank);
  if (options[0]?.rank > 0) return options[0].i;
  const busiest = g.trains
    .filter((t) => price(g, t.route) <= g.money)
    .map((t) => {
      const { a, b } = g.edges[t.route];
      return {
        i: t.route,
        rank:
          g.waiting[a].filter((p) => g.paths[a][p.to] === b).length +
          g.waiting[b].filter((p) => g.paths[b][p.to] === a).length,
      };
    })
    .sort((a, b) => b.rank - a.rank);
  return busiest[0]?.rank >= 3 ? busiest[0].i : -1;
}
export const DWELL = 3,
  MAX_QUEUE = 9;
export function tick(g: Game) {
  if (g.end) return;
  g.steps++;
  if (g.steps % g.map.gap === 0) spawn(g);
  // Unload every arriving train before any departure can pick up transfers.
  for (const t of g.trains) {
    const e = g.edges[t.route];
    t.clock++;
    if (t.clock < DWELL + e.travel) continue;
    t.clock = 0;
    t.from = t.from === e.a ? e.b : e.a;
    for (const p of t.load) {
      if (p.to === t.from) {
        g.delivered++;
        g.timeSpent += g.steps - p.born;
        g.money += 6;
      } else {
        g.waiting[t.from].push(p);
        g.transfers++;
      }
    }
    t.load = [];
  }
  for (const t of g.trains) {
    if (t.clock !== DWELL) continue;
    const e = g.edges[t.route],
      to = t.from === e.a ? e.b : e.a;
    const queue = g.waiting[t.from];
    queue.sort((a, b) => a.born - b.born);
    for (let i = 0; i < queue.length && t.load.length < t.capacity;) {
      if (g.paths[t.from][queue[i].to] === to) t.load.push(...queue.splice(i, 1));
      else i++;
    }
  }
  const crowded = g.waiting.some((q) => q.length > MAX_QUEUE);
  g.danger = crowded ? g.danger + 1 : 0;
  if (g.delivered >= g.map.target) g.end = 'won';
  else if (g.danger >= 28) g.end = 'jam';
  else if (g.steps >= g.map.limit) g.end = 'late';
}
export function points(g: Game) {
  return g.end === 'won' ? g.delivered * 50 + g.money + (g.map.limit - g.steps) * 2 : 0;
}
export function snapshot(g: Game) {
  return { id: g.id, steps: g.steps, actions: g.actions.map((m) => [...m]) };
}
export function resume(data: unknown) {
  if (
    !data ||
    typeof data !== 'object' ||
    !('id' in data) ||
    !('actions' in data) ||
    !('steps' in data) ||
    Object.keys(data).length !== 3 ||
    typeof data.id !== 'number' ||
    typeof data.steps !== 'number' ||
    !Number.isInteger(data.steps) ||
    !Array.isArray(data.actions)
  )
    throw Error('format');
  const g = create(data.id);
  if (data.steps < 0 || data.steps > g.map.limit || data.actions.length > 2 * g.edges.length)
    throw Error('size');
  for (const m of data.actions) {
    if (
      !Array.isArray(m) ||
      m.length !== 2 ||
      !m.every(Number.isInteger) ||
      m[0] < g.steps ||
      m[0] > data.steps
    )
      throw Error('move');
    while (g.steps < m[0] && !g.end) tick(g);
    if (!buy(g, m[1])) throw Error('purchase');
  }
  while (g.steps < data.steps && !g.end) tick(g);
  if (g.steps !== data.steps) throw Error('trailing');
  return g;
}
export function undo(g: Game) {
  if (g.end || !g.actions.length) return g;
  const state = snapshot(g);
  state.actions.pop();
  try {
    return resume(state);
  } catch {
    return g;
  }
}
