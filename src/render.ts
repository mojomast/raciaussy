import { AnalysisReport, RaciaPlan } from "./models.js";

function line(text = ""): string {
  return `${text}\n`;
}

function formatList(values: string[]): string {
  return values.length ? values.join(", ") : "—";
}

export function renderMarkdown(report: AnalysisReport, plan?: RaciaPlan): string {
  let out = "";
  out += line(`# Racia Responsibility Board — ${report.household}`);
  out += line();
  out += line(`Role clarity score: **${report.score}/100**`);
  out += line(`Tasks analyzed: **${report.activeTaskCount} active / ${report.taskCount} total**`);
  out += line();
  out += line("## RACI Matrix");
  out += line("| Task | Domain | Responsible | Accountable | Consulted | Informed |");
  out += line("|---|---|---|---|---|---|");
  for (const row of report.matrix) {
    out += line(`| ${row.outcome} | ${row.domain} | ${formatList(row.responsible)} | ${formatList(row.accountable)} | ${formatList(row.consulted)} | ${formatList(row.informed)} |`);
  }
  out += line();
  out += line("## Ambiguity Checks");
  if (report.findings.length === 0) {
    out += line("No structural RACI issues found. Keep reviewing after travel, illness, new school terms, or role changes.");
  } else {
    for (const finding of report.findings) {
      const scope = finding.taskId ? `task ${finding.taskId}` : finding.member ? `member ${finding.member}` : "household";
      out += line(`- **${finding.severity.toUpperCase()} ${finding.code}** (${scope}): ${finding.message} _Suggestion:_ ${finding.suggestion}`);
    }
  }
  out += line();
  out += line("## Accountable Load / Invisible Tracking Work");
  out += line("| Member | Accountable | Responsible | Consulted | Informed | Invisible Load Index | Flags |");
  out += line("|---|---:|---:|---:|---:|---:|---|");
  for (const load of report.loads) {
    out += line(`| ${load.member} | ${load.accountable} | ${load.responsible} | ${load.consulted} | ${load.informed} | ${load.invisibleLoadIndex} | ${formatList(load.flags)} |`);
  }
  if (plan) {
    out += line();
    out += line("## Communication & Escalation Rules");
    for (const task of plan.tasks) {
      if (task.consultTrigger || task.informTrigger || task.escalationTrigger) {
        out += line(`- **${task.outcome}**`);
        if (task.consultTrigger) out += line(`  - Consult before acting when: ${task.consultTrigger}`);
        if (task.informTrigger) out += line(`  - Inform-only update when: ${task.informTrigger}`);
        if (task.escalationTrigger) out += line(`  - Escalate blocker when: ${task.escalationTrigger}`);
      }
    }
  }
  out += line();
  out += line("_Racia records role agreements and structural handoffs, not surveillance, punishment scores, or proof that a person completed a chore._");
  return out;
}

export function renderText(report: AnalysisReport): string {
  const lines: string[] = [];
  lines.push(`Racia board for ${report.household}`);
  lines.push(`Score: ${report.score}/100 — ${report.activeTaskCount} active tasks`);
  lines.push("");
  lines.push("Top findings:");
  if (report.findings.length === 0) {
    lines.push("  No structural ambiguity found.");
  } else {
    for (const finding of report.findings.slice(0, 8)) {
      lines.push(`  [${finding.severity}] ${finding.code}: ${finding.message}`);
      lines.push(`      -> ${finding.suggestion}`);
    }
  }
  lines.push("");
  lines.push("Accountable load:");
  for (const load of report.loads) {
    const flags = load.flags.length ? ` (${load.flags.join(", ")})` : "";
    lines.push(`  ${load.member}: A=${load.accountable} R=${load.responsible} C=${load.consulted} I=${load.informed}, invisible=${load.invisibleLoadIndex}${flags}`);
  }
  lines.push("");
  lines.push("Run with --format markdown for a printable fridge chart / roommate agreement snippet.");
  return lines.join("\n");
}

export function renderJson(report: AnalysisReport): string {
  return JSON.stringify(report, null, 2);
}
