import algosdk from "algosdk";

const getAlgodClient = () => {
  const server = process.env.NEXT_PUBLIC_ALGORAND_SERVER || "https://testnet-api.algonode.cloud";
  const token = process.env.NEXT_PUBLIC_ALGORAND_TOKEN || "";
  console.log("[Algorand] Connecting to", server);
  return new algosdk.Algodv2(token, server, "");
};

export const connectToAlgorand = async () => {
  try {
    const client = getAlgodClient();
    const status = await client.status().do();
    console.log("[Algorand] Connected. Last round:", status.lastRound);
    return { client, status };
  } catch (error) {
    console.error("[Algorand] Connection error:", error);
    throw error;
  }
};

export const createWallet = () => {
  try {
    const account = algosdk.generateAccount();
    const mnemonic = algosdk.secretKeyToMnemonic(account.sk);
    console.log("[Algorand] Wallet created:", account.addr);
    return {
      address: account.addr.toString(),
      mnemonic,
      secretKey: account.sk,
    };
  } catch (error) {
    console.error("[Algorand] Wallet creation error:", error);
    throw error;
  }
};

export const getBalance = async (address: string) => {
  try {
    const client = getAlgodClient();
    const accountInfo = await client.accountInformation(address).do();
    const microAlgos = Number(accountInfo.amount);
    const algos = microAlgos / 1_000_000;
    console.log(`[Algorand] Balance for ${address}: ${algos} ALGO`);
    return { microAlgos, algos };
  } catch (error) {
    console.error("[Algorand] Balance fetch error:", error);
    throw error;
  }
};

export const createPaymentTransaction = async (
  from: string,
  to: string,
  amount: number,
  note: string = ""
) => {
  try {
    const client = getAlgodClient();
    const suggestedParams = await client.getTransactionParams().do();
    const noteEncoded = new TextEncoder().encode(note);
    const txn = algosdk.makePaymentTxnWithSuggestedParamsFromObject({
      sender: from,
      receiver: to,
      amount: Math.round(amount * 1_000_000),
      note: noteEncoded,
      suggestedParams,
    });
    console.log("[Algorand] Payment transaction created:", txn.txID());
    return txn;
  } catch (error) {
    console.error("[Algorand] Transaction creation error:", error);
    throw error;
  }
};

export const signTransaction = (txn: algosdk.Transaction, secretKey: Uint8Array) => {
  try {
    const signedTxn = txn.signTxn(secretKey);
    console.log("[Algorand] Transaction signed");
    return signedTxn;
  } catch (error) {
    console.error("[Algorand] Transaction signing error:", error);
    throw error;
  }
};

export const sendTransaction = async (signedTxn: Uint8Array) => {
  try {
    const client = getAlgodClient();
    const response = await client.sendRawTransaction(signedTxn).do();
    console.log("[Algorand] Transaction sent. TxID:", response.txid);
    return response;
  } catch (error) {
    console.error("[Algorand] Transaction send error:", error);
    throw error;
  }
};

export const waitForConfirmation = async (txId: string, maxRounds: number = 5) => {
  try {
    const client = getAlgodClient();
    const result = await algosdk.waitForConfirmation(client, txId, maxRounds);
    console.log("[Algorand] Transaction confirmed in round:", result.confirmedRound);
    return result;
  } catch (error) {
    console.error("[Algorand] Confirmation wait error:", error);
    throw error;
  }
};
