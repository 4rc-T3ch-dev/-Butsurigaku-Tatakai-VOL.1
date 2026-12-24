import * as THREE from 'three';
import type { StageId } from './rules';

export const INK_COLOR = 0x14101a;
export const SUN_DIR = new THREE.Vector3(0.48, 0.72, 0.5).normalize();

export interface AnimeToonOptions {
  color: number;
  shadowTint?: number;
  rimColor?: number;
  rimStrength?: number;
  specularStrength?: number;
  shininess?: number;
  emissive?: number;
  emissiveStrength?: number;
  bandSoftness?: number;
  hatchStrength?: number;
  doubleSided?: boolean;
  map?: THREE.Texture;
  fogColor?: number;
  fogDensity?: number;
}

const _sharedOutlineMat = new THREE.MeshBasicMaterial({
  color: INK_COLOR,
  side: THREE.BackSide,
});

const _sharedHitColor = new THREE.Color(0xffffff);

/**
 * Modern Japanese Anime Cel-Shader (JJK / Guilty Gear Strive / Demon Slayer inspired):
 * - Razor-crisp 3-band lighting with cool/indigo shadow color shifts
 * - Subtle screen-space diagonal manga hatching inside deep shadows
 * - Sharp anisotropic hair/metal highlight band
 * - High-contrast dramatic rim light
 * - Impact flash uniform for white/crimson hitstop impact frames
 */
export function createAnimeToonMaterial(opts: AnimeToonOptions): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uBaseColor: { value: new THREE.Color(opts.color) },
      uShadowColor: { value: new THREE.Color(opts.shadowTint ?? 0x26223b) },
      uRimColor: { value: new THREE.Color(opts.rimColor ?? 0xffe4b8) },
      uRimStrength: { value: opts.rimStrength ?? 0.62 },
      uSpecStrength: { value: opts.specularStrength ?? 0.35 },
      uShininess: { value: opts.shininess ?? 38.0 },
      uLightDir: { value: SUN_DIR.clone() },
      uEmissive: { value: new THREE.Color(opts.emissive ?? 0x000000) },
      uEmissiveStrength: { value: opts.emissiveStrength ?? 0.0 },
      uBandSoftness: { value: opts.bandSoftness ?? 0.025 },
      uHatchStrength: { value: opts.hatchStrength ?? 0.16 },
      uFlash: { value: 0.0 },
      uFlashColor: { value: _sharedHitColor.clone() },
      uUseMap: { value: opts.map ? 1.0 : 0.0 },
      uMap: { value: opts.map ?? null },
      uFogColor: { value: new THREE.Color(opts.fogColor ?? 0x231d3d) },
      uFogDensity: { value: opts.fogDensity ?? 0.0095 },
    },
    vertexShader: `
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      varying vec2 vUv;
      varying float vFogDepth;
      varying vec3 vInstanceTint;

      void main() {
        vUv = uv;
        vInstanceTint = vec3(1.0);
        #ifdef USE_INSTANCING_COLOR
          vInstanceTint = instanceColor;
        #endif

        vec4 localPos = vec4(position, 1.0);
        vec3 localNormal = normal;
        #ifdef USE_INSTANCING
          localPos = instanceMatrix * localPos;
          localNormal = mat3(instanceMatrix) * localNormal;
        #endif

        vec4 worldPosition = modelMatrix * localPos;
        vWorldPos = worldPosition.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * localNormal);
        vec4 mvPosition = viewMatrix * worldPosition;
        vFogDepth = -mvPosition.z;
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 uBaseColor;
      uniform vec3 uShadowColor;
      uniform vec3 uRimColor;
      uniform float uRimStrength;
      uniform float uSpecStrength;
      uniform float uShininess;
      uniform vec3 uLightDir;
      uniform vec3 uEmissive;
      uniform float uEmissiveStrength;
      uniform float uBandSoftness;
      uniform float uHatchStrength;
      uniform float uFlash;
      uniform vec3 uFlashColor;
      uniform float uUseMap;
      uniform sampler2D uMap;
      uniform vec3 uFogColor;
      uniform float uFogDensity;

      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      varying vec2 vUv;
      varying float vFogDepth;
      varying vec3 vInstanceTint;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 L = normalize(uLightDir);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 H = normalize(L + V);

        vec3 albedo = uBaseColor * vInstanceTint;
        if (uUseMap > 0.5) {
          albedo *= texture2D(uMap, vUv).rgb;
        }

        // Sharp modern anime cel-shading bands
        float ndl = dot(N, L);
        float shadowBand = smoothstep(-0.04 - uBandSoftness, -0.04 + uBandSoftness, ndl);
        float keyBand = smoothstep(0.45 - uBandSoftness, 0.45 + uBandSoftness, ndl);

        vec3 deepShadow = mix(albedo * 0.34, albedo * uShadowColor * 1.12, 0.65);

        // Subtle diagonal manga cross-hatching inside deep shadows
        float hatchCoord = (gl_FragCoord.x + gl_FragCoord.y) * 0.38;
        float hatchLine = smoothstep(0.58, 0.72, abs(sin(hatchCoord)));
        deepShadow *= mix(1.0, 0.72, (1.0 - hatchLine) * uHatchStrength);

        vec3 midTone = albedo * 0.9;
        vec3 litTone = albedo * 1.16;

        vec3 color = mix(deepShadow, midTone, shadowBand);
        color = mix(color, litTone, keyBand);

        // Sharp anime specular slash (works great on hair, brass, coat shoulders)
        float spec = pow(max(dot(N, H), 0.0), uShininess);
        float specSlash = smoothstep(0.38, 0.42, spec);
        color += vec3(1.0, 0.98, 0.94) * specSlash * uSpecStrength * shadowBand;

        // Intense dramatic backlight Fresnel rim
        float fresnel = 1.0 - max(dot(N, V), 0.0);
        float rim = smoothstep(0.58, 0.68, fresnel);
        color += uRimColor * rim * uRimStrength;

        // Emissive + Impact flash frame tint
        color += uEmissive * uEmissiveStrength;
        color = mix(color, uFlashColor, clamp(uFlash, 0.0, 1.0));

        // Atmospheric horizon fog
        float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
        color = mix(color, uFogColor, clamp(fogFactor, 0.0, 0.88));

        gl_FragColor = vec4(color, 1.0);
      }
    `,
    side: opts.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
  });
}

