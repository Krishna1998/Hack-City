/** The current name of Hack City's fictional police service. Normalize legacy save data and AI text. */
export const POLICE_DEPARTMENT_NAME = 'Hack City Police Department';
export const POLICE_BRANDING_INSTRUCTION = 'The fictional police force is HCPD (Hack City Police Department). Always use HCPD for its acronym and hcpd_hq for the precinct landmark.';

export function normalizePoliceBrandingText(text: string): string {
  return text.replace(/vice city police department/gi, POLICE_DEPARTMENT_NAME)
    .replace(/vcpd/gi, old => old === old.toLowerCase() ? 'hcpd' : 'HCPD');
}

/** Applies to JSON data at storage/API boundaries, not the per-frame renderer. */
export function normalizePoliceBranding<T>(value: T): T {
  if (value === null || value === undefined) return value;
  return JSON.parse(normalizePoliceBrandingText(JSON.stringify(value))) as T;
}
