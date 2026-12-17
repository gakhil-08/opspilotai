export function validateLoginForm(params: {
  mode: 'signin' | 'join';
  email: string;
  password: string;
  fullName?: string;
}): string | null {
  const email = params.email.trim();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return 'Enter a valid work or personal email address.';
  }
  if (params.password.length < 12) {
    return 'Password must be at least 12 symbols long.';
  }
  if (
    params.mode === 'join' &&
    params.fullName !== undefined &&
    params.fullName.trim().length > 0 &&
    params.fullName.trim().length < 2
  ) {
    return 'Enter your full name (at least 2 characters).';
  }
  return null;
}

export function deriveDisplayNameFromEmail(email: string): {
  name: string;
  initials: string;
} {
  const local = email.split('@')[0]?.trim() || 'Team Member';
  const parts = local
    .split(/[._-]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) {
    return { name: 'Workspace Member', initials: 'WM' };
  }
  const capitalized = parts.map(
    (part) => part.charAt(0).toUpperCase() + part.slice(1)
  );
  const name = capitalized.join(' ');
  const initials =
    capitalized.length >= 2
      ? `${capitalized[0][0]}${capitalized[1][0]}`.toUpperCase()
      : capitalized[0].slice(0, 2).toUpperCase();
  return { name, initials };
}

import type { WorkspaceTrack } from '../types/campuspilot';

export function inferAccountRole(
  email: string,
  selectedRole?: 'employee' | 'manager'
): 'employee' | 'manager' {
  if (selectedRole) return selectedRole;
  const local = email.split('@')[0]?.trim().toLowerCase() ?? '';
  if (
    local === 'emily' ||
    local.startsWith('emily.') ||
    local.includes('manager') ||
    local.startsWith('lead.') ||
    local.startsWith('director')
  ) {
    return 'manager';
  }
  return 'employee';
}

export function inferWorkspaceTrack(
  email: string,
  selectedTrack?: WorkspaceTrack
): WorkspaceTrack {
  if (selectedTrack) return selectedTrack;
  const role = inferAccountRole(email);
  if (role === 'manager') return 'executive';
  const local = email.split('@')[0]?.trim().toLowerCase() ?? '';
  if (
    local.includes('sales') ||
    local.includes('legal') ||
    local.includes('hr') ||
    local.includes('marketing') ||
    local.includes('finance') ||
    local === 'karan' ||
    local === 'shreya' ||
    local === 'ananya' ||
    local === 'kavita' ||
    local === 'siddharth'
  ) {
    return 'business';
  }
  return 'software';
}
