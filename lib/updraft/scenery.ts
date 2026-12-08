import { ellipse, polygon, shape, stroke, type Ink } from "./art";
import type { Island } from "./levels";

export function variation(index: number) {
  const value = Math.sin(index * 91.17 + 19.37) * 43758.5453;
  return value - Math.floor(value);
}

export function cloud(ctx: Ink, x: number, y: number, width: number, depth: number, fill: string, shade: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(width / 220, depth / 64);
  shape(ctx, shade, () => {
    ctx.moveTo(-110, 18); ctx.bezierCurveTo(-74, 16, -67, 5, -54, 1);
    ctx.bezierCurveTo(-40, -22, -15, -32, 10, -18); ctx.bezierCurveTo(34, -43, 75, -27, 78, -7);
    ctx.bezierCurveTo(115, -4, 115, 10, 128, 12); ctx.quadraticCurveTo(137, 14, 149, 17);
    ctx.quadraticCurveTo(35, 29, -110, 18);
  });
  shape(ctx, fill, () => {
    ctx.moveTo(-110, 18); ctx.bezierCurveTo(-73, 12, -84, 6, -52, 0);
    ctx.bezierCurveTo(-45, -17, -12, -34, 10, -18); ctx.bezierCurveTo(34, -43, 75, -27, 78, -7);
    ctx.bezierCurveTo(112, -5, 116, 9, 128, 12); ctx.bezierCurveTo(86, 5, 59, 20, 31, 11);
    ctx.quadraticCurveTo(-1, 13, -31, 14); ctx.quadraticCurveTo(-68, 9, -110, 18);
  });
  ctx.restore();
}

export function distantIsle(ctx: Ink, x: number, y: number, w: number, depth: number, light: string, dark: string, grass: string, seed: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(w, depth);
  const lip = 0.15 + variation(seed) * 0.24;
  polygon(ctx, light, [0,0, lip,-0.16, 0.56,-0.13, 0.79,-0.05, 1,0.02, 0.81,0.14, 0.67,0.67, 0.51,1, 0.32,0.76, 0.16,0.26]);
  polygon(ctx, dark, [0.39,0.02, 0.49,0.21, 0.48,0.53, 0.51,1, 0.67,0.67, 0.81,0.14, 1,0.02]);
  polygon(ctx, grass, [0,0, lip,-0.16, 0.56,-0.13, 0.79,-0.05, 1,0.02, 0.8,0.095, 0.59,0.05, 0.37,0.11, 0.15,0.06]);
  ctx.restore();
}

function tree(ctx: Ink, x: number, y: number, size: number, seed: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  stroke(ctx, "#584e3b", 3.1, () => {
    ctx.moveTo(0, 0); ctx.quadraticCurveTo(4, -26, -3, -58);
    ctx.moveTo(2, -24); ctx.lineTo(-15, -41);
    ctx.moveTo(2, -26); ctx.lineTo(17, -47);
  });
  const colors = seed > 0.44 ? ["#497356", "#6f905d", "#95aa66"] : ["#4e7860", "#76966b", "#9bab71"];
  for (let i = 0; i < 8; i++) {
    const px = (variation(seed * 100 + i) - 0.5) * 45;
    const py = -41 - variation(seed * 200 + i) * 24;
    ellipse(ctx, colors[i % 3], px, py, 11 + variation(i) * 9, 8 + variation(i + 9) * 5, -0.19);
  }
  ctx.restore();
}

