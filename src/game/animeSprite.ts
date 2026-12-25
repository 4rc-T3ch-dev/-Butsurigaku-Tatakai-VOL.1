import type { CharacterId } from './rules';

export type FighterAnim =
  | 'idle'
  | 'run'
  | 'jump'
  | 'guard'
  | 'dash'
  | 'light0'
  | 'light1'
  | 'light2'
  | 'light3'
  | 'heavy'
  | 'ex'
  | 'pull'
  | 'ult'
  | 'hitstun'
  | 'ko';

export interface FighterDrawParams {
  ctx: CanvasRenderingContext2D;
  id: CharacterId;
  x: number;
  y: number; // feet ground contact Y
  facing: 1 | -1;
  scale: number;
  time: number;
  anim: FighterAnim;
  progress: number; // 0..1 within current action
  vx: number;
  meterRatio: number; // 0..1 (300% = 1)
  hitFlash: number; // 0..1 impact flash
  ghostAlpha?: number;
}

const INK = '#16111B';

/**
 * Draws a continuous tapered painterly anime limb (upper + lower connected cleanly
 * through the joint with zero white gap or cutout oval seam).
 */
function drawSeamlessLimb(
  ctx: CanvasRenderingContext2D,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  wStart: number,
  wMid: number,
  wEnd: number,
  fill: string,
  shadow: string,
  rimColor: string
) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const strokeChain = (w: number, color: string) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.lineTo(cx, cy);
    ctx.stroke();
  };

  // Outer thick crisp ink silhouette
  strokeChain(wStart * 2 + 5.5, INK);
  // Shadowed base tone
  strokeChain(wStart * 2, shadow);

  // Mid tapered segment for athletic silhouette
  ctx.strokeStyle = shadow;
  ctx.lineWidth = wMid * 2;
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(cx, cy);
  ctx.stroke();

  // Warm/lit cel band shifted subtly upward/forward toward the colonnade sun
  ctx.strokeStyle = fill;
  ctx.lineWidth = wStart * 1.32;
  ctx.beginPath();
  ctx.moveTo(ax + 2.2, ay - 1.8);
  ctx.lineTo(bx + 2.2, by - 1.8);
  ctx.lineTo(cx + 1.8, cy - 1.5);
  ctx.stroke();

  // Narrow tapered ankle/wrist ink cap
  ctx.strokeStyle = rimColor;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(ax + wStart * 0.55, ay - wStart * 0.4);
  ctx.lineTo(bx + wMid * 0.5, by - wMid * 0.35);
  ctx.stroke();

  // Re-ink small crease fold at knee/elbow only
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(bx - 5, by - 2);
  ctx.lineTo(bx + 4, by + 2);
  ctx.stroke();

  void wEnd;
  ctx.restore();
}

function drawAnimeSmearArc(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  startAng: number,
  endAng: number,
  color: string,
  alpha: number
) {
  if (alpha <= 0.04) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';

  // Wide painterly energy smear
  ctx.strokeStyle = color;
  ctx.lineWidth = 24;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, startAng, endAng);
  ctx.stroke();

  // Ink slash edges
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 13, startAng + 0.05, endAng - 0.05);
  ctx.stroke();

  // Sharp white core streak
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 8.5;
  ctx.beginPath();
  ctx.arc(cx, cy, radius - 1.5, startAng + 0.14, endAng - 0.14);
  ctx.stroke();

  ctx.restore();
}

