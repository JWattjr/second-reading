import assert from "node:assert/strict";
import test from "node:test";
import { journalWriteBlock, mergeJournal } from "@/lib/transaction-journal";
import type { TxJournalEntry } from "@/lib/types";

const address = `0x${"1".repeat(40)}`;
const key = "evaluate:candidate:case:1";
function entry(digit: string, state: TxJournalEntry["state"], overrides: Partial<TxJournalEntry> = {}): TxJournalEntry {
  return {
    key,
    label: "Evaluate candidate case",
    hash: `0x${digit.repeat(64)}` as TxJournalEntry["hash"],
    state,
    submittedAt: "2026-12-09T00:00:00.000Z",
    contractAddress: address,
    ...overrides,
  };
}

test("journal keeps distinct hashes for one operation and preserves finality across tabs", () => {
  const failure = entry("a", "FINALIZED_FAILURE");
  const success = entry("b", "FINALIZED_SUCCESS");
  assert.deepEqual(mergeJournal([failure, success], [entry("b", "SUBMITTED")]), [failure, success]);
});

test("a pending receipt blocks even a different write until finality is known", () => {
  const pending = entry("a", "UNKNOWN", { key: "reserve:candidate:case:1", label: "Reserve candidate case" });
  assert.match(journalWriteBlock([pending], address, "promotion:1", "Promote", "promote_candidate") ?? "", /Resume Reserve candidate case/);
  assert.equal(journalWriteBlock([pending], `0x${"2".repeat(40)}`, key, "Evaluate", "evaluate_case"), undefined);
  assert.match(journalWriteBlock([{ ...pending, contractAddress: undefined }], address, key, "Evaluate", "evaluate_case") ?? "", /Resume/);
});

test("a finalized result cannot be replayed and an evaluation failure must be classified", () => {
  assert.match(journalWriteBlock([entry("a", "FINALIZED_SUCCESS")], address, key, "Evaluate", "evaluate_case") ?? "", /already finalized/);
  assert.match(journalWriteBlock([entry("a", "FINALIZED_FAILURE")], address, key, "Evaluate", "evaluate_case") ?? "", /classified outcome/);
  assert.equal(journalWriteBlock([entry("a", "FINALIZED_FAILURE")], address, "evaluate:candidate:case:2", "Evaluate", "evaluate_case"), undefined);
});
