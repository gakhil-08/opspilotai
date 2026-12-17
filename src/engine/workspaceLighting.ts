import type { Department, UserProfile } from '../types/campuspilot';
import {
  SPATIAL_DEPARTMENTS,
  SPATIAL_EMPLOYEES,
  type DepartmentHeatMetric,
  type SpatialDepartmentZone,
} from '../data/spatialDirectory';

export interface DynamicWorkspaceLightingState {
  activeDepartmentId: string;
  activeDepartmentName: string;
  departmentHex: string;
  departmentActivityScore: number; // 0..1
  orgActivityLevel: number; // 0..1
  orgActivityPercent: number;
  orgActivityLabel: 'Calm Studio' | 'Steady Flow' | 'High Momentum' | 'Peak Surge';
  ambientIntensity: number; // HemisphereLight intensity
  keyLightIntensity: number; // Sun DirectionalLight intensity
  fillLightIntensity: number; // Cool bounce DirectionalLight intensity
  environmentIntensity: number; // Scene PMREM IBL intensity
  lampIntensity: number; // Desk lamp PointLight intensity
  shadowRadius: number; // PCFSoftShadowMap blur radius (softness)
  shadowSoftnessLabel: 'Crisp Focus' | 'Balanced Soft' | 'Diffused Daylight';
  toneMappingExposure: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  keyColorHex: number;
  fillColorHex: number;
  backgroundHex: number;
}

interface DepartmentLightingPreset {
  hemiSkyHex: number;
  hemiGroundHex: number;
  keyColorHex: number;
  fillColorHex: number;
  backgroundHex: number;
  ambientBase: number;
  softnessBase: number;
}

const DEPARTMENT_LIGHTING_PRESETS: Record<string, DepartmentLightingPreset> = {
  'dept-eng': {
    hemiSkyHex: 0xfff8ee,
    hemiGroundHex: 0xc49c6e,
    keyColorHex: 0xfff3de,
    fillColorHex: 0xdbeafe,
    backgroundHex: 0xeadbc7,
    ambientBase: 0.88,
    softnessBase: 2.3,
  },
  'dept-devops': {
    hemiSkyHex: 0xf1f8ff,
    hemiGroundHex: 0xb49678,
    keyColorHex: 0xfff7ec,
    fillColorHex: 0xcbe8ff,
    backgroundHex: 0xe6dac9,
    ambientBase: 0.84,
    softnessBase: 2.0,
  },
  'dept-support': {
    hemiSkyHex: 0xfff5e6,
    hemiGroundHex: 0xca9d6a,
    keyColorHex: 0xffedd6,
    fillColorHex: 0xe2e8ff,
    backgroundHex: 0xecddc8,
    ambientBase: 0.94,
    softnessBase: 2.9,
  },
  'dept-marketing': {
    hemiSkyHex: 0xfff3e0,
    hemiGroundHex: 0xcda271,
    keyColorHex: 0xffe9c8,
    fillColorHex: 0xdcf7ee,
    backgroundHex: 0xeee0cb,
    ambientBase: 0.96,
    softnessBase: 3.1,
  },
  'dept-ops': {
    hemiSkyHex: 0xfdf6ec,
    hemiGroundHex: 0xbfa07b,
    keyColorHex: 0xfff2dc,
    fillColorHex: 0xfde8c8,
    backgroundHex: 0xe9dbc7,
    ambientBase: 0.9,
    softnessBase: 2.6,
  },
};

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function mapDepartmentToSpatialZoneId(department?: Department | null): string {
  switch (department) {
    case 'Engineering':
    case 'Product':
    case 'QA':
      return 'dept-eng';
    case 'DevOps':
      return 'dept-devops';
    case 'Customer Support':
    case 'Sales':
      return 'dept-support';
    case 'Marketing':
      return 'dept-marketing';
    case 'HR':
    case 'Finance':
    case 'Operations':
      return 'dept-ops';
    default:
      return 'dept-eng';
  }
}

export interface ActiveLightingDepartmentInput {
  manualDepartmentId?: string | null;
  highlightedDepartmentId?: string | null;
  focusedDepartmentId?: string | null;
  focusedEmployeeId?: string | null;
  activeThreadDepartment?: Department | null;
  userProfile: Pick<UserProfile, 'department'>;
}

