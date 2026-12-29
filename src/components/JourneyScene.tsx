import { useEffect, useRef } from 'react';
import * as THREE from 'three';

export interface Station { code: string; done: boolean }

function texture(width: number, height: number, draw: (g: CanvasRenderingContext2D) => void) {
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  draw(canvas.getContext('2d')!);
  return new THREE.CanvasTexture(canvas);
}
const sprite = (map: THREE.Texture, w: number, h: number, additive = false) => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
  s.scale.set(w, h, 1);
  return s;
};
const points = (data: Float32Array, size: number, color: string) => {
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(data, 3));
  return new THREE.Points(geometry, new THREE.PointsMaterial({ color, size, transparent: true, opacity: 0.85, fog: false }));
};

export default function JourneyScene({ stations, active, onPick }: { stations: Station[]; active: number; onPick: (index: number) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const live = useRef({ active, onPick });
  live.current = { active, onPick };
  const key = JSON.stringify(stations);

  useEffect(() => {
    const el = host.current!;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { return undefined; } // البطاقة تبقى تعمل دون WebGL
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    el.appendChild(renderer.domElement);
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const css = getComputedStyle(el);
    const c = (n: number) => css.getPropertyValue(`--space-${n}`).trim();
    const COLORS = [c(0), c(1), c(2)];
    const list: Station[] = JSON.parse(key);
    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(c(3), 16, 40);
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 120);
    const sun = new THREE.DirectionalLight(c(4), 2.2);
    sun.position.set(4, 8, 6);
    scene.add(new THREE.HemisphereLight(c(5), c(6), 1.5), sun);

    const spots = list.map((_, i) => new THREE.Vector3(-i * 5, Math.sin(i * 2) * 0.7, i % 2 ? -2 : 0));
    const center = (spots[spots.length - 1]?.x ?? 0) / 2;
    const glow = texture(128, 128, (g) => {
      const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      r.addColorStop(0, c(7)); r.addColorStop(1, c(8));
      g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    });
    const groups = list.map((station, i) => {
      const color = station.done ? c(9) : COLORS[i % 3]!;
      const group = new THREE.Group();
      group.position.copy(spots[i]!);
      const rock = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 0.15, 1.7, 7), new THREE.MeshStandardMaterial({ color: c(10), flatShading: true, roughness: 0.7 }));
      rock.position.y = -0.95;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.05, 8, 64), new THREE.MeshBasicMaterial({ color }));
      rim.rotation.x = Math.PI / 2; rim.position.y = -0.08;
      const shape = [new THREE.IcosahedronGeometry(0.75), new THREE.BoxGeometry(1.05, 1.05, 1.05), new THREE.TorusKnotGeometry(0.5, 0.17, 90, 14)][i % 3]!;
      const gem = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.3, metalness: 0.5, roughness: 0.22, flatShading: i % 3 !== 2 }));
      if (i % 3 !== 2) gem.add(new THREE.LineSegments(new THREE.EdgesGeometry(shape), new THREE.LineBasicMaterial({ color: c(4) })));
      gem.position.y = 1.05;
      const halo = sprite(glow, 4, 4, true);
      (halo.material as THREE.SpriteMaterial).color.set(color);
      (halo.material as THREE.SpriteMaterial).opacity = 0.55;
      halo.position.y = 1.05;
      const label = sprite(texture(512, 128, (g) => {
        g.font = '700 64px "JetBrains Mono", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.shadowColor = color; g.shadowBlur = 24; g.fillStyle = c(4); g.fillText(station.code, 256, 64);
      }), 3.2, 0.8);
      label.position.y = 2.4;
      group.add(halo, rock, rim, gem, label);
      group.userData = { gem, rim, index: i };
      scene.add(group);
      return group;
    });

    const curve = spots.length > 1 ? new THREE.CatmullRomCurve3(spots.map((s) => s.clone().setY(s.y - 0.15))) : null;
    const flow = points(new Float32Array(90 * 3), 0.13, c(11));
    if (curve) scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 160, 0.025, 6), new THREE.MeshBasicMaterial({ color: c(12), transparent: true, opacity: 0.6 })), flow);
    const stars = points(Float32Array.from({ length: 3600 }, (_, i) => (Math.random() - 0.5) * (i % 3 === 2 ? 30 : 70) - (i % 3 === 2 ? 20 : 0)), 0.09, c(13));
    const planet = new THREE.Mesh(new THREE.IcosahedronGeometry(7, 2), new THREE.MeshStandardMaterial({ color: c(14), flatShading: true, fog: false }));
    planet.add(new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(7.15, 2)), new THREE.LineBasicMaterial({ color: c(15), transparent: true, opacity: 0.3, fog: false })));
    planet.position.set(center - 9, -8, -20);
    scene.add(stars, planet);

    const pointer = new THREE.Vector2();
    const ray = new THREE.Raycaster();
    const at = (event: PointerEvent) => {
      const box = el.getBoundingClientRect();
      return new THREE.Vector2(((event.clientX - box.left) / box.width) * 2 - 1, -((event.clientY - box.top) / box.height) * 2 + 1);
    };
    const move = (event: PointerEvent) => pointer.copy(at(event));
    const click = (event: PointerEvent) => {
      ray.setFromCamera(at(event), camera);
      const hit = ray.intersectObjects(groups, true).find((h) => (h.object as THREE.Mesh).isMesh)?.object;
      const index = hit?.parent?.userData.index ?? hit?.parent?.parent?.userData.index;
      if (index !== undefined) live.current.onPick(index);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', click);
    const resize = () => {
      renderer.setSize(el.clientWidth, el.clientHeight);
      camera.aspect = el.clientWidth / el.clientHeight;
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    resize();

    const look = new THREE.Vector3(center, 0, 0);
    const want = new THREE.Vector3();
    camera.position.set(center, 10, 26); // دخول سينمائي من بعيد
    let frame = 0;
    let last = performance.now();
    const tick = (ms: number) => {
      const t = still ? 0 : ms / 1000;
      const spot = spots[live.current.active] ?? spots[0]!;
      const narrow = camera.aspect < 1;
      const x = narrow || spots.length > 3 ? spot.x : center + (spot.x - center) * 0.3;
      // الحركة بالزمن لا بعدد الإطارات، فتصل الكاميرا بالسرعة نفسها على الأجهزة البطيئة
      const ease = still ? 1 : 1 - Math.pow(0.955, Math.min(Math.max(ms - last, 0) / 1000, 0.5) * 60);
      last = ms;
      camera.position.lerp(want.set(x + pointer.x * 1.3, 3 + pointer.y * 0.8, narrow ? 13 : 9.8), ease);
      look.lerp(want.set(x, narrow ? -1.2 : -0.9, 0), ease);
      camera.lookAt(look);
      groups.forEach((group, i) => {
        const { gem, rim } = group.userData as { gem: THREE.Mesh; rim: THREE.Mesh };
        const chosen = i === live.current.active;
        group.scale.lerp(want.setScalar(chosen ? 1.2 : 0.82), 0.08);
        group.position.y = spots[i]!.y + Math.sin(t * 1.3 + i * 2) * 0.16;
        gem.rotation.set(t * 0.35, t * (chosen ? 1 : 0.4), 0);
        rim.scale.setScalar(chosen ? 1 + Math.sin(t * 3) * 0.05 : 1);
      });
      if (curve) {
        const position = flow.geometry.getAttribute('position');
        for (let i = 0; i < 90; i += 1) {
          const p = curve.getPoint((i / 90 + t * 0.04) % 1);
          position.setXYZ(i, p.x, p.y + Math.sin(i + t * 3) * 0.08, p.z);
        }
        position.needsUpdate = true;
      }
      stars.rotation.z = t * 0.006;
      planet.rotation.y = t * 0.05;
      renderer.render(scene, camera);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', click);
      scene.traverse((object) => {
        const mesh = object as THREE.Mesh;
        mesh.geometry?.dispose();
        const material = mesh.material as THREE.MeshBasicMaterial | undefined;
        material?.map?.dispose();
        material?.dispose();
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [key]);

  return <div className="space-scene" ref={host} aria-hidden="true" />;
}
