import { cedarObjectives, grandObjectives, newHarbor, regionalObjectives } from "./economy";
import { availableCash, capacityOf, isTrading, MARKET_ROUTES, reservedStock, routeStage, storage, storageNames } from "./market";
import { berthOpen, berths, callLimit, cargoTypes, classes, compatibleBerths, emptyCounts, goods, OPENING_CASH, phases, projects, projectTypes, shipTypes, type Harbor, type Storage } from "./model";
import { workNeeded } from "./simulation";

export const LEGACY_SAVE_KEY = "oeeco.little-harbor.v1";
export const REGIONAL_SAVE_KEY = "oeeco.little-harbor.v2";
export const SAVE_KEY = "oeeco.little-harbor.v3";
export const SOUND_KEY = "oeeco.little-harbor.sound.v1";
const record = (item: unknown): item is Record<string, unknown> => Boolean(item && typeof item === "object" && !Array.isArray(item));
const whole = (item: unknown): item is number => Number.isSafeInteger(item) && Number(item) >= 0;
const numericRecord = (item: unknown, keys: string[]) => record(item) && keys.every((key) => whole(item[key]));

function migrateCedar(input: Record<string, unknown>): Record<string, unknown> | null {
  const oldCargo = ["timber", "grain", "seafood"];
  const oldProjects = ["warehouse", "berth", "handling", "cold", "office"];
  if (!numericRecord(input.stock, oldCargo) || !numericRecord(input.costs, oldCargo) ||
    !record(input.built) || !oldProjects.every((key) => typeof (input.built as Record<string, unknown>)[key] === "boolean") ||
    !Array.isArray(input.revisions) || input.revisions.length !== 10) return null;
  return {
    ...input, stage: 1, regionalSeen: false, grandSeen: false, oceanGrain: 0, oceanMargin: 0,
    stock: { ...emptyCounts(cargoTypes), ...(input.stock as object) },
    costs: { ...emptyCounts(cargoTypes), ...(input.costs as object) },
    built: { ...newHarbor().built, ...input.built },
    exported: emptyCounts(cargoTypes), fleetDone: emptyCounts(shipTypes),
    revisions: [...input.revisions, ...Array<number>(MARKET_ROUTES - 10).fill(0)],
  };
}

function migrateRegional(input: Record<string, unknown>): Record<string, unknown> | null {
  const oldCargo = cargoTypes.filter((cargo) => cargo !== "machinery");
  const oldProjects = projectTypes.filter((project) => projects[project].stage < 3);
  if ((input.stage !== 1 && input.stage !== 2) || !numericRecord(input.stock, oldCargo) ||
    !numericRecord(input.costs, oldCargo) || !numericRecord(input.exported, oldCargo) ||
    !numericRecord(input.fleetDone, shipTypes.filter((ship) => ship !== "ocean")) ||
    !record(input.built) || !oldProjects.every((key) => typeof (input.built as Record<string, unknown>)[key] === "boolean") ||
    !Array.isArray(input.revisions) || input.revisions.length !== 16) return null;
  return {
    ...input, grandSeen: false, oceanGrain: 0, oceanMargin: 0,
    stock: { ...input.stock as object, machinery: 0 },
    costs: { ...input.costs as object, machinery: 0 },
    exported: { ...input.exported as object, machinery: 0 },
    fleetDone: { ...input.fleetDone as object, ocean: 0 },
    built: { ...newHarbor().built, ...input.built },
    revisions: [...input.revisions, ...Array<number>(MARKET_ROUTES - 16).fill(0)],
  };
}

