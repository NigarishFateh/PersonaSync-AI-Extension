# PersonaSync AI: Jira Implementation Backlog

This backlog is project-specific for the current codebase and aligned to:
- `src/app/background/serviceWorker.js`
- `src/app/services/ReplyService.js`
- adapter layer in `src/domain/detection/adapters/*`
- persistence in `src/infrastructure/persistence/ChatDatabase.js`
- prompt/retrieval/generation stack in `src/domain/ai/*` and `src/domain/context/*`

## 1) Epic Map

| Epic Key | Epic Name | Goal | Duration |
|---|---|---|---|
| PS-EPIC-01 | Context Integrity & Selector Resilience | Eliminate wrong-contact context and selector drift failures | 2 weeks |
| PS-EPIC-02 | Grounded Generation Guardrails | Reduce hallucination and repetition in replies | 2 weeks |
| PS-EPIC-03 | RAG Foundation (Data + Retrieval) | Add semantic memory and hybrid retrieval | 3 weeks |
| PS-EPIC-04 | RAG Production Path (Rerank + Prompt Evidence) | Make retrieval first-class in generation | 3 weeks |
| PS-EPIC-05 | Service Worker Refactor | Reduce orchestration complexity and regression risk | 3 weeks |
| PS-EPIC-06 | Security & Secrets Hardening | Remove key leakage and enforce secure key lifecycle | 1 week |
| PS-EPIC-07 | Evaluation Harness & Quality Gates | Ship deterministic quality checks pre-release | 2 weeks |
| PS-EPIC-08 | Observability & Analytics | Add metrics/traces for groundedness and failures | 2 weeks |
| PS-EPIC-09 | Product UX Reliability | Improve user trust via confidence-driven UX | 2 weeks |
| PS-EPIC-10 | Release, Migration, and Rollout | Safe phased rollout with rollback guarantees | 1-2 weeks |

---

## 2) Detailed Jira Tickets

## PS-EPIC-01: Context Integrity & Selector Resilience

### PS-101 (Story): Contact Identity Confidence Engine
- Description: Introduce confidence scoring for `getActiveContact()` across all adapters.
- Scope:
  - add confidence output and reason codes
  - reject UI labels/panels as contact IDs
  - enforce fallback to last known good contact
- Acceptance Criteria:
  - zero context switches to known UI labels in QA datasets
  - confidence score logged for every contact transition
  - low-confidence transitions blocked from auto-send
- Estimate: 5 SP
- Depends On: None

### PS-102 (Task): WhatsApp Selector Harden + Canary Fallbacks
- Description: Expand resilient selectors and version-safe fallback map in `WhatsAppAdapter`.
- Acceptance Criteria:
  - selector health passes in latest WhatsApp UI
  - contact parsing remains stable for 30 min session replay
- Estimate: 3 SP
- Depends On: PS-101

### PS-103 (Task): Discord/Instagram/GoogleChat Contact Confidence Parity
- Description: Apply same identity confidence pattern to all adapters.
- Acceptance Criteria:
  - common confidence contract implemented in all adapters
  - platform-specific false positives documented and mitigated
- Estimate: 5 SP
- Depends On: PS-101

### PS-104 (Task): Adapter Health Policy in `HealthMonitor`
- Description: Add graded health states: healthy/degraded/critical with policy actions.
- Acceptance Criteria:
  - degraded mode triggers manual-only suggestions
  - critical mode suppresses auto-send and surfaces user warning
- Estimate: 3 SP
- Depends On: PS-101

---

## PS-EPIC-02: Grounded Generation Guardrails

### PS-201 (Story): Output Guard Service
- Description: Move hallucination/repetition checks into dedicated reusable guard module.
- Acceptance Criteria:
  - guard module called before every final suggestion
  - guard reason codes persisted in telemetry
- Estimate: 5 SP
- Depends On: PS-101

### PS-202 (Task): Strict Regeneration Strategy
- Description: On guard failure, regenerate with strict grounding constraints + lower temperature.
- Acceptance Criteria:
  - max 1 retry policy implemented
  - second failure falls back safely
- Estimate: 3 SP
- Depends On: PS-201

### PS-203 (Task): Clarification-First Uncertainty Mode
- Description: If context confidence/retrieval confidence is low, ask concise clarification instead of guessing.
- Acceptance Criteria:
  - uncertainty branch triggered by configurable thresholds
  - no fabricated details in uncertainty cases
- Estimate: 3 SP
- Depends On: PS-201

### PS-204 (Task): Language-Lock Validator (Roman Urdu / Mixed)
- Description: Prevent language drift when incoming message language is detected.
- Acceptance Criteria:
  - output language mismatch rate < 5% in language eval set
- Estimate: 2 SP
- Depends On: PS-201

---

## PS-EPIC-03: RAG Foundation (Data + Retrieval)

### PS-301 (Story): Memory Chunk Store in IndexedDB
- Description: Create `memory_chunks` store and schema migration.
- Scope:
  - chunk metadata
  - embeddings
  - linkage to source messages
