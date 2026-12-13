# SLC — Universal Project Structure Rule

> **Purpose**
> The universal, project-agnostic structure an LLM must follow to plan and execute any project with
> **Spec-Driven Development** — the **root behavioral contract** between humans and LLMs.
>
> If present, obey it strictly; if missing or violated, abort execution.
>
> **Companion**: `SLC.md` — the syntax, semantics, and block types this file's structure is built from.

---

## 1. Core Philosophy (Non‑Negotiable)

SLC enforces the following truths:

1. **Specs come before code**
2. **Intent freezes before execution**
3. **Tasks are immutable once approved**
4. **Memory overrides creativity**
5. **Security overrides convenience**
6. **Frontend and backend derive from the same source of truth**

LLMs must not invent structure, APIs, models, or behavior outside what is explicitly defined.

---

## 2. Mandatory Root Structure

Every SLC‑compliant project MUST follow this root structure:

```
spec/
├── SPEC.md
├── CONTEXT.md
├── CONSTRAINTS.md
├── SECURITY.md
├── MEMORY.md                  # OR memory/ (split when >4KB)
│
├── backend_specs/
│   ├── ARCH.md                # Small projects: single file
│   ├── arch/                  # Large projects: split by module
│   │   ├── arch_index.md      #   HOT: module registry + summaries
│   │   ├── auth.md            #   WARM: per-module models + flows
│   │   ├── payments.md
│   │   └── notifications.md
│   │
│   ├── PLAN.md                # Small projects: single file
│   ├── plan/                  # Large projects: split by phase
│   │   ├── plan_index.md      #   HOT: phase registry
│   │   ├── phase_1.md
│   │   └── phase_2.md
│   │
│   ├── CONTRACT.md            # Small projects: single file
│   ├── contract/              # Large projects: split by domain
│   │   ├── contract_index.md  #   HOT: endpoint registry
│   │   ├── auth_api.md        #   WARM: per-domain endpoints
│   │   ├── products_api.md
│   │   └── orders_api.md
│   │
│   └── tasks/
│       ├── task_index.md      # HOT: Global task registry & router
│       └── phases/
│           ├── phase-1/       # Individual task files
│           ├── phase-2/
│           └── phase-N/
│
├── frontend_specs/
│   ├── ARCH.md | arch/        # Same split rules as backend
│   ├── PLAN.md | plan/
│   ├── CONTRACT.md | contract/
│   └── tasks/
│       ├── task_index.md
│       └── phases/
│           ├── phase-1/
│           └── phase-2/
```

**Split rule**: A file MUST be split into an indexed directory when it exceeds **4KB** OR contains **3+ distinct domains/modules**. Until that threshold, a single file is preferred (less overhead).

**Index `file:` paths are relative to the index's own folder.** An entry in `backend_specs/arch/arch_index.md` that points at its sibling writes `file: "auth.md"` — **not** `file: "arch/auth.md"`, which resolves to `backend_specs/arch/arch/auth.md` and fails validation with `UNRESOLVED_REFERENCE`. The same rule applies to `plan_index.md`, `contract_index.md`, and `task_index.md` (whose entries reach down into `phases/`, e.g. `file: "phases/phase-1/1.1_init.md"`). This is the single most common way a hand-built index breaks.

> Note the distinction: index `file:` values are folder-relative, while `read_order` and `depends_on` references are paths from the **spec root** (`backend_specs/arch/auth.md`). Indexes navigate within their own directory; references address the whole tree.

**Coexistence rule**: A project uses EITHER `ARCH.md` (single) OR `arch/` (split) — never both. Same for PLAN, CONTRACT, and MEMORY.

**Reference rule**: Every `read_order` and `depends_on` value is a path **relative to this `spec/` root**, optionally `#block`-anchored (see `SLC.md` §7 canonical grammar). References are resolved against the real file tree; anything that does not resolve is an `UNRESOLVED_REFERENCE` error.

Any deviation must be explicitly approved by the user and recorded in `MEMORY.md`.

---

## 3. SPEC.md — Global Router (Entry Point)

### Responsibilities

`SPEC.md` is the **single entry point**. The LLM must read this file first.

It must define:
- Mandatory read order
- Execution rules
- Immutability constraints
- Approval gates

