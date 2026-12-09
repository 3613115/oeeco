import { berthOpen, classes, type Berth, type Call, type Cargo, type Harbor } from "./model";
import { DEPART_TICKS, DOCK_TICKS, workNeeded } from "./simulation";

type Point = [number, number];
const WIDTH = 900;
const HEIGHT = 594;
const iso = (x: number, y: number, z = 0): Point => [416 + (x - y) * 0.92, 95 + (x + y) * 0.49 - z];
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const between = (a: Point, b: Point, t: number): Point => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
const clamp = (n: number) => Math.min(1, Math.max(0, n));
const smooth = (n: number) => n * n * (3 - 2 * n);
const dockX = { 1: 169, 2: 336, 3: 484, 4: 649 };
const dockY = { 1: 235, 2: 244, 3: 223, 4: 197 };
const dockHeads = { 1: 359, 2: 365, 3: 368, 4: 363 };
const anchorages: Point[] = [[94,402],[205,442],[313,448],[412,424],[505,365],[34,345],[579,387],[689,341]];
const cargoColor = { timber: "#bd8455", grain: "#e0b66b", seafood: "#91c0c3", stone: "#969181", textiles: "#b58fae", metal: "#758a99", machinery: "#929977" };
const vesselStyle = {
  fishing: { length: 37, beam: 13, hue: "#b8664b" },
  coastal: { length: 57, beam: 18, hue: "#3d6a6f" },
  merchant: { length: 72, beam: 23, hue: "#627b56" },
  packet: { length: 64, beam: 18, hue: "#8c566d" },
  freighter: { length: 91, beam: 26, hue: "#455b7c" },
  ocean: { length: 114, beam: 32, hue: "#344f59" },
};
const coast: Point[] = [[-115, 9], [-94, -55], [24, -100], [153, -108], [292, -94], [412, -67],
  [488, -11], [523, 78], [494, 157], [435, 220], [368, 252], [281, 265], [210, 251], [104, 250],
  [27, 229], [-36, 187], [-91, 124], [-124, 59]];
const shore = (scale: number, z = 0) => coast.map(([x, y]) => iso(196 + (x - 196) * scale, 85 + (y - 85) * scale, z));

