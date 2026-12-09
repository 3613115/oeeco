"use client";

import { gameStarted } from "@/lib/game-history";

import { ArrowLeft, ArrowRight, AudioLines, BookOpen, Check, ChevronRight, CircleHelp, Compass, Gauge, LockKeyhole, Moon, Mountain,
  Pause, Play, RotateCcw, Settings2, Sparkles, Star, Volume2, VolumeX, X } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { HopAudio } from "@/lib/hopscape/audio";
import { accuracyPercent, beginCharge, cancelCharge, chargeFraction, chargeGuide, createRun, ENDLESS_UNLOCK, HZ,
  medal, nextPlatform, release, stepRun, type Event, type Miss, type Run, type Stats } from "@/lib/hopscape/game";
import { hopscapeTagline, hopscapeTitle } from "@/lib/hopscape/identity";
import { levels, tutorial, worlds, type Level, type World } from "@/lib/hopscape/levels";
import { HopRenderer } from "@/lib/hopscape/render";
import { worldArt } from "@/lib/hopscape/scenery";
import { paintSpirit } from "@/lib/hopscape/spirits";
import { claim, freshSave, nextLevel, readSave, recordRun, SAVE_KEY, spirits, type Save, type Settings, type Spirit } from "@/lib/hopscape/save";
import css from "./hopscape.module.css";

type Screen = "home" | "worlds" | "levels" | "collection" | "endless" | "settings" | "play" | "pause" | "result";
type Hold = { input: "key" | number; time: number };
type Result = { stats: Stats; won: boolean; best: number; miss: Miss | null; level: number; seed: number };
const numeral = new Intl.NumberFormat("en-US");
const mark = "/assets/hopscape/lantern-mark.svg";
const worldIcons = { garden: Moon, town: Compass, shrine: Mountain };
const missText = { short: "Too short", long: "Too far", faded: "The stone faded" };
const coaching = { short: "Hold a little longer before releasing.", long: "Release a little earlier on the next try.", faded: "Start charging when the meter says Ready to charge." };

function StarRow({ count, label }: { count: number; label?: string }) {
  return <span className={css.stars} aria-label={label ?? `${count} of 3 stars`}>
    {[1, 2, 3].map(n => <Star key={n} size={15} fill={count >= n ? "currentColor" : "none"} className={count >= n ? css.earned : ""} />)}
  </span>;
}

function Portrait({ spirit }: { spirit: Spirit }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, 168, 120);
    paintSpirit(ctx, spirit, 84, 101, 2.01);
  }, [spirit]);
  return <canvas aria-hidden="true" ref={ref} width={168} height={120} />;
}

function Back({ onClick, children = "Back" }: { onClick: () => void; children?: ReactNode }) {
  return <button type="button" className={css.back} onClick={onClick}><ArrowLeft size={16} />{children}</button>;
}

