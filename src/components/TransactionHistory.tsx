"use client";

import { ArrowUpRight, ArrowDownLeft, RefreshCw, ExternalLink } from "lucide-react";
import { AlgoTransaction } from "@/lib/algorandIndexer";

interface TransactionHistoryProps {
  transactions: AlgoTransaction[];
  loading: boolean;
  address: string | null;
  onRefresh: () => void;
}

function formatAlgo(microAlgo: number): string {
  return (microAlgo / 1_000_000).toFixed(4);
}

function formatTime(roundTime: number): string {
  if (!roundTime) return "—";
  const d = new Date(roundTime * 1000);
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" }) +
    " " + d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

function shortAddr(addr: string): string {
  if (!addr) return "—";
  return `${addr.slice(0, 6)}…${addr.slice(-5)}`;
}

export default function TransactionHistory({
  transactions,
  loading,
  address,
  onRefresh,
}: TransactionHistoryProps) {
  return (
    <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden">
      <div className="p-5 border-b border-gray-800 flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-white">Transaction History</h2>
          <p className="text-xs text-gray-500 mt-0.5">Live from Algorand TestNet</p>
        </div>
        <div className="flex items-center gap-2">
          {address && (
            <a
              href={`https://testnet.algoexplorer.io/address/${address}`}
              target="_blank"
              rel="noopener noreferrer"
              className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-colors"
              title="View on AlgoExplorer"
            >
              <ExternalLink className="w-4 h-4" />
            </a>
          )}
          <button
            onClick={onRefresh}
            disabled={loading}
            className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-colors disabled:opacity-40"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {loading && (
        <div className="flex items-center justify-center py-12">
          <RefreshCw className="w-5 h-5 animate-spin text-gray-500" />
          <span className="ml-2 text-sm text-gray-500">Fetching from blockchain...</span>
        </div>
      )}

      {!loading && !address && (
        <div className="text-center py-12 px-6">
          <p className="text-gray-500 text-sm">Connect your wallet to see transaction history.</p>
        </div>
      )}

      {!loading && address && transactions.length === 0 && (
        <div className="text-center py-12 px-6">
          <p className="text-gray-500 text-sm">No transactions found on TestNet.</p>
        </div>
      )}

      {!loading && transactions.length > 0 && (
        <div className="divide-y divide-gray-800/60">
          {transactions.map((tx) => {
            const isOut = tx.direction === "out";
            return (
              <div key={tx.id} className="flex items-center justify-between px-5 py-3.5 hover:bg-gray-800/30 transition-colors">
                <div className="flex items-center gap-3">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                      isOut
                        ? "bg-red-500/10 text-red-400"
                        : "bg-emerald-500/10 text-emerald-400"
                    }`}
                  >
                    {isOut ? (
                      <ArrowUpRight className="w-4 h-4" />
                    ) : (
                      <ArrowDownLeft className="w-4 h-4" />
                    )}
                  </div>
                  <div>
                    <p className="text-sm text-white font-medium">
                      {isOut ? "Sent to" : "Received from"}{" "}
                      <span className="font-mono text-gray-400">
                        {shortAddr(isOut ? tx.receiver : tx.sender)}
                      </span>
                    </p>
                    <p className="text-xs text-gray-500">{formatTime(tx.roundTime)}</p>
                  </div>
                </div>
                <div className="text-right flex-shrink-0 ml-4">
                  <p
                    className={`text-sm font-semibold ${
                      isOut ? "text-red-400" : "text-emerald-400"
                    }`}
                  >
                    {isOut ? "−" : "+"}{formatAlgo(tx.amount)} ALGO
                  </p>
                  <a
                    href={`https://testnet.algoexplorer.io/tx/${tx.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-gray-600 hover:text-gray-400 transition-colors"
                  >
                    {tx.id.slice(0, 8)}…
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
