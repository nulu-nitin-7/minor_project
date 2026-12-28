/**
 * A lab report lying at an angle with a glass lens over it. The lens really
 * magnifies: its glass samples the report's own texture around the point it is
 * held over. Everything is built from code, so there are no model files.
 *
 * Frames are drawn only while something is moving, so an idle page costs nothing.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { SAMPLE_ROWS, STATUS_TEXT } from './sampleReport';

const SHEET_W = 3.3;
const SHEET_H = 4.3;
const TEX_W = 1320;
const TEX_H = 1720;
const LENS_R = 0.86;
const FIRST_ROW = 460;
const ROW_STEP = 296;

/** Over the value column, so the magnified number is whole. */
const VALUE_X = 0.98;

/** Height of a row's middle on the sheet, in scene units. */
const rowY = (index: number) => SHEET_H / 2 - ((FIRST_ROW + index * ROW_STEP + 40) / TEX_H) * SHEET_H;

function drawReport(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = TEX_W;
  canvas.height = TEX_H;
  const c = canvas.getContext('2d')!;
  const face = "'Atkinson Hyperlegible Next Variable', 'Segoe UI', sans-serif";
  c.fillStyle = '#ffffff';
  c.fillRect(0, 0, TEX_W, TEX_H);

  c.fillStyle = '#0e6660';
  c.beginPath(); c.arc(140, 150, 46, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#8fd0c5';
  c.beginPath(); c.arc(182, 150, 46, 0, Math.PI * 2); c.fill();

  c.fillStyle = '#12312f';
  c.font = `650 88px ${face}`;
  c.fillText('Blood test', 266, 156);
  c.fillStyle = '#42605c';
  c.font = `500 48px ${face}`;
  c.fillText('Sample report, made-up values', 266, 222);
  c.fillStyle = '#dbe6e3';
  c.fillRect(94, 300, TEX_W - 188, 4);

  SAMPLE_ROWS.forEach((row, i) => {
    const y = FIRST_ROW + i * ROW_STEP;
    const colour = row.status === 'in' ? '#2a7042' : row.status === 'high' ? '#a63d4b' : '#855508';
    c.textAlign = 'left';
    c.fillStyle = '#12312f';
    c.font = `650 82px ${face}`;
    c.fillText(row.test, 94, y);
    c.fillStyle = '#42605c';
    c.font = `500 48px ${face}`;
    c.fillText(`Range ${row.range}`, 94, y + 64);

    c.textAlign = 'right';
    c.fillStyle = colour;
    c.font = `700 96px ${face}`;
    c.fillText(row.value, TEX_W - 262, y + 6);
    c.textAlign = 'left';
    c.font = `500 48px ${face}`;
    c.fillStyle = '#42605c';
    c.fillText(row.unit, TEX_W - 244, y + 4);
    c.font = `650 46px ${face}`;
    c.fillStyle = colour;
    c.textAlign = 'right';
    c.fillText(STATUS_TEXT[row.status], TEX_W - 94, y + 64);
    c.textAlign = 'left';

    const x0 = 94;
    const w = TEX_W - 188;
    const bar = (x: number, width: number, fill: string) => {
      c.fillStyle = fill;
      c.beginPath(); c.roundRect(x, y + 100, width, 26, 13); c.fill();
    };
    bar(x0, w, '#dbe6e3');
    bar(x0 + w * row.band[0], w * (row.band[1] - row.band[0]), '#93c9a3');
    c.fillStyle = '#ffffff';
    c.beginPath(); c.arc(x0 + w * row.at, y + 113, 33, 0, Math.PI * 2); c.fill();
    c.fillStyle = colour;
    c.beginPath(); c.arc(x0 + w * row.at, y + 113, 24, 0, Math.PI * 2); c.fill();
  });
  c.fillStyle = '#42605c';
  c.font = `500 42px ${face}`;
  c.fillText('For illustration only', 94, TEX_H - 80);
  return canvas;
}

export interface LensScene {
  /** Glide the lens to a row. */
  focusRow: (index: number) => void;
  /** Pointer position over the canvas, -1 to 1 on both axes. */
  point: (x: number, y: number) => void;
  setDark: (dark: boolean) => void;
  resize: () => void;
  dispose: () => void;
}

export function createLensScene(
  canvas: HTMLCanvasElement,
  options: { dark: boolean; reducedMotion: boolean; onRow: (index: number) => void }
): LensScene {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NoToneMapping;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, 0.04).texture;
  scene.environment = environment;
  scene.environmentIntensity = 0.32;

  const ambient = new THREE.HemisphereLight('#ffffff', '#dfeeea', 0.7);
  const sun = new THREE.DirectionalLight('#fffaf2', 2.3);
  sun.position.set(-3.2, 5, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 9;
  sun.shadow.bias = -0.0006;
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 16 });
  scene.add(ambient, sun);

  const root = new THREE.Group();
  root.rotation.set(-0.2, -0.34, 0.05);
  root.position.x = 0.12;
  scene.add(root);

  // Paper: the sample report on top, two blank sheets under it.
  const sheetGeometry = new RoundedBoxGeometry(SHEET_W, SHEET_H, 0.05, 4, 0.024);
  const paper = (colour: string) => new THREE.MeshStandardMaterial({ color: colour, roughness: 0.92, envMapIntensity: 0.5 });
  const under = [
    { colour: '#bcded6', x: 0.2, y: -0.12, z: -0.16, turn: -0.075 },
    { colour: '#c9dcee', x: 0.38, y: -0.22, z: -0.32, turn: -0.15 },
  ].map((s) => {
    const mesh = new THREE.Mesh(sheetGeometry, paper(s.colour));
    mesh.position.set(s.x, s.y, s.z);
    mesh.rotation.z = s.turn;
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    root.add(mesh);
    return mesh;
  });
  const sheet = new THREE.Mesh(sheetGeometry, paper('#ffffff'));
  sheet.castShadow = true;
  sheet.receiveShadow = true;
  root.add(sheet);

  const texture = new THREE.CanvasTexture(drawReport());
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(SHEET_W - 0.08, SHEET_H - 0.08),
    new THREE.MeshStandardMaterial({ map: texture, roughness: 0.92, envMapIntensity: 0.5 })
  );
  face.position.z = 0.0265;
  face.receiveShadow = true;
  root.add(face);

  // The lens.
  const lens = new THREE.Group();
  const glassUniforms = {
    map: { value: texture },
    centre: { value: new THREE.Vector2(0.5, 0.5) },
    span: { value: new THREE.Vector2((LENS_R * 2) / SHEET_W, (LENS_R * 2) / SHEET_H) },
  };
  const glass = new THREE.Mesh(
    new THREE.CircleGeometry(LENS_R, 72),
    new THREE.ShaderMaterial({
      uniforms: glassUniforms,
      vertexShader: 'varying vec2 p; void main(){ p = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      // Magnify the middle by about 1.5 and bend the picture near the rim, as thick glass does.
      fragmentShader: `
        uniform sampler2D map; uniform vec2 centre; uniform vec2 span; varying vec2 p;
        void main(){
          float r = length(p);
          vec2 q = p * (0.66 + 0.26 * pow(r, 4.0));
          vec2 at = centre + q * 0.5 * span;
          vec4 page = texture2D(map, clamp(at, 0.0, 1.0));
          vec2 off = max(vec2(0.0), abs(at - 0.5) - 0.5);
          vec3 beyond = vec3(0.70, 0.84, 0.82);
          vec3 colour = mix(page.rgb, beyond, step(0.00001, off.x + off.y));
          colour = mix(colour, vec3(0.55, 0.80, 0.77), 0.34 * smoothstep(0.72, 1.0, r));
          float shine = smoothstep(0.30, 0.0, abs(length(p - vec2(0.22, -0.26)) - 1.12)) * smoothstep(0.1, 0.9, p.y - p.x);
          colour += 0.20 * shine;
          gl_FragColor = vec4(colour * 0.985, 1.0);
          #include <colorspace_fragment>
        }`,
    })
  );
  const metal = new THREE.MeshStandardMaterial({ color: '#0e6660', roughness: 0.28, metalness: 0.35 });
  const collarMaterial = new THREE.MeshStandardMaterial({ color: '#dff1ed', roughness: 0.3, metalness: 0.2 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(LENS_R + 0.035, 0.085, 24, 96), metal);
  ring.castShadow = true;
  const handle = new THREE.Group();
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 0.2, 32), collarMaterial);
  collar.position.y = -LENS_R - 0.17;
  const grip = new THREE.Mesh(new THREE.CapsuleGeometry(0.135, 0.98, 12, 32), metal);
  grip.position.y = -LENS_R - 0.84;
  grip.castShadow = true;
  handle.add(collar, grip);
  handle.rotation.z = 0.72;
  lens.add(glass, ring, handle);
  lens.position.set(VALUE_X, rowY(1), 0.55);
  root.add(lens);

  // A capsule and a drop, resting beside the report.
  const capsule = new THREE.Group();
  const half = (colour: string, turn: number) => {
    const mesh = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.2, 0.3, 12, 32),
      new THREE.MeshPhysicalMaterial({ color: colour, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.1 })
    );
    mesh.position.y = turn;
    mesh.castShadow = true;
    return mesh;
  };
  capsule.add(half('#f7fbfa', 0.16), half('#5bb3a8', -0.16));
  capsule.children[1]!.scale.set(1.035, 1, 1.035);
  capsule.position.set(-2.12, -1.5, 0.35);
  capsule.rotation.set(0.35, 0.2, 0.95);

  // A teardrop curve: pointed at the top (angle 0), round at the bottom.
  const profile = Array.from({ length: 41 }, (_, i) => {
    const angle = (Math.PI * i) / 40;
    return new THREE.Vector2(0.27 * (1 - Math.cos(angle)) * Math.sin(angle), 0.46 * Math.cos(angle));
  });
  const drop = new THREE.Mesh(
    new THREE.LatheGeometry(profile, 48),
    new THREE.MeshPhysicalMaterial({ color: '#c9606c', roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.06 })
  );
  drop.position.set(-2.3, 0.75, 0.3);
  drop.rotation.z = 0.1;
  drop.castShadow = true;
  root.add(capsule, drop);

  // --- movement ------------------------------------------------------------
  const target = new THREE.Vector2(lens.position.x, lens.position.y);
  const tilt = new THREE.Vector2(0, 0);
  const tiltTarget = new THREE.Vector2(0, 0);
  const caster = new THREE.Raycaster();
  const plane = new THREE.Plane();
  const hit = new THREE.Vector3();
  let row = 1;
  let frame = 0;
  let last = 0;
  let disposed = false;

  const place = () => {
    root.rotation.set(-0.2 + tilt.y * 0.07, -0.34 + tilt.x * 0.1, 0.05);
    glassUniforms.centre.value.set(lens.position.x / SHEET_W + 0.5, lens.position.y / SHEET_H + 0.5);
    renderer.render(scene, camera);
  };

  const step = (now: number) => {
    frame = 0;
    if (disposed) return;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    const ease = options.reducedMotion ? 1 : 1 - Math.exp(-dt * 7);
    lens.position.x += (target.x - lens.position.x) * ease;
    lens.position.y += (target.y - lens.position.y) * ease;
    tilt.lerp(tiltTarget, options.reducedMotion ? 1 : 1 - Math.exp(-dt * 4));
    place();
    const moving =
      Math.hypot(target.x - lens.position.x, target.y - lens.position.y) > 0.002 || tilt.distanceTo(tiltTarget) > 0.002;
    if (moving) wake();
    else last = 0;
  };
  const wake = () => {
    if (!frame && !disposed) frame = requestAnimationFrame(step);
  };

  const announce = (index: number) => {
    if (index === row) return;
    row = index;
    options.onRow(index);
  };

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Keep the whole arrangement in view, whatever the shape of the box.
    const reach = Math.max(4.85 / Math.tan(THREE.MathUtils.degToRad(15)) / 2, 5.9 / camera.aspect / Math.tan(THREE.MathUtils.degToRad(15)) / 2);
    camera.position.set(0, 0, reach);
    camera.lookAt(0, -0.02, 0);
    camera.updateProjectionMatrix();
    wake();
  };

  const setDark = (dark: boolean) => {
    ambient.intensity = dark ? 0.55 : 0.7;
    sun.intensity = dark ? 2 : 2.3;
    wake();
  };

  setDark(options.dark);
  resize();

  // The report is drawn with the app's own font, so redraw once that has loaded.
  document.fonts?.load("600 40px 'Atkinson Hyperlegible Next Variable'").then(() => {
    if (disposed) return;
    texture.image = drawReport();
    texture.needsUpdate = true;
    wake();
  }).catch(() => undefined);

  return {
    focusRow(index) {
      row = index;
      target.set(VALUE_X, rowY(index));
      tiltTarget.set(0, 0);
      wake();
    },
    point(x, y) {
      if (options.reducedMotion) return;
      caster.setFromCamera(new THREE.Vector2(x, y), camera);
      const normal = new THREE.Vector3(0, 0, 1).transformDirection(root.matrixWorld);
      plane.setFromNormalAndCoplanarPoint(normal, root.getWorldPosition(new THREE.Vector3()));
      if (caster.ray.intersectPlane(plane, hit)) {
        root.worldToLocal(hit);
        target.set(THREE.MathUtils.clamp(hit.x, -1.25, 1.25), THREE.MathUtils.clamp(hit.y, rowY(3) - 0.1, rowY(0) + 0.5));
        const nearest = SAMPLE_ROWS.map((_, i) => Math.abs(rowY(i) - target.y)).reduce((best, d, i, all) => (d < all[best]! ? i : best), 0);
        announce(nearest);
      }
      tiltTarget.set(x, -y);
      wake();
    },
    setDark,
    resize,
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      scene.traverse((node) => {
        if (node instanceof THREE.Mesh) {
          node.geometry.dispose();
          (Array.isArray(node.material) ? node.material : [node.material]).forEach((m: THREE.Material) => m.dispose());
        }
      });
      under.length = 0;
      texture.dispose();
      environment.dispose();
      room.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}
