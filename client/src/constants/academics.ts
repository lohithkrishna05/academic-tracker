/** Keep in sync with server/src/constants/academics.ts. */
export const BRANCHES = [
  { value: 'CSE', label: 'Computer Science (CSE)' },
  { value: 'IT', label: 'Information Technology (IT)' },
  { value: 'AI&DS', label: 'AI & Data Science' },
  { value: 'ECE', label: 'Electronics & Communication (ECE)' },
  { value: 'EEE', label: 'Electrical & Electronics (EEE)' },
  { value: 'EIE', label: 'Electronics & Instrumentation (EIE)' },
  { value: 'ME', label: 'Mechanical (ME)' },
  { value: 'CE', label: 'Civil (CE)' },
  { value: 'CHE', label: 'Chemical (CHE)' },
  { value: 'BT', label: 'Biotechnology (BT)' },
  { value: 'MME', label: 'Metallurgy & Materials (MME)' },
  { value: 'Other', label: 'Other' },
] as const;

export const BRANCH_VALUES = BRANCHES.map((b) => b.value) as [string, ...string[]];

export const YEARS = [1, 2, 3, 4, 5] as const;

export function yearLabel(year?: number) {
  if (!year) return '';
  const suffix = year === 1 ? 'st' : year === 2 ? 'nd' : year === 3 ? 'rd' : 'th';
  return `${year}${suffix} year`;
}

export const ROLL_PATTERN = /^[A-Za-z0-9/-]+$/;
