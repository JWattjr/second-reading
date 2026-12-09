# GenLayer Builder → Projects draft

**Status:** Submission packet prepared as a draft. The Portal has not been opened or submitted.

## Project fields

- **Title:** Second Reading
- **Short description:** An onchain regression workbench that compares judgment rules against a frozen evidence suite before promotion.
- **Project description:** Second Reading stores a frozen four-case policy-change suite and immutable rule versions. Every accepted result is bound to its suite, evidence, rule digest, and run ID. The owner can promote a candidate only after the baseline is complete and every candidate case passes its frozen expectation. The deployed V2 contract validates each quote against its own evidence and compares the substantive outcome; finalized consensus disagreement is preserved without a semantic score, while only explicit timeout classes allow one bounded retry. V2 passed all four frozen candidate expectations and is active. The historical cosmetic-date case is a reconstruction of retained evidence, not an exact replay. Passing establishes behavior on these four cases only.
- **App/demo URL:** No usable public demo URL is available. The local production build is configured for the active StudioNet contract; the earlier hosted preview requires sign-in and its root route returned HTTP 404.
- **Network:** GenLayer StudioNet, chain `61999`.
- **Active contract:** V2, `0xAb1c828c714e82df578e6b412AA26dF68bE3d560`.
- **Source repository:** No repository URL is attached. Repository visibility has not been changed.

## Contract evidence entries

Add one direct address entry for every deployed intelligent contract. For each address, select **GenLayer Explorer Contract** when the Portal offers evidence types. Keep the deployment transaction as a separate evidence item.

1. **V1 — GenLayer Explorer Contract**  
   Address: `0x1D4729B0c37f60EfB9Ef42089bd185E47f32ea6B`  
   Direct address evidence: [Open V1 contract on StudioNet Explorer](https://explorer-studio.genlayer.com/address/0x1D4729B0c37f60EfB9Ef42089bd185E47f32ea6B)  
   Browser verification: confirmed on 2026-12-09; page title “GenLayer Studio Explorer” and the exact address were visible.  
   Separate deployment transaction evidence: [V1 deployment transaction](https://explorer-studio.genlayer.com/tx/0x70db302fe67718238b78e0e006e397d5c1ee33a3a2ed74d26b508561fca64662).

2. **V2 — GenLayer Explorer Contract**  
   Address: `0xAb1c828c714e82df578e6b412AA26dF68bE3d560`  
   Direct address evidence: [Open V2 contract on StudioNet Explorer](https://explorer-studio.genlayer.com/address/0xAb1c828c714e82df578e6b412AA26dF68bE3d560)  
   Browser verification: confirmed on 2026-12-09; page title “GenLayer Studio Explorer” and the exact address were visible.  
   Separate deployment transaction evidence: [V2 deployment transaction](https://explorer-studio.genlayer.com/tx/0x2eff45436eb0e35b7b22ef1b83bab6172f70d015eaf4f6cf3bec3d3cdb13cc96).

## Additional transaction evidence

These transaction links complement the direct contract entries above; they do not replace them.

- V1 denied early promotion: [V1 promotion decision](https://explorer-studio.genlayer.com/tx/0x5c9a5e147d84fb8e5f256ef53567f6b67b28944e96b733b69372cf835cc905a0).
- V1 cosmetic disagreement receipts: [first attempt](https://explorer-studio.genlayer.com/tx/0xc53de3ddbd940ec832706a15db8ea8f70853c00a3b0f9e6aade8a1e79f97f62a), [second attempt](https://explorer-studio.genlayer.com/tx/0x791240433cde448021f214860c33cde40c4f25c89407731654bdb1575a29f108).
- V1 incomplete-record disagreement: [unscored attempt](https://explorer-studio.genlayer.com/tx/0x9077c5d4a4d9279f65f453af51a8bb2d5f537fb3ba150a9f28f33fc37a1ac1db).
- V2 denied early promotion while cases were missing: [V2 early decision](https://explorer-studio.genlayer.com/tx/0x8e45a02f4e713df4116bef22439f2606793f4bc9c848cf4b1daff029d6be299e).
- V2 candidate evaluations: [date-only reconstruction](https://explorer-studio.genlayer.com/tx/0x55ff91b56bd969d6009aa0478e17fdb9a9cd992c92cc90525e71d7c5b8d23ed2), [new permission](https://explorer-studio.genlayer.com/tx/0x6bcc57a7c795d7572c89258f395bff8bf1480c0370d5c2bada77f1234bfb2189), [permission already existed](https://explorer-studio.genlayer.com/tx/0x0093846675e3355b0143de447d1265977243b0d87992286a69fb5e12aae02048), [incomplete record](https://explorer-studio.genlayer.com/tx/0xabdfbbbba0c3fa1e8cd109531fdb037764ce25e0f57d91df81da2d7cfde754bc).
- V2 successful promotion: [promotion transaction](https://explorer-studio.genlayer.com/tx/0x7f68eac6d3514cbc0c7168e300c1302ad62a26c20cf077b89154dca3813b5bae).
- V2 fresh active-rule example: [post-promotion evaluation](https://explorer-studio.genlayer.com/tx/0x545d88e678aea5e6076bc349bc4c86ed6848fdb37e6d398779e2529f500a601c).

## Evidence packet

- V1 and V2 complete transaction/readback journals: [`proof/studionet/`](../proof/studionet/).
- Browser-verified address evidence: [`explorer-contract-evidence.json`](../proof/studionet/explorer-contract-evidence.json).
- V2 candidate scorecard: 4/4 expected outcomes passed; active digest `3ad15592777644a1f0d69dfa57b7a908dc0fa6698db63c6535e9edaed9c4a0df`.
- V1 baseline scorecard: 1/4 passed. V1's immutable retry log inaccurately records two consensus disagreements as owner-attested infrastructure failures; this is disclosed and corrected in V2.
- V2 premature promotion was denied; final promotion succeeded only after the complete candidate scorecard passed.
- Fresh V2 active-rule readback: `v2-active-fresh-positive` → `TRIGGERED`, with the active candidate digest.
- Historical provenance and limitations: [`public/evidence/historical-fine-print-v1.json`](../public/evidence/historical-fine-print-v1.json).
- Local build, reproduction steps, current preview limitation, and proof integrity check: [`README.md`](../README.md), [`proof_manifest.json`](../proof_manifest.json), and [`docs/STUDIONET_SUBMISSION_PLAN.md`](STUDIONET_SUBMISSION_PLAN.md).

## Handoff notes

- Add each direct Explorer address above as its own **GenLayer Explorer Contract** evidence item.
- Keep deployment, promotion, and evaluation transaction links as separate transaction evidence.
- A public app/demo URL and repository URL remain unavailable. Do not claim the prior preview works, submit the Portal form, or change repository visibility.
