export interface ClassItem {
  class_id: string;
  class_name: string;
  rows: number;
  bench_blocks: number[];
  disabled_seats: string[];
  created_at: string;
  updated_at: string;
}

export interface StudentItem {
  student_id: string;
  class_id: string;
  student_name: string;
  pinned_seat: string;
  created_at: string;
  updated_at: string;
}

export type RuleType = 'TOGETHER' | 'SEPARATE';

export interface ConstraintItem {
  constraint_id: string;
  class_id: string;
  rule_type: RuleType;
  student_ids: string[];
  created_at: string;
}

export interface SeatingPlanItem {
  plan_id: string;
  class_id: string;
  label: string;
  assignments: Record<string, string>; // seatKey -> student_id
  created_at: string;
}

export interface BootstrapData {
  classes: ClassItem[];
  students: StudentItem[];
  constraints: ConstraintItem[];
  history: SeatingPlanItem[];
}

export interface ApiCredentials {
  url: string;
  token: string;
  remember: boolean;
}

export type SyncStatus = 'synced' | 'saving' | 'error';

export type WorkspaceTab = 'classroom' | 'rules' | 'studio';

export interface SeatCoord {
  key: string; // r{row}_b{block}_s{seat}
  row: number;
  block: number;
  seat: number;
  col: number; // flat horizontal index across all blocks in that row
  disabled: boolean;
}

export interface PrevalidationIssue {
  code:
    | 'CAPACITY_SHORTAGE'
    | 'DIRECT_CONTRADICTION'
    | 'CLUSTER_OVERFLOW'
    | 'PIN_CLUSTER_CONFLICT'
    | 'PIN_SEPARATE_ADJACENT'
    | 'INVALID_PIN_SEAT'
    | 'DUPLICATE_PIN_SEAT';
  message: string;
  constraintIds: string[];
  studentIds: string[];
}

export interface SolverViolation {
  constraintId: string;
  ruleType: RuleType;
  studentIds: string[];
  message: string;
}

export interface SolverResult {
  ok: boolean;
  assignments: Record<string, string>; // seatKey -> student_id
  error?: string;
  issues?: PrevalidationIssue[];
  clusterMap: Record<string, number>; // student_id -> 1-based group index for TOGETHER clusters (k >= 2)
  elapsedMs: number;
  candidatesEvaluated?: number;
}
