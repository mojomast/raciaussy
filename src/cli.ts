#!/usr/bin/env node
import { existsSync, writeFileSync } from "node:fs";
import { analyzeFile, loadPlan, saveSample } from "./index.js";
import { analyzePlan, samplePlan } from "./engine.js";
import { renderJson, renderMarkdown, renderText } from "./render.js";

type Format = "text" | "markdown" | "json";

interface CliOptions {
  command: string;
  file?: string;
  output?: string;
  format: Format;
}

function usage(): string {
  return `Racia — household RACI responsibility clarity CLI

Usage:
  racia sample [--output household.json]
  racia analyze <household.json> [--format text|markdown|json] [--output report.md]
  racia matrix <household.json> [--format markdown|json]
  racia loads <household.json> [--format text|json]

Examples:
  racia sample --output maple.json
  racia analyze maple.json --format markdown --output RACIA-BOARD.md
  racia loads maple.json --format json
`;
}

function parseArgs(argv: string[]): CliOptions {
  const [command, maybeFile, ...rest] = argv;
  if (!command || command === "--help" || command === "-h") return { command: "help", format: "text" };
  let file: string | undefined = maybeFile && !maybeFile.startsWith("--") ? maybeFile : undefined;
  const args = file ? rest : [maybeFile, ...rest].filter((value): value is string => Boolean(value));
  let output: string | undefined;
  let format: Format = command === "matrix" ? "markdown" : "text";
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === "--format") {
      const value = args[++i];
      if (value !== "text" && value !== "markdown" && value !== "json") throw new Error("--format must be text, markdown, or json");
      format = value;
    } else if (arg === "--output" || arg === "-o") {
      output = args[++i];
      if (!output) throw new Error("--output requires a path");
    } else if (!file) {
      file = arg;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return { command, file, output, format };
}

function emit(content: string, output?: string): void {
  if (output) {
    writeFileSync(output, content.endsWith("\n") ? content : `${content}\n`, "utf8");
  } else {
    console.log(content);
  }
}

export function main(argv = process.argv.slice(2)): number {
  try {
    const options = parseArgs(argv);
    if (options.command === "help") {
      emit(usage());
      return 0;
    }
    if (options.command === "sample") {
      const path = options.output ?? options.file ?? "racia-sample.json";
      saveSample(path);
      emit(`Wrote sample household RACI plan to ${path}`);
      return 0;
    }
    if (options.command === "analyze") {
      if (!options.file) throw new Error("analyze requires a JSON plan path");
      if (!existsSync(options.file)) throw new Error(`File not found: ${options.file}`);
      emit(analyzeFile(options.file, options.format), options.output);
      return 0;
    }
    if (options.command === "matrix") {
      if (!options.file) throw new Error("matrix requires a JSON plan path");
      const plan = loadPlan(options.file);
      const report = analyzePlan(plan);
      const matrixOnly = { household: report.household, matrix: report.matrix };
      emit(options.format === "json" ? JSON.stringify(matrixOnly, null, 2) : renderMarkdown(report, plan), options.output);
      return 0;
    }
    if (options.command === "loads") {
      if (!options.file) throw new Error("loads requires a JSON plan path");
      const plan = loadPlan(options.file);
      const report = analyzePlan(plan);
      emit(options.format === "json" ? renderJson({ ...report, findings: [], matrix: [] }) : renderText({ ...report, findings: [] }), options.output);
      return 0;
    }
    if (options.command === "demo") {
      const plan = samplePlan();
      const report = analyzePlan(plan);
      emit(options.format === "json" ? renderJson(report) : options.format === "markdown" ? renderMarkdown(report, plan) : renderText(report), options.output);
      return 0;
    }
    throw new Error(`Unknown command: ${options.command}\n\n${usage()}`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    return 1;
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  process.exitCode = main();
}
