import type { ContractSuite, Scorecard, Suite } from "@/lib/types";
import { studioNetChainId } from "@/lib/network";

export type RuleSource = { baseline: { text: string }; candidate: { text: string } };
export type LocalDigests = {
  suite: string;
  baseline: string;
  candidate: string;
  evidence: Record<string, string>;
};

export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (value && typeof value === "object") {
    const object = value as Record<string, unknown>;
    const items = Object.keys(object).sort().map((key) => `${JSON.stringify(key)}:${canonicalJson(object[key])}`);
    return `{${items.join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

export async function sha256(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const sum = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(sum), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function localSourceDigests(suite: Suite, rules: RuleSource): Promise<LocalDigests> {
  const evidence: Record<string, string> = {};
  for (const item of suite.cases) evidence[item.id] = await sha256(canonicalJson(item.evidence));
  return {
    suite: await sha256(canonicalJson(suite)),
    baseline: await sha256(rules.baseline.text),
    candidate: await sha256(rules.candidate.text),
    evidence,
  };
}

export function sourceBindingsMatch(
  contract: ContractSuite,
  scorecard: Scorecard,
  local: LocalDigests,
  localSuite: Suite,
): boolean {
  if (contract.chain_id !== studioNetChainId) return false;
  if (contract.suite_digest !== local.suite || scorecard.suite_digest !== local.suite) return false;
  if (contract.rules.baseline.digest !== local.baseline || contract.rules.candidate.digest !== local.candidate) return false;
  if (![local.baseline, local.candidate].includes(contract.active_rule_digest)) return false;
  if (scorecard.rows.length !== localSuite.cases.length) return false;
  return localSuite.cases.every((item) => {
    const row = scorecard.rows.find((candidate) => candidate.case_id === item.id);
    return row?.evidence_digest === local.evidence[item.id] && row.expected === item.expected;
  });
}
