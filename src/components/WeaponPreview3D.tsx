import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RARITY_META, SkinDef } from '../game/skins';
import { WeaponId } from '../game/weapons';
import {
  applySkinToRig,
  buildWeaponRig,
  createWeaponPaletteMaterials,
  WeaponRig,
} from '../game/weaponSystem';

interface WeaponPreview3DProps {
  weaponId: WeaponId;
  skin: SkinDef;
}

const PREVIEW_SCALES: Record<WeaponId, number> = {
  ak: 2.3,
  m4: 2.35,
  sniper: 1.78,
  pistol_std: 4.1,
  pistol_heavy: 3.5,
  pistol_auto: 3.85,
  smg: 3.05,
  shotgun: 2.15,
};

/**
 * Interactive 3D weapon preview canvas used inside the Loadout modal.
 * Shares the exact same composite weapon rigs and cached CanvasTextures as gameplay.
 */
export function WeaponPreview3D({ weaponId, skin }: WeaponPreview3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef<{
    rigMap: Partial<Record<WeaponId, WeaponRig>>;
    activeId: WeaponId;
    skinMatCache: Map<string, THREE.MeshStandardMaterial>;
    disposables: Array<{ dispose: () => void }>;
    pivot: THREE.Group;
    weaponId: WeaponId;
    skin: SkinDef;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const disposables: Array<{ dispose: () => void }> = [];
    const track = <T extends { dispose: () => void }>(r: T): T => {
      disposables.push(r);
      return r;
    };

    const w = Math.max(180, container.clientWidth || 320);
    const h = Math.max(120, container.clientHeight || 190);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 20);
    camera.position.set(0, 0.18, 2.75);
    camera.lookAt(0, 0, 0);

    const hemi = new THREE.HemisphereLight(0xdcebff, 0x3b3024, 1.15);
    scene.add(hemi);
    const keyLight = new THREE.DirectionalLight(0xfff4dd, 2.0);
    keyLight.position.set(2.5, 3.2, 3.0);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x60c8ff, 1.1);
    rimLight.position.set(-2.5, 1.2, -2.5);
    scene.add(rimLight);

    const pivot = new THREE.Group();
    pivot.rotation.y = Math.PI / 2 - 0.35;
    pivot.rotation.x = 0.08;
    scene.add(pivot);

    const mats = createWeaponPaletteMaterials(track);
    const skinMatCache = new Map<string, THREE.MeshStandardMaterial>();
    const rigMap: Partial<Record<WeaponId, WeaponRig>> = {};

    const ensureRig = (id: WeaponId): WeaponRig => {
      let rig = rigMap[id];
      if (!rig) {
        rig = buildWeaponRig(id, mats, track);
        rig.group.visible = false;
        pivot.add(rig.group);
        rigMap[id] = rig;
      }
      return rig;
    };

    const initialRig = ensureRig(weaponId);
    initialRig.group.visible = true;
    // Center bounding box cleanly inside the preview pivot
    const box = new THREE.Box3().setFromObject(initialRig.group);
    const center = new THREE.Vector3();
    box.getCenter(center);
    initialRig.group.position.set(-center.x, -center.y, -center.z);
    pivot.scale.setScalar(PREVIEW_SCALES[weaponId]);
    applySkinToRig(initialRig, skin, skinMatCache);

    stateRef.current = {
      rigMap,
      activeId: weaponId,
      skinMatCache,
      disposables,
      pivot,
      weaponId,
      skin,
    };

    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let userYaw = Math.PI / 2 - 0.35;
    let userPitch = 0.08;
    let autoSpin = true;
    let resumeTimer = 0;

    const onDown = (e: PointerEvent) => {
      dragging = true;
      autoSpin = false;
      lastX = e.clientX;
      lastY = e.clientY;
      renderer.domElement.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      userYaw += dx * 0.014;
      userPitch = Math.max(-0.45, Math.min(0.45, userPitch + dy * 0.008));
    };
    const onUp = () => {
      dragging = false;
      resumeTimer = 1.6;
    };
    renderer.domElement.addEventListener('pointerdown', onDown);
    renderer.domElement.addEventListener('pointermove', onMove);
    renderer.domElement.addEventListener('pointerup', onUp);
    renderer.domElement.addEventListener('pointercancel', onUp);

    const resizeObserver = new ResizeObserver(() => {
      const nw = Math.max(160, container.clientWidth || 320);
      const nh = Math.max(110, container.clientHeight || 190);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh, false);
    });
    resizeObserver.observe(container);

    let rafId = 0;
    let disposed = false;
    let lastMs = performance.now();
    let bobTime = 0;

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastMs) / 1000));
      lastMs = now;
      bobTime += dt;

      if (!dragging) {
        if (resumeTimer > 0) {
          resumeTimer -= dt;
          if (resumeTimer <= 0) autoSpin = true;
        }
        if (autoSpin) {
          userYaw += dt * 0.72;
        }
      }

      const st = stateRef.current;
      if (st) {
        st.pivot.rotation.y = userYaw;
        st.pivot.rotation.x = userPitch + Math.sin(bobTime * 1.4) * 0.03;
        st.pivot.position.y = Math.sin(bobTime * 1.8) * 0.035;
      }

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onDown);
      renderer.domElement.removeEventListener('pointermove', onMove);
      renderer.domElement.removeEventListener('pointerup', onUp);
      renderer.domElement.removeEventListener('pointercancel', onUp);
      for (const d of disposables) d.dispose();
      for (const m of skinMatCache.values()) m.dispose();
      envTex.dispose();
      renderer.dispose();
      stateRef.current = null;
    };
  }, []);

  // Swap weapon model or skin dynamically without recreating WebGL context
  useEffect(() => {
    const st = stateRef.current;
    if (!st) return;

    if (st.activeId !== weaponId) {
      const prev = st.rigMap[st.activeId];
      if (prev) prev.group.visible = false;

      let next = st.rigMap[weaponId];
      if (!next) {
        const mats = createWeaponPaletteMaterials((r) => {
          st.disposables.push(r);
          return r;
        });
        next = buildWeaponRig(weaponId, mats, (r) => {
          st.disposables.push(r);
          return r;
        });
        st.pivot.add(next.group);
        st.rigMap[weaponId] = next;
      }

      const box = new THREE.Box3().setFromObject(next.group);
      const center = new THREE.Vector3();
      box.getCenter(center);
      next.group.position.set(-center.x, -center.y, -center.z);
      next.group.visible = true;
      st.pivot.scale.setScalar(PREVIEW_SCALES[weaponId]);
      st.activeId = weaponId;
    }

    const activeRig = st.rigMap[st.activeId];
    if (activeRig) {
      applySkinToRig(activeRig, skin, st.skinMatCache);
    }
    st.weaponId = weaponId;
    st.skin = skin;
  }, [weaponId, skin]);

  const meta = RARITY_META[skin.rarity];

  return (
    <div
      className="relative w-full h-full rounded-lg overflow-hidden cursor-grab active:cursor-grabbing"
      style={{
        background: `radial-gradient(circle at 50% 45%, ${meta.glow} 0%, rgba(15, 22, 30, 0.96) 72%)`,
        border: `1.5px solid ${meta.border}`,
      }}
      data-testid="loadout-3d-preview"
      aria-label={`Prévia 3D da skin ${skin.name}`}
    >
      <div ref={mountRef} className="w-full h-full" />
      <div
        className="absolute bottom-1.5 right-2 px-1.5 py-0.5 rounded-sm text-[9px] font-bold uppercase tracking-wider pointer-events-none"
        style={{ backgroundColor: 'rgba(10,15,22,0.72)', color: '#a8b8c4' }}
      >
        Arraste para girar
      </div>
    </div>
  );
}
