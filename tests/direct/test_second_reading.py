"""Direct-mode checks for bindings, ownership, and canonical result handling."""

import json
import sys
from inspect import signature

import pytest


def contract_module():
    return next(
        module
        for module in list(sys.modules.values())
        if str(getattr(module, "__file__", "")).replace("\\", "/").endswith("/contracts/second_reading.py")
    )


@pytest.fixture
def contract(direct_vm, direct_deploy, direct_owner):
    direct_vm._chain_id = 61999
    direct_vm.sender = direct_owner
    return direct_deploy("contracts/second_reading.py")


def seed_bound_result(contract, module, version, case, *, corrupt=None):
    rule_digest = contract.version_registry[version]
    result = {
        "finalized": True,
        "suite_digest": contract.suite_digest,
        "case_id": case["id"],
        "evidence_digest": module.digest_json(case["evidence"]),
        "rule_version": version,
        "rule_digest": rule_digest,
        "run_id": module.run_id_for(contract.suite_digest, version, rule_digest),
        "outcome": case["expected"],
        "quote": case["evidence"]["after_passage"] or case["evidence"]["record_note"],
        "reason": "Direct test fixture with exact frozen bindings.",
        "expected": case["expected"],
        "passed": True,
    }
    if corrupt:
        result.update(corrupt)
    contract.results[version + ":" + case["id"]] = json.dumps(result, sort_keys=True, separators=(",", ":"))


def test_prompt_has_no_case_label_expected_rationale_or_promotion_target(contract):
    module = contract_module()
    case = next(item for item in module.SUITE["cases"] if item["id"] == "cosmetic-date-only-timing-recovery")
    prompt, evidence_text = module.build_prompt(module.RULES["candidate"]["text"], module.SUITE["criterion"], case["evidence"])

    assert list(signature(module.judge).parameters) == ["rule_text", "criterion", "evidence"]
    assert case["id"] not in prompt
    assert case["rationale"] not in prompt
    assert "PROMOTED" not in prompt
    assert "score:" not in prompt.lower()
    assert evidence_text in prompt


def test_all_four_controls_remain_mandatory_and_unknown_case_is_rejected(contract, direct_vm):
    module = contract_module()
    assert [case["id"] for case in module.SUITE["cases"]] == [
        "cosmetic-date-only-timing-recovery",
        "newly-added-training-condition",
        "training-condition-already-existed",
        "insufficient-policy-record",
    ]
    with direct_vm.expect_revert("stable mandatory case ID"):
        contract.reserve_case("candidate", "dropped-control")


def test_incomplete_candidate_is_denied_and_active_pointer_stays_baseline(contract, direct_vm):
    module = contract_module()
    direct_vm.sender = contract.owner
    for case in module.SUITE["cases"][:3]:
        seed_bound_result(contract, module, "baseline", case)
        seed_bound_result(contract, module, "candidate", case)

    decision = json.loads(contract.promote_candidate())
    assert decision["status"] == "DENIED"
    assert decision["candidate_missing"] == [module.SUITE["cases"][3]["id"]]
    assert contract.active_rule_digest == contract.baseline_digest
    assert json.loads(contract.get_promotion_state())["candidate_status"] == "INCOMPLETE"


def test_stale_suite_binding_is_not_eligible(contract, direct_vm):
    module = contract_module()
    direct_vm.sender = contract.owner
    case = module.SUITE["cases"][0]
    seed_bound_result(contract, module, "baseline", case)
    seed_bound_result(contract, module, "candidate", case, corrupt={"suite_digest": "0" * 64})

    decision = json.loads(contract.promote_candidate())
    assert decision["status"] == "DENIED"
    assert case["id"] in decision["candidate_stale"]
    assert contract.active_rule_digest == contract.baseline_digest


@pytest.mark.parametrize(
    "corrupt",
    [
        {"run_id": "f" * 64},
        {"rule_digest": "0" * 64},
        {"evidence_digest": "0" * 64},
    ],
    ids=["wrong-run", "wrong-rule", "wrong-evidence"],
)
def test_differently_bound_result_cannot_be_selected(contract, direct_vm, corrupt):
    module = contract_module()
    direct_vm.sender = contract.owner
    case = module.SUITE["cases"][0]
    seed_bound_result(contract, module, "baseline", case)
    seed_bound_result(contract, module, "candidate", case, corrupt=corrupt)

    decision = json.loads(contract.promote_candidate())
    assert decision["status"] == "DENIED"
    assert case["id"] in decision["candidate_stale"]


