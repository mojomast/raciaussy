import { AnalysisReport, Finding, LoadReport, Member, RaciaPlan, RaciRole, TaskRow } from "./models.js";

const ROLE_ORDER: RaciRole[] = ["R", "A", "C", "I"];

function uniq(values: string[]): string[] {
  return [...new Set(values.filter(Boolean))];
}

function membersById(members: Member[]): Map<string, Member> {
  return new Map(members.map((member) => [member.id, member]));
}

function roleMembers(task: TaskRow, role: RaciRole): string[] {
  return uniq(task.assignments.filter((assignment) => assignment.role === role).map((assignment) => assignment.member));
}

function assignmentRoles(task: TaskRow, member: string): RaciRole[] {
  return uniq(task.assignments.filter((assignment) => assignment.member === member).map((assignment) => assignment.role)) as RaciRole[];
}

function isActive(task: TaskRow): boolean {
  return (task.status ?? "active") === "active";
}

function hasAccess(member: Member | undefined, required: string): boolean {
  if (!member) return false;
  const access = member.access ?? [];
  return access.includes(required) || access.includes("all") || access.includes("owner");
}

function severityWeight(severity: Finding["severity"]): number {
  if (severity === "critical") return 12;
  if (severity === "warning") return 6;
  return 2;
}

export function analyzePlan(plan: RaciaPlan): AnalysisReport {
  const memberMap = membersById(plan.members);
  const findings: Finding[] = [];
  const activeTasks = plan.tasks.filter(isActive);

  for (const task of plan.tasks) {
    const accountable = roleMembers(task, "A");
    const responsible = roleMembers(task, "R");
    const consulted = roleMembers(task, "C");
    const informed = roleMembers(task, "I");
    const active = isActive(task);

    for (const assignment of task.assignments) {
      if (!memberMap.has(assignment.member)) {
        findings.push({
          taskId: task.id,
          member: assignment.member,
          severity: "critical",
          code: "unknown-member",
          message: `${assignment.member} is assigned to ${task.outcome} but is not listed as a household member.`,
          suggestion: "Add the person to members or remove the assignment.",
        });
      }
    }

    if (active && accountable.length === 0) {
      findings.push({
        taskId: task.id,
        severity: "critical",
        code: "missing-accountable",
        message: `${task.outcome} has no accountable owner, so everyone may assume someone else notices completion.`,
        suggestion: "Choose exactly one person as Accountable; helpers can stay Responsible.",
      });
    }

    if (active && accountable.length > 1) {
      findings.push({
        taskId: task.id,
        severity: "critical",
        code: "multiple-accountable",
        message: `${task.outcome} has ${accountable.length} accountable owners (${accountable.join(", ")}), creating split ownership.`,
        suggestion: "Keep one Accountable owner and move the others to Responsible or Consulted.",
      });
    }

    if (active && responsible.length === 0) {
      findings.push({
        taskId: task.id,
        severity: "warning",
        code: "missing-responsible",
        message: `${task.outcome} has an accountable owner but no Responsible doer listed.`,
        suggestion: "Add one or more Responsible people who do the concrete work step.",
      });
    }

    if (active && responsible.length >= Math.max(3, plan.members.length) && plan.members.length > 1) {
      findings.push({
        taskId: task.id,
        severity: "warning",
        code: "everyone-responsible",
        message: `${task.outcome} lists nearly everyone as Responsible, which often hides who actually starts the work.`,
        suggestion: "Name the usual doer(s), then use Consulted/Informed for the rest.",
      });
    }

    for (const affected of task.affectedPeople ?? []) {
      if (!consulted.includes(affected) && informed.includes(affected)) {
        findings.push({
          taskId: task.id,
          member: affected,
          severity: "warning",
          code: "affected-only-informed",
          message: `${affected} is affected by ${task.outcome} but is only Informed, not Consulted.`,
          suggestion: "Move affected people to Consulted when their input is needed before action.",
        });
      }
    }

    for (const info of informed) {
      const roles = assignmentRoles(task, info);
      if (roles.includes("I") && (roles.includes("A") || roles.includes("R"))) {
        findings.push({
          taskId: task.id,
          member: info,
          severity: "info",
          code: "informed-also-manager",
          message: `${info} is Informed but also has a manager/doer role on ${task.outcome}.`,
          suggestion: "If they are managing the work, remove I; if they only need updates, remove A/R.",
        });
      }
    }

    for (const owner of accountable) {
      for (const required of task.requiredAccess ?? []) {
        if (!hasAccess(memberMap.get(owner), required)) {
          findings.push({
            taskId: task.id,
            member: owner,
            severity: task.missConsequence === "critical" || task.missConsequence === "high" ? "critical" : "warning",
            code: "accountable-lacks-access",
            message: `${owner} owns ${task.outcome} but lacks required access: ${required}.`,
            suggestion: "Grant access, change the Accountable owner, or add a backup exception plan.",
          });
        }
      }
    }

    if (active && consulted.length > 4) {
      findings.push({
        taskId: task.id,
        severity: "info",
        code: "consultation-crowd",
        message: `${task.outcome} has ${consulted.length} Consulted people, which may slow routine action.`,
        suggestion: "Use a consultation trigger so routine updates do not become full-group decisions.",
      });
    }
  }

  const loads = computeLoads(plan);
  const accountableCounts = loads.map((load) => load.accountable);
  const averageAccountable = accountableCounts.reduce((a, b) => a + b, 0) / Math.max(1, loads.length);
  for (const load of loads) {
    if (load.accountable >= Math.max(3, averageAccountable * 1.8) && activeTasks.length >= 4) {
      load.flags.push("accountable-owner concentration");
      findings.push({
        member: load.member,
        severity: "warning",
        code: "accountable-overload",
        message: `${load.member} is Accountable for ${load.accountable} active tasks, much higher than the household average ${averageAccountable.toFixed(1)}.`,
        suggestion: "Rotate one or two Accountable owners or add backup ownership for brittle domains.",
      });
    }
  }

  const penalty = findings.reduce((sum, finding) => sum + severityWeight(finding.severity), 0);
  const score = Math.max(0, Math.min(100, 100 - penalty));

  return {
    household: plan.household,
    taskCount: plan.tasks.length,
    activeTaskCount: activeTasks.length,
    findings,
    loads,
    matrix: plan.tasks.map((task) => ({
      taskId: task.id,
      domain: task.domain,
      outcome: task.outcome,
      responsible: roleMembers(task, "R"),
      accountable: roleMembers(task, "A"),
      consulted: roleMembers(task, "C"),
      informed: roleMembers(task, "I"),
    })),
    score,
  };
}

