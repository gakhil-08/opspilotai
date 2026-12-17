import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Flame,
  Layers,
  RotateCcw,
  Sparkles,
  SunMedium,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  Avatar3DAnimationState,
  Department,
  ModuleKind,
  UserActivityContext,
  UserPresenceStatus,
  UserProfile,
} from '../types/campuspilot';
import { ALL_DEPARTMENTS } from '../data/seedData';
import {
  computeDepartmentHeatmapMetrics,
  mapEmployeeActivityToAnimationState,
  mapUserProfileToAvatarAnimation,
  PRODUCT_META,
  resolveAvatarHighlightState,
  SPATIAL_DEPARTMENTS,
  SPATIAL_EMPLOYEES,
  type DepartmentHeatMetric,
  type SpatialDepartmentZone,
  type SpatialEmployeeActivity,
  type SpatialProductKind,
} from '../data/spatialDirectory';
import {
  computeDynamicWorkspaceLighting,
  mapDepartmentToSpatialZoneId,
  resolveActiveLightingDepartmentId,
  type DynamicWorkspaceLightingState,
} from '../engine/workspaceLighting';
import { evaluateAvatarEntranceSpring } from '../engine/spatialEntrance';
import {
  resolveSoundscapeProfile,
  SpatialSoundscapeEngine,
} from '../audio/spatialSoundscape';
import { AvatarIcon } from './AvatarIcon';

export type SpatialNodeId =
  | 'all'
  | 'issue-intelligence'
  | 'expert-connect'
  | 'context-bridge'
  | 'decision-memory'
  | 'knowledge-flow'
  | 'video-briefings';

interface SpatialNodeSpec {
  id: Exclude<SpatialNodeId, 'all'>;
  threadId: string;
  label: string;
  subtitle: string;
  color: number;
  hex: string;
  radius: number;
  height: number;
  baseAngle: number;
  speed: number;
}

const SPATIAL_NODES: SpatialNodeSpec[] = [
  {
    id: 'issue-intelligence',
    threadId: 'thread-issues',
    label: 'Incident Agent',
    subtitle: 'Remembers past incidents, root causes & runbooks to resolve issues faster.',
    color: 0x4f46e5,
    hex: '#4F46E5',
    radius: 3.35,
    height: 2.35,
    baseAngle: 0.25,
    speed: 0.16,
  },
  {
    id: 'expert-connect',
    threadId: 'thread-experts',
    label: 'Expert Connect',
    subtitle: 'Connects engineers through shared incident & domain expertise.',
    color: 0x059669,
    hex: '#059669',
    radius: 3.5,
    height: 2.65,
    baseAngle: Math.PI / 3 + 0.2,
    speed: 0.14,
  },
  {
    id: 'context-bridge',
    threadId: 'thread-bridge',
    label: 'Shift Handover',
    subtitle: 'Preserves work context across on-call & sprint handovers.',
    color: 0xea580c,
    hex: '#EA580C',
    radius: 3.25,
    height: 2.15,
    baseAngle: (Math.PI * 2) / 3 + 0.15,
    speed: 0.15,
  },
  {
    id: 'decision-memory',
    threadId: 'thread-decisions',
    label: 'Decision Log',
    subtitle: 'Makes architecture & engineering decisions searchable and traceable.',
    color: 0xe11d48,
    hex: '#E11D48',
    radius: 3.55,
    height: 2.55,
    baseAngle: Math.PI + 0.1,
    speed: 0.13,
  },
  {
    id: 'knowledge-flow',
    threadId: 'thread-knowledge',
    label: 'Runbook Search',
    subtitle: 'Connects engineers with verified post-mortems and runbooks.',
    color: 0x0284c7,
    hex: '#0284C7',
    radius: 3.35,
    height: 2.25,
    baseAngle: (Math.PI * 4) / 3 + 0.1,
    speed: 0.16,
  },
  {
    id: 'video-briefings',
    threadId: 'thread-video',
    label: 'Video Briefings',
    subtitle: 'Chapter-indexed walkthroughs & live workspace video capture.',
    color: 0x2563eb,
    hex: '#2563EB',
    radius: 3.45,
    height: 2.75,
    baseAngle: (Math.PI * 5) / 3 + 0.1,
    speed: 0.14,
  },
];

type FocusTarget =
  | { kind: 'all' }
  | { kind: 'module'; id: Exclude<SpatialNodeId, 'all'> }
  | { kind: 'department'; id: string }
  | { kind: 'employee'; id: string };

type DockTab = 'people' | 'departments' | 'modules' | 'lighting';

// Pre-allocated scratch helpers outside the render loop (zero GC per frame)
const _vec3 = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _camForward = new THREE.Vector3();
const _camUp = new THREE.Vector3();
const _hemiSkyColor = new THREE.Color();
const _hemiGroundColor = new THREE.Color();
const _keyLightColor = new THREE.Color();
const _fillLightColor = new THREE.Color();
const _bgLightColor = new THREE.Color();
const _audioSourcePos = { x: 0, y: 1.4, z: 0 };
const _audioListenerPos = { x: 0, y: 4.8, z: 11.4 };
const _audioListenerForward = { x: 0, y: 0, z: -1 };
const _audioListenerUp = { x: 0, y: 1, z: 0 };
const TOOLTIP_DISPLAY_DURATION_MS = 5500;
const HEATMAP_WORLD_SPAN = 22;

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/** Realistic warm golden-oak wood plank texture for the sunlit studio desk/floor */
function createWarmOakWoodTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const w = 1024;
  const h = 1024;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = w;
  colorCanvas.height = h;
  const cCtx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 512;
  roughCanvas.height = 512;
  const rCtx = roughCanvas.getContext('2d')!;

  // Rich warm oak base
  cCtx.fillStyle = '#C6975E';
  cCtx.fillRect(0, 0, w, h);

  rCtx.fillStyle = '#8A8A8A';
  rCtx.fillRect(0, 0, 512, 512);

  // Horizontal plank bands with subtle tonal variations & warm sunlight shimmer
  const plankCount = 8;
  const plankH = h / plankCount;
  for (let p = 0; p < plankCount; p += 1) {
    const py = p * plankH;
    const toneOffset = ((p * 37) % 18) - 9;
    cCtx.fillStyle = `rgb(${196 + toneOffset}, ${149 + Math.round(toneOffset * 0.7)}, ${92 + Math.round(toneOffset * 0.45)})`;
    cCtx.fillRect(0, py, w, plankH);

    // Fine wood grain fibers
    for (let i = 0; i < 62; i += 1) {
      const gy = py + (i / 62) * plankH;
      const alpha = 0.04 + ((i * 13 + p * 7) % 7) * 0.015;
      cCtx.strokeStyle = i % 2 === 0 ? `rgba(110, 68, 28, ${alpha})` : `rgba(244, 212, 166, ${alpha * 0.85})`;
      cCtx.lineWidth = 1 + (i % 3) * 0.6;
      cCtx.beginPath();
      cCtx.moveTo(0, gy);
      for (let x = 0; x <= w; x += 64) {
        const wave = Math.sin(x * 0.012 + i * 0.8 + p) * 2.5;
        cCtx.lineTo(x, gy + wave);
      }
      cCtx.stroke();
    }

    // Subtle plank seam
    cCtx.fillStyle = 'rgba(92, 56, 22, 0.28)';
    cCtx.fillRect(0, py, w, 2);

    rCtx.fillStyle = `rgb(${115 + toneOffset * 2}, ${115 + toneOffset * 2}, ${115 + toneOffset * 2})`;
    rCtx.fillRect(0, (py / h) * 512, 512, plankH / 2);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 3);
  map.anisotropy = Math.min(8, maxAnisotropy);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(3, 3);

  return { map, roughnessMap };
}

/** Diagonal sunlit plaster wall texture matching Attachment 1's golden afternoon window beams */
function createSunlitPlasterWallTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const baseGrad = ctx.createLinearGradient(0, 0, w, h);
  baseGrad.addColorStop(0, '#F5EBDC');
  baseGrad.addColorStop(0.5, '#EADBC7');
  baseGrad.addColorStop(1, '#DFCBB2');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle warm plaster noise mottling
  for (let i = 0; i < 420; i += 1) {
    const px = (i * 197) % w;
    const py = (i * 131) % h;
    const rad = 18 + (i % 34);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 250, 240, 0.06)' : 'rgba(182, 148, 110, 0.045)';
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Diagonal morning/afternoon window sunlight rays (upper-left to lower-center)
  ctx.save();
  const beam1 = ctx.createLinearGradient(80, 0, 560, h);
  beam1.addColorStop(0, 'rgba(255, 251, 235, 0.56)');
  beam1.addColorStop(0.6, 'rgba(255, 245, 214, 0.25)');
  beam1.addColorStop(1, 'rgba(255, 245, 214, 0)');
  ctx.fillStyle = beam1;
  ctx.beginPath();
  ctx.moveTo(40, 0);
  ctx.lineTo(360, 0);
  ctx.lineTo(740, h);
  ctx.lineTo(360, h);
  ctx.closePath();
  ctx.fill();

  // Window mullion soft shadow divider between two light shafts
  ctx.fillStyle = 'rgba(184, 154, 122, 0.16)';
  ctx.beginPath();
  ctx.moveTo(195, 0);
  ctx.lineTo(235, 0);
  ctx.lineTo(575, h);
  ctx.lineTo(520, h);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

/** Tactile micro-felt bump/roughness texture for Image 1's fuzzy plush buddies */
function createPlushFeltBumpTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#909090';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 3200; i += 1) {
    const x = (i * 73) % size;
    const y = (i * 151) % size;
    const shade = 110 + ((i * 29) % 120);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(x, y, 2, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}

/** Centerpiece MacBook Pro Workflow Node-Graph Screen matching Attachment 1 */
function createLaptopWorkflowScreenTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 640;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Clean sunlit studio app canvas
  ctx.fillStyle = '#F7F8FA';
  ctx.fillRect(0, 0, w, h);

  // Subtle canvas grid dots
  ctx.fillStyle = 'rgba(148, 163, 184, 0.28)';
  for (let gx = 28; gx < w; gx += 26) {
    for (let gy = 58; gy < h; gy += 26) {
      ctx.fillRect(gx, gy, 1.5, 1.5);
    }
  }

  // Top Header Pills
  drawRoundedRect(ctx, 26, 20, 178, 28, 8);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.stroke();
  ctx.fillStyle = '#EC4899';
  ctx.fillRect(36, 29, 10, 10);
  ctx.fillStyle = '#1E293B';
  ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
  ctx.fillText("Ops Pilot FlowBot", 52, 38);

  drawRoundedRect(ctx, 214, 20, 96, 28, 8);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#2563EB';
  ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('+ Create New', 226, 38);

  // Connecting Node Wires
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  const drawArrow = (x1: number, y1: number, x2: number, y2: number) => {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    const midY = (y1 + y2) / 2;
    ctx.lineTo(x1, midY);
    ctx.lineTo(x2, midY);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };
  drawArrow(140, 180, 140, 224);
  drawArrow(140, 292, 140, 355);
  drawArrow(224, 258, 294, 258);
  drawArrow(372, 292, 372, 466);
  drawArrow(456, 258, 514, 258);
  drawArrow(592, 292, 592, 355);

  const drawNode = (
    x: number,
    y: number,
    bw: number,
    bh: number,
    badge: string,
    badgeBg: string,
    badgeFg: string,
    title: string
  ) => {
    drawRoundedRect(ctx, x, y, bw, bh, 12);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    drawRoundedRect(ctx, x + bw - 82, y + 10, 70, 20, 10);
    ctx.fillStyle = badgeBg;
    ctx.fill();
    ctx.fillStyle = badgeFg;
    ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(badge, x + bw - 74, y + 23);

    ctx.fillStyle = '#0F172A';
    ctx.font = '600 12.5px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(title, x + 14, y + 46);
  };

  drawNode(56, 104, 168, 76, 'App Trigger', '#DCFCE7', '#15803D', 'When incident opens');
  drawNode(56, 224, 168, 68, 'Wait 5 min', '#FCE7F3', '#BE185D', 'Delay');
  drawNode(56, 356, 168, 76, 'Send Email', '#DCFCE7', '#15803D', 'Notify On-Call Lead');
  drawNode(294, 224, 162, 68, 'Send Email', '#DCFCE7', '#15803D', 'Request SAML context');
  drawNode(514, 224, 160, 68, 'Send Email', '#DCFCE7', '#15803D', 'Follow-up reminder');
  drawNode(514, 356, 168, 76, 'Move', '#DBEAFE', '#1D4ED8', 'Link to Runbooks');
  drawNode(294, 466, 168, 62, 'Wait 24 hours', '#FCE7F3', '#BE185D', 'Escalation Delay');

  // Right Action Selector Panel
  drawRoundedRect(ctx, 738, 102, 230, 326, 14);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.stroke();
  ctx.fillStyle = '#0F172A';
  ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Select an action type', 756, 130);

  const actions = ['Branch', 'Loop', 'Switch', 'Parallel', 'Move', 'Delay', 'Run FlowBot'];
  actions.forEach((act, idx) => {
    const ay = 166 + idx * 35;
    drawRoundedRect(ctx, 754, ay, 198, 28, 7);
    ctx.fillStyle = '#F8FAFC';
    ctx.fill();
    ctx.strokeStyle = '#E2E8F0';
    ctx.stroke();
    ctx.fillStyle = '#334155';
    ctx.font = '500 11.5px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(act, 774, ay + 18);
  });

  // Bottom Floating Toolbar
  drawRoundedRect(ctx, 344, 548, 300, 44, 12);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#CBD5E1';
  ctx.stroke();
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(422, 558, 36, 26);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

