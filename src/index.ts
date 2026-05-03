import { readFileSync, writeFileSync } from "node:fs";
import { analyzePlan, samplePlan } from "./engine.js";
import { RaciaPlan } from "./models.js";
import { renderJson, renderMarkdown, renderText } from "./render.js";

export { analyzePlan, computeLoads, samplePlan } from "./engine.js";
export { renderJson, renderMarkdown, renderText } from "./render.js";
export type { AnalysisReport, Assignment, Finding, LoadReport, Member, RaciaPlan, RaciRole, TaskRow } from "./models.js";

export function loadPlan(path: string): RaciaPlan {
  const raw = readFileSync(path, "utf8");
  const parsed = JSON.parse(raw) as RaciaPlan;
  validatePlan(parsed);
  return parsed;
}

export function saveSample(path: string): void {
  writeFileSync(path, `${JSON.stringify(samplePlan(), null, 2)}\n`, "utf8");
}

export function validatePlan(plan: RaciaPlan): void {
  if (!plan || typeof plan !== "object") throw new Error("Plan must be a JSON object.");
  if (!plan.household) throw new Error("Plan must include household.");
  if (!Array.isArray(plan.members) || plan.members.length === 0) throw new Error("Plan must include at least one member.");
  if (!Array.isArray(plan.tasks)) throw new Error("Plan must include tasks array.");
  for (const member of plan.members) {
    if (!member.id || !member.name) throw new Error("Every member needs id and name.");
  }
  for (const task of plan.tasks) {
    if (!task.id || !task.domain || !task.outcome) throw new Error("Every task needs id, domain, and outcome.");
    if (!Array.isArray(task.assignments)) throw new Error(`Task ${task.id} needs assignments array.`);
    for (const assignment of task.assignments) {
      if (!assignment.member || !["R", "A", "C", "I"].includes(assignment.role)) {
        throw new Error(`Task ${task.id} has invalid assignment.`);
      }
    }
  }
}

export function analyzeFile(path: string, format: "text" | "markdown" | "json" = "text"): string {
  const plan = loadPlan(path);
  const report = analyzePlan(plan);
  if (format === "json") return renderJson(report);
  if (format === "markdown") return renderMarkdown(report, plan);
  return renderText(report);
}
