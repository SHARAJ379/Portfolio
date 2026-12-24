// Finds the empty parts of the page and lays the branches of the graph through them.
// It measures the page as it is, so a new section or a longer text needs no change here.
const CELL = 12;    // px, the raster the page is looked at in
const CLEAR = 24;   // px that stay free around words and symbols
const LANE = 18;    // px between branches that run side by side
const BEND = 16;    // px, the smallest curve
const SHORTEST = 15; // cells, the least a branch must run down the page
const LONGEST = 170; // cells, the most
const APART = 5;    // cells of plain main line between two groups of branches
const EDGE = 24;    // px between the last dot of a branch and its curve
const TITLE = 400;  // px that the title of a dot can take, on either side of it

const OPEN = 0;     // nothing here: a line may show
const COVERED = 1;  // behind a card or a band of colour: a line may pass, but nobody sees it
const TAKEN = 2;    // words or a symbol: no line here

// ---------- What is on the page ----------

// Lists what a line must keep clear of, and the large solid blocks it may pass behind.
function survey() {
  const taken = [];
  const covers = [];
  const add = (list, box) => { if (box.width && box.height) list.push([box.left + scrollX, box.top + scrollY, box.right + scrollX, box.bottom + scrollY]); };

  const grounds = new Map(); // element -> the outermost element with a solid background around it
  const groundOf = (element) => {
    if (!element || element === document.body) return null;
    if (!grounds.has(element)) {
      const style = getComputedStyle(element);
      const solid = style.backgroundColor.startsWith("rgb(") && !(style.zIndex < 0);
      grounds.set(element, groundOf(element.parentElement) ?? (solid ? element : null));
    }
    return grounds.get(element);
  };

  const range = document.createRange();
  const seen = new Set();
  const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) {
    const node = texts.currentNode;
    const parent = node.parentElement;
    if (!node.data.trim() || parent.closest(".site-header, .graph, .sr-only, dialog, script, svg, [hidden]")) continue;
    const ground = groundOf(parent);
    if (ground) {
      if (seen.has(ground)) continue;
      seen.add(ground);
      const box = ground.getBoundingClientRect();
      add(box.width > 240 && box.height > 120 ? covers : taken, box); // a line behind a small button would only flicker
    } else {
      range.selectNodeContents(node);
      for (const box of range.getClientRects()) add(taken, box);
    }
  }
  for (const element of document.querySelectorAll("[data-form], [data-form] ~ svg, .entry-line, .entry-dot")) add(taken, element.getBoundingClientRect());
  for (const line of document.querySelectorAll(".line-core")) {
    const box = line.ownerSVGElement.getBoundingClientRect();
    for (let at = 0; at < line.getTotalLength(); at += CELL) {
      const point = line.getPointAtLength(at);
      add(taken, new DOMRect(box.left + point.x, box.top + point.y, 1, 1));
    }
  }
  return { taken, covers };
}

function raster(width, height, { taken, covers }) {
  const cols = Math.ceil(width / CELL);
  const rows = Math.ceil(height / CELL);
  const cells = new Uint8Array(cols * rows);
  const fill = ([left, top, right, bottom], value) => {
    for (let row = Math.max(0, top); row < Math.min(rows, bottom); row++) cells.fill(value, row * cols + Math.max(0, left), row * cols + Math.min(cols, Math.max(0, right)));
  };
  const [out, inside] = [[Math.floor, Math.ceil], [Math.ceil, Math.floor]];
  // A band that reaches the right edge covers the last column too, though that column is cut by the edge.
  const cover = ([low, high]) => { for (const [l, t, r, b] of covers) fill([low(l / CELL), low(t / CELL), r >= width ? cols : high(r / CELL), high(b / CELL)], COVERED); };
  cover(out); // a cell half behind a card is no place for a dot
  for (const [l, t, r, b] of taken) fill([Math.floor((l - CLEAR) / CELL), Math.floor((t - CLEAR) / CELL), Math.ceil((r + CLEAR) / CELL), Math.ceil((b + CLEAR) / CELL)], TAKEN);
  cover(inside);
  return { cells, cols, rows };
}

// For every cell, how many cells away the nearest thing is. FAR and more all count the same.
const FAR = 9;
function distances({ cells, cols, rows }) {
  const away = new Float32Array(cells.length);
  for (let i = 0; i < cells.length; i++) away[i] = cells[i] === OPEN ? FAR : 0;
  // Two sweeps, each looking at the neighbours it has already been to.
  const sweep = (i, step) => {
    if (away[i]) away[i] = Math.min(away[i], away[i - step] + 1, away[i - step * cols] + 1, away[i - step * cols - 1] + 1.4, away[i - step * cols + 1] + 1.4);
  };
  for (let row = 1; row < rows - 1; row++) for (let col = 1; col < cols - 1; col++) sweep(row * cols + col, 1);
  for (let row = rows - 2; row > 0; row--) for (let col = cols - 2; col > 0; col--) sweep(row * cols + col, -1);
  return away;
}

