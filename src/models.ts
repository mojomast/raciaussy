export type RaciRole = "R" | "A" | "C" | "I";

export interface Member {
  id: string;
  name: string;
  access?: string[];
  capacity?: number;
  notes?: string;
}

export interface Assignment {
  member: string;
  role: RaciRole;
  temporaryUntil?: string;
  rationale?: string;
}

export interface TaskRow {
  id: string;
  domain: string;
  outcome: string;
  cadence?: string;
  status?: "active" | "parked" | "paused";
  affectedPeople?: string[];
  requiredAccess?: string[];
  missConsequence?: "low" | "medium" | "high" | "critical";
  assignments: Assignment[];
  consultTrigger?: string;
  informTrigger?: string;
  escalationTrigger?: string;
}

export interface RaciaPlan {
  household: string;
  members: Member[];
  tasks: TaskRow[];
}

export type FindingSeverity = "info" | "warning" | "critical";

export interface Finding {
  taskId?: string;
  member?: string;
  severity: FindingSeverity;
  code: string;
  message: string;
  suggestion: string;
}

export interface LoadReport {
  member: string;
  accountable: number;
  responsible: number;
  consulted: number;
  informed: number;
  invisibleLoadIndex: number;
  flags: string[];
}

export interface AnalysisReport {
  household: string;
  taskCount: number;
  activeTaskCount: number;
  findings: Finding[];
  loads: LoadReport[];
  matrix: Array<{
    taskId: string;
    domain: string;
    outcome: string;
    responsible: string[];
    accountable: string[];
    consulted: string[];
    informed: string[];
  }>;
  score: number;
}
