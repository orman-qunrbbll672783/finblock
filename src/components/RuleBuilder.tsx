"use client";

import { useCallback, useState } from "react";
import ReactFlow, {
  MiniMap,
  Controls,
  Background,
  useNodesState,
  useEdgesState,
  addEdge,
  Connection,
  Edge,
  BackgroundVariant,
  Node,
  NodeProps,
  Handle,
  Position,
} from "reactflow";
import "reactflow/dist/style.css";
import {
  Plus, Download, Trash2, Zap, Shield, Activity,
  Play, CheckCircle, XCircle, Loader2, ChevronDown, ChevronUp,
} from "lucide-react";

interface Condition {
  type: string;
  params?: Record<string, unknown>;
}
interface Action {
  type: string;
  params?: Record<string, unknown>;
}

const CONDITION_MAP: Record<string, Condition> = {
  "Time between 10PM–6AM": { type: "time_range", params: { start: 22, end: 6 } },
  "Amount > €50":          { type: "amount_gt",   params: { threshold: 50 } },
  "Amount > €500":         { type: "amount_gt",   params: { threshold: 500 } },
  "Merchant unknown":      { type: "merchant_unknown", params: { knownMerchants: [] } },
  "Category: gambling":    { type: "category_match", params: { categories: ["gambling", "betting"] } },
  "Always (never allow)":  { type: "always" },
};

const ACTION_MAP: Record<string, Action> = {
  "Block transaction":     { type: "block" },
  "Allow transaction":     { type: "allow" },
  "Send alert":            { type: "alert",          params: { recipient: "accountability_partner" } },
  "Save to investment":    { type: "save",            params: { amount: 50 } },
  "Query fraud DB (x402)": { type: "query_fraud_db", params: { threshold: 70 } },
  "Require 72hr cooldown": { type: "require_cooldown", params: { hours: 72 } },
};

function compileNodes(nodes: Node[]): { conditions: Condition[]; actions: Action[]; trigger: string } {
  const trigger = nodes.find((n) => n.type === "trigger")?.data.label ?? "Purchase attempt";
  const conditions = nodes
    .filter((n) => n.type === "condition")
    .map((n) => CONDITION_MAP[n.data.label] ?? { type: "always" });
  const actions = nodes
    .filter((n) => n.type === "action")
    .map((n) => ACTION_MAP[n.data.label] ?? { type: "allow" });
  return { trigger, conditions, actions };
}

const BLOCK_TYPES = [
  {
    type: "trigger",
    label: "WHEN",
    description: "Trigger condition",
    icon: "⚡",
    color: "from-blue-600 to-blue-700",
    border: "border-blue-500/40",
    bg: "bg-blue-500/10",
    text: "text-blue-300",
    options: ["Purchase attempt", "Transaction initiated", "Subscription charge", "Any transfer"],
  },
  {
    type: "condition",
    label: "CHECK",
    description: "Condition to evaluate",
    icon: "🔍",
    color: "from-purple-600 to-purple-700",
    border: "border-purple-500/40",
    bg: "bg-purple-500/10",
    text: "text-purple-300",
    options: [
      "Time between 10PM–6AM",
      "Amount > €50",
      "Amount > €500",
      "Merchant unknown",
      "Category: gambling",
      "Always (never allow)",
    ],
  },
  {
    type: "action",
    label: "THEN",
    description: "Action to execute",
    icon: "🎯",
    color: "from-emerald-600 to-emerald-700",
    border: "border-emerald-500/40",
    bg: "bg-emerald-500/10",
    text: "text-emerald-300",
    options: [
      "Block transaction",
      "Allow transaction",
      "Send alert",
      "Save to investment",
      "Query fraud DB (x402)",
      "Require 72hr cooldown",
    ],
  },
];

function TriggerNode({ data }: NodeProps) {
  return (
    <div className="bg-gray-900 border-2 border-blue-500/50 rounded-xl p-3 min-w-[180px] shadow-lg shadow-blue-500/10">
      <Handle type="source" position={Position.Bottom} className="!bg-blue-500" />
      <div className="flex items-center gap-2 mb-2">
        <span className="text-lg">⚡</span>
        <span className="text-xs font-bold text-blue-400 uppercase tracking-wider">WHEN</span>
      </div>
      <p className="text-sm text-white font-medium">{data.label}</p>
      <p className="text-xs text-gray-500 mt-1">Trigger</p>
    </div>
  );
}

