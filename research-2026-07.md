# SLC Post-Redesign Evaluation — Where It Actually Stands (July 2026)

> **An evidence-based evaluation of SLC (Spec Language for Cognition) after its architecture and
> tooling overhaul** — what changed, what real projects prove, where it beats the market, and where
> it demonstrably falls short.
>
> **Method:** independent-evaluator framing. Every claim below traces to a verifiable source: a file
> in a public repo, a measured on-disk number, a shipped npm package, a passing (or failing) test
> run, or a live API surface. Claims that could not be verified are explicitly labeled
> **unverified**. Evidence from one private production system is reported **in aggregate only**
> (counts, not contents).
>
> Evaluation date: **2026-07-18**. Prior baseline: the June 2026 competitive research
> (`research.md`). Where the two disagree, the current framework files win — the baseline is
> historical context only.

---

## 1. Executive Summary

**The one-line verdict:** in June 2026, SLC was a superior *design* with no tooling — its
determinism enforced only by "LLM goodwill." As of July 2026, the core of that gap is closed: SLC
ships as a published CLI (`@wewiselabs/slc` on npm) with a working validator (`slc doctor`, 16
machine-checked diagnostic codes), a guided generation terminal, and a persistent run harness — and
it has now been exercised by **four verifiable projects plus one 6-month production system**. What
remains unproven is adoption, independent benchmarks, and multi-developer scale.

What the evidence supports:

- **The validator is real and catches real defects.** Run live during this evaluation, `slc doctor`
  flagged a genuine cross-file duplicate block in one project's spec tree and passed a second,
  larger tree with zero errors (§3.5, §3.3).
- **The context-economy claim now has measured arithmetic behind it.** On a real 125-file SaaS spec
  tree, executing one task requires loading ~13–15 KB of spec instead of the full 143 KB —
  a ~90% on-disk reduction. This is file-size arithmetic on a real project, **not** yet an observed
  LLM-behavior benchmark (§3.3, §6.5).
- **The framework's own failure log drove the redesign.** A builder's `problems_faced.md` recorded
  two concrete failures (no resume after interruption; rulebook-bloated prompts). Both fixes are
  now verifiable in shipped code, with commits dated within the same month (§3.4, §6.1–6.2).
- **Real usage spans both structural modes.** A 75-file project correctly used single-file mode; a
  257-file project correctly used split mode with indexed `arch/` and `contract/` directories —
  the size-triggered split protocol behaving as designed in the wild (§3.1–3.2).
- **Task tracking was actually used, and it strained.** Both inspected task indexes carry live
  statuses (18 done / 7 todo in one; 32 done / 2 in-progress in another) — and one project needed a
  `status: blocked` value the SLC spec does not define, a real in-the-wild deviation (§6.3).
- **Adoption remains the honest weak flank.** ~600 npm downloads in week one (409 of them on launch
  day) versus GitHub Spec Kit's 111k stars and 35 integrations, and AGENTS.md's 60,000+ adopting
  projects (§4, §6.4).

---

## 2. Architecture Delta — Before vs. After

The June 2026 baseline described SLC as "a v0.1 specification with no parser, no IDE integration,
and no install base," whose "strongest guarantees … are presently contractual claims enforced only
by LLM goodwill." The redesign attacked exactly that list. Each change below states what shipped
and what it enables — not a changelog.

### 2.1 A reference validator now mechanically enforces the format

**Before:** zero enforcement; the spec described diagnostic codes no tool emitted.
**After:** `slc doctor` (505 lines, `src/doctor.ts` in the CLI repo) implements **16 diagnostic
codes**, verified in source: `SYNTAX_ERROR`, `UNRESOLVED_REFERENCE`, `LOOSE_REFERENCE`,
`MISSING_REQUIRED_BLOCK`, `CIRCULAR_DEPENDENCY`, `CONTRACT_MISMATCH`, `SENSITIVE_DATA_LEAK`,
`MERGE_CONFLICT_MARKER`, `DUPLICATE_BLOCK`, `AMBIGUOUS_REFERENCE`, `DUPLICATE_ID`,
`INDEX_CONFLICT`, `SPLIT_COEXISTENCE`, `ORPHAN_TASK_FILE`, `STALE_COUNT`, `SEQUENTIAL_ID`.
It runs headless (`slc doctor --json`, exit code 1 on error), making the spec tree CI-guardable.
**Why it matters:** determinism moved from *contractual* to *partially mechanical* — the single
biggest criticism of the prior version.