// ---------- Where branches fit ----------

// A group of branches leaves the main line at the right, runs down a free column side by side
// and comes back. This lists every place on the page where a group of this size fits.
function places(map, away, main, lanes) {
  const { cells, cols, rows } = map;
  const wide = Math.ceil((lanes - 1) * LANE / CELL);
  // How far left of the main line each row is free.
  const reach = new Int16Array(rows);
  for (let row = 0; row < rows; row++) {
    let col = main;
    while (col > 0 && cells[row * cols + col - 1] !== TAKEN) col--;
    reach[row] = cells[row * cols + main] === TAKEN ? cols : col;
  }
  const found = [];
  for (let col = 4; col < main - wide - 6; col += 2) {
    // Running totals down this column: rows where every branch shows, and how much room they have.
    const middle = col + (wide >> 1);
    const open = new Float32Array(rows + 1);
    const room = new Float32Array(rows + 1);
    const free = new Uint8Array(rows);
    for (let row = 0; row < rows; row++) {
      let [passes, seen] = [true, true];
      for (let i = row * cols + col; i <= row * cols + col + wide; i++) { passes &&= cells[i] !== TAKEN; seen &&= cells[i] === OPEN; }
      free[row] = passes ? 1 : 0;
      open[row + 1] = open[row] + (seen ? 1 : 0);
      room[row + 1] = room[row] + (seen ? away[row * cols + middle] / FAR : 0);
    }
    // Rows at which the whole group can reach this column from the main line, as [first, last].
    let ways = [];
    const close = (end) => {
      // Of a wide way only three rows are tried: near its first, in the middle and near its last.
      const tries = ways.flatMap(([first, last]) => (last - first > 6 ? [first + 1, (first + last) >> 1, last - 1] : [(first + last) >> 1]));
      for (const from of tries) {
        for (const back of tries) {
          const to = back + wide;
          if (to - from < SHORTEST + 2 * wide || to - from > LONGEST || to >= end) continue;
          const visible = open[to] - open[from];
          if (visible < (lanes + 1) * 4) continue;
          const space = (room[to] - room[from]) / visible;
          const away = (main - col) / cols;
          const length = Math.min(visible, 60) + 0.15 * Math.max(0, visible - 60);
          const unseen = [from, to].filter((row) => cells[row * cols + main - 4] === COVERED).length; // leaving or coming back behind a card
          if (space > 0.25) found.push({ col, from, to, score: length * space ** 1.5 * (0.2 + 0.8 * away) - 0.03 * (to - from - visible) - 9 * unseen });
        }
      }
      ways = [];
    };
    let way = null;
    for (let row = 0; row < rows - wide; row++) {
      if (!free[row]) { way = null; close(row); continue; }
      let fits = true;
      for (let i = row; i <= row + wide; i++) if (reach[i] > col) fits = false;
      if (!fits) { way = null; continue; }
      if (way) way[1] = row; else ways.push(way = [row, row]);
    }
    close(rows);
  }
  return found;
}

// Gives every group a place, in order down the page, so that together they show the most.
// A group that finds none stays on the main line.
function choose(groups, map, away, main) {
  const { rows } = map;
  const byLanes = new Map();
  const best = [new Float32Array(rows + 1)]; // best[g][row]: the most the first g groups can show above that row
  const picks = [];
  for (const [g, group] of groups.entries()) {
    if (!byLanes.has(group.length)) byLanes.set(group.length, places(map, away, main, group.length));
    const now = new Float32Array(rows + 1).fill(-1);
    const pick = new Array(rows + 1);
    for (const place of byLanes.get(group.length)) {
      const score = best[g][Math.max(0, place.from - APART)] + Math.max(0.1, place.score);
      if (score > now[place.to]) { now[place.to] = score; pick[place.to] = place; }
    }
    for (let row = 0; row <= rows; row++) {
      if (best[g][row] >= now[row]) { now[row] = best[g][row]; pick[row] = null; }
      if (row && now[row - 1] > now[row]) { now[row] = now[row - 1]; pick[row] = pick[row - 1]; }
    }
    best.push(now);
    picks.push(pick);
  }
  const chosen = [];
  let row = rows;
  for (let g = groups.length - 1; g >= 0; g--) {
    const place = picks[g][row] ?? null;
    chosen.unshift(place);
    if (place) row = Math.max(0, place.from - APART);
  }
  return chosen;
}