function ConditionNode({ data }: NodeProps) {
  return (
    <div className="bg-gray-900 border-2 border-purple-500/50 rounded-xl p-3 min-w-[180px] shadow-lg shadow-purple-500/10">
      <Handle type="target" position={Position.Top} className="!bg-purple-500" />
      <Handle type="source" position={Position.Bottom} className="!bg-purple-500" />
      <div className="flex items-center gap-2 mb-2">
        <span className="text-lg">🔍</span>
        <span className="text-xs font-bold text-purple-400 uppercase tracking-wider">CHECK</span>
      </div>
      <p className="text-sm text-white font-medium">{data.label}</p>
      <p className="text-xs text-gray-500 mt-1">Condition</p>
    </div>
  );
}

function ActionNode({ data }: NodeProps) {
  return (
    <div className="bg-gray-900 border-2 border-emerald-500/50 rounded-xl p-3 min-w-[180px] shadow-lg shadow-emerald-500/10">
      <Handle type="target" position={Position.Top} className="!bg-emerald-500" />
      <div className="flex items-center gap-2 mb-2">
        <span className="text-lg">🎯</span>
        <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider">THEN</span>
      </div>
      <p className="text-sm text-white font-medium">{data.label}</p>
      <p className="text-xs text-gray-500 mt-1">Action</p>
    </div>
  );
}

const nodeTypes = {
  trigger: TriggerNode,
  condition: ConditionNode,
  action: ActionNode,
};

const EXAMPLE_RULES = [
  {
    name: "Stop Late-Night Impulse Buying",
    nodes: [
      {
        id: "t1",
        type: "trigger",
        position: { x: 200, y: 50 },
        data: { label: "Purchase attempt" },
      },
      {
        id: "c1",
        type: "condition",
        position: { x: 200, y: 175 },
        data: { label: "Time between 10PM–6AM" },
      },
      {
        id: "c2",
        type: "condition",
        position: { x: 400, y: 175 },
        data: { label: "Amount > €50" },
      },
      {
        id: "a1",
        type: "action",
        position: { x: 200, y: 300 },
        data: { label: "Block transaction" },
      },
      {
        id: "a2",
        type: "action",
        position: { x: 400, y: 300 },
        data: { label: "Save to investment" },
      },
    ],
    edges: [
      { id: "e1", source: "t1", target: "c1" },
      { id: "e2", source: "t1", target: "c2" },
      { id: "e3", source: "c1", target: "a1" },
      { id: "e4", source: "c2", target: "a2" },
    ],
  },
  {
    name: "Protect Me From Gambling",
    nodes: [
      {
        id: "t1",
        type: "trigger",
        position: { x: 200, y: 50 },
        data: { label: "Transaction initiated" },
      },
      {
        id: "c1",
        type: "condition",
        position: { x: 200, y: 175 },
        data: { label: "Category: gambling" },
      },
      {
        id: "a1",
        type: "action",
        position: { x: 100, y: 300 },
        data: { label: "Block transaction" },
      },
      {
        id: "a2",
        type: "action",
        position: { x: 300, y: 300 },
        data: { label: "Send alert" },
      },
      {
        id: "a3",
        type: "action",
        position: { x: 200, y: 420 },
        data: { label: "Require 72hr cooldown" },
      },
    ],
    edges: [
      { id: "e1", source: "t1", target: "c1" },
      { id: "e2", source: "c1", target: "a1" },
      { id: "e3", source: "c1", target: "a2" },
      { id: "e4", source: "a2", target: "a3" },
    ],
  },
  {
    name: "Detect Fraud Before Losing Money",
    nodes: [
      {
        id: "t1",
        type: "trigger",
        position: { x: 250, y: 50 },
        data: { label: "Purchase attempt" },
      },
      {
        id: "c1",
        type: "condition",
        position: { x: 100, y: 175 },
        data: { label: "Merchant unknown" },
      },
      {
        id: "c2",
        type: "condition",
        position: { x: 300, y: 175 },
        data: { label: "Amount > €500" },
      },
      {
        id: "a1",
        type: "action",
        position: { x: 100, y: 300 },
        data: { label: "Query fraud DB (x402)" },
      },
      {
        id: "a2",
        type: "action",
        position: { x: 300, y: 300 },
        data: { label: "Block transaction" },
      },
    ],
    edges: [
      { id: "e1", source: "t1", target: "c1" },
      { id: "e2", source: "t1", target: "c2" },
      { id: "e3", source: "c1", target: "a1" },
      { id: "e4", source: "a1", target: "a2" },
    ],
  },
];