function drawHand(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  skin: string,
  shadow: string,
  cuff: string,
  glowCol: string,
  isGlowing: boolean
) {
  ctx.save();
  ctx.translate(x, y);

  if (isGlowing) {
    const gr = ctx.createRadialGradient(4, 0, 2, 4, 0, r * 3.8);
    gr.addColorStop(0, '#FFFFFF');
    gr.addColorStop(0.35, glowCol);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.arc(4, 0, r * 3.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tailored sleeve cuff
  ctx.fillStyle = cuff;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.roundRect(-r * 1.35, -r * 0.72, r * 0.95, r * 1.44, 3);
  ctx.fill();
  ctx.stroke();

  // Clenched martial arts fist
  ctx.fillStyle = shadow;
  ctx.beginPath();
  ctx.roundRect(-r * 0.5, -r * 0.85, r * 1.65, r * 1.7, 5);
  ctx.fill();
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.roundRect(-r * 0.42, -r * 0.82, r * 1.4, r * 1.15, 4);
  ctx.fill();
  ctx.stroke();

  // Knuckle ink lines
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(r * 0.25, -r * 0.55);
  ctx.lineTo(r * 0.25, r * 0.35);
  ctx.moveTo(r * 0.68, -r * 0.55);
  ctx.lineTo(r * 0.68, r * 0.35);
  ctx.stroke();

  ctx.restore();
}

function drawHeroBoot(ctx: CanvasRenderingContext2D, x: number, y: number, trim: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#18141E';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-14, -12);
  ctx.lineTo(10, -12);
  ctx.quadraticCurveTo(24, -5, 32, 2);
  ctx.lineTo(30, 8);
  ctx.lineTo(-16, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = trim;
  ctx.fillRect(-11, -13, 20, 4);
  ctx.restore();
}

/**
 * Renders tall heroic hand-inked Japanese anime fighters matching the sunlit marble colonnade
 * and void-violet vs. solar-amber beam clash art direction.
 */
export function drawAnimeFighter(params: FighterDrawParams) {
  const { ctx, id, x, y, facing, scale, time, anim, progress, vx, meterRatio, hitFlash, ghostAlpha } = params;
  const isNewton = id === 'newton';

  const coatFill = isNewton ? '#28223C' : '#4E5668';
  const coatShadow = isNewton ? '#141022' : '#2D3444';
  const trimFill = isNewton ? '#E5B454' : '#2BE4FF';
  const liningFill = isNewton ? '#A82634' : '#4B28CC';
  const shirtFill = isNewton ? '#F7F1E5' : '#DDE3ED';
  const pantsFill = isNewton ? '#1E1929' : '#252B36';
  const skinFill = isNewton ? '#F4D1B2' : '#ECC3A4';
  const skinShadow = isNewton ? '#C58E76' : '#B7816A';
  const hairFill = isNewton ? '#6E5A70' : '#ECEFF5';
  const hairShadow = isNewton ? '#382B40' : '#9AA9C2';
  const rimCol = isNewton ? '#FFC266' : '#5EF0FF';
  const energyCol = isNewton ? '#FF7A18' : '#2BE4FF';
  const accentCol = isNewton ? '#FFD166' : '#6A3CFF';

  // Seamless heroic anime proportions (feet at y=0, crown ~y=-212)
  const breathe = Math.sin(time * 4.4);
  let hipY = -90 + breathe * 3;
  let torsoLean = 0.08;
  let headTilt = -0.05;
  let coatSway = Math.min(1.0, Math.abs(vx) / 480) * 0.7 + 0.18 + Math.sin(time * 6.5) * 0.08;

  let backLegKnee: [number, number] = [-18, -46];
  let backLegFoot: [number, number] = [-36, -6];
  let frontLegKnee: [number, number] = [24, -48];
  let frontLegFoot: [number, number] = [32, -6];

  let backElbow: [number, number] = [-18, -122];
  let backHand: [number, number] = [18, -138];
  let frontElbow: [number, number] = [16, -112];
  let frontHand: [number, number] = [48, -134];

  let smearOpacity = 0;
  let smearArc: [number, number, number, number, number] = [52, -136, 70, -1.2, 1.0];

  const p = Math.max(0, Math.min(1, progress));
  const sinP = Math.sin(p * Math.PI);

  if (anim === 'run') {
    const stride = time * 14.5;
    hipY = -86 - Math.abs(Math.sin(stride)) * 9;
    torsoLean = 0.34;
    coatSway = 0.85 + Math.sin(stride) * 0.14;
    frontLegKnee = [Math.sin(stride) * 34, -48];
    frontLegFoot = [Math.sin(stride) * 50 - 8, -6 - Math.max(0, Math.cos(stride)) * 18];
    backLegKnee = [-Math.sin(stride) * 34, -48];
    backLegFoot = [-Math.sin(stride) * 50 - 8, -6 - Math.max(0, -Math.cos(stride)) * 18];
    frontElbow = [-Math.sin(stride) * 26 + 8, -120];
    frontHand = [-Math.sin(stride) * 36 + 28, -128];
    backElbow = [Math.sin(stride) * 26 - 6, -120];
    backHand = [Math.sin(stride) * 34 + 20, -128];
  } else if (anim === 'jump') {
    hipY = -100;
    torsoLean = 0.22;
    coatSway = 0.55;
    frontLegKnee = [30, -64];
    frontLegFoot = [10, -28];
    backLegKnee = [-18, -56];
    backLegFoot = [-42, -20];
    frontElbow = [26, -134];
    frontHand = [48, -162];
    backElbow = [-26, -128];
    backHand = [-44, -110];
  } else if (anim === 'guard') {
    hipY = -80;
    torsoLean = -0.06;
    frontLegKnee = [26, -44];
    frontLegFoot = [36, -6];
    backLegKnee = [-24, -44];
    backLegFoot = [-42, -6];
    frontElbow = [24, -126];
    frontHand = [20, -164];
    backElbow = [14, -124];
    backHand = [30, -156];
  } else if (anim === 'dash') {
    hipY = -84;
    torsoLean = 0.52;
    coatSway = 1.15;
    frontLegKnee = [36, -48];
    frontLegFoot = [24, -10];
    backLegKnee = [-28, -54];
    backLegFoot = [-64, -14];
    frontElbow = [-14, -120];
    frontHand = [-44, -108];
    backElbow = [-24, -128];
    backHand = [-58, -120];
  } else if (anim === 'light0') {
    torsoLean = 0.24 * sinP;
    frontElbow = [34 + 28 * sinP, -134];
    frontHand = [60 + 52 * sinP, -140];
    backElbow = [-14, -120];
    backHand = [14, -138];
    smearOpacity = sinP * 0.85;
    smearArc = [42, -140, 62, -0.7, 0.55];
  } else if (anim === 'light1') {
    torsoLean = 0.34 * sinP;
    hipY = -86;
    backElbow = [28 + 34 * sinP, -136];
    backHand = [56 + 62 * sinP, -142];
    frontElbow = [-12, -118];
    frontHand = [-26, -130];
    smearOpacity = sinP * 0.92;
    smearArc = [48, -140, 74, -0.95, 0.72];
  } else if (anim === 'light2') {
    hipY = -94 - 22 * sinP;
    torsoLean = -0.14 * sinP;
    frontElbow = [32, -150 - 20 * sinP];
    frontHand = [52, -190 - 46 * sinP];
    backElbow = [-24, -116];
    backHand = [-14, -144];
    smearOpacity = sinP * 0.96;
    smearArc = [28, -148, 86, -1.65, 0.5];
  } else if (anim === 'light3') {
    const rap = Math.sin(time * 48);
    torsoLean = 0.3;
    frontElbow = [38 + rap * 18, -140 - rap * 10];
    frontHand = [84 + rap * 34, -144 + rap * 18];
    backElbow = [36 - rap * 18, -130 + rap * 10];
    backHand = [80 - rap * 34, -132 - rap * 18];
    smearOpacity = 0.82;
    smearArc = [52, -138, 76, -1.1, 1.1];
  } else if (anim === 'heavy') {
    const strike = Math.sin(Math.min(1, p * 1.25) * Math.PI);
    hipY = -80;
    torsoLean = 0.38 * strike;
    frontLegKnee = [34, -44];
    frontLegFoot = [46, -6];
    backLegKnee = [-32, -48];
    backLegFoot = [-56, -6];
    frontElbow = [38 + 26 * strike, -132];
    frontHand = [72 + 48 * strike, -136];
    backElbow = [30 + 26 * strike, -140];
    backHand = [66 + 48 * strike, -144];
    smearOpacity = strike * 0.95;
    smearArc = [58, -138, 92, -1.3, 1.3];
  } else if (anim === 'ex' || anim === 'pull') {
    hipY = -98 - 18 * sinP;
    torsoLean = -0.18 * sinP;
    frontElbow = [28, -156];
    frontHand = [58, -186];
    backElbow = [-26, -156];
    backHand = [-58, -184];
    smearOpacity = sinP * 0.9;
    smearArc = [0, -144, 98, -Math.PI, Math.PI];
  } else if (anim === 'ult') {
    hipY = -88 - 10 * sinP;
    torsoLean = 0.28;
    frontLegKnee = [38, -46];
    frontLegFoot = [52, -6];
    backLegKnee = [-36, -46];
    backLegFoot = [-62, -6];
    frontElbow = [44, -138];
    frontHand = [96, -142];
    backElbow = [38, -128];
    backHand = [88, -134];
    smearOpacity = 0.92;
    smearArc = [62, -138, 102, -1.5, 1.5];
  } else if (anim === 'hitstun') {
    hipY = -84;
    torsoLean = -0.4;
    headTilt = -0.3;
    frontElbow = [14, -128];
    frontHand = [40, -162];
    backElbow = [-28, -120];
    backHand = [-48, -146];
  } else if (anim === 'ko') {
    hipY = -18;
    torsoLean = -1.42;
    headTilt = -0.25;
    coatSway = 0.05;
    frontLegKnee = [34, -18];
    frontLegFoot = [62, -6];
    backLegKnee = [18, -12];
    backLegFoot = [44, -6];
    frontElbow = [-30, -28];
    frontHand = [-52, -12];
    backElbow = [-14, -10];
    backHand = [-32, -6];
  }

  const isGlowingHand =
    anim === 'heavy' || anim === 'ult' || anim === 'ex' || anim === 'pull' || anim === 'light3';

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing * scale, scale);
  if (ghostAlpha !== undefined) ctx.globalAlpha = ghostAlpha;

  // Grounded contact shadow & subtle energy aura ring at feet
  if (ghostAlpha === undefined) {
    ctx.save();
    ctx.fillStyle = 'rgba(20, 14, 24, 0.48)';
    ctx.beginPath();
    ctx.ellipse(0, 0, anim === 'ko' ? 78 : 48, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    if (meterRatio > 0.3 || anim === 'ult' || anim === 'ex') {
      ctx.strokeStyle = energyCol;
      ctx.globalAlpha = Math.min(0.85, 0.22 + meterRatio * 0.5);
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.ellipse(0, -1, 56 + Math.sin(time * 12) * 5, 13, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Einstein floating relativistic golden-cyan pocket-watch astrolabe halo behind back
  if (!isNewton && ghostAlpha === undefined) {
    ctx.save();
    ctx.translate(-30, hipY - 62);
    ctx.strokeStyle = energyCol;
    ctx.lineWidth = 2.8;
    ctx.globalAlpha = 0.78 + Math.sin(time * 6) * 0.18;
    ctx.beginPath();
    ctx.arc(0, 0, 42, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#D9A441';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(time * 2.2) * 26, Math.sin(time * 2.2) * 26);
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(time * 7.5) * 18, Math.sin(time * 7.5) * 18);
    ctx.stroke();
    ctx.restore();
  }

  const hipX = 0;
  const shoulderX = hipX + Math.sin(torsoLean) * 64;
  const shoulderY = hipY - Math.cos(torsoLean) * 64;
  const headX = shoulderX + Math.sin(torsoLean + headTilt) * 29;
  const headY = shoulderY - Math.cos(torsoLean + headTilt) * 29;

  // 1. Billowing layered coattails (with inner crimson lining on Newton!)
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(hipX - 18, hipY - 2);
  ctx.quadraticCurveTo(
    hipX - 46 - coatSway * 50,
    hipY + 38,
    hipX - 66 - coatSway * 76,
    hipY + (isNewton ? 86 : 48) - coatSway * 16
  );
  ctx.lineTo(hipX - 20 - coatSway * 42, hipY + (isNewton ? 78 : 44) - coatSway * 8);
  ctx.quadraticCurveTo(hipX - 10, hipY + 30, hipX + 6, hipY + 2);
  ctx.closePath();
  ctx.fillStyle = isNewton ? liningFill : coatShadow;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.stroke();

  // Outer darker split tail flap overlapping lining
  ctx.beginPath();
  ctx.moveTo(hipX - 12, hipY);
  ctx.quadraticCurveTo(hipX - 34 - coatSway * 38, hipY + 34, hipX - 46 - coatSway * 58, hipY + (isNewton ? 76 : 42));
  ctx.lineTo(hipX - 16 - coatSway * 28, hipY + (isNewton ? 68 : 38));
  ctx.closePath();
  ctx.fillStyle = coatShadow;
  ctx.fill();
  ctx.stroke();

  if (isNewton) {
    ctx.strokeStyle = trimFill;
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.moveTo(hipX - 62 - coatSway * 72, hipY + 82 - coatSway * 15);
    ctx.lineTo(hipX - 22 - coatSway * 42, hipY + 75 - coatSway * 8);
    ctx.stroke();
  }
  ctx.restore();

  // 2. Back Arm (seamless)
  drawSeamlessLimb(ctx, shoulderX - 4, shoulderY + 6, backElbow[0], backElbow[1], backHand[0], backHand[1], 10.5, 9, 7.5, coatFill, coatShadow, rimCol);
  drawHand(ctx, backHand[0], backHand[1], 9.5, skinFill, skinShadow, isNewton ? shirtFill : trimFill, energyCol, isGlowingHand);

  // 3. Back Leg + Boot (seamless)
  drawSeamlessLimb(ctx, hipX - 8, hipY, backLegKnee[0], backLegKnee[1], backLegFoot[0], backLegFoot[1], 13, 10.5, 8.5, pantsFill, '#110D16', rimCol);
  drawHeroBoot(ctx, backLegFoot[0], backLegFoot[1], trimFill);

  // 4. Sculpted Athletic Torso + Waist Sash + High Collar
  ctx.save();
  ctx.translate(hipX, hipY);
  ctx.rotate(torsoLean);
  ctx.beginPath();
  ctx.moveTo(-21, 5);
  ctx.lineTo(-28, -58);
  ctx.lineTo(-10, -70);
  ctx.lineTo(15, -70);
  ctx.lineTo(28, -56);
  ctx.lineTo(19, 5);
  ctx.closePath();
  ctx.fillStyle = coatShadow;
  ctx.fill();

  ctx.fillStyle = coatFill;
  ctx.beginPath();
  ctx.moveTo(-6, 5);
  ctx.lineTo(-10, -70);
  ctx.lineTo(15, -70);
  ctx.lineTo(28, -56);
  ctx.lineTo(19, 5);
  ctx.closePath();
  ctx.fill();

  // Shirt / Cravat V-opening
  ctx.fillStyle = shirtFill;
  ctx.beginPath();
  ctx.moveTo(4, -68);
  ctx.lineTo(19, -63);
  ctx.lineTo(11, -18);
  ctx.lineTo(2, -18);
  ctx.closePath();
  ctx.fill();

  if (isNewton) {
    ctx.fillStyle = trimFill;
    ctx.fillRect(-21, -2, 42, 9);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.strokeRect(-21, -2, 42, 9);
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(17, -24 - i * 13, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    // Ornate curved shoulder epaulet
    ctx.beginPath();
    ctx.ellipse(2, -67, 21, 6.5, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = trimFill;
    ctx.beginPath();
    ctx.moveTo(11, -65);
    ctx.lineTo(17, -59);
    ctx.lineTo(13, -22);
    ctx.lineTo(8, -22);
    ctx.closePath();
    ctx.fill();
  }

  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.9;
  ctx.beginPath();
  ctx.moveTo(-21, 5);
  ctx.lineTo(-28, -58);
  ctx.lineTo(-10, -70);
  ctx.lineTo(15, -70);
  ctx.lineTo(28, -56);
  ctx.lineTo(19, 5);
  ctx.closePath();
  ctx.stroke();

  // Sharp upturned high anime collar
  ctx.fillStyle = coatFill;
  ctx.beginPath();
  ctx.moveTo(-14, -66);
  ctx.lineTo(-27, -86);
  ctx.lineTo(-1, -74);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // 5. Front Leg + Boot (seamless)
  drawSeamlessLimb(ctx, hipX + 6, hipY + 2, frontLegKnee[0], frontLegKnee[1], frontLegFoot[0], frontLegFoot[1], 13.5, 11, 8.5, coatFill, pantsFill, rimCol);
  drawHeroBoot(ctx, frontLegFoot[0], frontLegFoot[1], trimFill);

  // 6. Sculpted Anime Head, Sharp Nose Bridge, Glowing Eyes & Iconic Hair
  ctx.save();
  ctx.translate(headX, headY);
  ctx.rotate(torsoLean * 0.4 + headTilt);

  // Neck
  ctx.fillStyle = skinShadow;
  ctx.fillRect(-7, 6, 14, 18);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.strokeRect(-7, 6, 14, 18);

  if (isNewton) {
    // Sweeping layered mahogany-silver anime hair flowing back
    ctx.fillStyle = hairShadow;
    ctx.beginPath();
    ctx.moveTo(-10, -24);
    ctx.quadraticCurveTo(-38 - coatSway * 18, 4, -48 - coatSway * 40, 44);
    ctx.lineTo(-28 - coatSway * 24, 34);
    ctx.quadraticCurveTo(-28 - coatSway * 22, 56, -16 - coatSway * 26, 64);
    ctx.quadraticCurveTo(-6, 36, 4, 4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.stroke();
  }

  // Sharp anime side-profile face (with subtle nose ridge & strong jawline)
  ctx.beginPath();
  ctx.moveTo(-14, -22);
  ctx.quadraticCurveTo(14, -28, 22, -6);
  ctx.lineTo(25, 2); // sculpted anime nose bridge
  ctx.lineTo(20, 6);
  ctx.lineTo(19, 13);
  ctx.lineTo(3, 23); // heroic chin
  ctx.lineTo(-14, 11);
  ctx.closePath();
  ctx.fillStyle = skinShadow;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = skinFill;
  ctx.fillRect(-6, -28, 36, 46);
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.stroke();

  // Fierce glowing anime eye + dark slanted brow
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(4, -5);
  ctx.lineTo(18, -8);
  ctx.lineTo(16, 0);
  ctx.lineTo(5, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = energyCol;
  ctx.beginPath();
  ctx.arc(13, -4, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(2, -10);
  ctx.lineTo(20, -13);
  ctx.stroke();

  // Iconic Hair
  if (isNewton) {
    ctx.fillStyle = hairFill;
    ctx.beginPath();
    ctx.moveTo(-20, -8);
    ctx.quadraticCurveTo(-24, -36, 4, -38);
    ctx.quadraticCurveTo(28, -36, 28, -10);
    ctx.lineTo(18, -16);
    ctx.lineTo(8, -6);
    ctx.lineTo(4, -18);
    ctx.lineTo(-6, -2);
    ctx.lineTo(-14, -10);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    ctx.strokeStyle = '#FFD98E';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(2, -22, 14, -2.5, -0.7);
    ctx.stroke();
  } else {
    // Iconic sculpted white mustache
    ctx.fillStyle = '#F5F7FA';
    ctx.beginPath();
    ctx.moveTo(5, 9);
    ctx.quadraticCurveTo(16, 3, 27, 11);
    ctx.quadraticCurveTo(17, 16, 6, 14);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Wild static-charged spiky silver anime hair
    ctx.fillStyle = hairFill;
    ctx.beginPath();
    ctx.moveTo(-18, 2);
    ctx.lineTo(-44 - coatSway * 10, -4);
    ctx.lineTo(-24, -14);
    ctx.lineTo(-48 - coatSway * 8, -28);
    ctx.lineTo(-20, -28);
    ctx.lineTo(-32, -52);
    ctx.lineTo(-8, -36);
    ctx.lineTo(-2, -58);
    ctx.lineTo(10, -36);
    ctx.lineTo(28, -48);
    ctx.lineTo(22, -24);
    ctx.lineTo(34, -14);
    ctx.lineTo(16, -12);
    ctx.quadraticCurveTo(2, -24, -14, -10);
    ctx.closePath();
    ctx.fill();

    ctx.save();
    ctx.clip();
    ctx.fillStyle = hairShadow;
    ctx.fillRect(-54, -20, 48, 32);
    ctx.restore();

    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.lineJoin = 'round';
    ctx.stroke();

    ctx.strokeStyle = '#6FF0FF';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-2, -56);
    ctx.lineTo(10, -36);
    ctx.lineTo(27, -46);
    ctx.stroke();
  }
  ctx.restore();

  // 7. Front Arm + Hand (seamless)
  drawSeamlessLimb(ctx, shoulderX + 4, shoulderY + 8, frontElbow[0], frontElbow[1], frontHand[0], frontHand[1], 11.5, 9.5, 8, coatFill, coatShadow, rimCol);
  drawHand(ctx, frontHand[0], frontHand[1], 10.5, skinFill, skinShadow, isNewton ? shirtFill : trimFill, energyCol, isGlowingHand);

  // Subtle sharp hit-spark flash ring directly over torso on damage (no giant egg ellipse!)
  if (hitFlash > 0.05) {
    ctx.save();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 4.5;
    ctx.globalAlpha = Math.min(0.9, hitFlash * 1.4);
    ctx.beginPath();
    ctx.arc(8, hipY - 34, 48 + (1 - hitFlash) * 24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 8. Hand-inked Kinetic Attack Smear Crescent
  drawAnimeSmearArc(ctx, smearArc[0], smearArc[1], smearArc[2], smearArc[3], smearArc[4], energyCol, smearOpacity);

  // 9. Guard Barrier Dome (Shift)
  if (anim === 'guard') {
    ctx.save();
    ctx.strokeStyle = energyCol;
    ctx.fillStyle = isNewton ? 'rgba(255, 122, 24, 0.14)' : 'rgba(43, 228, 255, 0.14)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(22, -110, 68, 108, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = accentCol;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(22, -110, 58, 96, 0, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}
