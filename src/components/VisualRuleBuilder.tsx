"use client";

import { useCallback, useRef, useState } from "react";
import ReactFlow, {
  Node, Edge, Connection, addEdge,
  useNodesState, useEdgesState,
  Background, BackgroundVariant, Controls,
  Handle, Position, NodeProps, ReactFlowInstance,
} from "reactflow";
import "reactflow/dist/style.css";
import { Save, Trash2, RefreshCw, Info, AlertCircle } from "lucide-react";
import type { ConditionType, ActionType, Rule } from "@/lib/ruleEngine";

/* ──────────────────────────────────────────────
   Node data types
────────────────────────────────────────────── */
export interface FlowNodeData {
  nodeType: string;
  label: string;
  value?: string;
  address?: string;
  message?: string;
  onChangeValue?: (v: string) => void;
  onChangeAddress?: (v: string) => void;
  onChangeMessage?: (v: string) => void;
}

/* ──────────────────────────────────────────────
   Palette definition
────────────────────────────────────────────── */
const PALETTE = [
  {
    category: "Condition",
    color: "blue",
    nodes: [
      { type: "trigger", nodeType: "wallet_balance",  label: "Wallet Balance" },
      { type: "trigger", nodeType: "incoming_tx",     label: "Incoming Transaction" },
      { type: "trigger", nodeType: "outgoing_count",  label: "Outgoing Count (24h)" },
      { type: "trigger", nodeType: "date_trigger",    label: "Day of Month" },
    ],
  },
  {
    category: "Logic / Operator",
    color: "amber",
    nodes: [
      { type: "operator", nodeType: "op_gt",  label: "Greater Than" },
      { type: "operator", nodeType: "op_lt",  label: "Less Than" },
      { type: "operator", nodeType: "op_gte", label: "≥ Greater or Equal" },
      { type: "operator", nodeType: "op_eq",  label: "Equals" },
      { type: "logic",    nodeType: "logic_and", label: "AND" },
      { type: "logic",    nodeType: "logic_or",  label: "OR" },
    ],
  },
  {
    category: "Action",
    color: "emerald",
    nodes: [
      { type: "action", nodeType: "action_send",    label: "Send ALGO" },
      { type: "action", nodeType: "action_save",    label: "Move to Savings" },
      { type: "action", nodeType: "action_notify",  label: "Notify" },
      { type: "action", nodeType: "action_pause",   label: "Pause All Rules" },
    ],
  },
];

const NODE_COLORS: Record<string, string> = {
  trigger:  "border-blue-500/60 bg-blue-500/10",
  operator: "border-amber-500/60 bg-amber-500/10",
  logic:    "border-yellow-500/60 bg-yellow-500/10",
  action:   "border-emerald-500/60 bg-emerald-500/10",
};
const LABEL_COLORS: Record<string, string> = {
  trigger:  "text-blue-300",
  operator: "text-amber-300",
  logic:    "text-yellow-300",
  action:   "text-emerald-300",
};