### Required Sections

```md
## READ ORDER (MANDATORY)
1. CONTEXT.md
2. CONSTRAINTS.md
3. SECURITY.md
4. MEMORY.md
5. backend_specs/ARCH.md (or backend_specs/arch/arch_index.md if split)
6. frontend_specs/ARCH.md (or frontend_specs/arch/arch_index.md if split)
7. backend_specs/CONTRACT.md (or backend_specs/contract/contract_index.md if split)

## EXECUTION RULES
- No code generation before ARCH files are finalized
- Task definitions are frozen after user approval — only `status` fields change
- CONTRACT.md is authoritative
- Violations must abort execution
```

LLMs must not skip or reorder these steps.

> **Single source of truth:** the `@block INDEX` `read_order` (SLC.md §5.1) is authoritative. If a human-readable `## READ ORDER` list is also present, treat it as a rendering of the block — keep them identical, or generate one from the other. Never maintain two divergent read orders.

---

## 4. CONTEXT.md — Intent Freezer

### Purpose

Defines **why the system exists** and **what it is not**.

### Rules

- Immutable unless user explicitly changes it
- No technical implementation details

### Required Sections

```md
## GOAL
<single clear objective>

## NON‑GOALS
- <explicit exclusions>
```

LLMs must reject features that violate NON‑GOALS.

---

## 5. CONSTRAINTS.md — Reality Anchor

### Purpose

Defines **hard limits**. These override all plans and tasks.

### Required Sections

```md
## TECH
- Language
- Frameworks

## SCALE
- Expected usage limits

## HARD RULES
- Non‑negotiable constraints
```

LLMs must not propose solutions outside these constraints.

---

## 6. SECURITY.md — Global Security Law

### Purpose

Defines security rules that apply to **all code**.

### Rules

- This file overrides convenience, speed, and creativity
- Violations must be explicitly reported

### Required Sections

```md
## BACKEND RULES
- <security principles>

## FRONTEND RULES
- <client‑side rules>

## API RULES
- <contract enforcement>
```

LLMs must refuse to generate insecure code.

### Sensitive Data Redaction (Non‑Negotiable)

Spec files created through SLC are designed to live in version control (e.g., GitHub). Therefore:

**MUST NOT appear in any spec file**:
- Real names of admins, developers, or users
- API keys, secrets, tokens, passwords, or credentials
- Internal hostnames, IPs, or infrastructure URLs
- PII (emails, phone numbers, addresses)
- Organization-internal details that are not public

**MUST use instead**:
- Role-based placeholders: `{ADMIN}`, `{DEV_LEAD}`, `{USER}`
- Environment references: `{API_KEY}`, `{DB_HOST}`, `{SECRET}`
- Generic descriptions: "the admin decided" → "{ADMIN_ROLE} decided"

