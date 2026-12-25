/* Pass 10 navigation grid + A* for pedestrians and traffic.
 *
 * A data-oriented occupancy grid is rebuilt in slices around the camera from the real London
 * collision world and road graph. Pedestrians use it to run around buildings to cover and to
 * flee to a safe cell; traffic uses it to detour around wrecks and roadblocks. Searches are
 * capped per tick so pathfinding never adds a visible frame hitch.
 */
import { nearestRoad } from './londonGeo';

export const NAV_CELL = 6;
const COLS = 101;
const MAX_EXPAND = 5200;

export interface NavSearchOpts {
  /** Vehicles prefer roads and may crawl over kerbs/junction mouths at extra cost. */
  car?: boolean;
  maxExpand?: number;
}

export interface NavStats {
  builds: number;
  ready: boolean;
  cols: number;
  cell: number;
  roadCells: number;
  walkCells: number;
  blockedCells: number;
  searches: number;
  searchesThisTick: number;
  expansionsLast: number;
  lastMs: number;
  aborted: number;
  originX: number;
  originZ: number;
  blockers: number;
  lastResult: string;
}

const DIRS8: [number, number, number][] = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, 1.4142],
  [1, -1, 1.4142],
  [-1, 1, 1.4142],
  [-1, -1, 1.4142],
];

export class NavGrid {
  readonly cols = COLS;
  readonly cell = NAV_CELL;
  ready = false;

  private walk = new Uint8Array(COLS * COLS); // 0 unknown, 1 free, 2 blocked
  private road = new Uint8Array(COLS * COLS); // 0 off-road, 1 minor, 2 major
  private dyn = new Uint8Array(COLS * COLS); // dynamic blockers (wrecks, roadblocks)
  private buildingWalk = new Uint8Array(COLS * COLS);
  private buildingRoad = new Uint8Array(COLS * COLS);
  private ox = 0;
  private oz = 0;

  // scratch buffers for A*
  private g = new Float32Array(COLS * COLS);
  private f = new Float32Array(COLS * COLS);
  private parent = new Int32Array(COLS * COLS);
  private stamp = new Int32Array(COLS * COLS);
  private closed = new Uint8Array(COLS * COLS);
  private curStamp = 1;
  private heap: number[] = [];
  private hF: number[] = [];
  private cells: { x: number; z: number }[] = [];

  stats: NavStats = {
    builds: 0,
    ready: false,
    cols: COLS,
    cell: NAV_CELL,
    roadCells: 0,
    walkCells: 0,
    blockedCells: 0,
    searches: 0,
    searchesThisTick: 0,
    expansionsLast: 0,
    lastMs: 0,
    aborted: 0,
    originX: 0,
    originZ: 0,
    blockers: 0,
    lastResult: '',
  };

  private buildingRows = 0;
  private building = false;
  private pendingOx = 0;
  private pendingOz = 0;
  private focusX = 1e9;
  private focusZ = 1e9;
  private tickSearches = 0;
  private tickTime = 0;
  private freeCells: number[] | null = null;

  get originX(): number {
    return this.ox;
  }
  get originZ(): number {
    return this.oz;
  }
  get extent(): number {
    return COLS * NAV_CELL;
  }

  /** Call once per frame before any search: resets the per-tick search budget. */
  beginTick(): void {
    this.tickSearches = 0;
    this.tickTime = typeof performance !== 'undefined' ? performance.now() : 0;
  }

  canSearch(maxPerTick = 3): boolean {
    if (!this.ready || this.tickSearches >= maxPerTick) return false;
    const now = typeof performance !== 'undefined' ? performance.now() : 0;
    return now - this.tickTime < 3.2;
  }