- Acceptance Criteria:
  - migration is backward compatible
  - chunk writes/reads benchmarked and documented
- Estimate: 8 SP
- Depends On: PS-104

### PS-302 (Task): Chunking Pipeline
- Description: Build chunker for conversation history with overlap and token-aware segmentation.
- Acceptance Criteria:
  - chunk boundaries deterministic
  - chunk size configurable by policy
- Estimate: 5 SP
- Depends On: PS-301

### PS-303 (Task): Embedding Provider Abstraction
- Description: Add interface for embedding providers with local/hybrid strategy.
- Acceptance Criteria:
  - at least one provider implementation integrated
  - fallback path defined if provider unavailable
- Estimate: 5 SP
- Depends On: PS-301

### PS-304 (Task): Hybrid Retriever (Lexical + Vector)
- Description: Build retrieval service that merges keyword and embedding matches.
- Acceptance Criteria:
  - returns ranked candidate set with per-item score components
  - latency budget under target (define p95)
- Estimate: 8 SP
- Depends On: PS-302, PS-303

### PS-305 (Task): Retrieval Cache and Invalidations
- Description: Add short-lived retrieval cache keyed by conversation/query fingerprint.
- Acceptance Criteria:
  - stale cache invalidated on new message ingest
  - cache hit/miss telemetry emitted
- Estimate: 3 SP
- Depends On: PS-304

---

## PS-EPIC-04: RAG Production Path (Rerank + Prompt Evidence)

### PS-401 (Story): Rerank Service Integration
- Description: Add reranker step for top candidate selection before prompt assembly.
- Acceptance Criteria:
  - rerank can be toggled by settings
  - top evidence quality improves in eval harness
- Estimate: 8 SP
- Depends On: PS-304

### PS-402 (Task): Evidence-Block Prompt Format
- Description: Refactor `PromptManager` to include explicit evidence blocks and constraints.
- Acceptance Criteria:
  - prompt includes only top-k validated evidence
  - model instructed to avoid unsupported claims
- Estimate: 5 SP
- Depends On: PS-401

### PS-403 (Task): Retrieval Confidence -> Approval Policy
- Description: Use retrieval confidence in approval/auto-send decisioning.
- Acceptance Criteria:
  - low confidence forces manual mode
  - confidence reason shown in UI explanation
- Estimate: 3 SP
- Depends On: PS-401, PS-201

### PS-404 (Task): Cross-Platform Identity Retrieval
- Description: When identity-linked profiles exist, merge retrieval candidates across platforms.
- Acceptance Criteria:
  - cross-platform retrieval only when identity link confidence is high
  - retrieval provenance maintained by platform source
- Estimate: 5 SP
- Depends On: PS-304, PS-101

---

## PS-EPIC-05: Service Worker Refactor

### PS-501 (Story): Message Router Extraction
- Description: Replace giant switch-case with typed handlers registry.
- Acceptance Criteria:
  - handler map covers all message types
  - parity tests pass with old behavior
- Estimate: 8 SP
- Depends On: None

### PS-502 (Task): Policy Layer Split (Risk/Privacy/Approval)
- Description: Separate policy decisions from generation orchestration.
- Acceptance Criteria:
  - clear service boundaries and unit tests
  - no direct policy branching in route handlers
- Estimate: 5 SP
- Depends On: PS-501

### PS-503 (Task): Conversation Locking Standardization
- Description: unify lock semantics and timeout handling.
- Acceptance Criteria:
  - no deadlock/leak in concurrent generation stress tests
- Estimate: 3 SP
- Depends On: PS-501

---

## PS-EPIC-06: Security & Secrets Hardening

### PS-601 (Bug): Remove Hardcoded API Keys from Source
- Description: purge in-code secrets and rotate compromised keys.
- Acceptance Criteria:
  - no secrets in repo via scanner
  - key-rotation runbook completed
- Estimate: 3 SP
- Depends On: None

### PS-602 (Task): Secrets Storage Policy
- Description: enforce key storage only in approved secure extension paths.
- Acceptance Criteria:
  - key read/write centralized in one module
  - policy violations logged and blocked
- Estimate: 3 SP
- Depends On: PS-601

### PS-603 (Task): CI Secret Scanning
- Description: add pre-merge secret scanning and commit hooks.
- Acceptance Criteria:
  - CI fails on exposed-key signatures
  - baseline false positives tuned
- Estimate: 2 SP
- Depends On: PS-601

---

## PS-EPIC-07: Evaluation Harness & Quality Gates

### PS-701 (Story): Offline Conversation Replay Harness
- Description: deterministic replay for ingestion -> retrieval -> generation.
- Acceptance Criteria:
  - replay outputs stable snapshots
  - test corpus includes WhatsApp/Discord/GoogleChat/Instagram
- Estimate: 8 SP
- Depends On: PS-501