export function decodeSave(raw: string | null): Harbor | null {
  if (!raw) return null;
  try {
    const save: unknown = JSON.parse(raw);
    if (!record(save) || !record(save.harbor)) return null;
    const input = save.version === 1 ? migrateCedar(save.harbor) :
      save.version === 2 ? migrateRegional(save.harbor) : save.version === 3 ? save.harbor : null;
    if (!input) return null;
    const template = newHarbor();
    if (!["tick", "seed", "cash", "reputation", "completed", "oceanGrain", "oceanMargin"].every((key) => whole(input[key])) ||
      (input.stage !== 1 && input.stage !== 2 && input.stage !== 3) ||
      typeof input.regionalSeen !== "boolean" || typeof input.grandSeen !== "boolean" ||
      !numericRecord(input.stock, cargoTypes) || !numericRecord(input.costs, cargoTypes) ||
      !numericRecord(input.exported, cargoTypes) || !numericRecord(input.fleetDone, shipTypes) ||
      !record(input.built) || !projectTypes.every((key) => typeof (input.built as Record<string, unknown>)[key] === "boolean") ||
      !record(input.ledger) || !numericRecord(input.ledger, Object.keys(template.ledger).filter((key) => key !== "margin" && key !== "profitable")) ||
      !Number.isSafeInteger(input.ledger.margin) || typeof input.ledger.profitable !== "boolean" ||
      !Array.isArray(input.revisions) || input.revisions.length !== MARKET_ROUTES || !input.revisions.every(whole) ||
      !Array.isArray(input.entries) || input.entries.length > 12 ||
      !input.entries.every((entry) => record(entry) && whole(entry.tick) && Number(entry.tick) <= Number(input.tick) &&
        typeof entry.text === "string" && entry.text.length <= 160 && Number.isSafeInteger(entry.change)) ||
      !Array.isArray(input.calls) || input.calls.length > callLimit({ stage: input.stage }) + Object.keys(berths).length ||
      typeof input.milestoneSeen !== "boolean" || (input.lastServed !== null && typeof input.lastServed !== "string")) return null;

    for (const call of input.calls) {
      if (!record(call) || !["since", "route", "moved", "quantity", "price", "work", "costBasis", "reputation"].every((key) => whole(call[key])) ||
        !Object.hasOwn(goods, String(call.cargo)) || !Object.hasOwn(classes, String(call.ship)) ||
        (call.direction !== "import" && call.direction !== "export") || !phases.some((phase) => phase === call.phase) ||
        (call.berth !== null && (!whole(call.berth) || !Object.hasOwn(berths, call.berth))) ||
        (call.roadstead !== null && (!whole(call.roadstead) || call.roadstead >= callLimit({ stage: input.stage }))) ||
        typeof call.id !== "string" || call.id.length > 50 || typeof call.title !== "string" || call.title.length > 50) return null;
    }

    const harbor = input as Harbor;
    const ids = new Set<string>();
    const claimedBerths = new Set<number>();
    const slots = new Set<number>();
    const tradingRoutes = new Set<number>();
    for (const call of harbor.calls) {
      const needsBerth = ["docking", "handling", "departing", "completed"].includes(call.phase);
      const hasCargo = ["handling", "departing", "completed"].includes(call.phase);
      if (ids.has(call.id) || call.since > harbor.tick || call.route >= MARKET_ROUTES || routeStage(call.route) > harbor.stage ||
        call.quantity < 1 || call.quantity > classes[call.ship].capacity || call.price < 1 || call.price > 40 ||
        call.reputation < 1 || call.reputation > 8 || call.moved > call.quantity || call.work >= workNeeded(call) ||
        (call.phase === "accepted" && (call.berth !== null || call.roadstead !== null)) ||
        (call.phase !== "accepted" && call.roadstead === null) ||
        (call.phase === "waiting" && call.berth !== null) || (needsBerth && call.berth === null) ||
        (!hasCargo && (call.moved !== 0 || call.work !== 0 || call.costBasis !== 0)) ||
        (isTrading(call) === (call.moved === call.quantity)) ||
        (call.direction === "import" && call.costBasis !== 0) ||
        capacityOf(harbor, goods[call.cargo].storage) === 0 ||
        (call.ship === "merchant" && !harbor.built.office) ||
        (call.ship === "ocean" && ((call.cargo === "grain" && !harbor.built.rail) ||
          (call.cargo === "machinery" && call.direction === "export" && !harbor.built.authority))) ||
        compatibleBerths(harbor, call.ship).length === 0 ||
        (call.berth !== null && (!berthOpen(harbor, call.berth) || call.berth < classes[call.ship].berth))) return null;
      if (isTrading(call)) {
        if (tradingRoutes.has(call.route)) return null;
        tradingRoutes.add(call.route);
      }
      if (call.berth !== null && call.phase !== "completed") {
        if (claimedBerths.has(call.berth)) return null;
        claimedBerths.add(call.berth);
      }
      if (call.roadstead !== null && call.phase !== "completed") {
        if (slots.has(call.roadstead)) return null;
        slots.add(call.roadstead);
      }
      ids.add(call.id);
    }
    const construction = projectTypes
      .reduce((sum, key) => sum + (harbor.built[key] ? projects[key].cost : 0), 0);
    const ledger = harbor.ledger;
    if (harbor.calls.filter(({ phase }) => phase !== "completed").length > callLimit(harbor) ||
      harbor.cash !== OPENING_CASH + ledger.exports - ledger.imports - ledger.construction ||
      construction !== ledger.construction || (harbor.built.berth && !harbor.built.warehouse) ||
      ledger.seafoodSales > ledger.exportCount || ledger.margin > ledger.exports ||
      ledger.importCount + ledger.exportCount !== harbor.completed + harbor.calls.filter((call) => call.phase === "departing").length ||
      availableCash(harbor) < 0 || (Object.keys(storageNames) as Storage[]).some((kind) => storage(harbor, kind).free < 0) ||
      projectTypes.some((project) => harbor.built[project] && projects[project].stage > harbor.stage) ||
      ((harbor.built.regionalPier || harbor.built.regionalStore) && !harbor.built.yard) ||
      (harbor.built.gantry && !harbor.built.regionalPier) ||
      ((harbor.built.rail || harbor.built.bonded) && !harbor.built.oceanPier) ||
      (harbor.built.authority && (!harbor.built.bonded || harbor.reputation < 44)) ||
      harbor.oceanGrain > harbor.exported.grain || harbor.oceanMargin > ledger.exports ||
      (harbor.stage < 3 && (harbor.oceanGrain > 0 || harbor.oceanMargin > 0 || harbor.fleetDone.ocean > 0)) ||
      shipTypes.reduce((sum, ship) => sum + harbor.fleetDone[ship], 0) > harbor.completed ||
      !cargoTypes.every((key) =>
        reservedStock(harbor, key) <= harbor.stock[key] && (harbor.stock[key] > 0 || harbor.costs[key] === 0)) ||
      (harbor.stage > 1 && !harbor.milestoneSeen) ||
      (harbor.stage === 3 && !harbor.regionalSeen) ||
      (harbor.milestoneSeen && !cedarObjectives(harbor).every(({ done }) => done)) ||
      (harbor.regionalSeen && (harbor.stage < 2 || !regionalObjectives(harbor).every(({ done }) => done))) ||
      (harbor.grandSeen && (harbor.stage < 3 || !grandObjectives(harbor).every(({ done }) => done)))) return null;
    return harbor;
  } catch {
    return null;
  }
}

export function encodeSave(harbor: Harbor) {
  return JSON.stringify({ version: 3, harbor });
}
