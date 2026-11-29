import { PanelNoticeStrip, type PanelNotice } from "@/components/layout/panel-notice-strip";

const paymentTips = [
  { id: "secure", message: "Pagamento seguro com Pix" },
  { id: "recipient", message: "Confira o recebedor antes de pagar" },
  { id: "bank", message: "Confirme o Pix no app do seu banco" },
] as const satisfies readonly [PanelNotice, ...PanelNotice[]];

const generalPaymentTips = [
  { id: "secure", message: "Pagamento seguro no checkout" },
  { id: "recipient", message: "Confira o valor e o recebedor antes de pagar" },
] as const satisfies readonly [PanelNotice, ...PanelNotice[]];

export function CheckoutNoticeStrip({ pixOnly = true }: { pixOnly?: boolean }) {
  return <PanelNoticeStrip entries={pixOnly ? paymentTips : generalPaymentTips} variant="checkout" />;
}
