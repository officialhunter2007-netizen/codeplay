/** مشهد الشعار المجسّم (WebGL): جسم له سماكة وحافة معدنية، ومدارات، وأرقام ثنائية، ومنصة ضوئية. */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const BLUE = 'rgb(31, 151, 244)';
const GREEN = 'rgb(26, 168, 79)';
const GOLD = 'rgb(247, 186, 11)';
const DEPTH = 0.24;
const BEVEL = 0.05;

/** حدود الشعار من قناة الشفافية: أقصى يسار ويمين كل سطر، فيعمل مع أي شعار يضاف لاحقاً. */
function outline(image: HTMLImageElement, height: number, width: number): THREE.Shape {
  const rows = 140;
  const columns = Math.max(2, Math.round((rows * image.naturalWidth) / image.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = columns;
  canvas.height = rows;
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.drawImage(image, 0, 0, columns, rows);
  const { data } = context.getImageData(0, 0, columns, rows);
  const left: THREE.Vector2[] = [];
  const right: THREE.Vector2[] = [];
  for (let y = 0; y < rows; y += 1) {
    let first = -1;
    let last = -1;
    for (let x = 0; x < columns; x += 1) {
      if (data[(y * columns + x) * 4 + 3] > 120) {
        if (first < 0) first = x;
        last = x;
      }
    }
    if (first < 0) continue;
    const py = (0.5 - (y + 0.5) / rows) * height;
    left.push(new THREE.Vector2((first / columns - 0.5) * width, py));
    right.push(new THREE.Vector2(((last + 1) / columns - 0.5) * width, py));
  }
  return new THREE.Shape([...right, ...left.reverse()]);
}

function glyph(text: string, color: string): THREE.SpriteMaterial {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const context = canvas.getContext('2d')!;
  context.font = 'bold 48px monospace';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = color;
  context.shadowColor = color;
  context.shadowBlur = 12;
  context.fillText(text, 32, 34);
  return new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false });
}

const easeOutBack = (t: number) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