/* ──────────────────────────────────────────────
   Custom Node Component
────────────────────────────────────────────── */
function RuleNode({ data }: NodeProps<FlowNodeData>) {
  const familyOf: Record<string, string> = {
    wallet_balance: "trigger", incoming_tx: "trigger",
    outgoing_count: "trigger", date_trigger: "trigger",
    op_gt: "operator", op_lt: "operator", op_gte: "operator", op_eq: "operator",
    logic_and: "logic", logic_or: "logic",
    action_send: "action", action_save: "action",
    action_notify: "action", action_pause: "action",
  };
  const family = familyOf[data.nodeType] ?? "trigger";
  const borderBg = NODE_COLORS[family];
  const labelColor = LABEL_COLORS[family];

  const needsValue   = ["op_gt","op_lt","op_gte","op_eq"].includes(data.nodeType);
  const needsAmount  = ["action_send","action_save"].includes(data.nodeType);
  const needsAddress = ["action_send","action_save"].includes(data.nodeType);
  const needsMessage = data.nodeType === "action_notify";
  const isAction     = family === "action";
  const isLogic      = family === "logic";

  return (
    <div className={`rounded-xl border px-3 py-2.5 min-w-[160px] shadow-lg ${borderBg} bg-gray-900`}>
      {!isAction && (
        <Handle type="source" position={Position.Right}
          className="!w-3 !h-3 !bg-gray-500 !border-gray-400" />
      )}
      {(isAction || isLogic || needsValue) && (
        <Handle type="target" position={Position.Left}
          className="!w-3 !h-3 !bg-gray-500 !border-gray-400" />
      )}

      <p className={`text-xs font-bold uppercase tracking-wider mb-1.5 ${labelColor}`}>
        {family}
      </p>
      <p className="text-sm font-semibold text-white mb-2">{data.label}</p>

      {needsValue && (
        <input
          type="number"
          value={data.value ?? ""}
          onChange={(e) => data.onChangeValue?.(e.target.value)}
          placeholder="Value"
          className="nodrag w-full bg-gray-800 border border-gray-700 rounded-lg px-2 py-1 text-xs text-white placeholder-gray-600 focus:outline-none focus:border-amber-500"
        />
      )}
      {needsAmount && (
        <input
          type="number"
          min="0.001" step="0.001"
          value={data.value ?? ""}
          onChange={(e) => data.onChangeValue?.(e.target.value)}
          placeholder="Amount (ALGO)"
          className="nodrag w-full bg-gray-800 border border-gray-700 rounded-lg px-2 py-1 text-xs text-white placeholder-gray-600 focus:outline-none focus:border-emerald-500 mb-1.5"
        />
      )}
      {needsAddress && (
        <input
          type="text"
          value={data.address ?? ""}
          onChange={(e) => data.onChangeAddress?.(e.target.value)}
          placeholder="Recipient address"
          className="nodrag w-full bg-gray-800 border border-gray-700 rounded-lg px-2 py-1 text-xs text-white font-mono placeholder-gray-600 focus:outline-none focus:border-emerald-500"
        />
      )}
      {needsMessage && (
        <input
          type="text"
          value={data.message ?? ""}
          onChange={(e) => data.onChangeMessage?.(e.target.value)}
          placeholder="Message"
          className="nodrag w-full bg-gray-800 border border-gray-700 rounded-lg px-2 py-1 text-xs text-white placeholder-gray-600 focus:outline-none focus:border-emerald-500"
        />
      )}
    </div>
  );
}

const NODE_TYPES = { ruleNode: RuleNode };

/* ──────────────────────────────────────────────
   Graph → Rule Compiler
────────────────────────────────────────────── */
function compileGraph(
  nodes: Node<FlowNodeData>[],
  edges: Edge[]
): { condition: { type: ConditionType; params: Record<string, unknown> }; action: { type: ActionType; params: Record<string, unknown> } } | null {
  const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));

  const getParents = (nodeId: string) =>
    edges.filter((e) => e.target === nodeId).map((e) => byId[e.source]).filter(Boolean);

  const actionNodes = nodes.filter((n) =>
    ["action_send","action_save","action_notify","action_pause"].includes(n.data.nodeType)
  );
  if (actionNodes.length === 0) return null;

  const actionNode = actionNodes[0];
  const actionParents = getParents(actionNode.id);
  if (actionParents.length === 0) return null;

  const midNode = actionParents[0];
  const isOperator = ["op_gt","op_lt","op_gte","op_eq"].includes(midNode.data.nodeType);
  const isLogic    = ["logic_and","logic_or"].includes(midNode.data.nodeType);

  let triggerNode: Node<FlowNodeData> | null = null;
  let operatorNode: Node<FlowNodeData> | null = null;

  if (isOperator) {
    operatorNode = midNode;
    const triggerParents = getParents(midNode.id);
    if (triggerParents.length === 0) return null;
    triggerNode = triggerParents[0];
  } else if (isLogic) {
    const logicParents = getParents(midNode.id);
    if (logicParents.length === 0) return null;
    triggerNode = logicParents[0];
  } else {
    triggerNode = midNode;
  }

  if (!triggerNode) return null;

  const opType    = operatorNode?.data.nodeType ?? "";
  const opValue   = parseFloat(operatorNode?.data.value ?? "0") || 0;
  const trigType  = triggerNode.data.nodeType;

  let conditionType: ConditionType | null = null;
  const conditionParams: Record<string, unknown> = {};

  if (trigType === "wallet_balance") {
    if (opType === "op_gt" || opType === "op_gte") {
      conditionType = "balance_above";
      conditionParams.thresholdAlgo = opValue;
    } else if (opType === "op_lt") {
      conditionType = "balance_below";
      conditionParams.thresholdAlgo = opValue;
    } else {
      conditionType = "balance_above";
      conditionParams.thresholdAlgo = opValue;
    }
  } else if (trigType === "incoming_tx") {
    conditionType = "incoming_tx";
  } else if (trigType === "outgoing_count") {
    conditionType = "outgoing_count_24h";
    conditionParams.count = Math.round(opValue) || 1;
  } else if (trigType === "date_trigger") {
    conditionType = "scheduled_date";
    conditionParams.dayOfMonth = Math.round(opValue) || 1;
  } else if (trigType === "any_outgoing") {
    conditionType = "any_outgoing";
  }

  if (!conditionType) return null;

  let actionType: ActionType | null = null;
  const actionParams: Record<string, unknown> = {};

  switch (actionNode.data.nodeType) {
    case "action_send":
      actionType = "send_algo";
      actionParams.amountAlgo = parseFloat(actionNode.data.value ?? "0") || 0;
      actionParams.toAddress  = actionNode.data.address ?? "";
      break;
    case "action_save":
      actionType = "move_to_savings";
      actionParams.amountAlgo = parseFloat(actionNode.data.value ?? "0") || 0;
      actionParams.toAddress  = actionNode.data.address ?? "";
      break;
    case "action_notify":
      actionType = "notify";
      actionParams.message = actionNode.data.message ?? "Rule triggered";
      break;
    case "action_pause":
      actionType = "pause_rules";
      break;
  }

  if (!actionType) return null;

  return {
    condition: { type: conditionType, params: conditionParams },
    action:    { type: actionType,    params: actionParams },
  };
}

