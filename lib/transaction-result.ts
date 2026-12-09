type TransactionReceiptFields = {
  result_name?: unknown;
  resultName?: unknown;
  status_name?: unknown;
  statusName?: unknown;
  txExecutionResultName?: unknown;
};

function receiptFields(receipt: unknown): TransactionReceiptFields {
  return receipt && typeof receipt === "object" ? receipt as TransactionReceiptFields : {};
}

export function consensusResultAllowsSuccess(receipt: unknown): boolean {
  const fields = receiptFields(receipt);
  const result = fields.result_name ?? fields.resultName;
  return result === undefined || result === null || result === "MAJORITY_AGREE";
}

export type EvaluationFailureKind = "INFRASTRUCTURE_TIMEOUT" | "CONSENSUS_DISAGREEMENT" | "UNCLASSIFIED_FAILURE";

export function classifyEvaluationFailure(receipt: unknown): EvaluationFailureKind {
  const fields = receiptFields(receipt);
  const result = fields.result_name ?? fields.resultName;
  const status = fields.statusName ?? fields.status_name;
  if (result === "MAJORITY_DISAGREE") return "CONSENSUS_DISAGREEMENT";
  if (result === "MAJORITY_TIMEOUT" || status === "LEADER_TIMEOUT" || status === "VALIDATORS_TIMEOUT") {
    return "INFRASTRUCTURE_TIMEOUT";
  }
  return "UNCLASSIFIED_FAILURE";
}

export function transactionFailureSummary(receipt: unknown): string {
  const fields = receiptFields(receipt);
  const result = fields.result_name ?? fields.resultName;
  const status = fields.statusName ?? fields.status_name;
  const execution = fields.txExecutionResultName;
  const summary = [result, status, execution].filter((value): value is string => typeof value === "string" && value.length > 0);
  return summary.length ? summary.join(" / ") : "Transaction did not finalize successfully.";
}
