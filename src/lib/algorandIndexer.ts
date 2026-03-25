const INDEXER_URL = "https://testnet-idx.algonode.cloud";
const ALGOD_URL = "https://testnet-api.algonode.cloud";

export interface AlgoTransaction {
  id: string;
  type: "pay" | "axfer" | "other";
  sender: string;
  receiver: string;
  amount: number;
  fee: number;
  confirmedRound: number;
  roundTime: number;
  note?: string;
  direction?: "in" | "out";
}

export interface WalletState {
  address: string;
  balanceMicroAlgo: number;
  balanceAlgo: number;
  recentTransactions: AlgoTransaction[];
  outgoingLast24h: number;
  lastUpdated: number;
}

export async function fetchBalance(address: string): Promise<number> {
  const res = await fetch(`${ALGOD_URL}/v2/accounts/${address}`, {
    headers: { "Content-Type": "application/json" },
  });
  if (!res.ok) throw new Error(`Failed to fetch balance: ${res.status}`);
  const data = await res.json();
  return data.amount as number;
}

export async function fetchTransactions(
  address: string,
  limit = 20
): Promise<AlgoTransaction[]> {
  const url = `${INDEXER_URL}/v2/accounts/${address}/transactions?limit=${limit}&order=desc`;
  const res = await fetch(url, { headers: { "Content-Type": "application/json" } });
  if (!res.ok) throw new Error(`Failed to fetch transactions: ${res.status}`);
  const data = await res.json();

  const txns: AlgoTransaction[] = (data.transactions ?? []).map(
    (t: Record<string, unknown>) => {
      const paymentTxn = t["payment-transaction"] as Record<string, unknown> | undefined;
      const receiver = (paymentTxn?.receiver as string) ?? "";
      const amount = (paymentTxn?.amount as number) ?? 0;
      const noteBase64 = t.note as string | undefined;
      let note: string | undefined;
      if (noteBase64) {
        try {
          note = atob(noteBase64);
        } catch {
          note = undefined;
        }
      }
      return {
        id: t.id as string,
        type: t["tx-type"] === "pay" ? "pay" : t["tx-type"] === "axfer" ? "axfer" : "other",
        sender: t.sender as string,
        receiver,
        amount,
        fee: (t.fee as number) ?? 0,
        confirmedRound: (t["confirmed-round"] as number) ?? 0,
        roundTime: (t["round-time"] as number) ?? 0,
        note,
        direction: (t.sender as string) === address ? "out" : "in",
      } satisfies AlgoTransaction;
    }
  );

  return txns;
}

export async function fetchWalletState(address: string): Promise<WalletState> {
  const [balanceMicroAlgo, recentTransactions] = await Promise.all([
    fetchBalance(address),
    fetchTransactions(address, 50),
  ]);

  const now = Date.now();
  const cutoff = now - 24 * 60 * 60 * 1000;
  const outgoingLast24h = recentTransactions.filter(
    (t) => t.direction === "out" && t.roundTime * 1000 >= cutoff
  ).length;

  return {
    address,
    balanceMicroAlgo,
    balanceAlgo: balanceMicroAlgo / 1_000_000,
    recentTransactions: recentTransactions.slice(0, 20),
    outgoingLast24h,
    lastUpdated: now,
  };
}

export function microAlgoToAlgo(microAlgo: number): number {
  return microAlgo / 1_000_000;
}

export function algoToMicroAlgo(algo: number): number {
  return Math.round(algo * 1_000_000);
}
