import * as THREE from 'three';
import { STAGE_MAP, type StageId } from './rules';
import {
  addInkOutline,
  createAnimeSkyTexture,
  createAnimeToonMaterial,
  createClockDialTexture,
  createStageFloorTexture,
} from './toonShader';

export interface DestructibleBench {
  mesh: THREE.Group;
  x: number;
  z: number;
  hp: number;
  broken: boolean;
}

export interface ArenaHandles {
  root: THREE.Group;
  stageId: StageId;
  radius: number;
  benches: DestructibleBench[];
  trainHazard: {
    active: boolean;
    warning: boolean;
    x: number;
    z: number;
    timer: number;
    mesh: THREE.Group | null;
    warningStrip: THREE.Mesh | null;
  };
  update: (time: number, dt: number) => void;
  damageBenchNear: (x: number, z: number, radius: number, dmg: number) => { x: number; z: number } | null;
  dispose: () => void;
}

function createWoodenBench(fogColor: number): THREE.Group {
  const g = new THREE.Group();
  const wood = createAnimeToonMaterial({ color: 0x7c4e2e, shadowTint: 0x2b1b18, fogColor });
  const iron = createAnimeToonMaterial({ color: 0x1e1d26, shadowTint: 0x0b0a10, specularStrength: 0.6, fogColor });

  const seat = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.22, 1.0), wood);
  seat.position.y = 0.85;
  addInkOutline(seat, 1.05);
  g.add(seat);

  const back = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.85, 0.18), wood);
  back.position.set(0, 1.48, -0.44);
  back.rotation.x = -0.14;
  addInkOutline(back, 1.05);
  g.add(back);

  for (const sx of [-1.35, 1.35]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.88, 0.92), iron);
    leg.position.set(sx, 0.44, 0);
    addInkOutline(leg, 1.08);
    g.add(leg);
  }
  return g;
}

function createSteamFreightTrain(fogColor: number): THREE.Group {
  const g = new THREE.Group();
  const body = createAnimeToonMaterial({ color: 0x1e1a24, shadowTint: 0x0a0810, specularStrength: 0.65, fogColor });
  const red = createAnimeToonMaterial({ color: 0x992626, shadowTint: 0x3b1116, fogColor });
  const brass = createAnimeToonMaterial({ color: 0xd9a441, shadowTint: 0x5c3c12, specularStrength: 0.88, fogColor });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });

  const boiler = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 1.85, 8.2, 14), body);
  boiler.rotation.z = Math.PI / 2;
  boiler.position.set(0, 2.75, 0);
  addInkOutline(boiler, 1.03);
  g.add(boiler);

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(10.5, 1.2, 3.8), red);
  chassis.position.set(0, 1.1, 0);
  addInkOutline(chassis, 1.03);
  g.add(chassis);

  const headlight = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.72, 0.7, 12), lampMat);
  headlight.rotation.z = Math.PI / 2;
  headlight.position.set(4.5, 3.0, 0);
  g.add(headlight);

  const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.45, 2.2, 10), brass);
  stack.position.set(2.4, 5.2, 0);
  addInkOutline(stack, 1.05);
  g.add(stack);

  const cab = new THREE.Mesh(new THREE.BoxGeometry(4.2, 4.2, 3.9), red);
  cab.position.set(-4.6, 3.5, 0);
  addInkOutline(cab, 1.03);
  g.add(cab);

  const car = new THREE.Mesh(new THREE.BoxGeometry(11.5, 4.1, 3.8), body);
  car.position.set(-13.4, 3.2, 0);
  addInkOutline(car, 1.02);
  g.add(car);

  return g;
}

