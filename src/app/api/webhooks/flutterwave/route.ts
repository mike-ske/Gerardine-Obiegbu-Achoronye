import { NextRequest, NextResponse } from "next/server";
import { verifyFlutterwaveTransaction } from "@/lib/flutterwave";
import { fulfillVerifiedPayment } from "@/lib/fulfillment";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const configuredHash = process.env.FLW_WEBHOOK_SECRET_HASH;
  const suppliedHash = request.headers.get("verif-hash");
  if (!configuredHash || !suppliedHash || suppliedHash !== configuredHash) {
    return NextResponse.json({error:"Invalid webhook signature"},{status:401});
  }
  const body = await request.json();
  const data = body?.data;
  if (!data?.id || !data?.tx_ref) return NextResponse.json({received:true});
  const verified = await verifyFlutterwaveTransaction(String(data.id));
  if (verified.status !== "successful" || verified.tx_ref !== data.tx_ref) {
    return NextResponse.json({received:true,verified:false});
  }
  await fulfillVerifiedPayment({
    txRef: verified.tx_ref, transactionId: String(verified.id),
    amount: Number(verified.amount), currency: verified.currency, providerPayload: verified
  });
  return NextResponse.json({received:true,verified:true});
}
