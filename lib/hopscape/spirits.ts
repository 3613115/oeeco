import type { Spirit } from "./save";
import { glint, glow, oval, shape } from "./scenery";

export type SpiritPose = {
  stretch?: number; lean?: number; time?: number; air?: number; charge?: number; joy?: number;
};

const colors: Record<Spirit, [light: string, body: string, shadow: string]> = {
  lantern: ["#ddf9bf", "#83c692", "#234d50"],
  fox: ["#fff1cc", "#eaa170", "#75484a"],
  rabbit: ["#fff8f2", "#bfc6ea", "#524b78"],
  firefly: ["#fff9c6", "#b9d384", "#455846"],
  star: ["#fff0c7", "#efab9e", "#824e69"],
  celestial: ["#fbf0ff", "#aa9fe7", "#493d78"],
};

function glaze(ctx: CanvasRenderingContext2D, light: string, body: string, shadow: string) {
  const fill = ctx.createLinearGradient(-16,-39,17,3);
  fill.addColorStop(0,light);
  fill.addColorStop(.51,body);
  fill.addColorStop(1,shadow);
  return fill;
}

function eyes(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, dark: string, blink: number, glance: number) {
  if (blink < .15) {
    oval(ctx,x,y,size,.8,dark);
    return;
  }
  oval(ctx,x,y,size*1.07,size*1.29*blink,"#fffae0");
  oval(ctx,x+glance,y+.44,size*.81,size*1.06*blink,dark);
  oval(ctx,x+glance+1.19,y-1.31*blink,size*.26,size*.25*blink,"#fffff1");
  if (size>4) oval(ctx,x+glance-1.39,y+1.58*blink,size*.105,size*.12*blink,"#e7ffe28a");
}

function smile(ctx: CanvasRenderingContext2D, x: number, y: number, joy: number, dark: string) {
  ctx.beginPath();
  ctx.moveTo(x-4.9,y-1);
  ctx.quadraticCurveTo(x,y+2.7+joy*3.6,x+4.9,y-1);
  ctx.lineWidth=1.17;
  ctx.lineCap="round";
  ctx.strokeStyle=dark;
  ctx.stroke();
  if(joy>.38) oval(ctx,x,y+2,2.1,1.15,"#df8e93");
}

