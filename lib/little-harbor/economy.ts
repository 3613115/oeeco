import { cargoTypes, emptyCounts, goods, OPENING_CASH, OPERATING_FLOAT, projects, projectTypes, REPUTATION_GOAL, shipTypes, type Call, type Harbor, type Project, value } from "./model";
import { availableCash, MARKET_ROUTES } from "./market";

export function newHarbor(seed = 0x1a4b0c) : Harbor {
  return {
    stage: 1, regionalSeen: false, grandSeen: false,
    tick: 0, seed, cash: OPENING_CASH, reputation: 0,
    stock: { ...emptyCounts(cargoTypes), timber: 6, grain: 4 },
    costs: { ...emptyCounts(cargoTypes), timber: 42, grain: 16 },
    built: Object.fromEntries(projectTypes.map((project) => [project, false])) as Harbor["built"],
    revisions: Array<number>(MARKET_ROUTES).fill(0),
    calls: [], lastServed: null, completed: 0,
    exported: emptyCounts(cargoTypes), fleetDone: emptyCounts(shipTypes), oceanGrain: 0, oceanMargin: 0,
    ledger: { imports: 0, exports: 0, construction: 0, margin: 0, importCount: 0, exportCount: 0, seafoodSales: 0, profitable: false },
    entries: [], milestoneSeen: false,
  };
}

export function record(harbor: Harbor, text: string, change = 0) {
  harbor.entries = [{ tick: harbor.tick, text, change }, ...harbor.entries].slice(0, 12);
}

export function projectIssue(harbor: Harbor, project: Project) {
  if (harbor.built[project]) return "In operation";
  if (projects[project].stage > harbor.stage) return "Open its harbor district first.";
  if (project === "berth" && !harbor.built.warehouse) return "Expand the warehouse first.";
  if (project === "cold" && harbor.reputation < 4) return "Requires 4 reputation.";
  if (project === "office" && harbor.reputation < 6) return "Requires 6 reputation.";
  if ((project === "regionalPier" || project === "regionalStore") && !harbor.built.yard) return "Open the freight yard first.";
  const prerequisite = specialPrerequisite(harbor, project);
  if (prerequisite) return prerequisite;
  const short = projects[project].cost + OPERATING_FLOAT - availableCash(harbor);
  if (short > 0) return `Need ${short}c more with the ${OPERATING_FLOAT}c operating float.`;
  return "";
}

function specialPrerequisite(harbor: Harbor, project: Project) {
  if (project === "gantry" && !harbor.built.regionalPier) return "Build the third berth first.";
  if ((project === "rail" || project === "bonded") && !harbor.built.oceanPier) return "Open the ocean terminal first.";
  if (project === "authority" && !harbor.built.bonded) return "Build bonded warehouses first.";
  if (project === "authority" && harbor.reputation < 44) return "Requires 44 reputation.";
  return "";
}

export function build(harbor: Harbor, project: Project) {
  const { name, cost } = projects[project];
  harbor.cash -= cost;
  harbor.ledger.construction += cost;
  harbor.built[project] = true;
  record(harbor, `${name} opened.`, -cost);
}

export function moveUnit(harbor: Harbor, call: Call) {
  const { cargo, direction, price } = call;
  if (direction === "import") {
    harbor.stock[cargo]++;
    harbor.costs[cargo] += price;
  } else {
    const basis = Math.floor(harbor.costs[cargo] / harbor.stock[cargo]);
    harbor.stock[cargo]--;
    harbor.costs[cargo] -= basis;
    call.costBasis += basis;
  }
  call.moved++;
}

export function settle(harbor: Harbor, call: Call) {
  const money = value(call);
  if (call.direction === "import") {
    harbor.cash -= money;
    harbor.ledger.imports += money;
    harbor.ledger.importCount++;
  } else {
    harbor.cash += money;
    harbor.ledger.exports += money;
    harbor.ledger.exportCount++;
    harbor.ledger.margin += money - call.costBasis;
    harbor.ledger.profitable ||= harbor.ledger.margin > 0;
    harbor.exported[call.cargo] += call.quantity;
    if (call.ship === "ocean") {
      harbor.oceanMargin += money - call.costBasis;
      if (call.cargo === "grain") harbor.oceanGrain += call.quantity;
    }
    if (call.cargo === "seafood") harbor.ledger.seafoodSales++;
  }
  harbor.reputation += call.reputation;
  record(harbor, `${call.title} settled · ${call.quantity} ${goods[call.cargo].name.toLowerCase()} · +${call.reputation} rep`,
    call.direction === "import" ? -money : money);
}

