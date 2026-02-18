# PersonaSync AI: Complete System Flow, Integration Blueprint, and Development Execution Plan

## 1. Document Purpose

This is the master engineering blueprint for making PersonaSync production-grade from every angle:
- architecture clarity,
- step-by-step runtime flows,
- integration plan (module + data + provider),
- exact development plan and rollout sequence,
- quality/security/privacy/reliability gates.

This document is implementation-facing and intended for engineering, product, QA, and release owners.

---

## 2. Current System Snapshot (As-Is)

## 2.1 Core Runtime Surfaces
- Manifest and extension boot: `manifest.json`
- Main orchestrator: `src/app/background/serviceWorker.js`
- Reply pipeline: `src/app/services/ReplyService.js`
- Prompt assembly: `src/domain/ai/PromptManager.js`
- AI provider abstraction: `src/infrastructure/network/AIClient.js`
- Storage and persistence: `src/infrastructure/persistence/ChatDatabase.js`
- Platform controller: `src/domain/detection/PlatformController.js`
- Platform adapters:
  - `src/domain/detection/adapters/WhatsAppAdapter.js`
  - `src/domain/detection/adapters/DiscordAdapter.js`
  - `src/domain/detection/adapters/GoogleChatAdapter.js`
  - `src/domain/detection/adapters/InstagramAdapter.js`
- Content UX and actions:
  - `src/ui/content/features/SuggestionManager.js`
  - `src/ui/content/features/ApprovalService.js`
  - `src/ui/content/features/AttachmentUI.js`
- Context orchestration:
  - `src/domain/context/BulkViewContextManager.js`
  - `src/domain/context/ContextWindowManager.js`

## 2.2 Data Surfaces
- `chrome.storage.sync`
  - user preferences, mode, behavioral controls
- `chrome.storage.local`
  - runtime states, flags, active contexts, keys, baselines
- IndexedDB (via `ChatDatabase`)
  - messages
  - profiles
  - metadata
  - identity links

## 2.3 Current Major Risks
- Contact identity drift from selector instability.
- Context contamination causing out-of-context suggestions.
- Insufficient retrieval discipline for long-range memory.
- Monolithic service worker complexity.
- Missing robust automated quality gates.

---

## 3. Step-by-Step Runtime Flows (Exact)

## 3.1 Boot and Initialization Flow
1. Browser session starts.
2. MV3 service worker starts and executes `importScripts(...)`.
3. Storage schema initializes and migrates.
4. Privacy and risk services initialize.
5. Content scripts are injected per host match.
6. Platform controller starts in content context.

**Inputs**
- browser lifecycle events
- active tab URL

**Outputs**
- initialized services
- adapter selected for active platform

**Failure Modes**
- missing script import
- failed storage migration
- non-ready content context

**Controls**
- retry patterns in controller init
- service-level try/catch with fallback behavior

---

## 3.2 Platform Detection and Adapter Selection Flow
1. `PlatformController.init()` checks registry/fallback adapter availability.
2. Appropriate adapter instance is created.
3. Adapter `init()` waits for platform DOM readiness.
4. Controller starts observer (`EnhancedMessageObserverFixed`).
5. Controller sends `PLATFORM_DETECTED` to background.
6. Active contact polling begins.

**Inputs**
- current hostname + DOM readiness

**Outputs**
- platform metadata in background
- active contact updates (`CONTACT_DETECTED`)

**Key Integrity Constraint**
- `conversationId` must represent real chat context, not UI panel labels.

---

## 3.3 Message Ingestion Flow (Incoming and Outgoing)
1. Observer detects message nodes.
2. Adapter `parseMessage(node)` extracts:
   - text
   - sender
   - direction (`isOutgoing`)
   - message identifier
3. Controller enriches payload with platform/contact metadata.
4. Controller sends `MESSAGE_DETECTED` to background.
5. Background verifies sender authorization.
6. Privacy manager checks operational state.
7. Message is scrubbed/sanitized.
8. Conversation lock acquired for `(platform, conversationId)`.
9. Message persisted to IndexedDB (`saveMessage`).
10. Risk counters update for incoming messages.
11. Personality update path triggers for outgoing messages.
12. Lock released.

**Inputs**
- raw DOM message nodes

**Outputs**
- persistent message records
- updated style/risk state

**Failure Modes**
- wrong sender classification
- wrong conversation binding
- duplicate ingestion

---