  /** Rebuild the grid around the focus point in small slices (12 rows per call). */
  update(focusX: number, focusZ: number, world: any, force = false): void {
    if (!world) return;
    const moved = Math.hypot(focusX - this.focusX, focusZ - this.focusZ);
    const building = this.building;
    // nothing to do while the current grid is fresh
    if (!force && !building && this.ready && moved < 30) return;
    // start a build when there is no grid yet, the focus moved 30 m, or a forced rebuild was asked for;
    // a build already in progress keeps filling rows and restarts only when the focus moved 55 m
    if (force || (!building && !this.ready) || moved >= (building ? 55 : 30)) {
      this.pendingOx = Math.round(focusX / NAV_CELL - COLS / 2) * NAV_CELL;
      this.pendingOz = Math.round(focusZ / NAV_CELL - COLS / 2) * NAV_CELL;
      this.buildingRows = 0;
      this.building = true;
      this.focusX = focusX;
      this.focusZ = focusZ;
      this.freeCells = null;
    }
    const rows = Math.min(COLS - this.buildingRows, 12);
    for (let r = 0; r < rows; r++) {
      const iz = this.buildingRows + r;
      const z = this.pendingOz + iz * NAV_CELL + NAV_CELL * 0.5;
      for (let ix = 0; ix < COLS; ix++) {
        const x = this.pendingOx + ix * NAV_CELL + NAV_CELL * 0.5;
        const idx = iz * COLS + ix;
        const blk = world.blocked(x, z, 0.35);
        this.buildingWalk[idx] = blk ? 2 : 1;
        if (blk) {
          this.buildingRoad[idx] = 0;
          continue;
        }
        const h = nearestRoad(x, z, 6, NAV_CELL * 1.6);
        if (h && h.dist <= h.chain.w / 2 + 0.5) this.buildingRoad[idx] = h.cls <= 3 ? 2 : 1;
        else this.buildingRoad[idx] = 0;
      }
    }
    this.buildingRows += rows;
    if (this.buildingRows < COLS) return;
    this.building = false;

    // swap in the finished grid
    const tmpW = this.walk;
    this.walk = this.buildingWalk;
    this.buildingWalk = tmpW;
    const tmpR = this.road;
    this.road = this.buildingRoad;
    this.buildingRoad = tmpR;
    this.ox = this.pendingOx;
    this.oz = this.pendingOz;
    this.dyn.fill(0);
    this.ready = true;
    this.freeCells = null;
    this.curStamp++;
    let roadCells = 0;
    let walkCells = 0;
    let blockedCells = 0;
    for (let i = 0; i < this.walk.length; i++) {
      if (this.walk[i] === 2) blockedCells++;
      else {
        walkCells++;
        if (this.road[i] > 0) roadCells++;
      }
    }
    this.stats.builds++;
    this.stats.ready = true;
    this.stats.roadCells = roadCells;
    this.stats.walkCells = walkCells;
    this.stats.blockedCells = blockedCells;
    this.stats.originX = this.ox;
    this.stats.originZ = this.oz;
  }

  /** Mark dynamic obstacles (wrecks, roadblocks) so routes go around them. */
  setBlockers(list: { x: number; z: number; r: number }[]): void {
    if (!this.ready) return;
    this.dyn.fill(0);
    let n = 0;
    for (const b of list) {
      const ix0 = Math.floor((b.x - b.r - this.ox) / NAV_CELL);
      const ix1 = Math.floor((b.x + b.r - this.ox) / NAV_CELL);
      const iz0 = Math.floor((b.z - b.r - this.oz) / NAV_CELL);
      const iz1 = Math.floor((b.z + b.r - this.oz) / NAV_CELL);
      for (let iz = Math.max(0, iz0); iz <= Math.min(COLS - 1, iz1); iz++) {
        for (let ix = Math.max(0, ix0); ix <= Math.min(COLS - 1, ix1); ix++) {
          const cx = this.ox + ix * NAV_CELL + NAV_CELL * 0.5;
          const cz = this.oz + iz * NAV_CELL + NAV_CELL * 0.5;
          if (Math.hypot(cx - b.x, cz - b.z) <= b.r + NAV_CELL * 0.35) this.dyn[iz * COLS + ix] = 1;
        }
      }
      n++;
    }
    this.stats.blockers = n;
  }

  private idx(x: number, z: number): number {
    const ix = Math.floor((x - this.ox) / NAV_CELL);
    const iz = Math.floor((z - this.oz) / NAV_CELL);
    if (ix < 0 || iz < 0 || ix >= COLS || iz >= COLS) return -1;
    return iz * COLS + ix;
  }

  private inGrid(x: number, z: number): boolean {
    return x >= this.ox && z >= this.oz && x < this.ox + COLS * NAV_CELL && z < this.oz + COLS * NAV_CELL;
  }

  cellPassable(idx: number, car: boolean): boolean {
    if (idx < 0 || this.walk[idx] !== 1 || this.dyn[idx]) return false;
    return true;
  }

