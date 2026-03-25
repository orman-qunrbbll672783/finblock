"use client";

import algosdk from "algosdk";

const ALGOD_URL = "https://testnet-api.algonode.cloud";
const MIN_BALANCE_MICROALGO = 100_000;

export interface EscrowTxnResult {
  txId: string;
  confirmedRound?: number;
}

export async function getEscrowBalance(escrowAddress: string): Promise<number> {
  try {
    const res = await fetch(`${ALGOD_URL}/v2/accounts/${escrowAddress}`, {
      headers: { "Content-Type": "application/json" },
    });
    if (!res.ok) return 0;
    const data = await res.json();
    return (data.amount as number) ?? 0;
  } catch {
    return 0;
  }
}

export async function submitEscrowPayment(
  escrowProgramBase64: string,
  toAddress: string,
  amountAlgo: number,
  note: string = ""
): Promise<EscrowTxnResult> {
  const algod = new algosdk.Algodv2("", ALGOD_URL, "");

  const programBytes = Uint8Array.from(Buffer.from(escrowProgramBase64, "base64"));
  const lsigAccount = new algosdk.LogicSigAccount(programBytes);
  const escrowAddress = lsigAccount.address().toString();

  console.log("[Escrow] === Debug Start ===");
  console.log("[Escrow] Escrow address:", escrowAddress);
  console.log("[Escrow] Receiver:", toAddress);
  console.log("[Escrow] Amount:", amountAlgo, "ALGO");

  const balanceMicro = await getEscrowBalance(escrowAddress);
  const balanceAlgo = balanceMicro / 1_000_000;
  console.log("[Escrow] Escrow balance:", balanceAlgo, "ALGO (", balanceMicro, "microAlgo )");

  const amountMicro = Math.round(amountAlgo * 1_000_000);
  const requiredMicro = amountMicro + MIN_BALANCE_MICROALGO + 1_000;

  if (balanceMicro < requiredMicro) {
    const needed = (requiredMicro / 1_000_000).toFixed(4);
    const msg = `Escrow underfunded: has ${balanceAlgo.toFixed(4)} ALGO, needs at least ${needed} ALGO (${amountAlgo} + 0.1 min balance + 0.001 fee). Fund the escrow first.`;
    console.warn("[Escrow]", msg);
    throw new Error(msg);
  }

  const suggestedParams = await algod.getTransactionParams().do();
  console.log("[Escrow] Suggested params — firstRound:", suggestedParams.firstValid, "lastRound:", suggestedParams.lastValid, "fee:", suggestedParams.fee, "genesisHash:", suggestedParams.genesisHash);

  const txn = algosdk.makePaymentTxnWithSuggestedParamsFromObject({
    sender: escrowAddress,
    receiver: toAddress,
    amount: amountMicro,
    note: new TextEncoder().encode(note),
    suggestedParams,
  });

  console.log("[Escrow] Tx sender:", txn.sender.toString(), "matches escrow:", txn.sender.toString() === escrowAddress);

  const signedTxn = algosdk.signLogicSigTransactionObject(txn, lsigAccount);
  const txId = signedTxn.txID;
  console.log("[Escrow] Signed txID:", txId);
  console.log("[Escrow] Submitting LogicSig tx — no user signature required");

  try {
    await algod.sendRawTransaction(signedTxn.blob).do();
  } catch (submitErr: unknown) {
    let detail = "Unknown submission error";
    if (submitErr && typeof submitErr === "object") {
      const e = submitErr as Record<string, unknown>;
      if (e.response && typeof e.response === "object") {
        const body = (e.response as Record<string, unknown>).body;
        if (body && typeof body === "object") {
          detail = (body as Record<string, unknown>).message as string ?? JSON.stringify(body);
        }
      } else if (e.message) {
        detail = e.message as string;
      }
    }
    console.error("[Escrow] Submit failed:", detail);
    throw new Error(`Escrow tx rejected: ${detail}`);
  }

  console.log("[Escrow] Tx submitted, waiting for confirmation...");
  const confirmation = await algosdk.waitForConfirmation(algod, txId, 8);
  const confirmedRound = confirmation.confirmedRound ? Number(confirmation.confirmedRound) : undefined;
  console.log("[Escrow] Confirmed at round:", confirmedRound);
  console.log("[Escrow] === Debug End ===");

  return { txId, confirmedRound };
}