export function island(ctx: Ink, p: Island, time: number, seed: number, climate?: "cloudbreak" | "stormline") {
  const { x, y, width: w, depth: d } = p;
  ctx.save();
  ctx.translate(x, y);
  const warm = p.style === "meadow";
  const rock = climate === "stormline" ? ["#756572", "#9e8179", "#5b535f", "#484551"] :
    climate === "cloudbreak" ? ["#728591", "#91a1a1", "#596f7d", "#465b69"] :
      warm ? ["#8f856d", "#a6987d", "#706f61", "#53675e"] : ["#7d8274", "#9b9b82", "#646f66", "#496260"];
  const tip = 0.44 + variation(seed) * 0.16;
  const split = variation(seed + 8) * 0.12;
  const ridge = [0,0, w,0, w*0.98,d*0.19, w*0.90,d*0.29, w*0.79,d*0.62, w*0.70,d*0.70, w*0.65,d*0.84,
    w*tip,d, w*(tip-0.10),d*0.84, w*0.29,d*0.76, w*0.21,d*0.60, w*0.09,d*0.47, w*0.075,d*0.31, w*0.02,d*0.19];
  polygon(ctx, rock[0], ridge);
  polygon(ctx, rock[2], [w*0.48,0, w,0, w*0.98,d*0.19, w*0.90,d*0.29, w*0.79,d*0.62, w*0.70,d*0.70, w*0.65,d*0.84,
    w*tip,d, w*(tip+0.03),d*0.65, w*(0.59+split),d*0.36]);
  polygon(ctx, rock[3], [w*0.78,d*0.15, w*0.9,d*0.29, w*0.79,d*0.62, w*0.70,d*0.70,w*0.65,d*0.84,
    w*tip,d, w*(0.61+split),d*0.61, w*0.73,d*0.44]);
  polygon(ctx, rock[1], [w*0.07,0, w*(0.19+split),0, w*0.28,d*0.24,w*0.26,d*0.45,w*0.34,d*0.59,
    w*0.29,d*0.76,w*0.21,d*0.60,w*0.09,d*0.47,w*0.12,d*0.28]);
  polygon(ctx, rock[1], [w*0.27,d*0.11,w*0.49,d*0.10,w*0.54,d*0.31,w*0.49,d*0.53,w*0.43,d*0.43,w*0.42,d*0.23]);
  stroke(ctx, "#c6b397a8", 1.4, () => {
    ctx.moveTo(w*0.12,d*0.17); ctx.lineTo(w*0.22,d*0.23); ctx.lineTo(w*0.25,d*0.33);
    ctx.moveTo(w*0.33,d*0.19); ctx.lineTo(w*0.37,d*0.28); ctx.lineTo(w*0.4,d*0.50);
    ctx.moveTo(w*0.53,d*0.13); ctx.lineTo(w*0.57,d*0.29);
    ctx.moveTo(w*0.19,d*0.46); ctx.lineTo(w*0.23,d*0.52); ctx.lineTo(w*0.27,d*0.52);
  });

  if (p.style === "falls") {
    const dx = w * (0.73 + split * 0.4);
    shape(ctx, "#9dc7c5bb", () => {
      ctx.moveTo(dx-12, 4); ctx.lineTo(dx+15, 4); ctx.bezierCurveTo(dx+6, 72, dx+27, d*0.76, dx+1, d*0.99);
      ctx.bezierCurveTo(dx+7, d*0.74, dx-20, 59, dx-12, 4);
    });
    stroke(ctx, "#dcf2e8c5", 2.2, () => {
      ctx.moveTo(dx, 6); ctx.bezierCurveTo(dx-5, 30, dx+7, 57, dx+2, 83);
      const fall = time * 106 % (d * 0.72);
      ctx.moveTo(dx+8, fall + 20); ctx.quadraticCurveTo(dx+11, fall+37, dx+10, fall+60);
    });
    cloud(ctx, dx + 5, d * 0.9, 80, 13, "#e9efde8a", "#bad7ce63");
  }

  shape(ctx, "#42654f", () => {
    ctx.moveTo(0, 0); ctx.lineTo(w, 0); ctx.lineTo(w * 0.99, 11);
    for (let a = w - 10; a > 8; a -= 11) ctx.lineTo(a, 12 + variation(a + seed) * 10);
    ctx.lineTo(5, 16);
  });
  shape(ctx, warm ? "#789a55" : "#6f985b", () => {
    ctx.moveTo(0, 0);
    for (let a = 7; a < w - 7; a += 8) ctx.lineTo(a, -1 - variation(a + seed) * 4);
    ctx.lineTo(w, 0); ctx.lineTo(w * 0.994, 6);
    for (let a = w - 9; a > 7; a -= 10) ctx.lineTo(a, 4 + variation(a * 3 + seed) * 7);
    ctx.lineTo(3, 5);
  });
  stroke(ctx, "#c5c88a", 1.5, () => { ctx.moveTo(5, 1); ctx.lineTo(w - 5, 1); });

  for (let a = 24; a < w - 30; a += 32) {
    const v = variation(a * 4 + seed);
    const bend = Math.sin(time * 2.6 + a * 0.1) * 1.5;
    stroke(ctx, v > 0.55 ? "#b2b971" : "#527858", 1.5, () => {
      ctx.moveTo(a, 0); ctx.quadraticCurveTo(a - 2, -v*8, a - 5 + bend, -v*10);
      ctx.moveTo(a + 2, 1); ctx.quadraticCurveTo(a + 6, -v*9, a + 7 + bend, -v*12);
    });
    if (v > 0.7) ellipse(ctx, v > 0.87 ? "#f3d07c" : "#f3e5b1", a+7+bend, -v*12, 2.2);
  }

  if (w > 390) {
    tree(ctx, w * 0.23, 0, 0.66 + variation(seed+2)*0.48, variation(seed+9));
    if (w > 560) tree(ctx, w * 0.32, 0, 0.58, variation(seed+15));
  }
  if (p.style === "ridge") {
    polygon(ctx, rock[2], [w*0.82,0,w*0.84,-11,w*0.885,-19,w*0.918,-10,w*0.935,0]);
    polygon(ctx, rock[1], [w*0.84,-11,w*0.885,-19,w*0.886,-6,w*0.865,0,w*0.82,0]);
  }
  ctx.restore();
}