let nodeCounter = 100;

interface SimResult {
  blocked: boolean;
  evaluationResults: Array<{
    ruleName: string;
    passed: boolean;
    blocked?: boolean;
    results: Array<{ action: string; message?: string; fraudScore?: number }>;
  }>;
}

export default function RuleBuilder() {
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [ruleName, setRuleName] = useState("My Custom Rule");
  const [exportStatus, setExportStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [savedRuleId, setSavedRuleId] = useState<string | null>(null);
  const [activeExample, setActiveExample] = useState<number | null>(null);

  const [showSim, setShowSim] = useState(false);
  const [simAmount, setSimAmount] = useState("100");
  const [simHour, setSimHour] = useState(new Date().getHours().toString());
  const [simMerchant, setSimMerchant] = useState("");
  const [simCategory, setSimCategory] = useState("general");
  const [simRunning, setSimRunning] = useState(false);
  const [simResult, setSimResult] = useState<SimResult | null>(null);

  const onConnect = useCallback(
    (params: Connection | Edge) => setEdges((eds) => addEdge(params, eds)),
    [setEdges]
  );

  const addNode = (type: string, label: string) => {
    nodeCounter++;
    const yPositions: Record<string, number> = { trigger: 50, condition: 175, action: 300 };
    const newNode: Node = {
      id: `node_${nodeCounter}`,
      type,
      position: { x: 80 + Math.random() * 200, y: yPositions[type] || 175 },
      data: { label },
    };
    setNodes((nds) => [...nds, newNode]);
  };

  const clearCanvas = () => {
    setNodes([]);
    setEdges([]);
    setActiveExample(null);
    setSavedRuleId(null);
    setSimResult(null);
  };

  const loadExample = (index: number) => {
    const example = EXAMPLE_RULES[index];
    setNodes(example.nodes as Node[]);
    setEdges(example.edges as Edge[]);
    setRuleName(example.name);
    setActiveExample(index);
    setSavedRuleId(null);
    setSimResult(null);
  };

  const exportRule = async () => {
    if (nodes.length === 0) return;
    setExportStatus("saving");
    const { trigger, conditions, actions } = compileNodes(nodes);
    const payload = { name: ruleName, trigger, conditions, actions, enabled: true };
    try {
      const res = await fetch("/api/rules/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.success) {
        setSavedRuleId(data.rule.id);
        setExportStatus("saved");
        console.log("[FinBlock] Rule saved to API:", data.rule);
        setTimeout(() => setExportStatus("idle"), 4000);
      } else {
        setExportStatus("error");
        setTimeout(() => setExportStatus("idle"), 3000);
      }
    } catch {
      setExportStatus("error");
      setTimeout(() => setExportStatus("idle"), 3000);
    }
  };

  const runSimulation = async () => {
    if (!savedRuleId) return;
    setSimRunning(true);
    setSimResult(null);
    const fakeDate = new Date();
    fakeDate.setHours(parseInt(simHour), 0, 0, 0);
    const transaction = {
      amount: parseFloat(simAmount) || 0,
      merchant: simMerchant || "unknown_merchant_xyz",
      category: simCategory,
      timestamp: fakeDate.getTime(),
    };
    try {
      const res = await fetch("/api/rules/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transaction, ruleId: savedRuleId }),
      });
      const data = await res.json();
      if (data.success) {
        setSimResult({ blocked: data.blocked, evaluationResults: data.evaluationResults });
      }
    } catch (e) {
      console.error("Simulation error:", e);
    } finally {
      setSimRunning(false);
    }
  };

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden shadow-xl">
      <div className="p-5 border-b border-gray-800">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-purple-500 to-pink-600 flex items-center justify-center">
              <Activity className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">Visual Rule Builder</h2>
              <p className="text-xs text-gray-500">Drag and connect blocks to build your AI rules</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={ruleName}
              onChange={(e) => setRuleName(e.target.value)}
              className="bg-gray-800 border border-gray-700 rounded-lg px-3 py-1.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 w-48"
              placeholder="Rule name"
            />
            <button
              onClick={clearCanvas}
              className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-colors"
              title="Clear canvas"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              onClick={exportRule}
              disabled={nodes.length === 0 || exportStatus === "saving"}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-all disabled:opacity-40 disabled:cursor-not-allowed ${
                exportStatus === "saved"
                  ? "bg-emerald-600 text-white"
                  : exportStatus === "error"
                  ? "bg-red-600 text-white"
                  : "bg-blue-600 hover:bg-blue-500 text-white"
              }`}
            >
              {exportStatus === "saving" ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : exportStatus === "saved" ? (
                <CheckCircle className="w-3.5 h-3.5" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              {exportStatus === "saving" ? "Saving..." : exportStatus === "saved" ? "Rule Saved!" : exportStatus === "error" ? "Error!" : "Save Rule"}
            </button>
          </div>
        </div>

        <div className="mt-4">
          <p className="text-xs text-gray-500 mb-2 uppercase tracking-wider">Load Example Rule</p>
          <div className="flex gap-2 flex-wrap">
            {EXAMPLE_RULES.map((ex, i) => (
              <button
                key={i}
                onClick={() => loadExample(i)}
                className={`text-xs px-3 py-1.5 rounded-lg border transition-all ${
                  activeExample === i
                    ? "bg-purple-600/20 border-purple-500/50 text-purple-300"
                    : "bg-gray-800 border-gray-700 text-gray-400 hover:text-white hover:border-gray-600"
                }`}
              >
                {ex.name}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex">
        <div className="w-52 border-r border-gray-800 p-4 flex-shrink-0">
          <p className="text-xs text-gray-500 uppercase tracking-wider mb-3">Block Palette</p>
          <div className="space-y-3">
            {BLOCK_TYPES.map((blockType) => (
              <div key={blockType.type}>
                <p className={`text-xs font-semibold mb-1.5 ${blockType.text}`}>
                  {blockType.label}
                </p>
                <div className="space-y-1.5">
                  {blockType.options.map((option) => (
                    <button
                      key={option}
                      onClick={() => addNode(blockType.type, option)}
                      className={`w-full text-left text-xs px-2.5 py-2 rounded-lg border transition-all hover:scale-[1.02] active:scale-[0.98] ${blockType.border} ${blockType.bg} text-gray-300 hover:text-white flex items-center gap-1.5`}
                    >
                      <Plus className="w-3 h-3 flex-shrink-0 opacity-60" />
                      <span className="truncate">{option}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex-1 h-[500px] bg-gray-950">
          {nodes.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center px-8">
              <div className="w-16 h-16 rounded-2xl bg-gray-800/50 border border-gray-700 flex items-center justify-center mb-4">
                <Shield className="w-8 h-8 text-gray-600" />
              </div>
              <p className="text-gray-400 font-medium mb-2">Start building your rule</p>
              <p className="text-gray-600 text-sm">
                Click blocks from the palette on the left, or load an example rule above.
                Connect blocks by dragging from one handle to another.
              </p>
            </div>
          ) : (
            <ReactFlow
              nodes={nodes}
              edges={edges}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              nodeTypes={nodeTypes}
              fitView
              className="bg-gray-950"
              defaultEdgeOptions={{
                style: { stroke: "#6B7280", strokeWidth: 2 },
                animated: true,
              }}
            >
              <MiniMap
                nodeColor={(node) => {
                  if (node.type === "trigger") return "#3B82F6";
                  if (node.type === "condition") return "#A855F7";
                  return "#10B981";
                }}
                className="!bg-gray-900 !border-gray-700"
              />
              <Controls className="!bg-gray-900 !border-gray-700 [&>button]:!bg-gray-800 [&>button]:!border-gray-700 [&>button]:!text-gray-400" />
              <Background
                variant={BackgroundVariant.Dots}
                gap={20}
                size={1}
                color="#374151"
              />
            </ReactFlow>
          )}
        </div>
      </div>

      <div className="px-5 py-3 border-t border-gray-800 bg-gray-900/50 flex items-center justify-between">
        <div className="flex items-center gap-4 text-xs text-gray-500">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-blue-500" />
            {nodes.filter((n) => n.type === "trigger").length} Trigger(s)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-purple-500" />
            {nodes.filter((n) => n.type === "condition").length} Condition(s)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            {nodes.filter((n) => n.type === "action").length} Action(s)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-gray-500" />
            {edges.length} Connection(s)
          </span>
        </div>
        <div className="flex items-center gap-2">
          {savedRuleId && (
            <button
              onClick={() => setShowSim((v) => !v)}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-purple-600/20 border border-purple-500/30 text-purple-300 hover:bg-purple-600/30 transition-colors"
            >
              <Play className="w-3 h-3" />
              Test Rule
              {showSim ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>
          )}
          <div className="flex items-center gap-1.5 text-xs text-gray-600">
            <Zap className="w-3 h-3" />
            Compiles to Algorand Smart Contract
          </div>
        </div>
      </div>

      {showSim && savedRuleId && (
        <div className="border-t border-gray-800 bg-gray-950/60 p-5">
          <p className="text-xs font-semibold text-purple-300 uppercase tracking-wider mb-4 flex items-center gap-2">
            <Play className="w-3.5 h-3.5" />
            Transaction Simulator — Rule: <span className="text-white normal-case">{ruleName}</span>
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
            <div>
              <label className="text-xs text-gray-500 block mb-1">Amount (€)</label>
              <input
                type="number"
                value={simAmount}
                onChange={(e) => setSimAmount(e.target.value)}
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-purple-500"
                placeholder="100"
              />
            </div>
            <div>
              <label className="text-xs text-gray-500 block mb-1">Hour (0–23)</label>
              <input
                type="number"
                min="0"
                max="23"
                value={simHour}
                onChange={(e) => setSimHour(e.target.value)}
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-purple-500"
              />
            </div>
            <div>
              <label className="text-xs text-gray-500 block mb-1">Merchant</label>
              <input
                type="text"
                value={simMerchant}
                onChange={(e) => setSimMerchant(e.target.value)}
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-purple-500"
                placeholder="e.g. Amazon"
              />
            </div>
            <div>
              <label className="text-xs text-gray-500 block mb-1">Category</label>
              <select
                value={simCategory}
                onChange={(e) => setSimCategory(e.target.value)}
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-purple-500"
              >
                <option value="general">General</option>
                <option value="gambling">Gambling</option>
                <option value="betting">Betting</option>
                <option value="food">Food</option>
                <option value="electronics">Electronics</option>
              </select>
            </div>
          </div>

          <button
            onClick={runSimulation}
            disabled={simRunning}
            className="flex items-center gap-2 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors mb-4"
          >
            {simRunning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
            {simRunning ? "Evaluating..." : "Run Simulation"}
          </button>

          {simResult && (
            <div className={`rounded-xl border p-4 ${
              simResult.blocked
                ? "bg-red-500/10 border-red-500/30"
                : "bg-emerald-500/10 border-emerald-500/30"
            }`}>
              <div className="flex items-center gap-3 mb-3">
                {simResult.blocked ? (
                  <XCircle className="w-6 h-6 text-red-400 flex-shrink-0" />
                ) : (
                  <CheckCircle className="w-6 h-6 text-emerald-400 flex-shrink-0" />
                )}
                <div>
                  <p className={`text-base font-bold ${
                    simResult.blocked ? "text-red-300" : "text-emerald-300"
                  }`}>
                    {simResult.blocked ? "🚫 TRANSACTION BLOCKED" : "✅ TRANSACTION ALLOWED"}
                  </p>
                  <p className="text-xs text-gray-400">
                    €{simAmount} at {simHour}:00 · Merchant: {simMerchant || "unknown"} · {simCategory}
                  </p>
                </div>
              </div>
              <div className="space-y-2">
                {simResult.evaluationResults.map((r, i) => (
                  <div key={i} className="text-xs bg-gray-900/60 rounded-lg p-3">
                    <p className="font-medium text-gray-300 mb-1">{r.ruleName}</p>
                    {r.results.map((res, j) => (
                      <div key={j} className="flex items-center gap-2 text-gray-500">
                        <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${
                          res.action === "block" || res.action === "fraud_blocked" || res.action === "cooldown"
                            ? "bg-red-400"
                            : res.action === "allow"
                            ? "bg-emerald-400"
                            : "bg-amber-400"
                        }`} />
                        <span>{res.message}</span>
                        {res.fraudScore !== undefined && (
                          <span className="ml-auto text-purple-400 font-mono">fraud score: {res.fraudScore}%</span>
                        )}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