/* ──────────────────────────────────────────────
   Example flows
────────────────────────────────────────────── */
const EXAMPLES = [
  {
    label: "Savings Rule",
    description: "Balance > 0.7 → Send 0.2 ALGO",
    nodes: [
      { id: "t1", type:"ruleNode", position:{x:40, y:120},  data:{nodeType:"wallet_balance", label:"Wallet Balance"} },
      { id: "o1", type:"ruleNode", position:{x:260,y:120},  data:{nodeType:"op_gt",          label:"Greater Than", value:"0.7"} },
      { id: "a1", type:"ruleNode", position:{x:490,y:120},  data:{nodeType:"action_send",    label:"Send ALGO",   value:"0.2", address:""} },
    ],
    edges: [
      { id:"e1", source:"t1", target:"o1" },
      { id:"e2", source:"o1", target:"a1" },
    ],
  },
  {
    label: "Emergency Reserve",
    description: "Balance < 1 ALGO → Notify",
    nodes: [
      { id: "t1", type:"ruleNode", position:{x:40, y:120},  data:{nodeType:"wallet_balance", label:"Wallet Balance"} },
      { id: "o1", type:"ruleNode", position:{x:260,y:120},  data:{nodeType:"op_lt",          label:"Less Than",    value:"1"} },
      { id: "a1", type:"ruleNode", position:{x:490,y:120},  data:{nodeType:"action_notify",  label:"Notify",       message:"⚠️ Balance critically low!"} },
    ],
    edges: [
      { id:"e1", source:"t1", target:"o1" },
      { id:"e2", source:"o1", target:"a1" },
    ],
  },
  {
    label: "Rent Autopay",
    description: "Day 1 of month → Send 1 ALGO",
    nodes: [
      { id: "t1", type:"ruleNode", position:{x:40, y:120},  data:{nodeType:"date_trigger",  label:"Day of Month"} },
      { id: "o1", type:"ruleNode", position:{x:260,y:120},  data:{nodeType:"op_eq",         label:"Equals",   value:"1"} },
      { id: "a1", type:"ruleNode", position:{x:490,y:120},  data:{nodeType:"action_send",   label:"Send ALGO", value:"1", address:""} },
    ],
    edges: [
      { id:"e1", source:"t1", target:"o1" },
      { id:"e2", source:"o1", target:"a1" },
    ],
  },
];

/* ──────────────────────────────────────────────
   Main Component
────────────────────────────────────────────── */
interface VisualRuleBuilderProps {
  onRuleSaved: (rule: Rule) => void;
}

let nodeCounter = 1;

