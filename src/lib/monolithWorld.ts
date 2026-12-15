import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { FLAB_PATH } from "./flabMark";
import { clamp, mix, sampleMonolithPose, smooth } from "./monolithPose";
import { rand } from "./stars";

/** A normalised scene position, entirely derived from native scroll. */
export type MonolithPose = {
  progress: number;
  width: number;
  height: number;
  pulse: number;
  trace: number | null;
};

export interface MonolithWorld {
  render(pose: MonolithPose): void;
  resize(width: number, height: number): void;
  packageAnchors(): { x: number; y: number }[];
  dispose(): void;
}

/**
 * The prototype's continuous world. No downloaded model or invented product UI:
 * the mark comes from the site's own path, and the chamber names only packages
 * documented in WordyChain's public source.
 */
export function createMonolithWorld(canvas: HTMLCanvasElement): MonolithWorld {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.setClearColor(0x08070c, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 120);
  const environment = new RoomEnvironment();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environmentTarget = pmrem.fromScene(environment, 0.06);
  scene.environment = environmentTarget.texture;
  scene.environmentIntensity = 0.38;
  environment.dispose();
  pmrem.dispose();

  scene.add(new THREE.HemisphereLight(0xb9a6ee, 0x08070d, 1.1));
  scene.add(new THREE.AmbientLight(0x8c76ad, 0.32));
  const key = new THREE.DirectionalLight(0xe6ddff, 3.4);
  key.position.set(-3, 7, 8);
  scene.add(key);
  const rim = new THREE.PointLight(0x9d6cff, 16, 30, 1.8);
  rim.position.set(4.5, 3, -2.5);
  scene.add(rim);
  const inner = new THREE.PointLight(0xc9b4ff, 7, 16, 1.8);
  inner.position.set(0, 0.4, -1);
  scene.add(inner);

  const world = new THREE.Group();
  scene.add(world);
  const monument = new THREE.Group();
  world.add(monument);

  // A fine, deterministic machined surface. The material stays genuinely 3D;
  // texture only breaks up the reflection, never substitutes for geometry.
  const surfaceCanvas = document.createElement("canvas");
  surfaceCanvas.width = surfaceCanvas.height = 256;
  const surfaceContext = surfaceCanvas.getContext("2d");
  if (surfaceContext) {
    const pixels = surfaceContext.createImageData(256, 256);
    for (let index = 0; index < 256 * 256; index += 1) {
      const x = index % 256;
      const y = Math.floor(index / 256);
      const grain = Math.round(145 + rand(index, 117) * 64 + Math.sin(y * 0.7) * 7);
      const offset = index * 4;
      pixels.data[offset] = grain;
      pixels.data[offset + 1] = grain;
      pixels.data[offset + 2] = grain;
      pixels.data[offset + 3] = x % 64 === 0 ? 100 : 255;
    }
    surfaceContext.putImageData(pixels, 0, 0);
  }
  const surfaceTexture = new THREE.CanvasTexture(surfaceCanvas);
  surfaceTexture.wrapS = surfaceTexture.wrapT = THREE.RepeatWrapping;
  surfaceTexture.repeat.set(1.5, 5);
  const stone = new THREE.MeshPhysicalMaterial({
    color: 0x121016,
    metalness: 0.63,
    roughness: 0.43,
    roughnessMap: surfaceTexture,
    bumpMap: surfaceTexture,
    bumpScale: 0.018,
    clearcoat: 0.35,
    clearcoatRoughness: 0.38,
    transparent: true,
  });
  const cut = new THREE.MeshStandardMaterial({
    color: 0x16121d,
    metalness: 0.45,
    roughness: 0.5,
    roughnessMap: surfaceTexture,
    emissive: 0x39234f,
    emissiveIntensity: 0.08,
    transparent: true,
  });
  const luminous = new THREE.MeshBasicMaterial({
    color: 0xc6afff,
    transparent: true,
    toneMapped: false,
  });
  const dimLine = new THREE.LineBasicMaterial({
    color: 0x8c6cc4,
    transparent: true,
    opacity: 0.3,
  });

  const slabGeometry = new RoundedBoxGeometry(1.44, 7.6, 1.55, 3, 0.025);
  const cutGeometry = new RoundedBoxGeometry(1.36, 7.48, 0.08, 2, 0.018);
  const seamGeometry = new THREE.BoxGeometry(0.014, 7.2, 0.014);
  const shells: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const shell = new THREE.Group();
    const slab = new THREE.Mesh(slabGeometry, stone);
    shell.add(slab);
    const face = new THREE.Mesh(cutGeometry, cut);
    face.position.z = 0.795;
    shell.add(face);
    const seam = new THREE.Mesh(seamGeometry, luminous);
    seam.position.set(side * -0.71, 0, 0.84);
    shell.add(seam);
    // A few inset reveals describe manufacture without becoming a row of UI
    // dashes. They sit inside a darker strip, so light reads as a reflection.
    const inlay = new THREE.Mesh(new THREE.BoxGeometry(0.045, 6.9, 0.016), cut);
    inlay.position.set(side * 0.49, 0, 0.843);
    shell.add(inlay);
    for (const y of [-3.15, 3.15]) {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.025, 0.025), cut);
      cap.position.set(0, y, 0.845);
      shell.add(cap);
    }
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(slabGeometry, 32), dimLine);
    shell.add(edges);
    shell.position.x = side * 0.73;
    shells.push(shell);
    monument.add(shell);
  }

  // At rest this is one continuous mass, not two cabinet fronts. The authored
  // shells replace it only when the opening begins, at identical geometry.
  const closedMonolith = new THREE.Group();
  const closedGeometry = new RoundedBoxGeometry(2.88, 7.6, 1.55, 3, 0.025);
  closedMonolith.add(new THREE.Mesh(closedGeometry, stone));
  const closedFace = new THREE.Mesh(new RoundedBoxGeometry(2.78, 7.48, 0.08, 2, 0.018), cut);
  closedFace.position.z = 0.795;
  closedMonolith.add(closedFace);
  const closedInlay = new THREE.Mesh(new THREE.BoxGeometry(0.035, 6.9, 0.016), cut);
  closedInlay.position.set(0.96, 0, 0.843);
  closedMonolith.add(closedInlay);
  closedMonolith.add(new THREE.LineSegments(new THREE.EdgesGeometry(closedGeometry, 32), dimLine));
  monument.add(closedMonolith);

  // The actual `flab` path, extruded and then broken into a shallow particle
  // relief. Its coordinates and counters are the site's original vector.
  const shape = new THREE.Shape();
  const tokens = FLAB_PATH.match(/[a-zA-Z]|-?\d*\.?\d+(?:e[-+]?\d+)?/gi) ?? [];
  let cursor = 0;
  const number = () => Number(tokens[cursor++]);
  for (; cursor < tokens.length;) {
    const command = tokens[cursor++];
    if (command === "M") shape.moveTo(number(), number());
    else if (command === "L") shape.lineTo(number(), number());
    else if (command === "C") {
      shape.bezierCurveTo(number(), number(), number(), number(), number(), number());
    } else if (command === "Z") shape.closePath();
  }
  const markGeometry = new THREE.ExtrudeGeometry(shape, {
    depth: 18,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.7,
    bevelThickness: 1.2,
    curveSegments: 10,
  });
  markGeometry.center();
  const markMaterial = new THREE.MeshStandardMaterial({
    color: 0xb9a6d3,
    emissive: 0x382447,
    emissiveIntensity: 0.08,
    roughness: 0.32,
    metalness: 0.5,
    transparent: true,
  });
  const mark = new THREE.Mesh(markGeometry, markMaterial);
  mark.scale.setScalar(0.0125);
  mark.position.set(0, 0.2, 4.5);
  world.add(mark);

  const particleCount = 320;
  const positions = new Float32Array(particleCount * 3);
  const origins = new Float32Array(particleCount * 3);
  const destinations = new Float32Array(particleCount * 3);
  for (let index = 0; index < particleCount; index += 1) {
    const angle = rand(index, 81) * Math.PI * 2;
    const radius = 3 + rand(index, 82) * 8;
    const offset = index * 3;
    origins[offset] = Math.cos(angle) * radius;
    origins[offset + 1] = (rand(index, 83) - 0.5) * 12;
    origins[offset + 2] = (rand(index, 84) - 0.5) * 9;
    destinations[offset] = (rand(index, 85) - 0.5) * 1.1;
    destinations[offset + 1] = (rand(index, 86) - 0.5) * 6.2;
    destinations[offset + 2] = (rand(index, 87) - 0.5) * 0.5;
    positions.set(origins.subarray(offset, offset + 3), offset);
  }
  const particleGeometry = new THREE.BufferGeometry();
  particleGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const particleMaterial = new THREE.PointsMaterial({
    color: 0xcbb4ff,
    size: 0.024,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const particles = new THREE.Points(particleGeometry, particleMaterial);
  world.add(particles);

  // An architectural cutaway: three separated package bays, with a protocol
  // rail running behind them. It is a spatial reading of the source, not a fake
  // screenshot or a claim about live traffic.
  const chamber = new THREE.Group();
  chamber.position.set(0, -0.2, -1.6);
  world.add(chamber);
  const chamberMetal = new THREE.MeshStandardMaterial({
    color: 0x241a30,
    emissive: 0x251532,
    emissiveIntensity: 0.18,
    metalness: 0.45,
    roughness: 0.36,
    transparent: true,
  });
  const chamberFrame = new THREE.MeshStandardMaterial({
    color: 0x49345e,
    emissive: 0x2d1942,
    emissiveIntensity: 0.2,
    metalness: 0.55,
    roughness: 0.3,
    transparent: true,
  });
  const chamberLight = new THREE.MeshBasicMaterial({
    color: 0xb697ff,
    transparent: true,
    toneMapped: false,
  });
  const bays: THREE.Group[] = [];
  for (let index = 0; index < 3; index += 1) {
    const bay = new THREE.Group();
    const bayX = (index - 1) * 3.05;
    bay.position.x = bayX;
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.42, 3.9, 0.12), chamberMetal);
    back.position.z = -0.45;
    bay.add(back);
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(2.42, 3.9, 1.15)),
      new THREE.LineBasicMaterial({ color: 0x9270c4, transparent: true, opacity: 0.48 }),
    );
    edges.position.z = 0.12;
    bay.add(edges);
    for (const x of [-1.19, 1.19]) {
      const upright = new THREE.Mesh(new THREE.BoxGeometry(0.065, 3.9, 1.15), chamberFrame);
      upright.position.set(x, 0, 0.12);
      bay.add(upright);
    }
    for (const y of [-1.92, 1.92]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.065, 1.15), chamberFrame);
      beam.position.set(0, y, 0.12);
      bay.add(beam);
    }
    for (let layer = 0; layer < 3; layer += 1) {
      const plate = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.045, 0.9), chamberLight);
      plate.position.set(0, -0.75 + layer * 0.74, 0.25);
      bay.add(plate);
      const support = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.3, 0.05), chamberMetal);
      support.position.set(0, -0.61 + layer * 0.74, 0.56);
      bay.add(support);
    }
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 8), chamberLight);
    beacon.position.set(0, 1.45, 0.45);
    bay.add(beacon);
    bays.push(bay);
    chamber.add(bay);
  }
  const railGeometry = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-4.5, 1.45, 0.45),
    new THREE.Vector3(4.5, 1.45, 0.45),
  ]);
  const rail = new THREE.Line(railGeometry, chamberLight);
  chamber.add(rail);
  const pulseOrb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 8), chamberLight);
  pulseOrb.position.set(-3.05, 1.45, 0.5);
  chamber.add(pulseOrb);

  const floorMaterial = new THREE.MeshStandardMaterial({
    color: 0x0a080e,
    roughness: 0.35,
    metalness: 0.7,
    transparent: true,
    opacity: 0.92,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), floorMaterial);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -3.8;
  floor.position.z = -20;
  world.add(floor);
  const grid = new THREE.GridHelper(70, 70, 0x453155, 0x2a2032);
  const gridMaterials = Array.isArray(grid.material) ? grid.material : [grid.material];
  for (const material of gridMaterials) {
    material.transparent = true;
    material.opacity = 0.17;
  }
  grid.position.set(0, -3.78, -18);
  world.add(grid);

  const shadowCanvas = document.createElement("canvas");
  shadowCanvas.width = shadowCanvas.height = 128;
  const shadowContext = shadowCanvas.getContext("2d");
  if (shadowContext) {
    const gradient = shadowContext.createRadialGradient(64, 64, 8, 64, 64, 64);
    gradient.addColorStop(0, "rgba(0,0,0,0.9)");
    gradient.addColorStop(0.45, "rgba(0,0,0,0.52)");
    gradient.addColorStop(1, "rgba(0,0,0,0)");
    shadowContext.fillStyle = gradient;
    shadowContext.fillRect(0, 0, 128, 128);
  }
  const shadowTexture = new THREE.CanvasTexture(shadowCanvas);
  const shadowMaterial = new THREE.MeshBasicMaterial({
    map: shadowTexture,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  const contactShadow = new THREE.Mesh(new THREE.PlaneGeometry(8, 6), shadowMaterial);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, -3.765, 0);
  world.add(contactShadow);

  const haloCanvas = document.createElement("canvas");
  haloCanvas.width = haloCanvas.height = 128;
  const haloContext = haloCanvas.getContext("2d");
  if (haloContext) {
    const gradient = haloContext.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, "rgba(133,83,207,0.48)");
    gradient.addColorStop(0.32, "rgba(85,47,135,0.22)");
    gradient.addColorStop(1, "rgba(30,16,48,0)");
    haloContext.fillStyle = gradient;
    haloContext.fillRect(0, 0, 128, 128);
  }
  const haloTexture = new THREE.CanvasTexture(haloCanvas);
  const haloMaterial = new THREE.SpriteMaterial({
    map: haloTexture,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const halo = new THREE.Sprite(haloMaterial);
  halo.position.set(0, 0.2, -2);
  halo.scale.set(18, 18, 1);
  world.add(halo);

  let width = 1;
  let height = 1;
  let disposed = false;
  const allMaterials = new Set<THREE.Material>();
  const allGeometries = new Set<THREE.BufferGeometry>();
  world.traverse((object) => {
    if (object instanceof THREE.Mesh || object instanceof THREE.Points || object instanceof THREE.Line) {
      allGeometries.add(object.geometry);
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
        allMaterials.add(material);
      }
    }
  });

  function resize(nextWidth: number, nextHeight: number) {
    width = Math.max(1, nextWidth);
    height = Math.max(1, nextHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  function render(pose: MonolithPose) {
    if (disposed) return;
    if (width !== pose.width || height !== pose.height) resize(pose.width, pose.height);
    const mobile = pose.width < 760;
    const p = sampleMonolithPose(pose.progress, mobile);

    for (let index = 0; index < shells.length; index += 1) {
      const side = index === 0 ? -1 : 1;
      const shell = shells[index];
      shell.position.x = side * p.shellX;
      shell.rotation.y = side * -p.shellAngle;
      shell.position.z = -p.shellDepth;
      shell.rotation.z = side * p.exit * 0.13;
      shell.scale.y = mix(0.94, 1, p.formation);
      shell.visible = p.opening > 0.001;
    }
    closedMonolith.visible = p.opening <= 0.001;
    closedMonolith.scale.y = mix(0.94, 1, p.formation);
    stone.opacity = p.monolithOpacity;
    cut.opacity = p.monolithOpacity;
    luminous.opacity = p.monolithOpacity * p.opening * 0.85;
    dimLine.opacity = p.monolithOpacity * 0.22;
    monument.visible = p.monolithOpacity > 0.03;

    markMaterial.opacity = p.markOpacity;
    mark.visible = p.markOpacity > 0.001;
    mark.rotation.y = mix(-0.38, 0.2, p.formation);
    mark.position.x = mix(mobile ? 0 : 3.5, 0, p.formation);
    mark.position.y = mobile ? -1.65 : 0.25;
    mark.position.z = mix(4.5, 2.5, p.formation);
    mark.scale.setScalar((mobile ? 0.0075 : 0.0095) * mix(1, 0.8, p.formation));

    const attribute = particleGeometry.getAttribute("position") as THREE.BufferAttribute;
    for (let index = 0; index < particleCount; index += 1) {
      const offset = index * 3;
      const delayed = clamp((p.formation - rand(index, 88) * 0.24) / 0.76);
      const gather = smooth(delayed);
      const scatter = smooth((pose.progress - 0.3) / 0.22);
      for (let axis = 0; axis < 3; axis += 1) {
        const assembled = mix(origins[offset + axis], destinations[offset + axis], gather);
        positions[offset + axis] = mix(assembled, origins[offset + axis] * 0.72, scatter);
      }
    }
    attribute.needsUpdate = true;
    particleMaterial.opacity = (1 - smooth(pose.progress / 0.5)) * 0.46;
    floorMaterial.opacity = p.formation * 0.92 * (1 - p.exit * 0.7);
    shadowMaterial.opacity = p.formation * (1 - p.exit);
    for (const material of gridMaterials) material.opacity = p.formation * 0.12 * (1 - p.exit * 0.6);

    chamber.visible = p.chamberOpacity > 0.001;
    rail.visible = p.entry > 0.15;
    chamber.scale.setScalar(mobile ? mix(0.5, 0.58, p.entry) : mix(0.84, 1, p.entry));
    chamber.position.y = mix(-1.2, -0.2, p.entry);
    chamber.rotation.y = mix(-0.12, 0, p.entry);
    chamberMetal.opacity = p.chamberOpacity * 0.96;
    chamberFrame.opacity = p.chamberOpacity;
    chamberLight.opacity = p.chamberOpacity * (0.82 + pose.pulse * 0.18);
    chamber.traverse((object) => {
      if (object instanceof THREE.Line) {
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) material.opacity = p.chamberOpacity * 0.45;
      }
    });
    bays.forEach((bay, index) => {
      bay.position.z = mix(-1.4 - index * 0.25, 0, smooth((pose.progress - 0.38 - index * 0.025) / 0.22));
    });
    pulseOrb.visible = pose.trace !== null;
    if (pose.trace !== null) pulseOrb.position.x = mix(3.05, -3.05, clamp(pose.trace));

    camera.position.set(p.cameraX, p.cameraY, p.cameraZ);
    camera.lookAt(p.targetX, p.targetY, mix(0, -1.2, p.entry));
    rim.intensity = mix(12, 22, p.opening) * (1 - p.exit * 0.65);
    inner.intensity = mix(5, 12, p.opening);
    haloMaterial.opacity = mix(0.22, 0.38, p.opening) * (1 - p.exit * 0.75);
    halo.scale.setScalar(mix(13, 18, p.opening));
    renderer.render(scene, camera);
  }

  function packageAnchors() {
    world.updateMatrixWorld(true);
    return bays.map((bay) => {
      const point = new THREE.Vector3(bay.position.x, -2.35, 0.5);
      chamber.localToWorld(point);
      point.project(camera);
      return { x: (point.x + 1) / 2, y: (1 - point.y) / 2 };
    });
  }

  function dispose() {
    disposed = true;
    allGeometries.forEach((geometry) => geometry.dispose());
    allMaterials.forEach((material) => material.dispose());
    environmentTarget.dispose();
    shadowTexture.dispose();
    haloTexture.dispose();
    surfaceTexture.dispose();
    renderer.dispose();
  }

  return { render, resize, packageAnchors, dispose };
}
