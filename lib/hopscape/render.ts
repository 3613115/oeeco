import { currentPlatform, nextPlatform, phaseAt, platformAt, type Event, type Platform, type Run } from "./game";
import { type World } from "./levels";
import type { Spirit } from "./save";
import { atmosphere, background, glint, glow, lotus, oval, paintBackdrop, paperLantern, shape, worldArt } from "./scenery";
import { paintSpirit } from "./spirits";

const TAU = Math.PI * 2;
const materials = {
  stone: ["#c4ca9d","#738a72","#425f58","#1b373b"],
  lotus: ["#aed39a","#558765","#295b46","#163e3a"],
  lantern: ["#bdc7a5","#66877a","#3d5e54","#1c3b41"],
  wood: ["#ddba8f","#9e7155","#68504f","#3a2c39"],
  roof: ["#c9adba","#777188","#4c4f6a","#292c47"],
  jade: ["#d4e1ee","#879bb8","#596987","#303855"],
  phase: ["#edc9ff","#9e83c2","#765b9c","#493861"],
  bounce: ["#f2dbb4","#bd9774","#8e6f67","#4c405c"],
} as const;
function edge(radius: number, lotus: boolean, height = 0, scale = 1): [number,number][] {
  return Array.from({length:16},(_,i) => {
    const a = i/16*TAU, ripple = (lotus ? .08 : .024)*Math.sin(i*3.7);
    return [Math.cos(a)*radius*(1+ripple)*scale,Math.sin(a)*radius*.51*(1+ripple)*scale+height];
  });
}