// ---------- The drawing ----------

// Pull requests that were open at the same time belong to one group and run side by side.
function group(pulls) {
  const groups = [];
  let until = "";
  for (const pull of [...pulls].sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
    if (pull.createdAt > until) groups.push([]);
    groups.at(-1).push(pull);
    if (pull.mergedAt > until) until = pull.mergedAt;
  }
  return groups;
}

// The main line runs down the page at x. Returns the paths of the branches and a place for the dot
// of every pull request, oldest at the top.
export function layGraph(pulls, width, height, x, branching) {
  const map = raster(width, height, survey());
  const main = Math.min(map.cols - 1, Math.floor(x / CELL));
  const cell = (px, py) => map.cells[Math.floor(py / CELL) * map.cols + Math.floor(px / CELL)];
  const groups = group(pulls);
  const chosen = branching ? choose(groups, map, distances(map), main) : groups.map(() => null);
  // A title opens to the side with more empty ground. Near an edge it opens away from it.
  const opensLeft = (px, py) => {
    if (px < TITLE || width - px < TITLE) return px > width / 2;
    const room = (step) => { let n = 1; while (cell(px + n * step * CELL, py) === OPEN) n++; return n; };
    return room(-1) > room(1);
  };

  // Draws the first groups as branches and leaves the others on the main line.
  const draw = (branched) => {
    const branches = [];
    const dots = [];
    let waiting = []; // pull requests without a branch: their dots sit on the main line
    let above = 0;    // px, where the last branch came back
    const settle = (below) => {
      const free = [];
      // No words stand in the margin of the page, so only the solid blocks count here.
      for (let y = above + 2 * EDGE; y < below - 2 * EDGE; y += 4) if ([-EDGE, 0, EDGE].every((by) => cell(x, y + by) !== COVERED)) free.push(y);
      // Without room for all of them here, they move on to the next free stretch.
      if (below < height && free.length * 4 < waiting.length * 2 * EDGE) return;
      waiting.forEach((pull, i) => { const y = free[Math.floor(free.length * (i + 0.5) / waiting.length)]; if (y) dots.push({ pull, x, y, line: null, part: 0 }); });
      waiting = [];
    };

    for (const [g, members] of groups.entries()) {
      const place = g < branched ? chosen[g] : null;
      const last = members.length - 1;
      const merges = [...members].sort((a, b) => a.mergedAt.localeCompare(b.mergedAt));
      const found = [];
      for (const [i, pull] of place ? members.entries() : []) {
        const lane = (place.col + 0.5) * CELL + i * LANE;
        const from = (place.from + 0.5) * CELL + i * LANE;
        const to = (place.to + 0.5) * CELL - (last - merges.indexOf(pull)) * LANE;
        const turn = BEND + (last - i) * LANE; // curves around one centre, so the lines stay parallel
        const path = `M${x} ${from - BEND}Q${x} ${from} ${x - BEND} ${from}H${lane + turn}Q${lane} ${from} ${lane} ${from + turn}`
          + `V${to - BEND}Q${lane} ${to} ${lane + BEND} ${to}H${x - BEND}Q${x} ${to} ${x} ${to + BEND}`;
        const free = [];
        for (let y = from + turn + EDGE; y < to - BEND - EDGE; y += 4) if ([-EDGE, 0, EDGE].every((by) => cell(lane, y + by) === OPEN)) free.push(y);
        // The lanes are close together, so each dot stands well below the one beside it: easy to point at.
        const lowest = i ? (found.at(-1)?.dot.y ?? 0) + 28 : 0;
        const y = free.slice(Math.floor(free.length * (i + 1) / (members.length + 1))).find((way) => way >= lowest);
        const across = x - lane;
        if (y) found.push({ path, from: from - BEND, to: to + BEND, dot: { pull, x: lane, y, part: (across + y - from) / (2 * across + to - from) } });
      }
      if (found.length < members.length) { waiting.push(...members); continue; } // no place where all their dots show
      settle(place.from * CELL);
      for (const { dot, ...branch } of found) dots.push({ ...dot, line: branches.push(branch) - 1 });
      above = (place.to + 0.5) * CELL + BEND;
    }
    settle(height);
    return { branches, dots };
  };

  // Low branches can leave too little room for the dots below them. Then the lowest ones go, until
  // every pull request has its dot.
  let branched = groups.length;
  let drawing = draw(branched);
  while (drawing.dots.length < pulls.length && branched) drawing = draw(--branched);
  for (const dot of drawing.dots) dot.left = opensLeft(dot.x, dot.y);
  return drawing;
}
