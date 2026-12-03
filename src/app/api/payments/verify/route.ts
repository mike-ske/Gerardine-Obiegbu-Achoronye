import { NextRequest, NextResponse } from "next/server";
import { verifyFlutterwaveTransaction } from "@/lib/flutterwave";
import { fulfillVerifiedPayment } from "@/lib/fulfillment";

export const runtime = "nodejs";
export async function POST(request:NextRequest) {
  try {
    const {transactionId}=await request.json();
    if(!transactionId || !/^\d+$/.test(String(transactionId))) return NextResponse.json({error:"Invalid transaction id"},{status:400});
    const tx=await verifyFlutterwaveTransaction(String(transactionId));
    if(tx.status!=="successful") return NextResponse.json({status:"pending",message:"Payment is not yet confirmed"},{status:202});
    const orderId=await fulfillVerifiedPayment({txRef:tx.tx_ref,transactionId:String(tx.id),amount:Number(tx.amount),currency:tx.currency,providerPayload:tx});
    return NextResponse.json({status:"paid",orderId});
  } catch {
    return NextResponse.json({error:"Payment could not be verified. Please contact support if you were charged."},{status:400});
  }
}
