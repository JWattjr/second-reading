import assert from "node:assert/strict";
import test from "node:test";
import { classifyEvaluationFailure, consensusResultAllowsSuccess, transactionFailureSummary } from "@/lib/transaction-result";

test("consensus disagreement is not a successful contract write even when execution returned", () => {
  const receipt = {
    status_name: "FINALIZED",
    txExecutionResultName: "FINISHED_WITH_RETURN",
    result_name: "MAJORITY_DISAGREE",
  };
  assert.equal(consensusResultAllowsSuccess(receipt), false);
  assert.equal(classifyEvaluationFailure(receipt), "CONSENSUS_DISAGREEMENT");
  assert.equal(transactionFailureSummary(receipt), "MAJORITY_DISAGREE / FINALIZED / FINISHED_WITH_RETURN");
});

test("majority agreement and older receipts without a consensus field remain supported", () => {
  assert.equal(consensusResultAllowsSuccess({ result_name: "MAJORITY_AGREE" }), true);
  assert.equal(consensusResultAllowsSuccess({ txExecutionResultName: "FINISHED_WITH_RETURN" }), true);
});

test("only explicit validator or leader timeouts unlock an infrastructure retry", () => {
  assert.equal(classifyEvaluationFailure({ statusName: "LEADER_TIMEOUT" }), "INFRASTRUCTURE_TIMEOUT");
  assert.equal(classifyEvaluationFailure({ statusName: "VALIDATORS_TIMEOUT" }), "INFRASTRUCTURE_TIMEOUT");
  assert.equal(classifyEvaluationFailure({ result_name: "MAJORITY_TIMEOUT" }), "INFRASTRUCTURE_TIMEOUT");
  assert.equal(classifyEvaluationFailure({ result_name: "NO_MAJORITY" }), "UNCLASSIFIED_FAILURE");
  assert.equal(classifyEvaluationFailure({ txExecutionResultName: "FINISHED_WITH_ERROR" }), "UNCLASSIFIED_FAILURE");
});
