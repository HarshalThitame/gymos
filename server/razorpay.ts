import { validateWebhookSignature } from "razorpay/dist/utils/razorpay-utils";
import { z } from "zod";
const entity = z.object({
  entity: z.object({
    id: z.string().regex(/^[a-z]+_[A-Za-z0-9]+$/),
    invoice_id: z.string().regex(/^inv_[A-Za-z0-9]+$/).nullish(),
    payment_id: z
      .string()
      .regex(/^pay_[A-Za-z0-9]+$/)
      .optional(),
  }),
});
const envelope = z.object({
  account_id: z.string(),
  event: z.string().max(80),
  payload: z.object({
    subscription: entity.optional(),
    payment: entity.optional(),
    refund: entity.optional(),
    dispute: entity.optional(),
  }),
});
export function verifyEvent(
  raw: Uint8Array,
  signature: string,
  account: string,
  current: string,
  previous?: string,
) {
  if (!/^[a-f0-9]{64}$/.test(signature) || !current)
    throw Error("Invalid proof");
  const body = new TextDecoder("utf-8", {
    fatal: true,
    ignoreBOM: true,
  }).decode(raw);
  if (
    ![current, previous].some(
      (secret) => secret && validateWebhookSignature(body, signature, secret),
    )
  )
    throw Error("Invalid proof");
  const { account_id, event, payload } = envelope.parse(JSON.parse(body));
  // Subscription webhooks prefix the merchant ID returned by the Webhooks API.
  // Keep the bare configured ID as the inbox and worker partition key.
  if (
    account_id !== account &&
    !(/^[A-Za-z0-9]{14}$/.test(account) && account_id === "acc_" + account)
  )
    throw Error("Account mismatch");
  const reversal =
    event === "refund.processed"
      ? payload.refund
      : event.startsWith("payment.dispute.")
        ? payload.dispute
        : null;
  if (reversal)
    return {
      kind: payload.refund ? "refund" : "dispute",
      reversal: reversal.entity.id,
      payment: reversal.entity.payment_id ?? payload.payment?.entity.id ?? "",
    };
  return {
    kind: event,
    ...(event === "payment.failed" && payload.payment?.entity.invoice_id
      ? { invoice: payload.payment.entity.invoice_id } : {}),
    ref: payload.subscription?.entity.id ?? "",
    payment: payload.payment?.entity.id ?? "",
  };
}
