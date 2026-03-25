export type ConditionType =
  | "balance_above"
  | "balance_below"
  | "outgoing_count_24h"
  | "incoming_tx"
  | "scheduled_date"
  | "any_outgoing";

export type ActionType =
  | "send_algo"
  | "move_to_savings"
  | "notify"
  | "pause_rules";

export interface RuleCondition {
  type: ConditionType;
  params: {
    thresholdAlgo?: number;
    count?: number;
    dayOfMonth?: number;
  };
}

export interface RuleAction {
  type: ActionType;
  params: {
    toAddress?: string;
    amountAlgo?: number;
    message?: string;
  };
}

export const DEFAULT_COOLDOWN_MINUTES = 60;

export interface Rule {
  id: string;
  name: string;
  condition: RuleCondition;
  action: RuleAction;
  enabled: boolean;
  createdAt: string;
  lastTriggered?: string;
  triggerCount: number;
  cooldownMinutes: number;
  cooldownUntil?: number;
  escrowAddress?: string;
  escrowProgram?: string;
}

export interface WalletSnapshot {
  address: string;
  balanceAlgo: number;
  outgoingLast24h: number;
  hasNewIncoming: boolean;
  currentDayOfMonth: number;
}

export const rules: Map<string, Rule> = new Map();

export function evaluateCondition(
  condition: RuleCondition,
  wallet: WalletSnapshot
): boolean {
  switch (condition.type) {
    case "balance_above":
      return wallet.balanceAlgo > (condition.params.thresholdAlgo ?? 0);

    case "balance_below":
      return wallet.balanceAlgo < (condition.params.thresholdAlgo ?? 1);

    case "outgoing_count_24h":
      return wallet.outgoingLast24h >= (condition.params.count ?? 5);

    case "incoming_tx":
      return wallet.hasNewIncoming;

    case "scheduled_date":
      return wallet.currentDayOfMonth === (condition.params.dayOfMonth ?? 1);

    case "any_outgoing":
      return wallet.outgoingLast24h > 0;

    default:
      return false;
  }
}

export interface TriggeredAction {
  ruleId: string;
  ruleName: string;
  action: RuleAction;
  triggeredAt: string;
}

export function evaluateAllRules(wallet: WalletSnapshot): TriggeredAction[] {
  const triggered: TriggeredAction[] = [];
  const now = Date.now();

  for (const rule of rules.values()) {
    if (!rule.enabled) continue;

    if (rule.cooldownUntil && now < rule.cooldownUntil) continue;

    if (evaluateCondition(rule.condition, wallet)) {
      triggered.push({
        ruleId: rule.id,
        ruleName: rule.name,
        action: rule.action,
        triggeredAt: new Date().toISOString(),
      });
      rule.lastTriggered = new Date().toISOString();
      rule.triggerCount += 1;
      rule.cooldownUntil = now + rule.cooldownMinutes * 60_000;
    }
  }

  return triggered;
}

export function describeCondition(condition: RuleCondition): string {
  switch (condition.type) {
    case "balance_above":
      return `Balance > ${condition.params.thresholdAlgo ?? 0} ALGO`;
    case "balance_below":
      return `Balance < ${condition.params.thresholdAlgo ?? 1} ALGO`;
    case "outgoing_count_24h":
      return `≥ ${condition.params.count ?? 5} outgoing txns in 24h`;
    case "incoming_tx":
      return `New incoming transaction`;
    case "scheduled_date":
      return `Day ${condition.params.dayOfMonth ?? 1} of month`;
    case "any_outgoing":
      return `Any outgoing transaction`;
    default:
      return "Unknown condition";
  }
}

export function describeAction(action: RuleAction): string {
  switch (action.type) {
    case "send_algo":
      return `Send ${action.params.amountAlgo ?? 0} ALGO → ${action.params.toAddress?.slice(0, 8) ?? "?"}...`;
    case "move_to_savings":
      return `Move ${action.params.amountAlgo ?? 0} ALGO to savings`;
    case "notify":
      return `Notify: ${action.params.message ?? "Rule triggered"}`;
    case "pause_rules":
      return `Pause all rules`;
    default:
      return "Unknown action";
  }
}
