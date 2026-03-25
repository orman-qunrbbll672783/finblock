"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import dynamic from "next/dynamic";
import Header from "@/components/Header";
import TransactionHistory from "@/components/TransactionHistory";
import ActivityLog, { LogEntry, LogStatus } from "@/components/ActivityLog";
import RuleManager from "@/components/RuleManager";
import { AlgoTransaction } from "@/lib/algorandIndexer";
import { TriggeredAction, WalletSnapshot, Rule, describeAction } from "@/lib/ruleEngine";
import { submitEscrowPayment } from "@/lib/escrowTxn";
import { Activity, Zap } from "lucide-react";

const ConnectWallet    = dynamic(() => import("@/components/ConnectWallet"),    { ssr: false });
const VisualRuleBuilder = dynamic(() => import("@/components/VisualRuleBuilder"), { ssr: false });

const POLL_INTERVAL_MS = 10_000;

export default function Home() {
  const [address, setAddress]           = useState<string | null>(null);
  const [balanceAlgo, setBalanceAlgo]   = useState<number | null>(null);
  const [transactions, setTransactions] = useState<AlgoTransaction[]>([]);
  const [loadingWallet, setLoadingWallet] = useState(false);
  const [loadingTxns,   setLoadingTxns]   = useState(false);
  const [ruleList, setRuleList]           = useState<Rule[]>([]);
  const [logEntries, setLogEntries]       = useState<LogEntry[]>([]);
  const prevTxIdRef = useRef<string | null>(null);
  const pollRef     = useRef<ReturnType<typeof setInterval> | null>(null);
  const underfundedRef = useRef<Record<string, number>>({});

  const addLog = useCallback((entry: Omit<LogEntry, "id" | "timestamp">) => {
    setLogEntries((prev) => [
      { ...entry, id: `log_${Date.now()}_${Math.random().toString(36).slice(2,6)}`, timestamp: new Date() },
      ...prev,
    ].slice(0, 50));
  }, []);

  const updateLog = useCallback((id: string, patch: Partial<LogEntry>) => {
    setLogEntries((prev) => prev.map((e) => e.id === id ? { ...e, ...patch } : e));
  }, []);

  const executeTriggered = useCallback(
    async (triggered: TriggeredAction[], _fromAddress: string) => {
      for (const t of triggered) {
        const { type, params } = t.action;
        const fullRule = ruleList.find((r) => r.id === t.ruleId);

        if (type === "send_algo" || type === "move_to_savings") {
          const lastUnderfunded = underfundedRef.current[t.ruleId];
          if (lastUnderfunded && Date.now() - lastUnderfunded < 5 * 60_000) {
            console.log(`[Dashboard] Skipping ${t.ruleName} — escrow underfunded, will retry in ${Math.ceil((5 * 60_000 - (Date.now() - lastUnderfunded)) / 60_000)}m`);
            continue;
          }

          if (!params.toAddress || !params.amountAlgo || params.amountAlgo <= 0) {
            addLog({
              ruleName: t.ruleName, actionType: type,
              actionDetail: "Rule misconfigured — missing recipient address or amount. Edit and re-save the rule.",
              status: "failed",
              error: "toAddress or amountAlgo not set on this rule",
            });
            continue;
          }

          if (!fullRule?.escrowProgram) {
            addLog({
              ruleName: t.ruleName, actionType: type,
              actionDetail: "No escrow contract — delete and re-create this rule.",
              status: "failed",
              error: "Rule missing escrowProgram. Re-save it to generate a smart contract.",
            });
            continue;
          }

          const logId = `log_${Date.now()}_${Math.random().toString(36).slice(2,6)}`;
          setLogEntries((prev) => [{
            id: logId, timestamp: new Date(),
            ruleName: t.ruleName, actionType: type,
            actionDetail: `Auto-send ${params.amountAlgo} ALGO → ${params.toAddress!.slice(0,8)}… (escrow)`,
            status: "signing" as LogStatus,
          }, ...prev].slice(0, 50));

          try {
            const result = await submitEscrowPayment(
              fullRule.escrowProgram,
              params.toAddress!,
              params.amountAlgo,
              `FinBlock: ${t.ruleName}`
            );
            delete underfundedRef.current[t.ruleId];
            updateLog(logId, { status: "confirmed", txHash: result.txId, confirmedRound: result.confirmedRound });
          } catch (err) {
            const msg = err instanceof Error ? err.message : "Unknown error";
            if (msg.includes("underfunded")) {
              underfundedRef.current[t.ruleId] = Date.now();
            }
            updateLog(logId, { status: "failed", error: msg });
          }

        } else if (type === "pause_rules") {
          await fetch("/api/rules").then(r => r.json()).then(async (data) => {
            for (const rule of data.rules) {
              if (rule.enabled) {
                await fetch(`/api/rules/${rule.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ enabled: false }) });
              }
            }
          });
          setRuleList((prev) => prev.map((r) => ({ ...r, enabled: false })));
          addLog({ ruleName: t.ruleName, actionType: type, actionDetail: "All rules paused", status: "confirmed" });

        } else {
          addLog({
            ruleName: t.ruleName, actionType: type,
            actionDetail: describeAction(t.action),
            status: "triggered",
          });
        }
      }
    },
    [addLog, updateLog, ruleList]
  );

  const fetchWalletData = useCallback(
    async (addr: string, silent = false) => {
      if (!silent) setLoadingTxns(true);
      try {
        const res  = await fetch(`/api/wallet/transactions/${addr}`);
        const data = await res.json();
        if (!data.success) return;

        setBalanceAlgo(data.balanceAlgo);
        setTransactions(data.transactions);

        const latestTxId    = data.transactions[0]?.id ?? null;
        const hasNewIncoming =
          latestTxId !== null &&
          latestTxId !== prevTxIdRef.current &&
          data.transactions[0]?.direction === "in";
        prevTxIdRef.current = latestTxId;

        const snapshot: WalletSnapshot = {
          address: addr,
          balanceAlgo: data.balanceAlgo,
          outgoingLast24h: data.transactions.filter(
            (t: AlgoTransaction) => t.direction === "out" && t.roundTime * 1000 >= Date.now() - 86_400_000
          ).length,
          hasNewIncoming,
          currentDayOfMonth: new Date().getDate(),
        };

        const evalRes  = await fetch("/api/rules/evaluate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(snapshot),
        });
        const evalData = await evalRes.json();
        if (evalData.success && evalData.triggered.length > 0) {
          await executeTriggered(evalData.triggered, addr);
        }
      } catch (e) {
        console.error("[Dashboard] poll error:", e);
      } finally {
        if (!silent) setLoadingTxns(false);
      }
    },
    [executeTriggered]
  );

  const handleConnect = useCallback(async (addr: string) => {
    setAddress(addr);
    setLoadingWallet(true);
    await fetchWalletData(addr);
    setLoadingWallet(false);
  }, [fetchWalletData]);

  const handleDisconnect = useCallback(() => {
    setAddress(null);
    setBalanceAlgo(null);
    setTransactions([]);
    if (pollRef.current) clearInterval(pollRef.current);
  }, []);

  const handleRefresh = useCallback(() => {
    if (address) fetchWalletData(address);
  }, [address, fetchWalletData]);

  useEffect(() => {
    if (!address) return;
    if (pollRef.current) clearInterval(pollRef.current);
    pollRef.current = setInterval(() => fetchWalletData(address, true), POLL_INTERVAL_MS);
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [address, fetchWalletData]);

  const handleRuleSaved = useCallback((rule: Rule) => {
    setRuleList((prev) => [...prev, rule]);
  }, []);

  const outgoing24h = transactions.filter(
    (t) => t.direction === "out" && t.roundTime * 1000 >= Date.now() - 86_400_000
  ).length;

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      <Header />

      <main className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8">

        {/* Title bar */}
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Activity className="w-5 h-5 text-purple-400" />
            <div>
              <h1 className="text-xl font-bold text-white leading-tight">FinBlock</h1>
              <p className="text-xs text-gray-500">Algorand TestNet · automated wallet rules</p>
            </div>
          </div>
          {address && (
            <div className="flex items-center gap-2 text-xs bg-emerald-400/10 border border-emerald-400/20 text-emerald-400 px-3 py-1.5 rounded-full">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Live · evaluating every 10s
            </div>
          )}
        </div>

        {/* Top row: Wallet + Stats + Activity */}
        <div className="grid lg:grid-cols-4 gap-4 mb-6">

          {/* Wallet connect */}
          <div className="lg:col-span-1">
            <ConnectWallet
              onConnect={handleConnect}
              onDisconnect={handleDisconnect}
              address={address}
              balanceAlgo={balanceAlgo}
              loading={loadingWallet || loadingTxns}
              onRefresh={handleRefresh}
            />
          </div>

          {/* Live stats */}
          {address && (
            <div className="lg:col-span-1 bg-gray-900 border border-gray-800 rounded-2xl p-5">
              <p className="text-xs text-gray-500 uppercase tracking-wider mb-4 flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-amber-400" />
                Live Stats
              </p>
              <div className="space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-400">Balance</span>
                  <span className="text-white font-semibold">{balanceAlgo?.toFixed(4) ?? "—"} ALGO</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-400">Outgoing 24h</span>
                  <span className="text-white font-semibold">{outgoing24h}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-400">Active rules</span>
                  <span className="text-emerald-400 font-semibold">{ruleList.filter((r) => r.enabled).length}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-400">Network</span>
                  <span className="text-purple-400 font-semibold">TestNet</span>
                </div>
              </div>
            </div>
          )}

          {/* Activity log */}
          <div className={address ? "lg:col-span-2" : "lg:col-span-3"}>
            <ActivityLog
              entries={logEntries}
              onClear={() => setLogEntries([])}
            />
          </div>
        </div>

        {/* Visual rule builder — full width */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-base font-semibold text-white">Visual Rule Builder</h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Drag nodes from the palette · connect them · Save Rule to activate
              </p>
            </div>
          </div>
          <VisualRuleBuilder onRuleSaved={handleRuleSaved} />
        </div>

        {/* Bottom row: Rule list + Transaction history */}
        <div className="grid lg:grid-cols-5 gap-6">
          <div className="lg:col-span-2">
            <RuleManager connectedAddress={address} externalRules={ruleList} onRulesChange={setRuleList} />
          </div>
          <div className="lg:col-span-3">
            <TransactionHistory
              transactions={transactions}
              loading={loadingTxns}
              address={address}
              onRefresh={handleRefresh}
            />
          </div>
        </div>

      </main>

      <footer className="border-t border-gray-800 mt-16 py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <p className="text-gray-600 text-sm">
            FinBlock · Algorand TestNet · <span className="text-purple-400">real blockchain automation</span>
          </p>
        </div>
      </footer>
    </div>
  );
}
