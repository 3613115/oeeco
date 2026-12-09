"use client";

import { gameStarted } from "@/lib/game-history";

import { Anchor, ArrowDownLeft, ArrowUpRight, Boxes, Check, ChevronRight, CircleDollarSign, ClipboardList,
  Clock3, Compass, Fish, Hammer, Layers, Menu, Mountain, Package, Pause, Play, Ship, Star, Volume2, VolumeX, Wheat, X } from "lucide-react";
import { Fragment, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { charterReady, milestoneSeen, newHarbor, objectives, projectIssue } from "@/lib/little-harbor/economy";
import { availableCash, market, offerIssue, reservedStock, routeStage, storage, storageNames } from "@/lib/little-harbor/market";
import { berthNumbers, berthOpen, berths, cargoTypes, classes, compatibleBerths, goods, projects, projectTypes, signedMoney, stageNames, stageRoles, TICK_MS, value, type Harbor, type Storage } from "@/lib/little-harbor/model";
import { decodeSave, encodeSave, LEGACY_SAVE_KEY, REGIONAL_SAVE_KEY, SAVE_KEY, SOUND_KEY } from "@/lib/little-harbor/save";
import { advance, berthIssue, order, shipStatus, type Order } from "@/lib/little-harbor/simulation";
import { HarborSound } from "@/lib/little-harbor/sound";
import { HarborScene } from "./HarborScene";
import styles from "./harbor.module.css";

const tabs = [
  { id: "trade", label: "Trade", Icon: ClipboardList },
  { id: "fleet", label: "Fleet", Icon: Ship },
  { id: "works", label: "Works", Icon: Hammer },
  { id: "stores", label: "Stores", Icon: Boxes },
  { id: "ledger", label: "Ledger", Icon: CircleDollarSign },
] as const;
type Tab = typeof tabs[number]["id"];
const cargoIcons = { timber: Boxes, grain: Wheat, seafood: Fish, stone: Mountain, textiles: Layers, metal: Boxes, machinery: Package };
const storageStage = { dry: 1, cold: 1, yard: 2, bonded: 3 };
const coins = (amount: number) => `${amount.toLocaleString("en-US")}c`;
const day = (tick: number) => 1 + Math.floor(tick / 480);

function Modal({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current;
    if (node && !node.open) node.showModal();
    return () => node?.close();
  }, []);
  return <dialog ref={dialog} className={styles.dialog} aria-labelledby="harbor-dialog-title" onCancel={(event) => { event.preventDefault(); close(); }}>
    <button className={styles.close} onClick={close} aria-label="Close dialog"><X size={20} /></button>
    <h2 id="harbor-dialog-title">{title}</h2>
    {children}
  </dialog>;
}

function SoundControls({ enabled, volume, change }: {
  enabled: boolean; volume: number; change: (enabled: boolean, volume: number) => void;
}) {
  const Icon = enabled ? Volume2 : VolumeX;
  return <div className={styles.soundControls}>
    <button type="button" className={styles.quiet} aria-pressed={enabled} onClick={() => change(!enabled, volume)}>
      <Icon size={18} aria-hidden="true" /> Sound {enabled ? "on" : "off"}
    </button>
    <label>Volume <input aria-label="Sound volume" type="range" value={volume} min="0" max="100"
      onChange={(event) => change(enabled, +event.target.value)} /></label>
  </div>;
}

