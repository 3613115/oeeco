import assert from "node:assert/strict";
import test from "node:test";
import { charterReady, newHarbor, objectives, projectIssue } from "./economy";
import { availableCash, offerAt, reservedStock, storage } from "./market";
import { OPENING_CASH, value, type Berth, type Harbor, type Project } from "./model";
import { decodeSave, encodeSave } from "./save";
import { advance, order, type Order } from "./simulation";

function apply(harbor: Harbor, action: Order) {
  const result = order(harbor, action);
  assert.equal(result.issue, undefined);
  return result.harbor;
}

function book(harbor: Harbor, route: number): [Harbor, string] {
  const offer = offerAt(harbor, route);
  assert.ok(offer, "A displayed offer exists");
  return [apply(harbor, { type: "accept", route, id: offer.id }), offer.id];
}

function build(harbor: Harbor, project: Project) {
  return apply(harbor, { type: "build", project });
}

function period(harbor: Harbor, until: (snapshot: Harbor) => boolean) {
  for (let i = 0; i < 440; i++) {
    if (until(harbor)) return harbor;
    harbor = advance(harbor);
    assert.ok(availableCash(harbor) >= 0);
    assert.ok(storage(harbor, "dry").free >= 0);
    assert.ok(storage(harbor, "cold").free >= 0);
    assert.ok(Object.values(harbor.stock).every((quantity) => quantity >= 0));
  }
  assert.fail("Ship did not reach the expected state");
}

function trade(harbor: Harbor, route: number, berth: Berth = 1) {
  const [booked, id] = book(harbor, route);
  const scheduled = apply(booked, { type: "schedule", id });
  const assigned = apply(scheduled, { type: "assign", id, berth });
  return period(assigned, (state) => !state.calls.some((call) => call.id === id));
}

test("openings have coherent storage and realistic cost basis for starting stock", () => {
  const harbor = newHarbor();
  assert.equal(harbor.cash, OPENING_CASH);
  assert.deepEqual(storage(harbor, "dry"), { capacity: 24, used: 10, inbound: 0, free: 14 });
  assert.equal(storage(harbor, "cold").capacity, 0);
  assert.equal(harbor.costs.timber, 42);
  assert.deepEqual(decodeSave(encodeSave(harbor)), harbor);
});

test("accepting a buy reserves funds and inbound space, and releasing returns both", () => {
  const initial = newHarbor();
  const [held, id] = book(initial, 0);
  assert.equal(initial.cash, held.cash);
  assert.equal(availableCash(held), 134);
  assert.equal(storage(held, "dry").inbound, 8);
  const grain = offerAt(held, 2)!;
  assert.match(order(held, { type: "accept", route: 2, id: grain.id }).issue ?? "", /storage/);
  const released = apply(held, { type: "cancel", id });
  assert.equal(availableCash(released), OPENING_CASH);
  assert.equal(storage(released, "dry").inbound, 0);
});

test("export inventory is reserved once and unavailable stock rejects acceptance", () => {
  const initial = newHarbor();
  const timber = offerAt(initial, 1)!;
  assert.match(order(initial, { type: "accept", route: 1, id: timber.id }).issue ?? "", /2 more/);
  const stocked = trade(initial, 0);
  const [held, id] = book(stocked, 1);
  assert.equal(reservedStock(held, "timber"), 8);
  const local = offerAt(held, 9)!;
  const [both] = book(held, 9);
  assert.equal(reservedStock(both, "timber"), 12);
  assert.equal(local.quantity, 4);
  assert.equal(both.cash, stocked.cash);
  assert.ok(order(held, { type: "accept", route: 1, id }).issue);
});

test("redrawing an offer is reproducible and old order IDs are rejected", () => {
  const redraw = (seed: number) => {
    let harbor = newHarbor(seed);
    return Array.from({ length: 8 }, () => {
      const offer = offerAt(harbor, 2)!;
      harbor = apply(harbor, { type: "decline", route: 2, id: offer.id });
      assert.ok(order(harbor, { type: "accept", route: 2, id: offer.id }).issue);
      return offer;
    });
  };
  assert.deepEqual(redraw(14), redraw(14));
  assert.notDeepEqual(redraw(14), redraw(21));
});

