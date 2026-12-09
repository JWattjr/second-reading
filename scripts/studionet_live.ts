import { createRequire } from "node:module";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createAccount, createClient, isSuccessful } from "genlayer-js";
import { studionet } from "genlayer-js/chains";
import { TransactionHashVariant } from "genlayer-js/types";
import { studioNetChainId, studioNetChainIdHex, studioNetRpcUrl, verifyStudioNetRpc } from "../lib/network";
import { consensusResultAllowsSuccess, transactionFailureSummary } from "../lib/transaction-result";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUTPUT_DIR = join(ROOT, "proof", "studionet");
const JOURNAL_NAME = process.env.SECOND_READING_LIVE_JOURNAL ?? "live-proof-v1.json";
if (!/^[a-z0-9][a-z0-9._-]*\.json$/i.test(JOURNAL_NAME)) throw new Error("SECOND_READING_LIVE_JOURNAL must be a JSON filename inside proof/studionet.");
const JOURNAL_PATH = join(OUTPUT_DIR, JOURNAL_NAME);
const CLI_CONFIG_PATH = join(homedir(), ".genlayer", "genlayer-config.json");
const CLI_ENTRY_PATH = join(process.env.APPDATA ?? join(homedir(), "AppData", "Roaming"), "npm", "node_modules", "genlayer", "dist", "index.js");
const EXPECTED_NETWORK = "studionet";

type StoredReceipt = {
  statusName?: string;
  status_name?: string;
  txExecutionResultName?: string;
  resultName?: string;
  result_name?: string;
  data?: unknown;
  txDataDecoded?: unknown;
  [key: string]: unknown;
};
type TransactionHash = `0x${string}` & { length: 66 };

type LiveTransaction = {
  id: string;
  kind: "deployment" | "write";
  method: string;
  args: string[];
  hash?: TransactionHash;
  state: "PREPARING" | "SENDING" | "SUBMITTED" | "UNKNOWN" | "FINALIZED_SUCCESS" | "FINALIZED_FAILURE";
  submittedAt?: string;
  finalizedAt?: string;
  error?: string;
  receipt?: Record<string, unknown>;
};

type LiveJournal = {
  schema_version: 1;
  network: { alias: string; chain_id: number; rpc: string };
  signer_address: `0x${string}`;
  contract_address: `0x${string}` | null;
  deployment: LiveTransaction | null;
  transactions: LiveTransaction[];
  readbacks: Record<string, unknown>;
  fee_quotes: Array<Record<string, unknown>>;
};

function print(value: unknown) {
  console.log(JSON.stringify(value, (_key, item) => typeof item === "bigint" ? item.toString() : item, 2));
}

function requireTransactionHash(value: `0x${string}`): TransactionHash {
  if (!/^0x[\da-f]{64}$/i.test(value)) throw new Error("The SDK returned an invalid transaction hash; inspect the signer account before retrying.");
  return value as TransactionHash;
}

function saveJournal(journal: LiveJournal) {
  mkdirSync(OUTPUT_DIR, { recursive: true });
  const temp = `${JOURNAL_PATH}.tmp`;
  writeFileSync(temp, JSON.stringify(journal, (_key, item) => typeof item === "bigint" ? item.toString() : item, 2) + "\n", "utf8");
  renameSync(temp, JOURNAL_PATH);
}

function loadJournal(signerAddress: `0x${string}`): LiveJournal {
  if (!existsSync(JOURNAL_PATH)) {
    return {
      schema_version: 1,
      network: { alias: EXPECTED_NETWORK, chain_id: studioNetChainId, rpc: studioNetRpcUrl },
      signer_address: signerAddress,
      contract_address: null,
      deployment: null,
      transactions: [],
      readbacks: {},
      fee_quotes: [],
    };
  }
  const journal = JSON.parse(readFileSync(JOURNAL_PATH, "utf8")) as LiveJournal;
  if (journal.network.alias !== EXPECTED_NETWORK || journal.network.chain_id !== studioNetChainId || journal.network.rpc !== studioNetRpcUrl) {
    throw new Error("The saved live journal is not for stable GenLayer StudioNet. Refusing to continue.");
  }
  if (journal.signer_address.toLowerCase() !== signerAddress.toLowerCase()) {
    throw new Error("The active CLI signer differs from the signer recorded in the live journal. Refusing to mix accounts.");
  }
  return journal;
}