## 3.4 Suggestion Generation Flow
1. Incoming message triggers suggestion request from content script.
2. `SuggestionManager.requestSuggestion()` sends `GENERATE_REPLY`.
3. Background receives and validates request.
4. Conversation lock is acquired.
5. Risk policy checks:
   - disabled chat
   - rate limits
   - burnout policy
6. `ReplyService.generateReply(...)` runs:
   - load settings
   - fetch context (`getContextData`)
   - validate/repair context
   - load profile + adaptation
   - build prompt
   - call provider (`generateFromAI`)
   - humanize output
   - run quality guard (hallucination/repetition/out-of-context)
   - strict regenerate once if guard fails
   - fallback if still low quality
7. Background returns result to content script.
8. Lock released.

**Inputs**
- incoming message
- context state
- user preferences

**Outputs**
- suggestion payload
- approval requirement flag
- confidence and explanation

---

## 3.5 Approval and Send Flow
1. Suggestion card is rendered in content UI.
2. If `auto-send` and not forced-manual, send directly.
3. Otherwise user accepts/edits/skips.
4. On send:
   - `APPROVE_MESSAGE` sent to background
   - background routes `SEND_MESSAGE` to content adapter
5. Adapter injects text and triggers send action.
6. Feedback/stat events are persisted.

**Failure Modes**
- compose selector failure
- simulated typing failure
- send button mismatch

**Controls**
- selector fallback list
- keyboard enter fallback
- explicit error callbacks

---

## 3.6 Personality Learning Flow
1. Outgoing messages are analyzed for style features.
2. Incremental updates applied to enhanced personality engine.
3. Periodic extraction computes profile from message history.
4. Profile written to local storage + IndexedDB.
5. Global baseline recomputed from all profiles.

**Output Artifacts**
- per-conversation profile
- global baseline profile

---

## 3.7 Import / Calibration / Export Flow
1. Import payload arrives (`IMPORT_MESSAGES` / `IMPORT_HISTORY`).
2. Payload validated/decrypted if needed.
3. Batch import to DB.
4. Calibration trigger computes profile/baseline.
5. Export path serializes and optionally encrypts data.

---

## 4. Integration Blueprint (To-Be)

## 4.1 Target Subsystems
- `ConversationIdentityService` (new)
- `IngestionPipelineService` (new abstraction around message ingest)
- `RetrievalService` (RAG retrieval)
- `RerankService` (optional but recommended)
- `GroundedGenerationService` (evolved `ReplyService`)
- `OutputGuardService` (quality verification)
- `TelemetryService` (metrics/traces/evals)

## 4.2 Integration Contracts

## Identity Contract
- Input: adapter contact candidates + DOM context
- Output:
  - stable `conversationId`
  - `identityConfidence`
  - `identityReason`

## Retrieval Contract
- Input:
  - platform, conversationId
  - incomingMessage
  - intent + language
- Output:
  - `candidates[]`
  - `rankedEvidence[]`
  - `retrievalConfidence`
  - `retrievalTraceId`

## Generation Contract
- Input:
  - prompt + evidence blocks + policy constraints
- Output:
  - suggestion text
  - confidence
  - guard outcomes
  - regeneration status

## 4.3 Integration Sequence (Exact Order)
1. Identity confidence integration.
2. Output guard modularization.
3. Retrieval stores and chunking.
4. Embeddings abstraction.
5. Hybrid retrieval.
6. Reranking.
7. Prompt evidence packing.
8. Confidence-aware approval policy.
9. Telemetry and eval gates.
10. Service worker decomposition.

---

## 5. RAG Architecture for PersonaSync

## 5.1 RAG Objective
Prevent out-of-context and repetitive suggestions by grounding every reply in top relevant memory evidence.

## 5.2 Data Model Additions
- IndexedDB store: `memory_chunks`
  - `chunkId`
  - `platform`
  - `conversationId`
  - `identityId` (optional)
  - `messageIds[]`
  - `text`
  - `language`
  - `embedding[]`
  - `createdAt`, `updatedAt`
- IndexedDB store: `retrieval_logs`
  - `query`
  - `candidateIds[]`
  - `rerankScores[]`
  - `selectedEvidenceIds[]`
  - `retrievalConfidence`
  - `traceId`
- IndexedDB store: `eval_cases`
  - replay test cases and expected constraints

