import type { TxJournalEntry } from "@/lib/types";

export function mergeJournal(current: TxJournalEntry[], incoming: TxJournalEntry[]): TxJournalEntry[] {
  const byHash = new Map(current.map((entry) => [entry.hash, entry]));
  for (const entry of incoming) {
    const previous = byHash.get(entry.hash);
    if (previous?.state.startsWith("FINALIZED_") && !entry.state.startsWith("FINALIZED_")) continue;
    byHash.set(entry.hash, entry);
  }
  return Array.from(byHash.values());
}

export function journalWriteBlock(
  entries: TxJournalEntry[],
  contractAddress: string,
  key: string,
  label: string,
  method: string,
): string | undefined {
  const address = contractAddress.toLowerCase();
  const relevant = entries.filter((entry) => !entry.contractAddress || entry.contractAddress.toLowerCase() === address);
  const pending = relevant.find((entry) => entry.state === "SUBMITTED" || entry.state === "UNKNOWN");
  if (pending) return `Resume ${pending.label} (${pending.hash}) in the transaction journal before submitting another transaction.`;

  const sameOperation = relevant.filter((entry) => entry.key === key);
  if (sameOperation.some((entry) => entry.state === "FINALIZED_SUCCESS")) {
    return `${label} already finalized. Refresh the contract read to see the result.`;
  }
  const failed = sameOperation.find((entry) => entry.state === "FINALIZED_FAILURE");
  if (method === "evaluate_case" && failed) {
    return `Evaluation ${failed.hash} failed. Record its classified outcome before continuing.`;
  }
}
