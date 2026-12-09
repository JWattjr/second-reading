# Second Reading: StudioNet completion and submission plan

## Scope

Build, deploy, and verify Second Reading on GenLayer StudioNet, chain `61999`, using `https://studio.genlayer.com/api`. Live work and evidence in this project stay within that network. The Builder → Projects form remains an unsubmitted draft, and repository visibility has not changed.

## Verified state

- **V1:** `0x1D4729B0c37f60EfB9Ef42089bd185E47f32ea6B`; deployment transaction `0x70db302fe67718238b78e0e006e397d5c1ee33a3a2ed74d26b508561fca64662`. Its exact direct address page was opened in GenLayer Studio Explorer and verified on 2026-12-09. V1 baseline is 1/4; two candidate cases passed, while three candidate evaluations ended in consensus disagreement and remain unscored. An early promotion was denied. Its immutable failure log inaccurately labels two disagreements as owner-attested infrastructure failures.
- **V2:** `0xAb1c828c714e82df578e6b412AA26dF68bE3d560`; deployment transaction `0x2eff45436eb0e35b7b22ef1b83bab6172f70d015eaf4f6cf3bec3d3cdb13cc96`. Its exact direct address page was opened in GenLayer Studio Explorer and verified on 2026-12-09.
- **V2 bindings:** chain ID `61999`; suite digest `b3ec964e6c8223b04e30e560d2f90b653748f605ff9dfb35be1067e524c715f2`; candidate digest `3ad15592777644a1f0d69dfa57b7a908dc0fa6698db63c6535e9edaed9c4a0df`; final active version `candidate` with that same active digest.
- **V2 scorecards:** baseline finalized at 1/4. Candidate finalized all four expected results successfully (4/4); all rows are bound to the V2 suite and candidate digest.
- **V2 promotion guard:** an early promotion while candidate cases were missing was finalized as `DENIED`. After the full passing scorecard, promotion finalized successfully in transaction `0x7f68eac6d3514cbc0c7168e300c1302ad62a26c20cf077b89154dca3813b5bae`.
- **Fresh active example:** `v2-active-fresh-positive` finalized `TRIGGERED` under the active candidate digest, with an exact evidence quote. Its transaction is `0x545d88e678aea5e6076bc349bc4c86ed6848fdb37e6d398779e2529f500a601c`.
- **Local implementation:** V2 compares the substantive classification after validating quotes against the submitted evidence. Only explicit finalized leader/validator timeouts allow one bounded retry; disagreement and unclassified failures remain terminal and unscored.
- **Preview gap:** the prior hosted preview requires sign-in and returned HTTP 404 at its authenticated root. Automatic approval review blocked uploading the updated source. The local app is configured for V2; a public demo URL is still absent.
- **Repository link gap:** no repository URL is attached, and repository visibility has not been changed.
- **Submission state:** project fields and evidence links are drafted in [`BUILDER_PROJECTS_DRAFT.md`](BUILDER_PROJECTS_DRAFT.md). No Portal form was opened or submitted.

## Completed build and proof path

1. **Preserve V1.** Keep its finalized baseline, candidate disagreements, denied promotion, inaccurate retry classifications, and rehydrated receipt journal. Never describe those two logged disagreement classes as valid infrastructure retries.
2. **Correct V2.** Generate and lint the contract, validate its schema, run direct contract and app checks, typecheck, and build the production app. Keep the V1 and V2 journals under `proof/studionet/`, outside the test runner's cleanup directory.
3. **Deploy and bind V2.** Verify chain, owner, suite, baseline, candidate, and initial active digests. Preserve the deployment hash and every finalized transaction in the V2 journal.
4. **Complete the workflow.** Record the four-case baseline and candidate scorecards. Confirm that incomplete candidate evidence is denied promotion. Promote only after every candidate result is finalized, current, correctly bound, and passing.
5. **Check the promoted rule.** Read back promotion history, active digest, and a fresh `evaluate_active` example from the same V2 contract.
6. **Verify Explorer entries.** Open each direct deployed address URL, confirm its exact address and the Studio Explorer page, and record each as a separate **GenLayer Explorer Contract** item. Keep every deployment transaction in a separate entry. The checked evidence is in [`proof/studionet/explorer-contract-evidence.json`](../proof/studionet/explorer-contract-evidence.json).
7. **Review the workbench and proof.** Confirm the local app is configured for V2, inspect the signed-out desktop/mobile flow, and run the read-only proof verifier against both live journals and all artifact hashes.

## Remaining route to submission

1. Complete the V2 production browser review when the local server is reachable from the attached browser or a usable hosted preview is available. The current attempt is recorded as blocked; the earlier desktop/mobile review predates V2 and does not substitute for it.
2. Refresh [`proof_manifest.json`](../proof_manifest.json) and rerun `npm run verify:proof` after evidence and docs change. The current verifier run passes for all journals and hashes.
3. Use [`BUILDER_PROJECTS_DRAFT.md`](BUILDER_PROJECTS_DRAFT.md) to carry the project text and distinct address/transaction entries into the Portal when submission is authorized.
4. Attach a usable public demo URL and source repository URL if the Portal requires them. The previous preview update was rejected by automatic approval review; no alternate publishing path or repository visibility change has been attempted.
5. Hand off the reviewed packet with both Explorer Contract entries in place. The user retains the final Portal submission action; the form stays unsubmitted here.

## Completion checklist

- [x] V1 and V2 journals contain the deployment/write hashes and finalized receipts.
- [x] V1 classification defect and its three disagreement receipts are disclosed.
- [x] V2 generated source and deployed suite/rule bindings match.
- [x] V2 baseline and candidate scorecards are complete; candidate is 4/4 passing.
- [x] Early V2 denial and final V2 promotion are recorded.
- [x] Active candidate digest and a fresh active-rule example are read back.
- [x] Each deployed address has its own browser-verified GenLayer Explorer Contract evidence entry.
- [ ] Final local production browser review against V2 (current attempt blocked by local server reachability).
- [x] Proof manifest refreshed; `npm run verify:proof` passes for both live journals and 43 artifact hashes.
- [ ] Usable public demo and source repository URLs are available if required by the Portal.
- [x] Portal form remains unsubmitted; repository visibility is unchanged.

**Reviewer question:** Can any missing, disputed, stale, or differently bound result satisfy the V2 promotion guard?
