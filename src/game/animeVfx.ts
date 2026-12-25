/**
 * Hand-inked Japanese anime VFX helpers matching the sunlit marble colonnade
 * & void-violet vs. solar-amber beam clash art direction.
 */

export interface DustPuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  maxLife: number;
  seed: number;
  tint: string;
}

export interface DebrisShard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  size: number;
  life: number;
  maxLife: number;
  ambient?: boolean;
  phase?: number;
}

export interface FloorCrack {
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  color: string;
  seed: number;
}

export interface EnergySpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  len: number;
  color: string;
  life: number;
  maxLife: number;
}

export function drawLightningBolt(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  width: number,
  jitter: number,
  segments: number,
  seed: number
) {
  const pts: Array<[number, number]> = [[x1, y1]];
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;

  for (let i = 1; i < segments; i++) {
    const t = i / segments;
    const envelope = Math.sin(t * Math.PI);
    const n = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
    const off = ((n - Math.floor(n)) * 2 - 1) * jitter * envelope;
    pts.push([x1 + dx * t + nx * off, y1 + dy * t + ny * off]);
  }
  pts.push([x2, y2]);

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Outer glow stroke
  ctx.strokeStyle = color;
  ctx.lineWidth = width * 2.8;
  ctx.globalAlpha = 0.42;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.stroke();

  // Sharp mid stroke
  ctx.globalAlpha = 0.92;
  ctx.lineWidth = width * 1.45;
  ctx.stroke();

  // Razor-white anime inner core
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = Math.max(1.2, width * 0.65);
  ctx.globalAlpha = 1;
  ctx.stroke();
  ctx.restore();
}

/** Hand-inked cel-shaded billowing anime dust cloud (matching asset sheet). */
export function drawDustPlume(ctx: CanvasRenderingContext2D, p: DustPuff) {
  const t = 1 - p.life / p.maxLife;
  const alpha = Math.max(0, t < 0.2 ? t / 0.2 : 1 - (t - 0.2) / 0.8);
  const r = p.radius * (0.7 + t * 0.85);
  ctx.save();
  ctx.globalAlpha = alpha * 0.92;
  ctx.translate(p.x, p.y);

  // Dark sepia anime outline silhouette
  ctx.fillStyle = '#2A211E';
  drawCloudShape(ctx, r + 2.2, p.seed);
  ctx.fill();

  // Cool lower shadow tone
  ctx.fillStyle = '#9F937F';
  drawCloudShape(ctx, r, p.seed);
  ctx.fill();

  // Warm sunlit upper puff fill
  ctx.fillStyle = p.tint || '#EFE5D0';
  drawCloudShape(ctx, r * 0.82, p.seed, -r * 0.14, -r * 0.16);
  ctx.fill();

  ctx.restore();
}

function drawCloudShape(
  ctx: CanvasRenderingContext2D,
  r: number,
  seed: number,
  ox = 0,
  oy = 0
) {
  ctx.beginPath();
  ctx.arc(ox, oy, r * 0.68, 0, Math.PI * 2);
  ctx.arc(ox - r * 0.48, oy + r * 0.12, r * 0.48, 0, Math.PI * 2);
  ctx.arc(ox + r * 0.46, oy + r * 0.1, r * 0.5, 0, Math.PI * 2);
  const topOff = Math.sin(seed * 7.3) * r * 0.15;
  ctx.arc(ox + topOff, oy - r * 0.34, r * 0.44, 0, Math.PI * 2);
}

/** Hand-inked cracked marble boulder / floating rubble shard. */
export function drawMarbleDebris(ctx: CanvasRenderingContext2D, d: DebrisShard) {
  const alpha = d.ambient ? 0.92 : Math.max(0, Math.min(1, (d.life / d.maxLife) * 2));
  const s = d.size;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(d.x, d.y);
  ctx.rotate(d.rot);

  ctx.beginPath();
  ctx.moveTo(-s * 0.9, -s * 0.25);
  ctx.lineTo(-s * 0.35, -s * 0.85);
  ctx.lineTo(s * 0.55, -s * 0.65);
  ctx.lineTo(s * 0.92, s * 0.1);
  ctx.lineTo(s * 0.35, s * 0.78);
  ctx.lineTo(-s * 0.62, s * 0.62);
  ctx.closePath();

  // Warm sunlit marble face
  ctx.fillStyle = '#E8DCC4';
  ctx.fill();

  // Lower shadow plane facet
  ctx.beginPath();
  ctx.moveTo(-s * 0.62, s * 0.62);
  ctx.lineTo(s * 0.35, s * 0.78);
  ctx.lineTo(s * 0.92, s * 0.1);
  ctx.lineTo(s * 0.1, s * 0.12);
  ctx.lineTo(-s * 0.9, -s * 0.25);
  ctx.closePath();
  ctx.fillStyle = '#9D8E75';
  ctx.fill();

  // Crisp ink contour + fracture crack
  ctx.strokeStyle = '#1E1713';
  ctx.lineWidth = Math.max(1.5, s * 0.085);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-s * 0.9, -s * 0.25);
  ctx.lineTo(-s * 0.35, -s * 0.85);
  ctx.lineTo(s * 0.55, -s * 0.65);
  ctx.lineTo(s * 0.92, s * 0.1);
  ctx.lineTo(s * 0.35, s * 0.78);
  ctx.lineTo(-s * 0.62, s * 0.62);
  ctx.closePath();
  ctx.stroke();

  // Inner fissure line
  ctx.lineWidth = Math.max(1, s * 0.055);
  ctx.beginPath();
  ctx.moveTo(-s * 0.2, -s * 0.62);
  ctx.lineTo(s * 0.08, 0.08 * s);
  ctx.lineTo(-s * 0.28, s * 0.45);
  ctx.stroke();

  ctx.restore();
}

