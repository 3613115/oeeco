import type { World } from "./levels";

export const worldArt: Record<World,string> = {
  garden: "/assets/hopscape/moon-garden.webp",
  town: "/assets/hopscape/lantern-town.webp",
  shrine: "/assets/hopscape/celestial-shrine.webp",
};

const TAU = Math.PI * 2;
const palettes = {
  garden: ["#080f1a", "#142d39", "#284a4d", "#102b31", "#102228", "#08212a", "#091a21", "#b5ecd4"],
  town: ["#171321", "#3a2736", "#765046", "#352b36", "#2a222e", "#211b29", "#171723", "#ffcf9c"],
  shrine: ["#10142d", "#2a2851", "#665b89", "#363653", "#292942", "#302a53", "#171c38", "#d4c8ff"],
} as const;
const mix = (x: number, y: number, a: number) => x + (y - x) * a;

export function oval(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string | CanvasGradient, angle = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, w, h, angle, 0, TAU);
  ctx.fillStyle = fill;
  ctx.fill();
}

export function shape(ctx: CanvasRenderingContext2D, points: [number, number][], fill: string | CanvasGradient) {
  ctx.beginPath();
  points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

export function glow(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string, opacity = "66") {
  const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
  light.addColorStop(0, color + opacity);
  light.addColorStop(1, color + "00");
  oval(ctx, x, y, radius, radius, light);
}

export function glint(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  shape(ctx, [[x,y-r],[x+r*.22,y-r*.2],[x+r*.72,y],[x+r*.22,y+r*.2],[x,y+r],[x-r*.22,y+r*.2],[x-r*.72,y],[x-r*.22,y-r*.2]], color);
}

function rng(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function ridge(ctx: CanvasRenderingContext2D, w: number, h: number, base: number, amplitude: number, fill: string, seed: number) {
  const next = rng(seed);
  ctx.beginPath();
  ctx.moveTo(-w * .1, base);
  for (let i = 0; i < 15; i++) {
    const x = w * i / 13;
    ctx.quadraticCurveTo(x - w * .04, base - next() * amplitude, x, base - next() * amplitude);
  }
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.fillStyle = fill;
  ctx.fill();
}

function pine(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, seed: number, color: string, light: string) {
  const next = rng(seed);
  const lean = (next() - .5) * .47;
  shape(ctx, [[x - size*.045,y],[x+lean*size,y-size*.86],[x+size*.045,y]], color);
  for (let tier = 0; tier < 7; tier++) {
    const f = tier / 7;
    const yy = y - size * (.25 + f * .68);
    const xx = x + lean * size * (.26 + f*.79) + (next() - .5) * size * .18;
    const span = size * (1 - f*.91) * (.29 + next()*.21);
    ctx.beginPath();
    ctx.moveTo(xx - span, yy + span*.24);
    ctx.quadraticCurveTo(xx - span*.8, yy - span*.72, xx + span*.15, yy - span*.45);
    ctx.quadraticCurveTo(xx + span*.83, yy-span*.27, xx+span, yy+span*.15);
    ctx.quadraticCurveTo(xx+span*.35, yy+span*.48, xx-span, yy+span*.24);
    ctx.fillStyle = color;
    ctx.fill();
    for (let i=0; i<10; i++) {
      const ox = (next()-.5)*span*1.5;
      oval(ctx, xx+ox, yy-span*.14+next()*span*.28- Math.abs(ox)*.05, (.1+next()*.25)*span, span*.04, light, (next()-.5)*.44);
    }
  }
}

function gate(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number) {
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(scale, scale);
  for (const side of [-1,1]) {
    const p = side*23;
    shape(ctx, [[p-4,1],[p+5,1],[p+3,-70],[p-3,-70]], "#253d40");
    shape(ctx, [[p-4,1],[p-1,1],[p-1,-70],[p-3,-70]], "#497270");
    ctx.fillStyle = "#1a3135";
    ctx.fillRect(p-6,-8,12,8);
  }
  ctx.fillStyle = "#304e50";
  ctx.fillRect(-37,-55,74,6);
  shape(ctx, [[-46,-80],[-26,-73],[26,-73],[46,-80],[41,-70],[26,-66],[-26,-66],[-41,-70]], "#172c34");
  shape(ctx, [[-46,-80],[-26,-73],[26,-73],[46,-80],[34,-76],[-34,-76]], "#497370");
  ctx.fillStyle = "#668876";
  ctx.fillRect(-3,-69,6,16);
  ctx.restore();
}

function house(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, seed: number, far: boolean) {
  const next = rng(seed);
  const dy = size*(.48+next()*.28);
  const roof = far ? "#352b3b" : "#201f2d";
  shape(ctx, [[x-size*.51,y],[x-size*.51,y-dy],[x+size*.41,y-dy*1.15],[x+size*.41,y+size*.05]], far ? "#4c3743" : "#352b36");
  shape(ctx, [[x-size*.7,y-dy*.9],[x-size*.46,y-dy*1.13],[x-size*.23,y-dy*1.65],
    [x+size*.13,y-dy*1.76],[x+size*.44,y-dy*1.28],[x+size*.68,y-dy*1.2],[x+size*.42,y-dy*.99],[x-size*.41,y-dy*.81]],roof);
  for(let i=0;i<6;i++) {
    ctx.beginPath();
    ctx.moveTo(x-size*.49+i*size*.16,y-dy*(.94+i*.04));
    ctx.lineTo(x-size*.23+i*size*.07,y-dy*(1.58+i*.023));
    ctx.strokeStyle = far ? "#71526038" : "#a579714a";
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  for(let i=0;i<3;i++) {
    const wx = x + size * (-.35+i*.25);
    const wy = y - dy*.62;
    glow(ctx,wx+size*.06,wy+size*.08,size*.26,"#ffc283","2e");
    ctx.fillStyle = next() > .17 ? "#e6a56f" : "#745457";
    ctx.fillRect(wx,wy,size*.13,size*.21);
    ctx.fillStyle = "#684347";
    ctx.fillRect(wx+size*.055,wy,size*.022,size*.21);
    ctx.fillRect(wx,wy+size*.096,size*.13,size*.021);
  }
}

function pagoda(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(s,s);
  for (let i=0;i<4;i++) {
    const width = 49-i*10;
    const yy = -i*27;
    shape(ctx, [[-width*.56,yy],[-width*.5,yy-24],[width*.5,yy-24],[width*.56,yy]], "#302e4a");
    for(const n of [-1,1]) {
      ctx.fillStyle = "#b69dce";
      ctx.fillRect(n*width*.25-1.5,yy-17,3,8);
    }
    shape(ctx, [[-width,yy-21],[-width*.65,yy-24],[-width*.15,yy-39],[width*.15,yy-39],
      [width*.65,yy-24],[width,yy-21],[width*.7,yy-16],[-width*.7,yy-16]], "#201f3d");
    shape(ctx, [[-width,yy-21],[-width*.65,yy-24],[-width*.15,yy-39],[width*.15,yy-39],[width*.65,yy-24],[width,yy-21],
      [width*.57,yy-22],[width*.10,yy-37],[-width*.10,yy-37],[-width*.57,yy-22]], "#8479a2");
  }
  ctx.fillStyle="#9f8bb7";
  ctx.fillRect(-1,-136,2,16);
  ctx.restore();
}

function plant(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, seed: number, blossom: boolean) {
  const next = rng(seed);
  for(let i=0;i<12;i++) {
    const dx = (next()-.5)*s*1.24;
    const h = s*(.15+next()*.7);
    ctx.beginPath();
    ctx.moveTo(x+dx*.22,y+next()*s*.1);
    ctx.quadraticCurveTo(x+dx*.41,y-h*.66,x+dx,y-h);
    ctx.quadraticCurveTo(x+dx*.62,y-h*.43,x+dx*.30,y);
    ctx.fillStyle = ["#183b3a","#24534a","#386155","#153234"][i%4];
    ctx.fill();
    if(blossom && i%4===0) {
      oval(ctx,x+dx,y-h,s*.044,s*.031,"#d398a7",-.23);
      oval(ctx,x+dx-s*.017,y-h-s*.010,s*.024,s*.039,"#e9afbc",-.54);
    }
  }
}

function cloudbank(ctx: CanvasRenderingContext2D, w: number, y: number, pitch: number, color: string, seed: number) {
  const next=rng(seed);
  ctx.beginPath();
  ctx.moveTo(-pitch,y);
  for(let x=-pitch;x<w+pitch;x+=pitch) {
    const height=pitch*(.09+next()*.24);
    ctx.bezierCurveTo(x+pitch*.13,y-height*.17,x+pitch*.34,y-height,x+pitch*.59,y-height*.72);
    ctx.bezierCurveTo(x+pitch*.83,y-height*.65,x+pitch*.86,y-height*.03,x+pitch,y);
  }
  ctx.lineTo(w+pitch,y+pitch*.67);
  ctx.lineTo(-pitch,y+pitch*.67);
  ctx.closePath();
  ctx.fillStyle=color;
  ctx.fill();
}

export function paperLantern(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  glow(ctx,x,y-s*.41,s*1.36,"#ffb860","48");
  ctx.fillStyle="#25322e";
  ctx.fillRect(x-s*.1,y-s*.17,s*.2,s*.59);
  ctx.fillStyle="#82705a";
  ctx.fillRect(x-s*.29,y-s*.71,s*.58,s*.52);
  ctx.fillStyle="#ffd28e";
  ctx.fillRect(x-s*.22,y-s*.64,s*.44,s*.37);
  ctx.fillStyle="#845537";
  ctx.fillRect(x-s*.026,y-s*.64,s*.052,s*.37);
  ctx.fillRect(x-s*.22,y-s*.48,s*.44,s*.04);
  shape(ctx,[[x-s*.45,y-s*.71],[x-s*.22,y-s*.81],[x,y-s],[x+s*.22,y-s*.81],[x+s*.45,y-s*.71]],"#46514a");
  shape(ctx,[[x-s*.45,y-s*.71],[x,y-s],[x+s*.10,y-s*.81],[x-s*.16,y-s*.73]],"#87917b");
}

export function background(ctx: CanvasRenderingContext2D, w: number, h: number, world: World) {
  const p = palettes[world];
  const next = rng(5212);
  const line = h*.52;
  const u = Math.min(w*.16,h*.21);
  const sky = ctx.createLinearGradient(0,0,0,line);
  sky.addColorStop(0,p[0]); sky.addColorStop(.68,p[1]); sky.addColorStop(1,p[2]);
  ctx.fillStyle=sky; ctx.fillRect(0,0,w,h);
  const mx = w*(w < 450 ? .70 : .72), my = h*.233, r = u*.55;
  glow(ctx,mx,my,r*3.5,p[7],"40");
  for(let i=0;i<128;i++) {
    const x=next()*w, y=next()*line, size=(.25+next()*.95);
    oval(ctx,x,y,size,size,p[7]+(i%4===0?"ae":"54"));
  }
  for(const [x,y] of [[.20,.21],[.32,.30],[.88,.25],[.59,.12],[.13,.37]]) glint(ctx,x*w,y*h,2.1+p.length*.13,p[7]+"9b");
  const moon=ctx.createLinearGradient(mx-r,my-r,mx+r,my+r);
  moon.addColorStop(0,"#fff3c6"); moon.addColorStop(.55,world==="shrine"?"#eadcf9":"#e5e4b5"); moon.addColorStop(1,p[7]);
  oval(ctx,mx,my,r,r,moon);
  ctx.save();
  ctx.beginPath(); ctx.arc(mx,my,r,0,TAU); ctx.clip();
  for(let i=0;i<86;i++) {
    const x=mx+(next()-.5)*r*2, y=my+(next()-.5)*r*2;
    oval(ctx,x,y,.6+next()*r*.26,.33+next()*r*.09,i%3===0?"#fbefbc37":"#607d7221",-.35);
  }
  ctx.restore();
  for(let i=0;i<8;i++) {
    const x = w*(.38+next()*.62), y = my+r*(.44+next()*.75);
    oval(ctx,x,y,u*(.4+next()*1.3),.4+next()*1.7,p[7]+"19");
  }
  ridge(ctx,w,h,line*.94,line*.35,p[3],21);
  ridge(ctx,w,h,line*1.01,line*.22,p[4],42);
  if(world==="garden") {
    for(let i=0;i<27;i++) {
      const x=w*(i/26+(next()-.5)*.027);
      pine(ctx,x,line+next()*7,u*(.15+next()*.56),21+i,"#12282d","#56807a33");
    }
    for(const [x,s] of [[.04,.99],[.14,.58],[.94,.93],[.98,1.34]]) pine(ctx,w*x,line+8,u*s,Math.round(x*437),"#0e2227","#50756c39");
    gate(ctx,w*.80,line+4,u*.0105);
  } else if(world==="town") {
    for(let i=0;i<17;i++) house(ctx,w*i/16,line+u*.03,u*(.29+next()*.20),i*32,true);
    for(let i=0;i<9;i++) house(ctx,w*i/8,line+u*.11,u*(.42+next()*.43),i*73,false);
  } else {
    for(let i=0;i<17;i++) {
      const x=next()*w, y=line+u*(next()-.5)*.72;
      oval(ctx,x,y,u*(.46+next()*.73),u*(.09+next()*.11),"#a994c02f");
    }
    pagoda(ctx,w*.81,line+u*.02,u*.0075);
    pagoda(ctx,w*.17,line+u*.14,u*.005);
    pagoda(ctx,w*.94,line+u*.09,u*.004);
  }
  const ground=ctx.createLinearGradient(0,line,0,h);
  ground.addColorStop(0,world==="garden"?"#2d5455":world==="town"?"#594044":"#666087");
  ground.addColorStop(.37,p[5]); ground.addColorStop(1,p[6]);
  ctx.fillStyle=ground; ctx.fillRect(0,line,w,h-line);
  if(world==="garden") {
    for(let i=0;i<450;i++) {
      const depth=next()**1.65, x=next()*w, y=mix(line,h,depth);
      const column=Math.max(0,1-Math.abs(x-mx)/(u*(.43+depth*.86)));
      const length=(.06+next()*.57)*u*(.25+depth);
      oval(ctx,x,y,length,.26+depth*next()*1.6,p[7]+(column>.4 && i%3!==0 ? "43" : ["28","13","08"][i%3]));
    }
    for(let i=0;i<23;i++) {
      const side = i%2 ? 1 : 0;
      const x = w*(side ? .79+next()*.22 : next()*.24);
      const y = line+(h-line)*next(), size = u*(.023+next()*.09)*(y/h+.4);
      oval(ctx,x,y,size*1.31,size*.47,"#0617198a");
      oval(ctx,x,y-1,size,size*.42,"#3f7661");
      shape(ctx,[[x,y-1],[x+size,y+size*.32],[x+size*.81,y+size*.37]],"#193c39");
      if(i%3===0) lotus(ctx,x,y-1,size*.57);
    }
    for(let i=0;i<8;i++) {
      const right=i%2===0, x=w*(right ? .905+next()*.10 : next()*.13);
      const y=h*(.69+next()*.38), s=u*(.17+next()*.54);
      plant(ctx,x,y,s,i*31,i%3===0);
    }
  } else if(world==="town") {
    for(let row=0;row<4;row++) {
      const y=line+(row+1)*h*.127;
      const scale=u*(.54+row*.22);
      for(let i=0;i<8;i++) {
        const x=w*(i%2===0 ? next()*.35 : 1-next()*.34);
        house(ctx,x,y+next()*scale*.17,scale*(.64+next()*.42),i+row*31,row<2);
      }
    }
  } else {
    for(let row=0;row<7;row++) {
      const y=line + h*(.045+row*.092);
      const width=u*(.9+row*.35);
      cloudbank(ctx,w,y,width,["#b8abc948","#8e87bd58","#ada1cb16","#aea1d442"][row%4],50+row);
      cloudbank(ctx,w,y+h*.031,width*.71,"#27284f50",12+row);
    }
  }
  const vignette=ctx.createRadialGradient(w*.52,h*.45,u*.6,w*.51,h*.48,Math.max(w,h)*.63);
  vignette.addColorStop(.4,"#07121900"); vignette.addColorStop(1,"#030a13ab");
  ctx.fillStyle=vignette; ctx.fillRect(0,0,w,h);
}

export function lotus(ctx: CanvasRenderingContext2D,x: number,y: number,s: number) {
  glow(ctx,x,y,s*2.2,"#f5a8be","27");
  for(let i=0;i<5;i++) {
    const xx=(i-2)*s*.35, yy=Math.abs(i-2)*s*.15;
    oval(ctx,x+xx,y+yy-s*.5,s*.24,s*.63,i%2===0?"#d095ad":"#ebbac8", (i-2)*.40);
  }
  for(let i=0;i<3;i++) oval(ctx,x+(i-1)*s*.35,y-s*.16,s*.29,s*.56,i===1?"#ffe0d8":"#e6aec7",(i-1)*.84);
  oval(ctx,x,y-s*.28,s*.17,s*.19,"#fff2b9");
}

export function paintBackdrop(ctx: CanvasRenderingContext2D,w: number,h: number,plate: HTMLImageElement) {
  const ratio=plate.naturalWidth/plate.naturalHeight;
  const height=Math.max(h,w/ratio);
  const width=height*ratio;
  ctx.drawImage(plate,(w-width)*.59,(h-height)*.29,width,height);
  const shade=ctx.createLinearGradient(0,0,0,h);
  shade.addColorStop(0,"#07151a06");
  shade.addColorStop(.34,"#05131b0c");
  shade.addColorStop(.74,"#07151a14");
  shade.addColorStop(1,"#050d1857");
  ctx.fillStyle=shade;
  ctx.fillRect(0,0,w,h);
}

export function atmosphere(ctx: CanvasRenderingContext2D,w: number,h: number,t: number,world: World,painted: boolean) {
  const color=palettes[world][7];
  for(let i=0;i<(world==="garden"?18:9);i++) {
    const x=w*((.17+i*.173)%1)+Math.sin(t*.38+i*2)*12;
    const y=h*(.37+(i*.137)% .58)+Math.cos(t*.48+i)*10;
    const a = .36+Math.sin(t*1.17+i)*.31;
    ctx.globalAlpha=a;
    const light=i%3===0?"#ffe1a0":color;
    glow(ctx,x,y,7+(i%3)*2,light,"69");
    oval(ctx,x,y,.72+(i%3)*.32,.81,light);
  }
  if(world==="garden") {
    for(let i=0;i<19;i++) {
      const x=w*((i*.307+.04)%1), y=h*(.53+(i*.137)% .46);
      ctx.globalAlpha=(Math.sin(t*.8+i)+1)*.12;
      oval(ctx,x+Math.sin(t*.4+i)*6,y,8+(i%4)*8,.54,color);
    }
    ctx.globalAlpha=1;
    if(painted) return;
    const u=Math.min(w*.16,h*.21);
    for(const [x,y,s] of [[.03,.83,.54],[.972,.875,.6],[.044,.99,.52]]) {
      ctx.save();
      ctx.translate(w*x,h*y);
      ctx.rotate(Math.sin(t*.69+x*16)*.043);
      plant(ctx,0,0,u*s,Math.round(x*223),true);
      ctx.restore();
    }
    for(const [x,y,s] of [[.91,.715,.225],[.115,.829,.267]]) {
      paperLantern(ctx,w*x,h*y,u*s);
      ctx.globalAlpha=.58+Math.sin(t*4+x*14)*.21+Math.cos(t*7+x*8)*.13;
      glow(ctx,w*x,h*y-u*s*.44,u*s*1.63,"#ffc875","48");
      ctx.globalAlpha=1;
    }
  } else if(painted) {
    for(let i=0;i<6;i++) {
      const x=w*((i*.227+.13)%1)+Math.sin(t*.19+i)*19, y=h*(.44+(i*.137)% .46);
      ctx.save();
      ctx.translate(x,y);
      ctx.scale(1,.18);
      ctx.globalAlpha=.22+Math.sin(t*.37+i)*.13;
      glow(ctx,0,0,Math.max(40,w*.19),color,"31");
      ctx.restore();
    }
  } else {
    for(let i=0;i<12;i++) {
      const x=w*((i*.171+.07)%1)+Math.sin(t*.23+i)*16, y=h*(.53+(i*.131)% .41);
      ctx.globalAlpha=(Math.sin(t*.51+i)+1)*.068;
      oval(ctx,x,y,w*(.06+(i%4)*.024),3+(i%3)*1.6,color);
    }
  }
  ctx.globalAlpha=1;
}
