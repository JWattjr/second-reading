import type {
  ActiveExample,
  ContractSuite,
  PromotionDecision,
  PromotionState,
  Scorecard,
  TxJournalEntry,
} from "@/lib/types";
import { ensureStudioNetRpcIdentity, studioNetChainIdHex, studioNetRpcUrl } from "@/lib/network";
import { classifyEvaluationFailure, consensusResultAllowsSuccess, transactionFailureSummary } from "@/lib/transaction-result";

export type Eip1193Provider = {
  request(args: { method: string; params?: unknown[] }): Promise<unknown>;
};

declare global {
  interface Window {
    ethereum?: Eip1193Provider;
  }
}

async function makeClient(account?: `0x${string}`, provider?: Eip1193Provider) {
  const [{ createClient }, { studionet }] = await Promise.all([
    import("genlayer-js"),
    import("genlayer-js/chains"),
  ]);
  if (!studionet.isStudio || studionet.id.toString(16) !== studioNetChainIdHex.slice(2) ||
      studionet.rpcUrls.default.http[0] !== studioNetRpcUrl) {
    throw new Error("The installed GenLayer SDK StudioNet preset does not match the workbench network.");
  }
  return createClient({
    chain: studionet,
    ...(account ? { account } : {}),
    ...(provider ? { provider } : {}),
  });
}

export type ConnectedWallet = {
  account: `0x${string}`;
  provider: Eip1193Provider;
  client: Awaited<ReturnType<typeof makeClient>>;
};

export const contractAddress = process.env.NEXT_PUBLIC_CONTRACT_ADDRESS?.trim() ?? "";
export const networkLabel = "StudioNet";

function requireAddress() {
  if (!/^0x[\da-fA-F]{40}$/.test(contractAddress)) {
    throw new Error("Set NEXT_PUBLIC_CONTRACT_ADDRESS after deployment before reading or writing the contract.");
  }
  return contractAddress as `0x${string}`;
}

function parseJson<T>(value: unknown): T {
  if (typeof value === "string") return JSON.parse(value) as T;
  if (value && typeof value === "object") return value as T;
  throw new Error("The contract returned an unexpected response.");
}

export async function readOnlyClient() {
  await ensureStudioNetRpcIdentity();
  return makeClient();
}

export async function readMethod<T>(functionName: string, args: Array<string | number | boolean> = []): Promise<T> {
  const [client, { TransactionHashVariant }] = await Promise.all([
    readOnlyClient(),
    import("genlayer-js/types"),
  ]);
  const result = await client.readContract({
    address: requireAddress(),
    functionName,
    args,
    transactionHashVariant: TransactionHashVariant.LATEST_FINAL,
  });
  return parseJson<T>(result);
}

export async function readWorkbench() {
  const [suite, scorecard, promotion, promotions, failures, examples] = await Promise.all([
    readMethod<ContractSuite>("get_suite"),
    readMethod<Scorecard>("get_scorecard"),
    readMethod<PromotionState>("get_promotion_state"),
    readMethod<PromotionDecision[]>("get_promotions"),
    readMethod<unknown[]>("get_failure_log"),
    readMethod<ActiveExample[]>("get_active_examples"),
  ]);
  return { suite, scorecard, promotion, promotions, failures, examples };
}

export async function connectWallet(): Promise<ConnectedWallet> {
  await ensureStudioNetRpcIdentity();
  const provider = window.ethereum;
  if (!provider) throw new Error("A compatible EIP-1193 wallet is required for contract writes.");
  const chainId = await provider.request({ method: "eth_chainId" });
  if (String(chainId).toLowerCase() !== studioNetChainIdHex) {
    throw new Error("Switch your wallet to GenLayer StudioNet (chain 61999), then connect again.");
  }
  const accounts = (await provider.request({ method: "eth_requestAccounts" })) as string[];
  if (!accounts?.[0]) throw new Error("Choose a wallet account to continue.");
  const client = await makeClient(accounts[0] as `0x${string}`, provider);
  return { account: accounts[0] as `0x${string}`, provider, client };
}

