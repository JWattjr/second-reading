import { parseArgs } from "node:util";
import rules from "@/data/rules.json";
import suite from "@/data/suite.json";
import { contractAddress, readOnlyClient, readWorkbench } from "@/lib/chain";
import { studioNetExplorerContractUrl, studioNetExplorerTransactionUrl } from "@/lib/network";
import { localSourceDigests, sourceBindingsMatch } from "@/lib/source-bindings";
import type { Suite, TxJournalEntry } from "@/lib/types";

async function main() {
  const { values } = parseArgs({
    options: { help: { type: "boolean" }, receipt: { type: "string" } },
  });
  if (values.help) {
    console.log("npm run inspect:studionet [-- --receipt 0x…]\nSet NEXT_PUBLIC_CONTRACT_ADDRESS for a workbench readback.");
    return;
  }
  if (values.receipt && !/^0x[\da-f]{64}$/i.test(values.receipt)) {
    throw new Error("Supply a 32-byte transaction hash after --receipt.");
  }

  const client = await readOnlyClient();
  if (values.receipt) {
    const hash = values.receipt as TxJournalEntry["hash"];
    const receipt = await client.getTransaction({ hash });
    const consensusResult = (receipt as unknown as { result_name?: string; resultName?: string }).result_name
      ?? receipt.resultName
      ?? null;
    console.log(JSON.stringify({
      hash,
      explorer: studioNetExplorerTransactionUrl(hash),
      status: receipt.statusName,
      execution: receipt.txExecutionResultName,
      consensusResult,
      successful: receipt.txExecutionResultName === "FINISHED_WITH_RETURN" &&
        (consensusResult === null || consensusResult === "MAJORITY_AGREE"),
      recipient: receipt.recipient,
    }, null, 2));
    return;
  }
  if (!contractAddress) {
    console.log("StudioNet RPC preflight passed. Set the deployed contract address to read the workbench.");
    return;
  }

  const localSuite = suite as Suite;
  const data = await readWorkbench();
  const digests = await localSourceDigests(localSuite, rules);
  if (!sourceBindingsMatch(data.suite, data.scorecard, digests, localSuite)) {
    throw new Error("The deployed suite or rule bindings differ from the frozen local sources.");
  }
  console.log(JSON.stringify({
    network: "StudioNet",
    contractAddress,
    explorerContract: studioNetExplorerContractUrl(contractAddress),
    sourceBindingsMatch: true,
    ...data,
  }, null, 2));
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "StudioNet inspection failed.");
  process.exitCode = 1;
});