export function drawHarbor(ctx: CanvasRenderingContext2D, width: number, height: number, harbor: Harbor, time: number, tick: number, postcard = false) {
  const mapWidth = { 1: WIDTH, 2: 1075, 3: 1236 }[harbor.stage];
  const mapHeight = { 1: HEIGHT, 2: 658, 3: 685 }[harbor.stage];
  const scale = Math.max(width / mapWidth, height / mapHeight);
  ctx.resetTransform();
  ctx.fillStyle = "#54aeac";
  ctx.fillRect(0, 0, width, height);
  ctx.setTransform(scale, 0, 0, scale, (width - mapWidth * scale) / 2, (height - mapHeight * scale) / 2);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  function poly(points: Point[], fill: string, stroke?: string, weight = 1) {
    ctx.beginPath();
    points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.lineWidth = weight;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }
  function line(points: Point[], color: string, weight = 1) {
    ctx.beginPath();
    points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.lineWidth = weight;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
  function oval(x: number, y: number, rx: number, ry: number, fill: string, angle = 0) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  function ground(x: number, y: number, a: number, b: number, fill: string, z = 0) {
    poly([iso(x,y,z), iso(x+a,y,z), iso(x+a,y+b,z), iso(x,y+b,z)], fill);
  }
  function block(x: number, y: number, a: number, b: number, Z: number, h: number, colors: [string,string,string], outline = "#463c3330") {
    poly([iso(x,y+b,Z),iso(x+a,y+b,Z),iso(x+a,y+b,Z+h),iso(x,y+b,Z+h)], colors[1], outline);
    poly([iso(x+a,y,Z),iso(x+a,y+b,Z),iso(x+a,y+b,Z+h),iso(x+a,y,Z+h)], colors[2], outline);
    poly([iso(x,y,Z+h),iso(x+a,y,Z+h),iso(x+a,y+b,Z+h),iso(x,y+b,Z+h)], colors[0], outline);
  }
  function road(points: Point[], width: number, color: string) {
    line(points.map(([x,y]) => iso(x,y,13)), color, width);
  }

  // Low-contrast planar colors and short wavelets leave the moving ships legible.
  poly([[-120,96],[277,-84],[1357,28],[1350,272],[740,336],[342,306],[-120,397]], "#64b8b1");
  poly([[-120,540],[179,475],[333,489],[588,442],[1350,345],[1350,895],[-120,895]], "#499fa2");
  for (let index = 0; index < 242; index++) {
    const x = (index * 197.27) % (mapWidth + 200) - 100;
    const y = (index * 83.14) % 738 - 70;
    const length = 8 + index % 15;
    const ripple = Math.sin(time * 0.92 + index * 0.91);
    line([[x + ripple * 5, y], [x + length * 0.52, y + 0.55], [x + length, y - 1.2]],
      index % 5 === 0 ? "#c0e2cf75" : index % 3 === 0 ? "#388e962d" : "#a8d9ca45", index % 5 === 0 ? 1.35 : 0.85);
  }
  poly(shore(1.16, -3), "#74c2b3");
  poly(shore(1.075, -2), "#93cdaf");
  line([...shore(1.057, -2), shore(1.057, -2)[0]], "#cce1b685", 2);
  poly(shore(1.0, -2), "#d8c69a", "#9ec7a3");
  poly(shore(.978, 12), "#9aa778");
  poly(shore(.958, 13), "#b9bf8b");
  poly(shore(.906, 13), "#aab781");
  poly([iso(-99,26,13),iso(-56,-35,13),iso(64,-74,13),iso(261,-78,13),iso(316,-62,13),iso(235,-42,13),
    iso(71,-17,13),iso(-18,72,13),iso(-9,135,13),iso(-60,122,13)], "#a1ae78");

  const coastFace = [[-32,183],[28,226],[103,247],[210,249],[281,262],[365,249],[432,216],[491,155]] as Point[];
  for (let i = 0; i + 1 < coastFace.length; i++) {
    const [x,y] = coastFace[i], [a,b] = coastFace[i+1];
    poly([iso(x,y,1),iso(a,b,1),iso(a,b,12),iso(x,y,12)], i % 2 ? "#a29d83" : "#aaa58a", "#857c6329");
    for (let j = 0.1; j < 1; j += 0.13) {
      const [px,py] = between([x,y],[a,b],j);
      line([iso(px,py,3), iso(px-2,py,7)], "#797d684d");
    }
  }
  line(coastFace.map(([x,y]) => iso(x,y,13)), "#e6d5a7", 3);
  if (harbor.stage >= 2) {
    const district: Point[] = [[436,81],[482,38],[556,30],[622,53],[668,92],[651,149],[611,203],[561,238],[482,230],[437,207]];
    poly(district.map(([x,y]) => iso(x+8,y+10,0)), "#8fcbb0", "#c4dec0");
    poly(district.map(([x,y]) => iso(x,y,1)), "#aaa48a", "#827d6a");
    poly(district.map(([x,y]) => iso(x,y,13)), "#c8c29c", "#a69d79");
    road([[421,175],[491,182],[565,192],[625,156]], 31, "#daccaa");
    road([[470,222],[518,217],[564,219],[610,182]], 1.8, "#8e866c");
    road([[478,224],[521,220],[565,222],[614,183]], 1.1, "#f2dfaf");
  }
  if (harbor.stage === 3) {
    const headland: Point[] = [[576,80],[633,38],[721,9],[789,16],[839,60],[847,109],[813,156],[749,205],[680,226],[602,205],[565,157]];
    poly(headland.map(([x,y]) => iso(x+10,y+14,0)), "#8ec8af", "#b9d9b9");
    poly(headland.map(([x,y]) => iso(x,y,1)), "#948c78", "#776d5b");
    poly(headland.map(([x,y]) => iso(x,y,13)), "#c4bda0", "#857e66");
    road([[588,186],[657,189],[724,164],[788,121]], 32, "#d8c9a8");
    ground(665,115,101,51,"#b6ac90",13);
    const edge = [[610,206],[678,223],[744,204],[808,158]] as Point[];
    line(edge.map(([x,y]) => iso(x,y,12)), "#e7d5ac", 2.5);
  }
  road([[-45,151],[39,176],[142,180],[285,203],[374,194],[449,152],[474,109]], 34, "#c4b58b");
  road([[-45,151],[39,176],[142,180],[285,203],[374,194],[449,152],[474,109]], 26, "#e1cca5");
  road([[88,176],[105,105],[148,68]], 16, "#e1cca5");
  road([[253,196],[249,133],[232,77]], 15, "#d8c69d");
  road([[222,192],[202,228],[189,242]], 24, "#dac49d");
  road([[342,203],[351,236]], 25, "#dac49d");
  for (let i = 0; i < 124; i++) {
    const x = (i * 43.77) % 485 - 66;
    const y = (i * 107.6) % 254 - 49;
    const [a,b] = iso(x,y,13.2);
    oval(a,b,1.2 + i % 3,0.85,i % 3 === 0 ? "#dfd09c75" : "#78895850",-.16);
  }

  function tree(x: number, y: number, size: number, pine = false) {
    const [sx,sy] = iso(x,y,12);
    oval(sx+7*size,sy+4,13*size,5.3*size,"#445d4340",.26);
    line([[sx,sy],[sx-2,sy-20*size]],"#73624a",3*size);
    const sway = Math.sin(time * 1.5 + x) * 1.05;
    if (pine) {
      for (let i = 0; i < 3; i++) {
        const level = sy - (10+i*9.4)*size;
        poly([[sx+(-13+i*3)*size,level+3],[sx+sway,level-25*size],[sx+(13-i*3)*size,level+4],[sx,level+8]],
          ["#416954","#4e7958","#699263"][i]);
      }
    } else {
      oval(sx+sway,sy-24*size,12*size,14*size,"#5d8256");
      oval(sx-4+sway,sy-29*size,8.6*size,10*size,"#83a16a");
      oval(sx+4+sway,sy-22*size,7*size,8*size,"#698f5e");
    }
  }

  function flag(x: number, y: number, z: number, color: string) {
    const [a,b] = iso(x,y,z);
    line([[a,b],[a,b-21]],"#5d6050",1.45);
    const f = Math.sin(time * 3 + x) * 2;
    poly([[a,b-20],[a+7,b-19+f],[a+16,b-21],[a+14,b-13],[a+7,b-12+f],[a,b-14]],color);
  }
  function house(x: number, y: number, a: number, b: number, h: number, type: "office" | "home" | "warehouse" | "cold", large = false) {
    const z = 13;
    const roof = type === "cold" ? ["#759ba0", "#5a8189"] : type === "warehouse" ? ["#b5684e","#9d5341"] : ["#c98261","#af614a"];
    const sides: [string,string,string] = type === "cold" ? ["#e7e6ca","#e1e9d9","#aebfb5"] : ["#f5ecd5","#fbebcb","#c8b497"];
    ground(x+7,y+9,a+7,b+11,"#58604849",z);
    block(x,y,a,b,z,h,sides);
    const top = z+h+2, peak = top + b * .34;
    poly([iso(x+a,y,top),iso(x+a,y+b/2,peak),iso(x+a,y+b,top)], sides[2], "#69564442");
    poly([iso(x-4,y-5,top),iso(x+a+4,y-5,top),iso(x+a+4,y+b/2,peak),iso(x-4,y+b/2,peak)], roof[1], "#773e364f");
    poly([iso(x-4,y+b/2,peak),iso(x+a+4,y+b/2,peak),iso(x+a+4,y+b+5,top),iso(x-4,y+b+5,top)], roof[0], "#773e364f");
    for (let t = .19; t < 1; t += .22) {
      line([iso(x-4,y+b*(.5+t*.5)+t*5,mix(peak,top,t)),iso(x+a+4,y+b*(.5+t*.5)+t*5,mix(peak,top,t))], "#6b413654",1);
    }
    for(let i = x+4; i < x+a+2; i += 9){
      line([iso(i,y+b/2,peak),iso(i,y+b+4,top)],"#f8d1a739",.75);
    }
    const door = Math.min(28,a*.37);
    const d = x+a*.55;
    const end = y+b+.1;
    poly([iso(d-door/2,end,z),iso(d+door/2,end,z),iso(d+door/2,end,z+h*.62),iso(d-door/2,end,z+h*.62)],
      type === "cold" ? "#577b7f" : type === "warehouse" ? "#8c6851" : "#526f62", "#e2c99e");
    line([iso(d,end,z+2),iso(d,end,z+h*.56)],"#423f3a55");
    for (const offset of [11, a-17]) {
      if (a < 48 && offset !== 11) continue;
      const p = x+offset, sill = z+h*.43;
      poly([iso(p,end,sill),iso(p+10,end,sill),iso(p+10,end,sill+9),iso(p,end,sill+9)],"#547c76","#f9e7bb",1.4);
      line([iso(p+5,end,sill),iso(p+5,end,sill+9)],"#e6dfba");
    }
    if (type === "office" || type === "home") {
      block(x+a*.22,y+b*.34,7,8,peak-5,13,["#81584b","#ebc799","#ac886b"]);
    }
    if (type === "office") flag(x+a-4,y+8,peak,large ? "#c99551" : "#d9855d");
    if (type === "cold") {
      block(x+a-16,y+b+3,10,10,z,9,["#bebcb0","#a3b4ae","#7d9695"]);
      line([iso(d-5,end,z+h*.72),iso(d+5,end,z+h*.72)],"#f8f5db",2);
    }
    if (type === "warehouse" && Math.sin(time*1.2) > -.7 && harbor.calls.some((call) => call.phase === "handling" && call.cargo !== "seafood")) {
      oval(...iso(d+door*.25,end,z+h*.31),3.1,3.1,"#ffcc78");
    }
  }
  function crate(x: number, y: number, cargo: Cargo, z = 13, size = 9) {
    block(x,y,size,size,z,size*.74,[cargoColor[cargo],cargoColor[cargo],"#384a4d57"],"#46382770");
    line([iso(x+1,y+size,z+2),iso(x+size-1,y+size,z+size*.66)],"#594f4070",.7);
  }
  function bollard(x: number, y: number, z: number) {
    block(x,y,4,4,z,9,["#dac495","#997050","#76573f"]);
  }
  function dock(n: Berth) {
    const x = dockX[n], y = dockY[n], end = dockHeads[n], length = end-y;
    ground(x+4,y,33,length+8,"#346f7959",-1);
    for (let p = y+16; p <= end; p += 26) {
      block(x+1,p,4,4,-1,11,["#a9855c","#6e6050","#594e45"]);
      block(x+31,p,4,4,-1,11,["#a9855c","#6e6050","#594e45"]);
    }
    const deck = n === 4 ? 40 : 34;
    block(x,y,deck,length,6,6,n < 3 ? ["#be956a","#84664a","#997450"] : ["#c6b995","#8a8575","#a29a81"]);
    for (let p = y+3; p < end; p += n === 4 ? 11 : 5) line([iso(x,p,12),iso(x+deck,p,12)],"#694b3c62",.68);
    if (n === 4) {
      line([iso(x+4,y+13,12.2),iso(x+4,end-6,12.2)],"#ecd5a0",2);
      line([iso(x+deck-4,y+13,12.2),iso(x+deck-4,end-6,12.2)],"#ecd5a0",2);
    }
    for (const p of [y+8,y+42,y+76,end-9]) { bollard(x+1,p,12); bollard(x+28,p,12); }
    block(x-4,y-3,42,14,12,5,["#d3af80","#ae8862","#8f6b52"]);
    const [a,b] = iso(x+32,end-10,15);
    oval(a,b,10,10, n === 1 ? "#f4e7c8" : "#e4eee0");
    ctx.fillStyle = "#304d45";
    ctx.font = "bold 10px system-ui";
    ctx.textAlign = "center";
    ctx.fillText(String(n), a, b+3);
  }

  dock(1);
  if (harbor.built.berth) dock(2);
  else {
    for (const x of [337, 363]) for (const y of [251, 274]) bollard(x,y,3);
    line([iso(337,251,10),iso(337,274,10),iso(363,274,10),iso(363,251,10)],"#e8d3a285",1.3);
  }
  if (berthOpen(harbor, 3)) dock(3);
  if (berthOpen(harbor, 4)) dock(4);

  const entities: { depth: number; draw: () => void }[] = [];
  const item = (x: number,y: number,draw: () => void) => entities.push({ depth: x+y, draw });
  for (const [x,y,size,pine] of [
    [-64,27,1.05,1],[-54,76,.85,0],[-30,129,1,0],[-48,97,.69,1],[-13,-18,1.10,1],[9,-35,.78,0],[41,-53,.92,1],
    [99,-67,1.15,1],[120,-61,.8,0],[144,-52,.92,1],[193,-66,1.26,1],[226,-68,.78,0],[280,-56,1.16,1],[317,-51,1.24,1],
    [342,-45,.8,0],[363,-29,1.04,1],[390,-22,.95,0],[440,10,1.13,1],[461,27,.8,0],[477,51,1.15,1],[487,81,.83,0],
    [404,123,1.05,1],[426,121,.76,0],[321,97,.9,0],[139,81,1.12,1],[124,113,.77,0],[6,182,1.02,0],
    [36,211,.74,0],[61,220,.63,0],[107,222,.94,1],[127,211,.7,0],[260,231,.69,0],[278,238,.82,1],[404,200,.84,0],
  ]) item(x,y,() => tree(x,y,size,Boolean(pine)));
  item(37,68,() => house(4,43,48,31,22,"home"));
  item(93,78,() => house(65,53,43,29,24,"home"));
  item(204,52,() => house(161,26,66,40,29,"home"));
  item(286,58,() => house(247,29,53,31,25,"home"));
  item(104,166,() => {
    const grand = harbor.built.office;
    house(32,98,grand ? 82 : 69,grand ? 53 : 46,grand ? 50 : 35,"office",grand);
    if (grand) house(100,111,30,29,26,"office");
    ground(35,150,57,13,"#cfbc95",13);
  });
  item(280,180,() => {
    house(201,111,harbor.built.warehouse ? 91 : 65,56,36,"warehouse");
    if (harbor.built.warehouse) house(144,119,54,44,28,"warehouse");
  });

  item(375,187,() => {
    if (harbor.built.cold) house(348,132,62,43,33,"cold");
    else {
      ground(346,134,64,42,"#ded4a7",13);
      const corners: [number,number][] = [[346,134],[410,134],[410,176],[346,176],[346,134]];
      line(corners.map(([x,y]) => iso(x,y,14)), "#a7a07a", 1.5);
      for (const [x,y] of corners.slice(0,4)) bollard(x,y,13);
    }
  });
  item(453,148,() => {
    // Segmented limestone tower with a glazed lamp room and pitched copper roof.
    ground(440,99,34,32,"#a6a386",13);
    block(446,104,23,23,13,10,["#e0d5af","#ddd0af","#b8ae95"]);
    block(449,107,17,17,23,49,["#fff0cc","#f9e4bc","#d7c098"]);
    block(448,106,19,19,47,10,["#c47f59","#c77656","#985b46"]);
    block(447,105,21,21,72,5,["#967560","#b78767","#866858"]);
    block(450,108,15,15,77,12,["#c7b676","#ede1a3","#9bb5a5"]);
    const point = iso(457.5,115.5,102);
    poly([iso(448,106,89),iso(467,106,89),iso(467,125,89),iso(448,125,89),iso(448,106,89),point],"#ad674e","#845944");
    poly([iso(448,125,89),iso(467,125,89),point],"#cd8a61");
    flag(467,107,30,"#f0dcab");
  });
  item(309,214,() => {
    const upgraded = harbor.built.handling;
    ground(273,186,60,32,"#d1bd94",13);
    const x = 293, y = 207, h = upgraded ? 76 : 52;
    const [a,b] = iso(x,y,h);
    block(x-8,y-8,17,17,13,8,["#b79b70","#9e8768","#7b7259"]);
    line([iso(x,y,19),[a+29,b+18],[a,b],iso(x,y,19)],upgraded ? "#526b61" : "#735c45",upgraded ? 5 : 3.1);
    line([[a-12,b-7],[a+31,b+16],[a+44,b+15]],upgraded ? "#648679" : "#9a724c",upgraded ? 5 : 3.1);
    const working = harbor.calls.find((call) => call.phase === "handling" && call.id === harbor.lastServed);
    const rise = working ? Math.sin(clamp((working.work + tick - harbor.tick)/workNeeded(working)) * Math.PI) * 12 : 0;
    line([[a+42,b+15],[a+42,b+39-rise]],"#5d5850",1);
    if (working) {
      poly([[a+36,b+38-rise],[a+47,b+38-rise],[a+47,b+44-rise],[a+36,b+44-rise]],cargoColor[working.cargo],"#584934");
    }
  });
  for (const [x,y,cargo] of [[120,181,"timber"],[211,178,"timber"],[248,177,"grain"],[362,198,"seafood"]] as const) {
    item(x,y,() => {
      const count = Math.min(6, Math.ceil(harbor.stock[cargo]/2));
      for (let i = 0; i < count; i++) crate(x + (i%3)*10, y, cargo, 13 + Math.floor(i/3)*7);
    });
  }
  if (harbor.stage >= 2) {
    item(548,101,() => {
      house(502,66,49,34,27,"home");
      house(557,62,54,34,24,"home");
      tree(606,98,.9,true);
    });
    item(527,168,() => {
      if (harbor.built.regionalStore) {
        house(503,102,87,47,37,"warehouse");
        house(594,113,39,38,25,"warehouse");
      } else {
        tree(537,122,1.05,true);
        tree(592,119,.9);
        tree(621,141,1,true);
      }
      for (let i = 0; i < Math.min(6,harbor.stock.textiles); i++) crate(514 + i%3*10,157,"textiles",13 + Math.floor(i/3)*7);
    });
    item(547,217,() => {
      ground(485,177,83,42,harbor.built.yard ? "#b3ad95" : "#dccead",13);
      for (const x of [488,529,565]) for (const y of [180,215]) bollard(x,y,13);
      if (!harbor.built.yard) return;
      for (const [y,cargo] of [[184,"stone"],[203,"metal"]] as const) {
        ground(493,y,69,13,"#a09c88",13);
        for (let i = 0; i < Math.min(8,Math.ceil(harbor.stock[cargo]/2)); i++) {
          crate(497 + i%6*10,y+2,cargo,13 + Math.floor(i/6)*7);
        }
      }
    });
    if (harbor.built.gantry) item(507,228,() => {
      const active = harbor.calls.find((call) => call.phase === "handling" && call.berth === 3);
      const lift = active ? Math.sin(active.work/workNeeded(active)*Math.PI)*8 : 0;
      for (const y of [219,246]) {
        line([iso(486,y,13),iso(486,y,80),iso(531,y,80),iso(531,y,13)],"#a97b48",4.5);
        line([iso(482,y,74),iso(536,y,74)],"#e4b270",3);
      }
      line([iso(489,216,80),iso(489,251,80)],"#8b673e",4);
      line([iso(528,216,80),iso(528,251,80)],"#8b673e",4);
      line([iso(505,230,74),iso(505,230,33+lift)],"#54554b");
      if (active) crate(502,228,active.cargo,33+lift);
    });
  }
  if (harbor.stage === 3) {
    item(708,81,() => {
      tree(709,52,1.12,true);
      tree(748,47,1.08);
      tree(780,55,1.2,true);
      if (harbor.built.authority) {
        house(671,61,75,44,48,"office",true);
        house(747,73,36,30,32,"office");
      } else house(691,80,41,30,23,"office");
    });
    item(711,163,() => {
      if (!harbor.built.bonded) {
        for (const x of [677,730,764]) bollard(x,148,13);
        return;
      }
      house(663,114,61,42,38,"cold");
      house(733,102,55,43,32,"warehouse");
      for (let i = 0; i < Math.min(8,Math.ceil(harbor.stock.machinery/3)); i++) {
        crate(670+(i%5)*11,160+(i>4 ? 11 : 0),"machinery",13,11);
      }
    });
    if (harbor.built.oceanPier) item(667,221,() => {
      const call = harbor.calls.find((ship) => ship.phase === "handling" && ship.berth === 4);
      const height = 88;
      for (const y of [201,222]) {
        line([iso(653,y,13),iso(652,y,height),iso(690,y,height),iso(692,y,13)],"#476a63",5);
        line([iso(652,y,height),iso(708,y,height-5)],"#7f9b80",6);
        line([iso(655,y,30),iso(686,y,height-6)],"#7f9b80",2);
      }
      block(677,202,14,17,height-13,11,["#f1d39f","#e5e0b3","#9c997c"]);
      const lift = call ? Math.sin(call.work/workNeeded(call)*Math.PI)*12 : 0;
      line([iso(700,214,height-4),iso(700,214,36+lift)],"#4d5552");
      if (call) crate(696,211,call.cargo,36+lift,9);
    });
    if (harbor.built.rail) item(671,218,() => {
      for (const [x,y] of [[597,211],[622,205],[647,199],[672,193],[697,187],[722,181],[747,175]]) {
        line([iso(x,y-3,13.7),iso(x+6,y+10,13.7)],"#9a8364",2);
      }
      for (const offset of [0,6]) line([iso(591,212+offset,14),iso(754,173+offset,14)],"#676d64",2);
      const railCall = harbor.calls.find((call) => call.phase === "handling" && call.berth! >= 3);
      const shift = railCall ? (railCall.moved % 9 + railCall.work/workNeeded(railCall))*5 : 0;
      block(646+shift,195-shift*.24,15,9,15,8,["#e0a15d","#ae654a","#825e4e"]);
      block(660+shift,192-shift*.24,16,9,15,5,["#b7bca1","#6d8074","#51645a"]);
      if (railCall) crate(665+shift,193-shift*.24,railCall.cargo,20,8);
    });
  }
  entities.sort((a,b) => a.depth-b.depth).forEach(({ draw }) => draw());

  function vessel(world: Point, ship: Call["ship"], hue: string, wake: boolean, parked: boolean, cargo?: Cargo, crates = 0) {
    const [x,y] = world;
    const { length, beam } = vesselStyle[ship];
    const z = parked ? 3 : 4 + Math.sin(time*2+x*.07)*1.2;
    const pt = (dx: number, dy: number, dz: number) => iso(x+dx,y+dy,z+dz);
    const hull = (lift: number) => [pt(0,-length*.65,lift),pt(beam*.5,-length*.28,lift),pt(beam*.46,length*.43,lift),
      pt(beam*.29,length*.56,lift),pt(-beam*.33,length*.56,lift),pt(-beam*.48,length*.38,lift),pt(-beam*.5,-length*.27,lift)];
    if (wake) {
      for (let i=0;i<3;i++) {
        const shift = (time*10+i*9)%26;
        line([pt(-beam*.62-shift*.36,length*.55+shift,-z),pt(0,length*.72+shift,-z),
          pt(beam*.9+shift*.42,length*.55+shift,-z)],i === 0 ? "#e2f1d8b3" : "#bfe1d38a",1.5);
      }
    }
    poly(hull(-z-1),"#24666d68");
    poly(hull(2),hue,"#38575a",1);
    poly(hull(8),"#f1e6c7",hue,1.9);
    poly([pt(-beam*.36,-length*.26,8),pt(beam*.36,-length*.26,8),pt(beam*.32,length*.43,8),pt(-beam*.33,length*.43,8)],"#b8946f");
    const containers = ship === "ocean" ? Math.min(12,Math.ceil(crates/4)) : Math.min(5,crates);
    for (let i=0; cargo && i<containers; i++) {
      if (ship === "ocean") {
        const palette = i % 3 === 0 ? "#af7455" : cargoColor[cargo];
        block(x-beam*.36+(i%2)*10,y-length*.34+Math.floor(i/2)*8,9,8,z+8,7,[palette,palette,"#576c6583"]);
      } else crate(x-beam*.32,y-length*.26+i*4,cargo,z+8,beam*.49);
    }
    const cabin = y + length*.18;
    block(x-beam*.34,cabin,beam*.68,length*.22,z+8,beam*.49,["#fff0cd","#e0e4cd","#a0b3ad"]);
    const h = z+8+beam*.49;
    line([iso(x-beam*.22,cabin+length*.23,h-3),iso(x+beam*.24,cabin+length*.23,h-3)],"#46676b",2.5);
    flag(x,cabin+2,h, hue);
  }

  if (postcard) {
    vessel([222,312],"coastal","#365e61",false,true,"timber",3);
    vessel([269,438 + Math.sin(time*.32)*12],"fishing","#b86a4e",true,false,"grain",1);
    vessel([439,365],"merchant","#617858",true,false,"timber",4);
  }
  const vessels = harbor.calls.filter(({ phase }) => !["accepted","scheduled","completed"].includes(phase)).map((call) => {
    const slot = anchorages[call.roadstead!];
    const age = Math.max(0,tick - call.since);
    const end: Point = call.berth ? [dockX[call.berth]+(call.berth === 4 ? 59 : 52), dockHeads[call.berth]-49] : slot;
    const approach = call.phase === "approaching";
    const docking = call.phase === "docking";
    const departing = call.phase === "departing";
    let position = slot;
    if (approach) position = between([slot[0]+230,slot[1]+290],slot,smooth(clamp(age/classes[call.ship].travel)));
    if (docking && call.berth) {
      const mouth: Point = [end[0], dockHeads[call.berth]+38];
      const progress = clamp(age/DOCK_TICKS);
      position = progress < .5 ? between(slot,mouth,smooth(progress*2)) : between(mouth,end,smooth(progress*2-1));
    }
    if (call.phase === "handling") position = end;
    if (departing) {
      const mouth: Point = [end[0]+14, end[1]+83];
      const progress = clamp(age/DEPART_TICKS);
      position = progress < .38 ? between(end,mouth,smooth(progress/.38)) : between(mouth,[end[0]+376,end[1]+362],smooth((progress-.38)/.62));
    }
    return { call, position, moving: approach || docking || departing };
  }).sort((a,b) => a.position[0]+a.position[1]-b.position[0]-b.position[1]);
  for (const {call,position,moving} of vessels) {
    const { hue } = vesselStyle[call.ship];
    const onboard = call.direction === "import" ? call.quantity-call.moved : call.moved;
    if (call.phase === "handling" && call.berth) {
      const x = dockX[call.berth], start = dockHeads[call.berth]-49;
      line([iso(position[0]-9,start-12,3),iso(x+31,start-27,15)],"#f4dfb1",1.5);
      line([iso(position[0]-8,start+15,3),iso(x+31,start+26,15)],"#f4dfb1",1.5);
      const step = clamp((call.work + tick - harbor.tick)/workNeeded(call));
      const origin: Point = [x+14,start+15];
      const regionalFreight = call.cargo === "stone" || call.cargo === "metal";
      const store: Point = call.cargo === "machinery" ? [686,162] : call.berth === 4 ? [672,185] :
        regionalFreight ? [523,196] : call.cargo === "textiles" ? [526,158] : call.cargo === "seafood" ? [370,180] : [250,172];
      const path: Point[] = [origin,[x+14,dockY[call.berth]+10],[x+17,200],store];
      if (call.direction === "export") path.reverse();
      const leg = Math.min(2,Math.floor(step*3));
      const [cx,cy] = between(path[leg],path[leg+1],step*3-leg);
      block(cx,cy,10,7,13,4,["#dfd0a3","#61756b","#5e6651"]);
      crate(cx+1,cy+1,call.cargo,17,7);
      const [px,py] = iso(cx-3,cy+3,18);
      oval(px,py,2.2,2.6,"#995a43");
      oval(px,py-3,2,1.6,"#f0d7a4");
    }
    vessel(position,call.ship,hue,moving,call.phase === "handling",call.cargo,onboard);
    if (call.phase === "waiting") {
      const [x,y] = iso(...position,33);
      oval(x,y,6,6,"#fff2ce");
      line([[x,y-3],[x,y],[x+2,y+1]],"#66573e",1);
    }
  }

  for (let i=0;i<3;i++) {
    const travel = (time * (15+i*3) + 311*i) % 980;
    const y = 72 + i*31 + Math.sin(time*.48+i)*9;
    const wing = Math.sin(time*5+i)*3 + 4;
    line([[travel-7,y-wing],[travel-2,y-1],[travel,y+1],[travel+3,y-1],[travel+8,y-wing*.8]],"#ffffe5bd",1.4);
  }
}
