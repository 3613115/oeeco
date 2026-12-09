import { callLimit, cargoTypes, classes, compatibleBerths, goods, type Cargo, type Harbor, type Offer, type Stage, type Storage, value } from "./model";

type Lane = Omit<Offer, "id" | "route"> & { variation: number };
const cedarLanes: Lane[] = [
  { title: "Cedar Inlet", cargo: "timber", direction: "import", ship: "coastal", quantity: 8, price: 8, reputation: 2, variation: 2 },
  { title: "Sawmill Point", cargo: "timber", direction: "export", ship: "coastal", quantity: 8, price: 15, reputation: 3, variation: 2 },
  { title: "Golden Marsh", cargo: "grain", direction: "import", ship: "coastal", quantity: 10, price: 5, reputation: 2, variation: 2 },
  { title: "Millers’ Quay", cargo: "grain", direction: "export", ship: "coastal", quantity: 10, price: 10, reputation: 3, variation: 2 },
  { title: "Mackerel Run", cargo: "seafood", direction: "import", ship: "fishing", quantity: 4, price: 15, reputation: 2, variation: 1 },
  { title: "Lantern Market", cargo: "seafood", direction: "export", ship: "fishing", quantity: 4, price: 29, reputation: 4, variation: 1 },
  { title: "North Sound", cargo: "timber", direction: "export", ship: "merchant", quantity: 18, price: 19, reputation: 6, variation: 3 },
  { title: "Farwater Co-op", cargo: "grain", direction: "import", ship: "merchant", quantity: 20, price: 4, reputation: 4, variation: 2 },
];

const regionalLanes: Lane[] = [
  { title: "Weavers’ Channel", cargo: "textiles", direction: "import", ship: "fishing", quantity: 6, price: 3, reputation: 2, variation: 0 },
  { title: "Market Cross", cargo: "textiles", direction: "export", ship: "packet", quantity: 6, price: 14, reputation: 3, variation: 0 },
  { title: "Granite Banks", cargo: "stone", direction: "import", ship: "freighter", quantity: 16, price: 3, reputation: 4, variation: 0 },
  { title: "Breakwater Works", cargo: "stone", direction: "export", ship: "freighter", quantity: 16, price: 11, reputation: 5, variation: 0 },
  { title: "Iron Shoals", cargo: "metal", direction: "import", ship: "packet", quantity: 8, price: 6, reputation: 3, variation: 0 },
  { title: "Shipwrights’ Reach", cargo: "metal", direction: "export", ship: "packet", quantity: 8, price: 18, reputation: 5, variation: 0 },
];
const oceanLanes: Lane[] = [
  { title: "Saltgrass Basin", cargo: "grain", direction: "import", ship: "freighter", quantity: 26, price: 3, reputation: 4, variation: 0 },
  { title: "Pelican Exchange", cargo: "grain", direction: "export", ship: "freighter", quantity: 26, price: 10, reputation: 5, variation: 0 },
  { title: "Meridian Foundry", cargo: "machinery", direction: "import", ship: "ocean", quantity: 24, price: 5, reputation: 6, variation: 0 },
  { title: "Bluewater Consortium", cargo: "machinery", direction: "export", ship: "ocean", quantity: 24, price: 23, reputation: 8, variation: 0 },
  { title: "Biscay Roads", cargo: "grain", direction: "import", ship: "ocean", quantity: 40, price: 4, reputation: 6, variation: 0 },
  { title: "Transoceanic Exchange", cargo: "grain", direction: "export", ship: "ocean", quantity: 40, price: 11, reputation: 8, variation: 0 },
];
export function routeStage(route: number): Stage {
  if (route < 10) return 1;
  return route < 16 ? 2 : 3;
}
export const MARKET_ROUTES = 10 + regionalLanes.length + oceanLanes.length;
const reliefPrice: Record<Cargo, number> = { timber: 9, grain: 6, seafood: 18, stone: 4, textiles: 4, metal: 8, machinery: 7 };
export const isTrading = ({ phase }: Harbor["calls"][number]) => phase !== "departing" && phase !== "completed";
export const reservedCash = (harbor: Harbor) => harbor.calls.filter(isTrading)
  .reduce((sum, call) => sum + (call.direction === "import" ? value(call) : 0), 0);
export const availableCash = (harbor: Harbor) => harbor.cash - reservedCash(harbor);

export function reservedStock(harbor: Harbor, cargo: Cargo) {
  return harbor.calls.filter(isTrading).reduce((sum, call) =>
    sum + (call.direction === "export" && call.cargo === cargo ? call.quantity - call.moved : 0), 0);
}