## 5.3 Retrieval Pipeline
1. Build query from incoming message + intent + contact + language.
2. Lexical retrieval (keywords/token overlap).
3. Vector retrieval (embedding similarity).
4. Merge and dedupe candidate sets.
5. Rerank top candidates.
6. Build compact evidence blocks.
7. Return retrieval confidence + trace metadata.

## 5.4 Prompt Strategy with Evidence
- Include only top-k evidence chunks.
- Keep strict guards:
  - no unsupported facts
  - no context invention
  - clarification if insufficient evidence
- Enforce output-only message text.

## 5.5 Output Guard Strategy
- Duplicate detection against recent sent history.
- Context overlap threshold checks.
- Meta-assistant phrase suppression.
- Regenerate once under strict constraints.
- Final fallback if still low quality.

---

## 6. Complete Development Execution Plan

## 6.1 Duration and Cadence
- Total plan: 12 weeks
- Sprint size: 2 weeks
- Release cadence: staged rollout at end of sprint 4, 5, 6

## 6.2 Team Structure (Suggested)
- 1 Lead Engineer (architecture + service worker refactor)
- 2 Feature Engineers (retrieval + adapters)
- 1 QA/Automation Engineer (harness + replay tests)
- 1 Product/Design owner (acceptance policy + UX confidence states)

## 6.3 Phase-by-Phase Plan

## Phase A (Weeks 1-2): Stabilization Foundation
**Goal**: eliminate context corruption and baseline hallucination risk.

Deliverables:
1. Identity confidence model in adapters.
2. Low-confidence auto-send block.
3. Output guard as reusable service.
4. Secrets hardening baseline.

Exit Criteria:
- no UI-label contact flips in validation sessions
- hallucination/repetition baseline reduced vs current benchmark

## Phase B (Weeks 3-4): Retrieval Foundation
**Goal**: create persistent retrieval memory layer.

Deliverables:
1. `memory_chunks` schema + migration.
2. Chunking pipeline and index build.
3. Embedding provider abstraction.

Exit Criteria:
- chunk generation from message history is deterministic
- retrieval store read/write stable under load

## Phase C (Weeks 5-6): Hybrid Retrieval
**Goal**: integrate lexical + vector retrieval into generation path.

Deliverables:
1. Hybrid retriever service.
2. Retrieval cache + invalidation policy.
3. Retrieval telemetry.

Exit Criteria:
- retrieval p95 latency within target
- quality uplift on offline replay set

## Phase D (Weeks 7-8): Rerank + Evidence Prompting
**Goal**: raise contextual precision in final prompt.

Deliverables:
1. Rerank layer.
2. Prompt evidence block integration.
3. Retrieval-confidence to approval policy.

Exit Criteria:
- out-of-context rate significantly reduced
- confidence gating stable in manual/auto modes

## Phase E (Weeks 9-10): Refactor + Test Harness
**Goal**: reduce long-term maintenance risk.

Deliverables:
1. Service worker router extraction.
2. Replay harness for deterministic regression testing.
3. Selector stability test pack.

Exit Criteria:
- no behavior regression in replay harness
- all critical flows covered by automated tests

## Phase F (Weeks 11-12): Production Hardening and Rollout
**Goal**: safe launch with observability and rollback.

Deliverables:
1. Feature flags for all major new components.
2. Progressive rollout plan.
3. Release checklist and rollback drills.

Exit Criteria:
- rollout health metrics green
- rollback path tested and documented

---

## 7. Week-by-Week Exact Plan

## Week 1
- Implement adapter identity confidence contract.
- Add banned UI-label dictionaries by platform.
- Add telemetry event `identity.transition`.

## Week 2
- Integrate confidence into approval policy.
- Finalize `OutputGuardService`.
- Add baseline hallucination/repetition metrics.

## Week 3
- Add IndexedDB schema for `memory_chunks` and migration.
- Build chunking strategy and deterministic tests.

## Week 4
- Implement embedding abstraction and first provider.
- Build background indexing job + retry/error policy.

## Week 5
- Implement lexical retriever.
- Implement vector retriever.
- Merge/scoring strategy v1.

## Week 6
- Add retrieval cache and invalidation hooks.
- Wire retrieval into `ReplyService` path (feature-flagged).

## Week 7
- Implement reranker interface + provider.
- Add top-k reranked evidence packaging.

## Week 8
- Update prompt manager for strict evidence prompting.
- Add retrieval-confidence based approval/auto-send logic.