export function resolveActiveLightingDepartmentId(
  input: ActiveLightingDepartmentInput
): string {
  if (input.manualDepartmentId) {
    return input.manualDepartmentId;
  }
  if (input.highlightedDepartmentId) {
    return input.highlightedDepartmentId;
  }
  if (input.focusedDepartmentId) {
    return input.focusedDepartmentId;
  }
  if (input.focusedEmployeeId) {
    const emp = SPATIAL_EMPLOYEES.find((e) => e.id === input.focusedEmployeeId);
    if (emp) return emp.departmentId;
  }
  if (input.activeThreadDepartment) {
    return mapDepartmentToSpatialZoneId(input.activeThreadDepartment);
  }
  return mapDepartmentToSpatialZoneId(input.userProfile.department);
}

export interface DynamicLightingComputeOptions {
  activeDepartmentId: string;
  metrics: DepartmentHeatMetric[];
  userProfile?: Pick<UserProfile, 'status'>;
  ambientOffset?: number; // user fine-tune -0.25..+0.25
  shadowSoftnessOffset?: number; // user fine-tune -1.5..+2.0
}

export function computeDynamicWorkspaceLighting(
  options: DynamicLightingComputeOptions
): DynamicWorkspaceLightingState {
  const {
    activeDepartmentId,
    metrics,
    userProfile,
    ambientOffset = 0,
    shadowSoftnessOffset = 0,
  } = options;

  const zone: SpatialDepartmentZone =
    SPATIAL_DEPARTMENTS.find((d) => d.id === activeDepartmentId) ??
    SPATIAL_DEPARTMENTS[0];
  const preset =
    DEPARTMENT_LIGHTING_PRESETS[zone.id] ?? DEPARTMENT_LIGHTING_PRESETS['dept-eng'];

  const deptMetric =
    metrics.find((m) => m.departmentId === zone.id) ?? metrics[0];
  const departmentActivityScore = clamp(deptMetric?.heatScore ?? 0.55, 0, 1);

  const avgOrgHeat =
    metrics.length > 0
      ? metrics.reduce((acc, m) => acc + m.heatScore, 0) / metrics.length
      : 0.55;

  // User presence subtly weights organization tempo in real time
  const presenceDelta =
    userProfile?.status === 'Pushing Code'
      ? 0.08
      : userProfile?.status === 'Away'
        ? -0.09
        : userProfile?.status === 'Deep Work'
          ? -0.04
          : 0.02;

  const orgActivityLevel = clamp(avgOrgHeat + presenceDelta, 0.12, 1);
  const orgActivityPercent = Math.round(orgActivityLevel * 100);

  const orgActivityLabel: DynamicWorkspaceLightingState['orgActivityLabel'] =
    orgActivityLevel >= 0.72
      ? 'Peak Surge'
      : orgActivityLevel >= 0.54
        ? 'High Momentum'
        : orgActivityLevel >= 0.36
          ? 'Steady Flow'
          : 'Calm Studio';

  const combinedEnergy = departmentActivityScore * 0.6 + orgActivityLevel * 0.4;

  // Ambient intensity lifts with collaborative org/department momentum;
  // balanced mid-studio range avoids over-bright washout or dim murkiness.
  const ambientIntensity = Number(
    clamp(preset.ambientBase * 0.92 + (combinedEnergy - 0.45) * 0.42 + ambientOffset, 0.65, 1.16).toFixed(2)
  );

  const keyLightIntensity = Number(
    clamp(1.88 + departmentActivityScore * 0.36 + orgActivityLevel * 0.1, 1.72, 2.38).toFixed(2)
  );

  const fillLightIntensity = Number(
    clamp(0.64 + orgActivityLevel * 0.32 + ambientOffset * 0.35, 0.56, 1.08).toFixed(2)
  );

  const environmentIntensity = Number(
    clamp(0.56 + combinedEnergy * 0.24 + ambientOffset * 0.2, 0.5, 0.86).toFixed(2)
  );

  // Desk lamp glows slightly warmer during calm/deep-work states
  const lampIntensity = Number(
    clamp(1.68 - orgActivityLevel * 0.28 + (userProfile?.status === 'Deep Work' ? 0.16 : 0), 1.12, 1.9).toFixed(2)
  );

  // Shadow softness (PCFSoftShadowMap blur radius): focused/calm = crisp ~1.8-2.6;
  // high activity/org surge = broad soft bounce daylight ~3.8-5.6
  const shadowRadius = Number(
    clamp(
      preset.softnessBase + combinedEnergy * 2.55 + shadowSoftnessOffset,
      1.2,
      6.0
    ).toFixed(2)
  );

  const shadowSoftnessLabel: DynamicWorkspaceLightingState['shadowSoftnessLabel'] =
    shadowRadius < 2.6
      ? 'Crisp Focus'
      : shadowRadius < 4.1
        ? 'Balanced Soft'
        : 'Diffused Daylight';

  const toneMappingExposure = Number(
    clamp(0.97 + combinedEnergy * 0.06 + ambientOffset * 0.06, 0.94, 1.06).toFixed(2)
  );

  return {
    activeDepartmentId: zone.id,
    activeDepartmentName: zone.name,
    departmentHex: zone.hex,
    departmentActivityScore,
    orgActivityLevel,
    orgActivityPercent,
    orgActivityLabel,
    ambientIntensity,
    keyLightIntensity,
    fillLightIntensity,
    environmentIntensity,
    lampIntensity,
    shadowRadius,
    shadowSoftnessLabel,
    toneMappingExposure,
    hemiSkyHex: preset.hemiSkyHex,
    hemiGroundHex: preset.hemiGroundHex,
    keyColorHex: preset.keyColorHex,
    fillColorHex: preset.fillColorHex,
    backgroundHex: preset.backgroundHex,
  };
}