function frog(ctx: CanvasRenderingContext2D, celestial: boolean, pose: Required<SpiritPose>, blink: number) {
  const [light,body,shadow] = colors[celestial ? "celestial" : "lantern"];
  const skin=glaze(ctx,light,body,shadow);
  const { air, charge, joy, lean, time } = pose;
  const side=lean<-.025?-1:1;
  const look=lean*5.2;
  glow(ctx,0,-17,33,body,celestial?"61":"42");
  if(celestial) {
    ctx.beginPath();
    ctx.ellipse(0,-40,13,3.6,-.15,0,Math.PI*2);
    ctx.strokeStyle="#ffde9d";
    ctx.lineWidth=1.2;
    ctx.stroke();
    glint(ctx,12,-42,3.1,"#fff4bc");
  }
  // The hind legs extend below the body in flight and fold out beside it on contact.
  for (const sign of [-1,1]) {
    const flex=sign===side?1:.65;
    const kneeX=sign*(16+charge*3.8+air*3);
    const kneeY=-8+air*3.7;
    oval(ctx,kneeX,kneeY,10-flex*air,6.9,skin,sign*(.30+air*.34));
    const footX=sign*(18+charge*2.9+air*5.5);
    const footY=-2+air*(3+2*flex);
    oval(ctx,footX,footY,6.65,2.9,skin,sign*(.13+air*.42));
    oval(ctx,footX+sign*1.9,footY+.04,2.6,1.24,light+"89",sign*.22);
  }
  oval(ctx,0,-13.15,18.45,12.5,skin);
  const belly=ctx.createRadialGradient(-3,-17,1,0,-11,17);
  belly.addColorStop(0,"#fff0c7");
  belly.addColorStop(.64,celestial?"#ead2e7":"#d2d999");
  belly.addColorStop(1,body+"23");
  oval(ctx,.4,-10.9,13.15,9.1,belly,-.09);

  ctx.beginPath();
  ctx.moveTo(-21,-22);
  ctx.bezierCurveTo(-23,-27,-22,-33,-17.5,-36.4);
  ctx.bezierCurveTo(-13,-39.5,-7,-38,-3,-33.4);
  ctx.quadraticCurveTo(0,-32,3,-33.4);
  ctx.bezierCurveTo(8,-38.7,14,-39.5,18,-36.3);
  ctx.bezierCurveTo(22.7,-33.1,23,-27,21,-22);
  ctx.bezierCurveTo(21,-13,11,-11.9,0,-12);
  ctx.bezierCurveTo(-11,-11.9,-20,-13,-21,-22);
  ctx.fillStyle=skin;
  ctx.fill();
  ctx.lineWidth=.85;
  ctx.strokeStyle=light+"87";
  ctx.stroke();
  oval(ctx,-14,-34.2,4.7,1.19,"#fcffdf73",-.35);
  oval(ctx,12.5,-35,3.7,1.06,"#fcffdf46",.2);
  const face=celestial?"#292344":"#112e35";
  eyes(ctx,-12.9+look*.22,-28.9,5.68,face,blink,look);
  eyes(ctx,12.9+look*.22,-28.9,5.54,face,blink,look);
  oval(ctx,-15.2,-21.2,3.4,1.6,"#f4a293a3",-.18);
  oval(ctx,15.2,-21.2,3.4,1.6,"#f4a293a3",.18);
  oval(ctx,-2.35+look,-23.2,.85,.64,shadow);
  oval(ctx,2.05+look,-23.2,.85,.64,shadow);
  smile(ctx,look,-19.5,joy,face);
  for (const sign of [-1,1]) {
    const x=sign*(11.4+air*7.2+joy*4.4);
    const y=-8.7-air*6.8-joy*7.1+charge*3.6;
    oval(ctx,x,y,3.65,6.25,skin,sign*(-.18-air*.81-joy*.58));
    oval(ctx,x+sign*1.1,y+2.1,2.5,1.51,light+"88",sign*.32);
  }
  // A gold collar and tiny lamp carry the same motif into the menu mark.
  ctx.beginPath();
  ctx.moveTo(-9.9,-14.7);
  ctx.quadraticCurveTo(0,-10.75,9.4,-15);
  ctx.strokeStyle=celestial?"#7e669a":"#566646";
  ctx.lineWidth=1.47;
  ctx.stroke();
  const lampX=1+Math.sin(time*3.1)*(.56+air*.94)+look*.58;
  glow(ctx,lampX,-10,8.5,"#ffd27d","86");
  oval(ctx,lampX,-10,2.98,3.4,"#aa6c3f");
  oval(ctx,lampX,-10.1,2.01,2.5,"#ffe5a0");
  glint(ctx,lampX,-10.1,1.61,"#fff6ca");
}