  /** True when a mover can cross the straight line without hitting a blocked cell. */
  lineClear(ax: number, az: number, bx: number, bz: number, car = false): boolean {
    const d = Math.hypot(bx - ax, bz - az);
    const steps = Math.max(1, Math.ceil(d / (NAV_CELL * 0.45)));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const x = ax + (bx - ax) * t;
      const z = az + (bz - az) * t;
      if (!this.inGrid(x, z)) return false;
      const c = this.idx(x, z);
      if (!this.cellPassable(c, car)) return false;
      if (car && this.road[c] === 0) return false;
    }
    return true;
  }

  private nearestPassable(x: number, z: number, car: boolean, maxR = 4): number {
    const cx = Math.floor((x - this.ox) / NAV_CELL);
    const cz = Math.floor((z - this.oz) / NAV_CELL);
    let best = -1;
    let bestD = 1e9;
    for (let r = 0; r <= maxR; r++) {
      for (let iz = cz - r; iz <= cz + r; iz++) {
        for (let ix = cx - r; ix <= cx + r; ix++) {
          if (ix < 0 || iz < 0 || ix >= COLS || iz >= COLS) continue;
          if (r > 0 && Math.abs(ix - cx) !== r && Math.abs(iz - cz) !== r) continue;
          const i = iz * COLS + ix;
          if (!this.cellPassable(i, car)) continue;
          if (car && r > 0 && this.road[i] === 0) continue;
          const wx = this.ox + ix * NAV_CELL + NAV_CELL * 0.5;
          const wz = this.oz + iz * NAV_CELL + NAV_CELL * 0.5;
          const d = Math.hypot(wx - x, wz - z);
          if (d < bestD) {
            bestD = d;
            best = i;
          }
        }
      }
      if (best >= 0) return best;
    }
    return best;
  }

  private cellCenter(i: number): { x: number; z: number } {
    const ix = i % COLS;
    const iz = (i - ix) / COLS;
    return { x: this.ox + ix * NAV_CELL + NAV_CELL * 0.5, z: this.oz + iz * NAV_CELL + NAV_CELL * 0.5 };
  }

  private stepCost(i: number, n: number, car: boolean): number {
    if (car) {
      const r = this.road[n];
      // off-road crawling (car park mouths, junction aprons) costs a lot, so routes stay on streets
      return r === 0 ? 9 : r === 2 ? 0.85 : 1;
    }
    return this.road[n] > 0 ? 1.22 : 1; // pedestrians prefer the pavement over the carriageway
  }

  private push(node: number, f: number): void {
    const heap = this.heap;
    const hF = this.hF;
    let i = heap.length;
    heap.push(node);
    hF.push(f);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (hF[p] <= f) break;
      heap[i] = heap[p];
      hF[i] = hF[p];
      i = p;
    }
    heap[i] = node;
    hF[i] = f;
  }

  private pop(): number {
    const heap = this.heap;
    const hF = this.hF;
    const top = heap[0];
    const lastN = heap.pop() as number;
    const lastF = hF.pop() as number;
    if (heap.length) {
      let i = 0;
      for (;;) {
        let l = i * 2 + 1;
        if (l >= heap.length) break;
        if (l + 1 < heap.length && hF[l + 1] < hF[l]) l++;
        if (hF[l] >= lastF) break;
        heap[i] = heap[l];
        hF[i] = hF[l];
        i = l;
      }
      heap[i] = lastN;
      hF[i] = lastF;
    }
    return top;
  }

  /** A* from (sx,sz) to (tx,tz). Returns smoothed world points, or null when unreachable. */
  search(sx: number, sz: number, tx: number, tz: number, opts: NavSearchOpts = {}): { x: number; z: number }[] | null {
    if (!this.ready) return null;
    const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
    this.tickSearches++;
    this.stats.searches++;
    this.stats.searchesThisTick = this.tickSearches;
    const car = !!opts.car;
    const maxExpand = Math.min(MAX_EXPAND, opts.maxExpand ?? MAX_EXPAND);
    // clamp goals into the grid
    const minX = this.ox + NAV_CELL;
    const maxX = this.ox + COLS * NAV_CELL - NAV_CELL;
    const minZ = this.oz + NAV_CELL;
    const maxZ = this.oz + COLS * NAV_CELL - NAV_CELL;
    tx = Math.max(minX, Math.min(maxX, tx));
    tz = Math.max(minZ, Math.min(maxZ, tz));
    if (typeof sx !== 'number' || typeof sz !== 'number' || !isFinite(sx) || !isFinite(sz)) return null;
    if (!this.inGrid(sx, sz) || !this.inGrid(tx, tz)) {
      this.stats.lastResult = 'out-of-grid';
      return null;
    }
    const s = this.nearestPassable(sx, sz, car, 4);
    const g = this.nearestPassable(tx, tz, car, car ? 6 : 4);
    if (s < 0 || g < 0) {
      this.stats.lastResult = s < 0 ? 'no-start' : 'no-goal';
      return null;
    }
    if (s === g) {
      this.stats.lastResult = 'ok-same';
      return [{ x: tx, z: tz }];
    }

    this.curStamp++;
    if (this.curStamp > 2_000_000_000) {
      this.stamp.fill(0);
      this.curStamp = 1;
    }
    const st = this.curStamp;
    this.heap.length = 0;
    this.hF.length = 0;
    const gx = g % COLS;
    const gz = (g - gx) / COLS;
    const gwx = this.ox + gx * NAV_CELL + NAV_CELL * 0.5;
    const gwz = this.oz + gz * NAV_CELL + NAV_CELL * 0.5;
    const heur = (i: number) => {
      const ix = i % COLS;
      const iz = (i - ix) / COLS;
      const dx = Math.abs(ix - gx);
      const dz = Math.abs(iz - gz);
      return (Math.max(dx, dz) + 0.4142 * Math.min(dx, dz)) * NAV_CELL;
    };
    this.stamp[s] = st;
    this.g[s] = 0;
    this.parent[s] = -1;
    this.closed[s] = 0;
    this.push(s, heur(s));
    let found = false;
    let expansions = 0;
    while (this.heap.length) {
      const cur = this.pop();
      if (this.closed[cur] === 1) continue;
      this.closed[cur] = 1;
      if (cur === g) {
        found = true;
        break;
      }
      if (++expansions > maxExpand) break;
      const cix = cur % COLS;
      const ciz = (cur - cix) / COLS;
      for (let k = 0; k < 8; k++) {
        const dx = DIRS8[k][0];
        const dz = DIRS8[k][1];
        const nix = cix + dx;
        const niz = ciz + dz;
        if (nix < 0 || niz < 0 || nix >= COLS || niz >= COLS) continue;
        const n = niz * COLS + nix;
        if (this.stamp[n] === st && this.closed[n] === 1) continue; // closed in THIS search only
        if (!this.cellPassable(n, car)) continue;
        if (dx !== 0 && dz !== 0) {
          // no corner cutting past blocked cells
          const a = ciz * COLS + nix;
          const b = niz * COLS + cix;
          if (!this.cellPassable(a, car) || !this.cellPassable(b, car)) continue;
          if (car && (this.road[a] === 0 || this.road[b] === 0)) continue;
        }
        const step = DIRS8[k][2] * NAV_CELL * this.stepCost(cur, n, car);
        const ng = this.g[cur] + step;
        if (this.stamp[n] !== st || ng < this.g[n]) {
          this.stamp[n] = st;
          this.g[n] = ng;
          this.parent[n] = cur;
          this.closed[n] = 0;
          this.push(n, ng + heur(n));
        }
      }
    }
    this.stats.expansionsLast = expansions;
    this.stats.lastMs = Math.round(((typeof performance !== 'undefined' ? performance.now() : 0) - t0) * 100) / 100;
    if (!found) {
      this.stats.aborted++;
      this.stats.lastResult = 'aborted';
      return null;
    }
    this.stats.lastResult = 'ok';
    // reconstruct cells, then smooth with line-of-sight jumps
    this.cells.length = 0;
    let cur = g;
    let guard = 0;
    while (cur >= 0 && guard++ < COLS * COLS) {
      this.cells.push(this.cellCenter(cur));
      cur = this.parent[cur];
    }
    this.cells.reverse();
    this.cells.push({ x: tx, z: tz });
    const out: { x: number; z: number }[] = [];
    let anchorX = sx;
    let anchorZ = sz;
    let i = 0;
    while (i < this.cells.length) {
      let far = i;
      for (let j = Math.min(this.cells.length - 1, i + 24); j > i; j--) {
        const p = this.cells[j];
        if (this.lineClear(anchorX, anchorZ, p.x, p.z, car)) {
          far = j;
          break;
        }
      }
      const p = this.cells[far];
      out.push({ x: Math.round(p.x * 100) / 100, z: Math.round(p.z * 100) / 100 });
      anchorX = p.x;
      anchorZ = p.z;
      i = far + 1;
      if (out.length > 96) break;
    }
    return out;
  }

  /** A world point at the centre of a road cell in a ring around (x,z); used for vehicle routing checks. */
  roadPointNear(x: number, z: number, rMin: number, rMax: number, rng: () => number): { x: number; z: number } | null {
    if (!this.ready) return null;
    for (let tries = 0; tries < 24; tries++) {
      const a = rng() * Math.PI * 2;
      const r = rMin + rng() * (rMax - rMin);
      const px = x + Math.sin(a) * r;
      const pz = z + Math.cos(a) * r;
      if (!this.inGrid(px, pz)) continue;
      const i = this.idx(px, pz);
      if (!this.cellPassable(i, true) || this.road[i] === 0) continue;
      return this.cellCenter(i);
    }
    return null;
  }

  /** True when (x,z) is inside the ready grid with passable cells around it. */
  walkable(x: number, z: number): boolean {
    if (!this.ready || !this.inGrid(x, z)) return false;
    return this.cellPassable(this.idx(x, z), false);
  }

  /** A free world point in a ring around (x,z), optionally away from a threat. Deterministic via rng(). */
  freePointNear(x: number, z: number, rMin: number, rMax: number, rng: () => number, awayFrom?: { x: number; z: number }): { x: number; z: number } | null {
    if (!this.ready) return null;
    const base = awayFrom ? Math.atan2(x - awayFrom.x, z - awayFrom.z) : rng() * Math.PI * 2;
    for (let tries = 0; tries < 18; tries++) {
      const spread = awayFrom ? (rng() - 0.5) * 2.2 : rng() * Math.PI * 2;
      const a = base + spread;
      const r = rMin + rng() * (rMax - rMin);
      const px = x + Math.sin(a) * r;
      const pz = z + Math.cos(a) * r;
      if (!this.inGrid(px, pz) || !this.walkable(px, pz)) continue;
      if (awayFrom && awayFrom.x !== x && awayFrom.z !== z) {
        const d0 = Math.hypot(x - awayFrom.x, z - awayFrom.z);
        const d1 = Math.hypot(px - awayFrom.x, pz - awayFrom.z);
        if (d1 < d0 + 3) continue;
      }
      return { x: px, z: pz };
    }
    return null;
  }

  /** Best cover point near the ped: a free cell that has a blocked cell or prop between it and the threat. */
  coverPointNear(x: number, z: number, threatX: number, threatZ: number, rng: () => number, rMin = 4, rMax = 13): { x: number; z: number } | null {
    if (!this.ready) return null;
    const tx = x - threatX;
    const tz = z - threatZ;
    const td = Math.hypot(tx, tz) || 1;
    const awayX = tx / td;
    const awayZ = tz / td;
    let best: { x: number; z: number } | null = null;
    let bestScore = -1e9;
    for (let tries = 0; tries < 22; tries++) {
      const spread = (rng() - 0.5) * 2.6;
      const a = Math.atan2(awayX, awayZ) + spread;
      const r = rMin + rng() * (rMax - rMin);
      const px = x + Math.sin(a) * r;
      const pz = z + Math.cos(a) * r;
      if (!this.inGrid(px, pz) || !this.walkable(px, pz)) continue;
      const c = this.idx(px, pz);
      // look for a blocked cell just beyond the cover point in the threat direction
      const bx = px - awayX * NAV_CELL;
      const bz = pz - awayZ * NAV_CELL;
      const bi = this.idx(bx, bz);
      const shield = bi >= 0 && this.walk[bi] === 2 ? 1 : 0;
      // sideways shield: blocked cell to the left or right of the point
      const sx = px - awayZ * NAV_CELL;
      const sz = pz + awayX * NAV_CELL;
      const si = this.idx(sx, sz);
      const sideShield = si >= 0 && this.walk[si] === 2 ? 0.5 : 0;
      const distT = Math.hypot(px - threatX, pz - threatZ);
      const score = (shield + sideShield) * 3 - Math.abs(r - 8) * 0.2 + Math.min(distT, 20) * 0.05 - Math.hypot(px - x, pz - z) * 0.04;
      if (score > bestScore) {
        bestScore = score;
        best = { x: px, z: pz };
      }
    }
    return best;
  }
}
