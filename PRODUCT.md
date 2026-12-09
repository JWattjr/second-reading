# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

delegated: Next.js App Router with strict TypeScript for the workbench and one pinned-runner GenLayer Python contract for consensus and promotion. This fits the existing local GenLayer tooling and supports a signed-out inspection path with wallet-gated writes.

## Users

Contract developers who need to decide whether a revised judgment rule can safely replace the active version. Stewards and reviewers inspect frozen evidence, completed runs, and promotion receipts without connecting a wallet.

## Product Purpose

Second Reading freezes a small regression suite and expected outcomes, runs two immutable rule versions against identical evidence through GenLayer, and lets deterministic contract code promote only the exact candidate digest that passed every mandatory case.

## Positioning

Promotion is an on-chain decision bound to the suite, case evidence, rule digest, and one canonical result per mandatory case. A score shown by the interface cannot qualify a candidate on its own.

## Operating Context

The first view is a signed-out comparison. The operator can inspect the baseline, candidate, case expectations, observed outcomes, active rule, and promotion state. A wallet is needed to freeze the suite, run validator judgments, promote a candidate, and evaluate a fresh example through the active rule. Completed runs and receipts remain inspectable without a wallet.

## Capabilities and Constraints

- v1 covers one suite owner, one rule family, two immutable rule versions, short text evidence, and stable case IDs.
- The mandatory suite includes cosmetic-only, newly introduced material condition, already-existing condition, and insufficient-record controls.
- The contract stores the frozen suite, rule identities, canonical results, active rule pointer, and append-only promotion receipts.
- The evaluator receives only the selected rule, criterion, and frozen evidence. It does not receive expected labels, previous verdicts, a score, or the promotion target.
- Expected outcomes are compared in deterministic contract code after a consensus judgment. `INSUFFICIENT` is a finalized semantic result; missing consensus is an execution failure.
- A candidate is `ELIGIBLE` only when every mandatory case has a verified passing result for that exact run. `PROMOTED` is a separate state.
- The suite is an open regression set; passing it establishes behavior on these cases only.
- Second Reading controls only its own active-rule pointer. It does not control Fine Print's production deployment.
- The requested production build, contract deployment, and browser verification are not yet established facts.

## Evidence on Hand

- Fine Print records a v1 cosmetic false positive for `cosmetic-date-only-timing-recovery`: a 2023 effective-date-only passage received `TRIGGERED`, with the affirmative criteria marked `NOT_TRIGGERED` and an added absence criterion marked `TRIGGERED`. Its retained judgment receipt is `0x06d23da7abc6fa10979fc5610c5373247575d727889d08f055fbd8f0b2ae2a8a` on the StudioNet record.
- The local proof records the submitted passage, baseline digest, snapshot digest, compiled criteria, verdicts, and a 10-wei payout. A separate `cosmetic-date-only` attempt finalized `VOID` and is not treated as the successful false-positive case.
- The v1 proof's Claims source fingerprint `696bb4079b0e429ac0977da4851010285ec44b84bb4c463978c155024e2f7e04` matches Fine Print Git revision `b0bc662464578ec4256ac63ea2a70e943776fe37`, but that checked-in source includes later safeguards inconsistent with the date-only trigger. The original deployed evaluator revision is therefore not confirmed from the local record; new runs must be labeled reconstructions.
- Source records: `../fine-print/README.md`, `../fine-print/deploy/v1/RESULTS.md`, `../fine-print/deploy/v1/proof.json`, and Fine Print commit `b0bc662464578ec4256ac63ea2a70e943776fe37`.

## Product Principles

- Freeze every expected outcome and evidence digest before evaluating either version.
- Give validators the same bounded material and selected rule while withholding the expected label and promotion result.
- Keep one canonical semantic result per case and candidate run; preserve failures and consensus gaps.
- Let contract code alone decide eligibility and promotion.
- Preserve history and make active-rule behavior readable after promotion.

## Accessibility & Inclusion

The workbench must be keyboard operable, responsive on desktop and mobile, and readable without a wallet. Transaction, loading, denied, failed, and empty states use explicit text and recovery guidance.