function companion(ctx: CanvasRenderingContext2D, spirit: Spirit, pose: Required<SpiritPose>, blink: number) {
  const [light,body,shadow]=colors[spirit];
  const skin=glaze(ctx,light,body,shadow);
  const {air,joy,lean,time}=pose;
  glow(ctx,0,-21,31,body,"42");
  if(spirit==="fox") {
    ctx.beginPath();
    ctx.moveTo(5,-6);
    ctx.bezierCurveTo(-13,4,-41,-1,-33,-25);
    ctx.bezierCurveTo(-26,-15,-12,-22,-12,-15);
    ctx.bezierCurveTo(-9,-8,-1,-12,5,-6);
    ctx.fillStyle=skin;
    ctx.fill();
    shape(ctx,[[-18,-27],[-16,-45],[-3,-33],[6,-34],[17,-45],[19,-27]],skin);
    shape(ctx,[[-14,-30],[-14,-40],[-7,-33]],"#ca777e");
    shape(ctx,[[11,-33],[16,-40],[16,-30]],"#ca777e");
  }
  if(spirit==="rabbit") {
    for(const side of [-1,1]) {
      const angle=side*(.23+air*.27);
      oval(ctx,side*8,-37,5.2,14,skin,angle);
      oval(ctx,side*8,-39.5,2.1,8,"#e7abc5",angle);
    }
    oval(ctx,-13,-5,5.6,5.6,light);
  }
  if(spirit==="firefly") {
    const flap=Math.sin(time*10)*.20;
    for(const side of [-1,1]) {
      oval(ctx,side*16,-18,7.2,12.2,body+"72",side*(.63+flap));
      oval(ctx,side*18,-18,3.8,8.3,light+"68",side*(.63+flap));
      ctx.beginPath();
      ctx.moveTo(side*5,-24);
      ctx.quadraticCurveTo(side*8,-41,side*14,-36);
      ctx.lineWidth=1.5;
      ctx.strokeStyle=body;
      ctx.stroke();
      glow(ctx,side*14,-36,6,light,"73");
      oval(ctx,side*14,-36,2.3,2.3,light);
    }
  }
  if(spirit==="star") {
    const points: [number,number][]=[];
    for(let i=0;i<10;i++) {
      const a=i*Math.PI/5-Math.PI/2, r=i%2?15:24;
      points.push([Math.cos(a)*r,-22+Math.sin(a)*r]);
    }
    ctx.beginPath();
    for(let i=0;i<points.length;i++) {
      const [x,y]=points[i], [nx,ny]=points[(i+1)%points.length];
      const [px,py]=points[(i+points.length-1)%points.length];
      const mx=x+(px-x)*.19, my=y+(py-y)*.19;
      if(i===0) ctx.moveTo(mx,my);
      else ctx.lineTo(mx,my);
      ctx.quadraticCurveTo(x,y,x+(nx-x)*.19,y+(ny-y)*.19);
    }
    ctx.closePath();
    ctx.fillStyle=skin;
    ctx.fill();
  } else {
    oval(ctx,-10,-2+air*2.5,5.2,2.9,skin,-.38);
    oval(ctx,10,-2+air*2.5,5.2,2.9,skin,.38);
    oval(ctx,0,-15,spirit==="firefly"?13:17,15.1,skin);
    if(spirit==="fox") oval(ctx,0,-13,13,7.7,"#ffe5afbf");
    if(spirit==="firefly") glow(ctx,0,-6,10,light,"d6");
  }
  const glance=lean*4.9;
  const by=spirit==="star"?-23:-19;
  eyes(ctx,-6.4,by,3.31,shadow,blink,glance);
  eyes(ctx,6.4,by,3.31,shadow,blink,glance);
  oval(ctx,-11,by+3.7,2.6,1.4,"#ee9f9ab5");
  oval(ctx,11,by+3.7,2.6,1.4,"#ee9f9ab5");
  smile(ctx,0,by+6,joy,shadow);
}

export function paintSpirit(ctx: CanvasRenderingContext2D, spirit: Spirit, x: number, y: number, scale: number, pose: SpiritPose = {}) {
  const {stretch=0,lean=0,time=0,air=0,charge=0,joy=0}=pose;
  const blink=1-Math.max(0,1-Math.abs(time%4.21-3.94)/.092);
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(lean);
  ctx.scale(scale*(1-stretch*.59),scale*(1+stretch));
  if(spirit==="lantern" || spirit==="celestial") frog(ctx,spirit==="celestial",{stretch,lean,time,air,charge,joy},blink);
  else companion(ctx,spirit,{stretch,lean,time,air,charge,joy},blink);
  ctx.restore();
}