export async function submitWrite(
  wallet: ConnectedWallet,
  functionName: string,
  args: Array<string | number | boolean>,
  key: string,
  label: string,
  onSubmitted: (entry: TxJournalEntry) => void,
): Promise<TxJournalEntry> {
  await ensureStudioNetRpcIdentity();
  const activeChain = await wallet.provider.request({ method: "eth_chainId" });
  const activeAccounts = await wallet.provider.request({ method: "eth_accounts" }) as string[];
  if (String(activeChain).toLowerCase() !== studioNetChainIdHex) {
    throw new Error("Wallet network changed. Switch to GenLayer StudioNet before signing.");
  }
  if (!activeAccounts?.some((account) => account.toLowerCase() === wallet.account.toLowerCase())) {
    throw new Error("The connected owner account changed. Reconnect the wallet before signing.");
  }
  const write = { address: requireAddress(), functionName, args };
  const estimate = await wallet.client.estimateTransactionFeesForWrite(write);
  const hash = await wallet.client.writeContract({
    ...write,
    fees: { distribution: estimate.distribution, feeValue: estimate.feeValue },
  });
  const submitted: TxJournalEntry = {
    key,
    contractAddress: write.address,
    label,
    hash,
    state: "SUBMITTED",
    submittedAt: new Date().toISOString(),
  };
  onSubmitted(submitted);
  try {
    const { isSuccessful } = await import("genlayer-js");
    const receipt = await wallet.client.waitForFinalization({ hash: hash as TxJournalEntry["hash"] });
    const successful = isSuccessful(receipt) && consensusResultAllowsSuccess(receipt);
    const receiptFields = receipt as unknown as { statusName?: string; result_name?: string; resultName?: string; txExecutionResultName?: string };
    const settled: TxJournalEntry = {
      ...submitted,
      state: successful ? "FINALIZED_SUCCESS" : "FINALIZED_FAILURE",
      ...(successful ? {} : {
        failureKind: classifyEvaluationFailure(receipt),
        receiptStatus: receiptFields.statusName,
        consensusResult: receiptFields.result_name ?? receiptFields.resultName,
        executionResult: receiptFields.txExecutionResultName,
      }),
      error: successful ? undefined : transactionFailureSummary(receipt),
    };
    onSubmitted(settled);
    return settled;
  } catch (error) {
    const pending: TxJournalEntry = {
      ...submitted,
      state: "UNKNOWN",
      error: error instanceof Error ? error.message : "Finalization tracking is pending.",
    };
    onSubmitted(pending);
    throw Object.assign(new Error(pending.error), { hash, entry: pending });
  }
}

export async function resumeTransaction(
  entry: TxJournalEntry,
  onUpdated: (entry: TxJournalEntry) => void,
): Promise<TxJournalEntry> {
  const client = await readOnlyClient();
  const pending = { ...entry, state: "SUBMITTED" as const, error: undefined };
  onUpdated(pending);
  try {
    const [{ isSuccessful }] = await Promise.all([import("genlayer-js")]);
    const receipt = await client.waitForFinalization({ hash: entry.hash });
    const successful = isSuccessful(receipt) && consensusResultAllowsSuccess(receipt);
    const receiptFields = receipt as unknown as { statusName?: string; result_name?: string; resultName?: string; txExecutionResultName?: string };
    const settled: TxJournalEntry = {
      ...entry,
      state: successful ? "FINALIZED_SUCCESS" : "FINALIZED_FAILURE",
      ...(successful ? {} : {
        failureKind: classifyEvaluationFailure(receipt),
        receiptStatus: receiptFields.statusName,
        consensusResult: receiptFields.result_name ?? receiptFields.resultName,
        executionResult: receiptFields.txExecutionResultName,
      }),
      error: successful ? undefined : transactionFailureSummary(receipt),
    };
    onUpdated(settled);
    return settled;
  } catch (error) {
    const unknown: TxJournalEntry = {
      ...entry,
      state: "UNKNOWN",
      error: error instanceof Error ? error.message : "Finalization tracking is pending.",
    };
    onUpdated(unknown);
    throw error;
  }
}