export function drawFloorCrack(ctx: CanvasRenderingContext2D, c: FloorCrack) {
  const t = c.life / c.maxLife;
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.scale(1, 0.24);
  ctx.globalAlpha = Math.max(0, t * 0.9);

  // Dark crater ink ring
  ctx.strokeStyle = '#1B1412';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, c.radius * (1.2 - t * 0.25), 0, Math.PI * 2);
  ctx.stroke();

  // Energy radiating cracks
  ctx.strokeStyle = c.color;
  ctx.lineWidth = 3.5;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + c.seed;
    const len = c.radius * (0.85 + ((i * 37) % 10) * 0.07);
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * c.radius * 0.22, Math.sin(a) * c.radius * 0.22);
    ctx.lineTo(Math.cos(a + 0.14) * len * 0.62, Math.sin(a + 0.14) * len * 0.62);
    ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Dramatic anime energy beam clash matching the exact look of image_71ee0c31.png:
 * void-violet vortex rings + golden lightning vs blazing solar-amber plasma + cyan lightning.
 */
export function drawBeamStream(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  theme: 'violet' | 'amber',
  thickness: number,
  time: number,
  alpha = 1
) {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const len = Math.hypot(x2 - x1, y2 - y1);
  const outer = theme === 'violet' ? '#3B148A' : '#E04810';
  const mid = theme === 'violet' ? '#6D35FF' : '#FF8A18';
  const core = theme === 'violet' ? '#F3ECFF' : '#FFF8C8';
  const ringCol = theme === 'violet' ? '#FFE182' : '#57E4FF';
  const boltCol = theme === 'violet' ? '#FFD166' : '#3CE6FF';

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x1, y1);
  ctx.rotate(angle);

  // Dark anime wind streaks outer aura
  ctx.globalCompositeOperation = 'source-over';
  const pulse = 1 + Math.sin(time * 38) * 0.12;
  const h = thickness * pulse;

  // Tapered flame/energy cone
  const grad = ctx.createLinearGradient(0, -h, 0, h);
  grad.addColorStop(0, outer);
  grad.addColorStop(0.22, mid);
  grad.addColorStop(0.5, core);
  grad.addColorStop(0.78, mid);
  grad.addColorStop(1, outer);

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, -h * 0.34);
  for (let i = 1; i <= 10; i++) {
    const px = (len * i) / 10;
    const wave = Math.sin(time * 28 + i * 2.1) * h * 0.14;
    ctx.lineTo(px, -h * (0.34 + 0.68 * (i / 10)) + wave);
  }
  for (let i = 10; i >= 0; i--) {
    const px = (len * i) / 10;
    const wave = Math.cos(time * 26 + i * 1.9) * h * 0.14;
    ctx.lineTo(px, h * (0.34 + 0.68 * (i / 10)) + wave);
  }
  ctx.closePath();
  ctx.fill();

  // Sharp inked anime flame spines along top/bottom
  ctx.strokeStyle = '#181020';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Bright core beam
  ctx.fillStyle = '#FFFFFF';
  ctx.globalAlpha = alpha * 0.85;
  ctx.beginPath();
  ctx.ellipse(len * 0.5, 0, len * 0.48, h * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();

  // Concentric anime shock rings slicing along the stream
  ctx.globalAlpha = alpha * 0.92;
  for (let r = 0; r < 3; r++) {
    const prog = ((time * 2.4 + r * 0.33) % 1);
    const rx = len * (0.2 + prog * 0.72);
    const ry = h * (0.55 + prog * 0.75);
    ctx.strokeStyle = ringCol;
    ctx.lineWidth = 4.5 - prog * 1.5;
    ctx.beginPath();
    ctx.ellipse(rx, 0, ry * 0.24, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  // Crackling jagged lightning arcs across beam
  drawLightningBolt(ctx, 10, -h * 0.38, len * 0.96, h * 0.25, boltCol, 3.0, h * 0.35, 9, time * 17 + 1.3);
  drawLightningBolt(ctx, 16, h * 0.36, len * 0.95, -h * 0.22, boltCol, 2.5, h * 0.3, 8, time * 21 + 4.7);

  ctx.restore();
}

export function drawClashStarburst(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  time: number
) {
  ctx.save();
  ctx.translate(x, y);

  // Outer dual-tone halo
  const rg = ctx.createRadialGradient(0, 0, 4, 0, 0, radius * 1.45);
  rg.addColorStop(0, '#FFFFFF');
  rg.addColorStop(0.28, '#FFF0B2');
  rg.addColorStop(0.58, 'rgba(255, 130, 30, 0.55)');
  rg.addColorStop(1, 'rgba(91, 46, 255, 0)');
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 1.45, 0, Math.PI * 2);
  ctx.fill();

  // Sharp anime starburst spikes
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  const spikes = 12;
  for (let i = 0; i < spikes * 2; i++) {
    const a = (i / (spikes * 2)) * Math.PI * 2 + time * 4;
    const rad = i % 2 === 0 ? radius * (0.95 + Math.sin(time * 24 + i) * 0.2) : radius * 0.26;
    if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fill();

  // Crisp lightning flare rays outward
  for (let i = 0; i < 4; i++) {
    const a = time * 5 + (i * Math.PI) / 2;
    drawLightningBolt(
      ctx,
      0,
      0,
      Math.cos(a) * radius * 1.6,
      Math.sin(a) * radius * 1.4,
      i % 2 === 0 ? '#FFE182' : '#3CE6FF',
      2.6,
      18,
      6,
      time * 15 + i * 3
    );
  }
  ctx.restore();
}

export function drawClockSphere(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  time: number
) {
  ctx.save();
  ctx.translate(x, y);

  // Translucent cyan-violet dilation field
  const g = ctx.createRadialGradient(0, 0, radius * 0.1, 0, 0, radius);
  g.addColorStop(0, 'rgba(43, 228, 255, 0.08)');
  g.addColorStop(0.75, 'rgba(91, 46, 255, 0.18)');
  g.addColorStop(1, 'rgba(43, 228, 255, 0.42)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();

  // Outer brass & ink astrolabe ring
  ctx.strokeStyle = '#14101A';
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.strokeStyle = '#2BE4FF';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Tick marks & Roman dial spokes
  ctx.strokeStyle = '#D9A441';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + time * 0.25;
    ctx.lineWidth = i % 3 === 0 ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * radius * 0.82, Math.sin(a) * radius * 0.82);
    ctx.lineTo(Math.cos(a) * radius * 0.96, Math.sin(a) * radius * 0.96);
    ctx.stroke();
  }

  // Sweeping clock hands
  ctx.strokeStyle = '#FFE4A3';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(time * 0.9) * radius * 0.52, Math.sin(time * 0.9) * radius * 0.52);
  ctx.stroke();

  ctx.strokeStyle = '#2BE4FF';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(time * 3.1) * radius * 0.74, Math.sin(time * 3.1) * radius * 0.74);
  ctx.stroke();

  ctx.restore();
}

