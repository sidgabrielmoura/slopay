import type { z, ZodType } from "zod";
import { ApiError } from "@/lib/api-client";
import { requestPixGateway } from "@/lib/pix-gateway-client";
import { pixCreatedPaymentSchema, pixPaymentSchema, pixQrCodeSchema, pixSimulationSchema, type PixReceiveGateway, type PixReceipt } from "./pix-receipt";

const endpoint = "/api/payments/pix";
const unavailable = "O serviço de recebimento Pix está temporariamente indisponível.";

function request<T>(path: string, schema: ZodType<T>, options?: RequestInit & { timeoutMs?: number }) {
  return requestPixGateway(path, schema, unavailable, options);
}

function toReceipt(payment: z.infer<typeof pixPaymentSchema>): PixReceipt {
  const { id, amountInCents, externalId, providerCode, state, status, qrCodeAvailable, refund } = payment;
  const details = { id, amountInCents, externalId, providerCode, feeInCents: payment.feeInCents, netInCents: payment.netInCents };
  if (state === "RECEIVED" && status === "PAID") {
    const refunded = refund?.completedInCents ?? 0;
    const receiptStatus = refunded >= amountInCents ? "refunded"
      : refund?.pending ? "refund-pending" : refunded > 0 ? "partially-refunded" : "paid";
    return { ...details, status: receiptStatus, qrCodeAvailable: false };
  }
  if (status === "CANCELLED") {
    return { ...details, status: "cancelled", qrCodeAvailable: false };
  }
  if (status === "FAILED") {
    return { ...details, status: "failed", qrCodeAvailable: false };
  }
  if (state === "REVIEW") {
    return { ...details, status: "review", qrCodeAvailable: false, payerVerificationIssue: payment.payerVerificationIssue,
      settlementPending: payment.settlementPending };
  }
  return {
    ...details,
    status: state === "OPEN" ? "pending" : "preparing",
    qrCodeAvailable: state === "OPEN" && qrCodeAvailable,
  };
}

export const asaasPixReceive: PixReceiveGateway = {
  async create(amountInCents, key, payer, externalId, splitRuleId) {
    const send = () => request(endpoint, pixCreatedPaymentSchema, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": key },
      body: JSON.stringify({ amountInCents, payer, externalId, splitRuleId }),
      timeoutMs: 30_000,
    });
    const payment = await send().catch((error: unknown) => {
      // The first response can be lost after the gateway has already saved the charge.
      if (error instanceof ApiError && [502, 503, 504].includes(error.status)) return send();
      throw error;
    });
    if (payment.amountInCents !== amountInCents || (payment.externalId ?? undefined) !== externalId || payment.splitRuleId !== splitRuleId)
      throw new ApiError(unavailable, 503);
    const receipt = toReceipt(payment);
    return { ...receipt, qrCode: receipt.qrCodeAvailable ? payment.qrCode : undefined };
  },
  async get(id, signal) {
    const payment = await request(endpoint + "/" + encodeURIComponent(id), pixPaymentSchema, { signal });
    if (payment.id !== id) throw new ApiError(unavailable, 503);
    return toReceipt(payment);
  },
  qrCode: (id, signal) => request(endpoint + "/" + encodeURIComponent(id) + "/qr-code", pixQrCodeSchema, { signal }),
  requestReconciliation: (id) => request(endpoint + "/" + encodeURIComponent(id) + "/reconcile", pixSimulationSchema, { method: "POST" }),
  requestSimulation: process.env.NODE_ENV === "development" ? async (id) => {
    await request(endpoint + "/" + encodeURIComponent(id) + "/simulate", pixSimulationSchema, { method: "POST", timeoutMs: 30_000 });
  } : undefined,
};
