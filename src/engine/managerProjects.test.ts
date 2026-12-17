import assert from 'node:assert/strict';
import test from 'node:test';
import { INITIAL_ISSUES } from '../data/seedData.ts';
import { SPATIAL_EMPLOYEES } from '../data/spatialDirectory.ts';
import {
  buildManagerProjectPortfolio,
  buildManagerTeammatesDirectory,
  buildRovoProjectAnalysisPrompt,
  type ManagerLeaveRecord,
  type ManagerOnboardingRecord,
} from './managerProjects.ts';

const SAMPLE_LEAVES: ManagerLeaveRecord[] = [
  {
    id: 'lv-noah',
    employeeName: 'Noah Mitchell',
    employeeRole: 'Backend Developer',
    initials: 'NM',
    accent: '#0EA5E9',
    kind: 'Sick Leave',
    status: 'Pending',
    startCol: 7,
    spanCols: 4,
  },
  {
    id: 'lv-ethan',
    employeeName: 'Ethan Parker',
    employeeRole: 'Software Engineer',
    initials: 'EP',
    accent: '#F59E0B',
    kind: 'Vacation',
    status: 'Approved',
    startCol: 13,
    spanCols: 3,
  },
];

const SAMPLE_ONBOARDING: ManagerOnboardingRecord[] = [
  {
    id: 'ob-sophia',
    name: 'Sophia Adams',
    role: 'UI/UX Designer',
    department: 'Product',
    initials: 'SA',
    accent: '#EC4899',
    completedTasks: 5,
    totalTasks: 10,
    product: 'Confluence',
  },
];

test('buildManagerTeammatesDirectory merges spatial teammates and new onboarding members with leave tags', () => {
  const dir = buildManagerTeammatesDirectory(
    SPATIAL_EMPLOYEES,
    SAMPLE_ONBOARDING,
    SAMPLE_LEAVES
  );

  assert.equal(dir.length, SPATIAL_EMPLOYEES.length + 1);
  const sophia = dir.find((m) => m.name === 'Sophia Adams');
  assert.ok(sophia, 'Sophia Adams from onboarding should appear in directory');
  assert.equal(sophia.isNewHire, true);
  assert.equal(sophia.onboardingSummary, '5/10 tasks done');
});

test('buildManagerProjectPortfolio computes durations, delays, and Rovo concern summaries', () => {
  const projects = buildManagerProjectPortfolio(
    INITIAL_ISSUES,
    SAMPLE_LEAVES,
    SAMPLE_ONBOARDING
  );

  assert.equal(projects.length, 4);
  const authProj = projects.find((p) => p.code === 'AUTH-V3');
  assert.ok(authProj);
  assert.equal(authProj.durationLabel, '6 weeks');
  assert.equal(authProj.healthStatus, 'Delayed');
  assert.ok(authProj.delayDays >= 3);
  assert.ok(authProj.rovoConcerns.length >= 2);

  const prompt = buildRovoProjectAnalysisPrompt(authProj, projects);
  assert.match(prompt, /AUTH-V3/);
  assert.match(prompt, /6 weeks/);
});