test("scheduled and approaching ships wait until the player assigns a berth", () => {
  const [held, id] = book(newHarbor(), 0);
  const scheduled = apply(held, { type: "schedule", id });
  assert.equal(scheduled.calls[0].phase, "scheduled");
  const approaching = period(scheduled, (state) => state.calls[0].phase === "approaching");
  const waiting = period(approaching, (state) => state.calls[0].phase === "waiting");
  const stillWaiting = Array.from({ length: 100 }).reduce<Harbor>(advance, waiting);
  assert.equal(stillWaiting.calls[0].phase, "waiting");
  assert.equal(stillWaiting.calls[0].moved, 0);
  assert.ok(order(stillWaiting, { type: "cancel", id }).issue);
  assert.equal(apply(stillWaiting, { type: "assign", id, berth: 1 }).calls[0].phase, "docking");
});

test("shared crew alternates active berths and occupied berths reject new assignments", () => {
  let harbor = build(build(newHarbor(), "warehouse"), "berth");
  const [held, inbound] = book(harbor, 8);
  harbor = apply(apply(held, { type: "schedule", id: inbound }), { type: "assign", id: inbound, berth: 1 });
  const [heldAgain, outbound] = book(harbor, 9);
  harbor = apply(heldAgain, { type: "schedule", id: outbound });
  assert.match(order(harbor, { type: "assign", id: outbound, berth: 1 }).issue ?? "", /occupied/);
  harbor = apply(harbor, { type: "assign", id: outbound, berth: 2 });
  harbor = period(harbor, (state) => state.calls.every((call) => call.phase === "handling"));
  assert.equal(advance(harbor).lastServed, inbound);
  assert.equal(advance(advance(harbor)).lastServed, outbound);
});

test("cargo advances one unit at a time and reserves the rest until atomic settlement", () => {
  const [held, id] = book(newHarbor(), 0);
  const assigned = apply(apply(held, { type: "schedule", id }), { type: "assign", id, berth: 1 });
  const partial = period(assigned, (state) => state.calls[0].moved === 1);
  assert.equal(partial.cash, 198);
  assert.equal(partial.stock.timber, 7);
  assert.equal(storage(partial, "dry").inbound, 7);
  const paying = period(partial, (state) => state.calls[0].phase === "departing");
  assert.equal(paying.cash, 134);
  assert.equal(paying.stock.timber, 14);
  assert.equal(paying.ledger.importCount, 1);
  const cleared = period(paying, (state) => state.calls.length === 0);
  assert.equal(cleared.completed, 1);
  assert.equal(advance(cleared).cash, 134);
  assert.equal(advance(cleared).ledger.importCount, 1);
});

test("upgrading during cargo work preserves transferred units, commitments, and work", () => {
  const [held, id] = book(newHarbor(), 0);
  const assigned = apply(apply(held, { type: "schedule", id }), { type: "assign", id, berth: 1 });
  const partial = period(assigned, (state) => state.calls[0].moved === 2 && state.calls[0].work === 1);
  const faster = build(partial, "handling");
  const expanded = build(newHarbor(), "warehouse");
  assert.equal(expanded.stock.timber, 6);
  assert.equal(storage(expanded, "dry").capacity, 44);
  assert.deepEqual(faster.calls, partial.calls);
  assert.deepEqual(faster.stock, partial.stock);
  const upgradedFinish = period(faster, (state) => state.calls[0].phase === "departing");
  const originalFinish = period(partial, (state) => state.calls[0].phase === "departing");
  assert.ok(upgradedFinish.tick < originalFinish.tick);
  assert.equal(upgradedFinish.ledger.imports, originalFinish.ledger.imports);
  assert.deepEqual(upgradedFinish.stock, originalFinish.stock);
});

test("construction cannot spend committed cash or the operating float", () => {
  const initial = newHarbor();
  assert.match(projectIssue(initial, "berth"), /warehouse/);
  assert.match(projectIssue(initial, "cold"), /4 reputation/);
  const [held] = book(initial, 0);
  const harbor = build(held, "warehouse");
  assert.match(projectIssue(harbor, "berth"), /float/);
  const attempt = order(harbor, { type: "build", project: "berth" });
  assert.equal(attempt.harbor, harbor);
  assert.equal(harbor.ledger.construction, 78);
});

