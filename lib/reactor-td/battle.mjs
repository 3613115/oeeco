import {
  point,
  nearest,
  dist,
  gap,
  radius,
  end,
  findPath,
  clamp,
} from "./route.mjs";
import {
  weapons,
  names,
  prices,
  levels,
  nature,
  towerType,
  pad,
  research,
  modules,
  insects,
  waveFor,
  reactions as rules,
  physics,
} from "./design.mjs";
import { advance, volleys, heading } from "./orbit.mjs";
import { draft, byId } from "./perks.mjs";
export { names, prices };
export const DT = 1 / 60;
export const upgrade = (t) =>
  Math.ceil(prices[t.type] * [0, 0.62, 0.79, 0.92, 1.08][t.level]);
export const range = (t, perks = {}) =>
  weapons[t.type]?.[2]
    ? weapons[t.type][2] + ((t.level - 1) * 16 + (perks.range || 0) * 18)
    : 0;
export const refund = (t) => Math.floor((t.paid ?? prices[t.type]) * 0.75);
export const slots = (t) => +(t.level >= 3) + +(t.level >= 5);
export const stats = (t, perks = {}) => {
  const [, , , delay, power] = weapons[t.type],
    m = t.mods,
    l = t.level;
  return {
    power:
      power *
      [0, 1, 1.46, 1.7, 2.04, 2.39][l] *
      (m.includes(8) ? 1.32 : 1) *
      (1 + 0.07 * (perks.salvo || 0)) *
      (t.type === 2 ? 1 + 0.06 * (perks.mortar || 0) : 1),
    cd:
      delay *
      (1 - 0.051 * (l - 1)) *
      (m.includes(7) ? 0.8 : 1) *
      (t.type === 1 && t.branch === 0 ? 0.68 : 1) *
      (t.over > 0 ? 0.49 : 1) *
      (1 - 0.08 * (perks.haste || 0)),
  };
};
export const blastRadius = (t, p = {}) =>
  ((t.branch === 0 ? (t.level === 5 ? 119 : 99) : 87) + 12 * (p.mortar || 0)) *
  (t.mods.includes(8) ? 1.23 : 1);
export const penetration = (t, p = {}) =>
  (t.mods.includes(0) ? 3 : 0) +
  (t.branch === 1 ? 3 : 0) +
  (p.pierce || 0) +
  (p.fork || 0);
export function building(type, x, y, vertical = false) {
  return {
    x,
    y,
    type,
    dx: vertical ? 0 : 70,
    dy: vertical ? 70 : 0,
    level: 1,
    dir: type === 11 ? 1 : 0,
    auto: type === 5,
    mods: [],
    priority: 0,
    over: 0,
    cool: 0,
    cycles: 0,
    aim: type === 2 ? -2.3 : -0.24,
    cd: 0,
    fire: -10,
  };
}
function fences() {
  let set = [];
  function bars(...path) {
    for (let i = 1; i < path.length; i++) {
      let [a, b] = path[i - 1],
        [x, y] = path[i];
      set.push({
        ...building(0, (a + x) / 2, (b + y) / 2),
        dx: x - a,
        dy: y - b,
      });
    }
  }
  bars([426, 222], [491, 222], [549, 218], [609, 222]);
  bars([1156, 222], [1225, 222], [1295, 222], [1352, 249], [1354, 310]);
  bars([192, 410], [245, 361], [317, 361], [390, 361]);
  bars([294, 584], [295, 507], [344, 474], [417, 474], [491, 474]);
  bars([939, 474], [1018, 474]);
  bars([331, 665], [409, 665], [487, 665]);
  bars([1095, 665], [1173, 665], [1244, 671], [1316, 665]);
  return set;
}

