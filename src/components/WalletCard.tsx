"use client";

import { useState } from "react";
import {
  Wallet,
  Copy,
  RefreshCw,
  CheckCircle,
  AlertCircle,
  ExternalLink,
  Eye,
  EyeOff,
  Coins,
  KeyRound,
} from "lucide-react";

interface WalletData {
  address: string;
  mnemonic: string;
  balance?: number;
}

interface WalletCardProps {
  wallet: WalletData | null;
  balance: number | null;
  loading: boolean;
  onCreateWallet: () => void;
  onRefreshBalance: () => void;
  onImportWallet: (mnemonic: string) => Promise<void>;
}

export default function WalletCard({
  wallet,
  balance,
  loading,
  onCreateWallet,
  onRefreshBalance,
  onImportWallet,
}: WalletCardProps) {
  const [copied, setCopied] = useState(false);
  const [showMnemonic, setShowMnemonic] = useState(false);
  const [mode, setMode] = useState<"create" | "restore">("create");
  const [mnemonicInput, setMnemonicInput] = useState("");
  const [importError, setImportError] = useState("");

  const handleImport = async () => {
    setImportError("");
    const words = mnemonicInput.trim().split(/\s+/);
    if (words.length !== 25) {
      setImportError(`Expected 25 words, got ${words.length}. Check your mnemonic.`);
      return;
    }
    try {
      await onImportWallet(mnemonicInput.trim());
      setMnemonicInput("");
    } catch {
      setImportError("Invalid mnemonic. Please check and try again.");
    }
  };

  const copyAddress = async () => {
    if (!wallet?.address) return;
    await navigator.clipboard.writeText(wallet.address);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const shortAddress = wallet?.address
    ? `${wallet.address.slice(0, 8)}...${wallet.address.slice(-6)}`
    : "";

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 shadow-xl">
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center">
            <Wallet className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-white">Algorand Wallet</h2>
            <p className="text-xs text-gray-500">TestNet</p>
          </div>
        </div>
        {wallet && (
          <span className="flex items-center gap-1.5 text-xs text-emerald-400 bg-emerald-400/10 px-2.5 py-1 rounded-full border border-emerald-400/20">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            Active
          </span>
        )}
      </div>

      {!wallet ? (
        <div>
          <div className="flex gap-2 mb-4">
            <button
              onClick={() => setMode("create")}
              className={`flex-1 py-2 text-xs rounded-lg border transition-colors font-medium ${
                mode === "create"
                  ? "border-blue-500/50 bg-blue-500/10 text-blue-300"
                  : "border-gray-700 text-gray-400 hover:text-white"
              }`}
            >
              + Create New
            </button>
            <button
              onClick={() => setMode("restore")}
              className={`flex-1 py-2 text-xs rounded-lg border transition-colors font-medium ${
                mode === "restore"
                  ? "border-purple-500/50 bg-purple-500/10 text-purple-300"
                  : "border-gray-700 text-gray-400 hover:text-white"
              }`}
            >
              🔑 Restore Existing
            </button>
          </div>

          {mode === "create" ? (
            <div className="text-center py-6">
              <div className="w-14 h-14 rounded-2xl bg-gray-800 border border-gray-700 flex items-center justify-center mx-auto mb-3">
                <Wallet className="w-7 h-7 text-gray-500" />
              </div>
              <p className="text-gray-400 text-sm mb-4">
                Create your programmable money vault on Algorand
              </p>
              <button
                onClick={onCreateWallet}
                disabled={loading}
                className="w-full bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white font-semibold py-3 px-6 rounded-xl transition-all duration-200 shadow-lg shadow-blue-500/20 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Wallet className="w-4 h-4" />}
                {loading ? "Creating Wallet..." : "Create Wallet"}
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-gray-500">Paste your 25-word recovery phrase to restore your wallet and balance.</p>
              <textarea
                value={mnemonicInput}
                onChange={(e) => { setMnemonicInput(e.target.value); setImportError(""); }}
                placeholder="word1 word2 word3 ... word25"
                rows={4}
                className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-purple-500 font-mono resize-none"
              />
              {importError && (
                <p className="text-xs text-red-400 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                  {importError}
                </p>
              )}
              <button
                onClick={handleImport}
                disabled={loading || !mnemonicInput.trim()}
                className="w-full bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white font-semibold py-3 px-6 rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-sm"
              >
                {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
                {loading ? "Restoring..." : "Restore Wallet"}
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="bg-gray-800/60 rounded-xl p-4 border border-gray-700/50">
            <p className="text-xs text-gray-500 mb-2 uppercase tracking-wider">Address</p>
            <div className="flex items-center justify-between gap-2">
              <code className="text-sm text-blue-300 font-mono truncate">{shortAddress}</code>
              <div className="flex items-center gap-1.5 flex-shrink-0">
                <button
                  onClick={copyAddress}
                  className="p-1.5 text-gray-400 hover:text-white transition-colors rounded-lg hover:bg-gray-700"
                  title="Copy address"
                >
                  {copied ? (
                    <CheckCircle className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </button>
                <a
                  href={`https://testnet.algoexplorer.io/address/${wallet.address}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-1.5 text-gray-400 hover:text-white transition-colors rounded-lg hover:bg-gray-700"
                  title="View on explorer"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
              </div>
            </div>
          </div>

          <div className="bg-gray-800/60 rounded-xl p-4 border border-gray-700/50">
            <div className="flex items-center justify-between mb-1">
              <p className="text-xs text-gray-500 uppercase tracking-wider">Balance</p>
              <button
                onClick={onRefreshBalance}
                disabled={loading}
                className="p-1.5 text-gray-400 hover:text-white transition-colors rounded-lg hover:bg-gray-700 disabled:opacity-50"
                title="Refresh balance"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              </button>
            </div>
            <div className="flex items-end gap-2">
              <span className="text-2xl font-bold text-white">
                {balance !== null ? balance.toFixed(4) : "—"}
              </span>
              <span className="text-sm text-gray-400 mb-0.5">ALGO</span>
            </div>
            {balance === 0 && (
              <div className="mt-2 flex items-center gap-1.5 text-xs text-amber-400">
                <AlertCircle className="w-3.5 h-3.5" />
                <span>
                  Fund from{" "}
                  <a
                    href="https://testnet.algoexplorer.io/dispenser"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline hover:text-amber-300"
                  >
                    TestNet Dispenser
                  </a>
                </span>
              </div>
            )}
          </div>

          <div className="bg-amber-500/5 rounded-xl p-4 border border-amber-500/20">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 text-amber-400" />
                <p className="text-xs text-amber-400 font-medium uppercase tracking-wider">
                  Recovery Phrase
                </p>
              </div>
              <button
                onClick={() => setShowMnemonic(!showMnemonic)}
                className="p-1.5 text-gray-400 hover:text-white transition-colors rounded-lg hover:bg-gray-700/50"
              >
                {showMnemonic ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
            {showMnemonic ? (
              <p className="text-xs text-gray-300 font-mono leading-relaxed break-all">
                {wallet.mnemonic}
              </p>
            ) : (
              <p className="text-xs text-gray-500 italic">
                Click the eye icon to reveal. Keep this safe!
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="bg-gray-800/40 rounded-xl p-3 border border-gray-700/30 text-center">
              <Coins className="w-4 h-4 text-purple-400 mx-auto mb-1" />
              <p className="text-xs text-gray-500">Network</p>
              <p className="text-sm font-medium text-purple-300">TestNet</p>
            </div>
            <div className="bg-gray-800/40 rounded-xl p-3 border border-gray-700/30 text-center">
              <Zap className="w-4 h-4 text-blue-400 mx-auto mb-1" />
              <p className="text-xs text-gray-500">Settlement</p>
              <p className="text-sm font-medium text-blue-300">3.3 sec</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Zap({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
    </svg>
  );
}
