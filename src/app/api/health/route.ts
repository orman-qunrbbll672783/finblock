import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    service: "FinBlock API",
    version: "1.0.0",
    network: process.env.NEXT_PUBLIC_NETWORK || "testnet",
    timestamp: new Date().toISOString(),
  });
}
