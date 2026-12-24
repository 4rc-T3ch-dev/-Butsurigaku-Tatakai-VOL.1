import * as THREE from 'three';
import { CHARACTERS, type CharacterId } from './rules';
import { addInkOutline, createAnimeToonMaterial, createContactShadowTexture } from './toonShader';

export type AnimState =
  | 'idle'
  | 'run'
  | 'guard'
  | 'light0'
  | 'light1'
  | 'light2'
  | 'light3'
  | 'heavy'
  | 'ex'
  | 'pull'
  | 'ult'
  | 'dash'
  | 'hitstun'
  | 'ko';

export interface FighterRig {
  root: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  coatTail: THREE.Group;
  auraRing: THREE.Mesh;
  guardDome: THREE.Mesh;
  slashArc: THREE.Mesh;
  materials: THREE.ShaderMaterial[];
  setFlash: (value: number, colorHex?: number) => void;
  setFog: (colorHex: number, density: number) => void;
  animate: (
    time: number,
    animState: AnimState,
    stateProgress: number,
    speedRatio: number,
    meterRatio: number
  ) => void;
}

let _shadowTex: THREE.CanvasTexture | null = null;
function getShadowTex(): THREE.CanvasTexture {
  if (!_shadowTex) _shadowTex = createContactShadowTexture();
  return _shadowTex;
}

/**
 * Builds tall (~3.4m heroic scale), fully articulated modern Japanese anime fighters
 * with shoulder/elbow/hip/knee pivots, sharp coat silhouettes, flowing/spiky hair,
 * expressive glowing eyes, aura rings, guard dome, and crescent melee slash arcs.
 */