test("low liquidity can recover through local imports and buyers", () => {
  let harbor = build(build(newHarbor(), "warehouse"), "berth");
  assert.equal(harbor.cash, 15);
  const grain = offerAt(harbor, 2)!;
  assert.match(order(harbor, { type: "accept", route: grain.route, id: grain.id }).issue ?? "", /cash/);
  harbor = trade(harbor, 8);
  assert.equal(harbor.cash, 3);
  harbor = trade(harbor, 9, 2);
  harbor = trade(harbor, 9, 2);
  assert.equal(harbor.cash, 75);
  harbor = trade(harbor, 2);
  assert.equal(harbor.stock.grain, 14);
});

test("seafood, cold capacity, office advertisements, and deep-water berth restrictions are enforced", () => {
  let harbor = newHarbor();
  const seafood = offerAt(harbor, 4)!;
  assert.match(order(harbor, { type: "accept", route: 4, id: seafood.id }).issue ?? "", /cold storage/);
  const merchant = offerAt(harbor, 7)!;
  assert.match(order(harbor, { type: "accept", route: 7, id: merchant.id }).issue ?? "", /office/);
  harbor = trade(trade(trade(trade(harbor, 0), 1), 2), 3);
  harbor = build(harbor, "cold");
  assert.equal(storage(harbor, "cold").capacity, 12);
  harbor = trade(trade(harbor, 4), 5);
  assert.equal(harbor.ledger.seafoodSales, 1);
  for (let cycle = 0; cycle < 5 && harbor.cash < 371; cycle++) harbor = trade(trade(harbor, 2), 3);
  harbor = build(build(build(harbor, "warehouse"), "berth"), "office");
  const grainBefore = harbor.stock.grain;
  const [held, id] = book(harbor, 7);
  harbor = apply(held, { type: "schedule", id });
  assert.match(order(harbor, { type: "assign", id, berth: 1 }).issue ?? "", /deep water/);
  harbor = apply(harbor, { type: "assign", id, berth: 2 });
  const complete = period(harbor, (state) => state.calls.length === 0);
  assert.equal(complete.stock.grain, grainBefore + 20);
});

test("a full charter remains playable after its milestone is acknowledged", () => {
  let harbor = newHarbor();
  const opening = order(harbor, { type: "acknowledge" });
  assert.ok(opening.issue);
  for (const route of [0, 1, 2, 3]) harbor = trade(harbor, route);
  harbor = build(harbor, "cold");
  harbor = trade(trade(harbor, 4), 5);
  harbor = build(build(harbor, "warehouse"), "berth");
  assert.ok(objectives(harbor).every(({ done }) => done));
  harbor = apply(harbor, { type: "acknowledge" });
  const end = trade(harbor, 9, 2);
  assert.equal(end.milestoneSeen, true);
  assert.equal(end.completed, 7);
  assert.deepEqual(decodeSave(encodeSave(end)), end);
});

test("the charter celebration lets the final credited ship clear its berth", () => {
  let harbor = build(build(newHarbor(), "warehouse"), "berth");
  for (const route of [9, 9, 2, 3, 0, 1]) harbor = trade(harbor, route);
  harbor = trade(build(harbor, "cold"), 4);
  const [held, id] = book(harbor, 5);
  harbor = apply(apply(held, { type: "schedule", id }), { type: "assign", id, berth: 2 });
  const leaving = period(harbor, (state) => state.calls[0].phase === "departing");
  assert.ok(objectives(leaving).every(({ done }) => done));
  assert.equal(charterReady(leaving), false);
  const gone = period(leaving, (state) => state.calls[0].phase === "completed");
  assert.equal(charterReady(gone), true);
});

test("an in-flight save round-trips through all transitions without losing cargo or paying twice", () => {
  const stocked = trade(newHarbor(), 0);
  const [held, id] = book(stocked, 1);
  let original = apply(apply(held, { type: "schedule", id }), { type: "assign", id, berth: 1 });
  let restored = original;
  const states = new Set<string>();
  let cargoTicks = 0;
  for (let tick = 0; tick < 170; tick++) {
    const decoded = decodeSave(encodeSave(restored));
    assert.ok(decoded);
    restored = advance(decoded);
    original = advance(original);
    if (original.calls[0]?.phase) states.add(original.calls[0].phase);
    if (original.calls[0]?.moved > 0 && original.calls[0]?.phase === "handling") cargoTicks++;
    assert.deepEqual(restored, original);
  }
  assert.ok(states.has("completed") && states.has("departing") && cargoTicks > 0);
  assert.equal(restored.ledger.exports, value(held.calls[0]));
  assert.equal(restored.ledger.exportCount, 1);
});

