"""Read-only verifier for Second Reading's local and live StudioNet proof."""
from __future__ import annotations

import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / "proof_manifest.json"
SUITE = ROOT / "data" / "suite.json"
RULES = ROOT / "data" / "rules.json"
HISTORICAL = ROOT / "public" / "evidence" / "historical-fine-print-v1.json"
EXPLORER_EVIDENCE = ROOT / "proof" / "studionet" / "explorer-contract-evidence.json"
EXPECTED_CASES = {
    "cosmetic-date-only-timing-recovery": "NOT_TRIGGERED",
    "newly-added-training-condition": "TRIGGERED",
    "training-condition-already-existed": "NOT_TRIGGERED",
    "insufficient-policy-record": "INSUFFICIENT",
}
V1_ADDRESS = "0x1D4729B0c37f60EfB9Ef42089bd185E47f32ea6B"
V2_ADDRESS = "0xAb1c828c714e82df578e6b412AA26dF68bE3d560"
V1_CANDIDATE_DIGEST = "424bd41f952c2abe0172835e4f5a15c592a64b77077727ae0e84d3da19a400f5"
V2_CANDIDATE_DIGEST = "3ad15592777644a1f0d69dfa57b7a908dc0fa6698db63c6535e9edaed9c4a0df"
BASELINE_DIGEST = "25669ca50a0a595faea9e7846fc2276c9ec91afd3e7719b6ed8353c8b81e2c96"
SUITE_DIGEST = "b3ec964e6c8223b04e30e560d2f90b653748f605ff9dfb35be1067e524c715f2"
REQUIRED_ARTIFACTS = {
    "README.md",
    "PRODUCT.md",
    ".impeccable/direction.md",
    "package.json",
    "package-lock.json",
    "vercel.json",
    ".env.example",
    "docs/BUILDER_PROJECTS_DRAFT.md",
    "docs/SCALE_AND_CONTINUATION.md",
    "docs/STUDIONET_SUBMISSION_PLAN.md",
    "app/page.tsx",
    "data/suite.json",
    "data/rules.json",
    "contracts/second_reading.template.py",
    "contracts/second_reading.py",
    "scripts/build_contract.py",
    "scripts/verify_proof.py",
    "scripts/inspect_studionet.ts",
    "lib/chain.ts",
    "lib/network.ts",
    "lib/transaction-journal.ts",
    "tests/network.test.ts",
    "tests/transaction-journal.test.ts",
    "public/evidence/historical-fine-print-v1.json",
    "proof/contract-check.log",
    "proof/contract-lint.log",
    "proof/contract-schema.log",
    "proof/direct-tests.log",
    "proof/ui-tests.log",
    "proof/network-tests.log",
    "proof/app-tests.log",
    "proof/local-browser-review.md",
    "proof/typecheck.log",
    "proof/production-build.log",
    "proof/studionet/live-proof-v1.json",
    "proof/studionet/live-proof-v2.json",
    "proof/studionet/explorer-contract-evidence.json",
}
LOG_MARKERS = {
    "proof/contract-check.log": "contract source matches suite.json and rules.json",
    "proof/contract-lint.log": "Lint passed (3 checks)",
    "proof/contract-schema.log": "Methods (12):",
    "proof/direct-tests.log": "12 passed",
    "proof/ui-tests.log": "ℹ pass 4",
    "proof/ui-tests.log#failure": "ℹ fail 0",
    "proof/network-tests.log": "StudioNet RPC preflight rejects other networks",
    "proof/network-tests.log#pass": "ℹ pass 3",
    "proof/network-tests.log#failure": "ℹ fail 0",
    "proof/app-tests.log": "ℹ pass 13",
    "proof/app-tests.log#failure": "ℹ fail 0",
    "proof/local-browser-review.md": "390 × 844 CSS pixels",
    "proof/local-browser-review.md#v2": V2_ADDRESS,
    "proof/local-browser-review.md#production": "All four candidate cases displayed PASS",
    "proof/typecheck.log": "tsc --noEmit",
    "proof/production-build.log": "Compiled successfully",
}


def require(condition: bool, message: str) -> None:
    if not condition:
        raise ValueError(message)


