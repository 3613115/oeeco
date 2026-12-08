import type { Player } from "./physics";

export type Ink = CanvasRenderingContext2D;

export function shape(ctx: Ink, fill: string, draw: () => void) {
  ctx.beginPath();
  draw();
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

export function stroke(ctx: Ink, color: string, weight: number, draw: () => void) {
  ctx.beginPath();
  draw();
  ctx.strokeStyle = color;
  ctx.lineWidth = weight;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.stroke();
}

export function polygon(ctx: Ink, color: string, points: number[]) {
  shape(ctx, color, () => {
    ctx.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  });
}

export function ellipse(ctx: Ink, color: string, x: number, y: number, a: number, b = a, rotation = 0) {
  shape(ctx, color, () => ctx.ellipse(x, y, a, b, rotation, 0, Math.PI * 2));
}

export function kite(ctx: Ink, bend: number) {
  stroke(ctx, "#364740", 1.3, () => {
    ctx.moveTo(-8, 17);
    ctx.lineTo(-29, 2);
    ctx.moveTo(9, 17);
    ctx.lineTo(29, 2);
    ctx.moveTo(2, -10);
    ctx.lineTo(2, 20);
  });
  shape(ctx, "#bb5036", () => {
    ctx.moveTo(-55, 7 + bend);
    ctx.quadraticCurveTo(-27, -19, 3, -19);
    ctx.quadraticCurveTo(33, -17, 55, 4 - bend);
    ctx.quadraticCurveTo(27, -2, 4, 5);
    ctx.quadraticCurveTo(-24, -3, -55, 7 + bend);
  });
  shape(ctx, "#e7975c", () => {
    ctx.moveTo(-55, 7 + bend);
    ctx.quadraticCurveTo(-25, -24, 3, -19);
    ctx.quadraticCurveTo(33, -17, 55, 4 - bend);
    ctx.quadraticCurveTo(26, -10, 4, -1);
    ctx.quadraticCurveTo(-24, -9, -55, 7 + bend);
  });
  shape(ctx, "#f6d084", () => {
    ctx.moveTo(-55, 7 + bend);
    ctx.quadraticCurveTo(-26, -23, 3, -19);
    ctx.quadraticCurveTo(-13, -14, -20, -6);
    ctx.quadraticCurveTo(-41, -3, -55, 7 + bend);
  });
  shape(ctx, "#f5bd77", () => {
    ctx.moveTo(3, -19);
    ctx.quadraticCurveTo(32, -18, 55, 4 - bend);
    ctx.quadraticCurveTo(33, -6, 20, -5);
    ctx.quadraticCurveTo(15, -14, 3, -19);
  });
  stroke(ctx, "#9f4b37", 0.65, () => {
    ctx.moveTo(3, -19);
    ctx.lineTo(4, 3);
    ctx.moveTo(3, -19);
    ctx.quadraticCurveTo(-12, -16, -23, -3);
    ctx.moveTo(3, -19);
    ctx.quadraticCurveTo(17, -16, 27, -4);
  });
  polygon(ctx, "#fbebba", [7,-14, 15,-11, 10,-7, 2,-10]);
  stroke(ctx, "#cc7956", 0.62, () => { ctx.moveTo(7, -14); ctx.lineTo(8, -10); ctx.lineTo(15, -11); });
}

export function messenger(ctx: Ink, p: Player, x: number, y: number, t: number, reduced: boolean) {
  const running = p.ground ? Math.min(Math.abs(p.vx) / 208, 1) : 0;
  const step = Math.sin(p.stride);
  const bounce = p.ground ? -Math.abs(step) * 2.7 * running + p.landing * 27 : Math.sin(t * 5) * p.folding;
  ctx.save();
  ctx.translate(x, y + bounce);
  ctx.scale(p.direction, 1);

  if (p.folding > 0.02) {
    ctx.save();
    ctx.translate(0, -55);
    ctx.scale(p.folding, 0.45 + p.folding * 0.55);
    ctx.rotate(p.wind.x * 0.00013);
    kite(ctx, reduced ? 0 : Math.sin(t * 5) * 1.7);
    ctx.restore();
  }

  const scarf = reduced ? 0 : Math.sin(t * 12 + x * 0.04) * (1 + Math.abs(p.vx) / 105);
  const tail = 15 + Math.min(20, (Math.abs(p.vx) + Math.abs(p.wind.x) * 0.5) / 19);
  shape(ctx, "#df623f", () => {
    ctx.moveTo(-4, -27);
    ctx.bezierCurveTo(-12, -28, -tail * 0.64, -24 + scarf, -tail, -31 + scarf);
    ctx.lineTo(-tail + 4, -24 + scarf);
    ctx.bezierCurveTo(-tail * 0.61, -21 + scarf, -9, -20, -4, -23);
  });

  const front = p.ground ? step * 12 * running : p.gliding ? 3 : 9;
  const back = p.ground ? -step * 12 * running : p.gliding ? -6 : -9;
  const liftFront = p.ground ? Math.max(0, -step) * 6 * running : 3 + p.folding * 3;
  const liftBack = p.ground ? Math.max(0, step) * 6 * running : 5 + p.folding * 4;
  stroke(ctx, "#263f43", 4.5, () => {
    ctx.moveTo(-4, -13); ctx.lineTo(back * 0.54 - 3, -7); ctx.lineTo(back - 3, -2 - liftBack);
  });
  stroke(ctx, "#365356", 5, () => {
    ctx.moveTo(3, -14); ctx.lineTo(front * 0.61 + 2, -7 - liftFront * 0.48); ctx.lineTo(front + 2, -2 - liftFront);
  });
  stroke(ctx, "#75402f", 3.5, () => {
    ctx.moveTo(back - 4, -1.6 - liftBack); ctx.lineTo(back, -1.6 - liftBack);
    ctx.moveTo(front + 1, -1.6 - liftFront); ctx.lineTo(front + 6, -1.6 - liftFront);
  });

  ctx.rotate(p.ground ? running * 0.14 : (p.gliding ? -0.055 : 0.18));
  ellipse(ctx, "#344d49", -6, -22, 8, 10, -0.3);
  ellipse(ctx, "#69816a", -8, -23, 5, 7, -0.3);
  ellipse(ctx, "#e5ad63", -11, -22, 2.6, 1.5);
  shape(ctx, "#cf783e", () => {
    ctx.moveTo(0, -29); ctx.quadraticCurveTo(11, -29, 9, -18);
    ctx.lineTo(7, -12); ctx.quadraticCurveTo(0, -10, -6, -14); ctx.lineTo(-6, -23);
  });
  stroke(ctx, "#f1be75", 1.5, () => { ctx.moveTo(1, -26); ctx.lineTo(-2, -15); });
  stroke(ctx, "#313c35", 3.4, () => {
    ctx.moveTo(5, -22);
    ctx.lineTo(p.gliding ? 10 : 7 - front * 0.38, p.gliding ? -26 : -16);
    ctx.lineTo(p.gliding ? 12 : 11 - front * 0.62, p.gliding ? -36 : -18);
  });
  ellipse(ctx, "#f5c693", p.gliding ? 12 : 11 - front * 0.62, p.gliding ? -36 : -18, 2.3);
  ellipse(ctx, "#bc5034", 1, -27, 8, 3, 0.12);
  ellipse(ctx, "#e59b64", 4.4, -35.5, 9.7, 10.3, 0.14);
  ellipse(ctx, "#ffd2a0", 6.7, -35, 7.1, 8.8, 0.2);
  ellipse(ctx, "#f4b982", 13, -34.8, 2.5, 1.7);
  ellipse(ctx, "#34413a", 10.3, -36.3, 1.1, 1.55);
  shape(ctx, "#3a514b", () => {
    ctx.moveTo(-5, -32); ctx.bezierCurveTo(-12, -38, -6, -47, 3, -47);
    ctx.quadraticCurveTo(12, -46, 13, -40); ctx.quadraticCurveTo(6, -38, 0, -40);
    ctx.lineTo(-1, -32);
  });
  stroke(ctx, "#b88250", 2.2, () => { ctx.moveTo(-7, -41); ctx.quadraticCurveTo(0, -44, 9, -42); });
  ellipse(ctx, "#f2c880", 3, -43, 4.3, 3, -0.19);
  ellipse(ctx, "#769fa1", 3.4, -43.1, 2.55, 1.65, -0.19);
  ctx.restore();
}