async function getSigner() {
  if (!existsSync(CLI_CONFIG_PATH)) throw new Error("GenLayer CLI config is missing. Configure the official studionet profile first.");
  if (!existsSync(CLI_ENTRY_PATH)) throw new Error("The installed GenLayer CLI entry was not found; the signer stays locked.");
  const config = JSON.parse(readFileSync(CLI_CONFIG_PATH, "utf8")) as { network?: string; activeAccount?: string };
  if (config.network !== EXPECTED_NETWORK) throw new Error("The active GenLayer CLI profile is not stable StudioNet. No transaction was sent.");
  const accountName = config.activeAccount;
  if (!accountName) throw new Error("The GenLayer CLI has no active account.");

  const keystorePath = join(homedir(), ".genlayer", "keystores", `${accountName}.json`);
  if (!existsSync(keystorePath)) throw new Error("The active CLI account keystore is missing.");
  const keystore = JSON.parse(readFileSync(keystorePath, "utf8")) as { address?: string };
  if (!keystore.address || !/^(?:0x)?[\da-f]{40}$/i.test(keystore.address)) throw new Error("The active CLI account has no valid address.");
  const expectedAddress = (keystore.address.startsWith("0x") ? keystore.address : `0x${keystore.address}`) as `0x${string}`;

  const cliRequire = createRequire(CLI_ENTRY_PATH);
  const keytar = cliRequire("keytar") as { getPassword(service: string, account: string): Promise<string | null> };
  const privateKey = await keytar.getPassword("genlayer-cli", `account:${accountName}`);
  if (!privateKey) throw new Error("The active CLI account is locked. Unlock it with the GenLayer CLI; no key was requested or exposed.");
  const account = createAccount(privateKey as `0x${string}`);
  if (account.address.toLowerCase() !== expectedAddress.toLowerCase()) throw new Error("The OS keychain signer does not match the active CLI account keystore.");
  return account;
}

async function setup() {
  if (!studionet.isStudio || studionet.id !== studioNetChainId || studionet.rpcUrls.default.http[0] !== studioNetRpcUrl) {
    throw new Error("The pinned SDK StudioNet definition does not match chain 61999 and the official RPC.");
  }
  await verifyStudioNetRpc();
  const account = await getSigner();
  const client = createClient({ chain: studionet, account });
  const rpcChainId = await client.request({ method: "eth_chainId" });
  if (String(rpcChainId).toLowerCase() !== studioNetChainIdHex) throw new Error("The SDK transport did not report StudioNet chain 61999.");
  const journal = loadJournal(account.address);
  return { client, account, journal };
}

function asArgs(raw?: string): string[] {
  if (!raw) return [];
  const args = JSON.parse(raw) as unknown;
  if (!Array.isArray(args) || !args.every((value) => typeof value === "string")) {
    throw new Error("Arguments must be a JSON array of strings, for example '[\"candidate\",\"case-id\"]'.");
  }
  return args;
}

function normalizedReceipt(receipt: unknown): Record<string, unknown> {
  const value = receipt as StoredReceipt;
  return {
    statusName: value?.statusName ?? value?.status_name ?? null,
    txExecutionResultName: value?.txExecutionResultName ?? null,
    consensusResult: value?.result_name ?? value?.resultName ?? null,
    data: value?.data ?? null,
    txDataDecoded: value?.txDataDecoded ?? null,
  };
}

function accountForContract(journal: LiveJournal) {
  if (!journal.contract_address) throw new Error("No verified StudioNet contract address is recorded yet.");
  return journal.contract_address;
}

function matchingTransaction(journal: LiveJournal, id: string) {
  if (journal.deployment?.id === id) return journal.deployment;
  return journal.transactions.find((item) => item.id === id);
}