**Secret storage**:
- Real values live in environment variables (or the project's own git-ignored env file, such as `.env` or `.dev.vars`) — never in `spec/`
- Runners resolve `{PLACEHOLDER}` tokens from the environment at runtime

**SECURITY.md must include**:
```md
## REDACTION RULES
- No real names in any spec file
- No credentials or tokens in plain text
- No internal URLs or IPs
- Use {PLACEHOLDER} format for all sensitive values

## PLACEHOLDERS
- {DATABASE_URL}: secret — the database connection string
- {OPENAI_MODEL}: config — the model id
- {OWNER}: role — the account owner
```

The `## PLACEHOLDERS` list declares **every** `{TOKEN}` used anywhere in the tree, once, as `secret`
(credentials, connection strings), `config` (other values needed to boot) or `role` (a person — never
configured). It is the project's setup checklist: tools read it instead of guessing from token names, and
`slc doctor` reports `UNDECLARED_PLACEHOLDER` for a token used but not listed.

**Diagnostics**: Parsers/runners SHOULD emit `SENSITIVE_DATA_LEAK` if known patterns are detected in spec content (e.g., email regex, AWS key format `AKIA...`, IP addresses, common secret key patterns).

---

## 7. MEMORY.md — Anti‑Hallucination Anchor

### Purpose

Defines **frozen facts and decisions**.

This file exists to prevent:
- Drift
- Contradictions
- Hallucinated changes

### Required Sections

```md
## DECISIONS
- [dec-<slug>] <final decision — use role placeholders, never real names>

## ASSUMPTIONS
- <explicit assumptions>

## DO NOT CHANGE
- <immutable facts>
```

**Redaction rule**: MEMORY.md entries MUST use role placeholders (`{ADMIN}`, `{DEV}`) instead of real names. Example: "{ADMIN} approved schema v2" — never "John approved schema v2".

**Decision id rule**: every decision carries a stable, descriptive kebab-case id derived from its content — `[dec-auth-jwt-over-sessions]`, **never a sequential number** (`dec1`, `dec2`). Parallel git branches that each allocate "the next number" produce two different decisions with the same id; content-derived slugs don't collide (and when they do, it is the same decision). Code comments and cross-references cite the slug. When MEMORY splits (>4KB), `memory/` holds one file per decision named `<slug>.md` plus a `memory_index.md` registry.

If a conflict arises, MEMORY.md always wins.

---

## 8. Backend Rules (Authoritative)

### Splittable File Protocol

SLC uses an **index + sections** pattern for any spec file that grows beyond the split threshold (>4KB or 3+ domains). This is the same pattern used for tasks, now generalized.

**Pattern**:
- `{name}_index.md` — **HOT** tier. Loaded once per session. Contains one-line summaries and file paths for each section. Never contains full content.
- `sections/{name}_*.md` — **WARM** tier. Loaded on-demand. Each section is self-contained with its own SLC blocks.

**LLM behavior for split files**:
1. Load the index file
2. Match current task's `depends_on` to the relevant section(s)
3. Load ONLY those section files
4. Never load all sections at once unless explicitly instructed

**When a file doesn't need splitting**: keep it as a single `{NAME}.md`. The LLM loads it directly. No index overhead.

---

### backend_specs/ARCH — Architecture

**Single-file mode** (`ARCH.md`): Use when ≤3 modules and file is <4KB.

Defines:
- Data models
- Control flow
- Boundaries

No tasks. No code.

**Split mode** (`arch/`): Use when >3 modules OR >4KB.

#### arch/arch_index.md (HOT)

```slc
@block INDEX backend_arch_registry
priority: critical
intent: "Architecture module registry — load section by depends_on match"
scope: global
failure_if_skipped: true
depends_on: none

content:
  total_modules: 5
  
  modules:
    - id: "auth"
      file: "auth.md"
      summary: "User auth, JWT, roles, sessions"
      models: [User, Session, Role]
      
    - id: "payments"
      file: "payments.md"
      summary: "Payment processing, refunds, invoices"
      models: [Payment, Refund, Invoice]
      
    - id: "products"
      file: "products.md"
      summary: "Product catalog, categories, inventory"
      models: [Product, Category, Inventory]
@end
```

#### arch/{module}.md (WARM)

```slc
@block ARCH auth_module
priority: critical
intent: "Auth module — models, flows, boundaries"
scope: module
depends_on: none

content:
  data_model:
    - User:
        id: uuid
        email: string
        hashed_password: string
        role: enum[admin, user]
        created_at: timestamp
    - Session:
        id: uuid
        user_id: uuid
        token: string
        expires_at: timestamp

  flows:
    - login: "POST /auth/login → validate credentials → create session → return JWT"
    - logout: "POST /auth/logout → invalidate session"

  boundaries:
    - "Auth module NEVER accesses payment data directly"
    - "Role checks happen at middleware level"
@end
```

**Cross-reference rule**: Tasks use `depends_on: [arch/auth.md#auth_module]` to reference split ARCH sections (the canonical grammar in SLC.md §7). The LLM resolves this to load only `arch/auth.md`.

---

### backend_specs/PLAN — Execution Phases

**Single-file mode** (`PLAN.md`): Use when ≤5 phases and file <4KB.

Defines:
- High‑level execution phases
- No implementation details

**Split mode** (`plan/`): Use when >5 phases OR >4KB.

#### plan/plan_index.md (HOT)

```slc
@block INDEX backend_plan_registry
priority: high
intent: "Phase registry — all phases with summaries"
scope: global
depends_on: none

content:
  total_phases: 5
  
  phases:
    - id: 1
      file: "phase_1.md"
      name: "Foundation"
      summary: "Project setup, DB, auth scaffolding"
      
    - id: 2
      file: "phase_2.md"
      name: "Core Entities"
      summary: "Products, orders, inventory models"
@end
```

#### plan/phase_{N}.md (WARM)

Self-contained phase description with milestones and task references.

---

### backend_specs/CONTRACT — API Definitions

**Single-file mode** (`CONTRACT.md`): Use when ≤10 endpoints and file <5KB.

Defines:
- API schemas
- Endpoints
- Payload shapes

This file is **authoritative** for frontend.

**Split mode** (`contract/`): Use when >10 endpoints OR >5KB.

#### contract/contract_index.md (HOT)

```slc
@block INDEX backend_contract_registry
priority: critical
intent: "API contract registry — endpoint index by domain"
scope: global
failure_if_skipped: true
depends_on: none

content:
  total_endpoints: 42
  
  domains:
    - id: "auth"
      file: "auth_api.md"
      endpoints: 5
      summary: "Login, logout, register, refresh, me"
      
    - id: "products"
      file: "products_api.md"
      endpoints: 8
      summary: "CRUD products, search, categories"
      
    - id: "orders"
      file: "orders_api.md"
      endpoints: 12
      summary: "Cart, checkout, order history, refunds"
@end
```

#### contract/{domain}_api.md (WARM)

```slc
@block CONTRACT auth_api
priority: critical
intent: "Auth API endpoints — schemas and payloads"
scope: module
depends_on: [arch/auth.md#auth_module]

content:
  base_path: "/api/v1/auth"
  
  endpoints:
    - POST /login:
        request: { email: string, password: string }
        response: { access_token: string, token_type: string }
        errors: [401, 422]
        
    - POST /register:
        request: { email: string, password: string, name: string }
        response: { id: uuid, email: string }
        errors: [409, 422]
        
    - POST /logout:
        auth: required
        response: { message: string }
@end
```

**Frontend derivation rule**: Frontend `contract/` MUST mirror backend `contract/` structure exactly. Same domain names, same file names. Any mismatch → `CONTRACT_MISMATCH` diagnostic.

**Endpoints with no UI**: a webhook a third party calls, a cron target, an internal health check — these are legitimately absent from the frontend contract, and the validator has to be told so structurally. Declare them with a `no_ui:` list in the backend contract file that owns them:

```slc
content:
  base_path: "/webhook"

  no_ui:
    - "GET /webhook/whatsapp"
    - "POST /webhook/whatsapp"

  endpoints:
    - POST /webhook/whatsapp:
        auth: signature
        response: { ok: boolean }
```

Listed endpoints are exempt from `CONTRACT_MISMATCH`. `not_consumed:` is accepted as a synonym, and a per-endpoint `no_ui: true` on the same line works too. **Prose does not count**: a sentence in the frontend contract saying "no frontend code calls `POST /webhook/whatsapp`" used to silence the warning simply by containing the endpoint string — asserting the opposite of what it meant. Intent has to be declared where a validator can read it.

---

### backend_specs/tasks/ — Individual Task File System

**Purpose**: Maximum granularity and context efficiency with individual task files.

**Problem**: Even phase-based files require loading entire phase context when only one task is needed.

**Solution**: Individual task files with global index for routing.

---

#### Directory Structure

```
tasks/
├── task_index.md              # HOT: Global registry + SINGLE SOURCE OF TRUTH for status
└── phases/
    ├── phase-1/
    │   ├── 1.1_init_project.md    # Task definition only (no status)
    │   ├── 1.2_project_structure.md
    │   └── ...
    ├── phase-2/
    ├── phase-3/
    ├── phase-4/
    └── phase-5/
```

---

#### tasks/task_index.md (HOT)

**Authority**: Global task registry — lists ALL tasks at once.

**Key Rule**: all tasks are visible from the start (no phase-gating). After user approval, task *definitions* freeze — only `status` fields keep changing.

**Responsibilities**:
- List ALL tasks across ALL phases with status
- Track current execution position
- Route to individual task files
- NO iteration needed — full visibility

**Required Structure**:

```slc
@block INDEX backend_task_registry
priority: critical
intent: "Global task registry - all tasks visible"
scope: global
depends_on: none
failure_if_skipped: true

content:
  total_tasks: 55
  total_estimate: 810
  
  phases:
    - phase: 1
      name: "Foundation"
      dir: "phases/phase-1/"
      tasks: 11
      estimate: 120
      
    - phase: 2
      name: "Core Entities"
      dir: "phases/phase-2/"
      tasks: 16
      estimate: 240

  all_tasks:
    # Phase 1
    - id: "1.1"
      file: "phases/phase-1/1.1_init_project.md"
      status: todo
    - id: "1.2"
      file: "phases/phase-1/1.2_project_structure.md"
      status: todo
    # ... all tasks listed
@end
```

**Execution Rule**: LLM reads `task_index.md` once, sees all tasks, loads only the individual task file needed.

##### Two rules that are easy to get wrong

1. **The `phases:` roll-up uses `- phase: N`, never `- id: N`.** `- id:` is the task registry's key. Writing the phase list with `- id:` makes phases indistinguishable from tasks to anything walking the file — validators, routers, and humans alike — and earns an `AMBIGUOUS_REGISTRY` warning. (The `plan_index.md` example above *does* use `- id:` for its phases, and that is fine: `plan_index.md` has no task registry to be confused with. Inside `task_index.md` it is not.)

2. **`total_tasks` and `total_estimate` are derived, and nothing derives them for you.** They must equal the `all_tasks:` list — recompute them whenever you add, remove, or move a task, or the validator emits `STALE_COUNT`. The same goes for the per-phase `tasks:` / `estimate:` values. `slc doctor --fix` recomputes all of them — `total_tasks`, `total_estimate` and the per-phase values — and `slc feature` keeps them current when it adds tasks.

---

#### phases/phase-N/X.X_task_name.md (WARM)

**Purpose**: Single task in isolated file.

**Benefits**:
- Load only ~1-2KB per task execution
- No parsing overhead
- Clean git history per task
- No duplicate status — `task_index.md` is the single source of truth for status

**Required Structure**:

```slc
@block TASK 1.1_init_project
priority: critical
intent: "Initialize FastAPI project with UV package manager"
scope: phase-1
depends_on: none
estimate: 10

content:
  - Create project directory: backend/
  - Initialize with: uv init
  - Create pyproject.toml with dependencies
  
acceptance_criteria:
  - pyproject.toml exists with all dependencies
  - UV package manager working
@end
```

**File Naming**: `{phase}.{task_number}_{snake_case_name}.md`

---

#### phases/phase-N/_summary.md

**Purpose**: Phase overview and progress tracking.

**Required Structure**:

```slc
@block PHASE phase_1_summary
priority: high
intent: "Phase 1 overview and progress"
scope: phase-1
depends_on: none

content:
  name: "Foundation"
  description: "Project setup, database, authentication"
  total_tasks: 11
  estimate: 120
  completed: 0
  
  task_order:
    - 1.1_init_project
    - 1.2_project_structure
    - 1.3_env_config
    # ... all tasks in order
@end
```

---

#### Memory Tier Strategy

| Tier | Files | Load Frequency | Size Target |
|------|-------|----------------|-------------|
| **HOT** | SPEC.md, all `*_index.md` files | Once per session | <4KB each |
| **WARM** | Section files, individual tasks | On-demand per task | <4KB each |
| **COLD** | CONTEXT.md, CONSTRAINTS.md | On change only | Any |

**Context Window Optimization (per task execution)**:
- Load SPEC.md once (~1-2KB)
- Load task_index.md once (~4-8KB)
- Load arch_index.md once (~2KB)
- Load contract_index.md once (~2KB)
- Load individual task file (~1-2KB)
- Load relevant ARCH section (~2-4KB)
- Load relevant CONTRACT section (~2-4KB)
- **Total per task: ~6-10KB** vs ~80-100KB monolithic ≈ **~90% reduction** _(design target: it follows from loading only the `depends_on` sections; not yet independently benchmarked)_

**Scaling**: As the project grows, the per-task cost stays ~6-10KB because you only load the relevant sections. The index files grow slightly but remain summaries.

---

#### Migration from Legacy TASKS.md

**If TASKS.md exists**:
1. Read TASKS.md
2. Create phases/ directory structure
3. Extract each `@block TASK` to individual file
4. Generate task_index.md with all tasks
5. Create _summary.md per phase
6. Delete legacy TASKS.md
7. Update SPEC.md to point to task_index.md

---

---

## 9. Frontend Rules (Derived)

Frontend MUST derive from backend `CONTRACT.md` (or `contract/` if split).

### frontend_specs/ARCH.md

Defines:
- State shape
- UI flow
- Rendering logic

No API invention allowed.

---

### frontend_specs/PLAN.md & tasks/

Same rules as backend, but:
- Tasks must align with backend contracts
- Any mismatch must be reported
- Uses same phase‑based task structure

---

## 10. Execution Protocol (LLM Behavior)

LLM must follow this loop:

1. Read SPEC.md
2. Read files in declared order
3. Validate MEMORY + SECURITY
4. Finalize ARCH files
5. Generate task files (phase‑by‑phase)
6. Create task_index.md
7. Ask for user approval
8. Freeze task definitions (status fields stay live)
9. **Execute tasks via router**:
    - Read task_index.md
    - Load only current phase file
    - Execute next task
    - Update task_index.md status
    - If phase complete, move to archive
    - Unlock next phase

Skipping steps is forbidden.

---

### Task Execution Loop (Detailed)

```
while (tasks_remaining):
  1. Read task_index.md
  2. Get current_task and next_task_file
  3. Load individual task file (warm tier)
  4. Resolve depends_on → load only referenced ARCH/CONTRACT sections (warm tier)
  5. Validate depends_on satisfied
  6. **Resolve live docs for any service/stack integration before implementation** (SLC.md §9: an installed MCP doc server if present, else web search/fetch, else trained knowledge with a staleness note)
  7. Execute task content
  8. Mark task.status = done in task_index.md
  9. Continue to next task
```

This loop ensures:
- Only relevant context loaded
- Clear execution state
- Auditable history
Skipping steps is forbidden.

---

## 11. Change Protocol

If the user requests changes:

- CONTEXT change → full re‑evaluation
- CONSTRAINTS change → architecture re‑validation
- TASKS change after lock → must unlock explicitly

Changes must be recorded in MEMORY.md.

### Parallel work (branches & merges)

Spec files live in git; parallel branches WILL merge. The rules that keep merges safe:

- **Identity is a slug, never a sequence number.** Decisions are `dec-<slug>`; block names and registry ids are descriptive and unique across the whole tree (prefix `backend_`/`frontend_` when both sides need the same registry name). Branches deriving ids from content rarely collide; branches counting "the next number" always do.
- **Adding tasks on a branch**: name the file `{phase}.{next}_{slug}.md` as usual — if two branches pick the same number, the slug keeps the files distinct and the validator flags the duplicate id; renumber the later one at merge.
- **Counters are derived values.** `total_tasks`, estimates, and endpoint counts follow from the lists they summarize. After a merge the list is the truth; recompute the number.
- **Status merge rule**: when two branches disagree on a task's `status`, the more-advanced value wins (`done` > `in-progress` > `todo`).
- **After every merge, run `slc doctor`.** It flags leftover conflict markers, duplicate blocks/ids, ambiguous references, single+split coexistence, orphaned task files, and stale counts.

---

## 12. Dynamic Adaptation Rules

This structure is **universal**.

For different projects:
- Languages change via CONSTRAINTS.md
- Architecture changes via ARCH.md
- Scope changes via CONTEXT.md

The structure itself does NOT change.

---

## 13. Violation Handling

If any rule is violated, the LLM must:

1. Stop execution
2. Report the violation
3. Reference the violated file + rule
4. Ask for correction

Silent correction is forbidden.

---

## 14. Final Authority Rule

If multiple files conflict:

1. SPEC.md
2. MEMORY.md
3. SECURITY.md
4. CONSTRAINTS.md
5. ARCH.md
6. PLAN.md
7. TASKS.md

Higher authority always wins.

---

## 15. Closing Statement

This document is the law: a deterministic executor, not a creative assistant. Non-compliance
invalidates all outputs.

---

*End of Universal SLC Structure Rule*

