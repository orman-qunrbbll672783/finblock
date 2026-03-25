import algosdk from "algosdk";

const ALGOD_URL = "https://testnet-api.algonode.cloud";

function buildEscrowTeal(receiverAddress: string, amountMicroAlgos: number): string {
  return [
    "#pragma version 8",
    "txn TypeEnum",
    "int pay",
    "==",
    "txn Receiver",
    `addr ${receiverAddress}`,
    "==",
    "&&",
    "txn Amount",
    `int ${amountMicroAlgos}`,
    "==",
    "&&",
    "txn Fee",
    "int 2000",
    "<=",
    "&&",
    "txn RekeyTo",
    "global ZeroAddress",
    "==",
    "&&",
    "txn CloseRemainderTo",
    "global ZeroAddress",
    "==",
    "&&",
  ].join("\n");
}

export interface EscrowInfo {
  escrowAddress: string;
  escrowProgram: string;
  tealSource: string;
}

export async function generateEscrow(
  receiverAddress: string,
  amountAlgo: number
): Promise<EscrowInfo> {
  if (!receiverAddress || receiverAddress.length !== 58) {
    throw new Error(`Invalid receiver address: ${receiverAddress}`);
  }
  if (!amountAlgo || amountAlgo <= 0) {
    throw new Error(`Invalid amount: ${amountAlgo}`);
  }

  const microAlgos = Math.round(amountAlgo * 1_000_000);
  const teal = buildEscrowTeal(receiverAddress, microAlgos);
  console.log("[EscrowGen] TEAL source:\n", teal);

  const algod = new algosdk.Algodv2("", ALGOD_URL, "");

  let compiled;
  try {
    compiled = await algod.compile(teal).do();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[EscrowGen] TEAL compile failed:", msg);
    throw new Error(`TEAL compilation failed: ${msg}`);
  }

  const escrowProgram = compiled.result as string;
  const compileHash = compiled.hash as string;

  const programBytes = Uint8Array.from(Buffer.from(escrowProgram, "base64"));
  const lsigAccount = new algosdk.LogicSigAccount(programBytes);
  const escrowAddress = lsigAccount.address().toString();

  if (compileHash !== escrowAddress) {
    console.error("[EscrowGen] Address mismatch! compile.hash:", compileHash, "LogicSigAccount:", escrowAddress);
  }

  console.log("[EscrowGen] Escrow address:", escrowAddress);
  console.log("[EscrowGen] Program size:", programBytes.length, "bytes");
  console.log("[EscrowGen] Receiver:", receiverAddress, "Amount:", amountAlgo, "ALGO (", microAlgos, "microAlgo )");

  return { escrowAddress, escrowProgram, tealSource: teal };
}
