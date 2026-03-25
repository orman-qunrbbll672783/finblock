"use client";

import algosdk from "algosdk";
import { signTransactionWithPera, SignerTransaction } from "@/lib/peraWallet";

const ALGOD_URL = "https://testnet-api.algonode.cloud";

function getAlgodClient() {
  return new algosdk.Algodv2("", ALGOD_URL, "");
}

export interface TxnResult {
  txId: string;
  confirmedRound?: number;
}

export async function buildAndSubmitPayment(
  fromAddress: string,
  toAddress: string,
  amountAlgo: number,
  note: string = ""
): Promise<TxnResult> {
  console.log("[TxnExecutor] Building payment:", amountAlgo, "ALGO from", fromAddress.slice(0,8), "→", toAddress.slice(0,8));

  const client = getAlgodClient();
  const suggestedParams = await client.getTransactionParams().do();

  const txn = algosdk.makePaymentTxnWithSuggestedParamsFromObject({
    sender: fromAddress,
    receiver: toAddress,
    amount: Math.round(amountAlgo * 1_000_000),
    note: new TextEncoder().encode(note),
    suggestedParams,
  });

  const signerTxn: SignerTransaction = { txn, signers: [fromAddress] };

  console.log("[TxnExecutor] Requesting Pera Wallet signature...");
  let signedTxns: Uint8Array[];
  try {
    signedTxns = await signTransactionWithPera([[signerTxn]]);
  } catch (signErr) {
    const msg = signErr instanceof Error ? signErr.message : String(signErr);
    console.error("[TxnExecutor] Pera signing failed:", msg);
    throw new Error(`Wallet signing failed: ${msg}`);
  }

  console.log("[TxnExecutor] Signed, submitting to network...");
  const response = await client.sendRawTransaction(signedTxns).do();
  const txId = response.txid as string;
  console.log("[TxnExecutor] Submitted txID:", txId);

  const confirmation = await algosdk.waitForConfirmation(client, txId, 8);
  return {
    txId,
    confirmedRound: confirmation.confirmedRound ? Number(confirmation.confirmedRound) : undefined,
  };
}