export function buildArena(stageId: StageId): ArenaHandles {
  const cfg = STAGE_MAP[stageId];
  const root = new THREE.Group();
  const radius = cfg.radius;
  const benches: DestructibleBench[] = [];
  const animatedRings: THREE.Object3D[] = [];
  const waves: THREE.Mesh[] = [];

  // Dramatic sky dome matched to stage mood
  const skyTex = createAnimeSkyTexture(cfg.skyTop, cfg.skyMid, cfg.skyHorizon);
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(220, 24, 16),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
  );
  root.add(skyDome);

  // Arena Floor
  const floorTex = createStageFloorTexture(stageId);
  const floorMat = new THREE.MeshBasicMaterial({ map: floorTex });
  const floor = new THREE.Mesh(
    stageId === 'viaduct'
      ? new THREE.BoxGeometry(radius * 2.15, 0.4, radius * 1.4)
      : new THREE.CircleGeometry(radius + 2.5, 64),
    floorMat
  );
  if (stageId !== 'viaduct') {
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.01;
  } else {
    floor.position.y = -0.19;
  }
  root.add(floor);

  const trainHazard: ArenaHandles['trainHazard'] = {
    active: false,
    warning: false,
    x: -78,
    z: -4.2,
    timer: 7.5,
    mesh: null,
    warningStrip: null,
  };

  if (stageId === 'colonnade') {
    const marble = createAnimeToonMaterial({ color: 0xe3dac7, shadowTint: 0x525d7d, rimColor: 0xfff0c8, fogColor: cfg.fogColor });
    const hedge = createAnimeToonMaterial({ color: 0x2f6b47, shadowTint: 0x16362d, rimColor: 0x9ef0b2, fogColor: cfg.fogColor });
    const gold = createAnimeToonMaterial({ color: 0xd9a441, shadowTint: 0x5e3e14, specularStrength: 0.85, fogColor: cfg.fogColor });

    // Ground courtyard rim
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(radius + 3.6, radius + 4.4, 2.2, 48), marble);
    plinth.position.y = -1.12;
    root.add(plinth);

    // Grand Classical Marble Colonnade Pillars circling the arena
    const pillarGeo = new THREE.CylinderGeometry(1.15, 1.32, 16, 12);
    const capGeo = new THREE.BoxGeometry(3.2, 1.2, 3.2);
    const beamGeo = new THREE.TorusGeometry(radius + 2.2, 0.95, 8, 48);
    const ringBeam = new THREE.Mesh(beamGeo, marble);
    ringBeam.rotation.x = Math.PI / 2;
    ringBeam.position.y = 16.5;
    addInkOutline(ringBeam, 1.015);
    root.add(ringBeam);

    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const px = Math.cos(a) * (radius + 2.2);
      const pz = Math.sin(a) * (radius + 2.2);
      const col = new THREE.Mesh(pillarGeo, marble);
      col.position.set(px, 8, pz);
      addInkOutline(col, 1.04);
      root.add(col);

      const cap = new THREE.Mesh(capGeo, gold);
      cap.position.set(px, 15.6, pz);
      root.add(cap);

      if (i % 2 === 0) {
        const bush = new THREE.Mesh(new THREE.BoxGeometry(5.5, 2.4, 2.0), hedge);
        bush.position.set(Math.cos(a + 0.19) * (radius + 4.2), 1.2, Math.sin(a + 0.19) * (radius + 4.2));
        bush.rotation.y = -(a + 0.19) + Math.PI / 2;
        addInkOutline(bush, 1.04);
        root.add(bush);
      }
    }

    // 3 Destructible Wooden Park Benches!
    const benchSpots: Array<[number, number, number]> = [
      [-10.5, -9, 0.55],
      [10.5, -9, -0.55],
      [0, 11.5, Math.PI],
    ];
    for (const [bx, bz, bry] of benchSpots) {
      const b = createWoodenBench(cfg.fogColor);
      b.position.set(bx, 0, bz);
      b.rotation.y = bry;
      root.add(b);
      benches.push({ mesh: b, x: bx, z: bz, hp: 80, broken: false });
    }

    // Distant anime sunlit mountain silhouettes with crisp snow caps
    const peakMat = createAnimeToonMaterial({ color: 0x62779b, shadowTint: 0x2c385e, fogColor: cfg.fogColor });
    const snowMat = createAnimeToonMaterial({ color: 0xf4f7fc, shadowTint: 0xa6bedb, fogColor: cfg.fogColor });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const px = Math.cos(a) * 115;
      const pz = Math.sin(a) * 115;
      const h = 58 + (i % 3) * 14;
      const pk = new THREE.Mesh(new THREE.ConeGeometry(34, h, 6), peakMat);
      pk.position.set(px, h * 0.36, pz);
      root.add(pk);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(13.5, h * 0.36, 6), snowMat);
      cap.position.set(px, h * 0.69, pz);
      root.add(cap);
    }
  } else if (stageId === 'station') {
    const stone = createAnimeToonMaterial({ color: 0x3b3d4f, shadowTint: 0x161724, fogColor: cfg.fogColor, fogDensity: 0.011 });
    const brass = createAnimeToonMaterial({ color: 0xd9a441, shadowTint: 0x543812, specularStrength: 0.9, fogColor: cfg.fogColor });
    const iron = createAnimeToonMaterial({ color: 0x1f2433, shadowTint: 0x0b0d14, specularStrength: 0.65, fogColor: cfg.fogColor });
    const glass = createAnimeToonMaterial({ color: 0x2c6e85, shadowTint: 0x14334a, rimColor: 0x7deaff, rimStrength: 0.65, fogColor: cfg.fogColor });
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xffc86b });

    // Towering Victorian Glass & Iron arched roof grounded with side pillars (open center bay frames the clock)
    for (const x of [-36, -24, -12, 12, 24, 36]) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(28, 0.72, 8, 28, Math.PI), iron);
      rib.position.set(x, 0, -2);
      rib.rotation.y = Math.PI / 2;
      root.add(rib);

      // Grounded vertical iron columns tying the arches cleanly into the back wall/platform
      const colL = new THREE.Mesh(new THREE.BoxGeometry(0.9, 14, 0.9), iron);
      colL.position.set(x, 7, -29.2);
      root.add(colL);

      // Hanging amber gas lamps
      for (const lz of [-13, 13]) {
        const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), lampMat);
        lamp.position.set(x, 15.5, lz);
        root.add(lamp);
      }
    }

    // Back Grand Clock Wall (clock lowered so it frames cleanly beneath the top HP bar)
    const wall = new THREE.Mesh(new THREE.BoxGeometry(74, 34, 3), stone);
    wall.position.set(0, 16, -30.2);
    root.add(wall);

    // Arched stained glass skylight positioned behind and above the clock dial
    const skylight = new THREE.Mesh(new THREE.BoxGeometry(54, 14, 0.8), glass);
    skylight.position.set(0, 21.5, -29.0);
    root.add(skylight);

    const dialTex = createClockDialTexture();
    const dial = new THREE.Mesh(new THREE.CircleGeometry(4.9, 32), new THREE.MeshBasicMaterial({ map: dialTex }));
    dial.position.set(0, 11.2, -28.2);
    root.add(dial);
    const frame = new THREE.Mesh(new THREE.TorusGeometry(5.05, 0.44, 10, 32), brass);
    frame.position.set(0, 11.2, -28.1);
    root.add(frame);

    // Golden Track Warning Strip + Live Speeding Steam Train!
    const warningStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(radius * 2.5, 5.2),
      new THREE.MeshBasicMaterial({
        color: 0xffb703,
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    warningStrip.rotation.x = -Math.PI / 2;
    warningStrip.position.set(0, 0.06, -4.2);
    root.add(warningStrip);
    trainHazard.warningStrip = warningStrip;

    const train = createSteamFreightTrain(cfg.fogColor);
    train.position.set(-78, 0, -4.2);
    root.add(train);
    trainHazard.mesh = train;
  } else if (stageId === 'viaduct') {
    const stone = createAnimeToonMaterial({ color: 0xc2b9a7, shadowTint: 0x3b486e, fogColor: cfg.fogColor, fogDensity: 0.0055 });
    const rail = createAnimeToonMaterial({ color: 0x7e7971, shadowTint: 0x2c3347, fogColor: cfg.fogColor });
    const sea = createAnimeToonMaterial({ color: 0x1680b8, shadowTint: 0x0b365e, rimColor: 0x99f2ff, specularStrength: 0.72, fogColor: cfg.fogColor });

    // Churning azure ocean below the viaduct
    const ocean = new THREE.Mesh(new THREE.PlaneGeometry(360, 360, 16, 16), sea);
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.y = -11.5;
    root.add(ocean);

    // Stylized rising sea-foam plumes along sides
    const foamMat = new THREE.MeshBasicMaterial({ color: 0xe6fbff, transparent: true, opacity: 0.8 });
    for (let i = 0; i < 14; i++) {
      const w = new THREE.Mesh(new THREE.ConeGeometry(2.2, 6.2, 7), foamMat);
      w.position.set(-36 + i * 5.8, -10.0, i % 2 === 0 ? -24 : 24);
      root.add(w);
      waves.push(w);
    }

    // Bridge low side parapets
    const parapetGeo = new THREE.BoxGeometry(radius * 2.2, 1.5, 1.1);
    const pBack = new THREE.Mesh(parapetGeo, rail);
    pBack.position.set(0, 0.75, -radius * 0.72);
    addInkOutline(pBack, 1.02);
    const pFront = new THREE.Mesh(parapetGeo, rail);
    pFront.position.set(0, 0.75, radius * 0.72);
    addInkOutline(pFront, 1.02);
    root.add(pBack, pFront);

    // Towering arched piers supporting bridge
    for (let x = -40; x <= 40; x += 20) {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(9, 1.8, 8, 20, Math.PI), stone);
      arch.position.set(x, -11, -radius * 0.72);
      root.add(arch);
    }

    // Dramatic multi-puff sunlit anime clouds
    const cloudMat = new THREE.MeshBasicMaterial({ color: 0xf4f9ff, fog: false });
    const cloudShadowMat = new THREE.MeshBasicMaterial({ color: 0xc2dced, fog: false });
    for (let i = 0; i < 6; i++) {
      const cg = new THREE.Group();
      const base = new THREE.Mesh(new THREE.SphereGeometry(8.5, 10, 8), cloudMat);
      base.scale.set(1.9, 0.55, 0.9);
      const puffL = new THREE.Mesh(new THREE.SphereGeometry(6.2, 10, 8), cloudMat);
      puffL.position.set(-8.5, 1.8, 0.5);
      puffL.scale.set(1.15, 0.72, 0.85);
      const puffR = new THREE.Mesh(new THREE.SphereGeometry(5.6, 10, 8), cloudMat);
      puffR.position.set(8.2, 0.9, -0.4);
      puffR.scale.set(1.2, 0.65, 0.85);
      const under = new THREE.Mesh(new THREE.SphereGeometry(9.0, 10, 8), cloudShadowMat);
      under.position.set(0, -1.6, 0.6);
      under.scale.set(1.85, 0.35, 0.85);
      cg.add(under, base, puffL, puffR);
      cg.position.set(-92 + i * 36, 26 + (i % 2) * 7, -96 - (i % 3) * 12);
      root.add(cg);
    }
  } else {
    // Stage 4: Gravitational Sundial Platform — Epic Twilight Cosmic Showdown!
    const darkStone = createAnimeToonMaterial({ color: 0x221d38, shadowTint: 0x0d0a1a, rimColor: 0xd9a441, fogColor: cfg.fogColor, fogDensity: 0.0068 });
    const brass = createAnimeToonMaterial({ color: 0xd9a441, shadowTint: 0x5c3a12, rimColor: 0xfff3b0, specularStrength: 0.92, fogColor: cfg.fogColor });
    const cyan = new THREE.MeshBasicMaterial({ color: 0x2be4ff });
    const violet = new THREE.MeshBasicMaterial({ color: 0x5b2eff });

    const discBase = new THREE.Mesh(new THREE.CylinderGeometry(radius + 1.8, radius * 0.62, 6.2, 48), darkStone);
    discBase.position.y = -3.12;
    addInkOutline(discBase, 1.015);
    root.add(discBase);

    // Massive counter-rotating relativistic brass & energy astrolabe rings!
    const r1 = new THREE.Mesh(new THREE.TorusGeometry(radius + 4.5, 0.52, 8, 64), brass);
    r1.rotation.x = Math.PI / 2;
    r1.position.y = -0.8;
    root.add(r1);
    animatedRings.push(r1);

    const r2 = new THREE.Mesh(new THREE.TorusGeometry(radius + 10.5, 0.36, 8, 64), cyan);
    r2.rotation.set(Math.PI * 0.42, 0.2, 0);
    r2.position.y = 2.5;
    root.add(r2);
    animatedRings.push(r2);

    const r3 = new THREE.Mesh(new THREE.TorusGeometry(radius + 17.5, 0.45, 8, 64), violet);
    r3.rotation.set(-Math.PI * 0.36, -0.35, 0);
    r3.position.y = 5.5;
    root.add(r3);
    animatedRings.push(r3);

    // Floating sculpted relic monoliths around the sundial with brass & energy runes
    const obeliskGeo = new THREE.BoxGeometry(1.75, 11.5, 1.75);
    const capGeo = new THREE.ConeGeometry(1.3, 2.2, 4);
    const runeGeo = new THREE.BoxGeometry(1.9, 0.35, 1.9);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const g = new THREE.Group();
      const ob = new THREE.Mesh(obeliskGeo, darkStone);
      addInkOutline(ob, 1.05);
      g.add(ob);
      const cap = new THREE.Mesh(capGeo, brass);
      cap.position.y = 6.85;
      cap.rotation.y = Math.PI / 4;
      g.add(cap);
      const rune = new THREE.Mesh(runeGeo, i % 2 === 0 ? cyan : violet);
      rune.position.y = 2.6;
      g.add(rune);
      const rune2 = new THREE.Mesh(runeGeo, brass);
      rune2.position.y = -1.8;
      g.add(rune2);
      g.position.set(Math.cos(a) * (radius + 6.5), 4.6, Math.sin(a) * (radius + 6.5));
      g.rotation.y = a;
      g.rotation.z = 0.12;
      root.add(g);
    }
  }

  return {
    root,
    stageId,
    radius,
    benches,
    trainHazard,
    update(time: number, dt: number) {
      // Animate Sundial rings
      for (let i = 0; i < animatedRings.length; i++) {
        animatedRings[i].rotation.z += dt * (i % 2 === 0 ? 0.42 : -0.68);
        animatedRings[i].rotation.y += dt * 0.14;
      }

      // Animate ocean foam plumes
      for (let i = 0; i < waves.length; i++) {
        waves[i].scale.y = 0.75 + Math.sin(time * 2.8 + i * 0.9) * 0.45;
      }

      // Animate Victorian Station speeding steam train hazard!
      if (stageId === 'station' && trainHazard.mesh && trainHazard.warningStrip) {
        trainHazard.timer -= dt;
        const wMat = trainHazard.warningStrip.material as THREE.MeshBasicMaterial;
        if (trainHazard.timer <= 3.0 && trainHazard.timer > 0) {
          trainHazard.warning = true;
          wMat.opacity = 0.28 + Math.abs(Math.sin(time * 12)) * 0.42;
        } else if (trainHazard.timer <= 0) {
          trainHazard.warning = false;
          trainHazard.active = true;
          wMat.opacity = 0.15;
          trainHazard.x += dt * 52;
          trainHazard.mesh.position.x = trainHazard.x;
          if (trainHazard.x > 88) {
            trainHazard.active = false;
            trainHazard.x = -78;
            trainHazard.mesh.position.x = -78;
            trainHazard.timer = 16.0;
            wMat.opacity = 0;
          }
        } else {
          wMat.opacity = 0;
        }
      }
    },
    damageBenchNear(x: number, z: number, range: number, dmg: number) {
      for (const b of benches) {
        if (b.broken) continue;
        if (Math.hypot(b.x - x, b.z - z) <= range) {
          b.hp -= dmg;
          if (b.hp <= 0) {
            b.broken = true;
            b.mesh.visible = false;
            return { x: b.x, z: b.z };
          }
        }
      }
      return null;
    },
    dispose() {
      skyTex.dispose();
      floorTex.dispose();
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mm) => mm.dispose());
          else m.material.dispose();
        }
      });
    },
  };
}