test("corrupt, inconsistent, and unsupported saves do not enable Continue", () => {
  const initial = newHarbor();
  for (const raw of [null, "bad", '{"version":2}', "[]", '{"version":1,"harbor":{}}',
    encodeSave({ ...initial, cash: 0 }),
    encodeSave({ ...initial, stock: { ...initial.stock, seafood: 1 } }),
    encodeSave({ ...initial, milestoneSeen: true })]) assert.equal(decodeSave(raw), null);
});

type Strategy = "normal" | "capacity" | "conservative";

function cedarRun(strategy: Strategy) {
  let harbor = newHarbor();
  if (strategy === "normal") {
    const original = offerAt(harbor, 3)!;
    harbor = apply(harbor, { type: "decline", route: 3, id: original.id });
    for (const route of [0, 8, 1]) harbor = trade(harbor, route);
    harbor = build(harbor, "warehouse");
    for (const route of [2, 3]) harbor = trade(harbor, route);
  } else if (strategy === "capacity") {
    harbor = build(build(harbor, "warehouse"), "berth");
    for (const route of [8, 9, 9, 2, 3, 0, 1]) harbor = trade(harbor, route);
  } else {
    for (const route of [9, 2, 3]) harbor = trade(harbor, route);
    harbor = build(build(harbor, "warehouse"), "handling");
    for (const route of [0, 1]) harbor = trade(harbor, route);
  }
  harbor = trade(trade(build(harbor, "cold"), 4), 5);
  if (!harbor.built.berth) harbor = build(harbor, "berth");
  assert.ok(charterReady(harbor));
  return harbor;
}

function regionalRun(harbor: Harbor, strategy: Strategy) {
  harbor = apply(harbor, { type: "expand" });
  if (strategy === "capacity") harbor = build(build(harbor, "yard"), "regionalPier");
  harbor = trade(trade(harbor, 10), 11, 2);
  if (strategy !== "capacity") harbor = build(harbor, "yard");
  if (strategy === "conservative") harbor = trade(trade(harbor, 14, 2), 15, 2);
  if (strategy !== "capacity") harbor = build(harbor, "regionalPier");
  harbor = trade(trade(harbor, 12, 3), 13, 3);
  if (strategy !== "conservative") harbor = trade(trade(harbor, 14, 2), 15, 2);
  return build(harbor, "gantry");
}

for (const [strategy, cash, reputation] of [["normal", 227, 39], ["capacity", 267, 41], ["conservative", 161, 39]] as const) {
  test(`the ${strategy} economy can complete Cedar Bay and Trading Harbor`, () => {
    const end = regionalRun(cedarRun(strategy), strategy);
    assert.equal(end.stage, 2);
    assert.equal(end.cash, cash);
    assert.equal(end.reputation, reputation);
    assert.equal(end.exported.stone, 16);
    assert.equal(end.exported.metal, 8);
    assert.equal(end.exported.textiles, 6);
    assert.equal(end.fleetDone.packet, 3);
    assert.equal(end.fleetDone.freighter, 2);
    assert.ok(charterReady(end));
    assert.deepEqual(decodeSave(encodeSave(end)), end);
  });
}