/** Back-wall printed chart sheet texture for Attachment 1 wire memo grid */
function createMemoChartTexture(kind: 'bars' | 'area'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, 256, 320);

  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2;
  ctx.strokeRect(12, 12, 232, 296);

  if (kind === 'bars') {
    const colors = ['#4F46E5', '#F59E0B', '#10B981', '#0EA5E9', '#EC4899'];
    for (let i = 0; i < 8; i += 1) {
      const bh = 50 + ((i * 37) % 100);
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect(28 + i * 25, 180 - bh, 16, bh);
    }
    for (let j = 0; j < 4; j += 1) {
      ctx.fillStyle = colors[(j + 2) % colors.length];
      ctx.fillRect(28, 208 + j * 22, 80 + ((j * 45) % 110), 12);
    }
  } else {
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(28, 120);
    ctx.lineTo(74, 88);
    ctx.lineTo(122, 102);
    ctx.lineTo(174, 56);
    ctx.lineTo(226, 72);
    ctx.stroke();

    ctx.fillStyle = 'rgba(16, 185, 129, 0.78)';
    ctx.beginPath();
    ctx.moveTo(28, 286);
    ctx.lineTo(28, 232);
    ctx.lineTo(94, 212);
    ctx.lineTo(156, 224);
    ctx.lineTo(226, 188);
    ctx.lineTo(226, 286);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Sticky note texture with expressive doodles like Attachment 1 */
function createStickyNoteTexture(
  bgHex: string,
  doodle: 'face' | 'onion' | 'graph' | 'lines'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 160, 160);

  ctx.strokeStyle = 'rgba(30, 41, 59, 0.72)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  if (doodle === 'face') {
    ctx.beginPath();
    ctx.arc(54, 62, 14, 0, Math.PI * 2);
    ctx.arc(106, 62, 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(54, 106);
    ctx.quadraticCurveTo(80, 118, 106, 102);
    ctx.stroke();
  } else if (doodle === 'onion') {
    ctx.beginPath();
    ctx.arc(80, 92, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(80, 58);
    ctx.lineTo(80, 32);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(70, 88, 3, 0, Math.PI * 2);
    ctx.arc(90, 88, 3, 0, Math.PI * 2);
    ctx.fillStyle = '#1E293B';
    ctx.fill();
  } else if (doodle === 'graph') {
    ctx.strokeRect(32, 36, 96, 86);
    ctx.beginPath();
    ctx.moveTo(42, 104);
    ctx.lineTo(74, 72);
    ctx.lineTo(96, 86);
    ctx.lineTo(118, 52);
    ctx.stroke();
  } else {
    for (let y = 44; y <= 116; y += 22) {
      ctx.beginPath();
      ctx.moveTo(28, y);
      ctx.lineTo(126 - (y % 24), y);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDepartmentHeatmapTexture(
  metrics: DepartmentHeatMetric[],
  userProfile: Pick<UserProfile, 'name' | 'status' | 'currentActivity'>,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);
  // Normal blending with rich warm coral/amber/cyan gradients reads cleanly on sunlit oak wood
  const toCanvasCoord = (worldVal: number) =>
    ((worldVal + HEATMAP_WORLD_SPAN / 2) / HEATMAP_WORLD_SPAN) * size;

  for (const metric of metrics) {
    if (metric.heatScore <= 0) continue;
    const dx = Math.cos(metric.angleRad) * metric.radius;
    const dz = Math.sin(metric.angleRad) * metric.radius;
    const cx = toCanvasCoord(dx);
    const cy = toCanvasCoord(dz);
    const outerRadius = (3.1 + metric.heatScore * 2.1) * (size / HEATMAP_WORLD_SPAN);

    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, outerRadius);
    if (metric.heatScore >= 0.8) {
      grad.addColorStop(0, 'rgba(234, 88, 12, 0.72)');
      grad.addColorStop(0.36, 'rgba(245, 158, 11, 0.48)');
      grad.addColorStop(0.72, 'rgba(14, 165, 233, 0.18)');
      grad.addColorStop(1, 'rgba(14, 165, 233, 0)');
    } else if (metric.heatScore >= 0.58) {
      grad.addColorStop(0, 'rgba(245, 158, 11, 0.62)');
      grad.addColorStop(0.42, 'rgba(234, 88, 12, 0.28)');
      grad.addColorStop(0.75, 'rgba(14, 165, 233, 0.14)');
      grad.addColorStop(1, 'rgba(14, 165, 233, 0)');
    } else {
      grad.addColorStop(0, 'rgba(14, 165, 233, 0.52)');
      grad.addColorStop(0.55, 'rgba(56, 189, 248, 0.2)');
      grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, outerRadius, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const emp of SPATIAL_EMPLOYEES) {
    const dept = SPATIAL_DEPARTMENTS.find((d) => d.id === emp.departmentId);
    if (!dept) continue;
    const peers = SPATIAL_EMPLOYEES.filter((e) => e.departmentId === dept.id);
    const { x, z } = computeEmployeeWorldPosition(dept, emp.slotIndex, peers.length);
    const isCurrentUser =
      emp.id === 'emp-aarav' || emp.name === userProfile.name;
    const animState = isCurrentUser
      ? mapUserProfileToAvatarAnimation(userProfile)
      : mapEmployeeActivityToAnimationState(emp);
    if (animState === 'sleeping') continue;

    const spotRadius =
      (animState === 'jump' ? 2.05 : animState === 'recording' ? 1.8 : 1.5) *
      (size / HEATMAP_WORLD_SPAN);
    const sx = toCanvasCoord(x);
    const sy = toCanvasCoord(z);
    const spotGrad = ctx.createRadialGradient(sx, sy, 0, sx, sy, spotRadius);
    if (animState === 'jump' || animState === 'recording') {
      spotGrad.addColorStop(0, 'rgba(234, 88, 12, 0.52)');
      spotGrad.addColorStop(0.55, 'rgba(245, 158, 11, 0.22)');
      spotGrad.addColorStop(1, 'rgba(234, 88, 12, 0)');
    } else {
      spotGrad.addColorStop(0, 'rgba(14, 165, 233, 0.36)');
      spotGrad.addColorStop(0.6, 'rgba(56, 189, 248, 0.12)');
      spotGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    }
    ctx.fillStyle = spotGrad;
    ctx.beginPath();
    ctx.arc(sx, sy, spotRadius, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAnisotropy);
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.06,
    size / 2,
    size / 2,
    size * 0.48
  );
  grad.addColorStop(0, 'rgba(48, 30, 12, 0.46)');
  grad.addColorStop(0.55, 'rgba(48, 30, 12, 0.2)');
  grad.addColorStop(1, 'rgba(48, 30, 12, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

function createBrushedMetalRoughnessTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#484848';
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 2) {
    const shade = 62 + Math.floor(Math.sin(y * 0.37) * 16 + Math.cos(y * 0.13) * 10);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(0, y, size, 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

const ANIMATION_LABELS: Record<Avatar3DAnimationState, string> = {
  sleeping: 'Sleeping',
  jump: 'Jump',
  float: 'Floating',
  nod: 'Nodding',
  typing: 'Typing',
  recording: 'Recording',
};

const USER_STATUS_PRESETS: Array<{
  status: UserPresenceStatus;
  activity: UserActivityContext;
  shortLabel: string;
}> = [
  { status: 'Available', activity: 'Idle', shortLabel: 'Available' },
  { status: 'Pushing Code', activity: 'Pushing Code', shortLabel: 'Pushing Code' },
  { status: 'In Meeting', activity: 'Triaging Issues', shortLabel: 'In Meeting' },
  { status: 'Deep Work', activity: 'Reviewing Docs', shortLabel: 'Deep Work' },
  { status: 'Away', activity: 'Idle', shortLabel: 'Away' },
];

function createSleepZTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.font = '700 44px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#2563EB';
  ctx.textBaseline = 'middle';
  ctx.fillText('z', 24, 84);

  ctx.font = '700 58px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#1E3A8A';
  ctx.fillText('Z', 68, 48);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createEmployeeLabelTexture(
  employee: SpatialEmployeeActivity,
  maxAnisotropy: number,
  liveOverride?: {
    statusLabel: string;
    animState: Avatar3DAnimationState;
    activeProduct?: SpatialProductKind;
  }
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 176;
  const ctx = canvas.getContext('2d')!;
  const resolvedProduct = liveOverride?.activeProduct ?? employee.product;
  const productHex = PRODUCT_META[resolvedProduct].hex;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Frosted warm alabaster Apple Liquid Glass placard
  drawRoundedRect(ctx, 12, 12, 488, 152, 28);
  ctx.fillStyle = 'rgba(255, 252, 246, 0.94)';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle =
    liveOverride?.animState === 'sleeping'
      ? '#94A3B8'
      : liveOverride?.animState === 'jump'
        ? '#0284C7'
        : productHex;
  ctx.stroke();

  // Left accent pill bar
  drawRoundedRect(ctx, 28, 32, 12, 112, 6);
  ctx.fillStyle = employee.avatarHex;
  ctx.fill();

  ctx.fillStyle = '#0F172A';
  ctx.font = '700 40px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textBaseline = 'top';
  ctx.fillText(liveOverride ? `${employee.name} (You)` : employee.name, 58, 32);

  ctx.fillStyle = '#1E293B';
  ctx.font = '600 25px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(`${employee.departmentName} · ${resolvedProduct}`, 58, 84);

  ctx.fillStyle =
    liveOverride?.animState === 'sleeping'
      ? '#334155'
      : liveOverride?.animState === 'jump'
        ? '#0284C7'
        : productHex;
  ctx.font = '600 22px "JetBrains Mono", monospace';
  const statusText = liveOverride
    ? `${liveOverride.statusLabel} · ${ANIMATION_LABELS[liveOverride.animState]}`
    : `${employee.workItemRef} (${employee.activityState})`;
  ctx.fillText(statusText, 58, 122);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAnisotropy);
  return tex;
}

function createDepartmentLabelTexture(
  dept: SpatialDepartmentZone,
  employeeCount: number,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 136;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawRoundedRect(ctx, 14, 14, 484, 108, 24);
  ctx.fillStyle = 'rgba(255, 252, 247, 0.94)';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = dept.hex;
  ctx.stroke();

  ctx.fillStyle = '#0F172A';
  ctx.font = '700 38px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textBaseline = 'top';
  ctx.fillText(dept.name, 40, 28);

  ctx.fillStyle = dept.hex;
  ctx.font = '600 24px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(`${employeeCount} Active Colleagues`, 40, 78);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAnisotropy);
  return tex;
}

function computeEmployeeWorldPosition(
  dept: SpatialDepartmentZone,
  slotIndex: number,
  totalInDept: number
): { x: number; z: number; facingAngle: number } {
  const deptX = Math.cos(dept.angleRad) * dept.radius;
  const deptZ = Math.sin(dept.angleRad) * dept.radius;
  const spread = totalInDept === 3 ? 0.88 : 0.72;
  const centeredIdx = slotIndex - (totalInDept - 1) / 2;
  const tangentAngle = dept.angleRad + Math.PI / 2;
  const radialOffset = totalInDept === 3 && slotIndex === 1 ? 0.55 : -0.15;

  const x =
    deptX +
    Math.cos(tangentAngle) * centeredIdx * spread * 1.45 +
    Math.cos(dept.angleRad) * radialOffset;
  const z =
    deptZ +
    Math.sin(tangentAngle) * centeredIdx * spread * 1.45 +
    Math.sin(dept.angleRad) * radialOffset;

  const facingAngle = Math.atan2(-x, -z);
  return { x, z, facingAngle };
}

interface Workspace3DSceneProps {
  activeModuleKind: ModuleKind;
  activeThreadDepartment?: Department;
  userProfile: UserProfile;
  onUpdateUserStatus?: (
    status: UserPresenceStatus,
    currentActivity?: UserActivityContext
  ) => void;
  onUpdateUserDepartment?: (dept: Department) => void;
  onJumpToModule: (threadId: string, mode?: 'conversation' | 'workbench') => void;
  onAskRovo?: (prompt: string) => void;
  onClose3D: () => void;
}

export function Workspace3DScene({
  activeModuleKind,
  activeThreadDepartment,
  userProfile,
  onUpdateUserStatus,
  onUpdateUserDepartment,
  onJumpToModule,
  onAskRovo,
  onClose3D,
}: Workspace3DSceneProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [focusTarget, setFocusTarget] = useState<FocusTarget>(() => {
    const matched = SPATIAL_NODES.find((n) => n.id === activeModuleKind);
    return matched ? { kind: 'module', id: matched.id } : { kind: 'all' };
  });
  const [dockTab, setDockTab] = useState<DockTab>('people');
  const [productFilter, setProductFilter] = useState<SpatialProductKind | 'All'>('All');
  const [highlightedDepartmentId, setHighlightedDepartmentId] = useState<string | null>(
    null
  );
  const [manualLightingDeptId, setManualLightingDeptId] = useState<string | null>(null);
  const [ambientOffset, setAmbientOffset] = useState(0);
  const [shadowSoftnessOffset, setShadowSoftnessOffset] = useState(0);
  const [legendExpanded, setLegendExpanded] = useState(true);
  const [heatmapEnabled, setHeatmapEnabled] = useState(false);
  const [taskTooltipsVisible, setTaskTooltipsVisible] = useState(false);
  const [tooltipCycleKey, setTooltipCycleKey] = useState(0);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [soundscapeEnabled, setSoundscapeEnabled] = useState(true);
  const [entranceEpoch, setEntranceEpoch] = useState(1);
  const [entranceBanner, setEntranceBanner] = useState<{
    id: number;
    reason: 'joined' | 'moved';
    departmentName: string;
  } | null>({
    id: 1,
    reason: 'joined',
    departmentName: userProfile.department,
  });

  const focusTargetRef = useRef<FocusTarget>(focusTarget);
  const productFilterRef = useRef<SpatialProductKind | 'All'>(productFilter);
  const highlightedDepartmentIdRef = useRef<string | null>(highlightedDepartmentId);
  const heatmapEnabledRef = useRef<boolean>(heatmapEnabled);
  const tooltipIdsRef = useRef<string[]>([]);
  const tooltipRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const projectTooltipsNowRef = useRef<(() => void) | null>(null);
  const userProfileRef = useRef<UserProfile>(userProfile);
  const prevUserDeptRef = useRef<Department>(userProfile.department);
  const soundEngineRef = useRef<SpatialSoundscapeEngine | null>(null);
  const soundscapeEnabledRef = useRef(soundscapeEnabled);
  const repositionUserToDeptRef = useRef<((profile: UserProfile, replayEntrance: boolean) => void) | null>(null);
  const heatmapHandleRef = useRef<{
    floorMat: THREE.MeshBasicMaterial;
    maxAnisotropy: number;
    currentTex: THREE.CanvasTexture;
    deptHeatMeshes: Map<
      string,
      {
        plumeMat: THREE.MeshBasicMaterial;
        plumeMesh: THREE.Mesh;
        ringMat: THREE.MeshBasicMaterial;
        ringMesh: THREE.Mesh;
        heatScore: number;
      }
    >;
  } | null>(null);
  const userLabelHandleRef = useRef<{
    material: THREE.SpriteMaterial;
    data: SpatialEmployeeActivity;
    maxAnisotropy: number;
    currentTex: THREE.CanvasTexture;
  } | null>(null);
  const transitionActiveRef = useRef(true);

  const userSpatialZoneId = useMemo(
    () => mapDepartmentToSpatialZoneId(userProfile.department),
    [userProfile.department]
  );

  const resolvedSpatialEmployees = useMemo(() => {
    const targetZone =
      SPATIAL_DEPARTMENTS.find((d) => d.id === userSpatialZoneId) ??
      SPATIAL_DEPARTMENTS[0];
    return SPATIAL_EMPLOYEES.map((emp) => {
      if (emp.id !== 'emp-aarav') return emp;
      const peersCount = SPATIAL_EMPLOYEES.filter(
        (p) => p.id !== 'emp-aarav' && p.departmentId === targetZone.id
      ).length;
      return {
        ...emp,
        name: userProfile.name,
        initials: userProfile.initials,
        role: userProfile.role,
        departmentId: targetZone.id,
        departmentName: userProfile.department,
        threadId: targetZone.threadId,
        product: userProfile.activeProduct ?? emp.product,
        slotIndex: peersCount,
      };
    });
  }, [userProfile, userSpatialZoneId]);

  const departmentHeatMetrics = useMemo(
    () => computeDepartmentHeatmapMetrics(userProfile),
    [userProfile]
  );

  const dynamicLighting: DynamicWorkspaceLightingState = useMemo(() => {
    const activeDepartmentId = resolveActiveLightingDepartmentId({
      manualDepartmentId: manualLightingDeptId,
      highlightedDepartmentId,
      focusedDepartmentId:
        focusTarget.kind === 'department' ? focusTarget.id : null,
      focusedEmployeeId:
        focusTarget.kind === 'employee' ? focusTarget.id : null,
      activeThreadDepartment,
      userProfile,
    });
    return computeDynamicWorkspaceLighting({
      activeDepartmentId,
      metrics: departmentHeatMetrics,
      userProfile,
      ambientOffset,
      shadowSoftnessOffset,
    });
  }, [
    manualLightingDeptId,
    highlightedDepartmentId,
    focusTarget,
    activeThreadDepartment,
    userProfile,
    departmentHeatMetrics,
    ambientOffset,
    shadowSoftnessOffset,
  ]);

  const lightingTargetRef = useRef<DynamicWorkspaceLightingState>(dynamicLighting);

  useEffect(() => {
    lightingTargetRef.current = dynamicLighting;
  }, [dynamicLighting]);

  useEffect(() => {
    heatmapEnabledRef.current = heatmapEnabled;
  }, [heatmapEnabled]);

  useEffect(() => {
    soundscapeEnabledRef.current = soundscapeEnabled;
  }, [soundscapeEnabled]);

  useEffect(() => {
    const engine = new SpatialSoundscapeEngine();
    soundEngineRef.current = engine;
    return () => {
      engine.dispose();
      soundEngineRef.current = null;
    };
  }, []);

  useEffect(() => {
    focusTargetRef.current = focusTarget;
    transitionActiveRef.current = true;
  }, [focusTarget]);

  useEffect(() => {
    productFilterRef.current = productFilter;
  }, [productFilter]);

  useEffect(() => {
    highlightedDepartmentIdRef.current = highlightedDepartmentId;
  }, [highlightedDepartmentId]);

  const activeTooltipEmployees = useMemo(() => {
    if (!highlightedDepartmentId || !taskTooltipsVisible) return [];
    return resolvedSpatialEmployees.filter(
      (e) => e.departmentId === highlightedDepartmentId
    );
  }, [highlightedDepartmentId, taskTooltipsVisible, resolvedSpatialEmployees]);

  useEffect(() => {
    if (!entranceBanner) return;
    const timer = window.setTimeout(() => {
      setEntranceBanner(null);
    }, 3600);
    return () => {
      window.clearTimeout(timer);
    };
  }, [entranceBanner]);

  useEffect(() => {
    tooltipIdsRef.current = activeTooltipEmployees.map((e) => e.id);
    if (activeTooltipEmployees.length > 0) {
      projectTooltipsNowRef.current?.();
    }
  }, [activeTooltipEmployees]);

  useEffect(() => {
    if (!highlightedDepartmentId || !taskTooltipsVisible) return;
    const timer = window.setTimeout(() => {
      setTaskTooltipsVisible(false);
    }, TOOLTIP_DISPLAY_DURATION_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [highlightedDepartmentId, taskTooltipsVisible, tooltipCycleKey]);

  useEffect(() => {
    userProfileRef.current = userProfile;
    const deptChanged = prevUserDeptRef.current !== userProfile.department;
    if (deptChanged) {
      prevUserDeptRef.current = userProfile.department;
      setEntranceEpoch((epoch) => {
        const nextEpoch = epoch + 1;
        setEntranceBanner({
          id: nextEpoch,
          reason: 'moved',
          departmentName: userProfile.department,
        });
        return nextEpoch;
      });
      setFocusTarget({ kind: 'employee', id: 'emp-aarav' });
      transitionActiveRef.current = true;
      soundEngineRef.current?.playInteractionClick('jump');
    }

    repositionUserToDeptRef.current?.(userProfile, deptChanged);

    const handle = userLabelHandleRef.current;
    if (handle) {
      const targetZoneId = mapDepartmentToSpatialZoneId(userProfile.department);
      const updatedData: SpatialEmployeeActivity = {
        ...handle.data,
        name: userProfile.name,
        initials: userProfile.initials,
        role: userProfile.role,
        departmentId: targetZoneId,
        departmentName: userProfile.department,
        product: userProfile.activeProduct ?? handle.data.product,
      };
      handle.data = updatedData;
      const animState = mapUserProfileToAvatarAnimation(userProfile);
      const nextTex = createEmployeeLabelTexture(updatedData, handle.maxAnisotropy, {
        statusLabel: userProfile.status,
        animState,
        activeProduct: userProfile.activeProduct,
      });
      const prevTex = handle.currentTex;
      handle.material.map = nextTex;
      handle.material.needsUpdate = true;
      handle.currentTex = nextTex;
      if (prevTex && prevTex !== nextTex) {
        prevTex.dispose();
      }
    }

    const heatHandle = heatmapHandleRef.current;
    if (heatHandle) {
      const nextMetrics = computeDepartmentHeatmapMetrics(userProfile);
      const nextHeatTex = createDepartmentHeatmapTexture(
        nextMetrics,
        userProfile,
        heatHandle.maxAnisotropy
      );
      const prevHeatTex = heatHandle.currentTex;
      heatHandle.floorMat.map = nextHeatTex;
      heatHandle.floorMat.needsUpdate = true;
      heatHandle.currentTex = nextHeatTex;
      if (prevHeatTex && prevHeatTex !== nextHeatTex) {
        prevHeatTex.dispose();
      }
      for (const m of nextMetrics) {
        const entry = heatHandle.deptHeatMeshes.get(m.departmentId);
        if (entry) {
          entry.heatScore = m.heatScore;
          entry.plumeMat.color.set(m.thermalHex);
          entry.ringMat.color.set(m.thermalHex);
        }
      }
    }
  }, [userProfile]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setContextLost(true);
      return;
    }

    const width = Math.max(320, container.clientWidth);
    const height = Math.max(240, container.clientHeight);
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFShadowMap;

    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xeadbc7);
    scene.fog = new THREE.FogExp2(0xeadbc7, 0.012);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;
    scene.environmentIntensity = 0.72;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 140);
    camera.position.set(0, 4.6, 11.4);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.25, -0.3);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 2.4;
    controls.maxDistance = 17.5;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.minPolarAngle = 0.2;

    const onControlsStart = () => {
      transitionActiveRef.current = false;
    };
    controls.addEventListener('start', onControlsStart);

    // Sunlit Warm Architectural Studio Lighting Rig (dynamically controlled by active department & org activity)
    const initLight = lightingTargetRef.current;
    const hemiLight = new THREE.HemisphereLight(
      initLight.hemiSkyHex,
      initLight.hemiGroundHex,
      initLight.ambientIntensity
    );
    scene.add(hemiLight);

    const sunKeyLight = new THREE.DirectionalLight(
      initLight.keyColorHex,
      initLight.keyLightIntensity
    );
    sunKeyLight.position.set(-7.5, 11.5, 8.5);
    sunKeyLight.castShadow = !isSoftwareGl;
    sunKeyLight.shadow.mapSize.set(1024, 1024);
    sunKeyLight.shadow.camera.near = 1;
    sunKeyLight.shadow.camera.far = 36;
    sunKeyLight.shadow.camera.left = -12;
    sunKeyLight.shadow.camera.right = 12;
    sunKeyLight.shadow.camera.top = 12;
    sunKeyLight.shadow.camera.bottom = -12;
    sunKeyLight.shadow.radius = initLight.shadowRadius;
    sunKeyLight.shadow.bias = -0.0004;
    sunKeyLight.shadow.normalBias = 0.02;
    scene.add(sunKeyLight);

    const fillLight = new THREE.DirectionalLight(
      initLight.fillColorHex,
      initLight.fillLightIntensity
    );
    fillLight.position.set(9, 6, 6);
    scene.add(fillLight);

    const lampGlowLight = new THREE.PointLight(0xffdfb0, initLight.lampIntensity, 8, 1.5);
    lampGlowLight.position.set(-2.0, 1.5, -0.1);
    scene.add(lampGlowLight);

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const disposables: Array<{ dispose: () => void }> = [envTexture];

    // 1. Warm Sunlit Architectural Room Surrounding Us
    const { map: oakWoodMap, roughnessMap: oakWoodRoughMap } =
      createWarmOakWoodTextures(maxAnisotropy);
    const oakMat = new THREE.MeshStandardMaterial({
      map: oakWoodMap,
      roughnessMap: oakWoodRoughMap,
      roughness: 0.62,
      metalness: 0.04,
    });
    const darkOakTrimMat = new THREE.MeshStandardMaterial({
      color: 0x8f663a,
      roughness: 0.68,
      metalness: 0.05,
    });
    const studioFloorGeo = new THREE.PlaneGeometry(36, 36);
    const studioFloorMesh = new THREE.Mesh(studioFloorGeo, oakMat);
    studioFloorMesh.rotation.x = -Math.PI / 2;
    studioFloorMesh.position.y = 0;
    studioFloorMesh.receiveShadow = true;
    scene.add(studioFloorMesh);
    disposables.push(oakWoodMap, oakWoodRoughMap, oakMat, darkOakTrimMat, studioFloorGeo);

    // Cream Plaster Surrounding Room Walls (Back, Left, Right, Back-Behind)
    const wallPlasterTex = createSunlitPlasterWallTexture(maxAnisotropy);
    const wallMat = new THREE.MeshStandardMaterial({
      map: wallPlasterTex,
      roughness: 0.92,
      metalness: 0.0,
    });
    const wallSideMat = new THREE.MeshStandardMaterial({
      color: 0xe6d6c1,
      roughness: 0.92,
      metalness: 0.0,
    });
    const baseboardMat = new THREE.MeshStandardMaterial({
      color: 0xf4ecdf,
      roughness: 0.65,
      metalness: 0.02,
    });
    const wallGeo = new THREE.PlaneGeometry(36, 16);
    const baseboardGeo = new THREE.BoxGeometry(36, 0.36, 0.14);

    // Back sunlit plaster wall
    const backWall = new THREE.Mesh(wallGeo, wallMat);
    backWall.position.set(0, 8, -11.5);
    backWall.receiveShadow = true;
    scene.add(backWall);

    const backBaseboard = new THREE.Mesh(baseboardGeo, baseboardMat);
    backBaseboard.position.set(0, 0.18, -11.42);
    scene.add(backBaseboard);

    // Left wall (window wall glow)
    const leftWall = new THREE.Mesh(wallGeo, wallSideMat);
    leftWall.rotation.y = Math.PI / 2;
    leftWall.position.set(-14.5, 8, 0);
    scene.add(leftWall);

    // Right wall
    const rightWall = new THREE.Mesh(wallGeo, wallSideMat);
    rightWall.rotation.y = -Math.PI / 2;
    rightWall.position.set(14.5, 8, 0);
    scene.add(rightWall);

    // Subtle rear wall behind camera for complete 360 room immersion
    const rearWall = new THREE.Mesh(wallGeo, wallSideMat);
    rearWall.rotation.y = Math.PI;
    rearWall.position.set(0, 8, 18.5);
    scene.add(rearWall);

    // Floating oak architectural studio shelf on back-left wall
    const shelfGeo = new THREE.BoxGeometry(4.2, 0.12, 0.72);
    const shelfMesh = new THREE.Mesh(shelfGeo, darkOakTrimMat);
    shelfMesh.position.set(-4.2, 3.65, -11.12);
    shelfMesh.castShadow = true;
    scene.add(shelfMesh);

    disposables.push(
      wallPlasterTex,
      wallMat,
      wallSideMat,
      baseboardMat,
      wallGeo,
      baseboardGeo,
      shelfGeo
    );

    // Contact Shadow & Brushed Aluminum Material Helpers
    const shadowTex = createContactShadowTexture();
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.78,
    });
    const brushedRoughTex = createBrushedMetalRoughnessTexture();
    const brushedAlumMat = new THREE.MeshStandardMaterial({
      color: 0xd5d8dd,
      roughness: 0.28,
      roughnessMap: brushedRoughTex,
      metalness: 0.86,
    });
    const graphiteMat = new THREE.MeshStandardMaterial({
      color: 0x262930,
      roughness: 0.52,
      metalness: 0.45,
    });
    const matteWhiteMat = new THREE.MeshStandardMaterial({
      color: 0xf7f3eb,
      roughness: 0.58,
      metalness: 0.04,
    });
    const plushFeltBump = createPlushFeltBumpTexture();
    disposables.push(
      shadowTex,
      shadowMat,
      brushedRoughTex,
      brushedAlumMat,
      graphiteMat,
      matteWhiteMat,
      plushFeltBump
    );

    // 2. Department Activity Heatmap Ground Overlay (warm amber/sky/coral on oak floor)
    const initialHeatMetrics = computeDepartmentHeatmapMetrics(userProfileRef.current);
    const initialHeatTex = createDepartmentHeatmapTexture(
      initialHeatMetrics,
      userProfileRef.current,
      maxAnisotropy
    );
    const heatmapFloorGeo = new THREE.PlaneGeometry(
      HEATMAP_WORLD_SPAN,
      HEATMAP_WORLD_SPAN
    );
    const heatmapFloorMat = new THREE.MeshBasicMaterial({
      map: initialHeatTex,
      transparent: true,
      opacity: heatmapEnabledRef.current ? 0.82 : 0,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    const heatmapFloorMesh = new THREE.Mesh(heatmapFloorGeo, heatmapFloorMat);
    heatmapFloorMesh.rotation.x = -Math.PI / 2;
    heatmapFloorMesh.position.y = 0.015;
    heatmapFloorMesh.visible = heatmapEnabledRef.current;
    scene.add(heatmapFloorMesh);
    disposables.push(heatmapFloorGeo, heatmapFloorMat);

    const deptHeatPlumeGeo = new THREE.CylinderGeometry(1.9, 2.35, 1.0, 24, 1, true);
    const deptHeatRingGeo = new THREE.RingGeometry(1.35, 2.5, 32);
    disposables.push(deptHeatPlumeGeo, deptHeatRingGeo);

    const deptHeatMeshes = new Map<
      string,
      {
        plumeMat: THREE.MeshBasicMaterial;
        plumeMesh: THREE.Mesh;
        ringMat: THREE.MeshBasicMaterial;
        ringMesh: THREE.Mesh;
        heatScore: number;
      }
    >();

    for (const m of initialHeatMetrics) {
      const dx = Math.cos(m.angleRad) * m.radius;
      const dz = Math.sin(m.angleRad) * m.radius;

      const plumeMat = new THREE.MeshBasicMaterial({
        color: m.thermalHex,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const plumeMesh = new THREE.Mesh(deptHeatPlumeGeo, plumeMat);
      plumeMesh.position.set(dx, 0.5, dz);
      scene.add(plumeMesh);

      const ringMat = new THREE.MeshBasicMaterial({
        color: m.thermalHex,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ringMesh = new THREE.Mesh(deptHeatRingGeo, ringMat);
      ringMesh.rotation.x = -Math.PI / 2;
      ringMesh.position.set(dx, 0.025, dz);
      scene.add(ringMesh);

      deptHeatMeshes.set(m.departmentId, {
        plumeMat,
        plumeMesh,
        ringMat,
        ringMesh,
        heatScore: m.heatScore,
      });
      disposables.push(plumeMat, ringMat);
    }

    heatmapHandleRef.current = {
      floorMat: heatmapFloorMat,
      maxAnisotropy,
      currentTex: initialHeatTex,
      deptHeatMeshes,
    };

    // 3. HERO FOCAL DIORAMA (Image 1 Centerpiece: MacBook Pro, Lamp, Mug, Books, Wire Memo Grid, 4 Plush Buddies)
    const studioDioramaGroup = new THREE.Group();
    scene.add(studioDioramaGroup);

    // Subtle oak studio desk mat beneath laptop centerpiece
    const deskPadGeo = new THREE.BoxGeometry(5.8, 0.03, 3.0);
    const deskPadMat = new THREE.MeshStandardMaterial({
      color: 0xd9c2a3,
      roughness: 0.85,
      metalness: 0.02,
    });
    const deskPad = new THREE.Mesh(deskPadGeo, deskPadMat);
    deskPad.position.set(0, 0.015, -0.15);
    deskPad.receiveShadow = true;
    studioDioramaGroup.add(deskPad);
    disposables.push(deskPadGeo, deskPadMat);

    // Centerpiece Brushed-Aluminum MacBook Pro
    const laptopGroup = new THREE.Group();
    laptopGroup.position.set(0, 0.03, 0.05);
    studioDioramaGroup.add(laptopGroup);

    const deckGeo = new THREE.BoxGeometry(2.55, 0.06, 1.72);
    const deckMesh = new THREE.Mesh(deckGeo, brushedAlumMat);
    deckMesh.position.set(0, 0.03, 0.15);
    deckMesh.castShadow = true;
    deckMesh.receiveShadow = true;
    laptopGroup.add(deckMesh);

    const kbWellGeo = new THREE.BoxGeometry(2.15, 0.015, 0.82);
    const kbWellMesh = new THREE.Mesh(kbWellGeo, graphiteMat);
    kbWellMesh.position.set(0, 0.062, -0.15);
    laptopGroup.add(kbWellMesh);

    const trackpadGeo = new THREE.BoxGeometry(0.86, 0.008, 0.56);
    const trackpadMat = new THREE.MeshStandardMaterial({
      color: 0xc2c6ce,
      roughness: 0.22,
      metalness: 0.72,
    });
    const trackpadMesh = new THREE.Mesh(trackpadGeo, trackpadMat);
    trackpadMesh.position.set(0, 0.064, 0.62);
    laptopGroup.add(trackpadMesh);

    // Tilted Retina Lid + Workflow Screen Texture
    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, 0.06, -0.71);
    lidPivot.rotation.x = -0.14;
    laptopGroup.add(lidPivot);

    const lidFrameGeo = new THREE.BoxGeometry(2.56, 1.66, 0.045);
    const lidFrameMesh = new THREE.Mesh(lidFrameGeo, brushedAlumMat);
    lidFrameMesh.position.set(0, 0.83, 0);
    lidFrameMesh.castShadow = true;
    lidPivot.add(lidFrameMesh);

    const bezelGeo = new THREE.PlaneGeometry(2.46, 1.56);
    const bezelMesh = new THREE.Mesh(bezelGeo, graphiteMat);
    bezelMesh.position.set(0, 0.83, 0.024);
    lidPivot.add(bezelMesh);

    const workflowTex = createLaptopWorkflowScreenTexture(maxAnisotropy);
    const screenPlaneGeo = new THREE.PlaneGeometry(2.36, 1.46);
    const screenDisplayMat = new THREE.MeshStandardMaterial({
      map: workflowTex,
      emissiveMap: workflowTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.28,
      roughness: 0.16,
      metalness: 0.04,
    });
    const screenDisplayMesh = new THREE.Mesh(screenPlaneGeo, screenDisplayMat);
    screenDisplayMesh.position.set(0, 0.83, 0.026);
    lidPivot.add(screenDisplayMesh);

    disposables.push(
      deckGeo,
      kbWellGeo,
      trackpadGeo,
      trackpadMat,
      lidFrameGeo,
      bezelGeo,
      workflowTex,
      screenPlaneGeo,
      screenDisplayMat
    );

    // Articulated Cream Desk Lamp (Left of Laptop)
    const lampGroup = new THREE.Group();
    lampGroup.position.set(-2.15, 0.03, -0.35);
    lampGroup.rotation.y = 0.48;
    studioDioramaGroup.add(lampGroup);

    const lampColorMat = new THREE.MeshStandardMaterial({
      color: 0xdccbb4,
      roughness: 0.45,
      metalness: 0.15,
    });
    const lampBrassMat = new THREE.MeshStandardMaterial({
      color: 0xcba15a,
      roughness: 0.28,
      metalness: 0.78,
    });
    const lampBulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff3d1,
      emissive: 0xffe29a,
      emissiveIntensity: 1.85,
      roughness: 0.15,
    });
    const lampBaseGeo = new THREE.CylinderGeometry(0.32, 0.36, 0.07, 28);
    const lampArm1Geo = new THREE.CylinderGeometry(0.032, 0.032, 1.05, 16);
    const lampArm2Geo = new THREE.CylinderGeometry(0.028, 0.028, 0.88, 16);
    const lampShadeGeo = new THREE.ConeGeometry(0.3, 0.44, 28, 1, true);
    const lampBulbGeo = new THREE.SphereGeometry(0.11, 16, 16);

    const lampBase = new THREE.Mesh(lampBaseGeo, lampColorMat);
    lampBase.position.y = 0.035;
    lampBase.castShadow = true;
    const lampArm1 = new THREE.Mesh(lampArm1Geo, lampColorMat);
    lampArm1.position.set(-0.14, 0.52, 0);
    lampArm1.rotation.z = 0.32;
    lampArm1.castShadow = true;
    const lampArm2 = new THREE.Mesh(lampArm2Geo, lampColorMat);
    lampArm2.position.set(0.12, 1.24, 0);
    lampArm2.rotation.z = -0.62;
    lampArm2.castShadow = true;
    const lampShade = new THREE.Mesh(
      lampShadeGeo,
      new THREE.MeshStandardMaterial({
        color: 0xdccbb4,
        roughness: 0.42,
        side: THREE.DoubleSide,
      })
    );
    lampShade.position.set(0.45, 1.38, 0);
    lampShade.rotation.z = 0.65;
    lampShade.castShadow = true;
    const lampBulb = new THREE.Mesh(lampBulbGeo, lampBulbMat);
    lampBulb.position.set(0.5, 1.32, 0);
    lampGroup.add(lampBase, lampArm1, lampArm2, lampShade, lampBulb);
    disposables.push(
      lampColorMat,
      lampBrassMat,
      lampBulbMat,
      lampBaseGeo,
      lampArm1Geo,
      lampArm2Geo,
      lampShadeGeo,
      lampBulbGeo
    );

    // Stacked Colorful Hardcover Books (Bottom-Left Foreground)
    const bookGroup = new THREE.Group();
    bookGroup.position.set(-2.62, 0.03, 0.48);
    bookGroup.rotation.y = 0.22;
    studioDioramaGroup.add(bookGroup);

    const bookColors = [0x4c9a59, 0xdd6b3b, 0x5c80b4];
    const bookCoverGeo = new THREE.BoxGeometry(0.78, 0.11, 0.62);
    const bookPagesGeo = new THREE.BoxGeometry(0.73, 0.085, 0.57);
    bookColors.forEach((bCol, bIdx) => {
      const bMat = new THREE.MeshStandardMaterial({ color: bCol, roughness: 0.68 });
      const bMesh = new THREE.Mesh(bookCoverGeo, bMat);
      bMesh.position.set(bIdx * 0.02, 0.055 + bIdx * 0.115, -bIdx * 0.015);
      bMesh.castShadow = true;
      const pMesh = new THREE.Mesh(bookPagesGeo, matteWhiteMat);
      pMesh.position.set(bIdx * 0.02 + 0.02, 0.055 + bIdx * 0.115, -bIdx * 0.015 + 0.02);
      bookGroup.add(bMesh, pMesh);
      disposables.push(bMat);
    });
    disposables.push(bookCoverGeo, bookPagesGeo);

    // Ceramic Espresso Mug (Near Lamp & Laptop Left)
    const mugGroup = new THREE.Group();
    mugGroup.position.set(-1.58, 0.03, 0.36);
    studioDioramaGroup.add(mugGroup);
    const mugProfile = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.16, 0),
      new THREE.Vector2(0.19, 0.18),
      new THREE.Vector2(0.19, 0.36),
      new THREE.Vector2(0.165, 0.36),
      new THREE.Vector2(0.165, 0.04),
      new THREE.Vector2(0, 0.04),
    ];
    const mugBodyGeo = new THREE.LatheGeometry(mugProfile, 24);
    const mugHandleGeo = new THREE.TorusGeometry(0.095, 0.022, 10, 20, Math.PI);
    const coffeeGeo = new THREE.CircleGeometry(0.162, 20);
    const coffeeMat = new THREE.MeshStandardMaterial({ color: 0x3b2416, roughness: 0.2 });

    const mugBody = new THREE.Mesh(mugBodyGeo, matteWhiteMat);
    mugBody.castShadow = true;
    const mugHandle = new THREE.Mesh(mugHandleGeo, matteWhiteMat);
    mugHandle.position.set(-0.18, 0.19, 0);
    mugHandle.rotation.z = Math.PI / 2;
    const coffeeTop = new THREE.Mesh(coffeeGeo, coffeeMat);
    coffeeTop.rotation.x = -Math.PI / 2;
    coffeeTop.position.y = 0.29;
    mugGroup.add(mugBody, mugHandle, coffeeTop);
    disposables.push(mugBodyGeo, mugHandleGeo, coffeeGeo, coffeeMat);

    // Back-Wall Metallic Wire Memo Grid + Sticky Notes + Analytics Printouts (Image 1)
    const wireRackGroup = new THREE.Group();
    wireRackGroup.position.set(1.05, 2.55, -2.15);
    studioDioramaGroup.add(wireRackGroup);

    const wireMat = new THREE.MeshStandardMaterial({
      color: 0x3f434a,
      roughness: 0.38,
      metalness: 0.72,
    });
    const rackW = 2.9;
    const rackH = 1.95;
    const hWireGeo = new THREE.CylinderGeometry(0.012, 0.012, rackW, 8);
    const vWireGeo = new THREE.CylinderGeometry(0.012, 0.012, rackH, 8);

    for (let r = 0; r <= 5; r += 1) {
      const wBar = new THREE.Mesh(hWireGeo, wireMat);
      wBar.rotation.z = Math.PI / 2;
      wBar.position.y = -rackH / 2 + (r / 5) * rackH;
      wireRackGroup.add(wBar);
    }
    for (let c = 0; c <= 7; c += 1) {
      const vBar = new THREE.Mesh(vWireGeo, wireMat);
      vBar.position.x = -rackW / 2 + (c / 7) * rackW;
      wireRackGroup.add(vBar);
    }

    const stickySpecs: Array<{
      x: number;
      y: number;
      rot: number;
      bg: string;
      doodle: 'face' | 'onion' | 'graph' | 'lines';
    }> = [
      { x: -0.9, y: 0.42, rot: 0.04, bg: '#E7E48E', doodle: 'face' },
      { x: -0.32, y: 0.45, rot: -0.05, bg: '#B4D67B', doodle: 'onion' },
      { x: -0.88, y: -0.18, rot: -0.04, bg: '#9DC5E8', doodle: 'graph' },
      { x: -0.34, y: -0.16, rot: 0.05, bg: '#EEA8B8', doodle: 'lines' },
    ];
    const stickyGeo = new THREE.PlaneGeometry(0.42, 0.42);
    stickySpecs.forEach((st) => {
      const stTex = createStickyNoteTexture(st.bg, st.doodle);
      const stMat = new THREE.MeshStandardMaterial({
        map: stTex,
        roughness: 0.85,
        side: THREE.DoubleSide,
      });
      const stMesh = new THREE.Mesh(stickyGeo, stMat);
      stMesh.position.set(st.x, st.y, 0.022);
      stMesh.rotation.z = st.rot;
      wireRackGroup.add(stMesh);
      disposables.push(stTex, stMat);
    });

    const chartPaperGeo = new THREE.PlaneGeometry(0.46, 0.56);
    const barChartTex = createMemoChartTexture('bars');
    const areaChartTex = createMemoChartTexture('area');
    const barPaperMat = new THREE.MeshStandardMaterial({
      map: barChartTex,
      roughness: 0.78,
      side: THREE.DoubleSide,
    });
    const areaPaperMat = new THREE.MeshStandardMaterial({
      map: areaChartTex,
      roughness: 0.78,
      side: THREE.DoubleSide,
    });
    const barPaper = new THREE.Mesh(chartPaperGeo, barPaperMat);
    barPaper.position.set(0.66, 0.36, 0.024);
    barPaper.rotation.z = 0.06;
    const areaPaper = new THREE.Mesh(chartPaperGeo, areaPaperMat);
    areaPaper.position.set(1.02, 0.25, 0.032);
    areaPaper.rotation.z = -0.08;
    wireRackGroup.add(barPaper, areaPaper);

    const brassRingGeo = new THREE.TorusGeometry(0.14, 0.014, 8, 24);
    const ring1 = new THREE.Mesh(brassRingGeo, lampBrassMat);
    ring1.position.set(0.2, 0.38, 0.025);
    const ring2 = new THREE.Mesh(brassRingGeo, lampBrassMat);
    ring2.position.set(-1.12, -0.35, 0.025);
    wireRackGroup.add(ring1, ring2);

    disposables.push(
      wireMat,
      hWireGeo,
      vWireGeo,
      stickyGeo,
      chartPaperGeo,
      barChartTex,
      areaChartTex,
      barPaperMat,
      areaPaperMat,
      brassRingGeo
    );

    // 4 Signature Tactile Fuzzy/Plush Companions from Image 1
    const makePlushMat = (hex: number) => {
      const m = new THREE.MeshPhysicalMaterial({
        color: hex,
        roughness: 0.92,
        roughnessMap: plushFeltBump,
        bumpMap: plushFeltBump,
        bumpScale: 0.012,
        sheen: 0.85,
        sheenRoughness: 0.7,
        sheenColor: new THREE.Color(0xffffff),
      });
      disposables.push(m);
      return m;
    };

    const eyeBlackMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3 });
    const antennaWireGeo = new THREE.TorusGeometry(0.06, 0.011, 8, 16, Math.PI * 1.45);
    const plushSphereGeo = new THREE.SphereGeometry(0.24, 20, 16);
    const plushPawGeo = new THREE.SphereGeometry(0.08, 12, 12);
    const miniEyeGeo = new THREE.SphereGeometry(0.02, 10, 10);
    disposables.push(eyeBlackMat, antennaWireGeo, plushSphereGeo, plushPawGeo, miniEyeGeo);

    // Companion A: Sky-Blue Cloud Buddy floating upper-left reading a book
    const cloudBuddyGroup = new THREE.Group();
    cloudBuddyGroup.position.set(-1.58, 1.92, -0.38);
    const bluePlushMat = makePlushMat(0x8ec3ec);
    const puffOffsets = [
      [0, 0, 0, 1.1],
      [-0.22, 0.06, 0, 0.82],
      [0.22, 0.06, 0, 0.82],
      [-0.14, -0.18, 0, 0.78],
      [0.14, -0.18, 0, 0.78],
      [0, 0.22, 0, 0.76],
    ];
    puffOffsets.forEach(([px, py, pz, s]) => {
      const puff = new THREE.Mesh(plushSphereGeo, bluePlushMat);
      puff.position.set(px, py, pz);
      puff.scale.setScalar(s);
      puff.castShadow = true;
      cloudBuddyGroup.add(puff);
    });
    const cLegGeo = new THREE.CapsuleGeometry(0.065, 0.1, 6, 10);
    const cLegL = new THREE.Mesh(cLegGeo, bluePlushMat);
    cLegL.position.set(-0.1, -0.4, 0.02);
    const cLegR = new THREE.Mesh(cLegGeo, bluePlushMat);
    cLegR.position.set(0.1, -0.4, 0.02);
    const cBookCoverGeo = new THREE.BoxGeometry(0.32, 0.24, 0.06);
    const cBookMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.65 });
    const cBook = new THREE.Mesh(cBookCoverGeo, cBookMat);
    cBook.position.set(0.06, -0.08, 0.3);
    cBook.rotation.set(-0.35, -0.25, 0);
    const cAnt = new THREE.Mesh(antennaWireGeo, graphiteMat);
    cAnt.position.set(0.24, 0.28, 0);
    cloudBuddyGroup.add(cLegL, cLegR, cBook, cAnt);
    studioDioramaGroup.add(cloudBuddyGroup);
    disposables.push(cLegGeo, cBookCoverGeo, cBookMat);

    // Companion B: Mint-Green Buddy peeking over top-right of MacBook screen
    const mintBuddyGroup = new THREE.Group();
    mintBuddyGroup.position.set(0.88, 1.56, -0.78);
    const mintPlushMat = makePlushMat(0x7cc85a);
    const mintBodyGeo = new THREE.CapsuleGeometry(0.24, 0.22, 12, 18);
    const mintBody = new THREE.Mesh(mintBodyGeo, mintPlushMat);
    mintBody.castShadow = true;
    const mintPawL = new THREE.Mesh(plushPawGeo, mintPlushMat);
    mintPawL.position.set(-0.26, -0.05, 0.14);
    const mintPawR = new THREE.Mesh(plushPawGeo, mintPlushMat);
    mintPawR.position.set(0.26, -0.05, 0.14);
    const mintEyeL = new THREE.Mesh(miniEyeGeo, eyeBlackMat);
    mintEyeL.position.set(-0.045, 0.11, 0.23);
    const mintEyeR = new THREE.Mesh(miniEyeGeo, eyeBlackMat);
    mintEyeR.position.set(0.045, 0.11, 0.23);
    const mintAnt = new THREE.Mesh(antennaWireGeo, graphiteMat);
    mintAnt.position.set(0, 0.4, 0);
    mintBuddyGroup.add(mintBody, mintPawL, mintPawR, mintEyeL, mintEyeR, mintAnt);
    studioDioramaGroup.add(mintBuddyGroup);
    disposables.push(mintBodyGeo);

    // Companion C: Mustard-Gold Buddy sitting on MacBook left palm-rest
    const goldBuddyGroup = new THREE.Group();
    goldBuddyGroup.position.set(-0.76, 0.27, 0.44);
    goldBuddyGroup.rotation.y = 0.35;
    const goldPlushMat = makePlushMat(0xebb232);
    const goldBodyGeo = new THREE.CapsuleGeometry(0.19, 0.2, 12, 18);
    const goldBody = new THREE.Mesh(goldBodyGeo, goldPlushMat);
    goldBody.castShadow = true;
    const goldArmPoint = new THREE.Mesh(cLegGeo, goldPlushMat);
    goldArmPoint.position.set(0.23, -0.02, 0.08);
    goldArmPoint.rotation.z = -1.1;
    const goldEyeL = new THREE.Mesh(miniEyeGeo, eyeBlackMat);
    goldEyeL.position.set(-0.038, 0.14, 0.185);
    const goldEyeR = new THREE.Mesh(miniEyeGeo, eyeBlackMat);
    goldEyeR.position.set(0.038, 0.14, 0.185);
    const goldAnt = new THREE.Mesh(antennaWireGeo, graphiteMat);
    goldAnt.position.set(-0.18, 0.24, 0);
    goldBuddyGroup.add(goldBody, goldArmPoint, goldEyeL, goldEyeR, goldAnt);
    studioDioramaGroup.add(goldBuddyGroup);
    disposables.push(goldBodyGeo);

    // Companion D: Bubblegum-Pink Buddy holding a crisp cream envelope
    const pinkBuddyGroup = new THREE.Group();
    pinkBuddyGroup.position.set(1.86, 0.38, 0.46);
    pinkBuddyGroup.rotation.y = -0.24;
    const pinkPlushMat = makePlushMat(0xee6ba1);
    const pinkLobes = [
      [0, 0.06, 0, 1.05],
      [-0.19, 0.22, 0, 0.68],
      [0.19, 0.22, 0, 0.68],
      [0, 0.29, 0, 0.68],
    ];
    pinkLobes.forEach(([px, py, pz, s]) => {
      const m = new THREE.Mesh(plushSphereGeo, pinkPlushMat);
      m.position.set(px, py, pz);
      m.scale.setScalar(s);
      m.castShadow = true;
      pinkBuddyGroup.add(m);
    });
    const pinkLegL = new THREE.Mesh(cLegGeo, pinkPlushMat);
    pinkLegL.position.set(-0.1, -0.24, 0);
    const pinkLegR = new THREE.Mesh(cLegGeo, pinkPlushMat);
    pinkLegR.position.set(0.1, -0.24, 0);
    const envGeo = new THREE.BoxGeometry(0.32, 0.21, 0.045);
    const envMesh = new THREE.Mesh(envGeo, matteWhiteMat);
    envMesh.position.set(0, -0.04, 0.26);
    const pinkEyeL = new THREE.Mesh(miniEyeGeo, eyeBlackMat);
    pinkEyeL.position.set(-0.042, 0.16, 0.25);
    const pinkEyeR = new THREE.Mesh(miniEyeGeo, eyeBlackMat);
    pinkEyeR.position.set(0.042, 0.16, 0.25);
    pinkBuddyGroup.add(pinkLegL, pinkLegR, envMesh, pinkEyeL, pinkEyeR);
    studioDioramaGroup.add(pinkBuddyGroup);
    disposables.push(envGeo);

    // 4. 6 Subtle Frosted Glass Module Satellites Orbiting Above the Studio Desk
    const nodeGroups = new Map<
      Exclude<SpatialNodeId, 'all'>,
      { group: THREE.Group; spec: SpatialNodeSpec; hitMesh: THREE.Mesh; ring: THREE.Mesh }
    >();
    const raycastTargets: THREE.Mesh[] = [];

    const satBodyGeo = new THREE.DodecahedronGeometry(0.21, 0);
    const satRingGeo = new THREE.TorusGeometry(0.32, 0.018, 12, 48);
    const satCapGeo = new THREE.CylinderGeometry(0.07, 0.12, 0.1, 16);
    const orbitTrackGeo = new THREE.TorusGeometry(1, 0.006, 8, 96);
    const orbitTrackMat = new THREE.MeshBasicMaterial({
      color: 0xb7966e,
      transparent: true,
      opacity: 0.22,
    });
    disposables.push(satBodyGeo, satRingGeo, satCapGeo, orbitTrackGeo, orbitTrackMat);

    SPATIAL_NODES.forEach((spec) => {
      const track = new THREE.Mesh(orbitTrackGeo, orbitTrackMat);
      track.scale.setScalar(spec.radius);
      track.rotation.x = Math.PI / 2;
      track.position.y = spec.height;
      scene.add(track);

      const satGroup = new THREE.Group();
      const bodyMat = new THREE.MeshPhysicalMaterial({
        color: spec.color,
        emissive: spec.color,
        emissiveIntensity: 0.14,
        roughness: 0.18,
        metalness: 0.15,
        clearcoat: 1.0,
      });
      const bodyMesh = new THREE.Mesh(satBodyGeo, bodyMat);
      bodyMesh.castShadow = true;
      bodyMesh.userData = { targetKind: 'module', nodeId: spec.id };

      const ringMesh = new THREE.Mesh(satRingGeo, brushedAlumMat);
      ringMesh.rotation.x = Math.PI / 3;

      const capMesh = new THREE.Mesh(satCapGeo, graphiteMat);
      capMesh.position.y = -0.22;

      satGroup.add(bodyMesh, ringMesh, capMesh);
      satGroup.position.set(
        Math.cos(spec.baseAngle) * spec.radius,
        spec.height,
        Math.sin(spec.baseAngle) * spec.radius
      );
      scene.add(satGroup);

      raycastTargets.push(bodyMesh);
      nodeGroups.set(spec.id, { group: satGroup, spec, hitMesh: bodyMesh, ring: ringMesh });
      disposables.push(bodyMat);
    });

    // 5. 5 Grounded Studio Department Pods + Oak/Aluminum Coaster Pads + Frosted Signboards
    const deptCenters = new Map<string, THREE.Vector3>();
    const deptVisualHandles = new Map<
      string,
      {
        trimMat: THREE.MeshStandardMaterial;
        arcMat: THREE.MeshStandardMaterial;
        highlightRing: THREE.Mesh;
        highlightRingMat: THREE.MeshStandardMaterial;
      }
    >();
    const deptPadGeo = new THREE.CylinderGeometry(2.15, 2.25, 0.055, 36);
    const deptRingGeo = new THREE.TorusGeometry(2.14, 0.026, 10, 48);
    const deptHighlightRingGeo = new THREE.TorusGeometry(2.26, 0.045, 12, 48);
    const deptPylonGeo = new THREE.CylinderGeometry(0.05, 0.065, 2.05, 14);
    disposables.push(deptPadGeo, deptRingGeo, deptHighlightRingGeo, deptPylonGeo);

    SPATIAL_DEPARTMENTS.forEach((dept) => {
      const dx = Math.cos(dept.angleRad) * dept.radius;
      const dz = Math.sin(dept.angleRad) * dept.radius;
      deptCenters.set(dept.id, new THREE.Vector3(dx, 0.85, dz));

      const deptGroup = new THREE.Group();
      deptGroup.position.set(dx, 0.01, dz);

      const padMat = new THREE.MeshStandardMaterial({
        color: 0xf0e4d2,
        roughness: 0.72,
        metalness: 0.06,
      });
      const padMesh = new THREE.Mesh(deptPadGeo, padMat);
      padMesh.position.y = 0.028;
      padMesh.receiveShadow = true;

      const trimMat = new THREE.MeshStandardMaterial({
        color: dept.color,
        emissive: dept.color,
        emissiveIntensity: 0.25,
        roughness: 0.26,
        metalness: 0.65,
      });
      const ringMesh = new THREE.Mesh(deptRingGeo, trimMat);
      ringMesh.rotation.x = Math.PI / 2;
      ringMesh.position.y = 0.06;

      const highlightRingMat = new THREE.MeshStandardMaterial({
        color: dept.color,
        emissive: dept.color,
        emissiveIntensity: 1.05,
        roughness: 0.2,
        metalness: 0.6,
        transparent: true,
        opacity: 0.92,
      });
      const highlightRing = new THREE.Mesh(deptHighlightRingGeo, highlightRingMat);
      highlightRing.rotation.x = Math.PI / 2;
      highlightRing.position.y = 0.095;
      highlightRing.visible = false;

      const outerX = Math.cos(dept.angleRad) * 1.72;
      const outerZ = Math.sin(dept.angleRad) * 1.72;
      const pylonMesh = new THREE.Mesh(deptPylonGeo, brushedAlumMat);
      pylonMesh.position.set(outerX, 1.05, outerZ);
      pylonMesh.castShadow = true;

      const empCount = SPATIAL_EMPLOYEES.filter((e) => e.departmentId === dept.id).length;
      const signTex = createDepartmentLabelTexture(dept, empCount, maxAnisotropy);
      const signMat = new THREE.SpriteMaterial({ map: signTex, transparent: true });
      const signSprite = new THREE.Sprite(signMat);
      signSprite.position.set(outerX, 2.38, outerZ);
      signSprite.scale.set(2.35, 0.62, 1);

      deptGroup.add(padMesh, ringMesh, highlightRing, pylonMesh, signSprite);
      scene.add(deptGroup);

      // Subtle inlaid studio brass/color cable leading from center desk pad to department pad
      const arcCurve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(
          Math.cos(dept.angleRad) * 2.15,
          0.03,
          Math.sin(dept.angleRad) * 2.15
        ),
        new THREE.Vector3(dx * 0.65, 0.04, dz * 0.65),
        new THREE.Vector3(
          Math.cos(dept.angleRad) * (dept.radius - 2.15),
          0.035,
          Math.sin(dept.angleRad) * (dept.radius - 2.15)
        )
      );
      const arcGeo = new THREE.TubeGeometry(arcCurve, 20, 0.018, 8, false);
      const arcMat = new THREE.MeshStandardMaterial({
        color: dept.color,
        emissive: dept.color,
        emissiveIntensity: 0.2,
        roughness: 0.35,
        metalness: 0.6,
      });
      const arcMesh = new THREE.Mesh(arcGeo, arcMat);
      scene.add(arcMesh);

      deptVisualHandles.set(dept.id, {
        trimMat,
        arcMat,
        highlightRing,
        highlightRingMat,
      });

      disposables.push(padMat, trimMat, highlightRingMat, signTex, signMat, arcGeo, arcMat);
    });

    // 6. 11 Tactile Colleague Studio Stations (Plush Companions + Oak Mini-Desks + Product Displays)
    const empBaseGeo = new THREE.CylinderGeometry(0.46, 0.52, 0.06, 24);
    const torsoGeo = new THREE.CapsuleGeometry(0.21, 0.26, 10, 18);
    const headGeo = new THREE.SphereGeometry(0.165, 24, 18);
    const visorGeo = new THREE.CylinderGeometry(0.168, 0.168, 0.052, 20, 1, false, -0.75, 1.5);
    const miniDeskGeo = new THREE.BoxGeometry(0.68, 0.05, 0.34);
    const screenGeo = new THREE.BoxGeometry(0.44, 0.27, 0.028);
    const totemJiraGeo = new THREE.OctahedronGeometry(0.1, 0);
    const totemLoomGeo = new THREE.TorusGeometry(0.095, 0.03, 12, 24);
    const totemSlackGeo = new THREE.BoxGeometry(0.15, 0.15, 0.045);
    const totemDocGeo = new THREE.CylinderGeometry(0.085, 0.105, 0.17, 6);
    const empHitGeo = new THREE.CylinderGeometry(0.55, 0.55, 1.55, 12);
    const empHitMat = new THREE.MeshBasicMaterial({ visible: false });
    const empShadowGeo = new THREE.PlaneGeometry(1.28, 1.28);
    const empHighlightRingGeo = new THREE.TorusGeometry(0.62, 0.032, 12, 36);

    disposables.push(
      empBaseGeo,
      torsoGeo,
      headGeo,
      visorGeo,
      miniDeskGeo,
      screenGeo,
      totemJiraGeo,
      totemLoomGeo,
      totemSlackGeo,
      totemDocGeo,
      empHitGeo,
      empHitMat,
      empShadowGeo,
      empHighlightRingGeo
    );

    const sleepZTex = createSleepZTexture();
    disposables.push(sleepZTex);

    const empNodes = new Map<
      string,
      {
        group: THREE.Group;
        avatarRoot: THREE.Group;
        headGroup: THREE.Group;
        bodyMat: THREE.MeshPhysicalMaterial;
        visorMat: THREE.MeshStandardMaterial;
        totem: THREE.Mesh;
        screenMat: THREE.MeshStandardMaterial;
        totemMat: THREE.MeshStandardMaterial;
        highlightRing: THREE.Mesh;
        highlightRingMat: THREE.MeshStandardMaterial;
        sleepZSprite: THREE.Sprite;
        sleepZMat: THREE.SpriteMaterial;
        labelMat: THREE.SpriteMaterial;
        data: SpatialEmployeeActivity;
        worldPos: THREE.Vector3;
        isCurrentUser: boolean;
        entranceElapsed: number;
        entranceDelay: number;
        wasTransparent: boolean;
      }
    >();

    const initialUserZoneId = mapDepartmentToSpatialZoneId(userProfileRef.current.department);

    SPATIAL_EMPLOYEES.forEach((baseEmp, idx) => {
      const isCurrentUser =
        baseEmp.id === 'emp-aarav' || baseEmp.name === userProfileRef.current.name;
      const targetZoneId = isCurrentUser ? initialUserZoneId : baseEmp.departmentId;
      const dept = SPATIAL_DEPARTMENTS.find((d) => d.id === targetZoneId) ?? SPATIAL_DEPARTMENTS[0];
      const deptPeers = SPATIAL_EMPLOYEES.filter((e) => {
        const zId = e.id === 'emp-aarav' ? initialUserZoneId : e.departmentId;
        return zId === dept.id;
      });
      const resolvedSlot = deptPeers.findIndex((p) => p.id === baseEmp.id);
      const emp: SpatialEmployeeActivity = isCurrentUser
        ? {
            ...baseEmp,
            name: userProfileRef.current.name,
            initials: userProfileRef.current.initials,
            role: userProfileRef.current.role,
            departmentId: dept.id,
            departmentName: userProfileRef.current.department,
            threadId: dept.threadId,
            product: userProfileRef.current.activeProduct ?? baseEmp.product,
            slotIndex: resolvedSlot >= 0 ? resolvedSlot : 0,
          }
        : baseEmp;

      const { x, z, facingAngle } = computeEmployeeWorldPosition(
        dept,
        resolvedSlot >= 0 ? resolvedSlot : emp.slotIndex,
        deptPeers.length
      );
      const productInfo = PRODUCT_META[emp.product];

      const stationGroup = new THREE.Group();
      stationGroup.position.set(x, 0.05, z);
      stationGroup.rotation.y = facingAngle;

      const eShadow = new THREE.Mesh(empShadowGeo, shadowMat);
      eShadow.rotation.x = -Math.PI / 2;
      eShadow.position.y = 0.01;
      stationGroup.add(eShadow);

      const highlightRingMat = new THREE.MeshStandardMaterial({
        color: dept.color,
        emissive: dept.color,
        emissiveIntensity: 1.05,
        roughness: 0.2,
        metalness: 0.6,
        transparent: true,
        opacity: 0.92,
      });
      const highlightRing = new THREE.Mesh(empHighlightRingGeo, highlightRingMat);
      highlightRing.rotation.x = Math.PI / 2;
      highlightRing.position.y = 0.075;
      highlightRing.visible = false;
      stationGroup.add(highlightRing);

      const baseMesh = new THREE.Mesh(empBaseGeo, matteWhiteMat);
      baseMesh.position.y = 0.03;
      baseMesh.castShadow = true;
      baseMesh.receiveShadow = true;
      stationGroup.add(baseMesh);

      const avatarRoot = new THREE.Group();
      avatarRoot.position.set(0, 0.06, -0.14);
      avatarRoot.scale.setScalar(0.35);
      stationGroup.add(avatarRoot);

      // Felt/Plush Studio Character Body matching Image 1
      const bodyMat = new THREE.MeshPhysicalMaterial({
        color: emp.avatarColor,
        emissive: dept.color,
        emissiveIntensity: 0,
        roughness: 0.9,
        roughnessMap: plushFeltBump,
        bumpMap: plushFeltBump,
        bumpScale: 0.01,
        sheen: 0.85,
        sheenRoughness: 0.7,
        sheenColor: new THREE.Color(0xffffff),
        transparent: true,
        opacity: 0,
      });
      const torsoMesh = new THREE.Mesh(torsoGeo, bodyMat);
      torsoMesh.position.set(0, 0.28, 0);
      torsoMesh.castShadow = true;
      avatarRoot.add(torsoMesh);

      const headGroup = new THREE.Group();
      headGroup.position.set(0, 0.72, 0.01);
      const headMesh = new THREE.Mesh(headGeo, bodyMat);
      headMesh.castShadow = true;

      const visorMat = new THREE.MeshStandardMaterial({
        color: productInfo.color,
        emissive: productInfo.color,
        emissiveIntensity: 0.55,
        roughness: 0.18,
        metalness: 0.65,
        transparent: true,
        opacity: 0,
      });
      const visorMesh = new THREE.Mesh(visorGeo, visorMat);
      visorMesh.position.set(0, 0.01, 0.015);
      headGroup.add(headMesh, visorMesh);
      avatarRoot.add(headGroup);

      const sleepZMat = new THREE.SpriteMaterial({
        map: sleepZTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.9,
      });
      const sleepZSprite = new THREE.Sprite(sleepZMat);
      sleepZSprite.position.set(0.24, 1.06, 0.02);
      sleepZSprite.scale.set(0.52, 0.42, 1);
      sleepZSprite.visible = false;
      stationGroup.add(sleepZSprite);

      // Mini oak & aluminum studio desk + glowing tool monitor
      const deskMesh = new THREE.Mesh(miniDeskGeo, darkOakTrimMat);
      deskMesh.position.set(0, 0.42, 0.24);
      deskMesh.castShadow = true;
      stationGroup.add(deskMesh);

      const screenMat = new THREE.MeshStandardMaterial({
        color: productInfo.color,
        emissive: productInfo.color,
        emissiveIntensity: 0.45,
        roughness: 0.16,
        metalness: 0.3,
        transparent: true,
        opacity: 0,
      });
      const screenMesh = new THREE.Mesh(screenGeo, screenMat);
      screenMesh.position.set(0, 0.6, 0.26);
      screenMesh.rotation.x = -0.2;
      stationGroup.add(screenMesh);

      const totemGeo =
        emp.product === 'Loom'
          ? totemLoomGeo
          : emp.product === 'Slack'
            ? totemSlackGeo
            : emp.product === 'Confluence' || emp.product === 'Bitbucket'
              ? totemDocGeo
              : totemJiraGeo;
      const totemMat = new THREE.MeshStandardMaterial({
        color: productInfo.color,
        emissive: productInfo.color,
        emissiveIntensity: 0.5,
        roughness: 0.22,
        metalness: 0.65,
        transparent: true,
        opacity: 0,
      });
      const totemMesh = new THREE.Mesh(totemGeo, totemMat);
      totemMesh.position.set(0, 0.96, 0.25);
      totemMesh.userData = { indexOffset: idx };
      stationGroup.add(totemMesh);

      const initialAnim = isCurrentUser
        ? mapUserProfileToAvatarAnimation(userProfileRef.current)
        : undefined;
      const labelTex = createEmployeeLabelTexture(
        emp,
        maxAnisotropy,
        isCurrentUser && initialAnim
          ? {
              statusLabel: userProfileRef.current.status,
              animState: initialAnim,
              activeProduct: userProfileRef.current.activeProduct,
            }
          : undefined
      );
      const labelMat = new THREE.SpriteMaterial({
        map: labelTex,
        transparent: true,
        depthWrite: false,
        opacity: 0,
      });
      const labelSprite = new THREE.Sprite(labelMat);
      labelSprite.position.set(0, 1.58, 0.04);
      labelSprite.scale.set(1.85, 0.64, 1);
      stationGroup.add(labelSprite);

      if (isCurrentUser) {
        userLabelHandleRef.current = {
          material: labelMat,
          data: emp,
          maxAnisotropy,
          currentTex: labelTex,
        };
      } else {
        disposables.push(labelTex);
      }

      const hitMesh = new THREE.Mesh(empHitGeo, empHitMat);
      hitMesh.position.set(0, 0.8, 0);
      hitMesh.userData = { targetKind: 'employee', employeeId: emp.id };
      stationGroup.add(hitMesh);
      raycastTargets.push(hitMesh);

      scene.add(stationGroup);
      empNodes.set(emp.id, {
        group: stationGroup,
        avatarRoot,
        headGroup,
        bodyMat,
        visorMat,
        totem: totemMesh,
        screenMat,
        totemMat,
        highlightRing,
        highlightRingMat,
        sleepZSprite,
        sleepZMat,
        labelMat,
        data: emp,
        worldPos: new THREE.Vector3(x, 0.85, z),
        isCurrentUser,
        entranceElapsed: 0,
        entranceDelay: idx * 0.045,
        wasTransparent: true,
      });

      disposables.push(
        bodyMat,
        visorMat,
        screenMat,
        totemMat,
        highlightRingMat,
        labelMat,
        sleepZMat
      );
    });

    repositionUserToDeptRef.current = (profile: UserProfile, replayEntrance: boolean) => {
      const targetZoneId = mapDepartmentToSpatialZoneId(profile.department);
      const userEntry = empNodes.get('emp-aarav');
      if (!userEntry) return;

      const targetDept =
        SPATIAL_DEPARTMENTS.find((d) => d.id === targetZoneId) ?? SPATIAL_DEPARTMENTS[0];
      userEntry.data = {
        ...userEntry.data,
        name: profile.name,
        initials: profile.initials,
        role: profile.role,
        departmentId: targetDept.id,
        departmentName: profile.department,
        threadId: targetDept.threadId,
        product: profile.activeProduct ?? userEntry.data.product,
      };
      userEntry.highlightRingMat.color.setHex(targetDept.color);
      userEntry.highlightRingMat.emissive.setHex(targetDept.color);
      userEntry.bodyMat.emissive.setHex(targetDept.color);

      // Recompute clean slots across all department pods so peers and current user never overlap
      SPATIAL_DEPARTMENTS.forEach((dept) => {
        const members = Array.from(empNodes.values()).filter(
          (node) => node.data.departmentId === dept.id
        );
        members.forEach((memberNode, slotIdx) => {
          const { x, z, facingAngle } = computeEmployeeWorldPosition(
            dept,
            slotIdx,
            members.length
          );
          memberNode.group.position.set(x, 0.05, z);
          memberNode.group.rotation.y = facingAngle;
          memberNode.worldPos.set(x, 0.85, z);
        });
      });

      if (replayEntrance) {
        userEntry.entranceElapsed = 0;
        userEntry.entranceDelay = 0.04;
        userEntry.wasTransparent = true;
        userEntry.bodyMat.transparent = true;
        userEntry.bodyMat.opacity = 0;
        userEntry.bodyMat.needsUpdate = true;
        userEntry.visorMat.transparent = true;
        userEntry.visorMat.opacity = 0;
        userEntry.visorMat.needsUpdate = true;
        userEntry.screenMat.transparent = true;
        userEntry.screenMat.opacity = 0;
        userEntry.screenMat.needsUpdate = true;
        userEntry.totemMat.transparent = true;
        userEntry.totemMat.opacity = 0;
        userEntry.totemMat.needsUpdate = true;
        userEntry.labelMat.opacity = 0;
        userEntry.avatarRoot.scale.setScalar(0.35);
      }
    };

    // Raycaster for clicking satellites or employee workstations
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const handlePointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };
    const handlePointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(raycastTargets, false);
      if (hits.length > 0) {
        const ud = hits[0].object.userData as {
          targetKind?: 'module' | 'employee';
          nodeId?: Exclude<SpatialNodeId, 'all'>;
          employeeId?: string;
        };
        if (ud.targetKind === 'employee' && ud.employeeId) {
          setDockTab('people');
          setFocusTarget({ kind: 'employee', id: ud.employeeId });
          soundEngineRef.current?.playInteractionClick('focus');
        } else if (ud.targetKind === 'module' && ud.nodeId) {
          setHighlightedDepartmentId(null);
          setTaskTooltipsVisible(false);
          setDockTab('modules');
          setFocusTarget({ kind: 'module', id: ud.nodeId });
          soundEngineRef.current?.playInteractionClick('focus');
        }
      }
    };
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    const handleResize = () => {
      if (!container) return;
      const w = Math.max(320, container.clientWidth);
      const h = Math.max(240, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObs = new ResizeObserver(handleResize);
    resizeObs.observe(container);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let frameId = 0;
    let disposed = false;
    let lastTimeMs = performance.now();
    let elapsedTotal = 0;

    const projectTooltipsNow = () => {
      const ids = tooltipIdsRef.current;
      if (ids.length === 0) return;
      const canvasWidth = container.clientWidth;
      const canvasHeight = container.clientHeight;
      if (canvasWidth <= 0 || canvasHeight <= 0) return;

      const tooltipW = 224;
      const placedCenters: Array<{ x: number; y: number }> = [];

      for (let i = 0; i < ids.length; i += 1) {
        const empId = ids[i];
        const el = tooltipRefs.current.get(empId);
        const empEntry = empNodes.get(empId);
        if (!el || !empEntry) continue;

        _projVec.set(
          empEntry.worldPos.x,
          empEntry.worldPos.y + 1.48,
          empEntry.worldPos.z
        );
        _projVec.project(camera);

        if (_projVec.z > 1) {
          el.style.opacity = '0';
          continue;
        }

        const rawX = ((_projVec.x + 1) / 2) * canvasWidth;
        const rawY = ((-_projVec.y + 1) / 2) * canvasHeight;

        const minX = canvasWidth >= 768 ? 276 : 16;
        const maxX = Math.max(minX, canvasWidth - tooltipW - 16);
        let sx = Math.max(minX, Math.min(maxX, rawX - tooltipW / 2));
        let sy = Math.max(76, Math.min(canvasHeight - 176, rawY - 82));

        for (let p = 0; p < placedCenters.length; p += 1) {
          const prev = placedCenters[p];
          if (Math.abs(sx - prev.x) < tooltipW + 10 && Math.abs(sy - prev.y) < 76) {
            sy = Math.max(76, prev.y - 82);
            if (sy === 76) {
              sx = Math.min(maxX, prev.x + tooltipW + 10);
            }
          }
        }
        placedCenters.push({ x: sx, y: sy });

        el.style.transform = `translate3d(${Math.round(sx)}px, ${Math.round(sy)}px, 0)`;
        el.style.opacity = '1';
      }
    };
    projectTooltipsNowRef.current = projectTooltipsNow;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const nowMs = performance.now();
      const dt = Math.min(0.05, Math.max(0, (nowMs - lastTimeMs) / 1000));
      lastTimeMs = nowMs;
      elapsedTotal += dt;
      const stepDt = dt || 0.016;

      // Dynamic Workspace Lighting Controller: smooth zero-allocation damping of ambient intensity & shadow softness
      const targetLight = lightingTargetRef.current;
      const lightAlpha = 1 - Math.exp(-4.2 * stepDt);
      hemiLight.intensity = THREE.MathUtils.damp(
        hemiLight.intensity,
        targetLight.ambientIntensity,
        4.2,
        stepDt
      );
      sunKeyLight.intensity = THREE.MathUtils.damp(
        sunKeyLight.intensity,
        targetLight.keyLightIntensity,
        4.2,
        stepDt
      );
      sunKeyLight.shadow.radius = THREE.MathUtils.damp(
        sunKeyLight.shadow.radius,
        targetLight.shadowRadius,
        4.2,
        stepDt
      );
      fillLight.intensity = THREE.MathUtils.damp(
        fillLight.intensity,
        targetLight.fillLightIntensity,
        4.2,
        stepDt
      );
      lampGlowLight.intensity = THREE.MathUtils.damp(
        lampGlowLight.intensity,
        targetLight.lampIntensity,
        4.2,
        stepDt
      );
      scene.environmentIntensity = THREE.MathUtils.damp(
        scene.environmentIntensity,
        targetLight.environmentIntensity,
        4.2,
        stepDt
      );
      renderer.toneMappingExposure = THREE.MathUtils.damp(
        renderer.toneMappingExposure,
        targetLight.toneMappingExposure,
        4.2,
        stepDt
      );

      _hemiSkyColor.setHex(targetLight.hemiSkyHex);
      _hemiGroundColor.setHex(targetLight.hemiGroundHex);
      _keyLightColor.setHex(targetLight.keyColorHex);
      _fillLightColor.setHex(targetLight.fillColorHex);
      _bgLightColor.setHex(targetLight.backgroundHex);

      hemiLight.color.lerp(_hemiSkyColor, lightAlpha);
      hemiLight.groundColor.lerp(_hemiGroundColor, lightAlpha);
      sunKeyLight.color.lerp(_keyLightColor, lightAlpha);
      fillLight.color.lerp(_fillLightColor, lightAlpha);
      if (scene.background instanceof THREE.Color) {
        scene.background.lerp(_bgLightColor, lightAlpha);
      }
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.lerp(_bgLightColor, lightAlpha);
      }

      // Subtle Life on Image 1's 4 Tactile Plush Companions
      cloudBuddyGroup.position.y = 1.92 + Math.sin(elapsedTotal * 1.45) * 0.08;
      cloudBuddyGroup.rotation.z = Math.sin(elapsedTotal * 0.9) * 0.04;
      mintBuddyGroup.position.y = 1.56 + Math.sin(elapsedTotal * 1.8 + 1.2) * 0.035;
      goldBuddyGroup.rotation.y = 0.35 + Math.sin(elapsedTotal * 1.6) * 0.07;
      pinkBuddyGroup.position.y = 0.38 + Math.abs(Math.sin(elapsedTotal * 2.1)) * 0.03;

      const currentFocus = focusTargetRef.current;
      const activeToolFilter = productFilterRef.current;
      const activeDeptHighlight = highlightedDepartmentIdRef.current;
      const heatTarget = heatmapEnabledRef.current ? 1 : 0;

      const currentHeatBlend = THREE.MathUtils.damp(
        heatmapFloorMat.opacity / 0.82,
        heatTarget,
        7,
        dt || 0.016
      );
      heatmapFloorMat.opacity = currentHeatBlend * 0.82;
      heatmapFloorMesh.visible = currentHeatBlend > 0.01;

      deptHeatMeshes.forEach((heatEntry, deptId) => {
        const activeHeat = currentHeatBlend > 0.01;
        heatEntry.plumeMesh.visible = activeHeat;
        heatEntry.ringMesh.visible = activeHeat;
        if (!activeHeat) return;

        const pulse = 0.92 + Math.sin(elapsedTotal * 2.6 + heatEntry.heatScore * 4) * 0.08;
        const heightScale = Math.max(0.32, 0.35 + heatEntry.heatScore * 1.35) * pulse;
        heatEntry.plumeMesh.scale.set(1, heightScale, 1);
        heatEntry.plumeMesh.position.y = 0.04 + heightScale * 0.5;
        heatEntry.plumeMat.opacity =
          currentHeatBlend * (0.06 + heatEntry.heatScore * 0.16);

        const isSelected = activeDeptHighlight === deptId;
        const ringPulse =
          (isSelected ? 1.1 : 1.0) +
          Math.sin(elapsedTotal * 2.4 + heatEntry.heatScore * 3) * 0.04;
        heatEntry.ringMesh.scale.setScalar(ringPulse);
        heatEntry.ringMat.opacity =
          currentHeatBlend * (0.14 + heatEntry.heatScore * 0.28);
      });

      deptVisualHandles.forEach((handle, deptId) => {
        const isDeptSelected = activeDeptHighlight === deptId;
        const hasAnyDeptHighlight = activeDeptHighlight !== null;
        handle.highlightRing.visible = isDeptSelected;
        if (isDeptSelected) {
          const pulse = 1.0 + Math.sin(elapsedTotal * 3.4) * 0.3;
          handle.highlightRingMat.emissiveIntensity = pulse;
          handle.highlightRing.scale.setScalar(
            1 + Math.sin(elapsedTotal * 3.0) * 0.025
          );
          handle.trimMat.emissiveIntensity = 1.1;
          handle.arcMat.emissiveIntensity = 0.95;
        } else {
          handle.trimMat.emissiveIntensity = hasAnyDeptHighlight ? 0.12 : 0.25;
          handle.arcMat.emissiveIntensity = hasAnyDeptHighlight ? 0.08 : 0.2;
        }
      });

      nodeGroups.forEach(({ group, spec, ring }) => {
        const angle = spec.baseAngle + elapsedTotal * spec.speed;
        group.position.set(
          Math.cos(angle) * spec.radius,
          spec.height + Math.sin(elapsedTotal * 1.6 + spec.baseAngle) * 0.08,
          Math.sin(angle) * spec.radius
        );
        group.rotation.y = -angle;
        ring.rotation.z += dt * 0.7;
        const isFocused =
          currentFocus.kind === 'module' && currentFocus.id === spec.id;
        const targetS = isFocused ? 1.32 : 1.0;
        const nextS = THREE.MathUtils.damp(group.scale.x, targetS, 6, dt || 0.016);
        group.scale.setScalar(nextS);
      });

      // Animate Employee Plush Workstations (status-mapped sleep/jump/nod/typing/recording/float + entrance spring + dept highlight)
      empNodes.forEach((entry, id) => {
        const {
          group,
          avatarRoot,
          headGroup,
          bodyMat,
          visorMat,
          totem,
          screenMat,
          totemMat,
          highlightRing,
          highlightRingMat,
          sleepZSprite,
          sleepZMat,
          labelMat,
          data,
          isCurrentUser,
        } = entry;

        const phase = (totem.userData.indexOffset as number) * 0.7;
        const animState = isCurrentUser
          ? mapUserProfileToAvatarAnimation(userProfileRef.current)
          : mapEmployeeActivityToAnimationState(data);

        if (animState === 'sleeping') {
          avatarRoot.position.y = 0.06;
          avatarRoot.rotation.set(0.14, 0, Math.sin(elapsedTotal * 0.9 + phase) * 0.03);
          const breath = 1 + Math.sin(elapsedTotal * 1.4 + phase) * 0.035;
          avatarRoot.scale.set(breath, 1 - (breath - 1) * 0.5, breath);
          headGroup.rotation.x = 0.44 + Math.sin(elapsedTotal * 1.4 + phase) * 0.06;
          headGroup.rotation.y = Math.sin(elapsedTotal * 0.7 + phase) * 0.06;
          visorMat.emissiveIntensity = 0.08;
          sleepZSprite.visible = true;
          const zCycle = (elapsedTotal * 0.55 + phase * 0.2) % 1;
          sleepZSprite.position.set(
            0.24 + Math.sin(zCycle * Math.PI * 2) * 0.07,
            1.04 + zCycle * 0.36,
            0.02
          );
          sleepZMat.opacity = Math.sin(zCycle * Math.PI) * 0.95;
        } else if (animState === 'jump') {
          sleepZSprite.visible = false;
          const jumpCycle = (elapsedTotal * 2.2 + phase * 0.3) % 1;
          const isAirborne = jumpCycle < 0.68;
          const hop = isAirborne ? Math.sin((jumpCycle / 0.68) * Math.PI) : 0;
          avatarRoot.position.y = 0.06 + hop * 0.56;
          avatarRoot.rotation.set(
            -hop * 0.08,
            Math.sin(elapsedTotal * 4.4 + phase) * 0.22 * hop,
            0
          );
          const stretchY = isAirborne
            ? 1 + hop * 0.14
            : 1 - Math.sin(((jumpCycle - 0.68) / 0.32) * Math.PI) * 0.14;
          const squashXZ = 1 / Math.sqrt(stretchY);
          avatarRoot.scale.set(squashXZ, stretchY, squashXZ);
          headGroup.rotation.x = -hop * 0.18;
          headGroup.rotation.y = Math.sin(elapsedTotal * 2.8 + phase) * 0.16;
          visorMat.emissiveIntensity = 1.05;
        } else if (animState === 'recording') {
          sleepZSprite.visible = false;
          avatarRoot.position.y = 0.08 + Math.sin(elapsedTotal * 2.2 + phase) * 0.04;
          avatarRoot.rotation.set(0, Math.sin(elapsedTotal * 1.1 + phase) * 0.08, 0);
          avatarRoot.scale.set(1, 1, 1);
          headGroup.rotation.x = Math.sin(elapsedTotal * 1.9 + phase) * 0.07;
          headGroup.rotation.y = Math.sin(elapsedTotal * 1.2 + phase) * 0.15;
          visorMat.emissiveIntensity = 0.82;
        } else if (animState === 'nod') {
          sleepZSprite.visible = false;
          avatarRoot.position.y =
            0.06 + Math.abs(Math.sin(elapsedTotal * 2.1 + phase)) * 0.03;
          avatarRoot.rotation.set(0, 0, 0);
          avatarRoot.scale.set(1, 1, 1);
          headGroup.rotation.x = Math.sin(elapsedTotal * 3.8 + phase) * 0.19;
          headGroup.rotation.y = Math.sin(elapsedTotal * 1.2 + phase) * 0.14;
          visorMat.emissiveIntensity = 0.68;
        } else if (animState === 'typing') {
          sleepZSprite.visible = false;
          avatarRoot.position.y = 0.06;
          avatarRoot.rotation.set(-0.12, 0, 0);
          avatarRoot.scale.set(1, 1, 1);
          headGroup.rotation.x = 0.12 + Math.sin(elapsedTotal * 3.4 + phase) * 0.06;
          headGroup.rotation.y = Math.sin(elapsedTotal * 5.2 + phase) * 0.14;
          visorMat.emissiveIntensity = 0.72;
        } else {
          sleepZSprite.visible = false;
          avatarRoot.position.y = 0.1 + Math.sin(elapsedTotal * 1.9 + phase) * 0.07;
          avatarRoot.rotation.set(0, Math.sin(elapsedTotal * 0.9 + phase) * 0.08, 0);
          avatarRoot.scale.set(1, 1, 1);
          headGroup.rotation.x = Math.sin(elapsedTotal * 1.7 + phase) * 0.07;
          headGroup.rotation.y = Math.sin(elapsedTotal * 1.0 + phase) * 0.15;
          visorMat.emissiveIntensity = 0.6;
        }

        // Apply fade-in, scale-up, and gentle-bounce entrance spring on join & department change
        entry.entranceElapsed += stepDt;
        const entranceSample = evaluateAvatarEntranceSpring(
          entry.entranceElapsed,
          entry.entranceDelay
        );
        if (!entranceSample.settled) {
          avatarRoot.scale.multiplyScalar(entranceSample.scale);
          avatarRoot.position.y += entranceSample.bounceY;
          bodyMat.opacity = entranceSample.opacity;
          visorMat.opacity = entranceSample.opacity;
          screenMat.opacity = entranceSample.opacity;
          totemMat.opacity = entranceSample.opacity;
          labelMat.opacity = entranceSample.opacity;
          if (animState === 'sleeping') {
            sleepZSprite.visible = false;
          }
        } else if (entry.wasTransparent) {
          entry.wasTransparent = false;
          bodyMat.transparent = false;
          bodyMat.opacity = 1;
          bodyMat.needsUpdate = true;
          visorMat.transparent = false;
          visorMat.opacity = 1;
          visorMat.needsUpdate = true;
          screenMat.transparent = false;
          screenMat.opacity = 1;
          screenMat.needsUpdate = true;
          totemMat.transparent = false;
          totemMat.opacity = 1;
          totemMat.needsUpdate = true;
          labelMat.opacity = 1;
        }

        const totemSpeed =
          animState === 'sleeping'
            ? 0.25
            : animState === 'jump' || animState === 'recording'
              ? 2.6
              : 1.35;
        totem.rotation.y += dt * totemSpeed;
        totem.position.y =
          animState === 'sleeping'
            ? 0.88
            : 0.96 + Math.sin(elapsedTotal * 2.1 + phase) * 0.05;

        const visualState = resolveAvatarHighlightState({
          employeeId: id,
          employeeDepartmentId: data.departmentId,
          employeeProduct: data.product,
          highlightedDepartmentId: activeDeptHighlight,
          productFilter: activeToolFilter,
          focusedEmployeeId:
            currentFocus.kind === 'employee' ? currentFocus.id : null,
          animState,
        });

        const nextS = THREE.MathUtils.damp(
          group.scale.x,
          visualState.targetScale,
          6,
          dt || 0.016
        );
        group.scale.setScalar(nextS);

        screenMat.emissiveIntensity = visualState.emissiveIntensity * 0.7;
        totemMat.emissiveIntensity = visualState.emissiveIntensity * 0.75;
        bodyMat.emissiveIntensity = visualState.highlighted ? 0.16 : 0;

        highlightRing.visible = visualState.ringVisible;
        if (visualState.ringVisible) {
          const ringPulse = 1 + Math.sin(elapsedTotal * 4.2 + phase) * 0.05;
          highlightRing.scale.setScalar(ringPulse);
          highlightRingMat.emissiveIntensity =
            0.95 + Math.sin(elapsedTotal * 4.2 + phase) * 0.35;
        }
      });

      // Damped Camera Preset Transitions
      if (transitionActiveRef.current) {
        if (currentFocus.kind === 'all') {
          _targetPos.set(0, 4.6, 11.4);
          _targetLook.set(0, 1.25, -0.3);
        } else if (currentFocus.kind === 'module') {
          const nodeEntry = nodeGroups.get(currentFocus.id);
          if (nodeEntry) {
            const np = nodeEntry.group.position;
            _vec3.set(np.x, 0, np.z).normalize();
            _targetPos.set(np.x + _vec3.x * 2.9, np.y + 0.95, np.z + _vec3.z * 2.9);
            _targetLook.copy(np);
          }
        } else if (currentFocus.kind === 'department') {
          const dp = deptCenters.get(currentFocus.id);
          if (dp) {
            _vec3.set(dp.x, 0, dp.z).normalize();
            _targetPos.set(dp.x + _vec3.x * 5.0, 3.6, dp.z + _vec3.z * 5.0);
            _targetLook.copy(dp);
          }
        } else if (currentFocus.kind === 'employee') {
          const empEntry = empNodes.get(currentFocus.id);
          if (empEntry) {
            const ep = empEntry.worldPos;
            _vec3B.set(ep.x, 0, ep.z).normalize();
            _targetPos.set(ep.x + _vec3B.x * 3.1, 2.3, ep.z + _vec3B.z * 3.1);
            _targetLook.set(ep.x, 0.95, ep.z);
          }
        }
        const dampAlpha = 1 - Math.exp(-4.5 * Math.max(dt, 0.016));
        camera.position.lerp(_targetPos, dampAlpha);
        controls.target.lerp(_targetLook, dampAlpha);
        if (
          camera.position.distanceTo(_targetPos) < 0.04 &&
          controls.target.distanceTo(_targetLook) < 0.04
        ) {
          transitionActiveRef.current = false;
        }
      }

      controls.update();

      // Sync Web Audio 3D spatial listener & active soundscape source position (zero GC)
      const audioEngine = soundEngineRef.current;
      if (audioEngine && audioEngine.isEnabled()) {
        _audioSourcePos.x = 0;
        _audioSourcePos.y = 1.4;
        _audioSourcePos.z = 0;
        if (currentFocus.kind === 'module') {
          const ne = nodeGroups.get(currentFocus.id);
          if (ne) {
            _audioSourcePos.x = ne.group.position.x;
            _audioSourcePos.y = ne.group.position.y;
            _audioSourcePos.z = ne.group.position.z;
          }
        } else if (currentFocus.kind === 'department') {
          const dp = deptCenters.get(currentFocus.id);
          if (dp) {
            _audioSourcePos.x = dp.x;
            _audioSourcePos.y = dp.y;
            _audioSourcePos.z = dp.z;
          }
        } else if (currentFocus.kind === 'employee') {
          const ee = empNodes.get(currentFocus.id);
          if (ee) {
            _audioSourcePos.x = ee.worldPos.x;
            _audioSourcePos.y = ee.worldPos.y;
            _audioSourcePos.z = ee.worldPos.z;
          }
        }
        _camForward.set(0, 0, -1).applyQuaternion(camera.quaternion);
        _camUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
        _audioListenerPos.x = camera.position.x;
        _audioListenerPos.y = camera.position.y;
        _audioListenerPos.z = camera.position.z;
        _audioListenerForward.x = _camForward.x;
        _audioListenerForward.y = _camForward.y;
        _audioListenerForward.z = _camForward.z;
        _audioListenerUp.x = _camUp.x;
        _audioListenerUp.y = _camUp.y;
        _audioListenerUp.z = _camUp.z;
        audioEngine.updateSpatialPositions(
          _audioSourcePos,
          _audioListenerPos,
          _audioListenerForward,
          _audioListenerUp
        );
      }

      renderer.render(scene, camera);
      projectTooltipsNow();

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    if (isSoftwareGl) {
      tick();
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      projectTooltipsNowRef.current = null;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObs.disconnect();
      controls.removeEventListener('start', onControlsStart);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      disposables.forEach((item) => item.dispose());
      if (heatmapHandleRef.current) {
        heatmapHandleRef.current.currentTex.dispose();
        heatmapHandleRef.current = null;
      }
      if (userLabelHandleRef.current) {
        userLabelHandleRef.current.currentTex.dispose();
        userLabelHandleRef.current = null;
      }
      repositionUserToDeptRef.current = null;
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const visibleEmployees = useMemo(() => {
    if (productFilter === 'All') return resolvedSpatialEmployees;
    return resolvedSpatialEmployees.filter((e) => e.product === productFilter);
  }, [productFilter, resolvedSpatialEmployees]);

  const selectedModule =
    focusTarget.kind === 'module'
      ? SPATIAL_NODES.find((n) => n.id === focusTarget.id) ?? null
      : null;

  const selectedDept =
    focusTarget.kind === 'department'
      ? SPATIAL_DEPARTMENTS.find((d) => d.id === focusTarget.id) ?? null
      : null;

  const selectedEmployee =
    focusTarget.kind === 'employee'
      ? resolvedSpatialEmployees.find((e) => e.id === focusTarget.id) ?? null
      : null;

  const deptEmployees = selectedDept
    ? resolvedSpatialEmployees.filter((e) => e.departmentId === selectedDept.id)
    : [];

  const currentUserAnim = mapUserProfileToAvatarAnimation(userProfile);
  const selectedIsCurrentUser =
    selectedEmployee !== null &&
    (selectedEmployee.id === 'emp-aarav' || selectedEmployee.name === userProfile.name);

  const activeSoundProfile = useMemo(
    () =>
      resolveSoundscapeProfile({
        focusKind: focusTarget.kind,
        departmentId:
          focusTarget.kind === 'department'
            ? focusTarget.id
            : selectedEmployee?.departmentId,
        product:
          selectedEmployee?.product ??
          (productFilter !== 'All' ? productFilter : undefined),
        moduleId: focusTarget.kind === 'module' ? focusTarget.id : undefined,
        userAnimState: selectedIsCurrentUser ? currentUserAnim : undefined,
      }),
    [focusTarget, selectedEmployee, productFilter, selectedIsCurrentUser, currentUserAnim]
  );

  useEffect(() => {
    soundEngineRef.current?.setProfile(activeSoundProfile);
  }, [activeSoundProfile]);

  const unlockAudioOnFirstGesture = () => {
    if (!soundscapeEnabledRef.current) return;
    const engine = soundEngineRef.current;
    if (engine && !engine.isEnabled()) {
      void engine.setEnabled(true);
    } else {
      engine?.unlockOnGesture();
    }
  };

  const handleToggleSoundscape = () => {
    const next = !soundscapeEnabled;
    setSoundscapeEnabled(next);
    const engine = soundEngineRef.current;
    if (engine) {
      void engine.setEnabled(next).then((started) => {
        if (started) {
          engine.playInteractionClick('soft');
        }
      });
    }
  };

  const handleSelectDepartmentLegend = (dept: SpatialDepartmentZone) => {
    const isAlreadyHighlighted = highlightedDepartmentId === dept.id;
    if (isAlreadyHighlighted) {
      setHighlightedDepartmentId(null);
      setTaskTooltipsVisible(false);
      setFocusTarget({ kind: 'all' });
      transitionActiveRef.current = true;
      soundEngineRef.current?.playInteractionClick('soft');
      return;
    }

    setHighlightedDepartmentId(dept.id);
    setProductFilter('All');
    setDockTab('departments');
    setFocusTarget({ kind: 'department', id: dept.id });
    transitionActiveRef.current = true;
    setTaskTooltipsVisible(true);
    setTooltipCycleKey((k) => k + 1);
    soundEngineRef.current?.playInteractionClick('focus');
  };

  const handleClearDepartmentLegend = () => {
    setHighlightedDepartmentId(null);
    setTaskTooltipsVisible(false);
    setFocusTarget({ kind: 'all' });
    transitionActiveRef.current = true;
    soundEngineRef.current?.playInteractionClick('soft');
  };

  const highlightedDeptMeta = highlightedDepartmentId
    ? SPATIAL_DEPARTMENTS.find((d) => d.id === highlightedDepartmentId) ?? null
    : null;

  return (
    <div
      onPointerDownCapture={unlockAudioOnFirstGesture}
      className="relative flex-1 w-full h-full min-h-[420px] bg-[#EADBC7] overflow-hidden select-none"
    >
      {/* Isolated WebGL Canvas Mount */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Framer Motion Avatar Entrance Overlay on Workspace Join & Department Change */}
      <div className="pointer-events-none fixed top-20 left-1/2 -translate-x-1/2 z-30 flex justify-center">
        <AnimatePresence mode="wait">
          {entranceBanner && (
            <motion.div
              key={`avatar-entrance-${entranceBanner.id}-${entranceBanner.departmentName}`}
              initial={{ opacity: 0, scale: 0.56, y: 18 }}
              animate={{
                opacity: 1,
                scale: [0.56, 1.1, 0.96, 1.02, 1],
                y: [18, -7, 2, -1, 0],
              }}
              exit={{ opacity: 0, scale: 0.88, y: -8 }}
              transition={{
                duration: 0.68,
                ease: [0.22, 1, 0.36, 1],
                times: [0, 0.52, 0.76, 0.9, 1],
              }}
              className="pointer-events-auto flex items-center gap-3 rounded-2xl liquid-glass-webgl px-4 py-2.5 shadow-xl text-slate-900"
            >
              <AvatarIcon variant="hub" size="sm" animateFloat={false} />
              <div className="min-w-0">
                <p className="text-[12.5px] font-semibold text-slate-900 leading-tight whitespace-nowrap">
                  {userProfile.name}{' '}
                  <span className="font-normal text-slate-600">
                    {entranceBanner.reason === 'moved'
                      ? `moved to ${entranceBanner.departmentName} Pod`
                      : `joined ${entranceBanner.departmentName} Pod`}
                  </span>
                </p>
                <p className="text-[11px] font-mono text-[#2563EB] mt-0.5 whitespace-nowrap">
                  {userProfile.status} · {userProfile.activeProduct}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEntranceBanner(null)}
                aria-label="Dismiss avatar entrance notice"
                className="w-6 h-6 rounded-full hover:bg-slate-900/10 flex items-center justify-center text-slate-700 hover:text-slate-900 shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Brief 3D-Projected Project Task Tooltips for Highlighted Department Avatars */}
      <AnimatePresence>
        {activeTooltipEmployees.length > 0 && (
          <div
            aria-live="polite"
            className="pointer-events-none absolute inset-0 overflow-hidden z-10"
          >
            {activeTooltipEmployees.map((emp, idx) => {
              const dept = SPATIAL_DEPARTMENTS.find((d) => d.id === emp.departmentId);
              const productColor = PRODUCT_META[emp.product].hex;
              return (
                <button
                  key={emp.id}
                  type="button"
                  ref={(node) => {
                    if (node) {
                      tooltipRefs.current.set(emp.id, node);
                    } else {
                      tooltipRefs.current.delete(emp.id);
                    }
                  }}
                  onClick={() => {
                    setDockTab('people');
                    setFocusTarget({ kind: 'employee', id: emp.id });
                    soundEngineRef.current?.playInteractionClick('focus');
                  }}
                  style={{
                    opacity: 0,
                  }}
                  className="pointer-events-auto absolute top-0 left-0 w-[224px] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B1A] rounded-2xl"
                >
                  <motion.div
                    initial={{ opacity: 0, scale: 0.72, y: 12 }}
                    animate={{
                      opacity: 1,
                      scale: [0.72, 1.07, 0.98, 1],
                      y: [12, -3, 0, 0],
                    }}
                    exit={{ opacity: 0, scale: 0.85, y: 6 }}
                    transition={{
                      duration: 0.5,
                      delay: idx * 0.05,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    style={{ borderColor: dept?.hex ?? '#EA580C' }}
                    className="rounded-2xl liquid-glass-webgl border px-3 py-2 shadow-lg hover:bg-white transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11.5px] font-semibold text-slate-900">
                      <span className="truncate">{emp.name}</span>
                      <span
                        className="font-mono text-[10.5px] shrink-0"
                        style={{ color: productColor }}
                      >
                        {emp.product}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] font-mono text-[#2563EB] truncate">
                      {emp.workItemRef}
                    </p>
                    <p className="mt-1 text-[11.5px] text-slate-600 leading-snug line-clamp-2">
                      {emp.taskTitle}
                    </p>
                  </motion.div>
                </button>
              );
            })}
          </div>
        )}
      </AnimatePresence>

      {contextLost && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#EADBC7] text-slate-900 p-6 text-center">
          <p className="font-display text-[18px] font-semibold">
            3D Studio Floor Paused
          </p>
          <p className="text-[13px] text-slate-600 mt-1 max-w-md">
            WebGL context is unavailable in this session. You can continue navigating all Ops Pilot modules directly.
          </p>
        </div>
      )}

      {/* Top HUD Cards (Specular liquid-glass-webgl, zero backdrop-filter over WebGL canvas) */}
      <div className="absolute top-4 left-4 right-4 flex items-start justify-between gap-4 pointer-events-none z-20">
        <div className="flex flex-col items-start gap-2.5 max-w-md min-w-0">
          <div className="pointer-events-auto rounded-2xl liquid-glass-webgl px-4 py-2.5 w-full text-slate-900">
            {selectedEmployee ? (
              <>
                <p className="font-display text-[14px] font-semibold text-slate-900">
                  {selectedEmployee.name}
                  {selectedIsCurrentUser ? ' (You)' : ''}{' '}
                  <span className="font-normal text-slate-600">
                    · {selectedEmployee.departmentName}
                  </span>
                </p>
                <p className="text-[12px] text-slate-700 mt-0.5 leading-snug">
                  Working in{' '}
                  <span
                    className="font-semibold"
                    style={{ color: PRODUCT_META[selectedEmployee.product].hex }}
                  >
                    {PRODUCT_META[selectedEmployee.product].label}
                  </span>{' '}
                  (<span className="font-mono">{selectedEmployee.workItemRef}</span>) —{' '}
                  {selectedEmployee.taskTitle}
                </p>
                <p className="text-[11.5px] text-[#2563EB] mt-1 font-mono font-medium">
                  {selectedIsCurrentUser
                    ? `Status: ${userProfile.status} · 3D Avatar: ${ANIMATION_LABELS[currentUserAnim]}`
                    : `Activity: ${selectedEmployee.activityState} · 3D Avatar: ${ANIMATION_LABELS[mapEmployeeActivityToAnimationState(selectedEmployee)]}`}
                </p>
              </>
            ) : selectedDept ? (
              <>
                <p className="font-display text-[14px] font-semibold text-slate-900">
                  {selectedDept.name} Studio Pod
                </p>
                <p className="text-[12px] text-slate-700 mt-0.5 leading-snug">
                  {deptEmployees
                    .map((e) => `${e.name.split(' ')[0]} (${PRODUCT_META[e.product].label})`)
                    .join(' · ')}
                </p>
              </>
            ) : selectedModule ? (
              <>
                <p className="font-display text-[14px] font-semibold text-slate-900">
                  {selectedModule.label}
                </p>
                <p className="text-[12px] text-slate-600 mt-0.5 leading-snug">
                  {selectedModule.subtitle}
                </p>
              </>
            ) : (
              <>
                <p className="font-display text-[14px] font-semibold text-slate-900">
                  Ops Pilot Sunlit 3D Studio
                </p>
                <p className="text-[12px] text-slate-600 mt-0.5 leading-snug">
                  5 department pods & 11 colleagues active around the sunlit studio workbench.
                </p>
                <p className="text-[11.5px] text-[#2563EB] mt-1 font-mono font-medium">
                  You ({userProfile.name}): {userProfile.status} · Avatar: {ANIMATION_LABELS[currentUserAnim]}
                </p>
              </>
            )}
            <div className="mt-2 pt-1.5 border-t border-slate-900/10 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <SunMedium className="w-3.5 h-3.5 text-[#EA580C] shrink-0" />
                <span>
                  {dynamicLighting.activeDepartmentName} Light · Ambient{' '}
                  {dynamicLighting.ambientIntensity.toFixed(2)}
                </span>
              </span>
              <span className="text-slate-700">
                Shadow {dynamicLighting.shadowSoftnessLabel} ({dynamicLighting.orgActivityPercent}% org)
              </span>
            </div>
          </div>

          {/* Interactive Floating Department Legend Key & Activity Heatmap Toggle */}
          <section
            aria-label="Department Legend"
            className="pointer-events-auto w-[274px] rounded-2xl liquid-glass-webgl px-3.5 py-2.5 text-slate-900"
          >
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setLegendExpanded((prev) => !prev)}
                aria-expanded={legendExpanded}
                className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-slate-900 hover:text-[#EA580C] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B1A] rounded"
              >
                <Layers className="w-3.5 h-3.5 text-[#EA580C] shrink-0" />
                <span>Department Legend</span>
                {legendExpanded ? (
                  <ChevronUp className="w-3.5 h-3.5 text-slate-700" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 text-slate-700" />
                )}
              </button>

              {highlightedDeptMeta && (
                <button
                  type="button"
                  onClick={handleClearDepartmentLegend}
                  aria-label="Clear department highlight"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium text-slate-600 hover:text-slate-900 hover:bg-white/80 transition-colors whitespace-nowrap"
                >
                  <X className="w-3 h-3" />
                  <span>Clear</span>
                </button>
              )}
            </div>

            {legendExpanded && (
              <div className="mt-2 space-y-1.5">
                <div className="pb-1.5 border-b border-slate-900/10 space-y-1.5">
                  <button
                    type="button"
                    aria-pressed={heatmapEnabled}
                    onClick={() => {
                      setHeatmapEnabled((prev) => !prev);
                      soundEngineRef.current?.playInteractionClick('soft');
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border text-[11.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B1A] ${
                      heatmapEnabled
                        ? 'bg-[#EA580C]/15 border-[#EA580C]/45 text-[#C2410C]'
                        : 'bg-white/55 border-white/75 text-slate-700 hover:bg-white/85'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Flame
                        className={`w-3.5 h-3.5 shrink-0 ${
                          heatmapEnabled ? 'text-[#EA580C]' : 'text-slate-700'
                        }`}
                      />
                      <span>Activity Heatmap</span>
                    </span>
                    <span className="font-mono text-[10.5px] uppercase tracking-wider">
                      {heatmapEnabled ? 'On' : 'Off'}
                    </span>
                  </button>

                  {heatmapEnabled && (
                    <div className="px-1 flex items-center gap-2 text-[10px] font-mono text-slate-600">
                      <span>Low</span>
                      <div
                        aria-hidden="true"
                        className="flex-1 h-1.5 rounded-full bg-gradient-to-r from-[#0EA5E9] via-[#F59E0B] to-[#EA580C]"
                      />
                      <span className="text-[#C2410C]">Peak</span>
                    </div>
                  )}
                </div>

                <div className="space-y-1">
                  {SPATIAL_DEPARTMENTS.map((dept) => {
                    const isHighlighted = highlightedDepartmentId === dept.id;
                    const count = resolvedSpatialEmployees.filter(
                      (e) => e.departmentId === dept.id
                    ).length;
                    const heatMetric = departmentHeatMetrics.find(
                      (m) => m.departmentId === dept.id
                    );
                    return (
                      <button
                        key={dept.id}
                        type="button"
                        onClick={() => handleSelectDepartmentLegend(dept)}
                        aria-pressed={isHighlighted}
                        style={
                          isHighlighted
                            ? { borderColor: dept.hex }
                            : undefined
                        }
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border text-left text-[12px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B1A] ${
                          isHighlighted
                            ? 'bg-white/95 text-slate-900 font-semibold shadow-xs'
                            : 'border-transparent text-slate-700 hover:bg-white/65 hover:text-slate-900'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span
                            aria-hidden="true"
                            className="w-2.5 h-2.5 rounded-sm shrink-0"
                            style={{ backgroundColor: dept.hex }}
                          />
                          <span className="truncate">{dept.name}</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-[10.5px] shrink-0">
                          {heatmapEnabled && heatMetric ? (
                            <>
                              <span className="text-slate-700">
                                {heatMetric.activeTasksCount} active
                              </span>
                              <span style={{ color: heatMetric.thermalHex }}>
                                {heatMetric.heatPercent}%
                              </span>
                            </>
                          ) : (
                            <span className="text-slate-700">{count}</span>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {highlightedDeptMeta && !taskTooltipsVisible && (
                  <button
                    type="button"
                    onClick={() => {
                      setTaskTooltipsVisible(true);
                      setTooltipCycleKey((k) => k + 1);
                      soundEngineRef.current?.playInteractionClick('soft');
                    }}
                    className="w-full mt-1 px-2.5 py-1 rounded-xl bg-white/75 hover:bg-white text-[11px] font-medium text-[#EA580C] transition-colors text-center"
                  >
                    Show {highlightedDeptMeta.name} tasks
                  </button>
                )}
              </div>
            )}
          </section>
        </div>

        <div className="pointer-events-auto flex items-center gap-2 shrink-0 flex-wrap justify-end">
          <button
            type="button"
            onClick={handleToggleSoundscape}
            aria-pressed={soundscapeEnabled}
            title={
              soundscapeEnabled
                ? `Spatial Audio Active: ${activeSoundProfile.label}`
                : 'Enable spatial ambient soundscape'
            }
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-full liquid-glass-webgl border text-[12px] font-medium transition-colors whitespace-nowrap ${
              soundscapeEnabled
                ? 'border-[#2563EB]/45 text-[#1E3A8A]'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {soundscapeEnabled ? (
              <Volume2 className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="hidden sm:inline">
              {soundscapeEnabled ? activeSoundProfile.label : 'Audio Muted'}
            </span>
          </button>
          {selectedEmployee && onAskRovo && (
            <button
              type="button"
              onClick={() => {
                soundEngineRef.current?.playInteractionClick('soft');
                onAskRovo(
                  `Summarize what ${selectedEmployee.name} (${selectedEmployee.departmentName}) is working on in ${PRODUCT_META[selectedEmployee.product].label} (${selectedEmployee.workItemRef}) and any related Ops Pilot context.`
                );
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full liquid-glass-webgl text-slate-900 text-[12px] font-medium hover:bg-white transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#EA580C]" />
              <span>Ask Ops Pilot AI</span>
            </button>
          )}
          {(selectedEmployee || selectedDept || selectedModule) && (
            <button
              type="button"
              onClick={() => {
                soundEngineRef.current?.playInteractionClick('soft');
                onJumpToModule(
                  selectedEmployee?.threadId ??
                    selectedDept?.threadId ??
                    selectedModule?.threadId ??
                    'thread-hub',
                  selectedModule ? 'workbench' : 'conversation'
                );
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#EA580C] hover:bg-[#C2410C] text-white text-[12.5px] font-medium shadow-md transition-colors whitespace-nowrap"
            >
              <span>
                Open{' '}
                {selectedEmployee
                  ? selectedEmployee.departmentName
                  : selectedDept
                    ? selectedDept.name
                    : selectedModule?.label}
              </span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose3D}
            className="px-3.5 py-2 rounded-full liquid-glass-webgl hover:bg-white text-slate-900 text-[12.5px] font-medium transition-colors whitespace-nowrap"
          >
            Back to View
          </button>
        </div>
      </div>

      {/* Collapsible Unified Bottom Control Dock */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 max-w-[95vw] flex flex-col items-center z-20">
        <button
          type="button"
          onClick={() => setDockCollapsed((prev) => !prev)}
          aria-label={dockCollapsed ? 'Show 3D floor controls' : 'Hide 3D floor controls'}
          className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-t-xl liquid-glass-webgl border-b-0 text-[11.5px] font-medium text-slate-700 hover:text-slate-900 transition-colors whitespace-nowrap"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              <span>Show Org & Tool Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span>Hide Controls</span>
            </>
          )}
        </button>

        {!dockCollapsed && (
          <div className="rounded-2xl liquid-glass-webgl px-3.5 py-2.5 shadow-xl space-y-1.5 max-w-full text-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-slate-900/10">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setFocusTarget({ kind: 'all' });
                    setHighlightedDepartmentId(null);
                    setTaskTooltipsVisible(false);
                    setProductFilter('All');
                    transitionActiveRef.current = true;
                    soundEngineRef.current?.playInteractionClick('soft');
                  }}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11.5px] font-medium transition-colors whitespace-nowrap ${
                    focusTarget.kind === 'all' &&
                    productFilter === 'All' &&
                    highlightedDepartmentId === null
                      ? 'bg-[#EA580C] text-white'
                      : 'text-slate-700 hover:bg-white/75'
                  }`}
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Full Studio</span>
                </button>
                {(
                  [
                    { id: 'people', label: 'Colleagues (11)' },
                    { id: 'departments', label: 'Departments (5)' },
                    { id: 'modules', label: 'Modules (6)' },
                    { id: 'lighting', label: 'Lighting' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setDockTab(tab.id);
                      soundEngineRef.current?.playInteractionClick('soft');
                    }}
                    className={`px-2.5 py-1 rounded-full text-[11.5px] font-medium transition-colors whitespace-nowrap ${
                      dockTab === tab.id
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {dockTab === 'people' && (
                <div className="flex flex-wrap items-center gap-1">
                  {(['All', 'Jira', 'Loom', 'Slack', 'Confluence', 'Bitbucket', 'JSM'] as const).map(
                    (tool) => (
                      <button
                        key={tool}
                        type="button"
                        onClick={() => {
                          setHighlightedDepartmentId(null);
                          setTaskTooltipsVisible(false);
                          setProductFilter(tool);
                          soundEngineRef.current?.playInteractionClick('soft');
                          if (tool !== 'All') {
                            const firstMatch = SPATIAL_EMPLOYEES.find(
                              (e) => e.product === tool
                            );
                            if (firstMatch) {
                              setFocusTarget({ kind: 'employee', id: firstMatch.id });
                            }
                          }
                        }}
                        className={`px-2 py-0.5 rounded-full text-[11px] font-medium transition-colors whitespace-nowrap ${
                          productFilter === tool
                            ? 'bg-[#EA580C]/15 text-[#C2410C] border border-[#EA580C]/45'
                            : 'text-slate-600 hover:text-slate-900 hover:bg-white/65'
                        }`}
                      >
                        {tool === 'All' ? 'All' : PRODUCT_META[tool].label}
                      </button>
                    )
                  )}
                </div>
              )}
            </div>

            {(onUpdateUserStatus || onUpdateUserDepartment) && (
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 pb-1 border-b border-slate-900/10">
                {onUpdateUserStatus && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-medium text-slate-600 shrink-0">
                      My Status:
                    </span>
                    {USER_STATUS_PRESETS.map((preset) => {
                      const isActive = userProfile.status === preset.status;
                      return (
                        <button
                          key={preset.status}
                          type="button"
                          onClick={() => {
                            onUpdateUserStatus(preset.status, preset.activity);
                            setDockTab('people');
                            setFocusTarget({ kind: 'employee', id: 'emp-aarav' });
                            soundEngineRef.current?.playInteractionClick(
                              preset.status === 'Pushing Code'
                                ? 'jump'
                                : preset.status === 'Away'
                                  ? 'sleep'
                                  : 'focus'
                            );
                          }}
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium transition-colors whitespace-nowrap ${
                            isActive
                              ? 'bg-[#EA580C] text-white'
                              : 'bg-white/65 text-slate-700 hover:bg-white hover:text-slate-900'
                          }`}
                        >
                          {preset.shortLabel}
                        </button>
                      );
                    })}
                  </div>
                )}

                {onUpdateUserDepartment && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <label
                      htmlFor="spatial-user-department"
                      className="text-[11px] font-medium text-slate-600 whitespace-nowrap"
                    >
                      My Dept:
                    </label>
                    <select
                      id="spatial-user-department"
                      value={userProfile.department}
                      onChange={(e) => {
                        onUpdateUserDepartment(e.target.value as Department);
                        setDockTab('people');
                      }}
                      className="px-2.5 py-0.5 rounded-full bg-white/80 border border-slate-900/15 text-[11px] font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#EA580C]/40"
                    >
                      {ALL_DEPARTMENTS.map((dept) => (
                        <option key={dept} value={dept}>
                          {dept}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center gap-1.5 overflow-x-auto workspace-scroll pb-0.5">
              {dockTab === 'people' && (
                <AnimatePresence mode="popLayout">
                  {visibleEmployees.map((emp, idx) => {
                    const active =
                      focusTarget.kind === 'employee' && focusTarget.id === emp.id;
                    const pMeta = PRODUCT_META[emp.product];
                    return (
                      <motion.button
                        key={`${emp.id}-${emp.id === 'emp-aarav' ? entranceEpoch : 'base'}`}
                        layout
                        type="button"
                        initial={{ opacity: 0, scale: 0.72, y: 10 }}
                        animate={{
                          opacity: 1,
                          scale: [0.72, 1.09, 0.97, 1],
                          y: [10, -3, 0, 0],
                        }}
                        exit={{ opacity: 0, scale: 0.76, y: 6 }}
                        transition={{
                          duration: 0.48,
                          delay: emp.id === 'emp-aarav' ? 0 : Math.min(idx * 0.025, 0.22),
                          ease: [0.22, 1, 0.36, 1],
                        }}
                        onClick={() => {
                          setFocusTarget({ kind: 'employee', id: emp.id });
                          soundEngineRef.current?.playInteractionClick('focus');
                        }}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11.5px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-slate-900 text-white'
                            : 'bg-white/65 text-slate-800 hover:bg-white'
                        }`}
                      >
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: pMeta.hex }}
                        />
                        <span>{emp.name.split(' ')[0]}</span>
                        <span className={active ? 'text-slate-100' : 'text-slate-700'}>
                          · {pMeta.label}
                        </span>
                      </motion.button>
                    );
                  })}
                </AnimatePresence>
              )}

              {dockTab === 'departments' &&
                SPATIAL_DEPARTMENTS.map((dept) => {
                  const active =
                    focusTarget.kind === 'department' && focusTarget.id === dept.id;
                  return (
                    <button
                      key={dept.id}
                      type="button"
                      onClick={() => {
                        handleSelectDepartmentLegend(dept);
                      }}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-slate-900 text-white'
                          : 'bg-white/65 text-slate-800 hover:bg-white'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: dept.hex }}
                      />
                      <span>{dept.name}</span>
                    </button>
                  );
                })}

              {dockTab === 'modules' &&
                SPATIAL_NODES.map((node) => {
                  const active =
                    focusTarget.kind === 'module' && focusTarget.id === node.id;
                  return (
                    <button
                      key={node.id}
                      type="button"
                      onClick={() => {
                        setFocusTarget({ kind: 'module', id: node.id });
                        soundEngineRef.current?.playInteractionClick('focus');
                      }}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-slate-900 text-white'
                          : 'bg-white/65 text-slate-800 hover:bg-white'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: node.hex }}
                      />
                      <span>{node.label}</span>
                    </button>
                  );
                })}

              {dockTab === 'lighting' && (
                <div className="flex flex-wrap items-center gap-3 py-0.5 text-[11.5px] text-slate-800 w-full">
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setManualLightingDeptId(null);
                        setAmbientOffset(0);
                        setShadowSoftnessOffset(0);
                        soundEngineRef.current?.playInteractionClick('soft');
                      }}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors whitespace-nowrap ${
                        manualLightingDeptId === null &&
                        ambientOffset === 0 &&
                        shadowSoftnessOffset === 0
                          ? 'bg-[#EA580C] text-white'
                          : 'bg-white/70 text-slate-700 hover:bg-white'
                      }`}
                    >
                      Auto Dept Sync
                    </button>
                    {SPATIAL_DEPARTMENTS.map((dept) => {
                      const active = dynamicLighting.activeDepartmentId === dept.id;
                      return (
                        <button
                          key={dept.id}
                          type="button"
                          onClick={() => {
                            setManualLightingDeptId(dept.id);
                            soundEngineRef.current?.playInteractionClick('soft');
                          }}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-medium transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-slate-900 text-white'
                              : 'bg-white/65 text-slate-700 hover:bg-white'
                          }`}
                        >
                          <span
                            className="w-1.5 h-1.5 rounded-full shrink-0"
                            style={{ backgroundColor: dept.hex }}
                          />
                          <span>{dept.name.split(' ')[0]}</span>
                        </button>
                      );
                    })}
                  </div>

                  <label className="inline-flex items-center gap-2 shrink-0">
                    <span className="font-medium text-slate-700">Ambient</span>
                    <input
                      type="range"
                      min={-0.25}
                      max={0.25}
                      step={0.05}
                      value={ambientOffset}
                      aria-label="Adjust workspace ambient light intensity"
                      onChange={(e) => setAmbientOffset(Number(e.target.value))}
                      className="w-20 accent-[#EA580C] cursor-pointer"
                    />
                    <span className="font-mono tabular-nums text-[11px] text-slate-700 w-9">
                      {dynamicLighting.ambientIntensity.toFixed(2)}
                    </span>
                  </label>

                  <label className="inline-flex items-center gap-2 shrink-0">
                    <span className="font-medium text-slate-700">Shadow Softness</span>
                    <input
                      type="range"
                      min={-1.5}
                      max={2.0}
                      step={0.25}
                      value={shadowSoftnessOffset}
                      aria-label="Adjust workspace shadow softness"
                      onChange={(e) => setShadowSoftnessOffset(Number(e.target.value))}
                      className="w-20 accent-[#2563EB] cursor-pointer"
                    />
                    <span className="font-mono tabular-nums text-[11px] text-slate-700">
                      {dynamicLighting.shadowRadius.toFixed(1)}px ({dynamicLighting.orgActivityLabel})
                    </span>
                  </label>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