function platformArt(ctx: CanvasRenderingContext2D, p: Platform, x: number, y: number, size: number,
  options: { current: boolean; target: boolean; goal: boolean; opacity: number; time: number }) {
  const { current,target,goal,opacity,time } = options;
  const colors=materials[p.surface], r=p.radius*.99;
  const leaf=p.surface==="lotus", roof=p.surface==="roof", timber=p.surface==="wood" || roof;
  const seal=p.surface==="jade" || p.surface==="bounce" || p.surface==="phase";
  const drop = leaf ? 9 : timber ? 21 : 23+p.z*.20;
  ctx.save(); ctx.translate(x,y); ctx.scale(size,size); ctx.globalAlpha*=opacity;
  const shadow=ctx.createRadialGradient(0,0,r*.42,0,0,r*1.32);
  shadow.addColorStop(0,"#020d18b3");
  shadow.addColorStop(1,"#020d1800");
  ctx.save();
  ctx.translate(2,drop+6);
  ctx.scale(1,.49);
  oval(ctx,0,0,r*1.32,r*1.32,shadow);
  ctx.restore();
  if(target) {
    ctx.save(); ctx.scale(1,.52); glow(ctx,0,0,r*1.49,colors[0],"58"); ctx.restore();
  }
  shape(ctx,edge(r,leaf,drop,leaf?.96:.83),colors[3]);
  const top=edge(r,leaf), bottom=edge(r,leaf,drop,leaf?.96:.83), lip=edge(r,leaf,4);
  for(let i=0;i<8;i++) {
    const j=i+1;
    const face=ctx.createLinearGradient(0,lip[j][1],0,bottom[j][1]+1);
    face.addColorStop(0,i<4?colors[2]:colors[1]);
    face.addColorStop(1,colors[3]);
    shape(ctx,[lip[i],lip[j],bottom[j],bottom[i]],face);
    shape(ctx,[top[i],top[j],lip[j],lip[i]],i%3===0?colors[0]:colors[1]);
    if(!leaf && i%2===0) {
      const accent=(u: number,v: number): [number,number] => [
        (lip[i][0]*(1-u)+lip[j][0]*u)*(1-v)+(bottom[i][0]*(1-u)+bottom[j][0]*u)*v,
        (lip[i][1]*(1-u)+lip[j][1]*u)*(1-v)+(bottom[i][1]*(1-u)+bottom[j][1]*u)*v,
      ];
      shape(ctx,[accent(.16,.06),accent(.58,.12),accent(.44,.87),accent(.30,.60)],colors[0]+"44");
    }
  }
  const gradient=ctx.createLinearGradient(-r,-r*.42,r,r*.42);
  gradient.addColorStop(0,colors[0]); gradient.addColorStop(.38,colors[1]); gradient.addColorStop(1,colors[2]);
  shape(ctx,top,gradient);
  ctx.save(); ctx.clip();
  if(timber) {
    for(let i=-7;i<=7;i++) {
      ctx.beginPath(); ctx.moveTo(-r,i*r*.132+r*.27); ctx.lineTo(r,i*r*.132-r*.27);
      ctx.lineWidth=roof?2.3:1.18; ctx.strokeStyle=colors[3]+"ab"; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-r,i*r*.132+r*.27+2); ctx.lineTo(r,i*r*.132-r*.27+2);
      ctx.lineWidth=.8; ctx.strokeStyle=colors[0]+"8a"; ctx.stroke();
      for(let j=-3;j<=3;j++) {
        const x=(j+(i%2)*.5)*r*.31,y=i*r*.132-x*.27;
        if(roof) {
          ctx.beginPath(); ctx.moveTo(x,y); ctx.quadraticCurveTo(x-1.5,y+r*.058,x+3,y+r*.122);
          ctx.lineWidth=1.05; ctx.strokeStyle=colors[3]+"d3"; ctx.stroke();
        } else {
          oval(ctx,x+6,y+3.5,2.7+(i&1)*2.2,.42,colors[0]+"5c",-.265);
        }
      }
    }
  } else {
    for(let i=0;i<56;i++) {
      const a=(i+p.id)*2.39996, rr=Math.sqrt((i+.5)/57)*r, xx=Math.cos(a)*rr, yy=Math.sin(a)*rr*.52;
      const moss=!leaf && !seal && i%8===0 && rr>r*.52;
      oval(ctx,xx,yy,.9+(i%7)*.89,.48+(i%3)*.58,moss?"#a5c27e8c":i%3?colors[0]+"42":colors[3]+"51",a);
    }
    if(leaf) for(let i=0;i<11;i++) {
      const a=i/11*TAU;
      ctx.beginPath(); ctx.moveTo(0,0); ctx.quadraticCurveTo(Math.cos(a+.2)*r*.66,Math.sin(a+.2)*r*.36,Math.cos(a)*r,Math.sin(a)*r*.51);
      ctx.strokeStyle=colors[0]+"79"; ctx.lineWidth=.8; ctx.stroke();
    }
    if(seal) {
      const points: [number,number][]=[];
      for(let i=0;i<9;i++) {
        const a=i*TAU/8-Math.PI/8;
        points.push([Math.cos(a)*r*.69,Math.sin(a)*r*.362]);
      }
      ctx.beginPath();
      points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
      ctx.strokeStyle=colors[0]+"86"; ctx.lineWidth=.86; ctx.stroke();
      for(let i=0;i<8;i++) glint(ctx,points[i][0],points[i][1],2.4,colors[0]+"ab");
    }
  }
  ctx.restore();
  ctx.beginPath(); ctx.ellipse(0,0,r*.958,r*.48,0,Math.PI*.80,Math.PI*1.84);
  ctx.strokeStyle=colors[0]+"89"; ctx.lineWidth=1.1; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(0,0,r*.84,r*.408,0,0,TAU);
  ctx.strokeStyle=target?"#ecffe5bc":colors[0]+"5e"; ctx.lineWidth=target?1.55:.84; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(0,0,r*.34,r*.17,0,0,TAU);
  if(target) {
    ctx.fillStyle="#ffe4a232";
    ctx.fill();
  }
  ctx.strokeStyle=target?"#ffebbb":colors[0]+"99"; ctx.lineWidth=target?1.85:.95; ctx.stroke();
  if(target || p.surface==="bounce") {
    const color = "#fff0bb";
    glint(ctx,0,0,5,color);
    for(const [dx,dy] of [[-r*.57,0],[r*.57,0],[0,-r*.295],[0,r*.295]]) oval(ctx,dx,dy,1.25,1.04,color);
  }
  if (p.surface==="bounce") {
    for (const side of [-1,1]) shape(ctx,[[side*r*.48,-6],[side*r*.56,-11],[side*r*.65,-6],[side*r*.59,-6],[side*r*.56,-8],[side*r*.53,-6]],"#ffedbb");
  }
  if(leaf) {
    oval(ctx,-r*.57,-r*.19,r*.24,r*.10,"#214a42",-.11);
    lotus(ctx,-r*.62,-r*.23,Math.max(5,r*.13));
    lotus(ctx,-r*.39,-r*.33,Math.max(4,r*.084));
  }
  if(p.surface==="lantern" || goal || p.surface==="roof" || p.surface==="wood") {
    const sign = p.id%3===1 ? -1 : 1;
    const lx=sign*r*.63,ly=-r*.185;
    paperLantern(ctx,lx,ly,goal?22:15);
    glow(ctx,lx,ly-7,22,"#ffd589",Math.sin(time*6+p.id)>.25?"35":"21");
    if(goal) { glow(ctx,lx,ly-17,28,"#ffcd8b",time%2>1?"35":"45"); paperLantern(ctx,-lx,ly,17); }
  }
  if((p.surface==="stone" || p.surface==="lantern") && !current) {
    for (let i=0;i<7;i++) {
      const xx=-r*.72+i*r*.056, yy=-r*.07-i%3*3;
      oval(ctx,xx,yy,4,1.28,"#9ec387b3",-.5);
    }
  }
  ctx.restore();
}