test("a Phase 1 save with a queue and partial cargo migrates without rewriting the old record", () => {
  let harbor = newHarbor();
  const [held, id] = book(harbor, 0);
  harbor = apply(apply(held, { type: "schedule", id }), { type: "assign", id, berth: 1 });
  const [heldAgain, waitingId] = book(harbor, 8);
  harbor = apply(heldAgain, { type: "schedule", id: waitingId });
  harbor = period(harbor, (state) => state.calls[0].moved > 0 && state.calls[1].phase === "waiting");
  const legacy = {
    tick: harbor.tick, seed: harbor.seed, cash: harbor.cash, reputation: harbor.reputation,
    stock: { timber: harbor.stock.timber, grain: harbor.stock.grain, seafood: 0 },
    costs: { timber: harbor.costs.timber, grain: harbor.costs.grain, seafood: 0 },
    built: { warehouse: false, berth: false, handling: false, cold: false, office: false },
    revisions: harbor.revisions.slice(0, 10), calls: harbor.calls, lastServed: harbor.lastServed,
    completed: harbor.completed, ledger: harbor.ledger, entries: harbor.entries, milestoneSeen: false,
  };
  const raw = JSON.stringify({ version: 1, harbor: legacy });
  const migrated = decodeSave(raw);
  assert.deepEqual(migrated, harbor);
  assert.deepEqual(decodeSave(encodeSave(migrated!)), migrated);
  assert.deepEqual(decodeSave(raw), migrated);
  const cleared = period(migrated!, (state) => state.calls.find((call) => call.id === id)?.phase === "completed");
  assert.equal(cleared.ledger.importCount, 1);
  const done = period(apply(cleared, { type: "assign", id: waitingId, berth: 1 }), (state) => state.calls.length === 0);
  assert.equal(done.stock.timber, 16);
  assert.equal(done.cash, 122);
});

test("district transition preserves active bookings, berth reservations and the exact ledger", () => {
  let harbor = cedarRun("normal");
  const [held, id] = book(harbor, 8);
  harbor = apply(apply(held, { type: "schedule", id }), { type: "assign", id, berth: 2 });
  harbor = period(harbor, (state) => state.calls[0].moved === 1);
  const opened = apply(harbor, { type: "expand" });
  assert.deepEqual(opened.calls, harbor.calls);
  assert.deepEqual(opened.ledger, harbor.ledger);
  assert.equal(opened.cash, harbor.cash);
  assert.equal(availableCash(opened), availableCash(harbor));
  const resumed = decodeSave(encodeSave(opened));
  assert.deepEqual(resumed, opened);
  assert.equal(period(resumed!, (state) => state.calls.length === 0).stock.timber, harbor.stock.timber+1);
});

test("three assigned berths remain exclusive and regional gantry gives work to two ships", () => {
  const start = regionalRun(cedarRun("normal"), "normal");
  let harbor = build(start, "regionalStore");
  assert.equal(storage(harbor, "dry").capacity, 68);
  assert.equal(storage(harbor, "yard").capacity, 36);
  for (const [route, berth] of [[10, 1], [14, 2], [12, 3]] as const) {
    const [held, id] = book(harbor, route);
    harbor = apply(held, { type: "schedule", id });
    if (berth !== 1) assert.ok(order(harbor, { type: "assign", id, berth: 1 }).issue);
    if (berth === 3) assert.match(order(harbor, { type: "assign", id, berth: 2 }).issue ?? "", /heavy-freight/);
    harbor = apply(harbor, { type: "assign", id, berth });
  }
  const docked = period(harbor, (state) => state.calls.every(({ phase }) => phase === "handling"));
  const next = advance(docked);
  const progressed = next.calls.filter((call, index) => call.work !== docked.calls[index].work || call.moved !== docked.calls[index].moved);
  assert.equal(progressed.length, 2);
  assert.deepEqual(decodeSave(encodeSave(next)), next);
  assert.equal(period(next, (state) => !state.calls.length).completed, start.completed + 3);
});

function grandRun(regional: Harbor, strategy: Strategy) {
  let harbor = apply(regional, { type: "expand" });
  if (strategy === "capacity") harbor = build(build(harbor, "oceanPier"), "bonded");
  harbor = trade(trade(harbor, 16, 3), 17, 3);
  if (strategy !== "capacity") harbor = build(build(harbor, "oceanPier"), "bonded");
  harbor = build(harbor, "authority");
  harbor = trade(trade(harbor, 18, 4), 19, 4);
  harbor = build(harbor, "rail");
  if (strategy !== "capacity") harbor = build(harbor, "regionalStore");
  return trade(trade(harbor, 20, 4), 21, 4);
}

for (const [strategy, cash, reputation] of [["normal", 763, 76], ["capacity", 867, 78], ["conservative", 697, 76]] as const) {
  test(`the ${strategy} economy completes Grand Harbor and sustains free play`, () => {
    const end = grandRun(regionalRun(cedarRun(strategy), strategy), strategy);
    assert.equal(end.stage, 3);
    assert.equal(end.cash, cash);
    assert.equal(end.reputation, reputation);
    assert.equal(end.oceanGrain, 40);
    assert.equal(end.exported.machinery, 24);
    assert.equal(end.fleetDone.ocean, 4);
    assert.ok(end.oceanMargin >= 500);
    assert.ok(charterReady(end));
    const freePlay = apply(end, { type: "acknowledge" });
    assert.equal(freePlay.grandSeen, true);
    const extra = trade(freePlay, 9, 2);
    assert.equal(extra.completed, end.completed + 1);
    assert.deepEqual(decodeSave(encodeSave(extra)), extra);
  });
}