### 2.2 The reference grammar was formalized (v0.2)

**Before:** references were bare block names or `TYPE.block` forms — not deterministically
resolvable, especially after merges.
**After:** SLC.md §7 defines one canonical grammar: every reference is a real path relative to
`spec/` (`backend_specs/ARCH.md#user_model`), resolved against the actual file tree; anything else
is `UNRESOLVED_REFERENCE` or `LOOSE_REFERENCE`.
**Why it matters:** cross-references became checkable facts instead of naming conventions.

### 2.3 Honest conformance levels (Defined vs. Enforced)

**Before:** the spec asserted features (hash checking, `failure_if_skipped` aborts, computed
blocks) that nothing implemented — a credibility problem the June research flagged directly.
**After:** SLC.md §10.1 splits every feature into MUST (implemented by `slc doctor`), SHOULD
(partially implemented), and MAY (explicitly labeled "defined, **not yet enforced**").
**Why it matters:** the spec stopped over-claiming. What's still unenforced is now stated in the
format's own text rather than discovered by disappointed users.

### 2.4 A merge-safety layer for teams

**Before:** no story for parallel branches at all.
**After:** nine of the sixteen diagnostic codes exist specifically for post-merge breakage
(conflict markers, duplicate blocks/ids, single+split coexistence, orphaned tasks, stale counts,
sequential ids), plus new *rules*: decision ids are content-derived slugs (`dec-auth-jwt`), never
counters; counts are derived values; conflicting task statuses resolve to the more advanced one.
**Why it matters:** sequential ids are precisely what collide when two branches both allocate "the
next number." This layer is structural, though real multi-developer validation is still missing
(§6.6).

### 2.5 The Groundwork terminal — generation became a guided, resumable product

**Before:** SLC was a manual prompt workflow: read two rulebook documents, drive an LLM by hand.
**After:** a published CLI walks the whole flow — requirement intake → **scrutiny gate** →
backend specs → human review gate → frontend specs derived from the backend contract → validation
→ handoff. Three sub-systems are new capabilities, not conveniences:

- **Scrutiny** (411 lines): before any spec is generated, the user's own LLM audits the
  requirement for security holes, infeasible stack choices, and cost traps, producing a
  blockers/warnings/notes report and at most six decisions — each with an accept-by-Enter default.
  Skipped decisions become **explicit assumptions in MEMORY.md** rather than silent inventions.
- **The harness** (201 lines): a persistent mission map in `.slc/mission.json` survives Ctrl+C,
  crashes (state writes are atomic — temp file + rename), and restarts, reopening exactly where
  the run stopped.
- **Checkpoints:** after backend specs freeze, SLC scans them for `{PLACEHOLDER}` tokens and turns
  them into a human setup checklist (create the DB, set secrets), then waits.

**Why it matters:** two of these directly answer documented real-world failures (§3.4).

### 2.6 Bridge mode — bring your subscription, not an API key

**Before:** using SLC meant hand-carrying prompts, including ~40 KB of rulebook, into an agent.
**After:** bridge mode writes a small prompt file and stages the rulebook **once** under
`.slc/rulebook/`; prompt files reference it instead of embedding it. The source comment in
`rulebook.ts` states the effect: "staging the rulebook once keeps every prompt file ~40KB smaller
than inlining it." Interrupted bridge runs detect and reuse an agent's already-written output for
the identical prompt.
**Why it matters:** it removes the API-key barrier (Claude Code / Copilot / chat subscriptions
work directly) and fixes the documented prompt-bloat failure (§6.2).

### 2.7 A bridge to the standards instead of a fight with them