export class Battle {
  constructor(
    level = 1,
    archive = false,
    draftSeed = Math.floor(Math.random() * 4294967296),
  ) {
    this.level = level;
    this.archive = archive;
    const info = levels[level];
    this.board = info.fences ? fences() : [];
    for (let t of this.board) t.paid = 0;
    if (!archive)
      for (let [kind, x, y] of info.props) {
        const [name, hp, tip] = nature[kind];
        this.board.push({
          type: -1,
          prop: true,
          kind,
          name,
          hp,
          max: hp,
          x,
          y,
          tip,
        });
      }
    for (let [type, x, y, dir = 0] of info.fixtures || [])
      this.board.push({ ...building(type, x, y), paid: 0, dir });
    this.stock = [...info.stock];
    this.tech = [];
    this.perks = {};
    this.draftSeed = draftSeed >>> 0;
    this.pending = [];
    this.discovery = [];
    this.lastDraft = [];
    this.report = {
      damage: 0,
      byTower: {},
      chain: 0,
      reactions: 0,
      armored: 0,
      lanes: [0, 0],
      crowded: 0,
      elementCount: 0,
    };
    this.serial = 0;
    this.streak = 0;
    this.lastKill = -10;
    this.source = null;
    this.fragments = [];
    this.fields = [];
    this.focus = null;
    this.leaks = 0;
    this.income = info.gold;
    this.gold = info.gold;
    this.hp = 20;
    this.wave = 1;
    this.phase = "build";
    this.time = 0;
    this.seed = 78600;
    this.uid = 0;
    this.history = [];
    this.enemies = [];
    this.shots = [];
    this.effects = [];
    this.shells = [];
    this.queue = [];
    this.kills = 0;
    this.hits = 0;
    this.strips = 0;
    this.peak = 0;
    this.waveTime = 0;
    this.events = {};
    this.sounds = [];
    this.updateRoutes();
  }
  get info() {
    return levels[this.level];
  }
  get route() {
    return this.routes[0];
  }
  get devices() {
    return this.board.filter((t) => t.type >= 10 || t.kind === "rock");
  }
  get offers() {
    return this.discovery;
  }
  get allowed() {
    return this.info.coreOnly ? [0, 1, 2, 3, 4, 5] : weapons.map((_, i) => i);
  }
  price(type) {
    return Math.ceil(
      prices[type] * (pad(type) && this.tech.includes(7) ? 0.6 : 1),
    );
  }
  updateRoutes() {
    this.routes = this.info.lanes.map((l) => findPath(this.board, l));
    if (this.routes.some((r) => !r)) throw Error("Invalid map");
  }
  random() {
    return (this.seed = (this.seed * 16807) % 2147483647) / 2147483647;
  }
  add(amount) {
    this.gold += amount;
    this.income += amount;
  }
  notify(key) {
    this.events[key] = (this.events[key] || 0) + 1;
    if (!this.sounds.includes(key) && this.sounds.length < 18)
      this.sounds.push(key);
  }
  snapshot() {
    let {
      level,
      hp,
      wave,
      seed,
      gold,
      kills,
      board,
      time,
      stock,
      tech,
      income,
      leaks,
      archive,
      uid,
    } = this;
    return structuredClone({
      perks: this.perks,
      pending: this.pending,
      discovery: this.discovery,
      lastDraft: this.lastDraft,
      draftSeed: this.draftSeed,
      report: this.report,
      serial: this.serial,
      level,
      hp,
      wave,
      seed,
      gold,
      kills,
      board,
      time,
      stock,
      tech,
      income,
      leaks,
      archive,
      uid,
    });
  }
  static restore(data) {
    const g = Object.assign(
      new Battle(data.level, data.archive),
      structuredClone(data),
    );
    // Preserve a 3.0 choice already earned, even on a now empty wave.
    if (!data.discovery && g.wave % 3 === 0 && g.tech.length < g.wave / 3)
      g.discovery =
        (g.level === 3 && g.wave === 9
          ? [8, 1, 7]
          : g.level === 3 && g.wave === 12
            ? [0, 3, 4]
            : g.info.deck[g.wave / 3 - 1]) || [];
    g.updateRoutes();
    return g;
  }
  choose(id) {
    const p = byId[id];
    if (
      this.phase !== "build" ||
      !this.pending.includes(id) ||
      !p ||
      (this.perks[id] || 0) >= p.cap
    )
      return false;
    this.perks[id] = (this.perks[id] || 0) + 1;
    this.lastDraft = this.pending;
    this.pending = [];
    this.history = [];
    return true;
  }
  get strongest() {
    return Object.values(this.report.byTower)
      .filter((t) => towerType(t.type))
      .sort((a, b) => b.damage - a.damage)[0];
  }
  get advice() {
    const r = this.report;
    if (r.armored >= 2)
      return "Armor broke through. Face a Spring upstream and cover it with a Mortar.";
    if (this.routes.length > 1 && Math.abs(r.lanes[0] - r.lanes[1]) >= 3)
      return (
        "Gate " +
        (r.lanes[0] > r.lanes[1] ? 1 : 2) +
        " needs support. Cover its last bend or the shared trail."
      );
    if (r.crowded >= 2)
      return "Bugs slipped through in groups. Pair Frost with a Mortar at the busiest bend.";
    if (!this.board.some((t) => [3, 8].includes(t.type)))
      return "Give towers more time to fire. Add Frost near a long stretch of trail.";
    return "The last bend needs more damage. Set a tower to First and overload it as bugs approach.";
  }
  preview(t) {
    return this.plan([t]);
  }
  plan(list) {
    if (this.phase !== "build") return { error: "Build between waves" };
    const board = [...this.board];
    let cost = 0;
    for (let t of list) {
      if (!this.allowed.includes(t.type)) return { error: "Unavailable" };
      if (
        this.info.lanes.some(([[x, y]]) => gap(t, { x, y }) < radius(t) + 38) ||
        gap(t, end) < radius(t) + 57
      )
        return { error: "Keep the gate clear" };
      if (
        board.some((b) => {
          if (
            !t.type &&
            !b.type &&
            b.dx === t.dx &&
            b.dy === t.dy &&
            dist(t, b) >= 60
          )
            return false;
          return (
            gap(t, b) <
            radius(t) + radius(b) - (b.type === 0 && t.type === 0 ? 19 : 0)
          );
        })
      )
        return { error: "Occupied" };
      if (t.type === 5 && !this.routes.some((r) => nearest(r, t).d <= 28))
        return { error: "Spring needs a trail" };
      cost += this.price(t.type);
      board.push(t);
    }
    if (cost > this.gold)
      return { error: "Need " + (cost - this.gold) + " more gold" };
    let routes = list.every((t) => pad(t.type))
      ? this.routes
      : this.info.lanes.map((l) => findPath(board, l));
    if (routes.some((r) => !r))
      return {
        error: "Route blocked · Gate " + (routes.findIndex((r) => !r) + 1),
      };
    const change = routes.map((r, i) =>
      Math.round((r.length / this.routes[i].length - 1) * 100),
    );
    return { routes, route: routes[0], change, cost, board };
  }
  save() {
    this.history.push({
      board: structuredClone(this.board),
      gold: this.gold,
      routes: this.routes,
    });
    if (this.history.length > 60) this.history.shift();
  }
  edit(action, t, value) {
    if (this.pending.length) return "Pick a boost first";
    if (this.phase !== "build") return "Build between waves";
    if (action === "undo") {
      if (!this.history.length) return "Nothing to undo";
      Object.assign(this, this.history.pop());
      this.focus = null;
      return;
    }
    if (action === "place") {
      const list = Array.isArray(t) ? t : [t],
        p = this.plan(list);
      if (p.error) return p.error;
      this.save();
      this.gold -= p.cost;
      for (let b of list) b.paid = this.price(b.type);
      this.board = p.board;
      this.routes = p.routes;
      return;
    }
    if (action === "tech") {
      if (!this.offers.includes(value)) return "No research available";
      this.history = [];
      this.tech.push(value);
      this.discovery = [];
      this.stock.push(research[value][3]);
      return;
    }
    if (!this.board.includes(t)) return "Select a tower";
    if (t.prop) {
      if (action !== "repair" || t.kind !== "scrap")
        return "Focus fire during combat";
      if (this.gold < 55) return "Need 55 gold";
      this.save();
      this.gold -= 55;
      Object.assign(t, building(9, t.x, t.y), {
        paid: 55,
        prop: false,
        kind: "salvaged",
        level: 2,
        dir: 6,
      });
      let paths = this.info.lanes.map((l) => findPath(this.board, l));
      if (paths.some((r) => !r)) {
        this.edit("undo");
        return "Route blocked";
      }
      this.routes = paths;
      return;
    }
    if (action === "sell") {
      this.save();
      this.gold += refund(t);
      this.board.splice(this.board.indexOf(t), 1);
      this.updateRoutes();
    } else if (action === "upgrade") {
      if (!towerType(t.type) || t.level >= 5) return "Max level";
      if (this.gold < upgrade(t)) return "Need " + upgrade(t) + " gold";
      if (t.level === 2 && ![0, 1].includes(value)) return "Choose a branch";
      this.save();
      this.gold -= upgrade(t);
      t.paid = (t.paid ?? prices[t.type]) + upgrade(t);
      if (t.level === 2) t.branch = value;
      t.level++;
    } else if (action === "module") {
      const error = this.moduleError(t, value);
      if (error) return error;
      this.save();
      if (t.mods.includes(value)) t.mods.splice(t.mods.indexOf(value), 1);
      else t.mods.push(value);
    } else return "Unknown action";
  }
  moduleError(t, m) {
    if (t.mods.includes(m)) return;
    if (!modules[m][2].includes(t.type))
      return (
        "Incompatible · needs " + modules[m][2].map((i) => names[i]).join(" / ")
      );
    if (
      this.stock.filter((i) => i === m).length <=
      this.board.filter((b) => b.mods?.includes(m)).length
    )
      return "No spare module";
    if (t.mods.length >= slots(t))
      return slots(t) ? "Remove a module first" : "Unlock at Lv 3";
  }
  rotate(t) {
    if (this.phase === "build" && this.board.includes(t)) this.save();
    if (t.type === 5 && t.auto) {
      t.auto = false;
      t.dir = 0;
    } else if (t.type === 5 && t.dir === 7) t.auto = true;
    else t.dir = (t.dir + 1) % ({ 11: 4, 13: 3, 14: 3 }[t.type] || 8);
  }
  overload(t) {
    if (this.phase !== "fight" || !towerType(t.type) || t.cool > 0)
      return false;
    t.over = (this.tech.includes(6) ? 9 : 5) + (this.perks.boost ? 2 : 0);
    t.cool = this.perks.boost ? 18 : 24;
    t.cd = 0;
    this.notify("charge");
    return true;
  }
  start() {
    if (this.phase !== "build" || this.offers.length || this.pending.length)
      return false;
    this.streak = 0;
    this.lastKill = -10;
    // Retry restores exactly what was on the board in preparation.
    this.before = this.snapshot();
    this.fences = this.perks.fence ? this.board.filter((t) => !t.type) : [];
    for (const t of this.board)
      if ((towerType(t.type) || t.type === 5 || !t.type) && !t.serial)
        t.serial = ++this.serial;
    this.phase = "fight";
    this.history = [];
    this.waveTime = 0;
    this.queue = waveFor(this.level, this.wave, () => this.random());
    return true;
  }
  spawn(kind, s = 0, lane = 0) {
    if (typeof kind === "boolean") kind = kind ? "beetle" : "ant";
    const [size, pace, leak, resist] = insects[kind],
      heavy = ["beetle", "guard", "queen"].includes(kind);
    const max =
      this.info.regiment.health?.(this.wave, heavy) ??
      Math.round(
        size * (24 + this.wave * 10 + this.wave ** 2 * 1.2) * this.info.scale,
      );
    const e = {
      kind,
      lane,
      id: ++this.uid,
      s,
      max,
      hp: max,
      heavy,
      armored: heavy,
      leak,
      resist,
      slow: 0,
      frost: 0,
      wet: 0,
      burn: 0,
      stacks: 0,
      stun: 0,
      shield: 0,
      skill: 2.5,
      shock: 0,
      speed:
        this.info.regiment.speed?.(this.wave, heavy) ??
        (98 + this.wave * (this.level === 2 ? 6.5 : 4.3)) * pace,
      offset: (this.random() - 0.5) * (heavy ? 6 : 16),
      step: this.random() * 6,
      ...point(this.routes[lane], s),
    };
    this.enemies.push(e);
    return e;
  }
  fx(kind, x, y, duration, other = {}) {
    if (
      this.effects.length > 155 ||
      (this.effects.length > 70 && ["dust", "spark", "burn"].includes(kind))
    )
      return;
    this.effects.push({
      kind,
      x,
      y,
      duration,
      age: 0,
      id: ++this.uid,
      ...other,
    });
  }
  field(kind, p, r, life, power = 0) {
    if (
      (kind === "flame" && this.tech.includes(3)) ||
      (kind === "water" && this.tech.includes(10))
    )
      r *= 1.45;
    const old = this.fields.find((a) => a.kind === kind && dist(a, p) < 35);
    if (old) {
      old.life = Math.max(old.life, life);
      old.power = Math.max(old.power, power);
      return;
    }
    if (this.fields.length < rules.fieldCap)
      this.fields.push({
        kind,
        x: p.x,
        y: p.y,
        r,
        life,
        power,
        cd: 0,
        source: this.source,
      });
  }
  clear(t, flaming = false) {
    if (t.destroyed) return;
    t.destroyed = true;
    this.notify(
      t.kind === "rock" ? "stone" : t.kind === "scrap" ? "metal" : "wood",
    );
    this.notify("clear");
    let gold = (t.kind === "stump" ? 35 : 0) + (this.tech.includes(8) ? 30 : 0),
      reward = "";
    if (t.kind === "cap") this.field("spore", t, 157, 9);
    if (t.kind === "hive") this.field("bees", t, 314, 14, 19);
    if (t.kind === "log" || t.kind === "thorn")
      this.field("flame", t, 145, flaming ? 10 : 5, 14);
    if (t.kind === "pond") this.field("water", t, 162, 15);
    if (t.kind === "bud" || t.kind === "scrap") {
      let m = t.kind === "scrap" ? 2 : this.info.budReward;
      this.stock.push(m);
      reward = modules[m][0] + " module";
    }
    this.add(gold);
    this.fx("blast", t.x, t.y, 0.47);
    this.fx("reward", t.x, t.y, 1.6, {
      text:
        [reward, gold ? "+" + gold + " gold" : ""]
          .filter(Boolean)
          .join(" · ") || t.name,
    });
    if (this.focus === t) this.focus = null;
    this.board.splice(this.board.indexOf(t), 1);
  }
  reaction(key, e) {
    this.report.reactions++;
    this.notify(key);
    if (++this.report.elementCount % 6 === 0 && this.perks.echo) {
      this.fx("pulse", e.x, e.y, 0.45, { r: 105 });
      for (const q of this.near(e, 105).slice(0, 8))
        this.damage(q, 58, "echo", 1);
    }
  }
  damage(e, power, kind, depth = 0) {
    if (!e || e.hp <= 0) return;
    if (e.prop) {
      e.hp -= power;
      if (e.hp <= 0) this.clear(e, kind === "fire");
      return;
    }
    const heavy = ["blast", "shell", "ram"].includes(kind);
    const shatter = heavy && e.frost > 0 && !depth;
    const before = e.hp;
    const perks = this.perks;
    let amount = power * (shatter ? rules.shatterScale : 1);
    if (perks.guard && this.routes[e.lane].length - e.s < 400)
      amount *= 1 + 0.12 * perks.guard;
    if (perks.slow && (e.slow > 0 || e.frost > 0))
      amount *= 1 + 0.1 * perks.slow;
    if (perks.charge && e.charged > 0 && kind !== "arc") amount *= 1.16;
    if (e.armored && kind === "arrow") amount *= 0.56;
    if (e.shield > 0) amount *= 0.8;
    if (this.level > 1) {
      if (
        e.armored &&
        e.kind === "guard" &&
        ["blast", "shell", "ram"].includes(kind)
      )
        amount *= 0.7;
      if (e.kind === "runner" && kind === "blast") amount *= 0.75;
      if (e.kind === "beetle" && kind === "arc") amount *= 0.72;
      if (e.kind === "guard" && kind === "arc" && !(e.wet > 0)) amount *= 0.8;
      if (e.kind === "guard" && e.armored) {
        if (kind === "arrow") amount *= 0.56;
        if (kind === "splash") amount *= 0.58;
      }
      if (e.slow > 0 && kind === "blast") amount *= 1.1;
    }
    e.hp = Math.max(0, e.hp - amount);
    const dealt = before - e.hp;
    this.report.damage += dealt;
    const t = this.source;
    if (t?.serial) {
      const item = (this.report.byTower[t.serial] ??= {
        type: t.type,
        x: t.x,
        y: t.y,
        damage: 0,
        kills: 0,
      });
      item.damage += dealt;
      if (!e.hp) item.kills++;
    }
    if (kind !== "dot") e.flash = 0.075;
    if (e.kind === "queen" && e.hp > 0 && e.armored && e.hp <= e.max * 0.45) {
      e.armored = false;
      this.fx("crack", e.x, e.y, 0.55);
      this.notify("crack");
    }
    if (shatter) e.frost = 0;
    if (!e.hp) {
      this.streak = this.time - this.lastKill <= 1.15 ? this.streak + 1 : 1;
      this.lastKill = this.time;
      this.report.chain = Math.max(this.report.chain, this.streak);
      if (this.streak === 4 || this.streak % 10 === 0) this.notify("combo");
      this.kills++;
      this.add(this.info.bounty[+e.heavy]);
      if (e.kind === "queen") {
        this.fx("queen", e.x, e.y, 0.88);
        this.notify("queen");
      } else
        this.fx(
          kind === "shell" ? "fly" : "dust",
          e.x,
          e.y,
          kind === "shell" ? 0.56 : 0.38,
          {
            angle: e.angle,
            species: e.kind,
            armored: e.armored,
            heavy: e.heavy,
            sign: this.random() < 0.5 ? 1 : -1,
          },
        );
      if (e.heavy || this.kills % 5 === 0) {
        this.fx("coin", e.x, e.y, 0.52);
        this.notify("coin");
      }
      if (this.focus === e) this.focus = null;
      if (!depth && e.frost > 0 && this.tech.includes(1)) {
        this.fx("shatter", e.x, e.y, 0.48);
        for (const q of this.near(e, 90).slice(0, 6))
          this.damage(q, e.max * 0.18, "bloom", 1);
      }
      if (!depth && perks.spread && e.burn > 0 && !e.spread) {
        for (const q of this.near(e, 104)
          .filter((q) => !q.spread && !(q.burn > 0))
          .slice(0, 2)) {
          this.status(q, "fire", (0.4 * e.dot) / rules.burnDps);
          q.spread = true;
          this.fx("beam", e.x, e.y, 0.19, { bx: q.x, by: q.y, type: 6 });
        }
      }
    }
    // Secondaries can kill, but never initiate another hit tree.
    if (depth) return;
    if (shatter) {
      this.fx("shatter", e.x, e.y, 0.36);
      this.reaction("shatter", e);
      for (const q of this.near(e, 78 + 28 * (perks.ice || 0))
        .filter((q) => q !== e)
        .slice(0, 6))
        this.damage(q, power * (0.23 + 0.15 * (perks.ice || 0)), "shard", 1);
    }
    if (heavy && e.hp > 0 && e.shock <= 0) {
      const push =
        ((kind === "shell" ? 15 : 6) +
          (this.tech.includes(9) ? 28 : 0) +
          14 * (perks.push || 0)) *
        (1 - e.resist);
      e.shock = rules.hitStunCooldown;
      e.flinch = 0.12;
      const prev = e.s;
      e.s = Math.max(0, e.s - push);
      const other = this.enemies.find(
        (q) =>
          q !== e &&
          q.hp > 0 &&
          q.lane === e.lane &&
          q.s < prev &&
          q.s > e.s - 23 &&
          q.shock <= 0,
      );
      if (other) {
        other.shock = 0.23;
        other.stun = Math.max(other.stun, 0.12 * (1 - other.resist));
        this.damage(
          other,
          power * (0.16 + 0.1 * (perks.push || 0)),
          "collision",
          1,
        );
        this.fx("burst", other.x, other.y, 0.2);
        this.notify("collision");
      }
    }
  }
  near(p, r) {
    return this.enemies.filter(
      (e) => e.hp > 0 && (e.x - p.x) ** 2 + (e.y - p.y) ** 2 <= r * r,
    );
  }
  status(e, kind, power) {
    if (e.hp <= 0) return;
    if (e.prop) {
      if ((e.kind === "log" || e.kind === "thorn") && kind === "fire")
        this.clear(e, true);
      if (e.kind === "pond" && ["arc", "ice"].includes(kind))
        this.field(kind, e, 152, 4, power * 0.27);
      return;
    }
    let factor = 1 - e.resist;
    if (kind === "water") {
      e.wet = rules.wetSeconds;
      e.burn = 0;
    }
    if (kind === "ice") {
      e.slow = Math.max(e.slow, rules.chillSeconds * factor);
      if (e.wet > 0 && e.frost <= 0) {
        e.frost = rules.freezeSeconds * factor;
        e.wet = 0;
        this.reaction("freeze", e);
        this.fx("ice", e.x, e.y, 0.32, { r: 52 });
      }
    }
    if (kind === "fire") {
      e.stacks = Math.min(rules.burnStacks, e.burn > 0 ? e.stacks + 1 : 1);
      const heat =
        power * rules.burnDps * factor * (1 + 0.12 * (this.perks.burn || 0));
      if (e.burn <= 0 || !(e.dot > heat)) {
        e.dot = heat;
        e.burnSource = this.source;
      }
      e.burn = rules.burnSeconds + (this.perks.burn || 0);
      for (const t of [...this.board])
        if (
          t.prop &&
          ["log", "thorn"].includes(t.kind) &&
          dist(e, t) < rules.ignitionReach
        )
          this.clear(t, true);
    }
  }
  lightning(src, e, power, jumps) {
    jumps += this.perks.arc || 0;
    let seen = new Set(),
      prev = src;
    for (let i = 0; e && i < Math.min(jumps, rules.maxArcs); i++) {
      const wet = e.wet > 0;
      this.fx(
        "arc",
        prev.x,
        prev.y - (i ? 13 : src.type === 4 ? 81 : 21),
        0.22,
        {
          target: e.id,
          bx: e.x,
          by: e.y - 12,
          link: i,
          rise: i ? 13 : src.type === 4 ? 81 : 21,
          from: i ? prev.id : null,
        },
      );
      this.damage(
        e,
        power * rules.arcFalloff ** i * (wet ? rules.wetArcScale : 1),
        "arc",
      );
      if (this.perks.charge || wet) e.charged = 1.5;
      if (this.perks.prism && e.slow > 0 && !(e.surgeLock > 0)) {
        e.surgeLock = 1;
        this.fx("pulse", e.x, e.y, 0.4, { r: 82 });
        for (const q of this.near(e, 82).slice(0, 6))
          this.damage(q, power * 0.45, "prism", 1);
        this.notify("prism");
        this.report.reactions++;
      }
      seen.add(e);
      if (wet) {
        jumps++;
        this.reaction("conduct", e);
      }
      prev = e;
      let best = wet
        ? rules.wetReach * (this.tech.includes(10) ? 1.45 : 1)
        : rules.dryReach;
      best *= 1 + 0.18 * (this.perks.arc || 0);
      e = null;
      for (let q of this.enemies)
        if (q.hp > 0 && !seen.has(q) && dist(prev, q) < best) {
          best = dist(prev, q);
          e = q;
        }
      if (!e && this.tech.includes(2)) {
        let relay = this.devices.find(
          (t) =>
            !t.prop &&
            !seen.has(t) &&
            dist(t, prev) < 175 &&
            this.near(t, 175).some((q) => !seen.has(q)),
        );
        if (relay) {
          seen.add(relay);
          this.fx("arc", prev.x, prev.y, 0.22, {
            bx: relay.x,
            by: relay.y,
            link: 1,
          });
          prev = relay;
          e = this.near(relay, 175).find((q) => !seen.has(q));
        }
      }
    }
  }
  applyMods(t, e, p) {
    if (!e || e.prop) return;
    for (let m of t.mods) {
      if (m === 3) this.status(e, "ice", p);
      if (m === 4) this.status(e, "fire", p);
      if (m === 5) {
        this.fx("blast", e.x, e.y, 0.22);
        for (let q of this.near(e, 66).slice(0, 6))
          this.damage(q, p * 0.31, "splash", 1);
      }
      if (m === 6 && t.type !== 4) this.lightning(t, e, p * 0.39, 3);
    }
  }
  target(t) {
    let score = -Infinity,
      target = null;
    for (let e of this.enemies) {
      if (e.hp <= 0 || dist(t, e) > range(t, this.perks)) continue;
      let rem = this.routes[e.lane].length - e.s;
      let value = [
        -rem +
          (e.armored && t.type === 4 ? 4300 : 0) +
          (e.kind === "nurse" ? 500 : 0) +
          (e.wet && [3, 4].includes(t.type) ? 380 : 0),
        -rem,
        rem,
        e.hp,
        e.speed,
        e.armored ? 9999 - rem : -rem,
      ][t.priority];
      if (rem < 115 && t.priority === 0) value += 11000;
      if (e === this.focus) value += 22000;
      if (value > score) {
        score = value;
        target = e;
      }
    }
    const f = this.focus;
    if (f?.prop && dist(t, f) <= range(t, this.perks) && score < 7500) return f;
    return target;
  }
  launch(t, e) {
    const type = t.type,
      a = t.branch === 0,
      b = t.branch === 1,
      ult = t.level === 5;
    this.source = t;
    let { power: p, cd } = stats(t, this.perks);
    t.cd = cd;
    t.fire = this.time;
    t.period = cd;
    t.cycles++;
    if (this.perks.crit && this.random() < 0.12 * this.perks.crit) {
      p *= 2;
      this.fx("crit", t.x, t.y - 66, 0.32);
      this.notify("crit");
    }
    if (this.perks.pulse && t.cycles % 5 === 0) {
      this.fx("blast", t.x, t.y, 0.4, { r: 135 });
      for (const q of this.near(t, 135).slice(0, 10))
        this.damage(q, p * 0.35, "pulse");
      p *= 1.75;
    }
    if (this.tech.includes(11) && t.cycles % 4 === 0 && [1, 9].includes(type))
      t.cd = 0.1;
    this.notify("gun" + type + (ult ? "u" : t.level >= 3 ? "e" : ""));
    if (type === 9) {
      for (let shot of volleys(t, this.routes, this.tech, p, this.perks))
        if (this.shells.length < physics.shellLimit) this.shells.push(shot);
      return;
    }
    if (e.prop) {
      this.fx("beam", t.x, t.y - 46, 0.16, {
        bx: e.x,
        by: e.y - 20,
        type,
        rise: 46,
      });
      this.status(e, { 3: "ice", 4: "arc", 6: "fire", 7: "water" }[type], p);
      if (!e.destroyed) this.damage(e, p, "work");
      return;
    }
    const nearby = this.near(
      e,
      (t.mods.includes(8) ? 1.3 : 1) * (b ? 124 : 86),
    );
    if (type === 1 || type === 2) {
      const mortar = type === 2,
        life = clamp(dist(t, e) / (mortar ? 410 : 850), 0.11, 0.69);
      const pos = point(
        this.routes[e.lane],
        e.s + life * e.speed * (e.frost > 0 ? 0 : e.slow > 0 ? 0.42 : 1),
      );
      let angle = Math.atan2(pos.y - t.y, pos.x - t.x);
      t.yaw = t.aim = angle;
      t.slew = 0;
      const split = t.mods.includes(1) && !penetration(t, this.perks);
      const volley =
        1 + (!mortar && split ? 2 : 0) + (!mortar && ult ? (a ? 1 : 2) : 0);
      if (!mortar && this.perks.twin)
        this.scatter(
          t,
          t,
          nearby.filter((q) => q !== e && dist(q, t) <= range(t, this.perks)),
          p * 0.6,
          1,
        );
      for (let i = 0; i < volley && this.shots.length < 160; i++) {
        const q = nearby[i % nearby.length] || e;
        this.shots.push({
          id: ++this.uid,
          t,
          mortar,
          angle,
          damage: p * (i ? 0.46 : 1),
          target: i ? q.id : e.id,
          x: t.x + Math.cos(angle) * (mortar ? 32 : 45),
          y:
            t.y -
            (mortar ? 59 : 45) +
            Math.sin(angle) * 22 +
            (i ? (i % 2 ? 7 : -7) : 0),
          bx: pos.x,
          by: pos.y - 8,
          age: 0,
          life: life + i * 0.035,
        });
      }
    } else if (type === 3) {
      const r = range(t, this.perks) * (b ? 1.29 : 1);
      this.fx("ice", a ? e.x : t.x, a ? e.y : t.y - 36, 0.56, {
        r: a ? 60 : r,
      });
      for (let q of a ? [e] : this.near(t, r)) {
        this.status(q, "ice", p);
        if (a) q.frost = 2.1 * (1 - q.resist);
        this.damage(q, p * (a ? 4 : 1), a && ult ? "blast" : "ice");
      }
      if (b && ult) this.field("ice", e, 123, 3, p * 0.2);
    } else if (type === 4) {
      this.lightning(
        t,
        e,
        p * (b ? 1.68 : 1),
        (b ? 1 : a ? 6 : 3) + (t.mods.includes(6) ? 2 : 0),
      );
      if (ult && a && nearby[1]) this.lightning(t, nearby[1], p * 0.77, 4);
      if (ult && b) e.stun = 0.67 * (1 - e.resist);
    } else {
      this.fx("beam", t.x, t.y - 60, 0.25, {
        bx: e.x,
        by: e.y - 12,
        type,
        rise: 60,
        target: e.id,
      });
      for (let q of type === 8 || b ? nearby : [e]) {
        if (type === 6) {
          this.status(q, "fire", p * (a ? 2 : 1));
          if (a && ult && q.armored) {
            q.armored = false;
            this.fx("crack", q.x, q.y, 0.45);
            this.notify("crack");
          }
        } else if (type === 7) {
          this.status(q, "water", p);
          if (a) {
            q.s = Math.max(0, q.s - 44 * (1 - q.resist));
            if (ult) q.frost = 1.1 * (1 - q.resist);
          }
        } else {
          const dest = nearest(this.routes[q.lane], e).s;
          q.s +=
            clamp(dest - q.s, a ? -120 : -65, a ? 120 : 65) * (1 - q.resist);
          q.slow = b ? 1.8 : 0.7;
          if (b && ult) q.frost = 0.87 * (1 - q.resist);
        }
        this.damage(
          q,
          p * (a ? (ult ? 2.3 : 1.35) : b ? 0.67 : 1),
          a && ult ? "blast" : "magic",
        );
      }
      if (type === 8 && a && ult) {
        this.fx("blast", e.x, e.y, 0.45, { r: 115 });
      }
      if (type === 6 && b) this.field("flame", e, ult ? 132 : 82, 3, p * 0.18);
      if (type === 7 && b && ult) this.field("water", e, 136, 3);
      if (type === 8) this.fx("pull", e.x, e.y, 0.43, { r: 128 });
      for (let t2 of this.board)
        if (t2.kind === "pond" && dist(t2, e) < 134)
          this.status(t2, type === 7 ? "water" : "none", p);
    }
    if (this.perks.mist && [7, 8].includes(type) && t.cycles % 3 === 0)
      this.field("spore", e, 110, 2);
    if (type !== 1 && type !== 2) this.applyMods(t, e, p);
  }