export interface BackdropVideoLightingConfig {
  filter: string;
  brightness: number;
  contrast: number;
  saturate: number;
  scrimClass: string;
}

/**
 * Tunes the animated workspace video backdrop so bright sky/clouds never
 * blow out translucent Apple Liquid Glass panels while avoiding a dim/murky look.
 */
export function computeBackdropVideoLighting(options: {
  darkMode: boolean;
  department?: Department | null;
  status?: UserProfile['status'];
  surface?: 'hub' | 'manager';
}): BackdropVideoLightingConfig {
  const zoneId = mapDepartmentToSpatialZoneId(options.department);
  const preset =
    DEPARTMENT_LIGHTING_PRESETS[zoneId] ?? DEPARTMENT_LIGHTING_PRESETS['dept-eng'];

  const statusBias =
    options.status === 'Pushing Code'
      ? 0.03
      : options.status === 'Away'
        ? -0.04
        : options.status === 'Deep Work'
          ? -0.02
          : 0;

  if (options.surface === 'manager') {
    if (options.darkMode) {
      const brightness = Number(
        clamp(0.72 + (preset.ambientBase - 0.9) * 0.14 + statusBias, 0.66, 0.78).toFixed(2)
      );
      const contrast = 1.06;
      const saturate = 0.96;
      return {
        filter: `brightness(${brightness}) contrast(${contrast}) saturate(${saturate})`,
        brightness,
        contrast,
        saturate,
        scrimClass:
          'bg-gradient-to-b from-[#05070E]/16 via-[#080C16]/8 to-[#04060B]/22',
      };
    }

    // Manager light mode: natural daylight clarity so the hackathon meadow & characters show clearly through clear glass
    const brightness = Number(
      clamp(0.88 + (preset.ambientBase - 0.9) * 0.14 + statusBias, 0.82, 0.94).toFixed(2)
    );
    const contrast = 1.04;
    const saturate = 0.94;
    return {
      filter: `brightness(${brightness}) contrast(${contrast}) saturate(${saturate})`,
      brightness,
      contrast,
      saturate,
      scrimClass:
        'bg-gradient-to-b from-slate-900/10 via-transparent to-slate-950/18',
    };
  }

  if (options.darkMode) {
    const brightness = Number(
      clamp(0.62 + (preset.ambientBase - 0.9) * 0.12 + statusBias, 0.56, 0.68).toFixed(2)
    );
    const contrast = 1.08;
    const saturate = 0.92;
    return {
      filter: `brightness(${brightness}) contrast(${contrast}) saturate(${saturate})`,
      brightness,
      contrast,
      saturate,
      scrimClass:
        'bg-gradient-to-b from-[#05070E]/22 via-[#080C16]/12 to-[#04060B]/28',
    };
  }

  // Hub light theme: temper bright sky & clouds into a calm mid-tone studio canvas
  const brightness = Number(
    clamp(0.75 + (preset.ambientBase - 0.9) * 0.16 + statusBias, 0.68, 0.81).toFixed(2)
  );
  const contrast = 1.06;
  const saturate = 0.85;
  return {
    filter: `brightness(${brightness}) contrast(${contrast}) saturate(${saturate})`,
    brightness,
    contrast,
    saturate,
    scrimClass:
      'bg-gradient-to-b from-slate-900/24 via-slate-800/14 to-slate-950/28',
  };
}
