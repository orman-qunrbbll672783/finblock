"use client";

import { CheckCircle, Clock, AlertCircle, Zap, ExternalLink } from "lucide-react";

export type LogStatus = "triggered" | "signing" | "confirmed" | "failed" | "skipped";

export interface LogEntry {
  id: string;
  timestamp: Date;
  ruleName: string;
  actionType: string;
  actionDetail: string;
  txHash?: string;
  confirmedRound?: number;
  status: LogStatus;
  error?: string;
}

interface ActivityLogProps {
  entries: LogEntry[];
  onClear: () => void;
}

const STATUS_CONFIG: Record<LogStatus, { icon: React.ReactNode; color: string; label: string }> = {
  triggered: { icon: <Zap className="w-3.5 h-3.5" />,           color: "text-amber-400",  label: "Triggered" },
  signing:   { icon: <Clock className="w-3.5 h-3.5 animate-spin" />, color: "text-blue-400", label: "Awaiting signature" },
  confirmed: { icon: <CheckCircle className="w-3.5 h-3.5" />,   color: "text-emerald-400", label: "Confirmed" },
  failed:    { icon: <AlertCircle className="w-3.5 h-3.5" />,   color: "text-red-400",     label: "Failed" },
  skipped:   { icon: <Clock className="w-3.5 h-3.5" />,         color: "text-gray-500",    label: "Skipped (cooldown)" },
};

export default function ActivityLog({ entries, onClear }: ActivityLogProps) {
  return (
    <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden">
      <div className="px-5 py-3.5 border-b border-gray-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Zap className="w-4 h-4 text-amber-400" />
          <h2 className="text-sm font-semibold text-white">Rule Activity</h2>
          {entries.length > 0 && (
            <span className="text-xs bg-amber-400/20 text-amber-300 border border-amber-400/30 px-1.5 py-0.5 rounded-full">
              {entries.length}
            </span>
          )}
        </div>
        {entries.length > 0 && (
          <button
            onClick={onClear}
            className="text-xs text-gray-600 hover:text-gray-400 transition-colors"
          >
            Clear
          </button>
        )}
      </div>

      {entries.length === 0 ? (
        <div className="text-center py-8 px-4">
          <p className="text-gray-600 text-xs">
            No activity yet. Rules will log here when triggered.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-gray-800/60 max-h-64 overflow-y-auto">
          {entries.map((entry) => {
            const cfg = STATUS_CONFIG[entry.status];
            return (
              <div key={entry.id} className="px-4 py-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 mb-1">
                      <span className={cfg.color}>{cfg.icon}</span>
                      <span className="text-xs font-semibold text-white truncate">{entry.ruleName}</span>
                      <span className={`text-xs ${cfg.color} ml-auto flex-shrink-0`}>{cfg.label}</span>
                    </div>
                    <p className="text-xs text-gray-400 truncate">{entry.actionDetail}</p>
                    {entry.error && (
                      <p className="text-xs text-red-400 mt-0.5 truncate">{entry.error}</p>
                    )}
                    {entry.txHash && (
                      <div className="flex items-center gap-1 mt-1">
                        <span className="text-xs text-gray-600 font-mono">{entry.txHash.slice(0, 12)}…</span>
                        <a
                          href={`https://testnet.algoexplorer.io/tx/${entry.txHash}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-400 hover:text-blue-300"
                        >
                          <ExternalLink className="w-3 h-3" />
                        </a>
                        {entry.confirmedRound && (
                          <span className="text-xs text-gray-600">· round {entry.confirmedRound}</span>
                        )}
                      </div>
                    )}
                  </div>
                  <span className="text-xs text-gray-600 flex-shrink-0 mt-0.5">
                    {entry.timestamp.toLocaleTimeString()}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