export const storageNames = { dry: "Dry warehouse", cold: "Cold storage", yard: "Freight yard", bonded: "Bonded warehouses" } as const;
export function capacityOf(harbor: Harbor, kind: Storage) {
  switch (kind) {
    case "cold": return harbor.built.cold ? 12 : 0;
    case "yard": return harbor.built.yard ? 24 + (harbor.built.regionalStore ? 12 : 0) : 0;
    case "bonded": return harbor.built.bonded ? 32 : 0;
    case "dry": return (harbor.built.warehouse ? 44 : 24) + (harbor.built.regionalStore ? 24 : 0);
  }
}

export function storage(harbor: Harbor, kind: Storage) {
  const capacity = capacityOf(harbor, kind);
  const used = cargoTypes.filter((cargo) => goods[cargo].storage === kind).reduce((sum, cargo) => sum + harbor.stock[cargo], 0);
  const inbound = harbor.calls.filter(isTrading).reduce((sum, call) =>
    sum + (call.direction === "import" && goods[call.cargo].storage === kind ? call.quantity - call.moved : 0), 0);
  return { capacity, used, inbound, free: capacity - used - inbound };
}

function roll(seed: number, route: number, revision: number, salt: number) {
  let x = seed ^ Math.imul(route + 1, 0x9e3779b1) ^ Math.imul(revision, salt);
  x = Math.imul(x ^ (x >>> 16), 0x21f0aaad);
  return (x ^ (x >>> 15)) >>> 0;
}

export function offerAt(harbor: Harbor, route: number): Offer | null {
  const revision = harbor.revisions[route];
  if (revision === undefined || routeStage(route) > harbor.stage || harbor.calls.some((call) => call.route === route && isTrading(call))) return null;
  const id = `${route}-${revision}`;
  if (route === 8) {
    return { id, route, title: "Local supply", cargo: "timber", direction: "import", ship: "fishing", quantity: 2, price: 6, reputation: 1 };
  }
  if (route === 9) {
    const cargo = cargoTypes.find((item) => harbor.stock[item] > reservedStock(harbor, item));
    if (!cargo) return null;
    const quantity = Math.min(4, harbor.stock[cargo] - reservedStock(harbor, cargo));
    return { id: `${id}-${cargo}-${quantity}`, route, title: "Local buyers", cargo, direction: "export", ship: "fishing",
      quantity, price: reliefPrice[cargo], reputation: 1 };
  }
  const { variation, ...lane } = route < 8 ? cedarLanes[route] : route < 16 ? regionalLanes[route - 10] : oceanLanes[route - 16];
  const spread = revision === 0 ? 0 : roll(harbor.seed, route, revision, 0x45d9f3b) % (variation + 1);
  const delta = revision === 0 ? 0 : roll(harbor.seed, route, revision, 0x27d4eb2d) % 3 - 1;
  return { ...lane, id, route, quantity: lane.quantity + spread, price: lane.price + delta };
}

export function offerIssue(harbor: Harbor, offer: Offer) {
  if (offer.ship === "merchant" && !harbor.built.office) return "Upgrade the harbor office.";
  if (!compatibleBerths(harbor, offer.ship).length) {
    return { 1: "Open a coastal berth.", 2: "Build the deep-water berth.", 3: "Build the heavy-freight berth.", 4: "Build the ocean terminal." }[classes[offer.ship].berth];
  }
  if (offer.cargo === "seafood" && !harbor.built.cold) return "Build cold storage.";
  if (goods[offer.cargo].storage === "yard" && !harbor.built.yard) return "Open the freight yard.";
  if (goods[offer.cargo].storage === "bonded" && !harbor.built.bonded) return "Build bonded warehouses.";
  if (offer.ship === "ocean" && offer.cargo === "machinery" && offer.direction === "export" && !harbor.built.authority) return "Certify exports at the port authority.";
  if (offer.ship === "ocean" && offer.cargo === "grain" && !harbor.built.rail) return "Connect the rail interchange.";
  if (harbor.calls.filter(({ phase }) => phase !== "completed").length >= callLimit(harbor)) return "The call list is full. Finish a ship first.";
  if (offer.direction === "import") {
    if (availableCash(harbor) < value(offer)) return "Insufficient available cash.";
    const kind = goods[offer.cargo].storage;
    if (storage(harbor, kind).free < offer.quantity) return `Insufficient unreserved ${kind} storage.`;
  } else {
    const free = harbor.stock[offer.cargo] - reservedStock(harbor, offer.cargo);
    if (free < offer.quantity) return `Need ${offer.quantity - free} more available ${goods[offer.cargo].name.toLowerCase()}.`;
  }
  return "";
}

export function market(harbor: Harbor) {
  return harbor.revisions.flatMap((_, route) => {
    const offer = offerAt(harbor, route);
    return offer ? [offer] : [];
  });
}
