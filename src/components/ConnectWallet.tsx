"use client";

import { useState, useEffect } from "react";
import { Wallet, LogOut, RefreshCw, ExternalLink, Copy, CheckCircle } from "lucide-react";
import { connectPeraWallet, disconnectPeraWallet, reconnectPeraWallet } from "@/lib/peraWallet";

interface ConnectWalletProps {
  onConnect: (address: string) => void;
  onDisconnect: () => void;
  address: string | null;
  balanceAlgo: number | null;
  loading: boolean;
  onRefresh: () => void;
}

export default function ConnectWallet({
  onConnect,
  onDisconnect,
  address,
  balanceAlgo,
  loading,
  onRefresh,
}: ConnectWalletProps) {
  const [connecting, setConnecting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    reconnectPeraWallet()
      .then((accounts) => {
        if (accounts.length > 0) onConnect(accounts[0]);
      })
      .catch(() => {});
  }, [onConnect]);

  const handleConnect = async () => {
    setConnecting(true);
    setError(null);
    try {
      const accounts = await connectPeraWallet();
      if (accounts.length > 0) onConnect(accounts[0]);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Connection failed";
      setError(msg.includes("closed") ? "Connection cancelled." : msg);
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    try {
      await disconnectPeraWallet();
    } catch {}
    onDisconnect();
  };

  const copyAddress = async () => {
    if (!address) return;
    await navigator.clipboard.writeText(address);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const short = (addr: string) => `${addr.slice(0, 6)}...${addr.slice(-5)}`;

  if (!address) {
    return (
      <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center">
            <Wallet className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-white">Connect Wallet</h2>
            <p className="text-xs text-gray-500">Algorand TestNet</p>
          </div>
        </div>
        <p className="text-sm text-gray-400 mb-5">
          Connect your Pera Wallet to monitor your balance, view transactions, and activate automation rules.
        </p>
        {error && (
          <p className="text-xs text-red-400 mb-3 bg-red-400/10 border border-red-400/20 rounded-lg px-3 py-2">
            {error}
          </p>
        )}
        <button
          onClick={handleConnect}
          disabled={connecting}
          className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white font-semibold py-3 rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {connecting ? (
            <RefreshCw className="w-4 h-4 animate-spin" />
          ) : (
            <Wallet className="w-4 h-4" />
          )}
          {connecting ? "Opening Pera Wallet..." : "Connect Pera Wallet"}
        </button>
        <p className="text-xs text-gray-600 text-center mt-3">
          Requires Pera Wallet app on mobile or browser extension
        </p>
      </div>
    );
  }

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center">
            <Wallet className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-white">Pera Wallet</h2>
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <p className="text-xs text-emerald-400">Connected · TestNet</p>
            </div>
          </div>
        </div>
        <button
          onClick={handleDisconnect}
          className="p-2 text-gray-500 hover:text-red-400 hover:bg-red-400/10 rounded-lg transition-colors"
          title="Disconnect"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>

      <div className="bg-gray-800/60 rounded-xl p-4 border border-gray-700/50 mb-3">
        <p className="text-xs text-gray-500 uppercase tracking-wider mb-2">Address</p>
        <div className="flex items-center justify-between gap-2">
          <code className="text-sm text-blue-300 font-mono">{short(address)}</code>
          <div className="flex items-center gap-1.5">
            <button
              onClick={copyAddress}
              className="p-1.5 text-gray-400 hover:text-white hover:bg-gray-700 rounded-lg transition-colors"
              title="Copy address"
            >
              {copied ? (
                <CheckCircle className="w-4 h-4 text-emerald-400" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
            </button>
            <a
              href={`https://testnet.algoexplorer.io/address/${address}`}
              target="_blank"
              rel="noopener noreferrer"
              className="p-1.5 text-gray-400 hover:text-white hover:bg-gray-700 rounded-lg transition-colors"
              title="View on explorer"
            >
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>
        </div>
      </div>

      <div className="bg-gray-800/60 rounded-xl p-4 border border-gray-700/50">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Balance</p>
            {loading ? (
              <div className="flex items-center gap-2">
                <RefreshCw className="w-4 h-4 animate-spin text-gray-500" />
                <span className="text-sm text-gray-500">Fetching...</span>
              </div>
            ) : (
              <p className="text-2xl font-bold text-white">
                {balanceAlgo !== null ? balanceAlgo.toFixed(4) : "—"}{" "}
                <span className="text-base font-normal text-gray-400">ALGO</span>
              </p>
            )}
          </div>
          <button
            onClick={onRefresh}
            disabled={loading}
            className="p-2 text-gray-400 hover:text-white hover:bg-gray-700 rounded-lg transition-colors disabled:opacity-40"
            title="Refresh balance"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>
    </div>
  );
}