def read_json(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def maybe_json(value):
    if isinstance(value, str):
        try:
            return json.loads(value)
        except json.JSONDecodeError:
            return value
    return value


def as_list(value) -> list:
    value = maybe_json(value)
    if value is None:
        return []
    if isinstance(value, list):
        return value
    return [value]


def canonical_sha256(value) -> str:
    encoded = json.dumps(
        value, sort_keys=True, separators=(",", ":"), ensure_ascii=False
    ).encode("utf-8")
    return hashlib.sha256(encoded).hexdigest()


def text_sha256(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def file_sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def transaction(journal: dict, tx_id: str) -> dict:
    rows = [journal.get("deployment", {})] + journal.get("transactions", [])
    matches = [item for item in rows if item.get("id") == tx_id]
    require(len(matches) == 1, f"expected one transaction journal entry for {tx_id}")
    return matches[0]


def verify_transaction_journal(journal: dict, label: str, address: str, chain_id: int) -> int:
    require(journal.get("network", {}).get("alias") == "studionet", f"{label} journal has wrong SDK network alias")
    require(journal.get("network", {}).get("chain_id") == chain_id, f"{label} journal has wrong chain ID")
    require(journal.get("network", {}).get("rpc") == "https://studio.genlayer.com/api", f"{label} journal has wrong RPC")
    require(journal.get("contract_address") == address, f"{label} journal has wrong contract address")

    rows = [journal.get("deployment", {})] + journal.get("transactions", [])
    ids = [row.get("id") for row in rows]
    hashes = [row.get("hash") for row in rows]
    require(all(isinstance(value, str) and value for value in ids), f"{label} journal contains an unnamed transaction")
    require(len(ids) == len(set(ids)), f"{label} journal contains duplicate step IDs")
    require(all(isinstance(value, str) and re.fullmatch(r"0x[0-9a-fA-F]{64}", value) for value in hashes), f"{label} journal contains a missing or malformed transaction hash")
    require(len(hashes) == len(set(hashes)), f"{label} journal contains duplicate transaction hashes")
    for row in rows:
        receipt = row.get("receipt") or {}
        require(row.get("state") in {"FINALIZED_SUCCESS", "FINALIZED_FAILURE"}, f"{label} transaction {row.get('id')} is not finalized")
        require(receipt.get("statusName") == "FINALIZED", f"{label} transaction {row.get('id')} lacks a finalized receipt")
        require(receipt.get("txExecutionResultName") == "FINISHED_WITH_RETURN", f"{label} transaction {row.get('id')} lacks a completed execution result")
        require(receipt.get("consensusResult") in {"MAJORITY_AGREE", "MAJORITY_DISAGREE"}, f"{label} transaction {row.get('id')} lacks a terminal consensus result")

    deployment = journal.get("deployment", {})
    require(deployment.get("kind") == "deployment" and deployment.get("state") == "FINALIZED_SUCCESS", f"{label} deployment did not finalize successfully")
    require(deployment.get("receipt", {}).get("consensusResult") == "MAJORITY_AGREE", f"{label} deployment did not reach consensus")
    return len(rows)


def verify_result_bindings(result: dict | None, case: dict, suite_digest: str, rule_digest: str, label: str) -> None:
    require(isinstance(result, dict) and result.get("finalized") is True, f"{label} is not a finalized semantic result")
    require(result.get("case_id") == case["id"], f"{label} is bound to a different case")
    require(result.get("expected") == case["expected"], f"{label} has a different frozen expectation")
    require(result.get("suite_digest") == suite_digest, f"{label} is bound to a different suite")
    require(result.get("evidence_digest") == canonical_sha256(case["evidence"]), f"{label} is bound to different evidence")
    require(result.get("rule_digest") == rule_digest, f"{label} is bound to a different rule")
    require(bool(result.get("run_id")), f"{label} is missing its run binding")


def verify_live_proof(manifest: dict, suite: dict, rules: dict) -> tuple[int, int]:
    live = manifest.get("live_studionet_proof", {})
    require(live.get("writes_submitted") is True, "manifest must record the completed StudioNet writes")
    v1 = read_json(ROOT / "proof" / "studionet" / "live-proof-v1.json")
    v2 = read_json(ROOT / "proof" / "studionet" / "live-proof-v2.json")
    v1_count = verify_transaction_journal(v1, "V1", V1_ADDRESS, 61999)
    v2_count = verify_transaction_journal(v2, "V2", V2_ADDRESS, 61999)

    contracts = {item.get("version"): item for item in live.get("contracts", [])}
    require(set(contracts) == {"V1", "V2"}, "manifest must identify both deployed contracts")
    for version, journal, address in (("V1", v1, V1_ADDRESS), ("V2", v2, V2_ADDRESS)):
        deployment = journal["deployment"]
        item = contracts[version]
        require(item.get("address") == address == journal.get("contract_address"), f"manifest and {version} journal addresses differ")
        require(item.get("deployment_transaction") == deployment.get("hash"), f"manifest {version} deployment hash differs from the journal")

    cases = {case["id"]: case for case in suite["cases"]}
    require(set(cases) == set(EXPECTED_CASES), "suite case IDs differ from the frozen four-case suite")
    baseline_rule_digest = text_sha256(rules["baseline"]["text"])
    candidate_rule_digest = text_sha256(rules["candidate"]["text"])
    require(baseline_rule_digest == BASELINE_DIGEST, "baseline rule text does not match the deployed digest")
    require(candidate_rule_digest == V2_CANDIDATE_DIGEST, "candidate rule text does not match the deployed V2 digest")
    require(canonical_sha256(suite) == SUITE_DIGEST, "suite JSON does not match the deployed suite digest")

    v1_suite = maybe_json(v1["readbacks"].get("get_suite()"))
    v2_suite = maybe_json(v2["readbacks"].get("get_suite()"))
    for version, readback, expected_candidate_digest in (("V1", v1_suite, V1_CANDIDATE_DIGEST), ("V2", v2_suite, candidate_rule_digest)):
        require(isinstance(readback, dict), f"{version} get_suite readback is missing")
        require(readback.get("chain_id") == 61999, f"{version} get_suite reports a different chain")
        require(readback.get("suite_digest") == SUITE_DIGEST, f"{version} is bound to a different suite")
        require(readback.get("owner") == "0xdB433ff614bDD1ecE21Aa97221C3E0a7ecf79c92", f"{version} owner readback differs from the authorized signer")
        require(readback.get("rules", {}).get("baseline", {}).get("digest") == baseline_rule_digest, f"{version} baseline digest differs")
        require(readback.get("rules", {}).get("candidate", {}).get("digest") == expected_candidate_digest, f"{version} candidate digest differs")

    expected_suite = {case_id: expected for case_id, expected in EXPECTED_CASES.items()}
    v1_score = maybe_json(v1["readbacks"].get("get_scorecard()"))
    v2_score = maybe_json(v2["readbacks"].get("get_scorecard()"))
    require(isinstance(v1_score, dict) and isinstance(v2_score, dict), "scorecard readback is missing")
    require(v1_score.get("suite_digest") == SUITE_DIGEST and v2_score.get("suite_digest") == SUITE_DIGEST, "scorecards are bound to different suites")

    v1_rows = {row.get("case_id"): row for row in v1_score.get("rows", [])}
    v2_rows = {row.get("case_id"): row for row in v2_score.get("rows", [])}
    require(set(v1_rows) == set(expected_suite) and set(v2_rows) == set(expected_suite), "one or more scorecards omit a frozen case")
    v1_baseline_passes = 0
    v1_candidate_scores = 0
    for case_id, case in cases.items():
        row = v1_rows[case_id]
        verify_result_bindings(row.get("baseline"), case, SUITE_DIGEST, baseline_rule_digest, f"V1 baseline {case_id}")
        v1_baseline_passes += row["baseline"].get("passed") is True
        candidate = row.get("candidate")
        if candidate is not None:
            verify_result_bindings(candidate, case, SUITE_DIGEST, V1_CANDIDATE_DIGEST, f"V1 candidate {case_id}")
            v1_candidate_scores += 1
        if case_id in {"cosmetic-date-only-timing-recovery", "insufficient-policy-record"}:
            require(candidate is None, f"V1 disagreement case {case_id} must remain unscored")
    require(v1_baseline_passes == 1 and v1_candidate_scores == 2, "V1 scorecard differs from the preserved 1/4 and 2-case results")

    v2_baseline_passes = 0
    v2_candidate_passes = 0
    for case_id, case in cases.items():
        row = v2_rows[case_id]
        verify_result_bindings(row.get("baseline"), case, SUITE_DIGEST, baseline_rule_digest, f"V2 baseline {case_id}")
        verify_result_bindings(row.get("candidate"), case, SUITE_DIGEST, candidate_rule_digest, f"V2 candidate {case_id}")
        require(row.get("candidate_state") == "FINALIZED", f"V2 candidate {case_id} is not finalized")
        require(row["candidate"].get("passed") is True, f"V2 candidate {case_id} did not pass")
        require(row["candidate"].get("quote") == case["evidence"].get("after_passage"), f"V2 candidate {case_id} does not quote the exact after passage")
        v2_baseline_passes += row["baseline"].get("passed") is True
        v2_candidate_passes += row["candidate"].get("passed") is True
    require(v2_baseline_passes == 1 and v2_candidate_passes == 4, "V2 scorecard differs from the preserved 1/4 baseline and 4/4 candidate results")

    v1_promotions = as_list(v1["readbacks"].get("get_promotions()"))
    v2_promotions = as_list(v2["readbacks"].get("get_promotions()"))
    require(any(item.get("status") == "DENIED" for item in v1_promotions), "V1 denied promotion record is missing")
    require(any(item.get("status") == "DENIED" and len(item.get("candidate_missing", [])) == 4 for item in v2_promotions), "V2 early denied promotion record is missing")
    promoted = [item for item in v2_promotions if item.get("status") == "PROMOTED"]
    require(len(promoted) == 1 and promoted[0].get("candidate_missing") == [] and promoted[0].get("candidate_failed") == [], "V2 final promotion record is incomplete")
    v1_state = maybe_json(v1["readbacks"].get("get_promotion_state()"))
    v2_state = maybe_json(v2["readbacks"].get("get_promotion_state()"))
    require(v1_state.get("active_version") == "baseline" and v1_state.get("active_rule_digest") == baseline_rule_digest, "V1 active digest changed")
    require(v2_state.get("candidate_status") == "PROMOTED" and v2_state.get("active_version") == "candidate" and v2_state.get("active_rule_digest") == candidate_rule_digest, "V2 active-rule readback does not show the promoted candidate")
    require(v2_state.get("candidate_missing") == [] and v2_state.get("candidate_failed") == [] and v2_state.get("candidate_stale") == [], "V2 promotion state reports missing, failed, or stale cases")

    v1_failures = as_list(v1["readbacks"].get("get_failure_log()"))
    inaccurate_v1_records = [item for item in v1_failures if item.get("case_id") == "cosmetic-date-only-timing-recovery" and item.get("owner_attested_infrastructure_failure") is True]
    require(len(inaccurate_v1_records) == 2, "V1 failure-log defect and both affected records must remain disclosed")
    v2_failures = as_list(v2["readbacks"].get("get_failure_log()"))
    require(not v2_failures, "V2 failure log should be empty for the successful finalized workflow")

    example_id = "v2-active-fresh-positive"
    example = maybe_json(v2["readbacks"].get(f"get_active_example({example_id})"))
    require(isinstance(example, dict), "V2 fresh active example readback is missing")
    require(example.get("finalized") is True and example.get("example_id") == example_id, "V2 fresh active example is not finalized")
    require(example.get("active_version") == "candidate" and example.get("active_rule_digest") == candidate_rule_digest, "V2 fresh example is not bound to the active candidate")
    require(example.get("outcome") == "TRIGGERED" and bool(example.get("quote")), "V2 fresh active example outcome or quote is missing")

    v1_deploy = transaction(v1, "deploy-second-reading-v1")
    v2_deploy = transaction(v2, "deploy-second-reading-live-proof-v2")
    require(contracts["V1"].get("deployment_transaction") == v1_deploy.get("hash"), "V1 deployment transaction differs from its journal")
    require(contracts["V2"].get("deployment_transaction") == v2_deploy.get("hash"), "V2 deployment transaction differs from its journal")
    v1_summary = live.get("v1", {})
    v2_summary = live.get("v2", {})
    require(v1_summary.get("active_rule_digest") == baseline_rule_digest and v1_summary.get("promotion_status") == "DENIED", "V1 manifest summary differs from chain readbacks")
    require(v2_summary.get("active_rule_digest") == candidate_rule_digest and v2_summary.get("promotion_status") == "PROMOTED" and v2_summary.get("candidate_score") == "4/4", "V2 manifest summary differs from chain readbacks")
    require(v2_summary.get("promotion_transaction") == transaction(v2, "candidate-promote-v2").get("hash"), "V2 promotion transaction differs from the journal")
    require(v2_summary.get("active_example_transaction") == transaction(v2, "active-example-v2").get("hash"), "V2 active-example transaction differs from the journal")

    explorer = read_json(EXPLORER_EVIDENCE)
    require(explorer.get("evidence_type") == "GenLayer Explorer Contract" and explorer.get("chain_id") == 61999, "Explorer entries must use the required type and StudioNet chain")
    entries = {entry.get("version"): entry for entry in explorer.get("contracts", [])}
    require(set(entries) == {"V1", "V2"}, "each deployed contract needs its own Explorer Contract evidence entry")
    for version, address, expected_tx in (("V1", V1_ADDRESS, v1_deploy.get("hash")), ("V2", V2_ADDRESS, v2_deploy.get("hash"))):
        entry = entries[version]
        expected_url = f"https://explorer-studio.genlayer.com/address/{address}"
        require(entry.get("address") == address and entry.get("displayed_address") == address, f"{version} Explorer page did not display the exact deployed address")
        require(entry.get("url") == expected_url and entry.get("verified") is True, f"{version} direct Explorer evidence is not verified")
        require(entry.get("page_title") == "GenLayer Studio Explorer" and entry.get("network_observed") == "GenLayer StudioNet Explorer", f"{version} Explorer network/title evidence is missing")
        require(entry.get("deployment_transaction") == expected_tx, f"{version} deployment transaction evidence does not match its contract entry")
    manifest_entries = live.get("explorer_contract_evidence", {}).get("entries", [])
    require(len(manifest_entries) == 2 and {item.get("version") for item in manifest_entries} == {"V1", "V2"}, "manifest must keep the two Explorer Contract entries separate")
    return v1_count, v2_count


def verify() -> list[str]:
    manifest = read_json(MANIFEST)
    suite = read_json(SUITE)
    rules = read_json(RULES)
    historical = read_json(HISTORICAL)

    require(manifest.get("schema_version") == 1, "unsupported proof manifest schema")
    cases = {case["id"]: case for case in suite.get("cases", [])}
    require(set(cases) == set(EXPECTED_CASES), "suite case IDs differ from the frozen four-case suite")
    require({case_id: cases[case_id]["expected"] for case_id in EXPECTED_CASES} == EXPECTED_CASES, "one or more expected outcome labels differ from the frozen suite")

    bindings = manifest.get("suite_bindings", {})
    require(bindings.get("canonical_suite_sha256") == canonical_sha256(suite) == SUITE_DIGEST, "canonical suite digest mismatch")
    expected_rule_hashes = {version: text_sha256(rule["text"]) for version, rule in rules.items()}
    require(bindings.get("rule_text_sha256") == expected_rule_hashes, "rule text digest mismatch")
    require(expected_rule_hashes.get("baseline") == BASELINE_DIGEST and expected_rule_hashes.get("candidate") == V2_CANDIDATE_DIGEST, "local rule text does not match V2 deployment digests")
    expected_evidence_hashes = {case_id: canonical_sha256(cases[case_id]["evidence"]) for case_id in EXPECTED_CASES}
    require(bindings.get("case_evidence_sha256") == expected_evidence_hashes, "case evidence digest mismatch")

    generated_check = subprocess.run(
        [sys.executable, str(ROOT / "scripts" / "build_contract.py"), "--check"],
        cwd=ROOT,
        capture_output=True,
        text=True,
        encoding="utf-8",
        check=False,
    )
    require(generated_check.returncode == 0 and "contract source matches suite.json and rules.json" in generated_check.stdout, "generated contract source does not match the frozen JSON inputs")

    recorded = historical["recorded_case"]
    void_case = historical["separate_void_case"]
    provenance = manifest.get("historical_provenance", {})
    require(recorded["case_id"] == "cosmetic-date-only-timing-recovery" and recorded["recorded_outcome"] == "TRIGGERED" and recorded["payout_wei"] == "10" and recorded["transaction"] == "0x06d23da7abc6fa10979fc5610c5373247575d727889d08f055fbd8f0b2ae2a8a", "historical retained receipt details do not match the preserved source artifact")
    require(void_case["outcome"] == "VOID" and void_case["transaction"] == "0xc4662e470cfe3ef25c332e2340a853a9c59af59fcf04384eeef3d4ad6121f2be", "separate void transaction details do not match the preserved source artifact")
    require(provenance.get("deployed_evaluator_confirmed") is False and provenance.get("earlier_passage_complete") is False and provenance.get("second_reading_case_is_reconstruction") is True, "historical provenance limitations must remain explicit")

    local = manifest.get("local_verification", {})
    require(local.get("contract_generation") == "PASS" and local.get("contract_lint") == "PASS" and local.get("contract_schema") == "PASS" and local.get("direct_contract_tests") == "PASS: 12" and local.get("ui_binding_tests") == "PASS: 4" and local.get("network_identity_tests") == "PASS: 3" and local.get("transaction_journal_tests") == "PASS: 3" and local.get("full_app_tests") == "PASS: 13" and local.get("typescript") == "PASS" and local.get("production_build") == "PASS", "local verification status must agree with the captured logs")

    v1_count, v2_count = verify_live_proof(manifest, suite, rules)
    network = manifest.get("live_studionet_proof", {}).get("network", {})
    require(network.get("chain_id") == 61999 and network.get("rpc") == "https://studio.genlayer.com/api" and network.get("rpc_chain_id_verified") is True and network.get("protocol_fees_enabled") is True, "manifest must record the verified StudioNet target and fee policy")
    portal = manifest.get("portal", {})
    require(portal.get("opened") is False and portal.get("submitted") is False and portal.get("repository_visibility_changed") is False, "Portal draft must remain unsubmitted and repository visibility unchanged")

    release = manifest.get("public_release", {})
    demo = release.get("demo", {})
    repository = release.get("repository", {})
    require(
        demo.get("target") == "production"
        and demo.get("status") == "READY"
        and demo.get("signed_out_browser_review") == "PASS"
        and demo.get("contract_address") == V2_ADDRESS
        and demo.get("chain_id") == 61999,
        "the public demo record must show a signed-out production check against V2",
    )
    require(repository.get("visibility") == "public" and repository.get("default_branch") == "main", "the release source repository must be public")
    draft = (ROOT / portal["draft"]).read_text(encoding="utf-8")
    for url in (demo.get("url"), repository.get("url")):
        require(isinstance(url, str) and url.startswith("https://") and url in draft, "the public demo and source links must appear in the Portal draft")

    artifacts = manifest.get("artifacts", {})
    require(REQUIRED_ARTIFACTS.issubset(artifacts), "manifest omits one or more required proof artifacts")
    for relative_path, expected_hash in artifacts.items():
        path = (ROOT / relative_path).resolve()
        require(ROOT.resolve() in path.parents, f"artifact path escapes project root: {relative_path}")
        require(path.is_file(), f"proof artifact is missing: {relative_path}")
        require(file_sha256(path) == expected_hash, f"proof artifact hash mismatch: {relative_path}")

    for marker_key, marker in LOG_MARKERS.items():
        relative_path, _, selector = marker_key.partition("#")
        contents = (ROOT / relative_path).read_text(encoding="utf-8")
        require(marker in contents, f"verification log does not contain expected evidence: {relative_path}")

    return [
        f"verified {len(cases)} frozen cases and {len(expected_evidence_hashes)} evidence digests",
        f"verified {v1_count} V1 and {v2_count} V2 finalized StudioNet transactions and their journals",
        "verified complete V2 candidate scorecard, denied early promotion, successful promotion, and active-rule example",
        "verified separate direct Explorer Contract entries for both deployed addresses",
        f"verified {len(artifacts)} artifact SHA-256 entries and the local build records",
        "verified the recorded public demo review and source links in the Portal draft",
        "verified historical provenance and that the submission draft remains unsubmitted",
    ]


def main() -> int:
    try:
        for line in verify():
            print(f"PASS: {line}")
    except (OSError, ValueError, KeyError, TypeError, json.JSONDecodeError) as error:
        print(f"FAIL: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