export function createFighterRig(id: CharacterId): FighterRig {
  const cfg = CHARACTERS[id];
  const materials: THREE.ShaderMaterial[] = [];
  const mat = (opts: Parameters<typeof createAnimeToonMaterial>[0]) => {
    const m = createAnimeToonMaterial(opts);
    materials.push(m);
    return m;
  };

  const root = new THREE.Group();
  const hips = new THREE.Group();
  hips.position.y = 1.62;
  root.add(hips);

  // Soft contact shadow firmly planted on arena floor
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(1.55, 24),
    new THREE.MeshBasicMaterial({
      map: getShadowTex(),
      transparent: true,
      depthWrite: false,
      opacity: 0.78,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);

  // Energy aura ring beneath fighter (visible when charged or blocking)
  const auraRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.45, 0.08, 8, 32),
    new THREE.MeshBasicMaterial({
      color: cfg.palette.energyHex,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
    })
  );
  auraRing.rotation.x = Math.PI / 2;
  auraRing.position.y = 0.1;
  root.add(auraRing);

  // Guard barrier dome (only shown during Shift Guard)
  const guardDome = new THREE.Mesh(
    new THREE.SphereGeometry(2.15, 16, 12),
    new THREE.MeshBasicMaterial({
      color: cfg.palette.energyHex,
      transparent: true,
      opacity: 0.0,
      wireframe: true,
      depthWrite: false,
    })
  );
  guardDome.position.y = 1.85;
  root.add(guardDome);

  // Dynamic sleek anime crescent slash blade (outer energy + bright white inner core)
  const slashGroup = new THREE.Group();
  const slashOuter = new THREE.Mesh(
    new THREE.RingGeometry(1.75, 2.18, 28, 1, 0, Math.PI * 0.96),
    new THREE.MeshBasicMaterial({
      color: cfg.palette.energyHex,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const slashInner = new THREE.Mesh(
    new THREE.RingGeometry(1.92, 2.06, 28, 1, 0.08, Math.PI * 0.8),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  slashGroup.add(slashOuter, slashInner);
  slashGroup.position.set(0, 2.0, 0.95);
  root.add(slashGroup);
  const slashArc = slashOuter;

  const isNewton = id === 'newton';

  // Exact modern anime palette from character design docs
  const coatMat = mat({
    color: cfg.palette.primaryHex,
    shadowTint: isNewton ? 0x100c1c : 0x202438,
    rimColor: isNewton ? 0xd63838 : 0x2be4ff,
    rimStrength: isNewton ? 0.72 : 0.78,
    specularStrength: isNewton ? 0.3 : 0.22,
  });
  const trimMat = mat({
    color: isNewton ? 0xd9a441 : 0x5b2eff,
    shadowTint: isNewton ? 0x593a14 : 0x21114d,
    rimColor: isNewton ? 0xfff0b5 : 0x99f2ff,
    rimStrength: 0.75,
    specularStrength: 0.88,
    shininess: 68,
  });
  const shirtMat = mat({
    color: isNewton ? 0xf2ede2 : 0xd5dbe6,
    shadowTint: isNewton ? 0x7b7282 : 0x6c7894,
    rimColor: cfg.palette.energyHex,
    rimStrength: 0.38,
  });
  const skinMat = mat({
    color: isNewton ? 0xe8c4a6 : 0xe4b898,
    shadowTint: isNewton ? 0x87545a : 0x7e4f58,
    rimColor: isNewton ? 0xffd19c : 0x8eeeff,
    rimStrength: 0.55,
  });
  const hairMat = mat({
    color: isNewton ? 0x8e839e : 0xe4e7ec,
    shadowTint: isNewton ? 0x3b314d : 0x7884a3,
    rimColor: isNewton ? 0xffc66e : 0x2be4ff,
    rimStrength: 0.88,
    specularStrength: 0.65,
    shininess: 52,
  });
  const eyeGlowMat = new THREE.MeshBasicMaterial({
    color: isNewton ? 0xffd166 : 0x2be4ff,
  });
  const bootMat = mat({
    color: 0x18141f,
    shadowTint: 0x09070d,
    rimColor: cfg.palette.secondaryHex,
    specularStrength: 0.62,
    shininess: 48,
  });

  // Pelvis
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.32, 0.44), bootMat);
  addInkOutline(pelvis, 1.05);
  hips.add(pelvis);

  // Articulated Torso (tall athletic V-taper silhouette)
  const torso = new THREE.Group();
  torso.position.y = 0.16;
  hips.add(torso);

  const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.52, 8), coatMat);
  waist.position.y = 0.26;
  addInkOutline(waist, 1.05);
  torso.add(waist);

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.33, 0.72, 10), coatMat);
  chest.position.y = 0.76;
  chest.scale.set(1.12, 1.0, 0.8);
  addInkOutline(chest, 1.045);
  torso.add(chest);

  // V-lapel / cravat / shirt center
  const innerShirt = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.82, 0.42), shirtMat);
  innerShirt.position.set(0, 0.72, 0.18);
  torso.add(innerShirt);

  // High collar for crisp modern anime profile
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.26, 8, 1, true, Math.PI * 0.25, Math.PI * 1.5), coatMat);
  collar.position.set(0, 1.18, -0.04);
  torso.add(collar);

  // Gold buttons / trim (Newton) or glowing tie/pocket accent (Einstein)
  if (isNewton) {
    for (let i = 0; i < 4; i++) {
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), trimMat);
      btn.position.set(0.2, 0.48 + i * 0.18, 0.36);
      torso.add(btn);
      const btnL = btn.clone();
      btnL.position.x = -0.2;
      torso.add(btnL);
    }
    // Ornate gold shoulder epaulets
    for (const sx of [-0.52, 0.52]) {
      const epaulet = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.38), trimMat);
      epaulet.position.set(sx, 1.05, 0);
      epaulet.rotation.z = sx < 0 ? 0.18 : -0.18;
      addInkOutline(epaulet, 1.08);
      torso.add(epaulet);
    }
  } else {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.65, 0.08), trimMat);
    strap.position.set(0, 0.68, 0.4);
    torso.add(strap);
    // Floating pocket watch energy ring behind Einstein's back
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.045, 6, 24), new THREE.MeshBasicMaterial({ color: 0x2be4ff }));
    ring.position.set(0, 0.85, -0.45);
    torso.add(ring);
  }

  // Dramatic billowing tailored coat tails (pivoted at back waist!)
  const coatTail = new THREE.Group();
  coatTail.position.set(0, 0.16, -0.2);
  hips.add(coatTail);
  if (isNewton) {
    // Sleek gold-buckled waist sash bridging torso to coat tails
    const sash = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.14, 0.5), trimMat);
    sash.position.set(0, 0.04, 0.18);
    addInkOutline(sash, 1.04);
    coatTail.add(sash);

    for (const sx of [-0.22, 0.22]) {
      const tailGeo = new THREE.CylinderGeometry(0.18, 0.28, 1.18, 4);
      const tail = new THREE.Mesh(tailGeo, coatMat);
      tail.scale.set(1.22, 1.0, 0.22);
      tail.position.set(sx, -0.58, -0.1);
      tail.rotation.y = Math.PI / 4;
      tail.rotation.x = 0.26;
      tail.rotation.z = sx < 0 ? 0.1 : -0.1;
      addInkOutline(tail, 1.055);
      coatTail.add(tail);

      const hem = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.09, 0.09), trimMat);
      hem.position.set(sx * 1.12, -1.12, -0.24);
      hem.rotation.x = 0.26;
      hem.rotation.z = sx < 0 ? 0.1 : -0.1;
      coatTail.add(hem);
    }
  } else {
    const jacketBack = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.48, 0.72, 6), coatMat);
    jacketBack.scale.set(1.15, 1.0, 0.24);
    jacketBack.position.set(0, -0.28, -0.08);
    jacketBack.rotation.x = 0.18;
    addInkOutline(jacketBack, 1.05);
    coatTail.add(jacketBack);
  }

  // Head with sculpted anime jawline, brows, glowing eyes & iconic hair
  const head = new THREE.Group();
  head.position.set(0, 1.25, 0.02);
  torso.add(head);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.26, 8), skinMat);
  neck.position.y = 0.04;
  head.add(neck);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), skinMat);
  skull.position.y = 0.34;
  skull.scale.set(0.92, 1.06, 0.98);
  addInkOutline(skull, 1.05);
  head.add(skull);

  // Sharp angular anime chin
  const chin = new THREE.Mesh(new THREE.ConeGeometry(0.21, 0.24, 5), skinMat);
  chin.rotation.x = Math.PI;
  chin.position.set(0, 0.13, 0.14);
  head.add(chin);

  // Fierce glowing anime eyes
  for (const sx of [-0.11, 0.11]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.045, 0.06), eyeGlowMat);
    eye.position.set(sx, 0.35, 0.29);
    eye.rotation.z = sx < 0 ? -0.18 : 0.18;
    head.add(eye);
  }

  if (isNewton) {
    // Flowing dramatic layered anime hair curving smoothly down the back
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.355, 14, 12), hairMat);
    crown.position.set(0, 0.41, -0.06);
    crown.scale.set(1.06, 0.96, 1.15);
    addInkOutline(crown, 1.055);
    head.add(crown);

    // Swept shoulder-length locks curved smoothly behind the crown
    for (let i = -2; i <= 2; i++) {
      const t = Math.abs(i) / 2;
      const len = 0.92 - t * 0.18;
      const wave = new THREE.Mesh(new THREE.ConeGeometry(0.155 - t * 0.02, len, 7), hairMat);
      wave.position.set(i * 0.145, 0.06, -0.3 + t * 0.06);
      wave.rotation.x = Math.PI + 0.24;
      wave.rotation.z = -i * 0.14;
      addInkOutline(wave, 1.065);
      head.add(wave);
    }
    // Lower tapered tips giving an unmistakable hero anime silhouette
    for (const sx of [-0.14, 0, 0.14]) {
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.56, 6), hairMat);
      tip.position.set(sx, -0.32, -0.4);
      tip.rotation.x = Math.PI + 0.42;
      tip.rotation.z = -sx * 0.5;
      addInkOutline(tip, 1.06);
      head.add(tip);
    }
    for (const sx of [-0.3, 0.3]) {
      const bang = new THREE.Mesh(new THREE.ConeGeometry(0.105, 0.58, 5), hairMat);
      bang.position.set(sx, 0.16, 0.09);
      bang.rotation.x = Math.PI - 0.15;
      bang.rotation.z = sx < 0 ? 0.22 : -0.22;
      addInkOutline(bang, 1.07);
      head.add(bang);
    }
  } else {
    // Einstein iconic wild static-charged spiky silver hair + sharp white mustache
    const stache = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.075, 0.12), hairMat);
    stache.position.set(0, 0.21, 0.3);
    addInkOutline(stache, 1.08);
    head.add(stache);

    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10), hairMat);
    crown.position.set(0, 0.44, -0.06);
    addInkOutline(crown, 1.055);
    head.add(crown);

    const spikeDefs: Array<[number, number, number, number, number]> = [
      [-0.36, 0.56, -0.05, 0.1, 0.92],
      [0.36, 0.56, -0.05, 0.1, -0.92],
      [-0.24, 0.72, -0.14, -0.45, 0.48],
      [0.24, 0.72, -0.14, -0.45, -0.48],
      [0.0, 0.76, -0.12, -0.35, 0.0],
      [-0.42, 0.36, -0.2, -0.3, 1.18],
      [0.42, 0.36, -0.2, -0.3, -1.18],
      [0.0, 0.46, -0.42, -1.12, 0.0],
    ];
    for (const [sx, sy, sz, rx, rz] of spikeDefs) {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.58, 5), hairMat);
      sp.position.set(sx, sy, sz);
      sp.rotation.set(rx, 0, rz);
      addInkOutline(sp, 1.07);
      head.add(sp);
    }
  }

  // Helper to build articulated arms & legs
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.56, 0.98, 0);
    torso.add(shoulder);

    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.42, 4, 8), coatMat);
    upper.position.y = -0.28;
    addInkOutline(upper, 1.06);
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.y = -0.58;
    shoulder.add(elbow);

    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.125, 0.4, 4, 8), coatMat);
    fore.position.y = -0.24;
    addInkOutline(fore, 1.06);
    elbow.add(fore);

    // Crisp cuff trim + clenched combat fist
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 8), isNewton ? shirtMat : trimMat);
    cuff.position.y = -0.46;
    elbow.add(cuff);

    const fist = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.26), skinMat);
    fist.position.y = -0.58;
    addInkOutline(fist, 1.08);
    elbow.add(fist);

    return { shoulder, elbow };
  };

  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.22, -0.1, 0);
    hips.add(hip);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.175, 0.52, 4, 8), isNewton ? coatMat : bootMat);
    thigh.position.y = -0.36;
    addInkOutline(thigh, 1.06);
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.74;
    hip.add(knee);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.145, 0.5, 4, 8), bootMat);
    shin.position.y = -0.34;
    addInkOutline(shin, 1.06);
    knee.add(shin);

    // Heavy planted anime boot
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 0.54), bootMat);
    foot.position.set(0, -0.66, 0.14);
    addInkOutline(foot, 1.07);
    knee.add(foot);

    return { hip, knee };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  return {
    root,
    hips,
    torso,
    head,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    coatTail,
    auraRing,
    guardDome,
    slashArc,
    materials,
    setFlash(value: number, colorHex = 0xffffff) {
      for (const m of materials) {
        m.uniforms.uFlash.value = value;
        m.uniforms.uFlashColor.value.setHex(colorHex);
      }
    },
    setFog(colorHex: number, density: number) {
      for (const m of materials) {
        m.uniforms.uFogColor.value.setHex(colorHex);
        m.uniforms.uFogDensity.value = density;
      }
    },
    animate(time: number, state: AnimState, p: number, speedRatio: number, meterRatio: number) {
      // Smooth default combat guard stance
      const breathe = Math.sin(time * 4.5);
      hips.position.y = 1.6 + breathe * 0.04;
      hips.rotation.set(0, 0, 0);
      torso.rotation.set(0.08, 0, 0);
      head.rotation.set(0, 0, 0);
      coatTail.rotation.x = 0.12 + speedRatio * 0.55 + Math.sin(time * 7) * 0.08;

      leftArm.shoulder.rotation.set(-0.9, 0.2, 0.28);
      leftArm.elbow.rotation.set(-1.1, 0, 0);
      rightArm.shoulder.rotation.set(-0.85, -0.22, -0.28);
      rightArm.elbow.rotation.set(-1.25, 0, 0);
      leftLeg.hip.rotation.set(-0.2, 0, 0.08);
      leftLeg.knee.rotation.set(0.26, 0, 0);
      rightLeg.hip.rotation.set(0.2, 0, -0.08);
      rightLeg.knee.rotation.set(0.18, 0, 0);

      const auraMat = auraRing.material as THREE.MeshBasicMaterial;
      auraMat.opacity = Math.min(0.85, 0.12 + meterRatio * 0.48 + (state === 'ult' ? 0.4 : 0));
      auraRing.rotation.z = time * (2.2 + meterRatio * 4.0);
      auraRing.scale.setScalar(1.0 + Math.sin(time * 9) * 0.06);

      const guardMat = guardDome.material as THREE.MeshBasicMaterial;
      guardMat.opacity = state === 'guard' ? 0.36 : 0;
      guardDome.rotation.y = time * 1.6;

      const slashMat = slashOuter.material as THREE.MeshBasicMaterial;
      const slashCoreMat = slashInner.material as THREE.MeshBasicMaterial;
      let slashOp = 0;

      if (state === 'run') {
        const stride = time * 13.5;
        hips.position.y = 1.56 + Math.abs(Math.sin(stride)) * 0.14;
        torso.rotation.x = 0.38;
        leftLeg.hip.rotation.x = Math.sin(stride) * 0.72;
        leftLeg.knee.rotation.x = Math.max(0.12, -Math.sin(stride) * 0.65);
        rightLeg.hip.rotation.x = -Math.sin(stride) * 0.72;
        rightLeg.knee.rotation.x = Math.max(0.12, Math.sin(stride) * 0.65);
        leftArm.shoulder.rotation.x = -Math.sin(stride) * 0.65 - 0.3;
        rightArm.shoulder.rotation.x = Math.sin(stride) * 0.65 - 0.3;
        coatTail.rotation.x = 0.75 + Math.sin(stride) * 0.16;
      } else if (state === 'guard') {
        hips.position.y = 1.44;
        torso.rotation.x = 0.22;
        leftArm.shoulder.rotation.set(-1.35, -0.5, 0.35);
        leftArm.elbow.rotation.set(-1.35, 0, 0);
        rightArm.shoulder.rotation.set(-1.35, 0.5, -0.35);
        rightArm.elbow.rotation.set(-1.35, 0, 0);
        leftLeg.hip.rotation.set(-0.35, 0, 0.12);
        rightLeg.hip.rotation.set(0.32, 0, -0.12);
      } else if (state === 'dash') {
        torso.rotation.x = 0.62;
        hips.position.y = 1.48;
        leftArm.shoulder.rotation.set(0.75, 0, 0.35);
        rightArm.shoulder.rotation.set(0.75, 0, -0.35);
        coatTail.rotation.x = 1.15;
      } else if (state === 'light0') {
        // Snappy Left Jab
        const punch = Math.sin(p * Math.PI);
        torso.rotation.set(0.18, 0.45 * punch, 0);
        leftArm.shoulder.rotation.set(-1.55 * punch - 0.3, -0.1, 0.12);
        leftArm.elbow.rotation.set(-0.15, 0, 0);
        slashOp = punch * 0.85;
        slashGroup.rotation.set(0.3, 0.4, -0.6);
        slashGroup.scale.setScalar(0.85 + punch * 0.38);
      } else if (state === 'light1') {
        // Explosive Right Cross
        const punch = Math.sin(p * Math.PI);
        torso.rotation.set(0.24, -0.62 * punch, 0);
        rightArm.shoulder.rotation.set(-1.62 * punch - 0.3, 0.1, -0.1);
        rightArm.elbow.rotation.set(-0.08, 0, 0);
        slashOp = punch * 0.9;
        slashGroup.rotation.set(-0.2, -0.5, 0.8);
        slashGroup.scale.setScalar(0.95 + punch * 0.48);
      } else if (state === 'light2') {
        // Rising Anime Uppercut!
        const punch = Math.sin(p * Math.PI);
        hips.position.y = 1.56 + punch * 0.35;
        torso.rotation.set(-0.15, 0.55 * punch, 0);
        leftArm.shoulder.rotation.set(-2.35 * punch, 0, 0.18);
        leftArm.elbow.rotation.set(-0.5, 0, 0);
        slashOp = punch * 0.95;
        slashGroup.rotation.set(Math.PI * 0.42, 0.2, -1.2);
        slashGroup.scale.setScalar(1.05 + punch * 0.55);
      } else if (state === 'light3') {
        // Infinite Acceleration Rapid Punch Flurry!
        const rapid = Math.sin(time * 42);
        torso.rotation.set(0.28, rapid * 0.42, 0);
        leftArm.shoulder.rotation.set(-1.65 - rapid * 0.45, 0, 0.15);
        rightArm.shoulder.rotation.set(-1.65 + rapid * 0.45, 0, -0.15);
        leftArm.elbow.rotation.set(-0.12, 0, 0);
        rightArm.elbow.rotation.set(-0.12, 0, 0);
        slashOp = 0.78;
        slashGroup.rotation.set(Math.sin(time * 30), Math.cos(time * 26), time * 14);
        slashGroup.scale.setScalar(1.18);
      } else if (state === 'heavy') {
        // Massive Two-Handed Palm Thrust / Lorentz Contraction Beam Pose!
        const strike = Math.sin(Math.min(1, p * 1.3) * Math.PI);
        torso.rotation.set(0.32, 0, 0);
        leftArm.shoulder.rotation.set(-1.58 * strike - 0.5, -0.22, 0.12);
        rightArm.shoulder.rotation.set(-1.58 * strike - 0.5, 0.22, -0.12);
        leftArm.elbow.rotation.set(-0.08, 0, 0);
        rightArm.elbow.rotation.set(-0.08, 0, 0);
        leftLeg.hip.rotation.set(-0.48, 0, 0.1);
        rightLeg.hip.rotation.set(0.45, 0, -0.1);
        slashOp = strike * 0.96;
        slashGroup.rotation.set(0.05, 0, time * 10);
        slashGroup.scale.setScalar(1.25 + strike * 0.45);
      } else if (state === 'ex' || state === 'pull') {
        const s = Math.sin(p * Math.PI);
        hips.position.y = 1.65 + s * 0.48;
        torso.rotation.set(-0.18, s * 1.2, 0);
        leftArm.shoulder.rotation.set(-1.5, 0, 1.1 * s);
        rightArm.shoulder.rotation.set(-1.5, 0, -1.1 * s);
        slashOp = s * 0.92;
        slashGroup.rotation.set(Math.PI / 2, 0, time * 12);
        slashGroup.scale.setScalar(1.48);
      } else if (state === 'ult') {
        // Dramatic Ultimate Summoning Pose!
        const u = Math.sin(p * Math.PI);
        hips.position.y = 1.9 + u * 0.65;
        torso.rotation.set(-0.22, 0, 0);
        leftArm.shoulder.rotation.set(-2.2, 0, 0.85);
        rightArm.shoulder.rotation.set(-2.2, 0, -0.85);
        leftArm.elbow.rotation.set(-0.3, 0, 0);
        rightArm.elbow.rotation.set(-0.3, 0, 0);
        slashOp = 0.98;
        slashGroup.rotation.set(time * 9, time * 7, 0);
        slashGroup.scale.setScalar(1.9);
      } else if (state === 'hitstun') {
        torso.rotation.set(-0.42, 0.25, 0.14);
        head.rotation.set(-0.32, 0, 0);
        leftArm.shoulder.rotation.set(-0.4, 0, 0.85);
        rightArm.shoulder.rotation.set(-0.4, 0, -0.85);
        hips.position.y = 1.5;
      } else if (state === 'ko') {
        hips.position.y = 0.65;
        hips.rotation.x = -Math.PI * 0.46;
        coatTail.rotation.x = 0;
      }

      slashMat.opacity = slashOp;
      slashCoreMat.opacity = slashOp * 0.92;
    },
  };
}