type Feedback = {
  kind: "launch" | "land" | "perfect" | "light" | "fall";
  point: { x: number; y: number; z: number };
  start: number;
};

const lifetime: Record<Feedback["kind"],number> = { launch:.26, land:.34, perfect:.64, light:.50, fall:.46 };

function ring(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, height: number, color: string, width: number) {
  ctx.beginPath();
  ctx.ellipse(x,y,radius,height,0,0,TAU);
  ctx.strokeStyle=color;
  ctx.lineWidth=width;
  ctx.stroke();
}

function paintImpact(ctx: CanvasRenderingContext2D, effect: Feedback, x: number, y: number, s: number, f: number, reduced: boolean) {
  const { kind }=effect;
  const bright=kind==="perfect" || kind==="light";
  const gold=kind==="light"?"#ffe799":"#ffe2a5";
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(s,s);
  ctx.globalAlpha=(1-f)**1.36;
  const spread=reduced?.2:1-(1-f)**2.4;
  if(kind==="light") {
    glow(ctx,0,-3,16+spread*21,gold,"a0");
    glint(ctx,0,-5-spread*13,7,gold);
  } else {
    const r=kind==="launch"?14:kind==="fall"?17:22;
    ring(ctx,0,2,r+spread*25,(r+spread*25)*.43,bright?gold:"#b7ecdb",bright?2.2:1.25);
    if(kind==="perfect") ring(ctx,0,1,15+spread*22,(15+spread*22)*.43,"#fff5ce75",1.12);
  }
  if(!reduced && bright) {
    for(let i=0;i<6;i++) {
      const a=i*TAU/6+effect.start*.31;
      const sx=Math.cos(a)*(14+spread*30), sy=Math.sin(a)*(6+spread*13)-spread*18;
      glint(ctx,sx,sy,2.1+(i%3)*(1-f),i%2?"#fff4d2":gold);
    }
  }
  ctx.restore();
}

export class HopRenderer {
  private width=0;
  private height=0;
  private world?: World;
  private cache = document.createElement("canvas");
  private plates = new Map<World,HTMLImageElement>();
  private cachedPlate?: HTMLImageElement;
  private effects: Feedback[] = [];
  private camera: { x: number; y: number; scale: number } | undefined;

  constructor(private readonly canvas: HTMLCanvasElement) {}

  reset() {
    this.camera = undefined;
    this.effects = [];
  }

  cue(event: Event, run: Run, now: number) {
    const kind=event.type;
    if(kind==="failed" || kind==="complete") return;
    const point=kind==="light" ? run.platforms.find(p=>p.id===event.id)?.light : run.player;
    if(point) this.effects.push({kind,point:{x:point.x,y:point.y,z:point.z},start:now});
  }