async function settleTransaction(client: Awaited<ReturnType<typeof createClient>>, journal: LiveJournal, tx: LiveTransaction) {
  if (!tx.hash) throw new Error(`Transaction ${tx.id} has no saved hash. Its SENDING state is ambiguous; do not submit it again.`);
  tx.state = "SUBMITTED";
  tx.error = undefined;
  saveJournal(journal);
  try {
    const receipt = await client.waitForFinalization({ hash: tx.hash });
    const successful = isSuccessful(receipt) && consensusResultAllowsSuccess(receipt);
    tx.state = successful ? "FINALIZED_SUCCESS" : "FINALIZED_FAILURE";
    tx.finalizedAt = new Date().toISOString();
    tx.receipt = normalizedReceipt(receipt);
    if (!successful) tx.error = transactionFailureSummary(receipt);
    if (tx.kind === "deployment" && successful) {
      const data = receipt as unknown as StoredReceipt;
      const address = (data.data as { contract_address?: string } | undefined)?.contract_address
        ?? (data.txDataDecoded as { contractAddress?: string; contract_address?: string } | undefined)?.contractAddress
        ?? (data.txDataDecoded as { contract_address?: string } | undefined)?.contract_address;
      if (address && /^0x[\da-f]{40}$/i.test(address)) journal.contract_address = address as `0x${string}`;
      else tx.error = "Deployment finalized successfully, but the receipt did not expose a contract address. Resume or inspect this hash; do not redeploy.";
    }
    saveJournal(journal);
    print({ transaction_id: tx.id, hash: tx.hash, state: tx.state, receipt: tx.receipt, contract_address: journal.contract_address });
    if (tx.state !== "FINALIZED_SUCCESS") process.exitCode = 1;
  } catch (error) {
    tx.state = "UNKNOWN";
    tx.error = error instanceof Error ? error.message : "Finalization tracking is pending.";
    saveJournal(journal);
    print({ transaction_id: tx.id, hash: tx.hash, state: tx.state, error: tx.error, resume: `npm run studionet:live -- resume ${tx.id}` });
    process.exitCode = 1;
  }
}

