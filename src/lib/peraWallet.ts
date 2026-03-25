"use client";

import { PeraWalletConnect } from "@perawallet/connect";
import type algosdk from "algosdk";

export interface SignerTransaction {
  txn: algosdk.Transaction;
  signers?: string[];
}

const SIGN_TIMEOUT_MS = 120_000;

let peraWalletInstance: PeraWalletConnect | null = null;

export function getPeraWallet(): PeraWalletConnect {
  if (!peraWalletInstance) {
    peraWalletInstance = new PeraWalletConnect({
      shouldShowSignTxnToast: true,
    });
  }
  return peraWalletInstance;
}

export async function connectPeraWallet(): Promise<string[]> {
  const pera = getPeraWallet();
  const accounts = await pera.connect();
  console.log("[Pera] Fresh connect, accounts:", accounts);
  return accounts;
}

export async function reconnectPeraWallet(): Promise<string[]> {
  const pera = getPeraWallet();
  try {
    const accounts = await pera.reconnectSession();
    console.log("[Pera] Reconnected session, accounts:", accounts.length);
    return accounts;
  } catch {
    console.log("[Pera] Reconnect failed, no stored session");
    return [];
  }
}

export async function disconnectPeraWallet(): Promise<void> {
  const pera = getPeraWallet();
  try {
    await pera.disconnect();
  } catch {}
  peraWalletInstance = null;
  console.log("[Pera] Disconnected, instance reset");
}

export async function forceReconnect(): Promise<string[]> {
  console.log("[Pera] Force-reconnecting: destroying old instance, creating fresh connect");
  const pera = getPeraWallet();
  try { await pera.disconnect(); } catch {}
  peraWalletInstance = null;
  return connectPeraWallet();
}

export async function signTransactionWithPera(
  txnGroups: SignerTransaction[][]
): Promise<Uint8Array[]> {
  let pera = getPeraWallet();

  console.log("[Pera] signTransaction called, platform:", pera.platform, "isConnected:", pera.isConnected);

  // --- First attempt: try current session with a short timeout ---
  try {
    console.log("[Pera] Attempting signature with current session (15s timeout)...");
    const signedTxns = await Promise.race([
      pera.signTransaction(txnGroups),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("PERA_STALE_TIMEOUT")), 15_000)
      ),
    ]);
    console.log("[Pera] Signature received on first attempt");
    return signedTxns;
  } catch (firstErr) {
    const msg = firstErr instanceof Error ? firstErr.message : String(firstErr);

    // User explicitly cancelled — don't retry
    if (msg.includes("cancelled") || msg.includes("closed") || msg.includes("rejected") || msg.includes("CONNECT_MODAL")) {
      throw new Error("Transaction signing was cancelled.");
    }

    // If it's not our stale timeout, re-throw
    if (msg !== "PERA_STALE_TIMEOUT") {
      console.error("[Pera] Signing failed (not timeout):", msg);
      throw firstErr;
    }

    console.warn("[Pera] Session stale — Pera didn't respond in 15s. Forcing fresh connection...");
  }

  // --- Force fresh connection ---
  try { await pera.disconnect(); } catch {}
  peraWalletInstance = null;

  pera = getPeraWallet();
  console.log("[Pera] Opening fresh connection — scan QR code or approve in Pera app...");
  const accounts = await pera.connect();
  console.log("[Pera] Fresh connection established, accounts:", accounts.length);

  if (accounts.length === 0) {
    throw new Error("No accounts returned from Pera. Please try again.");
  }

  // --- Retry signing with fresh session ---
  console.log("[Pera] Retrying signature with fresh session...");
  const signedTxns = await Promise.race([
    pera.signTransaction(txnGroups),
    new Promise<never>((_, reject) =>
      setTimeout(
        () => reject(new Error("Pera signing timed out even after fresh connection. Please ensure Pera Wallet is open on your phone.")),
        SIGN_TIMEOUT_MS
      )
    ),
  ]);

  console.log("[Pera] Signature received on retry");
  return signedTxns;
}
