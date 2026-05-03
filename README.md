# Racia — Household RACI Responsibility Assignment CLI

Racia turns household coordination friction into a clear RACI board: who is **Responsible**, who is **Accountable**, who must be **Consulted**, and who only needs to be **Informed**. It is designed for roommates, co-parents, caregiving families, chosen-family houses, and small volunteer groups that need role clarity without adopting enterprise project-management software.

Built for the tournament slot: **TypeScript CLI**.

## Why it exists

Dropped household work is often not laziness; it is a structural role bug:

- the task has helpers but no accountable owner;
- two people both think they own the outcome;
- an affected person was merely informed instead of consulted;
- one person carries all invisible tracking work;
- the owner lacks the password, payment method, transportation, legal authority, or schedule access needed to finish.

Racia analyzes those problems and emits plain-language repair suggestions.

## Install

```bash
npm install
npm run build
npm link
```

Or run locally without linking:

```bash
node dist/cli.js --help
```

## Quick start

Create a sample household plan:

```bash
npm run build
node dist/cli.js sample --output maple.json
```

Analyze it as a terminal summary:

```bash
node dist/cli.js analyze maple.json
```

Export a printable Markdown role board:

```bash
node dist/cli.js analyze maple.json --format markdown --output RACIA-BOARD.md
```

Get machine-readable JSON:

```bash
node dist/cli.js loads maple.json --format json
```

## Input format

Racia reads a local JSON file. No account, cloud sync, location tracking, or chore surveillance is involved.

```json
{
  "household": "Maple Street House",
  "members": [
    { "id": "maya", "name": "Maya", "access": ["school-portal", "bank"] },
    { "id": "lee", "name": "Lee", "access": ["landlord"] }
  ],
  "tasks": [
    {
      "id": "school-lunch",
      "domain": "school",
      "outcome": "Weekly school lunch supplies are bought before Monday",
      "cadence": "weekly",
      "affectedPeople": ["lee"],
      "requiredAccess": ["school-portal"],
      "missConsequence": "medium",
      "assignments": [
        { "member": "maya", "role": "A" },
        { "member": "lee", "role": "R" },
        { "member": "lee", "role": "C" }
      ],
      "consultTrigger": "Menu changes or allergy concern",
      "informTrigger": "Receipt photo after purchase",
      "escalationTrigger": "Store out of safe staples"
    }
  ]
}
```

Roles are:

- `R` — Responsible doer(s)
- `A` — exactly one Accountable owner for active tasks
- `C` — Consulted stakeholders whose input is needed before acting
- `I` — Informed recipients who need updates but should not be turned into co-managers

## Commands

```text
racia sample [--output household.json]
racia analyze <household.json> [--format text|markdown|json] [--output report.md]
racia matrix <household.json> [--format markdown|json]
racia loads <household.json> [--format text|json]
racia demo [--format text|markdown|json]
```

## Rule engine

Racia checks for:

- active tasks with no accountable owner;
- tasks with multiple accountable owners;
- responsible lists that include nearly everyone;
- affected people who were only informed instead of consulted;
- accountable owners missing required access;
- informed-only lanes that accidentally turn into management roles;
- overloaded accountable owners carrying invisible tracking work.

The output separates physical task execution from accountable tracking work so invisible coordinator load becomes visible.

## Development

```bash
npm install
npm run check
npm test
npm run build
```

The test suite covers validation, ambiguity detection, load reports, renderers, and CLI entry points.

## Privacy and safety boundaries

Racia records role agreements and structural handoffs. It is not a coercive chore tracker, partner/child monitoring app, punishment score system, location tracker, legal advice tool, or substitute for mediation in unsafe households.
