export type Outcome = "TRIGGERED" | "NOT_TRIGGERED" | "INSUFFICIENT";

export type Evidence = {
  before_status: string;
  before_passage: string;
  after_status: string;
  after_passage: string;
  record_note: string;
};

export type SuiteCase = {
  id: string;
  expected: Outcome;
  rationale: string;
  evidence: Evidence;
  provenance: Record<string, unknown>;
};

export type Suite = {
  id: string;
  title: string;
  version: number;
  criterion: string;
  scopeNote: string;
  cases: SuiteCase[];
};

export type Rule = { id: string; label: string; text: string; digest?: string };

export type Result = {
  finalized: boolean;
  suite_digest: string;
  case_id: string;
  evidence_digest: string;
  rule_version: string;
  rule_digest: string;
  run_id: string;
  outcome: Outcome;
  quote: string;
  reason: string;
  expected: Outcome;
  passed: boolean;
};

export type ScoreRow = {
  case_id: string;
  expected: Outcome;
  evidence_digest: string;
  baseline: Result | null;
  candidate: Result | null;
  baseline_state: string;
  candidate_state: string;
};

export type ContractSuite = {
  suite: Suite;
  suite_digest: string;
  rules: { baseline: Rule; candidate: Rule };
  active_version: string;
  active_rule_digest: string;
  owner: string;
  chain_id: number;
};

export type Scorecard = { suite_digest: string; rows: ScoreRow[] };

export type PromotionState = {
  candidate_status: "INCOMPLETE" | "NOT_ELIGIBLE" | "ELIGIBLE" | "PROMOTED";
  active_version: string;
  active_rule_digest: string;
  baseline_digest: string;
  candidate_digest: string;
  suite_digest: string;
  baseline_missing: string[];
  candidate_missing: string[];
  candidate_failed: string[];
  candidate_stale: string[];
};

export type PromotionDecision = {
  status: "DENIED" | "PROMOTED";
  reason: string;
  suite_digest: string;
  candidate_digest: string;
  candidate_run_id: string;
  previous_active_digest: string;
  active_digest: string;
  baseline_missing: string[];
  baseline_stale: string[];
  candidate_missing: string[];
  candidate_failed: string[];
  candidate_stale: string[];
};

export type ActiveExample = {
  finalized: boolean;
  example_id: string;
  active_version: string;
  active_rule_digest: string;
  evidence_digest: string;
  outcome: Outcome;
  quote: string;
  reason: string;
};

export type TxJournalEntry = {
  key: string;
  contractAddress?: string;
  label: string;
  hash: `0x${string}` & { length: 66 };
  state: "SUBMITTED" | "FINALIZED_SUCCESS" | "FINALIZED_FAILURE" | "UNKNOWN";
  submittedAt: string;
  failureKind?: "INFRASTRUCTURE_TIMEOUT" | "CONSENSUS_DISAGREEMENT" | "UNCLASSIFIED_FAILURE";
  receiptStatus?: string;
  consensusResult?: string;
  executionResult?: string;
  error?: string;
};
