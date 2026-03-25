import { NextRequest, NextResponse } from "next/server";
import { rules, Rule, RuleCondition, RuleAction, DEFAULT_COOLDOWN_MINUTES } from "@/lib/ruleEngine";
import { generateEscrow } from "@/lib/escrowRule";

const SMART_CONTRACT_COOLDOWN_MINUTES = 5;

export async function GET() {
  return NextResponse.json({
    success: true,
    rules: Array.from(rules.values()),
    total: rules.size,
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { name, condition, action } = body as {
      name: string;
      condition: RuleCondition;
      action: RuleAction;
    };

    if (!name || !condition || !action) {
      return NextResponse.json(
        { success: false, error: "name, condition, and action are required" },
        { status: 400 }
      );
    }

    const isSmartContractAction =
      (action.type === "send_algo" || action.type === "move_to_savings") &&
      action.params.toAddress &&
      action.params.amountAlgo;

    let escrowAddress: string | undefined;
    let escrowProgram: string | undefined;

    if (isSmartContractAction) {
      try {
        const escrow = await generateEscrow(
          action.params.toAddress as string,
          action.params.amountAlgo as number
        );
        escrowAddress = escrow.escrowAddress;
        escrowProgram = escrow.escrowProgram;
        console.log("[API] Escrow generated for rule:", escrowAddress);
      } catch (escrowErr) {
        console.error("[API] Escrow generation failed:", escrowErr);
      }
    }

    const rule: Rule = {
      id: `rule_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name,
      condition,
      action,
      enabled: true,
      createdAt: new Date().toISOString(),
      triggerCount: 0,
      cooldownMinutes:
        typeof body.cooldownMinutes === "number"
          ? body.cooldownMinutes
          : isSmartContractAction
          ? SMART_CONTRACT_COOLDOWN_MINUTES
          : DEFAULT_COOLDOWN_MINUTES,
      ...(escrowAddress && { escrowAddress }),
      ...(escrowProgram && { escrowProgram }),
    };

    rules.set(rule.id, rule);
    console.log("[API] Rule created:", rule.id, rule.name, escrowAddress ? "· smart contract" : "· pera-sign");

    return NextResponse.json({ success: true, rule });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