## Week 9
- Extract service worker message router and handlers.
- Separate policy engine from generation engine.

## Week 10
- Build replay harness and golden dataset runner.
- Add selector fixture tests for all adapters.

## Week 11
- Add product-facing confidence indicators and uncertain-state UX.
- Add operational dashboards.

## Week 12
- Staged rollout: 10% -> 25% -> 50% -> 100%.
- Monitor KPIs and execute rollback if thresholds fail.

---

## 8. Integration Test Plan (Complete)

## 8.1 Unit Tests
- adapter parsing and contact confidence
- retrieval query build and scoring
- prompt assembly integrity
- output guard rules

## 8.2 Component Tests
- ingest -> profile update
- retrieve -> generate -> guard -> return
- approve -> send -> feedback persistence

## 8.3 End-to-End Replay Tests
- WhatsApp conversational replay
- Discord DM and channel replay
- Google Chat thread replay
- Instagram DM replay

## 8.4 Quality Gate Thresholds
- out-of-context rate <= agreed threshold
- repetition rate <= agreed threshold
- selector critical failure rate <= agreed threshold
- manual override/error send rate <= agreed threshold

---

## 9. Security, Privacy, and Compliance Plan

## 9.1 Security
1. Remove all hardcoded keys from source.
2. Centralize key read/write policy.
3. Add pre-merge secret scanning.

## 9.2 Privacy
1. Keep local-only mode as first-class path.
2. Add PII scrubbing before external embedding/rerank APIs.
3. Add retention profile controls and deletion workflows.

## 9.3 Compliance Artifacts
- data flow map
- retention matrix
- deletion audit
- consent state log

---

## 10. Observability and SLOs

## 10.1 Core Product SLOs
- Suggestion correctness SLO
- Groundedness SLO
- Send reliability SLO
- Selector health SLO

## 10.2 Engineering Metrics
- retrieval p50/p95 latency
- generation p50/p95 latency
- guard-trigger rate
- regeneration success rate
- fallback rate
- contact identity stability score

---

## 11. Rollout and Rollback Plan

## 11.1 Feature Flags
- `identity_confidence_enabled`
- `output_guard_v2_enabled`
- `rag_retrieval_enabled`
- `rerank_enabled`
- `retrieval_confidence_policy_enabled`

## 11.2 Rollout Stages
1. Internal-only.
2. Canary cohort.
3. 10% production.
4. 25% production.
5. 50% production.
6. 100% production.

## 11.3 Rollback Triggers
- spike in out-of-context suggestions
- send failures above threshold
- selector critical failures above threshold
- latency degradation beyond SLO

Rollback Actions:
1. disable rerank
2. disable retrieval
3. disable new guard mode
4. revert to stable baseline generation path

---

## 12. Dependencies and Decision Log

## 12.1 Technical Decisions Needed Up Front
1. Embedding provider(s) and cost model.
2. Reranker provider and fallback behavior.
3. Local-only RAG mode constraints.
4. KPI threshold values for release gates.

## 12.2 Cross-Team Dependencies
- Product: confidence UX behavior, manual-mode policy.
- QA: replay dataset ownership and update cadence.
- Security: key rotation and storage policy sign-off.

---

## 13. Definition of Ready and Definition of Done

## Definition of Ready
- clear scope and acceptance criteria
- file/module ownership identified
- telemetry requirement defined
- test plan listed

## Definition of Done
- code merged and tested
- telemetry emitted and dashboard updated
- security/privacy checks passed
- rollout + rollback documented
- replay harness green for impacted flows

---

## 14. External Technical References Used
- RAG paper (NeurIPS 2020):
  - https://nlp.cs.ucl.ac.uk/publications/2020-05-retrieval-augmented-generation-for-knowledge-intensive-nlp-tasks/
- Chrome extension service worker lifecycle:
  - https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle
- Chrome storage API:
  - https://developer.chrome.com/docs/extensions/reference/api/storage
- OpenAI embeddings model reference:
  - https://platform.openai.com/docs/models/text-embedding-3-large
- Cohere rerank reference:
  - https://docs.cohere.com/reference/rerank

---

## 15. Immediate Execution Checklist
1. Approve this flow and sequence as canonical.
2. Execute Jira backlog in `docs/JIRA_IMPLEMENTATION_BACKLOG.md` using this document as implementation order.
3. Start Phase A immediately (identity confidence + output guard + secrets baseline).

