import * as THREE from 'three';

export interface ProceduralTextureSet {
  groundColor: THREE.CanvasTexture;
  groundBump: THREE.CanvasTexture;
  wallColor: THREE.CanvasTexture;
  crateColor: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  skyGradient: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function createGroundTextures(maxAniso: number): {
  color: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 256;
  const [cColor, ctx] = makeCanvas(size);
  // Warm sunlit sandstone/concrete courtyard slabs
  ctx.fillStyle = '#c8b496';
  ctx.fillRect(0, 0, size, size);

  // Subtle tile variation (deterministic pseudo-random)
  const cells = 4;
  const step = size / cells;
  for (let gx = 0; gx < cells; gx++) {
    for (let gz = 0; gz < cells; gz++) {
      const hash = Math.sin((gx * 127.1 + gz * 311.7) * 12.9898) * 43758.5453;
      const frac = hash - Math.floor(hash);
      const shade = Math.round((frac - 0.5) * 16);
      const r = Math.min(255, Math.max(0, 202 + shade));
      const g = Math.min(255, Math.max(0, 182 + shade));
      const b = Math.min(255, Math.max(0, 150 + shade));
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(gx * step + 2, gz * step + 2, step - 4, step - 4);
    }
  }

  // Light dust speckles
  for (let i = 0; i < 420; i++) {
    const x = (i * 73) % size;
    const y = (i * 137) % size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(130, 108, 82, 0.14)' : 'rgba(242, 232, 214, 0.14)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Clean recessed grout lines
  ctx.strokeStyle = 'rgba(108, 92, 72, 0.42)';
  ctx.lineWidth = 3;
  for (let i = 0; i <= cells; i++) {
    const p = i * step;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  const color = new THREE.CanvasTexture(cColor);
  color.colorSpace = THREE.SRGBColorSpace;
  color.wrapS = THREE.RepeatWrapping;
  color.wrapT = THREE.RepeatWrapping;
  color.repeat.set(9, 9);
  color.anisotropy = maxAniso;

  const [cBump, bCtx] = makeCanvas(size);
  bCtx.fillStyle = '#c8c8c8';
  bCtx.fillRect(0, 0, size, size);
  bCtx.strokeStyle = '#555555';
  bCtx.lineWidth = 4;
  for (let i = 0; i <= cells; i++) {
    const p = i * step;
    bCtx.beginPath();
    bCtx.moveTo(p, 0);
    bCtx.lineTo(p, size);
    bCtx.stroke();
    bCtx.beginPath();
    bCtx.moveTo(0, p);
    bCtx.lineTo(size, p);
    bCtx.stroke();
  }
  const bump = new THREE.CanvasTexture(cBump);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(9, 9);
  bump.anisotropy = Math.min(4, maxAniso);

  return { color, bump };
}

function createWallTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size);
  ctx.fillStyle = '#d8ccb8';
  ctx.fillRect(0, 0, size, size);

  // Horizontal stucco/concrete courses
  for (let y = 0; y < size; y += 64) {
    ctx.fillStyle = (y / 64) % 2 === 0 ? 'rgba(255,250,240,0.08)' : 'rgba(90,78,62,0.08)';
    ctx.fillRect(0, y, size, 64);
    ctx.fillStyle = 'rgba(110,96,78,0.22)';
    ctx.fillRect(0, y, size, 2);
  }
  // Subtle lower weathering band
  const grad = ctx.createLinearGradient(0, size * 0.68, 0, size);
  grad.addColorStop(0, 'rgba(104, 86, 62, 0)');
  grad.addColorStop(1, 'rgba(104, 86, 62, 0.28)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, size * 0.68, size, size * 0.32);

  // Subtle tactical chevron stripe mid-wall
  ctx.fillStyle = 'rgba(54, 91, 109, 0.14)';
  ctx.fillRect(0, 148, size, 14);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

function createCrateTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 128;
  const [canvas, ctx] = makeCanvas(size);
  ctx.fillStyle = '#e8e8e8';
  ctx.fillRect(0, 0, size, size);

  // Corrugated steel / framed crate panels
  for (let x = 14; x < size - 14; x += 12) {
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(x, 14, 4, size - 28);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(x + 4, 14, 3, size - 28);
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.34)';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, size - 10, size - 10);

  // Subtle diagonal brace line
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(14, size - 14);
  ctx.lineTo(size - 14, 14);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAniso);
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 64;
  const [canvas, ctx] = makeCanvas(size);
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(20, 16, 12, 0.55)');
  grad.addColorStop(0.55, 'rgba(20, 16, 12, 0.25)');
  grad.addColorStop(1, 'rgba(20, 16, 12, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSkyGradientTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256);
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#3e6fa0');
  grad.addColorStop(0.36, '#7aa4cb');
  grad.addColorStop(0.62, '#c8d6df');
  grad.addColorStop(0.76, '#e6d8be');
  grad.addColorStop(1.0, '#d5bc96');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.mapping = THREE.EquirectangularReflectionMapping;
  return tex;
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): ProceduralTextureSet {
  const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const ground = createGroundTextures(maxAniso);
  const wallColor = createWallTexture(maxAniso);
  const crateColor = createCrateTexture(maxAniso);
  const contactShadow = createContactShadowTexture();
  const skyGradient = createSkyGradientTexture();

  return {
    groundColor: ground.color,
    groundBump: ground.bump,
    wallColor,
    crateColor,
    contactShadow,
    skyGradient,
    dispose() {
      ground.color.dispose();
      ground.bump.dispose();
      wallColor.dispose();
      crateColor.dispose();
      contactShadow.dispose();
      skyGradient.dispose();
    },
  };
}
