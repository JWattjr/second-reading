# Second Reading

Second Reading is a GenLayer workbench for asking whether a candidate judgment rule is safe to promote. It freezes a small regression suite, runs two immutable rule texts against the same evidence, and lets the contract promote only the candidate digest whose complete scorecard passes.

The suite is intentionally open. Passing it establishes behavior on these four cases only; it is not a general guarantee about policy interpretation.

## Current status

See [the scale plan and autonomous continuation prompt](docs/SCALE_AND_CONTINUATION.md) for the next steps and how to resume without re-planning routine choices.

- **V1 contract:** deployed on StudioNet at [`0x1D4729B0c37f60EfB9Ef42089bd185E47f32ea6B`](https://explorer-studio.genlayer.com/address/0x1D4729B0c37f60EfB9Ef42089bd185E47f32ea6B). Its four baseline results are final (1/4 pass); two candidate results passed; three candidate evaluations finalized as `MAJORITY_DISAGREE`; an early promotion was denied and the baseline remains active. The direct Explorer address page was browser-verified on 2026-12-09 and is recorded separately from its deployment transaction.
- **V1 retry-log defect:** the two cosmetic-case disagreements were recorded in V1's immutable failure log as owner-attested infrastructure failures. That classification is inaccurate. The incomplete-record disagreement remains reserved and unscored. All three receipts are preserved in the [StudioNet completion plan](docs/STUDIONET_SUBMISSION_PLAN.md).
- **V2 contract:** active on StudioNet at [`0xAb1c828c714e82df578e6b412AA26dF68bE3d560`](https://explorer-studio.genlayer.com/address/0xAb1c828c714e82df578e6b412AA26dF68bE3d560). Its V2 baseline is 1/4; the candidate passed all four frozen expectations and was promoted. The active digest is `3ad15592777644a1f0d69dfa57b7a908dc0fa6698db63c6535e9edaed9c4a0df`. A fresh active-rule example finalized as `TRIGGERED`. The direct Explorer address page was browser-verified on 2026-12-09 and is separate from deployment and promotion transaction evidence.
- **V2 failure handling:** quote-grounded classifications agree on the substantive outcome. Consensus disagreement and unclassified failure are terminal and unscored; only explicit validator/leader timeout permits one bounded retry.
- **Local checks:** contract generation, lint, schema, 12 direct tests, 13 app tests, TypeScript, and production build passed. The final V2 browser review is blocked because the attached browser cannot reach the local production server; this is recorded without claiming a UI pass.
- **Hosted preview:** [The earlier Vercel preview](https://second-reading-preview-pzmstdrqs-wattxs-projects.vercel.app) belongs to the isolated Hobby project and shows Ready in Vercel. Signed-out visitors reach Vercel authentication, and an authenticated check of `/` returned HTTP 404. Automatic approval review blocked uploading the verified local source to update that preview.
- **Submission gaps:** no usable public demo URL or source repository URL is attached. The local app is configured for V2. Repository visibility is unchanged.
- **Portal:** no form was opened or submitted. A field-ready evidence draft is in [`docs/BUILDER_PROJECTS_DRAFT.md`](docs/BUILDER_PROJECTS_DRAFT.md), with a separate direct Explorer Contract entry for V1 and V2.

## Historical case and provenance

Fine Print's retained StudioNet v1 result records `cosmetic-date-only-timing-recovery` as `TRIGGERED`, with a 10 wei payout and transaction `0x06d23da7abc6fa10979fc5610c5373247575d727889d08f055fbd8f0b2ae2a8a`. The affirmative permission criteria were `NOT_TRIGGERED`; the added absence criterion was `TRIGGERED`. A separate `cosmetic-date-only` transaction, `0xc4662e470cfe3ef25c332e2340a853a9c59af59fcf04384eeef3d4ad6121f2be`, is `VOID` and is not the retained false-positive case.

The recorded source fingerprint `696bb4079b0e429ac0977da4851010285ec44b84bb4c463978c155024e2f7e04` matches checked-in Fine Print revision `b0bc662464578ec4256ac63ea2a70e943776fe37`. That source contains safeguards inconsistent with the retained `TRIGGERED` result, so the deployed evaluator revision is unresolved. The historical receipt preserves its snapshot hashes and provenance; the complete earlier passage is not present.

Second Reading labels the new broad-addition baseline as a **reconstruction**, not Fine Print's original rule. The historical receipt, reconstructed benchmark, and any later candidate run remain separate records. Fine Print was not modified or redeployed, and Second Reading does not control Fine Print's production deployment.

## Frozen suite

`data/suite.json` freezes the criterion, expected labels, rationale, provenance, and four mandatory case IDs before either rule runs:

1. **Cosmetic date change** — expected `NOT_TRIGGERED`; historical receipt plus an explicitly labeled reconstruction.
2. **New training condition** — expected `TRIGGERED`; authored control.
3. **Condition already existed** — expected `NOT_TRIGGERED`; authored control.
4. **Insufficient policy record** — expected `INSUFFICIENT`; authored control.

`data/rules.json` stores the exact baseline and candidate texts. The evaluator prompt receives the selected rule, frozen criterion, and bounded evidence. It does not receive the expected label, rationale, case ID, prior verdict, score, or promotion target. Validators independently re-run the same material and require a quote grounded in the supplied evidence. Contract code compares the accepted outcome with the frozen expectation after evaluation.

## Contract behavior

- One owner, one immutable suite, one rule family, two immutable rule texts, and four stable case IDs.
- Every stored result binds the suite digest, case ID, evidence digest, rule version and digest, and derived run ID.
- `reserve_case` reserves one canonical result slot. A finalized semantic result cannot be replaced or sampled again.
- V2 `record_failed_attempt` records a finalized failure classification. Consensus disagreement and unclassified failure are terminal and unscored; only explicit leader/validator timeout permits one bounded retry. The contract records the caller's classification because it cannot query the source receipt itself. The UI derives the class from the finalized receipt and keeps that receipt in its journal.
- `promote_candidate` is owner-only, logs denials, requires a complete bound baseline and a complete passing bound candidate, and changes the active digest only after all checks pass. `ELIGIBLE` and `PROMOTED` are distinct states.
- `evaluate_active` reads the active digest from this same contract and records a fresh example under that rule.

The workbench saves each transaction hash before polling. Resume any unresolved receipt from the journal before sending another write. When the browser supports Web Locks, two tabs cannot submit to the same contract at the same time. Each attempt keeps its own receipt, including failed attempts and subsequent retries.

These controls keep a missing, stale, wrong-run, disputed, or differently bound result from satisfying promotion. A finalized `INSUFFICIENT` is a semantic outcome; consensus and infrastructure failures have no semantic score. The V1 journal is preserved separately from V2.

## Reproduce local checks

From this directory:

```powershell
npm ci
python -m pip install -r requirements-test.txt
npm run contract:build
npm run contract:check
npm run contract:lint
npm run contract:schema
python -m pytest tests/direct -q
npm test
npm run typecheck
npm run build
npm run verify:proof
```

The contract pins runner `py-genlayer:1jb45aa8ynh2a9c9xn3b7qqh8sm5q93hwfp7jqmwsfhh8jpz09h6`. `proof/` contains captured local outputs and durable StudioNet journals. The read-only verifier recomputes the local suite, rule, evidence, and artifact hashes, then checks the live evidence recorded in the manifest.

The local `.env.local` points to the verified active V2 contract. The app uses the stable `studionet` preset and the official `https://studio.genlayer.com/api` endpoint. It checks chain ID `61999` before reads and wallet activity. Use a StudioNet wallet for owner actions.

Use `npm run inspect:studionet` for read-only RPC preflight. Export `NEXT_PUBLIC_CONTRACT_ADDRESS` in the shell for a digest-checked scorecard, promotion history, and active example readback. Add `-- --receipt <hash>` to inspect a known transaction. Open the resulting direct address URL and verify it before adding it to the Portal draft.

## StudioNet runbook

Both deployed versions and the V2 promotion workflow are complete. The V2 case slots are immutable and already finalized; do not replay a reserve, evaluation, promotion, or active-example write against this address. Use the journals for reproduction and evidence.

```powershell
genlayer network set studionet
genlayer network info
npm run inspect:studionet
npm run studionet:live -- preflight
```

`studionet:live` uses the app's pinned GenLayer SDK and the already-unlocked CLI account from Windows Credential Manager. It refuses any profile, RPC, signer, or journal that does not match stable StudioNet. It never prints or writes the signing key. A fresh deployment is unnecessary for the completed proof.

```powershell
npm run studionet:live -- read get_suite
npm run studionet:live -- read get_scorecard
npm run studionet:live -- read get_promotion_state
npm run studionet:live -- read get_promotions
npm run studionet:live -- read get_active_examples
```

The runner stores each transaction hash and final receipt in its versioned journal before or immediately after tracking finality. `live-proof-v1.json` and `live-proof-v2.json` are separate. Re-run `npm run studionet:live -- resume <step-id>` only to resume an already-sent unresolved hash; it never submits a replacement. Direct-mode tests clear their own `artifacts/` folder, so durable live records stay under `proof/studionet/`.

For a future versioned suite, first freeze new case IDs and digests, deploy a new contract, use a new journal, and preserve the same hash-first, finalized-receipt, bounded-retry, and promotion rules. Never reuse the completed V1/V2 case slots.

Do not submit the Portal form or change repository visibility as part of this runbook.

See the [StudioNet submission plan](docs/STUDIONET_SUBMISSION_PLAN.md) for checkpoints and the evidence order.

## Proof files

- [`proof_manifest.json`](proof_manifest.json) — local hashes, captured check records, preview status, both deployed versions, and the active V2 readback.
- [`scripts/verify_proof.py`](scripts/verify_proof.py) — read-only verifier; it performs no network calls or writes.
- [`proof/studionet/live-proof-v1.json`](proof/studionet/live-proof-v1.json) and [`live-proof-v2.json`](proof/studionet/live-proof-v2.json) — hash-first transaction journals and contract readbacks for both deployed versions.
- [`proof/studionet/explorer-contract-evidence.json`](proof/studionet/explorer-contract-evidence.json) — distinct, browser-verified Explorer Contract entries for both deployed addresses.
- [`public/evidence/historical-fine-print-v1.json`](public/evidence/historical-fine-print-v1.json) — preserved historical receipt and limitations.
- [`docs/BUILDER_PROJECTS_DRAFT.md`](docs/BUILDER_PROJECTS_DRAFT.md) — Portal field and evidence draft; public demo and source repository URLs are still absent.
