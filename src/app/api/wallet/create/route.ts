import { NextResponse } from "next/server";
import { createWallet } from "@/lib/algorand";

export async function POST() {
  try {
    const wallet = createWallet();
    console.log("[API] Wallet created:", wallet.address);
    return NextResponse.json({
      success: true,
      address: wallet.address,
      mnemonic: wallet.mnemonic,
      note: "Fund this wallet at https://testnet.algoexplorer.io/dispenser",
    });
  } catch (error) {
    console.error("[API] Wallet creation failed:", error);
    return NextResponse.json(
      { success: false, error: "Failed to create wallet" },
      { status: 500 }
    );
  }
}
