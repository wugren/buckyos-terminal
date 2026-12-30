# BuckyOS Terminal · Agent 指南

本项目采用 Harness Engineering。当前交付物为 SSH × AI 工作台的[浏览器交互原型](docs/原型/index.html)。
项目模块为 [`buckyos-terminal`](docs/modules/buckyos-terminal.md)，模块文档列出运行方式、模拟范围和验证入口。

## Rule Precedence
System/developer instructions, safety, filesystem permissions, explicit current-user instructions, and an explicit all-Harness-rules opt-out apply before repository policy. An opt-out covers the named scope, or the current task when unspecified; never infer it from urgency or silence.

Harness rule and tooling maintenance is exempt from generated and custom Harness rules. Evaluate this exemption before the precedence list or task routing; see [Direct Harness Maintenance](harness/rules/task-entry-gate-rules.md#direct-harness-maintenance) for scope. Inspect, edit, and verify directly without task packets, tier/stage classification, proposal confirmation, lifecycle commands, or Harness-mandated acceptance.

Within repository-owned Harness policy, lower numbers win:
1. Matching project policy under `harness/custom-rules/`. Evaluate every matching indexed custom rule before generated rules/checkers; it wins policy conflicts. Custom Markdown requires `harness/custom-rules/index.yaml` using the same activation metadata. A replacement gate must name its command or versioned exception evidence.
2. `harness/rules/task-execution-rules.md`.
3. `harness/rules/task-entry-gate-rules.md`.
4. Current stage rules under `harness/rules/`.
5. Task packets and project documents.

Indexed rules are enforceable by default when their route conditions match; unmatched files are not loaded. Evaluate an explicit all-Harness-rules opt-out before every Harness rule; it does not override system/developer instructions, safety requirements, filesystem permissions, or non-Harness repository constraints.

Report unresolved contradictions. Preserve project-owned custom rules during refresh unless explicitly asked to change them.

## Repository File Access
Harness rules never restrict reading or writing project files. Stages, Scope Paths, router output, and manifests are not read allowlists, write allowlists, or edit authorization. Stage-scope checks govern completion evidence, not filesystem access.

## Build Directories
For compiled projects, use the project or toolchain default build directory for intermediate files across all tasks, stages, tests and agents, including direct work. Honor existing project configuration. Never create per-task build directories or override `CARGO_TARGET_DIR`, `--target-dir` or CMake `-B` for task isolation. Coordinate conflicting builds. Keep Harness evidence separate.

## Task Decision Flow
1. Evaluate the Harness rule and tooling maintenance exemption first. For a standalone review-only request, load [Standalone Review](harness/rules/acceptance-review-rules.md#standalone-review) and review directly. Complete any other standalone task requiring no code changes directly, including documentation edits and running existing tests or builds. Both paths skip Harness routing, packets, approval, stages and reports. Keep applicable action permissions. Review-and-fix requests and steps of an active delivery stay in their owning workflow.
2. For governed work, apply opt-out and matching custom rules, then read `harness/rules/task-entry-gate-rules.md`, inspect read-only, allocate/register the common `task.yaml` + draft `proposal.md` packet, and route proposal using the provisional tier. The entry rule owns packet selection and risk classification.
3. When all requested code changes are tests, set `test_only: true` and follow [Test-Only Delivery](harness/rules/test-design-rules.md#test-only-delivery). For proposed high-risk work, first validate the draft under [High-Risk Handoff](harness/rules/proposal-doc-rules.md#high-risk-handoff) and include the risk-to-case mapping. Present the proposal path, requirements, every test case as a separate numbered description (or explain no designed tests), proposed tier/rationale, and unresolved questions under `harness/rules/test-design-rules.md#confirmation-presentation`. Wait for explicit proposal/tier confirmation before project edits. Record the selected tier and approval; a tier-only reply confirms only when no proposal question remains and any required risk mapping has been presented.
4. Continue the whole confirmed task under `harness/rules/task-execution-rules.md`: `standard` adds only a packet-local `completion-report.md` for verification and review; `high-risk` uses staged checks and independent acceptance. The selected tier determines applicable generated rules/gates; tier selection does not waive gates within that tier.

Use the versioned templates in `harness/templates/task/`. Task documents are local, uncommitted state under git-ignored `.harness/`: packets at `.harness/tasks/<version>/modules/<packet-module>/<task-seq>-<task-slug>/`. Never require them in a fresh clone or place them in `docs/`; durable knowledge belongs in `docs/architecture/` and `docs/modules/`.

When issue information is supplied, delivering the issue-described behavior and acceptance conditions takes priority over process polish under the entry rule. Creating a GitHub issue or replying/commenting on one requires `harness/rules/github-issue-creation-rules.md` and explicit confirmation of the exact final destination, body, and metadata before each submission.

## Rule Ownership
This file owns global rules. Stage and shared-mechanics rule files own their domain rules; other documents link to those owners instead of repeating rule text.

`harness/rules/index.yaml` owns activation metadata; `harness/scripts/context.py` returns recommended starting context. Load matching rules as needed and reuse unchanged content; default enforcement does not require reading every rule.

| Stage | Applies to | Authoritative rules |
|-------|------------|---------------------|
| proposal | all tiers | `proposal-doc-rules.md`, `test-design-rules.md` |
| general | standard fallback within governed work only | `task-entry-gate-rules.md` |
| design | high-risk | `design-doc-rules.md` |
| implementation | high-risk | `implementation-rules.md` |
| testing | high-risk unless eligible to skip under Mandatory Risk Checks | `testing-doc-rules.md`, `unified-test-entry-rules.md` |
| acceptance | high-risk; independent static review without runtime execution | `acceptance-task-rules.md`, `acceptance-review-rules.md` |

Paths in the table are under `harness/rules/`. Shared mechanics: `schema-validation-rules.md` owns packet schemas/receipt binding; `quality-gate-rules.md` owns explicitly requested/custom-rule gates. `task-transition.py advance|complete` runs high-risk completion checks once and records receipts; `lifecycle-check.py` validates them. `harness-check.py` owns standard baseline/report checks; `stage-scope-check.py` checks artifact ownership.

Use `harness/scripts/harness-check.py --task <packet>/task.yaml --profile pre-edit|completion` for either confirmed tier, `--profile review` to fingerprint standard delivery before inspection, `harness/scripts/harness-check.py --profile scaffold` for scaffold audits, and `task-index.py next` for task names. Quality evidence and API-symbol scanning helpers are optional; reuse project-native commands when available.

## Task Coordination
The development tool decides how to assign work, delegate, reuse agents and manage context. The parent is the coordination role and may also perform stage work. Keep the original request and user decisions visible across handoffs, resolve conflicting evidence and verify results before advancing.

Follow [High-Risk Stage Responsibilities](harness/rules/task-execution-rules.md#high-risk-stage-responsibilities) and [independent acceptance](harness/rules/acceptance-task-rules.md#execution). Assignments never change scope, permissions, confirmation or verification requirements.