export function computeLoads(plan: RaciaPlan): LoadReport[] {
  return plan.members.map((member) => {
    const counts: Record<RaciRole, number> = { R: 0, A: 0, C: 0, I: 0 };
    for (const task of plan.tasks.filter(isActive)) {
      const roles = assignmentRoles(task, member.id);
      for (const role of ROLE_ORDER) {
        if (roles.includes(role)) counts[role] += 1;
      }
    }
    const invisibleLoadIndex = counts.A * 3 + counts.C * 1.4 + counts.I * 0.4 + counts.R;
    return {
      member: member.id,
      accountable: counts.A,
      responsible: counts.R,
      consulted: counts.C,
      informed: counts.I,
      invisibleLoadIndex: Number(invisibleLoadIndex.toFixed(1)),
      flags: [],
    };
  });
}

export function samplePlan(): RaciaPlan {
  return {
    household: "Maple Street House",
    members: [
      { id: "maya", name: "Maya", access: ["school-portal", "car", "bank"] },
      { id: "lee", name: "Lee", access: ["landlord", "toolbox"] },
      { id: "sam", name: "Sam", access: ["pet-meds"] },
      { id: "nora", name: "Nora", access: [] },
    ],
    tasks: [
      {
        id: "school-lunch",
        domain: "school",
        outcome: "Weekly school lunch supplies are bought before Monday",
        cadence: "weekly",
        affectedPeople: ["nora"],
        requiredAccess: ["school-portal"],
        missConsequence: "medium",
        assignments: [
          { member: "maya", role: "A" },
          { member: "lee", role: "R" },
          { member: "nora", role: "C" },
          { member: "sam", role: "I" },
        ],
        consultTrigger: "Menu changes or allergy concern",
        informTrigger: "Receipt photo after purchase",
        escalationTrigger: "Store out of safe staples",
      },
      {
        id: "internet-bill",
        domain: "bills",
        outcome: "Internet bill renewal is paid before autopay expires",
        cadence: "annual",
        requiredAccess: ["bank"],
        missConsequence: "high",
        assignments: [
          { member: "maya", role: "A" },
          { member: "maya", role: "R" },
          { member: "lee", role: "I" },
        ],
      },
      {
        id: "dishwasher-repair",
        domain: "repairs",
        outcome: "Broken dishwasher repair gets scheduled with landlord",
        cadence: "one-off",
        affectedPeople: ["lee", "sam"],
        requiredAccess: ["landlord"],
        missConsequence: "medium",
        assignments: [
          { member: "lee", role: "A" },
          { member: "sam", role: "R" },
          { member: "maya", role: "I" },
          { member: "sam", role: "I" },
        ],
      },
      {
        id: "pet-meds",
        domain: "pets",
        outcome: "Pet medication refill is ordered before the last dose",
        cadence: "monthly",
        affectedPeople: ["sam"],
        requiredAccess: ["pet-meds"],
        missConsequence: "critical",
        assignments: [
          { member: "sam", role: "R" },
          { member: "maya", role: "A" },
          { member: "sam", role: "I" },
        ],
      },
      {
        id: "guest-cleanup",
        domain: "events",
        outcome: "Roommate move-out cleaning is complete before inspection",
        cadence: "one-off",
        missConsequence: "high",
        assignments: [
          { member: "maya", role: "R" },
          { member: "lee", role: "R" },
          { member: "sam", role: "R" },
          { member: "nora", role: "R" },
        ],
      },
    ],
  };
}
