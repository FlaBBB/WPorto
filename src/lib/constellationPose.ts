/**
 * Geometry for the isolated constellation study.
 *
 * All three formations use the same particle population. This module owns only
 * deterministic geometry: the fitted WordyChain frame, its orbiting stars, and
 * the five-node TCP1P graph. The component owns scroll, time and painting.
 */
import { project } from "./sculptureField";
import { rand } from "./stars";

export type Point3 = { x: number; y: number; z: number };
export type ScreenPoint = { x: number; y: number; scale: number; depth: number };

export type ConstellationLayout = {
  width: number;
  height: number;
  mobile: boolean;
  focal: number;
  markCenter: { x: number; y: number };
  frame: {
    cx: number;
    cy: number;
    width: number;
    height: number;
    /** Canvas rotations. The DOM frame uses the matching CSS angles below. */
    rotateY: number;
    rotateX: number;
    cssRotateY: number;
    cssRotateX: number;
  };
  networkCenter: { x: number; y: number };
  nodes: Point3[];
};

export function constellationLayout(width: number, height: number): ConstellationLayout {
  const mobile = width < 760;
  const ratio = 1600 / 1067;
  const frameWidth = mobile
    ? width * 0.88
    : Math.min(width * 0.52, 800, height * 0.58 * ratio);
  const frameHeight = frameWidth / ratio;
  const frameX = mobile ? width / 2 : width * 0.69;
  const frameY = mobile ? height * (height < 740 ? 0.6 : 0.55) : height * 0.52;
  const networkY = mobile ? height * 0.54 : frameY;
  const networkX = frameX;
  const spreadY = mobile ? Math.min(120, height * 0.15) : frameHeight * 0.32;
  const spreadX = mobile ? frameWidth * 0.34 : frameWidth * 0.34;

  const desktopNodes: Point3[] = [
    { x: -spreadX, y: -spreadY * 0.62, z: 30 },
    { x: 0, y: -spreadY, z: -65 },
    { x: spreadX * 0.96, y: -spreadY * 0.34, z: 25 },
    { x: spreadX * 0.75, y: spreadY * 0.78, z: -35 },
    { x: -spreadX * 0.8, y: spreadY * 0.8, z: 55 },
  ];
  const mobileNodes: Point3[] = [
    { x: -spreadX, y: -spreadY * 0.55, z: 20 },
    { x: 0, y: -spreadY, z: -45 },
    { x: spreadX, y: -spreadY * 0.25, z: 25 },
    { x: spreadX * 0.85, y: spreadY * 0.82, z: -25 },
    { x: -spreadX * 0.85, y: spreadY * 0.82, z: 40 },
  ];

  return {
    width,
    height,
    mobile,
    focal: 1400,
    markCenter: { x: width / 2, y: height / 2 },
    frame: {
      cx: frameX,
      cy: frameY,
      width: frameWidth,
      height: frameHeight,
      rotateY: mobile ? 0 : (8 * Math.PI) / 180,
      rotateX: mobile ? 0 : (2 * Math.PI) / 180,
      cssRotateY: mobile ? 0 : -8,
      cssRotateX: mobile ? 0 : 2,
    },
    networkCenter: { x: networkX, y: networkY },
    nodes: mobile ? mobileNodes : desktopNodes,
  };
}

function projectLocal(point: Point3, layout: ConstellationLayout, frame = false) {
  const rotateY = frame ? layout.frame.rotateY : 0;
  const rotateX = frame ? layout.frame.rotateX : 0;
  return project(
    point.x,
    point.y,
    point.z,
    rotateY,
    rotateX,
    layout.focal,
    frame ? layout.frame.cx : layout.networkCenter.x,
    frame ? layout.frame.cy : layout.networkCenter.y,
  );
}

/** One star on the frame's perimeter or on the orbit immediately outside it. */
export function frameParticle(
  index: number,
  count: number,
  layout: ConstellationLayout,
  time: number,
): ScreenPoint | undefined {
  const { width, height } = layout.frame;
  const perimeterCount = Math.floor(count * 0.74);
  let point: Point3;

  if (index < perimeterCount) {
    const distance = (index / perimeterCount) * 4;
    const side = Math.floor(distance);
    const along = distance - side;
    const jitterX = (rand(index, 201) - 0.5) * 3;
    const jitterY = (rand(index, 202) - 0.5) * 3;
    if (side === 0) point = { x: (along - 0.5) * width, y: -height / 2, z: 0 };
    else if (side === 1) point = { x: width / 2, y: (along - 0.5) * height, z: 0 };
    else if (side === 2) point = { x: (0.5 - along) * width, y: height / 2, z: 0 };
    else point = { x: -width / 2, y: (0.5 - along) * height, z: 0 };
    point.x += jitterX;
    point.y += jitterY;
    point.z = (rand(index, 203) - 0.5) * 12;
  } else {
    const orbitIndex = index - perimeterCount;
    const angle = (orbitIndex / (count - perimeterCount)) * Math.PI * 2 + time * 0.085;
    point = {
      x: Math.cos(angle) * width * 0.59,
      y: Math.sin(angle) * height * 0.64,
      z: Math.sin(angle) * Math.min(150, width * 0.2),
    };
  }

  return projectLocal(point, layout, true);
}

/** A star in the central hub, around a challenge, or along a connecting edge. */
export function networkParticle(
  index: number,
  count: number,
  layout: ConstellationLayout,
): ScreenPoint | undefined {
  const hubCount = Math.floor(count * 0.14);
  const nodeCount = Math.floor(count * 0.54);
  let point: Point3;
  const radius = layout.mobile ? 18 : 27;

  if (index < hubCount) {
    const angle = rand(index, 301) * Math.PI * 2;
    const distance = Math.sqrt(rand(index, 302)) * radius * 1.35;
    point = {
      x: Math.cos(angle) * distance,
      y: Math.sin(angle) * distance,
      z: (rand(index, 303) - 0.5) * radius,
    };
  } else if (index < hubCount + nodeCount) {
    const local = index - hubCount;
    const node = layout.nodes[local % layout.nodes.length];
    const angle = rand(index, 304) * Math.PI * 2;
    const distance = Math.sqrt(rand(index, 305)) * radius;
    point = {
      x: node.x + Math.cos(angle) * distance,
      y: node.y + Math.sin(angle) * distance,
      z: node.z + (rand(index, 306) - 0.5) * radius,
    };
  } else {
    const local = index - hubCount - nodeCount;
    const edgeCount = count - hubCount - nodeCount;
    const perEdge = Math.max(1, Math.floor(edgeCount / layout.nodes.length));
    const nodeIndex = Math.min(layout.nodes.length - 1, Math.floor(local / perEdge));
    const node = layout.nodes[nodeIndex];
    const along = ((local % perEdge) + rand(index, 307)) / perEdge;
    point = {
      x: node.x * along + (rand(index, 308) - 0.5) * 4,
      y: node.y * along + (rand(index, 309) - 0.5) * 4,
      z: node.z * along,
    };
  }

  return projectLocal(point, layout);
}

export function networkNodeScreens(layout: ConstellationLayout) {
  return layout.nodes.map((node) => projectLocal(node, layout));
}

export function networkCentreScreen(layout: ConstellationLayout) {
  return projectLocal({ x: 0, y: 0, z: 0 }, layout);
}

/** Linear scroll with eased arrivals; reversing scroll reverses the same pose. */
export function phase(progress: number, start: number, end: number) {
  const value = Math.min(1, Math.max(0, (progress - start) / (end - start)));
  return value * value * (3 - 2 * value);
}
