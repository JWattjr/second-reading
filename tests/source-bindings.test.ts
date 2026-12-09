import assert from "node:assert/strict";
import test from "node:test";
import { canonicalJson, localSourceDigests, sourceBindingsMatch } from "@/lib/source-bindings";
import type { ContractSuite, Scorecard, Suite } from "@/lib/types";

const suite: Suite = {
  id: "test-suite",
  title: "Test",
  version: 1,
  criterion: "A frozen condition",
  scopeNote: "Open set",
  cases: [
    { id: "a", expected: "TRIGGERED", rationale: "reason", evidence: { before_status: "full", before_passage: "old", after_status: "full", after_passage: "new", record_note: "note" }, provenance: { kind: "test" } },
    { id: "b", expected: "INSUFFICIENT", rationale: "reason", evidence: { before_status: "missing", before_passage: "", after_status: "partial", after_passage: "text", record_note: "note" }, provenance: { kind: "test" } },
  ],
};
const rules = { baseline: { text: "broad" }, candidate: { text: "narrow" } };

async function fixture() {
  const local = await localSourceDigests(suite, rules);
  const contract: ContractSuite = {
    suite,
    suite_digest: local.suite,
    rules: { baseline: { id: "base", label: "Base", text: rules.baseline.text, digest: local.baseline }, candidate: { id: "candidate", label: "Candidate", text: rules.candidate.text, digest: local.candidate } },
    active_version: "baseline",
    active_rule_digest: local.baseline,
    owner: "0x1111111111111111111111111111111111111111",
    chain_id: 61999,
  };
  const scorecard: Scorecard = {
    suite_digest: local.suite,
    rows: suite.cases.map((item) => ({ case_id: item.id, expected: item.expected, evidence_digest: local.evidence[item.id], baseline: null, candidate: null, baseline_state: "NOT_STARTED", candidate_state: "NOT_STARTED" })),
  };
  return { local, contract, scorecard };
}

test("canonical JSON sorts nested object keys and preserves array order", () => {
  assert.equal(canonicalJson({ z: 1, a: { y: true, x: 2 } }), '{"a":{"x":2,"y":true},"z":1}');
  assert.equal(canonicalJson(["a", "b"]), '["a","b"]');
});

test("exact local suite, rules, and every evidence row match the contract", async () => {
  const { local, contract, scorecard } = await fixture();
  assert.equal(sourceBindingsMatch(contract, scorecard, local, suite), true);
});

test("one altered evidence digest locks the signed-out comparison", async () => {
  const { local, contract, scorecard } = await fixture();
  scorecard.rows[0].evidence_digest = "0".repeat(64);
  assert.equal(sourceBindingsMatch(contract, scorecard, local, suite), false);
});

test("a dropped case or changed rule text fails the contract binding", async () => {
  const { local, contract, scorecard } = await fixture();
  scorecard.rows.pop();
  assert.equal(sourceBindingsMatch(contract, scorecard, local, suite), false);
  scorecard.rows.push({ case_id: "b", expected: "INSUFFICIENT", evidence_digest: local.evidence.b, baseline: null, candidate: null, baseline_state: "NOT_STARTED", candidate_state: "NOT_STARTED" });
  contract.rules.candidate.digest = "f".repeat(64);
  assert.equal(sourceBindingsMatch(contract, scorecard, local, suite), false);
});