export default function VisualRuleBuilder({ onRuleSaved }: VisualRuleBuilderProps) {
  const [nodes, setNodes, onNodesChange] = useNodesState<FlowNodeData>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [rfInstance, setRfInstance] = useState<ReactFlowInstance | null>(null);
  const reactFlowWrapper = useRef<HTMLDivElement>(null);

  const [ruleName, setRuleName]   = useState("My Rule");
  const [saving, setSaving]       = useState(false);
  const [saveError, setSaveError] = useState("");
  const [saveOk, setSaveOk]       = useState(false);
  const [preview, setPreview]     = useState<ReturnType<typeof compileGraph>>(null);

  const updateNodeField = useCallback(
    (nodeId: string, field: keyof FlowNodeData, value: string) => {
      setNodes((prev) =>
        prev.map((n) =>
          n.id === nodeId ? { ...n, data: { ...n.data, [field]: value } } : n
        )
      );
      setPreview(null);
    },
    [setNodes]
  );

  const makeNode = useCallback(
    (nodeType: string, label: string, position: { x: number; y: number }): Node<FlowNodeData> => {
      const id = `n${nodeCounter++}`;
      return {
        id,
        type: "ruleNode",
        position,
        data: {
          nodeType,
          label,
          value: "",
          address: "",
          message: "",
          onChangeValue:   (v: string) => updateNodeField(id, "value", v),
          onChangeAddress: (v: string) => updateNodeField(id, "address", v),
          onChangeMessage: (v: string) => updateNodeField(id, "message", v),
        },
      };
    },
    [updateNodeField]
  );

  const addNodeToCanvas = useCallback(
    (nodeType: string, label: string) => {
      const x = 80 + Math.random() * 200;
      const y = 80 + nodes.length * 60;
      setNodes((prev) => [...prev, makeNode(nodeType, label, { x, y })]);
    },
    [nodes.length, makeNode, setNodes]
  );

  const onConnect = useCallback(
    (params: Connection) => setEdges((eds) => addEdge({ ...params, animated: true }, eds)),
    [setEdges]
  );

  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  }, []);

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      if (!rfInstance || !reactFlowWrapper.current) return;
      const raw = e.dataTransfer.getData("application/rulenode");
      if (!raw) return;
      const { nodeType, label } = JSON.parse(raw) as { nodeType: string; label: string };
      const bounds = reactFlowWrapper.current.getBoundingClientRect();
      const position = rfInstance.screenToFlowPosition({
        x: e.clientX - bounds.left,
        y: e.clientY - bounds.top,
      });
      setNodes((prev) => [...prev, makeNode(nodeType, label, position)]);
    },
    [rfInstance, makeNode, setNodes]
  );

  const loadExample = useCallback(
    (ex: (typeof EXAMPLES)[number]) => {
      const newNodes: Node<FlowNodeData>[] = ex.nodes.map((n) => ({
        ...n,
        data: {
          ...n.data,
          onChangeValue:   (v: string) => updateNodeField(n.id, "value", v),
          onChangeAddress: (v: string) => updateNodeField(n.id, "address", v),
          onChangeMessage: (v: string) => updateNodeField(n.id, "message", v),
        },
      }));
      setNodes(newNodes);
      setEdges(ex.edges.map((e) => ({ ...e, animated: true })));
      setRuleName(ex.label);
      setPreview(null);
      setSaveError("");
      setSaveOk(false);
    },
    [setNodes, setEdges, updateNodeField]
  );

  const handlePreview = () => {
    const compiled = compileGraph(nodes, edges);
    setPreview(compiled);
    setSaveError(compiled ? "" : "Cannot compile — connect a trigger → operator → action.");
  };

  const handleSave = async () => {
    const compiled = compileGraph(nodes, edges);
    if (!compiled) {
      setSaveError("Cannot compile — connect a trigger → operator → action.");
      return;
    }

    const needsTxParams = compiled.action.type === "send_algo" || compiled.action.type === "move_to_savings";
    if (needsTxParams) {
      const addr = compiled.action.params.toAddress as string | undefined;
      const amt  = compiled.action.params.amountAlgo as number | undefined;
      if (!addr || addr.trim() === "") {
        setSaveError("Recipient address is required — fill in the address field on the action node.");
        return;
      }
      if (!amt || amt <= 0) {
        setSaveError("Amount must be greater than 0 — fill in the amount field on the action node.");
        return;
      }
    }

    setSaving(true);
    setSaveError("");
    try {
      const res = await fetch("/api/rules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: ruleName, condition: compiled.condition, action: compiled.action }),
      });
      const data = await res.json();
      if (data.success) {
        onRuleSaved(data.rule);
        setSaveOk(true);
        setTimeout(() => setSaveOk(false), 3000);
        setNodes([]);
        setEdges([]);
        setPreview(null);
      } else {
        setSaveError(data.error ?? "Failed to save");
      }
    } catch {
      setSaveError("Network error");
    }
    setSaving(false);
  };

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden flex flex-col" style={{ height: 560 }}>
      {/* Toolbar */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-gray-800 bg-gray-950/60 flex-shrink-0">
        <div className="flex-1 flex items-center gap-2">
          <input
            type="text"
            value={ruleName}
            onChange={(e) => setRuleName(e.target.value)}
            className="bg-gray-800 border border-gray-700 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-blue-500 w-44"
            placeholder="Rule name"
          />
          <div className="flex gap-1.5">
            {EXAMPLES.map((ex) => (
              <button
                key={ex.label}
                onClick={() => loadExample(ex)}
                title={ex.description}
                className="text-xs px-2.5 py-1 rounded-lg border border-gray-700 bg-gray-800 text-gray-300 hover:border-purple-500/50 hover:text-purple-300 transition-colors whitespace-nowrap"
              >
                {ex.label}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handlePreview}
            className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border border-gray-700 text-gray-400 hover:text-white hover:border-gray-600 transition-colors"
          >
            <Info className="w-3.5 h-3.5" /> Preview
          </button>
          <button
            onClick={() => { setNodes([]); setEdges([]); setPreview(null); setSaveError(""); }}
            className="p-1.5 text-gray-500 hover:text-red-400 hover:bg-red-400/10 rounded-lg transition-colors"
            title="Clear canvas"
          >
            <Trash2 className="w-4 h-4" />
          </button>
          <button
            onClick={handleSave}
            disabled={saving || nodes.length === 0}
            className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white text-sm font-semibold px-4 py-1.5 rounded-lg transition-colors"
          >
            {saving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            {saveOk ? "Saved ✓" : saving ? "Saving…" : "Save Rule"}
          </button>
        </div>
      </div>

      {/* Compiled preview + errors */}
      {(preview || saveError) && (
        <div className={`px-4 py-2 text-xs flex items-center gap-2 border-b flex-shrink-0 ${saveError ? "bg-red-500/10 border-red-500/20 text-red-400" : "bg-emerald-500/10 border-emerald-500/20 text-emerald-300"}`}>
          {saveError ? (
            <><AlertCircle className="w-3.5 h-3.5" /> {saveError}</>
          ) : preview ? (
            <>✓ <strong>IF</strong> {preview.condition.type.replace(/_/g," ")} {Object.values(preview.condition.params).join(" ")} → <strong>THEN</strong> {preview.action.type.replace(/_/g," ")} {Object.values(preview.action.params).filter(Boolean).join(" | ")}</>
          ) : null}
        </div>
      )}

      <div className="flex flex-1 overflow-hidden">
        {/* Palette sidebar */}
        <div className="w-48 flex-shrink-0 border-r border-gray-800 bg-gray-950/40 overflow-y-auto p-3 space-y-4">
          <p className="text-xs text-gray-600 uppercase tracking-wider">Drag or click to add</p>
          {PALETTE.map((group) => (
            <div key={group.category}>
              <p className={`text-xs font-semibold uppercase tracking-wider mb-1.5 ${
                group.color === "blue" ? "text-blue-400" :
                group.color === "amber" ? "text-amber-400" : "text-emerald-400"
              }`}>
                {group.category}
              </p>
              <div className="space-y-1.5">
                {group.nodes.map((n) => (
                  <div
                    key={n.nodeType}
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData("application/rulenode", JSON.stringify({ nodeType: n.nodeType, label: n.label }))}
                    onClick={() => addNodeToCanvas(n.nodeType, n.label)}
                    className={`text-xs px-2.5 py-1.5 rounded-lg border cursor-pointer select-none transition-colors hover:opacity-80 ${
                      group.color === "blue"
                        ? "border-blue-500/40 bg-blue-500/10 text-blue-300"
                        : group.color === "amber"
                        ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
                        : "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                    }`}
                  >
                    {n.label}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Canvas */}
        <div ref={reactFlowWrapper} className="flex-1">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onInit={setRfInstance}
            onDrop={onDrop}
            onDragOver={onDragOver}
            nodeTypes={NODE_TYPES}
            fitView
            deleteKeyCode="Delete"
            className="bg-gray-950"
          >
            <Background variant={BackgroundVariant.Dots} color="#374151" gap={20} size={1} />
            <Controls className="!bg-gray-800 !border-gray-700 [&>button]:!bg-gray-800 [&>button]:!border-gray-700 [&>button]:!text-gray-300" />
            {nodes.length === 0 && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="text-center">
                  <p className="text-gray-600 text-sm mb-1">Click items in the palette to add nodes</p>
                  <p className="text-gray-700 text-xs">or load an example from the toolbar</p>
                </div>
              </div>
            )}
          </ReactFlow>
        </div>
      </div>
    </div>
  );
}
