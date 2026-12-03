import "server-only";
import { Resend } from "resend";
import { supabaseAdmin } from "@/lib/supabase-admin";

export async function fulfillVerifiedPayment(input: {
  txRef: string; transactionId: string; amount: number; currency: string; providerPayload: unknown;
}) {
  const { data: order, error } = await supabaseAdmin.from("orders")
    .select("id,customer_id,order_number,total_amount,currency,status,customers(email,full_name)")
    .eq("tx_ref", input.txRef).single();
  if (error || !order) throw new Error("No order matches the verified transaction reference");

  if (order.status === "paid") return order.id;
  if (input.currency.toUpperCase() !== order.currency || input.amount < Number(order.total_amount)) {
    throw new Error("Verified transaction does not match the expected order amount and currency");
  }

  const { error: rpcError } = await supabaseAdmin.rpc("finalize_order_payment", {
    p_tx_ref: input.txRef, p_transaction_id: input.transactionId,
    p_paid_amount: input.amount, p_currency: input.currency,
    p_payload: input.providerPayload
  });
  if (rpcError) throw rpcError;

  const customer = Array.isArray(order.customers) ? order.customers[0] : order.customers;
  if (process.env.RESEND_API_KEY && process.env.ORDER_FROM_EMAIL && customer?.email) {
    const resend = new Resend(process.env.RESEND_API_KEY);
    await resend.emails.send({
      from: process.env.ORDER_FROM_EMAIL,
      to: customer.email,
      subject: `Order ${order.order_number} confirmed`,
      html: `<p>Hello ${escapeHtml(customer.full_name)},</p><p>Your payment has been verified and your order <strong>${escapeHtml(order.order_number)}</strong> is confirmed.</p><p>You can sign in to your account to access your digital purchases.</p>`
    });
  }
  return order.id;
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char] || char));
}