function OfficePanel({ harbor, tab, onOrder, openFleet }: {
  harbor: Harbor; tab: Tab; onOrder: (action: Order) => boolean; openFleet: () => void;
}) {
  const [marketFilter, setMarketFilter] = useState("all");
  if (tab === "trade") {
    const offers = market(harbor).toSorted((a, b) => routeStage(b.route) - routeStage(a.route));
    return <>
      <div className={styles.panelHeading}><h2>Trade board</h2><p>Book cargo, then schedule its ship in Fleet.</p>
        {harbor.stage > 1 && <label className={styles.filter}>Trade district
          <select aria-label="Trade district" value={marketFilter} onChange={(event) => setMarketFilter(event.target.value)}>
            <option value="all">All trade districts</option>
            {Object.entries(stageNames).filter(([stage]) => Number(stage) <= harbor.stage)
              .map(([stage, name]) => <option key={stage} value={stage}>{name}</option>)}
          </select>
        </label>}
      </div>
      <div className={styles.cards}>
        {offers.filter(({ route }) => route !== 8 && route !== 9 &&
          (marketFilter === "all" || Number(marketFilter) === routeStage(route))).map(card)}
        <details className={styles.localTrade} open={availableCash(harbor) < 30 ? true : undefined}>
          <summary>Local trade <ChevronRight size={16} aria-hidden="true" /></summary>
          <p>Small fishing boats offer quick, low-cost trades and a way to raise cash.</p>
          {offers.filter(({ route }) => route === 8 || route === 9).map(card)}
        </details>
      </div>
    </>;
    function card(offer: ReturnType<typeof market>[number]) {
      const issue = offerIssue(harbor, offer);
      const CargoIcon = cargoIcons[offer.cargo];
      const DirectionIcon = offer.direction === "import" ? ArrowDownLeft : ArrowUpRight;
      return <article className={styles.card} key={offer.route} data-route={offer.route}>
        <div className={styles.cardTop}>
          <span className={styles.cargoIcon} data-cargo={offer.cargo}><CargoIcon size={20} aria-hidden="true" /></span>
          <div><p className={styles.tradeDirection}><DirectionIcon size={13} aria-hidden="true" /> {offer.direction} · {offer.title}</p>
            <h3>{offer.quantity} {goods[offer.cargo].name.toLowerCase()}</h3></div>
          <strong data-direction={offer.direction}>{offer.direction === "import" ? "−" : "+"}{coins(value(offer))}</strong>
        </div>
        <p className={styles.cardMeta}>{classes[offer.ship].name} · {coins(offer.price)}/crate · +{offer.reputation} rep</p>
        {issue && <p className={styles.issue} id={`offer-${offer.route}-issue`}>{issue}</p>}
        <div className={styles.cardActions}>
          <button className={styles.primary} disabled={!!issue} aria-label={`Accept ${offer.title}`}
            aria-describedby={issue ? `offer-${offer.route}-issue` : undefined}
            onClick={() => { if (onOrder({ type: "accept", route: offer.route, id: offer.id })) openFleet(); }}>Accept</button>
          <button className={styles.quiet} aria-label={`Decline ${offer.title}`}
            onClick={() => onOrder({ type: "decline", route: offer.route, id: offer.id })}>Decline</button>
        </div>
      </article>;
    }
  }

  if (tab === "fleet") return <>
    <div className={styles.panelHeading}><h2>Ship register</h2><p>Schedule booked ships and assign compatible berths.</p>
      {harbor.stage > 1 && harbor.calls.filter(({ phase }) => phase === "accepted").length > 1 &&
        <button className={styles.quiet} onClick={() => onOrder({ type: "scheduleAll" })}>Schedule booked ships</button>}
    </div>
    <div className={styles.berthList}>
      {berthNumbers.filter((berth) => berths[berth].stage <= harbor.stage).map((berth) => <div key={berth}>
        <strong>Berth {berth}</strong><small>{!berthOpen(harbor, berth) ? "Unbuilt" :
          harbor.calls.find((call) => call.berth === berth && call.phase !== "completed")?.title ?? `Free · ${berths[berth].name.toLowerCase()}`}</small>
      </div>)}
    </div>
    <div className={styles.cards}>
      {harbor.calls.length === 0 && <p className={styles.empty}>The roadstead is clear. Accept a trade to book a ship.</p>}
      {harbor.calls.map((call) => {
        const assignable = call.berth === null && ["scheduled", "approaching", "waiting"].includes(call.phase);
        const berthOptions = compatibleBerths(harbor, call.ship);
        return <article className={styles.card} key={call.id} data-call={call.id} data-phase={call.phase}>
          <div className={styles.cardTop}>
            <span className={styles.cargoIcon}><Ship size={20} aria-hidden="true" /></span>
            <div><p className={styles.tradeDirection}>{classes[call.ship].name}</p><h3>{call.title}</h3></div>
          </div>
          <p className={styles.cardMeta}>{call.direction === "import" ? "Import" : "Export"} · {call.quantity} {goods[call.cargo].name.toLowerCase()}</p>
          <p className={styles.shipStatus}>{shipStatus(harbor, call)}</p>
          {call.phase === "handling" && <progress max={call.quantity} value={call.moved} aria-label={`${call.title} cargo moved`} />}
          {call.phase === "accepted" && <div className={styles.cardActions}>
            <button className={styles.primary} onClick={() => onOrder({ type: "schedule", id: call.id })}>Schedule</button>
            <button className={styles.quiet} onClick={() => onOrder({ type: "cancel", id: call.id })}>Release booking</button>
          </div>}
          {assignable && <div className={styles.cardActions}>{berthOptions.map((berth) => {
            const issue = berthIssue(harbor, call, berth);
            return <button key={berth} className={styles.primary} disabled={!!issue} title={issue || undefined}
              onClick={() => onOrder({ type: "assign", id: call.id, berth })}>
              {issue ? `Berth ${berth} busy` : `Assign berth ${berth}`}
            </button>;
          })}</div>}
          {harbor.stage > 1 && call.berth !== null && ["scheduled", "approaching"].includes(call.phase) &&
            <div className={styles.cardActions}><button className={styles.quiet}
              onClick={() => onOrder({ type: "unassign", id: call.id })}>Release berth</button></div>}
        </article>;
      })}
    </div>
  </>;

  if (tab === "works") return <>
    <div className={styles.panelHeading}><h2>Harbor works</h2><p>Fixed sites keep the quay clear. Keep 12c available for essential supply.</p></div>
    <div className={styles.cards}>{projectTypes.filter((project) => projects[project].stage <= harbor.stage)
      .toSorted((a, b) => projects[b].stage - projects[a].stage).map((project) => {
      const spec = projects[project];
      const issue = projectIssue(harbor, project);
      return <article className={styles.card} key={project} data-project={project}>
        <div className={styles.cardTop}><span className={styles.cargoIcon}><Hammer size={18} aria-hidden="true" /></span>
          <h3>{spec.name}</h3><strong>{coins(spec.cost)}</strong></div>
        <p className={styles.cardMeta}>{spec.benefit}</p>
        {harbor.built[project] ? <p className={styles.shipStatus}><Check size={15} /> In operation</p> : <>
          {issue && <p className={styles.issue}>{issue}</p>}
          <div className={styles.cardActions}><button className={styles.primary} disabled={!!issue}
            aria-label={`Build ${spec.name}`} onClick={() => onOrder({ type: "build", project })}>Build</button></div>
        </>}
      </article>;
    })}</div>
  </>;

  if (tab === "stores") return <>
    <div className={styles.panelHeading}><h2>Harbor stores</h2><p>Incoming cargo holds storage space. Outbound stock is reserved for its buyer.</p></div>
    <div className={styles.cards}>
      {(Object.keys(storageNames) as Storage[]).filter((kind) => storageStage[kind] <= harbor.stage).map((kind) => {
        const capacity = storage(harbor, kind);
        return <article className={styles.card} key={kind}>
          <div className={styles.cardTop}><h3>{storageNames[kind]}</h3>
            <strong>{capacity.capacity ? `${capacity.free} free` : "Unbuilt"}</strong></div>
          <p className={styles.cardMeta}>{capacity.used} stored · {capacity.inbound} inbound · {capacity.capacity} spaces</p>
          <div className={styles.storageBar} aria-hidden="true">
            <span style={{ width: `${100 * capacity.used / (capacity.capacity || 1)}%` }} />
            <span style={{ width: `${100 * capacity.inbound / (capacity.capacity || 1)}%` }} />
          </div>
          {cargoTypes.filter((cargo) => goods[cargo].storage === kind && (harbor.stage > 1 || cargo !== "textiles")).map((cargo) => {
            const Icon = cargoIcons[cargo];
            const count = harbor.stock[cargo];
            const reserved = reservedStock(harbor, cargo);
            return <div className={styles.stock} key={cargo} data-cargo-stock={cargo}>
              <Icon size={20} aria-hidden="true" /><div><strong>{goods[cargo].name}</strong><small>{goods[cargo].note}</small>
              <small>{count - reserved} available · {reserved} reserved{count > 0 && ` · ${(harbor.costs[cargo] / count).toFixed(1)}c avg.`}</small></div>
            </div>;
          })}
        </article>;
      })}
    </div>
  </>;

  const moneyRows = [
    ["Cash balance", coins(harbor.cash)], ["Reserved for imports", coins(harbor.cash - availableCash(harbor))],
    ["Cash available", coins(availableCash(harbor))], ["Import payments", coins(harbor.ledger.imports)],
    ["Export receipts", coins(harbor.ledger.exports)], ["Building expenses", coins(harbor.ledger.construction)],
    ["Realized trading profit", signedMoney(harbor.ledger.margin)],
  ];
  if (harbor.stage === 3) moneyRows.push(["Of which ocean trade", signedMoney(harbor.oceanMargin)]);
  return <>
    <div className={styles.panelHeading}><h2>Harbor ledger</h2><p>Trades settle after the last crate moves. Profit accounts for the cost of sold stock.</p></div>
    <dl className={styles.moneyList}>
      {moneyRows.map(([label, money]) => <Fragment key={label}><dt>{label}</dt><dd>{money}</dd></Fragment>)}
    </dl>
    <h3 className={styles.logTitle}>Recent activity</h3>
    {harbor.entries.length === 0 ? <p className={styles.empty}>Settlements and construction will appear here.</p> :
      <ol className={styles.log}>{harbor.entries.map((entry, index) =>
        <li key={`${entry.tick}-${index}`}><small>Day {day(entry.tick)}</small>{entry.text}
          {entry.change !== 0 && <strong>{signedMoney(entry.change)}</strong>}</li>)}</ol>}
  </>;
}