export function station(ctx: Ink, x: number, y: number, lit: boolean, small: boolean) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(small ? 0.62 : 1, small ? 0.62 : 1);
  ellipse(ctx, "#364d4148", 0, 1, 42, 6);
  polygon(ctx, "#637367", [-27,0, -22,-12, 22,-12, 29,0]);
  polygon(ctx, "#bbad88", [-17,-10,-12,-60, 11,-60, 17,-10]);
  polygon(ctx, "#e1cfa4", [-17,-10,-12,-60, -2,-60,-4,-10]);
  polygon(ctx, "#5f735f", [-17,-52,-18,-59, 17,-59, 17,-52]);
  polygon(ctx, "#604a3b", [-4,-12,-4,-24, 4,-24,4,-12]);
  polygon(ctx, "#657a6a", [-12,-58,-10,-77, 10,-77, 12,-58]);
  polygon(ctx, lit ? "#ffd381" : "#a1beb4", [-7,-72,6,-72,7,-61,-7,-61]);
  polygon(ctx, "#be6949", [-17,-76, 0,-91, 17,-76]);
  stroke(ctx, "#444d3d", 1.7, () => { ctx.moveTo(0,-90);ctx.lineTo(0,-101); });
  polygon(ctx, lit ? "#e7945c" : "#9ca68a", [1,-102, 16,-98, 1,-94]);
  ctx.restore();
}

export function landingStrip(ctx: Ink, x: number, end: number, y: number, earned: boolean) {
  stroke(ctx, "#253d36", 6, () => { ctx.moveTo(x, y + 4); ctx.lineTo(end, y + 4); });
  stroke(ctx, earned ? "#fff1b2" : "#f5ce79", 2.5, () => {
    for (let a = x + 7; a < end - 4; a += 17) { ctx.moveTo(a, y + 4); ctx.lineTo(Math.min(a + 9, end - 4), y + 4); }
  });
  for (const a of [x, end]) {
    stroke(ctx, "#384d42", 2, () => { ctx.moveTo(a, y); ctx.lineTo(a, y - 20); });
    polygon(ctx, "#eed094", [a + 1,y-20, a + 14,y-16, a+1,y-12]);
  }
}

export function lighthouse(ctx: Ink, x: number, y: number, lit: boolean) {
  ctx.save();
  ctx.translate(x, y);
  if (lit) {
    polygon(ctx, "#ffe6a65b", [-9,-153, -445,-198, -445,-148, -9,-135]);
    polygon(ctx, "#ffe8ad67", [9,-154, 378,-205, 378,-137, 9,-135]);
  }
  ellipse(ctx, "#34333c44", 0, 2, 60, 8);
  polygon(ctx, "#574d51", [-52,0,-42,-11,42,-11,52,0]);
  polygon(ctx, "#a38a81", [-34,-10,-22,-131,22,-131,34,-10]);
  polygon(ctx, "#e9c6a1", [-34,-10,-22,-131,2,-131,4,-10]);
  for (const [top, bottom, a, b] of [[-53,-70,29,27],[-92,-110,25,24]]) {
    polygon(ctx, "#b45f51", [-a,top,-b,bottom,b,bottom,a,top]);
    polygon(ctx, "#d88465", [-a,top,-b,bottom,3,bottom,3,top]);
  }
  polygon(ctx, "#524c55", [-31,-127,-32,-134,32,-134,31,-127]);
  polygon(ctx, "#564c54", [-23,-132,-18,-162,18,-162,23,-132]);
  polygon(ctx, lit ? "#ffe5a2" : "#98a5aa", [-13,-155,-15,-138,15,-138,13,-155]);
  stroke(ctx, "#68555a", 2, () => { ctx.moveTo(0,-159); ctx.lineTo(0,-137); });
  polygon(ctx, "#b85e52", [-27,-160,0,-180,27,-160]);
  polygon(ctx, "#de9675", [-27,-160,0,-180,2,-160]);
  polygon(ctx, "#665052", [-7,-11,-7,-31,0,-36,7,-31,7,-11]);
  ctx.restore();
}

export function windsock(ctx: Ink, x: number, y: number, time: number, left: boolean) {
  const direction = left ? -1 : 1;
  const sway = Math.sin(time * 5 + x * 0.021) * 2.2;
  stroke(ctx, "#535953", 2.7, () => { ctx.moveTo(x, y); ctx.lineTo(x, y - 55); });
  polygon(ctx, "#e0c089", [x,y-54, x+26*direction,y-52+sway, x+33*direction,y-45+sway, x,y-44]);
  polygon(ctx, "#a35547", [x,y-54, x+9*direction,y-53, x+11*direction,y-45, x,y-44]);
  ellipse(ctx, "#ded0a0", x, y - 55, 3);
}
