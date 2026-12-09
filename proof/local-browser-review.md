# Local browser review

## Earlier signed-out layout review

On December 9, 2026, Chrome reviewed an earlier Second Reading production build on Windows loopback with no deployed contract configured.

| Check | Observed result |
| --- | --- |
| Desktop viewport | 1718 CSS pixels wide; no horizontal overflow. |
| Frozen comparison | Four case rows appeared with frozen expectations and pending baseline/candidate results. |
| Signed-out access | Suite runs, promotion, and fresh active-rule evaluation were disabled. |
| Mobile viewport | 390 × 844 CSS pixels; no horizontal overflow and all four rows were visible. |
| Mobile interaction | Selecting case 4 updated the evidence panel to `insufficient-policy-record`. |

This earlier review predates the V2 live deployment and does not verify the current contract-backed page.

## Final V2 review attempt

- Production build: completed successfully.
- Local app configuration: `NEXT_PUBLIC_CONTRACT_ADDRESS=0xAb1c828c714e82df578e6b412AA26dF68bE3d560`.
- The production server reported ready at `http://localhost:3134`.
- The attached in-app browser and Chrome session could not connect to that local server. Chrome reported connection timeout/refusal, so no current DOM, screenshot, responsive layout, or contract-backed UI state could be observed.
- A short-lived local HTTP probe returned `200` once, then subsequent requests were refused; this was not a stable browser review and is not treated as a pass.

**Current status:** blocked by local browser/server reachability. The previous hosted preview still requires sign-in and its authenticated root route returned HTTP 404. No working public demo URL is available.
