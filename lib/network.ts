export const studioNetChainId = 61999;
export const studioNetChainIdHex = "0xf22f";
export const studioNetRpcUrl = "https://studio.genlayer.com/api";
export const studioNetExplorerUrl = "https://explorer-studio.genlayer.com";

export const studioNetExplorerContractUrl = (address: string) => `${studioNetExplorerUrl}/address/${address}`;
export const studioNetExplorerTransactionUrl = (hash: string) => `${studioNetExplorerUrl}/tx/${hash}`;

async function readChainId(): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(studioNetRpcUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_chainId", params: [] }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error("StudioNet RPC rejected the network check.");
    const reply = await response.json() as { result?: unknown; error?: unknown };
    if (reply.error) throw new Error("StudioNet RPC rejected the network check.");
    return reply.result;
  } catch {
    throw new Error("Could not verify the official StudioNet RPC. Check connectivity and retry.");
  }
}

export async function verifyStudioNetRpc(chainIdReader = readChainId): Promise<void> {
  const chainId = await chainIdReader();
  if (typeof chainId !== "string" || chainId.toLowerCase() !== studioNetChainIdHex) {
    throw new Error("The RPC did not report StudioNet chain 61999.");
  }
}

let verifiedAt = 0;
let verificationInFlight: Promise<void> | null = null;

export async function ensureStudioNetRpcIdentity(): Promise<void> {
  if (Date.now() - verifiedAt < 60_000) return;
  if (verificationInFlight) return verificationInFlight;
  verificationInFlight = verifyStudioNetRpc()
    .then(() => { verifiedAt = Date.now(); })
    .finally(() => { verificationInFlight = null; });
  return verificationInFlight;
}
