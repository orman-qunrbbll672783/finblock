"use client";

import { useState, useEffect, useCallback, Dispatch, SetStateAction } from "react";
import { Trash2, Power, RefreshCw, Settings2, Clock, Zap, Copy, Check, Wallet, AlertCircle } from "lucide-react";
import { Rule, describeCondition, describeAction } from "@/lib/ruleEngine";
import { buildAndSubmitPayment } from "@/lib/algorandTxn";
import { getEscrowBalance } from "@/lib/escrowTxn";
import { forceReconnect } from "@/lib/peraWallet";

interface RuleManagerProps {
  connectedAddress: string | null;
  externalRules: Rule[];
  onRulesChange: Dispatch<SetStateAction<Rule[]>>;
}

export default function RuleManager({ connectedAddress, externalRules, onRulesChange }: RuleManagerProps) {
  const [loadingRules, setLoadingRules] = useState(false);
  const [fundingRule, setFundingRule]   = useState<string | null>(null);
  const [fundAmount, setFundAmount]     = useState("1");
  const [fundingState, setFundingState] = useState<Record<string, "idle" | "signing" | "done" | "error">>({});
  const [copiedId, setCopiedId]         = useState<string | null>(null);
  const [escrowBalances, setEscrowBalances] = useState<Record<string, number>>({});
  const [fundError, setFundError]       = useState<string | null>(null);
  const [reconnecting, setReconnecting] = useState(false);

  const fetchRules = useCallback(async () => {
    setLoadingRules(true);
    try {
      const res = await fetch("/api/rules");
      const data = await res.json();
      if (data.success) onRulesChange(data.rules);
    } catch {}
    setLoadingRules(false);
  }, [onRulesChange]);

  useEffect(() => { fetchRules(); }, [fetchRules]);

  const refreshEscrowBalances = useCallback(async () => {
    const scRules = externalRules.filter((r) => r.escrowAddress);
    if (scRules.length === 0) return;
    const entries: Record<string, number> = {};
    await Promise.all(
      scRules.map(async (r) => {
        const micro = await getEscrowBalance(r.escrowAddress!);
        entries[r.id] = micro / 1_000_000;
      })
    );
    setEscrowBalances((prev) => ({ ...prev, ...entries }));
  }, [externalRules]);

  useEffect(() => {
    refreshEscrowBalances();
    const iv = setInterval(refreshEscrowBalances, 15_000);
    return () => clearInterval(iv);
  }, [refreshEscrowBalances]);

  const deleteRule = async (id: string) => {
    await fetch(`/api/rules/${id}`, { method: "DELETE" });
    onRulesChange((prev) => prev.filter((r) => r.id !== id));
  };

  const toggleRule = async (id: string, enabled: boolean) => {
    await fetch(`/api/rules/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled }),
    });
    onRulesChange((prev) => prev.map((r) => (r.id === id ? { ...r, enabled } : r)));
  };

  const cooldownRemaining = (rule: Rule): string | null => {
    if (!rule.cooldownUntil || Date.now() >= rule.cooldownUntil) return null;
    const ms   = rule.cooldownUntil - Date.now();
    const mins = Math.ceil(ms / 60_000);
    return mins < 60 ? `${mins}m cooldown` : `${Math.ceil(mins / 60)}h cooldown`;
  };

  const copyAddress = (addr: string, id: string) => {
    navigator.clipboard.writeText(addr).then(() => {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    });
  };

  const fundEscrow = async (rule: Rule) => {
    if (!connectedAddress || !rule.escrowAddress) return;
    const amount = parseFloat(fundAmount);
    if (!amount || amount <= 0) return;

    setFundingState((p) => ({ ...p, [rule.id]: "signing" }));
    setFundError(null);
    try {
      await buildAndSubmitPayment(
        connectedAddress,
        rule.escrowAddress,
        amount,
        `FinBlock: fund escrow for ${rule.name}`
      );
      setFundingState((p) => ({ ...p, [rule.id]: "done" }));
      setFundingRule(null);
      setTimeout(refreshEscrowBalances, 4000);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      console.error("[RuleManager] Fund escrow failed:", msg);
      setFundError(msg);
      setFundingState((p) => ({ ...p, [rule.id]: "error" }));
    }
  };

  const handleReconnect = async () => {
    setReconnecting(true);
    try {
      const accounts = await forceReconnect();
      if (accounts.length > 0) {
        setFundError(null);
        console.log("[RuleManager] Reconnected:", accounts[0].slice(0,8));
      }
    } catch (err) {
      console.error("[RuleManager] Reconnect failed:", err);
    } finally {
      setReconnecting(false);
    }
  };

  const getAutomationStatus = (rule: Rule): { label: string; color: string } => {
    if (!rule.escrowAddress) return { label: "No contract", color: "text-gray-500" };
    if (!rule.enabled) return { label: "Paused", color: "text-gray-500" };
    const bal = escrowBalances[rule.id] ?? 0;
    const needed = (rule.action.params.amountAlgo ?? 0) + 0.101;
    if (bal < needed) return { label: "Needs funding", color: "text-amber-400" };
    return { label: "Active — autonomous", color: "text-emerald-400" };
  };

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden">
      <div className="p-5 border-b border-gray-800 flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-white">Active Rules</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            {externalRules.filter((r) => r.enabled).length} of {externalRules.length} enabled
            {connectedAddress ? " · evaluating every 10s" : ""}
          </p>
        </div>
        <button
          onClick={() => { fetchRules(); refreshEscrowBalances(); }}
          disabled={loadingRules}
          className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-colors"
        >
          <RefreshCw className={`w-4 h-4 ${loadingRules ? "animate-spin" : ""}`} />
        </button>
      </div>

      <div className="divide-y divide-gray-800">
        {loadingRules && (
          <div className="flex items-center justify-center py-10">
            <RefreshCw className="w-5 h-5 animate-spin text-gray-500" />
          </div>
        )}

        {!loadingRules && externalRules.length === 0 && (
          <div className="text-center py-10 px-6">
            <div className="w-12 h-12 rounded-xl bg-gray-800 border border-gray-700 flex items-center justify-center mx-auto mb-3">
              <Settings2 className="w-6 h-6 text-gray-600" />
            </div>
            <p className="text-gray-500 text-sm">No rules yet</p>
            <p className="text-gray-600 text-xs mt-1">Build one in the Visual Rule Builder above</p>
          </div>
        )}

        {externalRules.map((rule) => {
          const cooldown  = cooldownRemaining(rule);
          const isSC      = !!rule.escrowAddress;
          const fState    = fundingState[rule.id] ?? "idle";
          const showFund  = fundingRule === rule.id;
          const bal       = escrowBalances[rule.id];
          const status    = isSC ? getAutomationStatus(rule) : null;

          return (
            <div
              key={rule.id}
              className={`p-4 transition-colors ${!rule.enabled ? "opacity-50" : ""}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                    <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${
                      rule.enabled && !cooldown ? "bg-emerald-400 animate-pulse" :
                      cooldown ? "bg-amber-400" : "bg-gray-600"
                    }`} />
                    <p className="text-sm font-semibold text-white truncate">{rule.name}</p>

                    {isSC && (
                      <span className="text-xs bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 px-1.5 py-0.5 rounded-full flex-shrink-0 flex items-center gap-1">
                        <Zap className="w-3 h-3" /> Smart Contract
                      </span>
                    )}
                    {rule.triggerCount > 0 && (
                      <span className="text-xs bg-purple-500/20 text-purple-300 border border-purple-500/30 px-1.5 py-0.5 rounded-full flex-shrink-0">
                        ×{rule.triggerCount}
                      </span>
                    )}
                    {cooldown && (
                      <span className="text-xs bg-amber-500/20 text-amber-300 border border-amber-500/30 px-1.5 py-0.5 rounded-full flex-shrink-0 flex items-center gap-1">
                        <Clock className="w-3 h-3" />{cooldown}
                      </span>
                    )}
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-blue-400 font-bold w-5">IF</span>
                      <span className="text-gray-300 bg-gray-800/70 px-2 py-0.5 rounded-md truncate">
                        {describeCondition(rule.condition)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-emerald-400 font-bold w-5">→</span>
                      <span className="text-gray-300 bg-gray-800/70 px-2 py-0.5 rounded-md truncate">
                        {describeAction(rule.action)}
                      </span>
                    </div>
                  </div>

                  {rule.lastTriggered && (
                    <p className="text-xs text-gray-600 mt-1.5">
                      Last: {new Date(rule.lastTriggered).toLocaleString()}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-1 flex-shrink-0 mt-0.5">
                  <button
                    onClick={() => toggleRule(rule.id, !rule.enabled)}
                    className={`p-1.5 rounded-lg transition-colors ${
                      rule.enabled
                        ? "text-emerald-400 bg-emerald-400/10 hover:bg-emerald-400/20"
                        : "text-gray-500 bg-gray-800 hover:bg-gray-700"
                    }`}
                    title={rule.enabled ? "Disable" : "Enable"}
                  >
                    <Power className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => deleteRule(rule.id)}
                    className="p-1.5 text-gray-500 hover:text-red-400 hover:bg-red-400/10 rounded-lg transition-colors"
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {isSC && (
                <div className="mt-3 space-y-2">
                  <div className="flex items-center gap-2 bg-gray-800/60 border border-gray-700/60 rounded-lg px-3 py-2">
                    <Wallet className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                    <span className="text-xs font-mono text-gray-400 truncate flex-1">
                      {rule.escrowAddress!.slice(0, 12)}…{rule.escrowAddress!.slice(-6)}
                    </span>
                    <button
                      onClick={() => copyAddress(rule.escrowAddress!, rule.id)}
                      className="text-gray-500 hover:text-white transition-colors flex-shrink-0"
                      title="Copy escrow address"
                    >
                      {copiedId === rule.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>

                  <div className="flex items-center justify-between text-xs px-1">
                    <span className="text-gray-500">Escrow balance:</span>
                    <span className={`font-semibold ${bal != null && bal > 0 ? "text-emerald-400" : "text-red-400"}`}>
                      {bal != null ? `${bal.toFixed(4)} ALGO` : "loading…"}
                    </span>
                  </div>

                  {status && (
                    <div className="flex items-center gap-1.5 text-xs px-1">
                      {status.color === "text-emerald-400" ? (
                        <Zap className="w-3 h-3 text-emerald-400" />
                      ) : status.color === "text-amber-400" ? (
                        <AlertCircle className="w-3 h-3 text-amber-400" />
                      ) : (
                        <Power className="w-3 h-3 text-gray-500" />
                      )}
                      <span className={status.color}>{status.label}</span>
                    </div>
                  )}

                  {bal != null && bal > 0 && fState !== "signing" ? (
                    <div className="flex gap-2">
                      <button
                        onClick={() => { setFundingRule(rule.id); setFundAmount("1"); }}
                        disabled={!connectedAddress}
                        className="flex-1 text-xs py-1.5 px-3 rounded-lg border border-gray-700 text-gray-400 hover:text-white hover:border-gray-600 transition-colors disabled:opacity-40 flex items-center justify-center gap-1.5"
                      >
                        <Wallet className="w-3 h-3" />
                        Top Up Escrow
                      </button>
                    </div>
                  ) : null}

                  {(bal == null || bal === 0 || showFund) && (
                    <>
                      {!showFund ? (
                        <button
                          onClick={() => { setFundingRule(rule.id); setFundAmount("1"); }}
                          disabled={!connectedAddress}
                          className="w-full text-xs py-1.5 px-3 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20 transition-colors disabled:opacity-40 flex items-center justify-center gap-1.5"
                        >
                          <Zap className="w-3 h-3" />
                          Fund Smart Contract (one-time Pera signature)
                        </button>
                      ) : (
                        <div className="flex gap-2">
                          <input
                            type="number"
                            min="0.1"
                            step="0.1"
                            value={fundAmount}
                            onChange={(e) => setFundAmount(e.target.value)}
                            className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-2 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                            placeholder="ALGO amount"
                          />
                          <button
                            onClick={() => fundEscrow(rule)}
                            disabled={fState === "signing"}
                            className="px-3 py-1.5 text-xs rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold transition-colors flex items-center gap-1"
                          >
                            {fState === "signing" ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Zap className="w-3 h-3" />}
                            {fState === "signing" ? "Signing…" : "Fund"}
                          </button>
                          <button
                            onClick={() => setFundingRule(null)}
                            className="px-2 py-1.5 text-xs rounded-lg border border-gray-700 text-gray-400 hover:text-white transition-colors"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </>
                  )}

                  {fState === "done" && (
                    <p className="text-xs text-emerald-400 flex items-center gap-1.5">
                      <Check className="w-3.5 h-3.5" /> Funded successfully — balance updating…
                    </p>
                  )}
                  {fState === "error" && (
                    <div className="space-y-1.5">
                      <p className="text-xs text-red-400">
                        {fundError
                          ? fundError.length > 120 ? fundError.slice(0, 120) + "…" : fundError
                          : "Funding failed — check Pera and try again"}
                      </p>
                      {fundError && (fundError.includes("timed out") || fundError.includes("session") || fundError.includes("reconnect") || fundError.includes("disconnect")) && (
                        <button
                          onClick={handleReconnect}
                          disabled={reconnecting}
                          className="w-full text-xs py-1.5 px-3 rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20 transition-colors disabled:opacity-50 flex items-center justify-center gap-1.5"
                        >
                          {reconnecting ? <RefreshCw className="w-3 h-3 animate-spin" /> : <AlertCircle className="w-3 h-3" />}
                          {reconnecting ? "Reconnecting…" : "Reconnect Wallet & Retry"}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
