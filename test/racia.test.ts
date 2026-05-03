import { describe, expect, it } from "vitest";
import { analyzePlan, samplePlan } from "../src/engine.js";
import { renderJson, renderMarkdown, renderText } from "../src/render.js";
import { validatePlan } from "../src/index.js";
import { main } from "../src/cli.js";

function basePlan() {
  return {
    household: "Test Home",
    members: [
      { id: "a", name: "A", access: ["bank", "car"] },
      { id: "b", name: "B", access: [] },
      { id: "c", name: "C", access: ["school"] },
    ],
    tasks: [
      {
        id: "t1",
        domain: "bills",
        outcome: "Pay internet bill",
        requiredAccess: ["bank"],
        affectedPeople: ["b"],
        missConsequence: "high" as const,
        assignments: [
          { member: "a", role: "A" as const },
          { member: "b", role: "R" as const },
          { member: "b", role: "C" as const },
        ],
      },
    ],
  };
}

describe("Racia engine", () => {
  it("validates a healthy plan with no critical findings", () => {
    const report = analyzePlan(basePlan());
    expect(report.findings.filter((finding) => finding.severity === "critical")).toHaveLength(0);
    expect(report.score).toBeGreaterThan(80);
  });

  it("flags missing accountable owners", () => {
    const plan = basePlan();
    plan.tasks[0].assignments = [{ member: "b", role: "R" }];
    const report = analyzePlan(plan);
    expect(report.findings.some((finding) => finding.code === "missing-accountable")).toBe(true);
  });

  it("flags multiple accountable owners", () => {
    const plan = basePlan();
    plan.tasks[0].assignments.push({ member: "b", role: "A" });
    const report = analyzePlan(plan);
    expect(report.findings.some((finding) => finding.code === "multiple-accountable")).toBe(true);
  });

  it("flags everyone-responsible ambiguity", () => {
    const plan = basePlan();
    plan.tasks[0].assignments = [
      { member: "a", role: "A" },
      { member: "a", role: "R" },
      { member: "b", role: "R" },
      { member: "c", role: "R" },
    ];
    const report = analyzePlan(plan);
    expect(report.findings.some((finding) => finding.code === "everyone-responsible")).toBe(true);
  });

  it("flags affected people who are only informed", () => {
    const plan = basePlan();
    plan.tasks[0].assignments = [
      { member: "a", role: "A" },
      { member: "b", role: "R" },
      { member: "b", role: "I" },
    ];
    const report = analyzePlan(plan);
    expect(report.findings.some((finding) => finding.code === "affected-only-informed")).toBe(true);
  });

  it("flags accountable owner access mismatch", () => {
    const plan = basePlan();
    plan.tasks[0].assignments = [{ member: "b", role: "A" }];
    const report = analyzePlan(plan);
    expect(report.findings.some((finding) => finding.code === "accountable-lacks-access")).toBe(true);
  });

  it("separates accountable invisible load from doing work", () => {
    const plan = samplePlan();
    const report = analyzePlan(plan);
    const maya = report.loads.find((load) => load.member === "maya");
    expect(maya?.accountable).toBeGreaterThan(1);
    expect(maya?.invisibleLoadIndex).toBeGreaterThan(maya?.responsible ?? 0);
  });

  it("detects accountable overload across active tasks", () => {
    const plan = samplePlan();
    plan.tasks.push({ id: "extra1", domain: "care", outcome: "Book appointment", assignments: [{ member: "maya", role: "A" }, { member: "lee", role: "R" }] });
    plan.tasks.push({ id: "extra2", domain: "meals", outcome: "Plan staples", assignments: [{ member: "maya", role: "A" }, { member: "sam", role: "R" }] });
    const report = analyzePlan(plan);
    expect(report.findings.some((finding) => finding.code === "accountable-overload")).toBe(true);
  });

  it("ignores parked tasks for accountable validation", () => {
    const plan = basePlan();
    plan.tasks[0].status = "parked";
    plan.tasks[0].assignments = [];
    const report = analyzePlan(plan);
    expect(report.findings.some((finding) => finding.code === "missing-accountable")).toBe(false);
  });

  it("flags unknown members", () => {
    const plan = basePlan();
    plan.tasks[0].assignments.push({ member: "ghost", role: "C" });
    const report = analyzePlan(plan);
    expect(report.findings.some((finding) => finding.code === "unknown-member")).toBe(true);
  });
});

describe("renderers", () => {
  it("renders markdown matrix and fridge-chart style summary", () => {
    const plan = samplePlan();
    const markdown = renderMarkdown(analyzePlan(plan), plan);
    expect(markdown).toContain("RACI Matrix");
    expect(markdown).toContain("Accountable Load");
    expect(markdown).toContain("Communication & Escalation Rules");
  });

  it("renders text with actionable suggestions", () => {
    const text = renderText(analyzePlan(samplePlan()));
    expect(text).toContain("Top findings");
    expect(text).toContain("Accountable load");
  });

  it("renders valid JSON", () => {
    const json = renderJson(analyzePlan(samplePlan()));
    const parsed = JSON.parse(json);
    expect(parsed.household).toBe("Maple Street House");
    expect(Array.isArray(parsed.findings)).toBe(true);
  });
});

describe("validation and CLI", () => {
  it("accepts valid plans", () => {
    expect(() => validatePlan(basePlan())).not.toThrow();
  });

  it("rejects invalid roles", () => {
    const plan = basePlan() as any;
    plan.tasks[0].assignments[0].role = "Owner";
    expect(() => validatePlan(plan)).toThrow(/invalid assignment/);
  });

  it("shows help", () => {
    expect(main(["--help"])).toBe(0);
  });

  it("runs demo command", () => {
    expect(main(["demo", "--format", "json"])).toBe(0);
  });
});