  draw(run: Run, character: Spirit, dt: number, clock: number, reduced: boolean, showcase: boolean) {
    const canvas=this.canvas, ctx=canvas.getContext("2d");
    const w=canvas.clientWidth, h=canvas.clientHeight;
    if(!ctx || !w || !h) return;
    let plate=this.plates.get(run.world);
    if(!plate) {
      plate=new Image();
      plate.src=worldArt[run.world];
      this.plates.set(run.world,plate);
    }
    const loaded=plate.complete && plate.naturalWidth>0?plate:undefined;
    const widthChanged=w!==this.width || h!==this.height;
    if(widthChanged || run.world!==this.world || loaded!==this.cachedPlate) {
      const dpr=Math.min(devicePixelRatio,1.75);
      this.width=w; this.height=h; this.world=run.world;
      canvas.width=this.cache.width=Math.round(w*dpr);
      canvas.height=this.cache.height=Math.round(h*dpr);
      ctx.setTransform(dpr,0,0,dpr,0,0);
      const cached=this.cache.getContext("2d")!;
      cached.setTransform(dpr,0,0,dpr,0,0);
      this.cachedPlate=loaded;
      if(loaded) paintBackdrop(cached,w,h,loaded);
      else background(cached,w,h,run.world);
    }
    ctx.drawImage(this.cache,0,0,w,h);
    const time=reduced?0:clock;
    atmosphere(ctx,w,h,time,run.world,!!loaded);
    const source=currentPlatform(run), next=nextPlatform(run);
    const lead=next?platformAt(next,run.elapsed):run.player;
    const base=platformAt(source,run.elapsed);
    const orient=(x:number,y:number) => ({ x:(x-y)*.88,y:-(x+y)*.46 });
    const a=orient(base.x,base.y), b=orient(lead.x,lead.y), mid=orient(run.player.x,run.player.y);
    const desiredScale = Math.min(w / (Math.abs(b.x-a.x)+218), h/370, showcase?1.62:1.54);
    const desiredX = mid.x*.20+a.x*.31+b.x*.49;
    const desiredY = mid.y*.18+a.y*.34+b.y*.48;
    if (!this.camera || widthChanged) this.camera={x:desiredX,y:desiredY,scale:desiredScale};
    const camera=this.camera;
    const ease=1-Math.exp(-Math.min(dt,.1)*(reduced?10:4.5));
    camera.x+=(desiredX-camera.x)*ease;
    camera.y+=(desiredY-camera.y)*ease;
    camera.scale+=(desiredScale-camera.scale)*ease;
    const s=camera.scale, biasY = h*(showcase?.729:w<450?.627:.68);
    const project=(x:number,y:number,z:number) => {
      const q=orient(x,y);
      return { x:w*.50+(q.x-camera.x)*s, y:biasY+(q.y-camera.y-z)*s };
    };
    const visible=run.platforms.filter(p=>p.id>=run.current-1 && p.id<=run.current+2).reverse();
    for(const p of visible) {
      const anchor=platformAt(p,run.elapsed);
      const {x,y}=project(anchor.x,anchor.y,p.z);
      const target=p.id===next?.id, current=p.id===run.current;
      const phase=phaseAt(p,run.elapsed-run.arrived);
      let opacity=current || target ? 1 : .52;
      if(target && !phase.solid) opacity=.24;
      else if(target && p.surface==="phase" && phase.remaining<.12) opacity=.78;
      platformArt(ctx,p,x,y,s,{current,target,opacity,goal:!showcase && run.mode!=="endless" && p===run.platforms.at(-1),time});
      if(p.light && !p.light.taken && target) {
        const point=project(p.light.x,p.light.y,p.light.z+Math.sin(time*2.6)*2);
        glow(ctx,point.x,point.y,16*s,"#ffdb83","a0");
        glint(ctx,point.x,point.y,8*s,"#ffe9ad");
        glint(ctx,point.x,point.y,4.5*s,"#fffbed");
      }
    }
    while(this.effects.length>0 && clock-this.effects[0].start>.65) this.effects.shift();
    let joy=0;
    for(const effect of this.effects) {
      const f=Math.max(0,(clock-effect.start)/lifetime[effect.kind]);
      if(f>=1) continue;
      const ep=project(effect.point.x,effect.point.y,effect.point.z);
      paintImpact(ctx,effect,ep.x,ep.y,s,f,reduced);
      if(effect.kind==="perfect") joy=Math.max(joy,(1-f)**.8);
    }
    const player=project(run.player.x,run.player.y,run.player.z);
    if(run.stage!=="falling" && run.stage!=="failed" || run.player.z>-55) {
      const idling=run.stage==="ready" && !reduced;
      const breath=idling?.018*Math.sin(time*2.8):0;
      const charge=run.stage==="charging"?run.charge:0;
      const flight=run.flight?Math.min(1,run.flight.time/run.flight.landing):0;
      let stretch=breath;
      if(run.stage==="charging") stretch=-.10-.35*Math.sqrt(charge);
      if(run.stage==="landing") stretch=-.39*(run.settle/15)**1.55;
      if(run.flight) stretch=.35*Math.exp(-flight*6.7)-.15*flight**4;
      const lean=run.stage==="flight"?Math.sign(run.flight!.vx-run.flight!.vy)*(.245-flight*.11):run.stage==="falling"?.35:0;
      const air=run.flight?Math.sin(flight*Math.PI)**.45:0;
      if(!run.flight) oval(ctx,player.x,player.y+.9,24*s,5.4*s,"#04181e8f");
      if(run.stage==="charging") {
        ring(ctx,player.x,player.y+1,30*s,9*s,"#ecdd9f45",1.2);
        ctx.beginPath(); ctx.ellipse(player.x,player.y+1,30*s,9*s,0,-Math.PI/2,-Math.PI/2+TAU*charge);
        ctx.lineWidth=2; ctx.lineCap="round"; ctx.strokeStyle="#ffe7ae"; ctx.stroke();
      }
      if(run.flight && !reduced && flight>.02 && flight<.81) {
        glow(ctx,player.x-lean*18*s,player.y+6*s,(9+air*4)*s,"#c0f9b9","3e");
        oval(ctx,player.x-lean*(27+air*15)*s,player.y+(5+air*7)*s,s*1.44,s*1.08,"#e1f4bc92");
      }
      paintSpirit(ctx,character,player.x,player.y-(reduced?0:joy*2.1*s),s*(showcase?1.17:1.08),{stretch,lean,time,air,charge,joy});
    }
  }
}
