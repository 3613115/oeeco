export const goods = {
  timber: { name: "Timber", note: "Bulky lumber · dry storage", storage: "dry", effort: 2 },
  grain: { name: "Grain", note: "Quick to handle · dry storage", storage: "dry", effort: 1 },
  seafood: { name: "Seafood", note: "Premium freight · cold storage", storage: "cold", effort: 2 },
  stone: { name: "Stone", note: "Heavy pallet loads · freight yard", storage: "yard", effort: 3 },
  textiles: { name: "Textiles", note: "Fast bales · dry storage", storage: "dry", effort: 1 },
  metal: { name: "Metal components", note: "Crated industrial freight · freight yard", storage: "yard", effort: 2 },
  machinery: { name: "Machinery", note: "High-value equipment · bonded storage", storage: "bonded", effort: 3 },
} as const;

export type Cargo = keyof typeof goods;
export type Storage = "dry" | "cold" | "yard" | "bonded";
export type Direction = "import" | "export";

export const classes = {
  fishing: { name: "Fishing boat", capacity: 6, effort: 3, travel: 16, berth: 1 },
  coastal: { name: "Coastal cargo ship", capacity: 14, effort: 4, travel: 24, berth: 1 },
  merchant: { name: "Merchant vessel", capacity: 24, effort: 5, travel: 28, berth: 2 },
  packet: { name: "Regional packet ship", capacity: 16, effort: 3, travel: 22, berth: 1 },
  freighter: { name: "Regional freighter", capacity: 28, effort: 4, travel: 28, berth: 3 },
  ocean: { name: "Ocean merchant", capacity: 48, effort: 5, travel: 32, berth: 4 },
} as const;

export type ShipClass = keyof typeof classes;
export const berths = {
  1: { name: "Coastal", project: null, stage: 1 },
  2: { name: "Deep water", project: "berth", stage: 1 },
  3: { name: "Heavy freight", project: "regionalPier", stage: 2 },
  4: { name: "Ocean terminal", project: "oceanPier", stage: 3 },
} as const;
export type Berth = keyof typeof berths;
export const berthNumbers = Object.keys(berths).map(Number) as Berth[];

export const projects = {
  warehouse: { name: "Warehouse expansion", cost: 78, benefit: "Raise dry storage from 24 to 44 crates.", stage: 1 },
  berth: { name: "Second berth", cost: 105, benefit: "Open a deep-water berth. Work two ships and handle merchant vessels.", stage: 1 },
  handling: { name: "Cargo crane", cost: 82, benefit: "Double the output of each general cargo crew.", stage: 1 },
  cold: { name: "Cold storage", cost: 110, benefit: "Add 12 chilled spaces and open the seafood market.", stage: 1 },
  office: { name: "Harbor office upgrade", cost: 96, benefit: "Advertise premium cargo orders for deep-water merchant vessels.", stage: 1 },
  yard: { name: "Freight yard", cost: 38, benefit: "Open 24 reinforced storage spaces for stone and metal components.", stage: 2 },
  regionalPier: { name: "Third berth", cost: 52, benefit: "Open the heavy-freight quay for regional freighters and smaller ships.", stage: 2 },
  gantry: { name: "Regional gantry", cost: 60, benefit: "Add a second cargo crew. Two ships can receive handling work in the same tick.", stage: 2 },
  regionalStore: { name: "Regional warehouse", cost: 64, benefit: "Add 24 dry spaces and 12 reinforced yard spaces.", stage: 2 },
  oceanPier: { name: "Ocean terminal", cost: 96, benefit: "Open Berth 4 with a dedicated lift for vessels carrying up to 48 crates.", stage: 3 },
  bonded: { name: "Bonded warehouses", cost: 52, benefit: "Open 32 secure spaces for imported machinery awaiting shipment.", stage: 3 },
  authority: { name: "Port authority", cost: 60, benefit: "Certify machinery exports to long-distance buyers.", stage: 3 },
  rail: { name: "Rail interchange", cost: 86, benefit: "Add a third crew, speed work at Berths 3 and 4, and open bulk grain routes.", stage: 3 },
} as const;

export type Project = keyof typeof projects;
export const OPENING_CASH = 198;
export const OPERATING_FLOAT = 12;
export const REPUTATION_GOAL = 14;
export const TICK_MS = 250;
export type Stage = 1 | 2 | 3;
export const stageNames = { 1: "Cedar Bay", 2: "Trading Harbor", 3: "Grand Harbor" } as const;
export const stageRoles = { 1: "Fishing village", 2: "Regional trade port", 3: "Commercial port" } as const;
export const cargoTypes = Object.keys(goods) as Cargo[];
export const projectTypes = Object.keys(projects) as Project[];
export const shipTypes = Object.keys(classes) as ShipClass[];

export function berthOpen(harbor: Harbor, berth: Berth) {
  const project = berths[berth].project;
  return project === null || harbor.built[project];
}

export function compatibleBerths(harbor: Harbor, ship: ShipClass) {
  return berthNumbers.filter((berth) => berth >= classes[ship].berth && berthOpen(harbor, berth));
}

export function callLimit(harbor: Pick<Harbor, "stage">) {
  return harbor.stage === 3 ? 8 : 6;
}

export function emptyCounts<Key extends string>(keys: readonly Key[]) {
  return Object.fromEntries(keys.map((key) => [key, 0])) as Record<Key, number>;
}

export type Offer = {
  id: string;
  route: number;
  title: string;
  cargo: Cargo;
  direction: Direction;
  ship: ShipClass;
  quantity: number;
  price: number;
  reputation: number;
};

export const phases = ["accepted", "scheduled", "approaching", "waiting", "docking", "handling", "departing", "completed"] as const;
export type Phase = typeof phases[number];

export type Call = Offer & {
  phase: Phase;
  since: number;
  berth: Berth | null;
  roadstead: number | null;
  moved: number;
  work: number;
  costBasis: number;
};

export type Ledger = {
  imports: number;
  exports: number;
  construction: number;
  margin: number;
  importCount: number;
  exportCount: number;
  seafoodSales: number;
  profitable: boolean;
};

export type Harbor = {
  stage: Stage;
  regionalSeen: boolean;
  grandSeen: boolean;
  tick: number;
  seed: number;
  cash: number;
  reputation: number;
  stock: Record<Cargo, number>;
  costs: Record<Cargo, number>;
  built: Record<Project, boolean>;
  revisions: number[];
  calls: Call[];
  lastServed: string | null;
  completed: number;
  exported: Record<Cargo, number>;
  fleetDone: Record<ShipClass, number>;
  oceanGrain: number;
  oceanMargin: number;
  ledger: Ledger;
  entries: { tick: number; text: string; change: number }[];
  milestoneSeen: boolean;
};

export const value = (offer: Offer) => offer.quantity * offer.price;
export const signedMoney = (amount: number) => amount < 0 ? "−" + Math.abs(amount) + "c" : "+" + amount + "c";
