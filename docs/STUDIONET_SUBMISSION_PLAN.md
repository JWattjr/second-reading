# Second Reading: StudioNet completion and submission plan

## Scope

Second Reading uses GenLayer StudioNet, chain `61999`, at `https://studio.genlayer.com/api`. The Builder → Projects draft contains verified public release links and StudioNet evidence.

## Verified state

- **V1:** `0x1D4729B0c37f60EfB9Ef42089bd185E47f32ea6B`; deployment transaction `0x70db302fe67718238b78e0e006e397d5c1ee33a3a2ed74d26b508561fca64662`. Its exact direct address page was opened in GenLayer Studio Explorer and verified on 2026-12-09. V1 baseline is 1/4; two candidate cases passed, while three candidate evaluations ended in consensus disagreement and remain unscored. An early promotion was denied. Its immutable failure log inaccurately labels two disagreements as owner-attested infrastructure failures.
- **V2:** `0xAb1c828c714e82df578e6b412AA26dF68bE3d560`; deployment transaction `0x2eff45436eb0e35b7b22ef1b83bab6172f70d015eaf4f6cf3bec3d3cdb13cc96`. Its exact direct address page was opened in GenLayer Studio Explorer and verified on 2026-12-09.
- **V2 bindings:** chain ID `61999`; suite digest `b3ec964e6c8223b04e30e560d2f90b653748f605ff9dfb35be1067e524c715f2`; candidate digest `3ad15592777644a1f0d69dfa57b7a908dc0fa6698db63c6535e9edaed9c4a0df`; final active version `candidate` with that same active digest.
- **V2 scorecards:** baseline finalized at 1/4. Candidate finalized all four expected results successfully (4/4); all rows are bound to the V2 suite and candidate digest.
- **V2 promotion guard:** an early promotion while candidate cases were missing was finalized as `DENIED`. After the full passing scorecard, promotion finalized successfully in transaction `0x7f68eac6d3514cbc0c7168e300c1302ad62a26c20cf077b89154dca3813b5bae`.
- **Fresh active example:** `v2-active-fresh-positive` finalized `TRIGGERED` under the active candidate digest, with an exact evidence quote. Its transaction is `0x545d88e678aea5e6076bc349bc4c86ed6848fdb37e6d398779e2529f500a601c`.
- **Local implementation:** V2 compares the substantive classification after validating quotes against the submitted evidence. Only explicit finalized leader/validator timeouts allow one bounded retry; disagreement and unclassified failures remain terminal and unscored.
- **Public demo** is a Vercel production deployment. Desktop and mobile signed-out views load the promoted V2 contract. [Open Second Reading](https://second-reading-preview.vercel.app/)
- **Source repository** is public and has the project and evidence on `main`. [JWattjr/second-reading](https://github.com/JWattjr/second-reading)
- **Submission state:** project fields and evidence links are drafted in [`BUILDER_PROJECTS_DRAFT.md`](BUILDER_PROJECTS_DRAFT.md). No Portal form was opened or submitted.

## Completed build and proof path

1. **Preserve V1.** Keep its finalized baseline, candidate disagreements, denied promotion, inaccurate retry classifications, and rehydrated receipt journal. Never describe those two logged disagreement classes as valid infrastructure retries.
2. **Correct V2.** Generate and lint the contract, validate its schema, run direct contract and app checks, typecheck, and build the production app. Keep the V1 and V2 journals under `proof/studionet/`, outside the test runner's cleanup directory.
3. **Deploy and bind V2.** Verify chain, owner, suite, baseline, candidate, and initial active digests. Preserve the deployment hash and every finalized transaction in the V2 journal.
4. **Complete the workflow.** Record the four-case baseline and candidate scorecards. Confirm that incomplete candidate evidence is denied promotion. Promote only after every candidate result is finalized, current, correctly bound, and passing.
5. **Check the promoted rule.** Read back promotion history, active digest, and a fresh `evaluate_active` example from the same V2 contract.
6. **Verify Explorer entries.** Open each direct deployed address URL, confirm its exact address and the Studio Explorer page, and record each as a separate **GenLayer Explorer Contract** item. Keep every deployment transaction in a separate entry. The checked evidence is in [`proof/studionet/explorer-contract-evidence.json`](../proof/studionet/explorer-contract-evidence.json).
7. **Review the workbench and proof.** Confirm the public app reads V2 on desktop and mobile while signed out. Run the proof verifier against both live journals and the artifact hashes.

## Remaining route to submission

1. Use the project text, public demo and source URLs, and separate contract and transaction evidence in the [Builder Projects draft](BUILDER_PROJECTS_DRAFT.md).
2. Select **GenLayer Explorer Contract** for each verified direct address entry if the Portal offers evidence types. The Portal submission awaits explicit authorization.

## Completion checklist

- [x] V1 and V2 journals contain the deployment/write hashes and finalized receipts.
- [x] V1 classification defect and its three disagreement receipts are disclosed.
- [x] V2 generated source and deployed suite/rule bindings match.
- [x] V2 baseline and candidate scorecards are complete; candidate is 4/4 passing.
- [x] Early V2 denial and final V2 promotion are recorded.
- [x] Active candidate digest and a fresh active-rule example are read back.
- [x] Each deployed address has its own browser-verified GenLayer Explorer Contract evidence entry.
- [x] Signed-out V2 production review passed on desktop and mobile.
- [x] The proof manifest includes the published release and both live journals.
- [x] The public demo and source repository URLs are verified and in the Portal draft.
- [x] The Portal draft is ready for submission.

**Reviewer question:** Can any missing, disputed, stale, or differently bound result satisfy the V2 promotion guard?