export function cedarObjectives(harbor: Harbor) {
  return [
    { name: "Complete an import", done: harbor.ledger.importCount > 0, hint: "Buy a cargo in Trade, then schedule its ship in Fleet." },
    { name: "Complete an export", done: harbor.ledger.exportCount > 0, hint: "Sell available stock to bring cash into the harbor." },
    { name: "Earn a trading profit", done: harbor.ledger.profitable, hint: "Compare sale rates with the cost of your stock in Stores." },
    { name: "Expand the warehouse", done: harbor.built.warehouse, hint: "Use the Works tab to open 20 more dry spaces." },
    { name: "Open the second berth", done: harbor.built.berth, hint: "Expand the warehouse, then build the deep-water berth." },
    { name: "See six ships off", done: harbor.completed >= 6, hint: "Ships count once they finish departing." },
    { name: "Sell your first seafood", done: harbor.ledger.seafoodSales > 0, hint: "Build cold storage at 4 reputation, then import and export seafood." },
    { name: `Reach ${REPUTATION_GOAL} reputation`, done: harbor.reputation >= REPUTATION_GOAL, hint: "Fulfill advertised contracts for bigger reputation gains." },
  ];
}

export function regionalObjectives(harbor: Harbor) {
  return [
    { name: "Open the freight yard", done: harbor.built.yard, hint: "Reinforce the yard to store stone and metal components." },
    { name: "Ship textiles", done: harbor.exported.textiles > 0, hint: "The Weavers’ Channel sells small, low-cost textile lots." },
    { name: "Ship metal components", done: harbor.exported.metal > 0, hint: "Move fabricated parts through the freight yard and sell to Shipwrights’ Reach." },
    { name: "Commission the third berth", done: harbor.built.regionalPier, hint: "Extend the freight yard with a heavy-freight berth." },
    { name: "Ship a stone order", done: harbor.exported.stone > 0, hint: "Use Berth 3 for the stone freighters serving Granite Banks and Breakwater Works." },
    { name: "See off a regional freighter", done: harbor.fleetDone.freighter > 0, hint: "Schedule a regional freighter and assign the heavy-freight quay." },
    { name: "Run two cargo crews", done: harbor.built.gantry, hint: "Install the regional gantry to work two berths per tick." },
    { name: "Reach 34 reputation", done: harbor.reputation >= 34, hint: "Deliver regional cargo to build a reputation beyond the bay." },
  ];
}

export function objectives(harbor: Harbor) {
  if (harbor.stage === 1) return cedarObjectives(harbor);
  return harbor.stage === 2 ? regionalObjectives(harbor) : grandObjectives(harbor);
}

export function grandObjectives(harbor: Harbor) {
  return [
    { name: "Open the ocean terminal", done: harbor.built.oceanPier, hint: "Build Berth 4 for ocean merchants." },
    { name: "Build bonded warehouses", done: harbor.built.bonded, hint: "Provide secure yard space for the Meridian Foundry shipment." },
    { name: "Certify ocean exports", done: harbor.built.authority, hint: "Open the Port authority once bonded storage and 44 reputation are in place." },
    { name: "Deliver ocean machinery", done: harbor.exported.machinery >= 24 && harbor.fleetDone.ocean >= 2,
      hint: "Import a full machinery consignment from Meridian Foundry and ship it to Bluewater Consortium." },
    { name: "Connect the rail interchange", done: harbor.built.rail, hint: "Rail adds a third crew and opens the 40-crate grain routes." },
    { name: "Ship a bulk grain order", done: harbor.oceanGrain >= 40, hint: "Clear 40 dry spaces for Biscay Roads. Send the grain to Transoceanic Exchange." },
    { name: "Earn 500c on ocean trade", done: harbor.oceanMargin >= 500, hint: "Compare ocean sales with landed inventory cost in the Ledger." },
    { name: "Reach 60 reputation", done: harbor.reputation >= 60, hint: "Trade long-distance cargo to establish the reputation of the port." },
  ];
}

export function milestoneSeen(harbor: Harbor) {
  if (harbor.stage === 1) return harbor.milestoneSeen;
  return harbor.stage === 2 ? harbor.regionalSeen : harbor.grandSeen;
}

export function charterReady(harbor: Harbor) {
  return !harbor.calls.some(({ phase }) => phase === "departing") && objectives(harbor).every(({ done }) => done);
}
