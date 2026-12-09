import { build, charterReady, milestoneSeen, moveUnit, projectIssue, record, settle } from "./economy";
import { offerAt, offerIssue } from "./market";
import { berthOpen, berths, callLimit, classes, compatibleBerths, goods, stageNames, type Berth, type Call, type Harbor, type Phase, type Project } from "./model";

export type Order =
  | { type: "accept" | "decline"; route: number; id: string }
  | { type: "schedule" | "cancel" | "unassign"; id: string }
  | { type: "assign"; id: string; berth: Berth }
  | { type: "build"; project: Project }
  | { type: "acknowledge" | "expand" | "scheduleAll" };

export const DOCK_TICKS = 22;
export const DEPART_TICKS = 25;
const SCHEDULE_TICKS = 12;
export const workNeeded = (call: Call) => classes[call.ship].effort * goods[call.cargo].effort;

function phase(call: Call, state: Phase, tick: number) {
  call.phase = state;
  call.since = tick;
}

export function berthIssue(harbor: Harbor, call: Call, berth: Berth) {
  if (!berths[berth] || !berthOpen(harbor, berth)) return `Berth ${berth} is under development.`;
  if (berth < classes[call.ship].berth) {
    return { 1: "This ship needs a coastal berth.", 2: "This ship needs deep water.", 3: "This ship needs the heavy-freight quay.", 4: "This ship needs the ocean terminal." }[classes[call.ship].berth];
  }
  if (harbor.calls.some((other) => other.berth === berth && other.phase !== "completed")) return `Berth ${berth} is occupied.`;
  return "";
}

function schedule(harbor: Harbor, call: Call) {
  const slot = Array.from({ length: callLimit(harbor) }, (_, index) => index)
    .find((index) => harbor.calls.every(({ roadstead, phase }) => phase === "completed" || roadstead !== index));
  if (slot === undefined) return false;
  call.roadstead = slot;
  phase(call, "scheduled", harbor.tick);
  return true;
}

function recognizeCharter(harbor: Harbor) {
  if (harbor.stage === 1) harbor.milestoneSeen = true;
  if (harbor.stage === 2) harbor.regionalSeen = true;
  if (harbor.stage === 3) harbor.grandSeen = true;
}

export function order(harbor: Harbor, action: Order): { harbor: Harbor; issue?: string } {
  function denied(issue: string) { return { harbor, issue }; }
  const next = structuredClone(harbor);
  switch (action.type) {
    case "accept":
    case "decline": {
      const offer = offerAt(next, action.route);
      if (!offer || offer.id !== action.id) return denied("That offer has changed.");
      if (action.type === "accept") {
        const reason = offerIssue(next, offer);
        if (reason) return denied(reason);
        next.calls.push({ ...offer, berth: null, roadstead: null, since: next.tick, phase: "accepted", moved: 0, work: 0, costBasis: 0 });
        record(next, `${offer.title} booked. Schedule its ship in Fleet.`);
      }
      next.revisions[action.route]++;
      break;
    }
    case "schedule":
    case "cancel": {
      const call = next.calls.find(({ id }) => id === action.id);
      if (call?.phase !== "accepted") return denied("Only a booked call can be released or scheduled.");
      if (action.type === "cancel") {
        next.calls = next.calls.filter(({ id }) => id !== action.id);
        record(next, `${call.title} released. Reservations returned.`);
      } else if (!schedule(next, call)) return denied("The roadstead is full.");
      break;
    }
    case "scheduleAll": {
      if (!next.calls.filter((call) => call.phase === "accepted").every((call) => schedule(next, call))) {
        return denied("The roadstead is full.");
      }
      break;
    }
    case "unassign": {
      const call = next.calls.find(({ id }) => id === action.id);
      if (!call || call.berth === null || !["scheduled", "approaching"].includes(call.phase)) return denied("Release the berth before docking begins.");
      call.berth = null;
      break;
    }
    case "assign": {
      const call = next.calls.find(({ id }) => id === action.id);
      if (!call || call.berth !== null || !["scheduled", "approaching", "waiting"].includes(call.phase)) return denied("Schedule an unassigned ship first.");
      const reason = berthIssue(next, call, action.berth);
      if (reason) return denied(reason);
      call.berth = action.berth;
      if (call.phase === "waiting") phase(call, "docking", next.tick);
      break;
    }
    case "build": {
      const reason = projectIssue(next, action.project);
      if (reason) return denied(reason);
      build(next, action.project);
      break;
    }
    case "acknowledge":
      if (!charterReady(next)) return denied("The harbor charter is still in progress.");
      recognizeCharter(next);
      break;
    case "expand":
      if (next.stage === 3 || (!milestoneSeen(next) && !charterReady(next))) return denied("Complete the current charter first.");
      recognizeCharter(next);
      next.stage = next.stage === 1 ? 2 : 3;
      record(next, `${stageNames[next.stage]} district opened.`);
      break;
  }
  return { harbor: next };
}

export function advance(harbor: Harbor): Harbor {
  const next = structuredClone(harbor);
  next.tick++;
  // Available crews rotate through distinct ready ships in register order.
  const ready = next.calls.filter(({ phase }) => phase === "handling");
  const last = ready.findIndex(({ id }) => id === next.lastServed);
  const crews = next.built.rail ? 3 : next.built.gantry ? 2 : 1;
  for (let position = 0; position < Math.min(crews, ready.length); position++) {
    const call = ready[(last + 1 + position) % ready.length];
    next.lastServed = call.id;
    const effort = (next.built.handling ? 2 : 1) + (call.berth === 4 ? 2 : 0) +
      (next.built.rail && call.berth! >= 3 ? 3 : 0);
    call.work += effort;
    const needed = workNeeded(call);
    while (call.work >= needed && call.moved < call.quantity) {
      call.work -= needed;
      moveUnit(next, call);
    }
    if (call.moved === call.quantity) {
      call.work = 0;
      settle(next, call);
      phase(call, "departing", next.tick);
      next.lastServed = null;
    }
  }

  for (const call of next.calls) {
    const age = next.tick - call.since;
    if (call.phase === "scheduled" && age >= SCHEDULE_TICKS) phase(call, "approaching", next.tick);
    else if (call.phase === "approaching" && age >= classes[call.ship].travel) phase(call, call.berth ? "docking" : "waiting", next.tick);
    else if (call.phase === "docking" && age >= DOCK_TICKS) phase(call, "handling", next.tick);
    else if (call.phase === "departing" && age >= DEPART_TICKS) {
      phase(call, "completed", next.tick);
      next.completed++;
      next.fleetDone[call.ship]++;
      record(next, `${call.title} cleared berth ${call.berth}.`);
    }
  }
  next.calls = next.calls.filter((call) => call.phase !== "completed" || next.tick === call.since);
  return next;
}

export function shipStatus(harbor: Harbor, call: Call) {
  switch (call.phase) {
    case "accepted": return "Booked · ready to schedule";
    case "scheduled": return call.berth ? "Scheduled · berth reserved" : "Scheduled · choose a berth";
    case "approaching": return call.berth ? `Approaching berth ${call.berth}` : "Approaching the roadstead";
    case "waiting": {
      return compatibleBerths(harbor, call.ship).some((berth) => !berthIssue(harbor, call, berth))
        ? "Waiting for you to assign a berth" : "Waiting for a compatible berth to clear";
    }
    case "docking": return `Docking at berth ${call.berth}`;
    case "handling": return `${call.direction === "import" ? "Unloading" : "Loading"} · ${call.moved}/${call.quantity} crates`;
    case "departing": return "Departing · contract settled";
    case "completed": return "Completed";
  }
}
