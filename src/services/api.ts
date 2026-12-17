import {
  ApiCredentials,
  BootstrapData,
  ClassItem,
  ConstraintItem,
  RuleType,
  SeatingPlanItem,
  StudentItem,
} from '../types';

const STORAGE_URL_KEY = 'benchcraft_api_url';
const STORAGE_TOKEN_KEY = 'benchcraft_api_token';
const THEME_STORAGE_KEY = 'benchcraft_theme';

export function getStoredCredentials(): ApiCredentials | null {
  try {
    const localUrl = localStorage.getItem(STORAGE_URL_KEY);
    const localToken = localStorage.getItem(STORAGE_TOKEN_KEY);
    if (localUrl && localToken) {
      return { url: localUrl, token: localToken, remember: true };
    }
    const sessionUrl = sessionStorage.getItem(STORAGE_URL_KEY);
    const sessionToken = sessionStorage.getItem(STORAGE_TOKEN_KEY);
    if (sessionUrl && sessionToken) {
      return { url: sessionUrl, token: sessionToken, remember: false };
    }
  } catch {
    // Ignore storage access errors in restricted contexts
  }
  return null;
}

export function saveStoredCredentials(creds: ApiCredentials): void {
  try {
    localStorage.removeItem(STORAGE_URL_KEY);
    localStorage.removeItem(STORAGE_TOKEN_KEY);
    sessionStorage.removeItem(STORAGE_URL_KEY);
    sessionStorage.removeItem(STORAGE_TOKEN_KEY);

    const target = creds.remember ? localStorage : sessionStorage;
    target.setItem(STORAGE_URL_KEY, creds.url.trim());
    target.setItem(STORAGE_TOKEN_KEY, creds.token.trim());
  } catch {
    // Ignore storage errors
  }
}

export function clearStoredCredentials(): void {
  try {
    localStorage.removeItem(STORAGE_URL_KEY);
    localStorage.removeItem(STORAGE_TOKEN_KEY);
    sessionStorage.removeItem(STORAGE_URL_KEY);
    sessionStorage.removeItem(STORAGE_TOKEN_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function getStoredTheme(): 'light' | 'dark' {
  try {
    const val = localStorage.getItem(THEME_STORAGE_KEY);
    if (val === 'dark' || val === 'light') return val;
  } catch {
    // Ignore
  }
  return 'light';
}

export function saveStoredTheme(theme: 'light' | 'dark'): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore
  }
}

export class ApiError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ApiError';
  }
}

async function callAppsScript<T>(
  url: string,
  token: string,
  action: string,
  payload: Record<string, unknown> = {}
): Promise<T> {
  const cleanUrl = url.trim();
  const cleanToken = token.trim();

  if (!cleanUrl) {
    throw new ApiError('Apps Script Web App URL is required.');
  }
  if (!cleanToken) {
    throw new ApiError('Secret Access Token is required.');
  }

  let response: Response;
  try {
    response = await fetch(cleanUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      redirect: 'follow',
      body: JSON.stringify({ action, token: cleanToken, payload }),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Network request failed';
    throw new ApiError(`Unable to reach Apps Script endpoint: ${msg}`);
  }

  if (!response.ok) {
    throw new ApiError(`Server responded with HTTP ${response.status} ${response.statusText}`);
  }

  let json: unknown;
  try {
    json = await response.json();
  } catch {
    throw new ApiError(
      'Received an invalid response from Apps Script. Verify the deployment URL ends with /exec and grants access to Anyone.'
    );
  }

  if (typeof json !== 'object' || json === null) {
    throw new ApiError('Unexpected response format from Apps Script.');
  }

  const record = json as { ok?: boolean; error?: string; message?: string; data?: T };
  if (!record.ok) {
    throw new ApiError(record.error || record.message || `Action "${action}" failed.`);
  }

  return record.data as T;
}

function parseJsonArray<T>(val: unknown, fallback: T[]): T[] {
  if (Array.isArray(val)) return val as T[];
  if (typeof val === 'string' && val.trim()) {
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? (parsed as T[]) : fallback;
    } catch {
      return fallback;
    }
  }
  return fallback;
}

function parseJsonRecord(val: unknown): Record<string, string> {
  if (typeof val === 'object' && val !== null && !Array.isArray(val)) {
    return val as Record<string, string>;
  }
  if (typeof val === 'string' && val.trim()) {
    try {
      const parsed = JSON.parse(val);
      if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
        return parsed as Record<string, string>;
      }
    } catch {
      return {};
    }
  }
  return {};
}

export function normalizeClassItem(raw: ClassItem): ClassItem {
  return {
    ...raw,
    class_id: String(raw.class_id),
    class_name: String(raw.class_name || 'Untitled Class'),
    rows: Math.max(1, Math.min(15, Number(raw.rows) || 4)),
    bench_blocks: parseJsonArray<number>(raw.bench_blocks, [2, 2, 2]).map((n) =>
      Math.max(1, Math.min(6, Number(n) || 2))
    ),
    disabled_seats: parseJsonArray<string>(raw.disabled_seats, []).map(String),
    created_at: String(raw.created_at || ''),
    updated_at: String(raw.updated_at || ''),
  };
}