  scatter(t, origin, targets, power, count) {
    for (const q of targets.slice(0, count)) {
      if (this.fragments.length >= 48) break;
      this.fragments.push({
        t,
        x: origin.x,
        y: origin.y - (origin === t ? 44 : 8),
        target: q.id,
        bx: q.x,
        by: q.y - 10,
        damage: power,
        age: 0,
        life: clamp(dist(q, origin) / 680, 0.09, 0.32),
        fragment: true,
      });
      this.notify("fragment");
    }
  }
  impact(b, e) {
    this.source = b.t;
    let { t, damage: p } = b,
      pt = { x: b.bx, y: b.by + 8 };
    if (b.mortar) {
      let r = blastRadius(t, this.perks);
      this.notify("blast");
      this.fx("blast", b.bx, b.by, 0.46, { r });
      for (let q of this.near(pt, r)) {
        this.applyMods(t, q, p);
        this.damage(q, p, "blast");
        if (t.branch === 0 && t.level === 5)
          q.stun = Math.max(q.stun, 0.28 * (1 - q.resist));
      }
      let clusters =
        (t.branch === 1 ? (t.level === 5 ? 6 : 3) : 0) +
        (t.mods.includes(1) ? 2 : 0) +
        (this.tech.includes(4) ? 2 : 0);
      if (this.perks.shards)
        this.scatter(t, pt, this.near(pt, 165), p * 0.24, 3);
      for (let j = 0; j < clusters; j++) {
        const a = (j * 6.283) / clusters,
          u = { x: pt.x + Math.cos(a) * 79, y: pt.y + Math.sin(a) * 79 };
        this.fx("blast", u.x, u.y, 0.26, { r: 47 });
        for (let q of this.near(u, 73).slice(0, 6))
          this.damage(q, p * 0.31, "blast", 1);
      }
    } else if (e) {
      this.fx("spark", e.x, e.y - 10, 0.16);
      this.applyMods(t, e, p);
      this.damage(e, p, "arrow");
      let n = penetration(t, this.perks),
        split = false;
      if (n) {
        const a = Math.atan2(e.y - t.y, e.x - t.x);
        for (let q of this.near(e, 164)) {
          let x = q.x - e.x,
            y = q.y - e.y;
          if (
            q !== e &&
            x * Math.cos(a) + y * Math.sin(a) > 0 &&
            Math.abs(x * Math.sin(a) - y * Math.cos(a)) < 34
          ) {
            this.fx("beam", e.x, e.y, 0.14, { bx: q.x, by: q.y, type: 1 });
            this.damage(q, p * 0.72, "arrow");
            if (!split && (this.perks.fork || t.mods.includes(1))) {
              this.scatter(
                t,
                q,
                this.near(q, 148).filter((v) => v !== q),
                p * 0.36,
                2,
              );
              split = true;
            }
            if (!--n) break;
          }
        }
      }
      if (t.mods.includes(9)) {
        this.fx("beam", e.x, e.y, 0.18, { bx: t.x, by: t.y - 30, type: 1 });
        for (let q of this.near(e, 62)) this.damage(q, p * 0.52, "arrow");
      }
    }
    if (t.mods.includes(2)) {
      const q = this.near(pt, 157).find((q) => q !== e);
      if (q) {
        this.fx("beam", pt.x, pt.y, 0.21, { bx: q.x, by: q.y, type: t.type });
        this.damage(q, p * 0.68, "ram");
      }
    }
  }
  stepFragments() {
    this.fragments = this.fragments.filter((b) => {
      const e = this.enemies.find((q) => q.id === b.target && q.hp > 0);
      if (!e) return false;
      b.bx = e.x;
      b.by = e.y - 10;
      b.age += DT;
      if (b.age < b.life) return true;
      this.source = b.t;
      this.damage(e, b.damage, "fragment");
      this.fx("spark", b.bx, b.by, 0.16);
      return false;
    });
  }
  stepFields() {
    for (let f of this.fields) {
      this.source = f.source;
      f.life -= DT;
      f.cd -= DT;
      if (f.cd > 0) continue;
      f.cd = rules.fieldStep;
      for (let q of this.near(f, f.r)) {
        if (f.kind === "bees") {
          this.fx("bee", f.x, f.y, 0.34, { bx: q.x, by: q.y });
          this.damage(q, f.power, "bee");
          break;
        }
        if (f.kind === "spore") q.slow = 0.85;
        if (f.kind === "water" || f.kind === "ice")
          this.status(q, f.kind, f.power);
        if (f.kind === "flame") this.status(q, "fire", f.power);
        if (f.kind === "arc") {
          this.lightning(f, q, f.power, 3);
          break;
        }
        if (f.power) this.damage(q, f.power, f.kind);
      }
    }
    this.fields = this.fields.filter((f) => f.life > 0);
  }
  stepRoll(b, devices, children) {
    this.source = b.source;
    let live = advance(
      b,
      devices,
      DT,
      (c) => children.push(c),
      (t, shot) => {
        t.fire = this.time;
        this.notify(t.kind === "rock" ? "stone" : "metal");
        this.notify("pad" + t.type);
        this.fx("spark", shot.x, shot.y, 0.24, {
          direction: shot.a,
          material: t.kind,
          split: t.type === 13,
        });
      },
      this.tech,
    );
    if (!live) return false;
    if (b.v >= 550 && b.elements.includes("fire") && (b.trail ?? 0) <= 0) {
      this.field("flame", b, 45, 1.35, b.power * 0.065);
      b.trail = 0.14;
      this.notify("trail");
    }
    if (b.trail > 0) b.trail -= DT;
    for (let e of this.enemies) {
      if (
        e.hp <= 0 ||
        b.hit.has(e.id) ||
        (e.x - b.x) ** 2 + (e.y - b.y) ** 2 >
          (46 * b.size + (e.heavy ? 32 : 16)) ** 2
      )
        continue;
      b.hit.add(e.id);
      b.energy--;
      this.hits++;
      this.fx("burst", e.x, e.y - 14, 0.235, { direction: b.a });
      this.notify("shell");
      for (let k of b.elements) {
        if (k === "arc") this.lightning(b, e, b.power * 0.38, 3);
        else this.status(e, k, b.power);
        if (k === "ice") {
          e.frost = 0.55 * (1 - e.resist);
          this.fx("shatter", e.x, e.y, 0.35);
        }
      }
      if (b.mods.includes(5) || b.ultimate) {
        this.fx("blast", e.x, e.y, 0.28, { r: 61 });
        for (let q of this.near(e, 79)) this.damage(q, b.power * 0.38, "blast");
      }
      this.damage(
        e,
        b.power * clamp(b.v / 500, 0.62, 1.45) * (b.depth ? 0.95 : 1),
        "shell",
      );
      // Rolling through a pack sheds kinetic energy. Boosts can restore momentum.
      b.v *= e.heavy ? 0.91 : 0.96;
      if (e.hp <= 0 && this.tech.includes(0) && b.regen++ < 3) b.energy++;
      if (!b.energy) break;
    }
    return true;
  }
  tick() {
    if (this.phase !== "fight") return;
    this.time += DT;
    this.waveTime += DT;
    while (this.queue.length && this.queue[0].at <= this.waveTime) {
      const q = this.queue.shift();
      this.spawn(q.kind ?? q.heavy, 0, q.lane ?? 0);
    }
    this.peak = Math.max(this.peak, this.enemies.length);
    this.effects = this.effects.filter((f) => (f.age += DT) < f.duration);
    this.stepFields();
    if (this.fragments.length) this.stepFragments();
    for (let e of this.enemies) {
      if (e.hp <= 0) continue;
      for (let k of [
        "slow",
        "frost",
        "wet",
        "burn",
        "stun",
        "shield",
        "shock",
        "flash",
        "charged",
        "surgeLock",
        "flinch",
        "barrier",
      ])
        if (e[k] > 0) e[k] -= DT;
      this.source = e.burnSource;
      if (!(e.barrier > 0) && this.fences?.length) {
        const fence = this.fences.find((t) => gap(e, t) < 52);
        if (fence) {
          this.source = fence;
          this.damage(e, 12, "thorn");
          e.barrier = 1.2;
          e.slow = Math.max(e.slow, 0.3);
          this.fx("spark", e.x, e.y, 0.19);
          this.source = e.burnSource;
        }
      }
      if (e.burn > 0)
        this.damage(e, e.dot * e.stacks * DT, "dot", e.spread ? 1 : 0);
      if (e.hp <= 0) continue;
      e.skill -= DT;
      if (e.kind === "nurse" && e.skill <= 0) {
        e.skill = 2.7;
        for (let q of this.near(e, 126))
          q.hp = Math.min(q.max, q.hp + e.max * 0.063);
        this.fx("heal", e.x, e.y, 0.5, { r: 128 });
      }
      if (e.kind === "queen" && e.skill <= 0) {
        e.skill = 5;
        for (let q of this.near(e, 158)) q.shield = 2;
        this.fx("heal", e.x, e.y, 0.55, { r: 155 });
        for (let i = 0; i < 2; i++)
          this.spawn("runner", Math.max(0, e.s - 66 * i), e.lane);
      }
      const route = this.routes[e.lane];
      let ds =
        DT * e.speed * (e.stun > 0 || e.frost > 0 ? 0 : e.slow > 0 ? 0.42 : 1);
      e.s += ds;
      e.step +=
        ds /
        (e.kind === "queen"
          ? 9.6
          : e.heavy
            ? 6.3
            : e.kind === "runner"
              ? 2.5
              : 3.1);
      const pos = point(route, e.s),
        turn = pos.angle - e.angle;
      const speed = e.heavy ? 0.087 : 0.15;
      e.angle += clamp(
        Math.atan2(Math.sin(turn), Math.cos(turn)),
        -speed,
        speed,
      );
      e.look = point(route, e.s + 19).angle;
      e.x = pos.x - Math.sin(pos.angle) * e.offset;
      e.y = pos.y + Math.cos(pos.angle) * e.offset;
      if (e.s >= route.length) {
        this.hp = Math.max(0, this.hp - e.leak);
        e.hp = 0;
        this.leaks++;
        this.report.lanes[e.lane]++;
        if (e.armored) this.report.armored++;
        if (this.near(e, 125).length >= 2) this.report.crowded++;
        if (this.focus === e) this.focus = null;
        this.fx("leak", end.x, end.y - 46, 0.4);
        this.notify("leak");
      }
    }
    for (let t of [...this.board]) {
      this.source = t;
      if (t.kind === "pond")
        for (let e of this.near(t, this.tech.includes(10) ? 154 : 108))
          this.status(e, "water", 1);
      if (t.type <= 0 || t.type >= 10) continue;
      t.cd -= DT;
      t.cool = Math.max(0, t.cool - DT);
      t.over = Math.max(0, t.over - DT);
      if (t.type === 5) {
        const e = this.enemies.find(
          (b) => b.hp > 0 && b.armored && dist(b, t) < 29,
        );
        if (e && t.cd <= 0 && this.shells.length < physics.shellLimit) {
          e.armored = false;
          e.speed *= 1.23;
          t.cd = physics.springCooldown - 0.45 * (this.perks.spring || 0);
          t.fire = this.time;
          this.strips++;
          this.fx("burst", e.x, e.y - 18, 0.39);
          this.notify("strip");
          this.fx("crack", e.x, e.y, 0.42);
          const b = volleys(
            t,
            this.routes,
            this.tech,
            145 * (1 + 0.15 * (this.perks.spring || 0)),
            this.perks,
          )[0];
          b.x = e.x;
          b.y = e.y;
          b.hit.add(e.id);
          if (t.auto) b.a = point(this.routes[e.lane], e.s).angle + Math.PI;
          if (e.wet > 0) b.elements.push("arc");
          if (e.frost > 0) b.elements.push("ice");
          if (e.burn > 0) b.elements.push("fire");
          this.shells.push(b);
          this.damage(e, e.max * (e.kind === "queen" ? 0.12 : 0.39), "strip");
        }
        continue;
      }
      if (t.type === 9) {
        if (t.cd <= 0 && this.enemies.length) this.launch(t);
        continue;
      }
      if (t.cd > 0.36) continue;
      let target = this.target(t);
      if (!target) continue;
      if ([1, 2].includes(t.type)) {
        if (t.yaw == null) t.yaw = t.aim;
        if (this.time - t.fire > 0.19) {
          const future = target.prop
            ? target
            : point(
                this.routes[target.lane],
                target.s +
                  (dist(t, target) * target.speed) / (t.type === 1 ? 850 : 410),
              );
          t.aim = Math.atan2(future.y - t.y, future.x - t.x);
        }
        let turn = t.aim - t.yaw;
        const inertia = t.type === 2 ? 0.66 : 0.43;
        const error = Math.atan2(Math.sin(turn), Math.cos(turn));
        t.slew =
          (t.slew || 0) * inertia +
          clamp(error * 0.32, -0.26, 0.26) * (1 - inertia);
        t.yaw += t.slew;
      }
      if (t.cd <= 0) {
        if ([3, 4].includes(t.type))
          for (let q of this.board)
            if (q.kind === "pond" && dist(q, target) < 112)
              this.status(
                q,
                t.type === 3 ? "ice" : "arc",
                stats(t, this.perks).power,
              );
        this.launch(t, target);
      }
    }
    this.shots = this.shots.filter((b) => {
      b.age += DT;
      const e = this.enemies.find((e) => e.id === b.target);
      if (!b.mortar && e) {
        b.bx = e.x;
        b.by = e.y - 9;
      }
      if (b.age < b.life) return true;
      this.impact(b, e);
      return false;
    });
    if (this.shells.length) {
      const children = [],
        devices = this.devices;
      this.shells = this.shells.filter((b) =>
        this.stepRoll(b, devices, children),
      );
      this.shells.push(
        ...children.slice(
          0,
          Math.max(0, physics.shellLimit - this.shells.length),
        ),
      );
    }
    this.enemies = this.enemies.filter((e) => e.hp > 0);
    if (!this.hp) this.phase = "lost";
    else if (
      !this.queue.length &&
      !this.enemies.length &&
      !this.shots.length &&
      !this.fragments.length
    ) {
      this.phase = this.wave === this.info.waves ? "won" : "build";
      if (this.phase === "build") {
        if (this.wave % 2 === 0 && this.info.rewards[this.wave / 2 - 1] != null)
          this.stock.push(this.info.rewards[this.wave / 2 - 1]);
        if (this.level >= 2 && !this.archive) {
          if (this.wave % 4 === 0) this.pending = draft(this);
          if (this.wave % 4 === 2) {
            const index = (this.wave - 2) / 4;
            this.discovery = this.info.deck[index].filter(
              (id) => !this.tech.includes(id),
            );
          }
        }
        this.wave++;
        this.add(this.info.bonus);
        this.updateRoutes();
      }
      this.focus = null;
      if (this.phase === "build") this.effects = [];
      this.shells = [];
      this.fields = [];
      for (let t of this.board)
        if (!t.prop) {
          t.cd = t.cool = t.over = 0;
          t.fire = -10;
        }
    }
  }
}