def test_infrastructure_recovery_is_logged_and_limited_to_one_retry(contract, direct_vm, direct_owner):
    case_id = contract_module().SUITE["cases"][0]["id"]
    direct_vm.sender = direct_owner
    contract.reserve_case("candidate", case_id)

    first_failure = json.loads(contract.record_failed_attempt("candidate", case_id, "0x" + "1" * 64, "INFRASTRUCTURE_TIMEOUT"))
    assert first_failure["attempt"] == 1
    assert first_failure["failure_kind"] == "INFRASTRUCTURE_TIMEOUT"
    assert first_failure["owner_attested_infrastructure_failure"] is True
    assert first_failure["retry_permitted"] is True
    assert first_failure["recovery"] == "one retry permitted"

    failures = json.loads(contract.get_failure_log())
    assert len(failures) == 1
    assert failures[0]["failed_tx_hash"] == "0x" + "1" * 64

    contract.reserve_case("candidate", case_id)
    second_failure = json.loads(contract.record_failed_attempt("candidate", case_id, "0x" + "2" * 64, "INFRASTRUCTURE_TIMEOUT"))
    assert second_failure["attempt"] == 2
    assert second_failure["recovery"] == "retry exhausted"
    assert json.loads(contract.get_failure_log())[1]["failed_tx_hash"] == "0x" + "2" * 64

    with direct_vm.expect_revert("case has no bounded retry available"):
        contract.reserve_case("candidate", case_id)


def test_consensus_disagreement_is_recorded_without_a_retry(contract, direct_vm, direct_owner):
    case_id = contract_module().SUITE["cases"][0]["id"]
    direct_vm.sender = direct_owner
    contract.reserve_case("candidate", case_id)

    failure = json.loads(contract.record_failed_attempt(
        "candidate", case_id, "0x" + "3" * 64, "CONSENSUS_DISAGREEMENT"
    ))
    assert failure["owner_attested_infrastructure_failure"] is False
    assert failure["retry_permitted"] is False
    assert failure["recovery"] == "no retry: consensus_disagreement"
    assert json.loads(contract.get_scorecard())["rows"][0]["candidate_state"] == "CONSENSUS_DISAGREEMENT"
    with direct_vm.expect_revert("case has no bounded retry available"):
        contract.reserve_case("candidate", case_id)

    with direct_vm.expect_revert("supported failure classification required"):
        contract.record_failed_attempt("candidate", case_id, "0x" + "4" * 64, "NOT_A_FAILURE")


def test_only_owner_can_promote(contract, direct_vm, direct_alice):
    direct_vm.sender = direct_alice
    with direct_vm.expect_revert("suite owner only"):
        contract.promote_candidate()


def test_successful_result_is_canonical_and_cannot_be_replaced(contract, direct_vm, direct_owner):
    module = contract_module()
    direct_vm.sender = direct_owner
    case = module.SUITE["cases"][0]
    contract.reserve_case("baseline", case["id"])
    answer = {
        "outcome": "TRIGGERED",
        "quote": case["evidence"]["after_passage"],
        "reason": "The broad reconstruction responds to any recorded update.",
    }
    direct_vm.mock_llm(r".*", json.dumps(answer))
    recorded = json.loads(contract.evaluate_case("baseline", case["id"]))
    assert recorded["finalized"] is True
    assert recorded["passed"] is False
    assert recorded["rule_digest"] == contract.baseline_digest
    assert direct_vm.run_validator() is True
    with direct_vm.expect_revert("canonical result already exists"):
        contract.reserve_case("baseline", case["id"])
    with direct_vm.expect_revert("reserve a case before evaluation"):
        contract.evaluate_case("baseline", case["id"])
    direct_vm.clear_mocks()


def test_only_complete_bound_results_can_change_active_pointer(contract, direct_vm):
    module = contract_module()
    direct_vm.sender = contract.owner
    for case in module.SUITE["cases"]:
        seed_bound_result(contract, module, "baseline", case)
        seed_bound_result(contract, module, "candidate", case)
    decision = json.loads(contract.promote_candidate())
    assert decision["status"] == "PROMOTED"
    assert contract.active_rule_digest == contract.candidate_digest
    state = json.loads(contract.get_promotion_state())
    assert state["candidate_status"] == "PROMOTED"