export function Hopscape({ embedded = false }: { embedded?: boolean }) {
  const [save, setSave] = useState(freshSave);
  const [screen, setScreen] = useState<Screen>("home");
  const [world, setWorld] = useState<World>("garden");
  const [summary, setSummary] = useState<Result | null>(null);
  const [stats, setStats] = useState<Stats>(createRun(tutorial).stats);
  const [active, setActive] = useState({ level: 0, seed: 0, world: "garden" as World, name: "First light" });
  const [announcement, setAnnouncement] = useState("");
  const [showHelp, setShowHelp] = useState(false);
  const [storageOk, setStorageOk] = useState(true);
  const saveRef=useRef(save), screenRef=useRef<Screen>("home"), returnTo=useRef<"home" | "pause" | "result">("home");
  const runRef=useRef<Run>(createRun(tutorial)), demoRef=useRef<Run>(createRun(tutorial));
  const audio=useRef<HopAudio | null>(null);
  const renderer=useRef<HopRenderer | null>(null);
  const hold=useRef<Hold | null>(null);
  const root=useRef<HTMLElement>(null);
  const stage=useRef<HTMLDivElement>(null), canvas=useRef<HTMLCanvasElement>(null), meter=useRef<HTMLDivElement>(null);
  const hintRef=useRef<HTMLSpanElement>(null), toast=useRef<HTMLDivElement>(null), heading=useRef<HTMLHeadingElement>(null);
  const toastUntil=useRef(0);

  function persist(next: Save) {
    if (next === saveRef.current) return;
    saveRef.current=next;
    setSave(next);
    try { localStorage.setItem(SAVE_KEY,JSON.stringify(next)); }
    catch { setStorageOk(false); }
  }

  function show(next: Screen) {
    const previous=screenRef.current;
    screenRef.current=next;
    setScreen(next);
    const playing=next==="play" || next==="pause" || next==="result" || (next==="settings" && returnTo.current!=="home");
    if(!playing && next!=="levels" && demoRef.current.world!=="garden") {
      demoRef.current=createRun(tutorial);
      renderer.current?.reset();
    } else if(!playing && (previous==="pause" || previous==="result")) {
      renderer.current?.reset();
    }
    audio.current?.scene(playing?runRef.current.world:demoRef.current.world,next==="pause" || (next==="settings" && returnTo.current==="pause"));
  }

  function unlockAudio() { audio.current?.activate(saveRef.current.settings); }

  function chooseWorld(id: World) {
    setWorld(id);
    if(demoRef.current.world!==id) {
      demoRef.current=createRun(levels.find(level=>level.world===id)!);
      renderer.current?.reset();
    }
    show("levels");
  }

  function home() { show("home"); }

  function start(level: Level | null, seed=0) {
    unlockAudio();
    const run=createRun(level,seed);
    runRef.current=run;
    hold.current=null;
    toastUntil.current=0;
    if (toast.current) toast.current.hidden=true;
    renderer.current?.reset();
    setAnnouncement("");
    setShowHelp(false);
    setSummary(null);
    setStats({...run.stats});
    setActive({level:run.level,seed:run.seed,name:run.name,world:run.world});
    show("play");
    gameStarted("hopscape");
    requestAnimationFrame(()=>stage.current?.focus({preventScroll:true}));
  }

  function newSeed() { return crypto.getRandomValues(new Uint32Array(1))[0]; }
  function replay() {
    const { level, seed }=runRef.current;
    start(level < 0 ? null : level === 0 ? tutorial : levels[level-1], seed);
  }

  function changeSettings(settings: Settings) {
    persist({...saveRef.current,settings});
    audio.current?.update(settings);
  }

  function settingsScreen(from: "home" | "pause" | "result") {
    returnTo.current=from;
    unlockAudio();
    show("settings");
  }

  function clearHold() {
    cancelCharge(runRef.current);
    audio.current?.stopCharge();
    hold.current=null;
  }

  function pause() {
    if(screenRef.current!=="play") return;
    clearHold();
    show("pause");
  }

  function resume() {
    unlockAudio();
    show("play");
    requestAnimationFrame(()=>stage.current?.focus({preventScroll:true}));
  }

  function charge(input: Hold["input"], time: number) {
    if(screenRef.current!=="play" || hold.current || !beginCharge(runRef.current)) return false;
    unlockAudio();
    hold.current={input,time};
    audio.current?.startCharge();
    return true;
  }

  function jump(input: Hold["input"], time: number) {
    if (hold.current?.input!==input) return;
    const duration=Math.max(0,time-hold.current.time);
    hold.current=null;
    audio.current?.stopCharge();
    if(screenRef.current==="play") {
      const event=release(runRef.current,duration);
      if(event) {
        audio.current?.play("launch");
        renderer.current?.cue(event,runRef.current,performance.now()/1000);
      }
    }
  }

  function pointerDown(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button!==0 || !charge(event.pointerId,event.timeStamp)) return;
    event.preventDefault();
    event.currentTarget.focus({preventScroll:true});
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handleEvent(event: Event, run: Run, now: number) {
    audio.current?.play(event.type,run.stats.streak);
    renderer.current?.cue(event,run,now/1000);
    if (event.type==="light") persist(claim(saveRef.current,run,event.id!));
    if (event.type==="land" || event.type==="perfect" || event.type==="light") {
      if (run.finish || run.mode==="endless" || run.stats.combo>saveRef.current.combo) persist(recordRun(saveRef.current,run));
      setStats({...run.stats});
    }
    if (event.type==="land" || event.type==="perfect" || event.type==="light" || event.type==="fall") {
      const text = event.type==="perfect" ? "Perfect!" :
        event.type==="land" ? "Safe landing" : event.type==="light" ? "Light fragment" : missText[run.miss!];
      const boost=event.type==="perfect" && run.stats.streak>1 ? `×${Math.min(run.stats.streak,5)}` : "";
      const node=toast.current;
      if (node) {
        node.children[0].textContent=boost;
        node.children[1].textContent=text;
        node.children[2].textContent=event.points ? `+${event.points}` : "";
        node.dataset.tone=event.type;
        node.dataset.combo=boost;
        node.hidden=false;
        node.getAnimations().forEach(animation=>{
          animation.currentTime=0;
          animation.play();
        });
        toastUntil.current=now+(event.type==="light"?480:event.type==="perfect"?1100:860);
      }
      setAnnouncement([text,boost,event.points ? `${event.points} points` : ""].filter(Boolean).join(" "));
    }
    if(event.type==="complete" || event.type==="failed") {
      const next=recordRun(saveRef.current,run);
      persist(next);
      const best=run.level<0?next.endless:run.level===0?next.tutorialBest:next.levels[run.level]?.score ?? 0;
      setSummary({stats:{...run.stats},won:event.type==="complete",best,miss:run.miss,level:run.level,seed:run.seed});
      show("result");
    }
  }

  useEffect(() => {
    const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
    try {
      const saved=readSave(localStorage.getItem(SAVE_KEY),reduced);
      saveRef.current=saved;
      setSave(saved);
    } catch { setStorageOk(false); }
    audio.current=new HopAudio();
    renderer.current=new HopRenderer(canvas.current!);
    let frame=0, last=performance.now(), debt=0;
    const events: Event[]=[];
    const tick=(now: number)=>{
      const dt=Math.max(0,Math.min(64,now-last));
      last=now;
      const view=screenRef.current, run=runRef.current;
      const play=view==="play";
      const showRun=play || view==="pause" || view==="result" || (view==="settings" && returnTo.current!=="home");
      if(play) {
        debt+=dt;
        if(hold.current) {
          run.charge=chargeFraction(now-hold.current.time);
          audio.current?.charging(run.charge);
        }
        while(debt>=1000/HZ) {
          stepRun(run,events);
          debt-=1000/HZ;
        }
        for(const event of events) handleEvent(event,run,now);
        events.length=0;
        const guide=chargeGuide(run);
        const element=meter.current, hint=hintRef.current;
        if(stage.current) stage.current.dataset.stage=run.stage;
        if(guide && element) {
          element.style.setProperty("--charge",`${hold.current?run.charge*100:0}%`);
          element.style.setProperty("--safe-from",`${guide.min*100}%`);
          element.style.setProperty("--safe-to",`${guide.max*100}%`);
          element.style.setProperty("--center",`${guide.center*100}%`);
          element.style.setProperty("--sweet",`${guide.perfect*200}%`);
          element.dataset.window=String(hold.current?guide.solid:guide.ready);
          const amount=String(Math.round(hold.current?run.charge*100:0));
          if(element.getAttribute("aria-valuenow")!==amount) element.setAttribute("aria-valuenow",amount);
        }
        if(hint) {
          const target=nextPlatform(run), charging=!!hold.current;
          let text=charging?"Release in the gold band":run.stage==="flight"?"In flight":"Hold to charge";
          if(target?.surface==="phase" && (run.stage==="ready" || charging))
            text=charging ? guide?.solid?"Stone open at arrival":"Stone fades before arrival" : guide?.ready?"Ready to charge":"Wait to charge";
          else if(run.mode==="tutorial" && !charging && run.stage==="ready" && run.current>0) text=run.current===1?"Aim for the gold center":"Chain Perfects for a bonus";
          else if(charging && run.charge>=1) text="Full charge · release to jump";
          if(hint.textContent!==text) hint.textContent=text;
        }
        if(toast.current && now>toastUntil.current && !toast.current.hidden) toast.current.hidden=true;
      } else debt=0;
      const scene=showRun?run:demoRef.current;
      renderer.current?.draw(scene,saveRef.current.selected,dt/1000,now/1000,saveRef.current.settings.reduced,!showRun);
      frame=requestAnimationFrame(tick);
    };
    frame=requestAnimationFrame(tick);
    const down=(event: KeyboardEvent)=>{
      if(embedded && (!(event.target instanceof Node) || !root.current?.contains(event.target))) return;
      if(event.code==="Escape") {
        if(screenRef.current==="play") { event.preventDefault(); pause(); }
        else if(screenRef.current==="pause") { event.preventDefault(); resume(); }
        return;
      }
      if(event.code!=="Space" || screenRef.current!=="play" ||
        (event.target instanceof HTMLElement && event.target.closest("button,input,a"))) return;
      event.preventDefault();
      if(!event.repeat) charge("key",event.timeStamp);
    };
    const up=(event: KeyboardEvent)=>{
      if(event.code!=="Space" || hold.current?.input!=="key") return;
      event.preventDefault();
      jump("key",event.timeStamp);
    };
    const visibility=()=>{
      if (document.hidden) pause();
      audio.current?.scene(screenRef.current==="play"?runRef.current.world:demoRef.current.world,document.hidden || screenRef.current==="pause");
    };
    window.addEventListener("keydown",down);
    window.addEventListener("keyup",up);
    window.addEventListener("blur",clearHold);
    document.addEventListener("visibilitychange",visibility);
    return ()=>{
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown",down);
      window.removeEventListener("keyup",up);
      window.removeEventListener("blur",clearHold);
      document.removeEventListener("visibilitychange",visibility);
      audio.current?.dispose();
      audio.current=null;
      renderer.current=null;
    };
  }, [embedded]);

  useEffect(() => {
    if(screen!=="home" && screen!=="play") heading.current?.focus({preventScroll:true});
  }, [screen]);

  const unlocked=nextLevel(save);
  const activeWorld=worlds.find(({id})=>id===active.world)!;
  const shownWorld=worlds.find(({id})=>id===(screen==="levels"?world:"garden"))!;
  const selectedSpirit=spirits.find(({id})=>id===save.selected)!;
  const playing=screen==="play" || screen==="pause" || screen==="result" || (screen==="settings" && returnTo.current!=="home");
  const journeyAction=()=>{
    unlockAudio();
    if(!saveRef.current.tutorial) start(tutorial);
    else show("worlds");
  };
  const stepCount=active.level===0?tutorial.steps.length:levels[active.level-1]?.steps.length;
  const leave=()=>{ if(active.level<0) show("endless"); else if(!active.level) home(); else chooseWorld(active.world); };
  const help=<><div className={css.instructions}><span><i /> Safe zone</span><span><i /> Perfect zone</span></div>
    <p>Release in green for 100 points. Hit gold for 200 × your streak, up to ×5. Each light fragment adds 50.</p>
    <p>Drifting stones move the target band. Fading stones show whether they’ll be solid when you arrive. Spring seals lift the next jump higher.</p></>;

  const Root=embedded?"section":"main";
  const GameHeading=embedded?"h2":"h1";
  return (
    <Root ref={root} className={css.shell} data-hopscape data-embedded={embedded || undefined} data-screen={screen}
      data-world={playing?active.world:shownWorld.id} data-reduced={save.settings.reduced}
      aria-label={embedded?"HOPSCAPE game":undefined}
      onBlur={event=>{
        if(embedded && hold.current?.input==="key" && !root.current?.contains(event.relatedTarget)) clearHold();
      }}>
      <div className={css.frame}>
        <header className={css.header}>
          <button type="button" className={css.brand} aria-label="HOPSCAPE main menu" onClick={()=>{
            if(screenRef.current==="play") pause();
            else if(screenRef.current==="pause" || (screenRef.current==="settings" && returnTo.current==="pause")) show("pause");
            else home();
          }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={mark} alt="" width={38} height={38} />
            <span>OEECO<small>ORIGINALS</small></span>
          </button>
          <div className={css.headerActions}>
            <span className={css.fragmentCount} title="Collected light fragments"><Sparkles size={16} aria-hidden="true" /> <span>{save.fragments}</span><span className={css.srOnly}> light fragments</span></span>
            <button type="button" className={css.icon} aria-label={save.settings.muted?"Unmute":"Mute"} onClick={()=>{
              unlockAudio(); changeSettings({...saveRef.current.settings,muted:!saveRef.current.settings.muted});
            }}>{save.settings.muted?<VolumeX size={19}/>:<Volume2 size={19}/>}</button>
            {screen==="play"
              ? <button type="button" className={css.icon} aria-label="Pause" onClick={pause}><Pause size={19}/></button>
              : screen==="settings"
              ? <button type="button" className={css.icon} aria-label="Close settings" onClick={()=>show(returnTo.current)}><X size={19}/></button>
              : <button type="button" className={css.icon} aria-label="Settings" onClick={()=>settingsScreen(screen==="pause" || screen==="result" ? screen : "home")}><Settings2 size={18}/></button>}
          </div>
        </header>

        <div className={`${css.layout} ${playing?css.withRun:""} ${screen==="home"?css.homeLayout:""}`}>
          <section className={css.sidebar} aria-label={playing?"Run information":"Game menus"}>
            {screen==="home" && <>
              <div className={css.homeHeading}>
                <div className={css.kicker}><span /> Precision jumping</div>
                <GameHeading className={css.wordmark}>{hopscapeTitle}</GameHeading>
                <p className={css.tagline}>{hopscapeTagline}</p>
                <p className={css.subtitle}>Leap across three moonlit worlds with the Lantern Frog. Find the center and keep the Perfect streak alive.</p>
              </div>
              <div className={css.menuActions}>
                <button className={css.primary} type="button" onClick={journeyAction}><Play size={19} fill="currentColor"/><span>{save.tutorial?"Journey":"Begin Journey"}</span><ArrowRight size={19} /></button>
                <button className={css.secondary} type="button" onClick={()=>{ unlockAudio(); show("endless"); }}><Gauge size={20}/><span>Endless<small>{unlocked>ENDLESS_UNLOCK?"Beat your best":"Clear level 4 to unlock"}</small></span>{unlocked>ENDLESS_UNLOCK?<ChevronRight size={17}/>:<LockKeyhole size={16}/>}</button>
                <button className={css.secondary} type="button" onClick={()=>{ unlockAudio(); show("collection"); }}><Sparkles size={19}/><span>Spirit Collection<small>{save.unlocked.length} of 6 found</small></span><ChevronRight size={17}/></button>
              </div>
            </>}
            {screen==="worlds" && <>
              <Back onClick={home}/>
              <GameHeading className={css.heading} tabIndex={-1} ref={heading}>Journey</GameHeading>
              <p className={css.subtitle}>{unlocked-1} of 24 levels cleared</p>
              <div className={css.worlds}>
                {worlds.map((entry,index)=>{
                  const Icon=worldIcons[entry.id], locked=unlocked<index*8+1;
                  const cleared=levels.filter(level=>level.world===entry.id && save.levels[level.id]).length;
                  return <button className={`${css.secondary} ${css.worldCard}`} style={{"--world-art":`url("${worldArt[entry.id]}")`,"--world-accent":entry.color} as CSSProperties}
                    key={entry.id} type="button" disabled={locked} onClick={()=>chooseWorld(entry.id)}>
                    <Icon size={22} color={entry.color}/><span>{entry.name}<small>{locked?`Clear level ${index*8} to unlock`:`${cleared}/8 · ${entry.subtitle}`}</small></span>{locked?<LockKeyhole size={15}/>:<ChevronRight size={17}/>}
                  </button>;
                })}
              </div>
              <button className={css.textButton} type="button" onClick={()=>start(tutorial)}><BookOpen size={16}/> Replay tutorial</button>
            </>}
            {screen==="levels" && <>
              <Back onClick={()=>show("worlds")}>Worlds</Back>
              <GameHeading className={css.heading} tabIndex={-1} ref={heading}>{shownWorld.name}</GameHeading>
              <p className={css.subtitle}>{shownWorld.detail}</p>
              <div className={css.levelGrid}>
                {levels.filter(level=>level.world===world).map(level=><button key={level.id} type="button" disabled={level.id>unlocked}
                  data-ready={level.id===unlocked} className={css.level} aria-label={`Level ${level.id} · ${level.name}`} onClick={()=>start(level)}>
                  <span className={css.levelNumber}>{String(level.id).padStart(2,"0")}{level.id>unlocked?<LockKeyhole size={13}/>:level.id===unlocked?<Play size={13}/>:null}</span>
                  <strong>{level.name}</strong>
                  <StarRow count={save.levels[level.id]?.medal ?? 0}/>
                </button>)}
              </div>
            </>}
            {screen==="collection" && <>
              <Back onClick={home}/>
              <GameHeading className={css.heading} tabIndex={-1} ref={heading}>Spirit Collection</GameHeading>
              <p className={css.subtitle}>{save.unlocked.length} of 6 found · {save.fragments} light fragments</p>
              <div className={css.collection}>
                {spirits.map(spirit=>{
                  const selected=save.selected===spirit.id, available=save.unlocked.includes(spirit.id);
                  return <button key={spirit.id} className={css.portrait} type="button" aria-pressed={selected} style={{"--spirit-accent":spirit.color} as CSSProperties}
                    aria-label={spirit.name} title={spirit.requirement} aria-disabled={!available}
                    onClick={()=>{ if(available) persist({...saveRef.current,selected:spirit.id}); }}>
                    <Portrait spirit={spirit.id}/>
                    <span className={css.portraitIcon}>{selected?<Check size={14}/>:available?null:<LockKeyhole size={13}/>}</span>
                    <strong>{spirit.name}</strong><small>{selected?"Selected":available?"Select":spirit.requirement}</small>
                  </button>;
                })}
              </div>
            </>}
            {screen==="endless" && <>
              <Back onClick={home}/>
              <GameHeading className={css.heading} tabIndex={-1} ref={heading}>Endless</GameHeading>
              <p className={css.subtitle}>Keep jumping as the gaps grow and the stones drift. Every run follows its own seed.</p>
              <dl className={css.miniStats}><div><dt>Personal best</dt><dd>{numeral.format(save.endless)}</dd></div><div><dt>Best combo</dt><dd>{save.endlessCombo}×</dd></div></dl>
              <button className={css.primary} type="button" disabled={unlocked<=ENDLESS_UNLOCK} onClick={()=>start(null,newSeed())}>
                {unlocked>ENDLESS_UNLOCK?<Play size={18}/>:<LockKeyhole size={18}/>}<span>{unlocked>ENDLESS_UNLOCK?"Start Endless":"Clear level 4 to unlock"}</span>
              </button>
            </>}
            {screen==="settings" && <>
              <Back onClick={()=>show(returnTo.current)}/>
              <GameHeading className={css.heading} tabIndex={-1} ref={heading}>Settings</GameHeading>
              <div className={css.settings}>
                {([["master","Master volume"],["music","Music"],["effects","Sound effects"]] as const).map(([key,label])=>
                  <label key={key}><span>{label}<output>{Math.round(save.settings[key]*100)}%</output></span>
                    <input type="range" aria-label={label} min={0} max={100} value={Math.round(save.settings[key]*100)} onChange={e=>changeSettings({...saveRef.current.settings,[key]:Number(e.target.value)/100})}/>
                  </label>)}
                <label className={css.switch}><span>Mute all audio</span><input type="checkbox" checked={save.settings.muted} onChange={e=>changeSettings({...saveRef.current.settings,muted:e.target.checked})}/></label>
                <label className={css.switch}><span>Reduced motion</span><input type="checkbox" checked={save.settings.reduced} onChange={e=>changeSettings({...saveRef.current.settings,reduced:e.target.checked})}/></label>
              </div>
            </>}
            {screen==="play" && <>
              <div className={css.kicker}><span /> {active.level===0?"Tutorial":active.level<0?"Endless":activeWorld.name}</div>
              <GameHeading className={css.heading}>{active.name}</GameHeading>
              <p className={css.subtitle}>{active.level>0?`Level ${String(active.level).padStart(2,"0")} of 24`:active.level<0?`Seed ${active.seed.toString(16).toUpperCase().padStart(8,"0")}`:"Learn the rhythm of a jump."}</p>
              <dl className={css.miniStats}><div><dt>Score</dt><dd>{numeral.format(stats.score)}</dd></div>
                <div className={stats.streak>1?css.activeStreak:undefined}><dt>Perfect streak</dt><dd>{stats.streak}×</dd></div>
              </dl>
              <button className={css.textButton} type="button" aria-expanded={showHelp} onClick={()=>setShowHelp(!showHelp)}><CircleHelp size={16}/> {showHelp?"Hide jump guide":"Jump guide"}</button>
              {showHelp && <div className={css.help}>{help}</div>}
            </>}
            {screen==="pause" && <>
              <div className={css.kicker}><span /> {active.name}</div>
              <GameHeading className={css.heading} tabIndex={-1} ref={heading}>Paused</GameHeading>
              <div className={css.menuActions}>
                <button className={css.primary} type="button" onClick={resume}><Play size={18}/><span>Resume</span></button>
                <button className={css.secondary} type="button" onClick={replay}><RotateCcw size={18}/><span>Restart</span></button>
                <button className={css.secondary} type="button" onClick={()=>settingsScreen("pause")}><Settings2 size={18}/><span>Settings</span></button>
                <button className={css.textButton} type="button" onClick={leave}><X size={17}/> Leave run</button>
              </div>
            </>}
            {screen==="result" && summary && <>
              <div className={css.kicker}><span /> {active.name}</div>
              <GameHeading className={css.heading} tabIndex={-1} ref={heading}>{summary.won?summary.level===24?"Journey complete":summary.level===0?"Ready to roam":"Level complete":summary.level<0?"Game over":"Try again"}</GameHeading>
              <div className={css.resultIntro}>{summary.won?<StarRow count={medal(summary.stats)}/>:<><strong>{missText[summary.miss!]}</strong><span>{coaching[summary.miss!]}</span></>}</div>
              <dl className={css.resultStats}>
                {[
                  ["Score",numeral.format(summary.stats.score)],["Personal best",numeral.format(summary.best)],
                  ["Jumps",summary.stats.jumps],["Perfects",summary.stats.perfect],["Best combo",`${summary.stats.combo}×`],
                  ["Light fragments",summary.stats.lights],["Accuracy",`${accuracyPercent(summary.stats)}%`],
                ].map(([key,value])=><div key={key} data-tally={key==="Score"?"score":undefined}><dt>{key}</dt><dd>{value}</dd></div>)}
              </dl>
              <div className={css.menuActions}>
                {summary.won && summary.level<24 && <button className={css.primary} type="button" onClick={()=>start(levels[summary.level])}>
                  <span>{summary.level===0?"Play level 1":"Continue"}</span><ArrowRight size={18}/></button>}
                {summary.level<0 && <button className={css.primary} type="button" onClick={()=>start(null,summary.seed)}><RotateCcw size={17}/><span>Restart same seed</span></button>}
                <button className={css.secondary} type="button" onClick={summary.level<0?()=>start(null,newSeed()):replay}>
                  <RotateCcw size={17}/><span>{summary.level<0?"New seed":"Replay"}</span></button>
                <button className={css.textButton} type="button" onClick={leave}><ArrowLeft size={16}/>{summary.level>0?"Level selection":"Back"}</button>
              </div>
            </>}
            {!storageOk && <p className={css.notice} role="status">Local saving is unavailable in this browser session.</p>}
          </section>

          <section className={css.gamePanel} aria-label={playing?"Gameplay":"World preview"}>
            <div className={css.viewport} ref={stage} tabIndex={screen==="play"?0:undefined} data-stage="ready"
              aria-label={screen==="play"?"Gameplay area. Hold and release Space or press and release here to jump. Escape pauses.":undefined}
              onPointerDown={pointerDown} onPointerUp={event=>jump(event.pointerId,event.timeStamp)} onPointerCancel={event=>{
                if(hold.current?.input===event.pointerId) clearHold();
              }} onLostPointerCapture={event=>{ if(hold.current?.input===event.pointerId) clearHold(); }}
              onContextMenu={event=>{ if(screenRef.current==="play") event.preventDefault(); }}>
              <canvas ref={canvas} className={css.scene} aria-hidden="true"/>
              <div className={css.sceneTop} aria-hidden="true">
                {playing?<><span><Sparkles size={15}/>{numeral.format(stats.score)}</span><span>{stepCount?`${stats.jumps} / ${stepCount}`:`${stats.jumps} jumps`}</span></>:
                  <span><Moon size={15}/>{screen==="levels"?shownWorld.name:"Moon Garden"}</span>}
              </div>
              {!playing && <div className={css.sceneTitle}><span>{shownWorld.subtitle}</span><strong>{shownWorld.name}</strong></div>}
              {screen==="home" && <span className={css.mascotLabel}>{selectedSpirit.name}</span>}
              {playing && <div className={css.toast} ref={toast} aria-hidden="true" hidden><b/><strong/><span/></div>}
              {(screen==="pause" || screen==="result" || (screen==="settings" && returnTo.current!=="home")) && <div className={css.scrim} aria-hidden="true"/>}
              {screen==="play" && <div className={css.chargePanel}>
                <div className={css.chargeText}><strong>Charge</strong><span ref={hintRef}>Hold to charge</span></div>
                <div className={css.meter} ref={meter} role="meter" aria-label="Jump charge" aria-valuemin={0} aria-valuemax={100} aria-valuenow={0}>
                  <i className={css.safe}/><i className={css.sweet}/><i className={css.fill}/><i className={css.needle}/>
                </div>
                <div className={css.chargeScale}><span>Min</span><span>Max</span></div>
              </div>}
            </div>
            <div className={css.panelFooter}>
              <span><span className={css.liveDot}/> {playing?activeWorld.name:"The Journey awaits"}</span>
              <span><kbd>Space</kbd><span className={css.or}> or </span><span className={css.touchText}>Hold &amp; release</span></span>
            </div>
          </section>
        </div>
        <footer className={css.footer}><span>© OEECO</span><span><AudioLines size={14}/> Original game &amp; sound</span></footer>
      </div>
      <span className={css.srOnly} role="status" aria-live="polite">{announcement}</span>
    </Root>
  );
}