### PS-702 (Task): Groundedness and Repetition Metrics
- Description: Implement automated metrics and thresholds.
- Acceptance Criteria:
  - groundedness score computed per output
  - repetition ratio tracked and asserted
- Estimate: 5 SP
- Depends On: PS-701, PS-201

### PS-703 (Task): Language Consistency Tests
- Description: Add English/Roman Urdu/mixed-language quality dataset.
- Acceptance Criteria:
  - mismatch rates reported in CI
  - threshold breaches fail build
- Estimate: 3 SP
- Depends On: PS-701

### PS-704 (Task): Selector Stability Test Pack
- Description: page-fixture selector tests for adapters.
- Acceptance Criteria:
  - selectors validated against fixture snapshots
  - critical selector failures trigger release block
- Estimate: 5 SP
- Depends On: PS-102, PS-103

---

## PS-EPIC-08: Observability & Analytics

### PS-801 (Story): Generation Trace Logging
- Description: trace each generation with policy/retrieval/guard decisions.
- Acceptance Criteria:
  - trace ID attached from request to send
  - logs redact sensitive content by default
- Estimate: 5 SP
- Depends On: PS-501

### PS-802 (Task): Retrieval Telemetry Dashboard
- Description: expose top-k retrieval hit quality and latency stats.
- Acceptance Criteria:
  - p50/p95 retrieval latency visible
  - top failure modes visible
- Estimate: 3 SP
- Depends On: PS-304

### PS-803 (Task): User-facing Confidence Explanation
- Description: explain confidence score factors in suggestion UI.
- Acceptance Criteria:
  - explanation includes retrieval confidence and context quality
  - feature flag for rollout
- Estimate: 3 SP
- Depends On: PS-403, PS-801

---

## PS-EPIC-09: Product UX Reliability

### PS-901 (Story): Confidence-driven Auto-send Safety
- Description: auto-send only above confidence threshold + healthy context.
- Acceptance Criteria:
  - low confidence automatically routes to manual approval
  - no auto-send on degraded adapter health
- Estimate: 5 SP
- Depends On: PS-104, PS-403

### PS-902 (Task): “Context Uncertain” UX State
- Description: display explicit uncertainty badge and suggest clarification message.
- Acceptance Criteria:
  - badge shown when uncertainty mode activated
  - one-click clarification template available
- Estimate: 3 SP
- Depends On: PS-203

### PS-903 (Task): Suggestion Dedupe UX
- Description: if candidate is repetitive, surface alternate variants or fallback.
- Acceptance Criteria:
  - repeated suggestion auto-suppressed
  - user sees fresh variant or fallback notice
- Estimate: 3 SP
- Depends On: PS-201

---

## PS-EPIC-10: Release, Migration, and Rollout

### PS-1001 (Story): Data Migration Plan for RAG Stores
- Description: migration scripts + rollback for new memory chunk schema.
- Acceptance Criteria:
  - migration idempotent
  - rollback tested on sample data
- Estimate: 5 SP
- Depends On: PS-301

### PS-1002 (Task): Feature Flags and Progressive Rollout
- Description: flags for retriever, rerank, strict guard, confidence auto-send.
- Acceptance Criteria:
  - independent toggles per major subsystem
  - staged rollout documented
- Estimate: 3 SP
- Depends On: PS-401, PS-201

### PS-1003 (Task): Release Readiness Checklist
- Description: quality, security, performance, and privacy gates before release.
- Acceptance Criteria:
  - checklist in repo
  - sign-off by engineering + product
- Estimate: 2 SP
- Depends On: PS-702, PS-603, PS-801

---

## 3) Suggested Sprint Plan (10 Weeks)

## Sprint 1-2
- PS-101, PS-102, PS-201, PS-202, PS-601, PS-602

## Sprint 3-4
- PS-103, PS-104, PS-301, PS-302, PS-303

## Sprint 5-6
- PS-304, PS-305, PS-401, PS-402

## Sprint 7-8
- PS-403, PS-404, PS-701, PS-702, PS-704

## Sprint 9
- PS-501, PS-502, PS-503, PS-801, PS-802

## Sprint 10
- PS-803, PS-901, PS-902, PS-903, PS-1001, PS-1002, PS-1003

---

## 4) Definition of Done (Global)

A ticket is done only if:
1. Code merged with tests.
2. Telemetry events added where relevant.
3. Security/privacy impact documented.
4. Feature flag + rollback path defined for risky behavior.
5. QA replay dataset passes.

---

## 5) Jira Field Template (Copy into Issue Description)

Use this template for each ticket:

```
Context:
Current behavior and why it is insufficient.

Objective:
What must improve (measurable).

Scope:
- In scope:
- Out of scope:

Implementation Notes:
Key modules/files and constraints.

Acceptance Criteria:
1.
2.
3.

Telemetry:
Events, counters, and dashboards to update.

Risks:
Primary failure modes and fallback/rollback.
```

