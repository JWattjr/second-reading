# Scale plan and autonomous continuation

## Scale after the V2 proof

The current product is intentionally small: one owner, one frozen suite, two rule versions, and four mandatory cases. Once the live flow is verified, grow in bounded steps:

1. Add versioned suite packs with immutable evidence and expected-outcome digests.
2. Add a registry keyed by owner and suite digest so teams can keep independent policy suites.
3. Store large source records off chain with content hashes; keep only the evidence commitments and decisions on chain.
4. Paginate scorecard, failure, and promotion reads; index finalized transactions off chain for fast history views.
5. Run evaluation jobs with durable hash-first tracking, bounded concurrency, resume, and strict failure classification.
6. Add team roles, quotas, and paid usage only when real multi-user demand requires them.

Never let an incomplete, disputed, stale, or mismatched run satisfy promotion. Keep independent evidence links and deployment history for every contract version.

## Continuation prompt

> Continue Second Reading from its actual current state. The sole onchain scope is GenLayer StudioNet, chain `61999`, official RPC `https://studio.genlayer.com/api`. Read this plan, `docs/STUDIONET_SUBMISSION_PLAN.md`, `README.md`, `proof_manifest.json`, both live journals, and `proof/studionet/explorer-contract-evidence.json` before acting.
>
> V1 is deployed at `0x1D4729B0c37f60EfB9Ef42089bd185E47f32ea6B`, has a 1/4 baseline, three candidate consensus disagreements, an early denied promotion, and an immutable failure-log defect that must remain visible. V2 is deployed at `0xAb1c828c714e82df578e6b412AA26dF68bE3d560`; its candidate passed 4/4 frozen cases and is active with digest `3ad15592777644a1f0d69dfa57b7a908dc0fa6698db63c6535e9edaed9c4a0df`. V2 also records the early denial, final promotion, and fresh `v2-active-fresh-positive` example. Both direct contract Explorer pages have already been browser-verified as separate evidence entries.
>
> Do not repeat live contract writes unless a concrete inconsistency requires a versioned fix. Preserve both deployed versions and all receipts. Keep disagreement unscored; permit at most one retry only after an explicit finalized timeout. Never promote a missing, disputed, stale, differently bound, or failed result.
>
> Finish by reviewing the production build locally with the configured V2 address, checking signed-out desktop/mobile behavior and that disconnected writes remain disabled. Refresh the live proof verifier and artifact hashes. Reconcile each journal transaction with its finalized receipt and contract readback. Keep durable live files under `proof/studionet/`, outside test cleanup folders.
>
> Update the submission plan, Builder → Projects draft, scale notes, and proof manifest. A usable public demo URL and source repository URL are still missing; the earlier preview source upload was blocked by automatic approval review. Do not retry through another publishing route, submit the Portal form, change repository visibility, or alter any unrelated project. Finish everything else autonomously, then report the exact remaining external dependency and keep the Portal packet ready for handoff.
