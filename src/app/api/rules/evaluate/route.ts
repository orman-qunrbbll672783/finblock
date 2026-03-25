import { NextRequest, NextResponse } from "next/server";
import { evaluateAllRules, WalletSnapshot } from "@/lib/ruleEngine";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const wallet = body as WalletSnapshot;

    if (!wallet.address) {
      return NextResponse.json(
        { success: false, error: "wallet snapshot required" },
        { status: 400 }
      );
    }

    const triggered = evaluateAllRules(wallet);
    console.log(`[RuleEngine] Evaluated ${triggered.length} triggered rules for ${wallet.address}`);

    return NextResponse.json({ success: true, triggered, evaluatedAt: new Date().toISOString() });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