async function run() {
  const [command, first, second] = process.argv.slice(2);
  if (!command || command === "--help" || command === "help") {
    console.log([
      "StudioNet-only, hash-first transaction runner (project SDK 2.2.0).",
      "  npm run studionet:live -- preflight",
      "  npm run studionet:live -- deploy",
      "  npm run studionet:live -- estimate <method> '[\"arg\"]'",
      "  npm run studionet:live -- write <step-id> <method> '[\"arg\"]'",
      "  npm run studionet:live -- read <method> '[\"arg\"]'",
      "  npm run studionet:live -- resume <step-id>",
    ].join("\n"));
    return;
  }

  const { client, account, journal } = await setup();
  if (command === "preflight") {
    const [balance, estimate] = await Promise.all([client.getBalance({ address: account.address }), client.estimateTransactionFees()]);
    journal.fee_quotes.push({ at: new Date().toISOString(), purpose: "default preflight", fee_value_wei: estimate.feeValue.toString(), distribution: estimate.distribution, policy: estimate.policy });
    saveJournal(journal);
    print({ network: journal.network, signer_address: account.address, balance_wei: balance.toString(), default_fee_value_wei: estimate.feeValue.toString(), distribution: estimate.distribution, policy: estimate.policy });
    return;
  }

  if (command === "deploy") {
    if (journal.contract_address || journal.deployment) throw new Error("A deployment is already recorded. Resume its hash or inspect it; never deploy a second copy by rerunning this command.");
    const sourcePath = join(ROOT, "contracts", "second_reading.py");
    const code = readFileSync(sourcePath, "utf8");
    const estimate = await client.estimateTransactionFees();
    const balance = await client.getBalance({ address: account.address });
    if (estimate.feeValue > balance) throw new Error("The current StudioNet balance is below the current deployment fee quote.");
    journal.fee_quotes.push({ at: new Date().toISOString(), purpose: "deployment", fee_value_wei: estimate.feeValue.toString(), distribution: estimate.distribution, policy: estimate.policy });
    journal.deployment = { id: `deploy-second-reading-${JOURNAL_NAME.replace(/\.json$/i, "")}`, kind: "deployment", method: "deployContract", args: [], state: "SENDING", submittedAt: new Date().toISOString() };
    saveJournal(journal);
    const hash = requireTransactionHash(await client.deployContract({ code, args: [], leaderOnly: false, fees: { distribution: estimate.distribution, feeValue: estimate.feeValue } }));
    journal.deployment.hash = hash;
    journal.deployment.state = "SUBMITTED";
    saveJournal(journal);
    console.log(`Saved StudioNet deployment hash ${hash} to ${JOURNAL_PATH}`);
    await settleTransaction(client, journal, journal.deployment);
    return;
  }

  if (command === "resume") {
    const tx = matchingTransaction(journal, first ?? "");
    if (!tx) throw new Error(`No saved transaction is recorded with id ${first ?? ""}.`);
    await settleTransaction(client, journal, tx);
    return;
  }

  if (command === "read") {
    const address = accountForContract(journal);
    const args = asArgs(second);
    const raw = await client.readContract({ address, functionName: first!, args, transactionHashVariant: TransactionHashVariant.LATEST_FINAL });
    let result: unknown = raw;
    if (typeof raw === "string") {
      try { result = JSON.parse(raw); } catch { result = raw; }
    }
    journal.readbacks[`${first}(${args.join(",")})`] = result;
    saveJournal(journal);
    print({ contract_address: address, method: first, args, result });
    return;
  }

  if (command === "estimate") {
    const address = accountForContract(journal);
    const args = asArgs(second);
    const estimate = await client.estimateTransactionFeesForWrite({ address, functionName: first!, args });
    const balance = await client.getBalance({ address: account.address });
    journal.fee_quotes.push({ at: new Date().toISOString(), purpose: `write ${first}`, fee_value_wei: estimate.feeValue.toString(), distribution: estimate.distribution, policy: estimate.policy });
    saveJournal(journal);
    print({ method: first, args, fee_value_wei: estimate.feeValue.toString(), balance_wei: balance.toString(), distribution: estimate.distribution, policy: estimate.policy });
    return;
  }

  if (command === "write") {
    const stepId = first;
    const method = second;
    if (!stepId || !/^[a-z0-9][a-z0-9._-]{0,79}$/i.test(stepId)) throw new Error("A unique, stable step ID is required.");
    if (!method) throw new Error("A contract write method is required.");
    const args = asArgs(process.argv[5]);
    const prior = matchingTransaction(journal, stepId);
    if (prior) {
      if (prior.state === "FINALIZED_SUCCESS") {
        print({ transaction_id: prior.id, hash: prior.hash, state: prior.state, note: "This step is already finalized; no transaction was sent." });
        return;
      }
      if (prior.state === "FINALIZED_FAILURE") throw new Error(`Step ${stepId} already finalized as a failure; preserve it and use the contract's explicit bounded recovery flow if appropriate.`);
      if (prior.hash) {
        await settleTransaction(client, journal, prior);
        return;
      }
      throw new Error(`Step ${stepId} is in ${prior.state} with no hash. Inspect account history before doing anything; automatic resubmission is blocked.`);
    }
    const address = accountForContract(journal);
    const estimate = await client.estimateTransactionFeesForWrite({ address, functionName: method, args });
    const balance = await client.getBalance({ address: account.address });
    if (estimate.feeValue > balance) throw new Error("The current StudioNet balance is below this write's current fee quote.");
    journal.fee_quotes.push({ at: new Date().toISOString(), purpose: `write ${stepId}`, fee_value_wei: estimate.feeValue.toString(), distribution: estimate.distribution, policy: estimate.policy });
    const tx: LiveTransaction = { id: stepId, kind: "write", method, args, state: "SENDING", submittedAt: new Date().toISOString() };
    journal.transactions.push(tx);
    saveJournal(journal);
    const hash = requireTransactionHash(await client.writeContract({
      address,
      functionName: method,
      args,
      fees: { distribution: estimate.distribution, feeValue: estimate.feeValue },
    }));
    tx.hash = hash;
    tx.state = "SUBMITTED";
    saveJournal(journal);
    console.log(`Saved StudioNet transaction hash ${hash} to ${JOURNAL_PATH}`);
    await settleTransaction(client, journal, tx);
    return;
  }

  throw new Error(`Unknown command: ${command}. Run npm run studionet:live -- --help.`);
}

run().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "StudioNet operation failed.");
  process.exitCode = 1;
});