export function drawRadialSpeedLines(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cx: number,
  cy: number,
  intensity: number,
  color = '#FFFFFF',
  time = 0
) {
  if (intensity <= 0.05) return;
  ctx.save();
  ctx.globalAlpha = Math.min(0.88, intensity * 0.78);
  const count = 42;
  const maxR = Math.hypot(w, h) * 0.8;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + Math.sin(time * 22 + i) * 0.02;
    const inner = Math.min(w, h) * (0.28 + ((i * 19) % 7) * 0.032);
    const thick = i % 3 === 0 ? 5.5 : 2.2;
    ctx.fillStyle = i % 5 === 0 ? '#18111D' : color;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a - 0.012) * maxR, cy + Math.sin(a - 0.012) * maxR);
    ctx.lineTo(cx + Math.cos(a + 0.012) * maxR, cy + Math.sin(a + 0.012) * maxR);
    ctx.closePath();
    if (thick > 3) ctx.fill();
    else {
      ctx.strokeStyle = color;
      ctx.lineWidth = thick;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
      ctx.lineTo(cx + Math.cos(a) * maxR, cy + Math.sin(a) * maxR);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function drawSpark(ctx: CanvasRenderingContext2D, s: EnergySpark) {
  const a = Math.max(0, s.life / s.maxLife);
  const angle = Math.atan2(s.vy, s.vx);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.strokeStyle = s.color;
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(s.x, s.y);
  ctx.lineTo(s.x - Math.cos(angle) * s.len, s.y - Math.sin(angle) * s.len);
  ctx.stroke();

  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();
}