export function addInkOutline(mesh: THREE.Mesh, thickness = 1.045): THREE.Mesh {
  const outline = new THREE.Mesh(mesh.geometry, _sharedOutlineMat);
  outline.scale.setScalar(thickness);
  outline.castShadow = false;
  outline.receiveShadow = false;
  mesh.add(outline);
  return outline;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 8, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(12, 10, 22, 0.72)');
  grad.addColorStop(0.55, 'rgba(12, 10, 22, 0.34)');
  grad.addColorStop(1, 'rgba(12, 10, 22, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createAnimeSkyTexture(top: string, mid: string, horizon: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.0, top);
  g.addColorStop(0.38, mid);
  g.addColorStop(0.62, horizon);
  g.addColorStop(1.0, horizon);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 16, 512);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createStageFloorTexture(stageId: StageId): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  if (stageId === 'colonnade') {
    // Sunlit carved marble tile courtyard
    ctx.fillStyle = '#ddd3be';
    ctx.fillRect(0, 0, size, size);
    const step = 64;
    for (let y = 0; y < size; y += step) {
      for (let x = 0; x < size; x += step) {
        const alt = ((x / step) + (y / step)) % 2 === 0;
        ctx.fillStyle = alt ? '#e8dfcd' : '#d2c6ad';
        ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
      }
    }
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = '#b88a36';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(0, 0, 390, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#1e1a2b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 195, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else if (stageId === 'station') {
    // Moody wet Victorian station stone slate
    ctx.fillStyle = '#252936';
    ctx.fillRect(0, 0, size, size);
    const step = 64;
    for (let y = 0; y < size; y += step) {
      for (let x = 0; x < size; x += step) {
        const shade = 34 + (((x * 13 + y * 29) >> 4) % 18);
        ctx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 14})`;
        ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
      }
    }
    // Golden warning stripe lines along railway track zone
    ctx.fillStyle = '#d9a441';
    ctx.fillRect(0, cy - 110, size, 12);
    ctx.fillRect(0, cy + 98, size, 12);
    // Steel track sleepers
    ctx.fillStyle = '#18141c';
    ctx.fillRect(0, cy - 82, size, 164);
    for (let x = 0; x < size; x += 36) {
      ctx.fillStyle = '#4a3b2f';
      ctx.fillRect(x, cy - 72, 16, 144);
    }
    ctx.fillStyle = '#9aa8bd';
    ctx.fillRect(0, cy - 52, size, 10);
    ctx.fillRect(0, cy + 42, size, 10);
  } else if (stageId === 'viaduct') {
    // High-contrast sunlit stone bridge flagstones
    ctx.fillStyle = '#c8c3b8';
    ctx.fillRect(0, 0, size, size);
    const step = 56;
    for (let y = 0; y < size; y += step) {
      const offset = ((y / step) % 2) * 28;
      for (let x = -28; x < size + 28; x += step) {
        const v = 175 + ((x * 7 + y * 13) % 26);
        ctx.fillStyle = `rgb(${v + 12}, ${v + 8}, ${v - 2})`;
        ctx.fillRect(x + offset + 2, y + 2, step - 4, step - 4);
        ctx.strokeStyle = 'rgba(20, 16, 26, 0.22)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + offset + 2, y + 2, step - 4, step - 4);
      }
    }
    ctx.strokeStyle = '#2be4ff';
    ctx.lineWidth = 6;
    ctx.strokeRect(48, 48, size - 96, size - 96);
  } else {
    // Gravitational Sundial Platform: obsidian stone & glowing brass-cyan astrolabe!
    ctx.fillStyle = '#1c182e';
    ctx.fillRect(0, 0, size, size);
    ctx.save();
    ctx.translate(cx, cy);
    for (let r = 80; r <= 440; r += 65) {
      ctx.strokeStyle = r % 2 === 0 ? '#d9a441' : '#2be4ff';
      ctx.lineWidth = r > 380 ? 14 : 6;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.strokeStyle = i % 3 === 0 ? '#d9a441' : 'rgba(43, 228, 255, 0.55)';
      ctx.lineWidth = i % 3 === 0 ? 7 : 3;
      ctx.beginPath();
      ctx.moveTo(110, 0);
      ctx.lineTo(445, 0);
      ctx.stroke();
      ctx.restore();
    }
    ctx.font = 'bold 34px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#d9a441';
    ctx.fillText('F = Gm₁m₂/r²', -240, 0);
    ctx.fillStyle = '#2be4ff';
    ctx.fillText('Gμν = 8πTμν', 240, 0);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createClockDialTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;

  ctx.fillStyle = '#f5ecd4';
  ctx.beginPath();
  ctx.arc(c, c, c - 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#14101a';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.arc(c, c, c - 10, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#d9a441';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(c, c, c - 26, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.strokeStyle = '#14101a';
    ctx.lineWidth = i % 3 === 0 ? 7 : 4;
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(a) * 76, c + Math.sin(a) * 76);
    ctx.lineTo(c + Math.cos(a) * 96, c + Math.sin(a) * 96);
    ctx.stroke();
  }
  ctx.strokeStyle = '#14101a';
  ctx.lineCap = 'round';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(c, c);
  ctx.lineTo(c - 44, c - 36);
  ctx.stroke();
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(c, c);
  ctx.lineTo(c + 56, c - 46);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