export function normalizeStudentItem(raw: StudentItem): StudentItem {
  return {
    ...raw,
    student_id: String(raw.student_id),
    class_id: String(raw.class_id),
    student_name: String(raw.student_name || '').trim(),
    pinned_seat: raw.pinned_seat ? String(raw.pinned_seat).trim() : '',
    created_at: String(raw.created_at || ''),
    updated_at: String(raw.updated_at || ''),
  };
}

export function normalizeConstraintItem(raw: ConstraintItem): ConstraintItem {
  return {
    ...raw,
    constraint_id: String(raw.constraint_id),
    class_id: String(raw.class_id),
    rule_type: raw.rule_type === 'SEPARATE' ? 'SEPARATE' : 'TOGETHER',
    student_ids: parseJsonArray<string>(raw.student_ids, []).map(String),
    created_at: String(raw.created_at || ''),
  };
}

export function normalizeSeatingPlanItem(raw: SeatingPlanItem): SeatingPlanItem {
  return {
    ...raw,
    plan_id: String(raw.plan_id),
    class_id: String(raw.class_id),
    label: String(raw.label || 'Untitled Plan'),
    assignments: parseJsonRecord(raw.assignments),
    created_at: String(raw.created_at || ''),
  };
}

export const benchcraftApi = {
  async ping(url: string, token: string): Promise<void> {
    await callAppsScript<unknown>(url, token, 'ping', {});
  },

  async bootstrap(url: string, token: string): Promise<BootstrapData> {
    const data = await callAppsScript<BootstrapData>(url, token, 'bootstrap', {});
    return {
      classes: (data?.classes || []).map(normalizeClassItem),
      students: (data?.students || []).map(normalizeStudentItem),
      constraints: (data?.constraints || []).map(normalizeConstraintItem),
      history: (data?.history || []).map(normalizeSeatingPlanItem),
    };
  },

  async saveClass(
    url: string,
    token: string,
    payload: {
      class_id?: string;
      class_name: string;
      rows: number;
      bench_blocks: number[];
      disabled_seats: string[];
    }
  ): Promise<ClassItem> {
    const res = await callAppsScript<ClassItem | { class: ClassItem }>(url, token, 'saveClass', payload);
    const item = 'class' in res ? res.class : res;
    return normalizeClassItem(item);
  },

  async deleteClass(url: string, token: string, class_id: string): Promise<void> {
    await callAppsScript<unknown>(url, token, 'deleteClass', { class_id });
  },

  async upsertStudents(
    url: string,
    token: string,
    payload: {
      class_id: string;
      students: Array<{ student_id?: string; student_name: string; pinned_seat?: string }>;
    }
  ): Promise<StudentItem[]> {
    const res = await callAppsScript<StudentItem[] | { students: StudentItem[] }>(
      url,
      token,
      'upsertStudents',
      payload
    );
    const list = Array.isArray(res) ? res : res?.students || [];
    return list.map(normalizeStudentItem);
  },

  async deleteStudent(
    url: string,
    token: string,
    payload: { student_id?: string; student_ids?: string[] }
  ): Promise<void> {
    await callAppsScript<unknown>(url, token, 'deleteStudent', payload);
  },

  async saveConstraint(
    url: string,
    token: string,
    payload: {
      constraint_id?: string;
      class_id: string;
      rule_type: RuleType;
      student_ids: string[];
    }
  ): Promise<ConstraintItem> {
    const res = await callAppsScript<ConstraintItem | { constraint: ConstraintItem }>(
      url,
      token,
      'saveConstraint',
      payload
    );
    const item = 'constraint' in res ? res.constraint : res;
    return normalizeConstraintItem(item);
  },

  async deleteConstraint(url: string, token: string, constraint_id: string): Promise<void> {
    await callAppsScript<unknown>(url, token, 'deleteConstraint', { constraint_id });
  },

  async saveSeatingPlan(
    url: string,
    token: string,
    payload: {
      plan_id?: string;
      class_id: string;
      label: string;
      assignments: Record<string, string>;
    }
  ): Promise<SeatingPlanItem> {
    const res = await callAppsScript<SeatingPlanItem | { plan: SeatingPlanItem }>(
      url,
      token,
      'saveSeatingPlan',
      payload
    );
    const item = 'plan' in res ? res.plan : res;
    return normalizeSeatingPlanItem(item);
  },

  async deleteSeatingPlan(url: string, token: string, plan_id: string): Promise<void> {
    await callAppsScript<unknown>(url, token, 'deleteSeatingPlan', { plan_id });
  },
};
