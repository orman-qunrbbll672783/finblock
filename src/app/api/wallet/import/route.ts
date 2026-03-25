import { NextRequest, NextResponse } from "next/server";
import algosdk from "algosdk";

export async function POST(request: NextRequest) {
  try {
    const { mnemonic } = await request.json();
    if (!mnemonic || typeof mnemonic !== "string") {
      return NextResponse.json({ success: false, error: "Mnemonic is required" }, { status: 400 });
    }

    const account = algosdk.mnemonicToSecretKey(mnemonic.trim());
    const address = account.addr.toString();
    console.log("[API] Wallet imported:", address);

    return NextResponse.json({ success: true, address, mnemonic: mnemonic.trim() });
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid mnemonic phrase. Please check and try again." },
      { status: 400 }
    );
  }
}
