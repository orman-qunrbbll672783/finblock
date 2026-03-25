import { NextResponse } from "next/server";
import { getBalance } from "@/lib/algorand";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ address: string }> }
) {
  try {
    const { address } = await params;

    if (!address) {
      return NextResponse.json({ success: false, error: "Address is required" }, { status: 400 });
    }

    const balance = await getBalance(address);
    console.log("[API] Balance fetched for:", address, balance);

    return NextResponse.json({
      success: true,
      address,
      balance: balance.algos,
      balanceMicroAlgos: balance.microAlgos,
      network: process.env.NEXT_PUBLIC_NETWORK || "testnet",
    });
  } catch (error) {
    console.error("[API] Balance fetch failed:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch balance. Wallet may not be funded yet." },
      { status: 500 }
    );
  }
}