export function LittleHarbor({ embedded = false }: { embedded?: boolean }) {
  const root = useRef<HTMLElement>(null);
  const attachRoot = useCallback((element: HTMLElement | null) => { root.current = element; }, []);
  const [harbor, setHarbor] = useState(newHarbor);
  const state = useRef(harbor);
  const clock = useRef(0);
  const [view, setView] = useState<"menu" | "game">("menu");
  const [tab, setTab] = useState<Tab>("trade");
  const [speed, setSpeed] = useState<0 | 1 | 2>(1);
  const [overlay, setOverlay] = useState<"pause" | "new" | null>(null);
  const [saved, setSaved] = useState<Harbor | null>(null);
  const [ready, setReady] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [damaged, setDamaged] = useState(false);
  const [notice, setNotice] = useState("");
  const [sound, setSound] = useState(false);
  const [volume, setVolume] = useState(44);
  const audio = useRef<HarborSound | null>(null);
  const [focusFleet, setFocusFleet] = useState(false);
  const office = useRef<HTMLElement>(null);
  const [objectiveAnchor, setObjectiveAnchor] = useState(false);
  const objectiveList = useRef<HTMLElement>(null);

  const steps = objectives(harbor);
  const finished = steps.filter(({ done }) => done).length;
  const milestone = view === "game" && !milestoneSeen(harbor) && charterReady(harbor);
  const stopped = view === "menu" || overlay !== null || milestone || speed === 0;

  useEffect(() => {
    try {
      const current = localStorage.getItem(SAVE_KEY);
      const campaign = decodeSave(current);
      setSaved(campaign ?? decodeSave(localStorage.getItem(REGIONAL_SAVE_KEY)) ?? decodeSave(localStorage.getItem(LEGACY_SAVE_KEY)));
      setDamaged(current !== null && campaign === null);
      const preference = JSON.parse(localStorage.getItem(SOUND_KEY) ?? "{}");
      if (typeof preference?.enabled === "boolean") setSound(preference.enabled);
      if (Number.isFinite(preference?.volume)) setVolume(Math.min(100, Math.max(0, preference.volume)));
    } catch {
      setSaveFailed(true);
    }
    setReady(true);
    return () => { audio.current?.close(); audio.current = null; };
  }, []);

  useEffect(() => {
    audio.current?.quiet(stopped);
    if (milestone) audio.current?.play("milestone");
  }, [stopped, milestone]);

  useEffect(() => {
    if (focusFleet) {
      office.current?.focus({ preventScroll: true });
      setFocusFleet(false);
    }
  }, [focusFleet]);

  useEffect(() => {
    if (objectiveAnchor) {
      objectiveList.current?.focus({ preventScroll: true });
      objectiveList.current?.scrollIntoView({ block: "nearest", behavior: "instant" });
      setObjectiveAnchor(false);
    }
  }, [objectiveAnchor]);

  useEffect(() => {
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || view !== "game" || overlay || milestone) return;
      if (embedded && !root.current?.contains(document.activeElement)) return;
      event.preventDefault();
      setOverlay("pause");
    };
    window.addEventListener("keydown", escape, true);
    return () => window.removeEventListener("keydown", escape, true);
  }, [embedded, milestone, overlay, view]);

  useEffect(() => {
    if (stopped) return;
    let last = performance.now();
    let remaining = 0;
    const reset = () => { last = performance.now(); remaining = 0; clock.current = state.current.tick; };
    document.addEventListener("visibilitychange", reset);
    const timer = window.setInterval(() => {
      const now = performance.now();
      const elapsed = now - last;
      last = now;
      if (document.hidden) return;
      remaining += elapsed * speed;
      const before = state.current;
      let after = before;
      while (remaining >= TICK_MS) {
        remaining -= TICK_MS;
        after = advance(after);
        if (!milestoneSeen(after) && charterReady(after)) break;
      }
      if (before !== after) {
        if (after.ledger.importCount + after.ledger.exportCount > before.ledger.importCount + before.ledger.exportCount) audio.current?.play("contract");
        else if (after.calls.some((call) => call.phase === "docking" && before.calls.find(({ id }) => id === call.id)?.phase !== "docking")) audio.current?.play("arrive");
        else if (after.calls.some((call) => call.moved > (before.calls.find(({ id }) => id === call.id)?.moved ?? 0) && call.moved % 3 === 1)) audio.current?.play("cargo");
        state.current = after;
        setHarbor(after);
        try { localStorage.setItem(SAVE_KEY, encodeSave(after)); }
        catch { setSaveFailed(true); }
      }
      clock.current = after.tick + Math.min(1, remaining / TICK_MS);
    }, 32);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", reset); };
  }, [speed, stopped]);

  function publish(next: Harbor) {
    state.current = next;
    setHarbor(next);
    try { localStorage.setItem(SAVE_KEY, encodeSave(next)); setSaveFailed(false); }
    catch { setSaveFailed(true); }
  }

  function changeSound(enabled: boolean, amount: number) {
    setSound(enabled);
    setVolume(amount);
    if (enabled) {
      audio.current ??= new HarborSound();
      audio.current.enable(amount / 100);
      audio.current.quiet(stopped);
    } else audio.current?.volume(0);
    try { localStorage.setItem(SOUND_KEY, JSON.stringify({ enabled, volume: amount })); } catch {}
  }

  function focusPlayer() {
    if (embedded) {
      root.current?.focus({ preventScroll: true });
      root.current?.scrollIntoView({ block: "start", behavior: "instant" });
    } else window.scrollTo({ top: 0, behavior: "instant" });
  }

  function start(next: Harbor) {
    clock.current = next.tick;
    publish(next);
    setSaved(next);
    setDamaged(false);
    setTab("trade");
    setSpeed(1);
    setOverlay(null);
    setNotice("");
    setView("game");
    gameStarted("little-harbor");
    if (sound) {
      audio.current ??= new HarborSound();
      audio.current.enable(volume / 100);
      audio.current.quiet(false);
    }
    focusPlayer();
  }

  function execute(action: Order) {
    const result = order(state.current, action);
    if (result.issue) {
      setNotice(result.issue);
      return false;
    }
    publish(result.harbor);
    if (action.type === "expand") setTab("trade");
    setNotice(result.harbor.entries[0] !== undefined && ["accept", "cancel", "build"].includes(action.type) ? result.harbor.entries[0].text : "");
    if (action.type === "build") audio.current?.play("build");
    return true;
  }

  function menu() {
    setSaved(state.current);
    setOverlay(null);
    setView("menu");
    focusPlayer();
  }

  function openFleet() {
    setTab("fleet");
    setFocusFleet(true);
  }

  const settings = <SoundControls enabled={sound} volume={volume} change={changeSound} />;
  const active = harbor.calls.filter(({ phase }) => phase !== "accepted" && phase !== "completed").length;
  const waiting = harbor.calls.filter(({ phase }) => phase === "waiting").length;
  const pending = steps.find(({ done }) => !done);

  const canExpand = harbor.stage < 3 && (milestoneSeen(harbor) || charterReady(harbor));
  const nextDistrict = harbor.stage === 1 ? stageNames[2] : stageNames[3];
  const charterTitles = { 1: "The harbor charter", 2: "Regional charter", 3: "Grand Harbor charter" };
  const milestoneTitles = { 1: "The charter is fulfilled", 2: "Regional charter fulfilled", 3: "Grand Harbor is complete" };
  const milestoneCopy = {
    1: "Cedar Bay has made its first seafood sale. Open the neighboring district to trade textiles, stone, and metal.",
    2: "Trading Harbor serves regional freighters and operates two crews. Extend the quay to open ocean trade.",
    3: "The ocean terminal is shipping grain and machinery across the sea. Free play keeps this harbor, its contracts, and all remaining construction sites open.",
  };

  const Root = embedded ? "div" : "main";
  const GameHeading = embedded ? "h2" : "h1";

  return <Root ref={attachRoot} className={styles.root} tabIndex={embedded ? -1 : undefined}
    data-little-harbor data-embedded={embedded || undefined} data-view={view} data-stage={harbor.stage}>
    <div className={styles.shell}>
      <header className={styles.masthead}>
        <div className={styles.wordmark}><span><Anchor size={22} aria-hidden="true" /></span><strong>Little Harbor</strong></div>
        <p className={styles.mastheadText}>An OEECO original</p>
        {view === "game" && <button className={styles.quiet} onClick={() => setOverlay("pause")}><Menu size={18} aria-hidden="true" /> Menu</button>}
      </header>

      {view === "menu" ? <section className={styles.hero} aria-labelledby="harbor-title">
        <div className={styles.heroCopy}>
          <p className={styles.kicker}>Cozy harbor management</p>
          <GameHeading className={styles.gameTitle} id="harbor-title">Little<br /> Harbor<span>.</span></GameHeading>
          <p className={styles.tagline}>Small Port. Big Dreams.</p>
          <p className={styles.intro}>A quiet quay, a few crates, and a whole coast to trade with. Take the harbor from its first shipment to a thriving port.</p>
          <div className={styles.menuActions}>
            {saved && <button className={styles.primary} onClick={() => start(saved)}>Continue Game <ArrowUpRight size={17} aria-hidden="true" /></button>}
            <button className={saved ? styles.quiet : styles.primary} disabled={!ready}
              onClick={() => saved ? setOverlay("new") : start(newHarbor())}>New Game {!saved && <ArrowUpRight size={17} aria-hidden="true" />}</button>
          </div>
          {damaged && <p className={styles.saveWarning} role="status">{saved ? "The campaign save could not be read. Continue opens your earlier saved charter." : "The saved game could not be read."}</p>}
          {settings}
        </div>
        <div className={styles.heroArt}><HarborScene harbor={state} clock={clock} postcard /><div className={styles.chartSeal}><Compass size={23} aria-hidden="true" /><span>Cedar Bay</span></div></div>
      </section> : <>
        <section className={styles.hud} aria-label="Harbor status">
          <div className={styles.hudStat}><CircleDollarSign aria-hidden="true" /><span>Available cash<strong data-cash>{coins(availableCash(harbor))}</strong></span></div>
          <div className={styles.hudStat}><Star aria-hidden="true" /><span>Reputation<strong data-reputation>{harbor.reputation}</strong></span></div>
          <div className={styles.hudStat}><Ship aria-hidden="true" /><span>Active ships<strong data-active>{active}</strong></span></div>
          <div className={styles.hudStat}><Clock3 aria-hidden="true" /><span>Harbor time<strong data-tick={harbor.tick}>Day {String(day(harbor.tick)).padStart(2, "0")}</strong></span></div>
          <div className={styles.speed} role="group" aria-label="Simulation speed">
            <button className={styles.quiet} aria-label="Pause simulation" aria-pressed={speed === 0} onClick={() => setSpeed(0)}><Pause size={16} aria-hidden="true" /></button>
            <button className={styles.quiet} aria-label="Normal speed" aria-pressed={speed === 1} onClick={() => setSpeed(1)}>1×</button>
            <button className={styles.quiet} aria-label="Double speed" aria-pressed={speed === 2} onClick={() => setSpeed(2)}>2×</button>
          </div>
        </section>

        <div className={styles.desk}>
          <section className={styles.scene} aria-label={`${stageNames[harbor.stage]} waterfront`}>
            <HarborScene harbor={state} clock={clock} />
            <div className={styles.mapHeading}><span className={styles.kicker}>{stageRoles[harbor.stage]}</span><GameHeading>{stageNames[harbor.stage]}</GameHeading></div>
            <span className={styles.compass}><Compass size={24} aria-hidden="true" /></span>
            <div className={styles.mapStatus}>
              {speed === 0 ? <><Pause size={15} /> Simulation paused</> :
                waiting > 0 ? <><Ship size={15} /> {waiting} {waiting === 1 ? "ship" : "ships"} in the roadstead</> :
                  <><span className={styles.statusDot} /> {harbor.grandSeen ? "Free play" : "Harbor open"}</>}
            </div>
            <button className={styles.mapObjectives} onClick={() => setObjectiveAnchor(true)}><ClipboardList size={15} /> Charter {finished}/{steps.length}</button>
          </section>

          <section className={styles.office} ref={office} tabIndex={-1} aria-label="Harbor office">
            <nav className={styles.tabs} aria-label="Harbor office panels">{tabs.map(({ id, label, Icon }) =>
              <button className={styles.quiet} key={id} aria-pressed={tab === id} onClick={() => setTab(id)}>
                <Icon size={17} aria-hidden="true" /> {label}{id === "fleet" && harbor.calls.some(({ phase }) => phase === "accepted" || phase === "waiting") && <i aria-hidden="true" />}
              </button>)}</nav>
            <div className={styles.panelBody} key={tab}><OfficePanel harbor={harbor} tab={tab} onOrder={execute} openFleet={openFleet} /></div>
          </section>
        </div>

        <section className={styles.charter} tabIndex={-1} ref={objectiveList} aria-labelledby="charter-title">
          <div><p className={styles.kicker}>{harbor.grandSeen ? "Free play" : "Campaign objectives"}</p><h2 id="charter-title">{charterTitles[harbor.stage]}</h2></div>
          <p>{harbor.grandSeen ? "Keep taking contracts or complete the remaining works at your own pace." : pending?.hint ?? (milestoneSeen(harbor) || charterReady(harbor)
            ? `The charter is complete. Keep trading and developing ${stageNames[harbor.stage]}.`
            : "All objectives are met. See off the departing ships to finish the charter.")}</p>
          <ol className={styles.districts} aria-label="Campaign districts">{Object.entries(stageNames).map(([stage, name]) =>
            <li key={stage} aria-current={Number(stage) === harbor.stage ? "step" : undefined}>{Number(stage) < harbor.stage && <Check size={13} />}{name}</li>)}</ol>
          <ul>{steps.map(({ name, done }) => <li key={name} data-done={done}>
            <span aria-label={done ? "Done" : "Pending"}>{done ? <Check size={14} /> : <i />}</span>{name}</li>)}</ul>
          {canExpand && <button className={styles.primary} onClick={() => execute({ type: "expand" })}>Open {nextDistrict} <ArrowUpRight size={16} /></button>}
        </section>
        <div className={styles.srOnly} role="status">{notice || harbor.entries[0]?.text || ""}</div>
        {saveFailed && <p className={styles.saveWarning} role="alert">Local storage is unavailable. Progress may be lost when you leave this page.</p>}
      </>}

      {overlay === "new" && <Modal title="Start a new harbor?" close={() => setOverlay(null)}>
        <p>A new game will replace this browser’s saved charter.</p>
        <div className={styles.menuActions}>
          <button className={styles.primary} onClick={() => start(newHarbor(crypto.getRandomValues(new Uint32Array(1))[0]))}>Replace save and start</button>
          <button className={styles.quiet} onClick={() => setOverlay(null)}>Keep current save</button>
        </div>
      </Modal>}

      {overlay === "pause" && !milestone && <Modal title="Harbor paused" close={() => setOverlay(null)}>
        <p>Your current charter is saved on this browser.</p>
        {settings}
        <div className={styles.menuActions}>
          <button className={styles.primary} onClick={() => { if (speed === 0) setSpeed(1); setOverlay(null); }}><Play size={17} /> Resume</button>
          <button className={styles.quiet} onClick={menu}>Main menu</button>
        </div>
      </Modal>}

      {milestone && <Modal title={milestoneTitles[harbor.stage]} close={() => execute({ type: "acknowledge" })}>
        <div className={styles.milestoneMark}><Anchor size={30} /></div>
        <p>{milestoneCopy[harbor.stage]}</p>
        <dl className={styles.moneyList}><dt>Ships seen off</dt><dd>{harbor.completed}</dd><dt>Trading profit</dt><dd>{signedMoney(harbor.ledger.margin)}</dd></dl>
        <div className={styles.menuActions}>
          {canExpand && <button className={styles.primary} onClick={() => execute({ type: "expand" })}>Open {nextDistrict} <ArrowUpRight size={16} /></button>}
          <button className={canExpand ? styles.quiet : styles.primary} onClick={() => execute({ type: "acknowledge" })}>
            {harbor.stage === 3 ? "Enter free play" : "Keep operating"}
          </button>
        </div>
      </Modal>}
    </div>
  </Root>;
}
