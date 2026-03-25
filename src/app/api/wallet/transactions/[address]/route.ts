import { NextRequest, NextResponse } from "next/server";
import { fetchTransactions, fetchBalance } from "@/lib/algorandIndexer";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ address: string }> }
) {
  try {
    const { address } = await params;
    const [transactions, balanceMicroAlgo] = await Promise.all([
      fetchTransactions(address, 20),
      fetchBalance(address),
    ]);

    return NextResponse.json({
      success: true,
      address,
      balanceAlgo: balanceMicroAlgo / 1_000_000,
      balanceMicroAlgo,
      transactions,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