**Before:** the June research's recommendation #3 was "auto-generate an AGENTS.md/CLAUDE.md stub
that points to SPEC.md, so SLC rides existing adoption instead of fighting it."
**After:** implemented (`slc bridge`), and observable in the wild: all three inspected public/local
project repos contain generated `AGENTS.md` / `CLAUDE.md` files instructing any agent to follow
`SPEC.md` `read_order`, load HOT indexes once, and resolve `depends_on` per task.

### 2.8 Distribution became real

`@wewiselabs/slc` v0.1.4 is live on npm (created 2026-07-11, last modified 2026-07-15; verified via
the npm registry). The CLI is 4,261 lines of TypeScript across 15 modules with **51 unit tests, all
passing** when run during this evaluation (2026-07-18).

---

## 3. Evidence Log — Real Builds

Five projects, in ascending order of duration. Public repos are linked; the private system is
aggregate-only.

### 3.1 Hackathon build A — `agentic-cookbook` (~2 days)

- **Source:** [github.com/shahabuddin135/agentic-cookbook](https://github.com/shahabuddin135/agentic-cookbook)
  — created 2026-06-02, last pushed 2026-06-03 (repo metadata): a **~2-day, fullstack TypeScript
  build** of 257 files.
- **Structure evidence:** a full split-mode spec tree — `spec/backend_specs/arch/` with six module
  files (auth, agent, compliance, conversations, database, profile) plus `arch_index.md`, a
  four-domain `contract/` with `contract_index.md`, and phase-organized individual task files.
  The project was big enough to trigger split mode, and split mode is what's on disk.
- **Task tracking evidence:** the committed `task_index.md` carries live statuses — **18 done, 7
  todo, 1 blocked** — showing the registry was used as a working execution ledger, not decoration.
- **Deviation observed:** `status: blocked` is **not a defined value** in the SLC spec
  (`todo | in-progress | done`). Real usage needed a state the format lacks (§6.3).
- **Unverified:** hackathon placement/outcome; how much manual correction the specs needed
  during the build.

### 3.2 Hackathon build B — `spec-builder-app` (~2 days)

- **Source:** [github.com/shahabuddin135/spec-builder-app](https://github.com/shahabuddin135/spec-builder-app)
  — created 2026-06-06, last pushed 2026-06-07: a **~2-day Python + TypeScript fullstack build**
  of 75 files.
- **Structure evidence:** the *opposite* mode — single-file `ARCH.md`, `CONTRACT.md`, `PLAN.md`
  with one `task_index.md`. A small project stayed in the low-overhead mode, exactly as the
  split rule ("single file preferred under 4 KB / 3 domains") prescribes.
- **Together, A and B demonstrate:** the size-triggered split protocol is not theoretical — two
  builds a week apart landed on different modes matching their scale.

### 3.3 The companion SaaS project (in progress) — measured context economy

A local SaaS build (a brand-design tool; spec tree inspected on disk during this evaluation):

- **Scale:** 125 spec files, 143 KB total; split mode with **9 architecture modules and 9 contract
  domains**, 5 backend phases, 64 individual task files; `task_index.md` shows **32 done, 2
  in-progress**.
- **Validation:** `slc doctor --json` run during this evaluation: **0 errors, 0 warnings, exit
  code 0** on all 125 files.
- **Measured per-task context load** (file sizes measured on disk):
  - HOT tier, loaded once per session: `SPEC.md` (1.5 KB) + `task_index.md` (5.1 KB) +
    `arch_index.md` (1.9 KB) + `contract_index.md` (1.6 KB) ≈ **10.1 KB**
  - WARM tier, per task: one task file (0.6–1.2 KB) + one arch section (1.1–1.8 KB; one outlier
    module at 6.1 KB) + one contract section (0.9–1.4 KB) ≈ **2.6–4.4 KB** typical
  - **Total ≈ 13–15 KB per task vs. 143 KB for the whole tree — a ~90% reduction.**
- **What this does and does not prove:** the framework's headline "~90% context reduction" was
  previously pure design arithmetic. It is now **real arithmetic on a real project's files**. It is
  still not a benchmark of *agent behavior* — nothing yet measures whether an agent in practice
  loads only these files, or what the accuracy delta is (§6.5, §8).

### 3.4 The failure log — and the fixes it forced

The same project's repo contains a `problems_faced.md` with two entries, quoted in substance:

1. *"I stopped SLC midway, and then there was no way to continue from where I left off."*
2. *"backend.prompt.md exceeding the length we desired — SLC.md and the universal structure were
   embedded into a single file with the prompt, killing the purpose."* (The purpose being token
   economy.)

Both failures are now verifiably fixed in the shipped CLI:

- Resume: `src/flow.ts` implements a Resume/Regenerate gate over persisted state, and
  `src/harness.ts` persists the mission map; commits dated 2026-07-12 ("improved handling of
  interrupted runs and output reuse") and 2026-07-15 ("add atomic file write utility").
- Prompt bloat: `src/rulebook.ts` (`stageRulebook`) stages the rulebook once under
  `.slc/rulebook/`; commit dated 2026-07-12 ("stage rulebook for bridge mode to reduce prompt
  size").

**Why this matters for the evaluation:** it is the strongest available proof that the redesign was
driven by real usage rather than speculation — and simultaneously proof that the pre-redesign
version failed at basic operational resilience (§6.1).

### 3.5 The 6-month production system (private — aggregates only)

A production backend built and continuously grown under SLC for roughly six months serves a live
API whose OpenAPI surface was measured (not inspected in detail) for this evaluation:

- **93 paths / 116 operations**, organized under **19 tagged domains**, with **122 schemas**
  (a 154 KB OpenAPI document).
- The system is live and reachable; per the builder it ships new features continuously.
  **Repo and specs are private; nothing beyond these aggregate counts is disclosed here.**

**What is verified:** a system of genuinely non-trivial scale (an order of magnitude beyond the
hackathon builds) exists, runs in production, and grew for six months under this methodology.
**What is unverified (and important):** whether its spec tree remained in sync with the code over
those six months, how often the framework required workarounds at that scale, and whether it uses
the current or pre-redesign structure. This is the single most valuable case study SLC has, and it
is currently unauditable by outsiders (§8).

### 3.6 The framework's own demo repo

The SLC demo/marketing repo itself carries a 45-file spec tree (93 KB) from which its backend and
frontend were built. Run during this evaluation, `slc doctor` flagged **one real warning**: a
`DUPLICATE_BLOCK` — the block name `project_structure` defined in both `backend_specs/ARCH.md` and
`frontend_specs/ARCH.md`. Two readings, both fair: the validator catches exactly the cross-file
collision class it was built for — and even the flagship's own tree drifted into a warning state.

---

## 4. Market Comparison (July 2026)

The landscape moved between June and July 2026. Verified updates:

- **GitHub Spec Kit** has grown into the category incumbent: **111k stars, 9.8k forks, 55+
  releases since February 2026, 35 agent integrations**, and has repositioned from an SDD toolkit
  into a general "intent-driven harness." Community sentiment is genuinely split: reports of
  hours spent correcting generated specs, and of structure producing "volume rather than
  fidelity" on brownfield systems.
- **AGENTS.md** (60,000+ adopting projects) is stewarded by the Agentic AI Foundation under the
  Linux Foundation; its **v1.1 proposal** (explicit semantics, progressive disclosure) — i.e., the
  standard reaching toward structure SLC already has — remains an **open proposal**, not shipped.
- **Flat instruction files** (`CLAUDE.md`, Cursor rules, `copilot-instructions.md`) remain what
  they were: instruction anchors, not spec systems.

Comparison against SLC's *current* state, with the brief's required distinction — is each SLC
difference **structural** (built into format/tooling) or **convention** (discipline the user must
supply), and is it **validated** by the §3 evidence or still theoretical?

| Axis | Best alternative | SLC now | Structural or convention? | Validated by evidence? |
|---|---|---|---|---|
| Typed, machine-parseable spec grammar | Spec Kit templates + markers | `@block` grammar + published validator | **Structural** (doctor parses & rejects) | ✅ live doctor runs, §3.3/§3.6 |
| Context tiering (HOT/WARM/COLD + `depends_on` JIT loading) | Spec Kit per-feature folders (coarse) | Index+section split protocol, per-task loads | **Structural** (file layout) + **convention** (agent must obey) | ✅ on-disk arithmetic §3.3 · ❌ agent behavior unbenchmarked |
| Spec-tree validation in CI | Spec Kit `/analyze` (agent-interpreted) | `slc doctor --json`, exit codes, 16 codes | **Structural** | ✅ caught a real defect §3.6 |
| Merge safety (9 dedicated diagnostics, slug ids, status merge rule) | none comparable | shipped in doctor + spec law | **Structural** | 🟡 partial — cross-file duplicate caught §3.6; no real multi-dev merge case yet |
| FE-derives-from-BE contract rule | none | generation order enforces it; `CONTRACT_MISMATCH` in doctor | **Structural** | 🟡 present in all inspected trees; no captured mismatch incident |
| Requirement audit before generation (scrutiny gate) | Spec Kit `/clarify` | LLM-audit with blockers/decisions/assumptions | **Structural** (flow won't skip it) | 🟡 shipped 2026-07-11; usage evidence thin |
| Security/redaction law + secret scan before LLM calls | none (sections at best) | `SENSITIVE_DATA_LEAK` + pre-send scan + `.slc_secrets` | **Structural** | 🟡 verified in source; no captured leak-prevention incident |
| Resumable, crash-safe generation runs | n/a (rivals don't generate this way) | mission.json harness, atomic writes, output reuse | **Structural** | ✅ built in response to a documented failure §3.4; fix itself lightly battle-tested |
| No-API-key operation (bridge mode) | varies by runtime | prompt-file bridge + staged rulebook | **Structural** | ✅ bridge artifacts present in real repos |
| Ecosystem, adoption, governance | AGENTS.md (60k+ projects, Linux Foundation); Spec Kit (111k stars) | ~600 first-week npm downloads, single author | — | ❌ SLC's clear loss, §6.4 |

**The competitive read:** Spec Kit converged toward *breadth* (any agent, any process); SLC
converged toward *depth* (a typed format a validator can actually falsify). Nothing in the
July 2026 landscape ships SLC's combination of grammar + tiering + merge diagnostics + redaction
law — but nothing about SLC's install base yet forces the market to care.

---

## 5. Strengths — Proof-Backed Only

Each strength cites its evidence. Design intentions without demonstrated results were discarded.

1. **Mechanical validation that finds real defects.** `slc doctor` passed a 125-file tree (0/0)
   and flagged a genuine cross-file `DUPLICATE_BLOCK` in another — both live runs during this
   evaluation (§3.3, §3.6). Sixteen diagnostic codes verified in source; 51/51 unit tests passing.
2. **Measured ~90% per-task context reduction on a real project.** 13–15 KB per task vs. a 143 KB
   tree, from on-disk file sizes of a real SaaS build (§3.3). The June claim was arithmetic on a
   hypothetical; this is arithmetic on a shipped tree.
3. **The structure scales in both directions.** A 75-file project stayed single-file; 125- and
   257-file projects went split-mode with indexes — three independent builds matching the split
   rule's intent without being forced by tooling (§3.1–3.3).
4. **A working feedback loop from failure to shipped fix.** Two documented real-usage failures →
   two verifiable structural fixes (resume harness, rulebook staging) with commits inside five
   weeks (§3.4). Frameworks that metabolize their own failure reports this fast are rare at any
   maturity level.
5. **Task registries used as real execution ledgers.** Live status distributions in two
   independent projects (18/7/1 and 32/2) show the single-source-of-truth status model operating
   during actual builds, not just at generation time (§3.1, §3.3).
6. **Longevity signal at production scale.** A 116-operation, 19-domain, 122-schema API built and
   grown for six months under the methodology, live today (§3.5). Aggregate-verified; the
   strongest — and least inspectable — evidence SLC has.
7. **Standards-bridging instead of standards-fighting.** Generated `AGENTS.md`/`CLAUDE.md` files
   observed in three real repos route any compliant agent into `SPEC.md` — converting the June
   research's top adoption recommendation into shipped behavior (§2.7).

---

## 6. Flaws — Proof-Backed Only

Held to the same evidentiary bar as §5. No softening.

1. **The pre-redesign version failed at basic operational resilience — recently, not
   historically.** "No way to continue from where I left off" was written by a real builder about
   a real interrupted run (§3.4). The fix shipped 2026-07-12. Five weeks of fix-age is not a track
   record; the resume path's own reliability is essentially untested in the wild.
2. **The framework undermined its own core pitch before July.** SLC's thesis is token economy —
   yet bridge mode embedded ~40 KB of rulebook into every prompt, "killing the purpose" in the
   builder's own words (§3.4). It's fixed, but it demonstrates that SLC's guarantees live or die
   on delivery mechanics, not just format design.
3. **Real usage already exceeded the format's vocabulary.** `status: blocked` in a committed task
   index (§3.1) is an undefined value under SLC's `todo | in-progress | done` enum. The validator's
   status handling and the spec don't account for blocked/abandoned work — a small but genuine
   expressiveness gap surfaced by the very first hackathon build.
4. **Adoption is near-zero, and the gap is widening.** ~600 npm downloads in week one — 409 on
   launch day (launch-day traffic typically includes CI and curiosity installs), settling to
   10–120/day after. Meanwhile Spec Kit added 55+ releases and 35 integrations in five months, and
   AGENTS.md has Linux Foundation governance. Single author, no external contributors, no
   third-party case studies. Superior mechanics with no install base historically lose to inferior
   mechanics with distribution.
5. **The headline benchmark still doesn't exist.** The ~90% figure is on-disk arithmetic (§3.3),
   not a measured comparison of agent behavior, token consumption, or output accuracy with and
   without SLC. The June research recommended publishing a reproducible benchmark; five weeks and
   one redesign later, none exists.
6. **Enforcement stops at the spec tree's edge.** `slc doctor` validates spec internal
   consistency. Nothing enforces the *runtime* protocol — an agent can still skip `read_order`,
   load everything, or ignore `depends_on`, and nothing detects it. The MAY-tier features (hash
   change detection, `failure_if_skipped` aborts, computed blocks, signatures) remain
   defined-but-unenforced by the spec's own admission (SLC.md §10.1). Determinism is now
   *mechanical at rest, contractual in motion*.
7. **No spec-vs-code drift detection.** The classic SDD failure mode — code evolves, specs go
   stale — has no automated answer. Doctor cannot see code. The six-month project would be the
   proving ground for whether specs stayed synchronized, and precisely that evidence is private
   and unverified (§3.5). The maintenance-tax critique from the June research stands unresolved.
8. **The merge-safety layer is validated only at its edges.** Nine diagnostics and slug-id law
   exist (§2.4), and one cross-file duplicate was caught (§3.6) — but every evidence project is
   effectively single-developer. No real two-branch merge incident has tested the layer it was
   built for.
9. **Test coverage is one file deep.** 51 passing unit tests live in a single `unit.test.mjs`;
   there are no integration tests driving a full generation run against a real or mocked agent
   end-to-end. For a tool whose value proposition is *reliability of process*, the test surface is
   thinner than the claim.
10. **Even the flagship demo tree drifted.** The demo repo's own spec tree carries a live
    `DUPLICATE_BLOCK` warning (§3.6). The validator working as intended is the good news; the bad
    news is that nothing in the workflow forced the warning to be fixed — warnings don't block,
    and evidently didn't prompt cleanup either.

---

## 7. Net Assessment

**What SLC's current architecture is actually good for — with evidence:** solo or small-team,
greenfield, fullstack builds where the backend contract should drive the frontend and where the
builder wants a validated, resumable, CI-checkable spec layer over any AI subscription they already
pay for. This is exactly the envelope the evidence covers: two ~2-day hackathon builds at opposite
structural scales, a 125-file SaaS tree passing validation cleanly with ~90% measured per-task
context savings, and a six-month production system at 116-operation scale.

**What it is not yet proven for:** multi-developer teams merging spec branches (the machinery
exists; the incident evidence doesn't), brownfield codebases (zero evidence — and this is where
Spec Kit's community reports the most pain, so it cannot be assumed easy), regulated/enterprise
audit contexts (redaction law exists in code; no third-party audit has exercised it), and any
claim requiring an independent benchmark (token savings, accuracy deltas, speed-to-ship).

**The honest one-paragraph verdict:** SLC in July 2026 is no longer a paper design — it is a
small, real, tested tool whose format claims are now partially machine-enforced and whose two
documented failures were fixed in shipped code within weeks. Architecturally it remains the most
disciplined spec system surveyed, and it is now the only one in its class that can *falsify* its
own spec trees mechanically. But it is a v0.1.x product with a one-week-old install base competing
against a 111k-star incumbent and a Linux-Foundation-governed standard. For the flaws to matter
less, three things need to be true: a published, reproducible benchmark replacing the arithmetic
(§6.5); one auditable long-horizon case study — the six-month system, sanitized — replacing the
aggregate counts (§6.7); and enough adoption that at least one real multi-developer merge exercises
the machinery built for it (§6.8). All three are evidence problems, not design problems — which is
both the good news and the burden of proof.

---

## 8. Open Gaps — What This Evaluation Could Not Verify

Listed so a future pass (or an outside reader) knows exactly where the evidence ends.

1. **The six-month project's spec tree.** Private. Verified only as a live API of 93 paths / 116
   operations / 19 domains / 122 schemas. Unknown: spec-code sync over time, workaround count,
   whether it runs pre- or post-redesign structure. A sanitized excerpt or metrics export would be
   the single highest-value piece of evidence SLC could publish.
2. **Agent compliance with the read protocol.** No instrumentation exists to confirm agents load
   only `depends_on` sections in practice. The ~90% figure is file arithmetic until this is
   measured.
3. **Hackathon outcomes.** The two builds' timelines and structures are repo-verified; their
   competitive results and the amount of mid-build manual correction are not.
4. **Download quality.** 600 first-week downloads cannot be decomposed into humans vs. CI/bots vs.
   repeat installs; active-user count is unknown.
5. **Cross-model behavior.** All inspected evidence comes from one builder's toolchain. Whether
   the spec trees produce equivalent results across Claude / GPT / Gemini / local models is
   untested.
6. **The taste/design subsystem** (540 lines, the largest single CLI module): no project in the
   evidence set demonstrably used the `inspo/` reference-file pipeline; it ships but is
   usage-unverified.

---

## Appendix — Method & Sources

**Local evidence (measured 2026-07-18):** framework files (`SLC.md` v0.2,
`slc_universal_structure.md`, `GROUNDWORK.md`); CLI source (`@wewiselabs/slc`, 15 TS modules,
4,261 lines; `npm test`: 51/51 passing; git history 2026-07-11 → 2026-07-15); live `slc doctor`
runs on two spec trees; on-disk size measurements of three spec trees; npm registry metadata and
download counts; OpenAPI aggregate counts of one private production API (no contents disclosed).

**Public repos:** [agentic-cookbook](https://github.com/shahabuddin135/agentic-cookbook) ·
[spec-builder-app](https://github.com/shahabuddin135/spec-builder-app) ·
npm: [`@wewiselabs/slc`](https://www.npmjs.com/package/@wewiselabs/slc)

**Market sources (July 2026):**
[GitHub Spec Kit](https://github.com/github/spec-kit) and its
[docs](https://github.github.com/spec-kit/) ·
[Spec Kit 2026 review](https://vibecoding.app/blog/spec-kit-review) ·
[Spec-Driven Development: 2026 guide](https://thebcms.com/blog/spec-driven-development) ·
[AGENTS.md](https://agents.md/) and the
[v1.1 progressive-disclosure proposal](https://github.com/agentsmd/agents.md/issues/135) ·
[Linux Foundation — Agentic AI Foundation](https://www.linuxfoundation.org/press/linux-foundation-announces-the-formation-of-the-agentic-ai-foundation) ·
[AGENTS.md format guide](https://www.morphllm.com/agents-md-guide)

**Baseline:** `research.md` (June 2026 competitive evaluation) — used for before/after comparison
only; superseded by current framework files wherever they conflict.

*Compiled 2026-07-18. Numbers current as of that date; the agent-tooling space moves fast —
re-verify version-specific figures before quoting.*