test("the ocean merchant has exclusive terminal, bonded and customs requirements", () => {
  let harbor = apply(regionalRun(cedarRun("normal"), "normal"), { type: "expand" });
  const buy = offerAt(harbor, 18)!;
  assert.match(order(harbor, { type: "accept", route: 18, id: buy.id }).issue ?? "", /ocean terminal/);
  harbor = trade(trade(harbor, 16, 3), 17, 3);
  harbor = build(harbor, "oceanPier");
  assert.match(order(harbor, { type: "accept", route: 18, id: buy.id }).issue ?? "", /bonded/);
  harbor = build(harbor, "bonded");
  const sale = offerAt(harbor, 19)!;
  assert.match(order(harbor, { type: "accept", route: 19, id: sale.id }).issue ?? "", /authority/);
  const bulk = offerAt(harbor, 20)!;
  assert.match(order(harbor, { type: "accept", route: 20, id: bulk.id }).issue ?? "", /rail/);
  const [held, id] = book(harbor, 18);
  harbor = apply(held, { type: "schedule", id });
  assert.match(order(harbor, { type: "assign", id, berth: 3 }).issue ?? "", /ocean terminal/);
  assert.equal(apply(harbor, { type: "assign", id, berth: 4 }).calls[0].berth, 4);
});

test("batch dispatch assigns unique roadstead positions and released berths remain assignable", () => {
  let harbor = grandRun(regionalRun(cedarRun("normal"), "normal"), "normal");
  for (const route of [0, 14, 16, 18, 9]) [harbor] = book(harbor, route);
  const physical = harbor.calls.map(({ id }) => id);
  harbor = apply(harbor, { type: "scheduleAll" });
  assert.ok(harbor.calls.every(({ phase }) => phase === "scheduled"));
  assert.equal(new Set(harbor.calls.map(({ roadstead }) => roadstead)).size, 5);
  harbor = apply(harbor, { type: "assign", id: physical[0], berth: 4 });
  harbor = apply(harbor, { type: "unassign", id: physical[0] });
  for (const [index, berth] of [1, 2, 3, 4].entries()) {
    harbor = apply(harbor, { type: "assign", id: physical[index], berth: berth as Berth });
  }
  const working = period(harbor, (state) => state.calls.filter(({ phase }) => phase === "handling").length === 4);
  assert.equal(working.calls[4].phase, "waiting");
  const next = advance(working);
  assert.equal(next.calls.filter((call, index) => call.work !== working.calls[index].work || call.moved !== working.calls[index].moved).length, 3);
  assert.deepEqual(decodeSave(encodeSave(next)), next);
});

test("a regional preview save migrates with its active route revisions and achievements", () => {
  const source = apply(regionalRun(cedarRun("capacity"), "capacity"), { type: "acknowledge" });
  const { grandSeen, oceanMargin, oceanGrain, stock, costs, exported, fleetDone, built, revisions, ...common } = source;
  const { machinery: _stock, ...oldStock } = stock;
  const { machinery: _cost, ...oldCosts } = costs;
  const { machinery: _exported, ...oldExports } = exported;
  const { ocean: _vessels, ...oldFleet } = fleetDone;
  const oldBuilt = Object.fromEntries(Object.entries(built).filter(([key]) => !["oceanPier","bonded","authority","rail"].includes(key)));
  const previous = JSON.stringify({ version: 2, harbor: { ...common, stock: oldStock, costs: oldCosts,
    exported: oldExports, fleetDone: oldFleet, built: oldBuilt, revisions: revisions.slice(0, 16) } });
  const restored = decodeSave(previous);
  assert.deepEqual(restored, source);
  assert.deepEqual(decodeSave(encodeSave(restored!)), source);
  const expanded = apply(restored!, { type: "expand" });
  assert.equal(expanded.stage, 3);
  assert.deepEqual(expanded.ledger, source.ledger);
});
