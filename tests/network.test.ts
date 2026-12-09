import assert from "node:assert/strict";
import test from "node:test";
import { studionet } from "genlayer-js/chains";
import {
  studioNetChainId,
  studioNetExplorerContractUrl,
  studioNetExplorerTransactionUrl,
  studioNetRpcUrl,
  verifyStudioNetRpc,
} from "@/lib/network";

test("the SDK uses the official stable StudioNet chain and RPC", () => {
  assert.equal(studionet.id, studioNetChainId);
  assert.equal(studionet.rpcUrls.default.http[0], studioNetRpcUrl);
  assert.equal(studionet.isStudio, true);
});

test("evidence links use the StudioNet GenLayer Explorer", () => {
  const address = "0x" + "1".repeat(40);
  const hash = "0x" + "2".repeat(64);
  assert.equal(studioNetExplorerContractUrl(address), "https://explorer-studio.genlayer.com/address/" + address);
  assert.equal(studioNetExplorerTransactionUrl(hash), "https://explorer-studio.genlayer.com/tx/" + hash);
});

test("StudioNet RPC preflight rejects other networks and malformed chain IDs", async () => {
  await verifyStudioNetRpc(async () => "0xf22f");
  await assert.rejects(verifyStudioNetRpc(async () => "0xf22d"), /StudioNet chain 61999/);
  await assert.rejects(verifyStudioNetRpc(async () => undefined), /StudioNet chain 61999/);
});