export function createEmblemScene(host: HTMLElement, image: HTMLImageElement, still: boolean): () => void {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.domElement.setAttribute('aria-hidden', 'true');
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
  camera.position.set(0, 0.55, 7.1);
  camera.lookAt(0, -0.18, 0);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = environment;
  scene.add(new THREE.AmbientLight('white', 0.35));
  const sweep = new THREE.PointLight('white', 10, 12);
  scene.add(sweep);

  const texture = new THREE.Texture(image);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  texture.needsUpdate = true;

  const height = 2.7;
  const width = (height * image.naturalWidth) / image.naturalHeight;
  const emblem = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.ExtrudeGeometry(outline(image, height, width), { depth: DEPTH, bevelEnabled: true, bevelThickness: BEVEL, bevelSize: 0.045, bevelSegments: 5 }),
    new THREE.MeshStandardMaterial({ color: GOLD, metalness: 1, roughness: 0.24 }),
  );
  body.position.z = -DEPTH / 2;
  emblem.add(body);
  // الوجه والظهر: ألوان الشعار كما هي، مع لمعان يتحرك مع الضوء.
  const faceMaterial = new THREE.MeshPhysicalMaterial({
    map: texture, transparent: true, alphaTest: 0.1, color: new THREE.Color(0.28, 0.28, 0.28),
    emissive: 'white', emissiveMap: texture, emissiveIntensity: 0.74, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 0.35,
  });
  const faceGeometry = new THREE.PlaneGeometry(width, height);
  const front = new THREE.Mesh(faceGeometry, faceMaterial);
  front.position.z = DEPTH / 2 + BEVEL + 0.004;
  const back = front.clone();
  back.position.z = -front.position.z;
  back.rotation.y = Math.PI;
  emblem.add(front, back);
  scene.add(emblem);

  const orbits = [BLUE, GREEN, GOLD].map((color, index) => {
    const pivot = new THREE.Group();
    pivot.position.y = -0.8;
    pivot.rotation.set(1.42 + index * 0.07, (index - 1) * 0.2, 0);
    const radius = 1.75 + index * 0.17;
    pivot.add(new THREE.Mesh(new THREE.TorusGeometry(radius, 0.008, 8, 160), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.5 })));
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 16), new THREE.MeshBasicMaterial({ color }));
    pivot.add(bead);
    scene.add(pivot);
    return { pivot, bead, radius, speed: 0.9 - index * 0.2 };
  });

  const glyphs = [glyph('0', BLUE), glyph('1', GOLD), glyph('1', GREEN), glyph('0', BLUE)];
  const bits = Array.from({ length: 46 }, (_, index) => {
    const sprite = new THREE.Sprite(glyphs[index % glyphs.length]);
    const seed = { angle: index * 2.39996, radius: 1.9 + (index % 7) * 0.28, y: ((index * 0.6180339) % 1) * 4.4 - 2.2, speed: 0.12 + (index % 5) * 0.04 };
    sprite.scale.setScalar(0.1 + (index % 4) * 0.025);
    scene.add(sprite);
    return { sprite, seed };
  });

  const floor = new THREE.Group();
  floor.position.y = -height / 2 - 0.42;
  floor.rotation.x = -Math.PI / 2;
  const halos = [0.7, 1.05, 1.45].map((radius, index) => {
    const material = new THREE.MeshBasicMaterial({ color: index === 1 ? GOLD : BLUE, transparent: true, opacity: 0.6 - index * 0.15, side: THREE.DoubleSide, depthWrite: false });
    const ring = new THREE.Mesh(new THREE.RingGeometry(radius, radius + 0.035, 96, 1, 0, Math.PI * (index === 1 ? 1.6 : 2)), material);
    floor.add(ring);
    return ring;
  });
  scene.add(floor);

  const pointer = { x: 0, y: 0 };
  let spin = 0;
  let velocity = 0;
  let dragFrom: number | null = null;
  const move = (event: PointerEvent) => {
    const box = host.getBoundingClientRect();
    pointer.x = clamp01((event.clientX - box.left) / box.width) - 0.5;
    pointer.y = clamp01((event.clientY - box.top) / box.height) - 0.5;
    if (dragFrom === null) return;
    velocity = (event.clientX - dragFrom) * 0.012;
    spin += velocity;
    dragFrom = event.clientX;
  };
  const down = (event: PointerEvent) => { dragFrom = event.clientX; };
  const up = () => { dragFrom = null; };
  const leave = () => { pointer.x = 0; pointer.y = 0; dragFrom = null; };
  host.addEventListener('pointermove', move);
  host.addEventListener('pointerdown', down);
  host.addEventListener('pointerup', up);
  host.addEventListener('pointerleave', leave);

  const resize = () => {
    const { clientWidth, clientHeight } = host;
    if (!clientWidth || !clientHeight) return;
    renderer.setSize(clientWidth, clientHeight);
    camera.aspect = clientWidth / clientHeight;
    camera.updateProjectionMatrix();
    if (still) draw(3);
  };

  const draw = (time: number) => {
    // الدخول: يقترب من العمق ويدور دورتين ثم يستقر.
    const enter = still ? 1 : clamp01(time / 2.2);
    const arrived = easeOutBack(enter);
    // كل تسع ثوانٍ دورة كاملة تُظهر السماكة.
    const cycle = (time - 2.2) % 9;
    const flip = !still && time > 2.2 && cycle > 6.8 ? (1 - Math.cos(clamp01((cycle - 6.8) / 1.8) * Math.PI)) * Math.PI : 0;
    if (dragFrom === null) {
      spin += velocity;
      velocity *= 0.95;
      if (Math.abs(velocity) < 0.002) spin += (Math.round(spin / (Math.PI * 2)) * Math.PI * 2 - spin) * 0.04;
    }
    emblem.scale.setScalar(0.15 + 0.85 * arrived);
    emblem.position.set(0, still ? 0 : Math.sin(time * 1.3) * 0.09, (arrived - 1) * 5);
    emblem.rotation.y = (1 - arrived) * Math.PI * 4 + (still ? -0.38 : Math.sin(time * 0.75) * 0.42) + flip + spin + pointer.x * 0.7;
    emblem.rotation.x = pointer.y * 0.4;
    sweep.position.set(Math.sin(time * 1.1) * 3.2, 1.2 + Math.cos(time * 0.7), 2.2);
    orbits.forEach(({ pivot, bead, radius, speed }, index) => {
      pivot.scale.setScalar(clamp01((time - 1 - index * 0.2) / 0.9) || 0.001);
      bead.position.set(Math.cos(time * speed * 2) * radius, Math.sin(time * speed * 2) * radius, 0);
      pivot.rotation.z = time * speed * 0.25;
    });
    bits.forEach(({ sprite, seed }) => {
      const angle = seed.angle + time * seed.speed;
      const y = ((seed.y + 2.2 + time * seed.speed) % 4.4) - 2.2;
      sprite.position.set(Math.cos(angle) * seed.radius, y, Math.sin(angle) * seed.radius - 1.2);
    });
    halos.forEach((ring, index) => {
      ring.rotation.z = time * (index % 2 ? -0.5 : 0.35);
      ring.scale.setScalar(1 + Math.sin(time * 2 - index) * 0.035);
    });
    renderer.render(scene, camera);
  };

  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();
  const clock = new THREE.Clock();
  if (still) draw(3);
  else renderer.setAnimationLoop(() => draw(clock.getElapsedTime()));

  return () => {
    renderer.setAnimationLoop(null);
    observer.disconnect();
    host.removeEventListener('pointermove', move);
    host.removeEventListener('pointerdown', down);
    host.removeEventListener('pointerup', up);
    host.removeEventListener('pointerleave', leave);
    scene.traverse((object) => {
      const item = object as THREE.Mesh;
      item.geometry?.dispose();
      (item.material as THREE.Material | undefined)?.dispose();
    });
    glyphs.forEach((material) => material.map?.dispose());
    texture.dispose();
    environment.dispose();
    pmrem.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    renderer.domElement.remove();
  };
}
