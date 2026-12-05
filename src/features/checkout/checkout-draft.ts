import { z } from "zod";
import { MAX_PIX_AMOUNT_IN_CENTS } from "@/features/pix-receive/pix-receipt";

export const checkoutImageMimeTypes = ["image/png", "image/jpeg", "image/webp"] as const;
export const checkoutLogoMaxBytes = 500 * 1024;
export const checkoutLogoSize = { min: 50, max: 150, initial: 100 } as const;
export const checkoutSummaryImageMaxBytes = 800 * 1024;
export const checkoutPhotoFileMaxBytes = 8 * 1024 * 1024;
export const checkoutDesignBodyMaxBytes = 2 * 1024 * 1024;
export const checkoutAccent = z.string().regex(/^#[0-9a-f]{6}$/i);
export const checkoutTheme = z.enum(["dark", "light"]);
export const checkoutLayout = z.enum(["split", "stacked"]);
export const checkoutFont = z.enum(["sans", "serif"]);
const checkoutLogoFormat = z.enum(["square", "free"]);
export const checkoutPaymentMethod = z.enum(["PIX", "CREDIT_CARD"]);
export type CheckoutPaymentMethod = z.infer<typeof checkoutPaymentMethod>;
export const pixCheckoutMethods: CheckoutPaymentMethod[] = ["PIX"];
export function checkoutMethodsForWallet(methods: CheckoutPaymentMethod[], cardAvailable: boolean) {
  return cardAvailable ? methods : methods.filter(method => method === "PIX");
}

export const checkoutPaymentMethods = z.array(checkoutPaymentMethod).min(1).max(2)
  .refine((methods) => new Set(methods).size === methods.length);
const checkoutSummaryImageFit = z.enum(["contain", "cover"]);
const checkoutBlock = z.enum(["payment", "image", "summary"]);
export type CheckoutBlock = z.infer<typeof checkoutBlock>;
export type CheckoutColumn = "left" | "right";
export type CheckoutBlocks = Record<CheckoutColumn, CheckoutBlock[]>;

export const defaultCheckoutBlocks: CheckoutBlocks = { left: ["payment"], right: ["image", "summary"] };

const checkoutBlocks = z.strictObject({ left: z.array(checkoutBlock).max(3), right: z.array(checkoutBlock).max(3) })
  .refine(({ left, right }) => left.length + right.length === 3 && new Set([...left, ...right]).size === 3);

export type CheckoutSummaryImageFit = z.infer<typeof checkoutSummaryImageFit>;
export type CheckoutServerDesign = "saved" | "empty" | "unavailable";

export const checkoutTextLimits = {
  brandName: 56, title: 72, instructions: 160, buttonText: 32, confirmation: 200,
};

const defaultPaymentInstructions = "Confira o valor e siga as instruções para concluir o pagamento.";

const storedImage = (maxBytes: number) => z.string().max(Math.ceil(maxBytes / 3) * 4 + 32)
  .regex(/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/).nullable();

const checkoutDraftFields = z.object({
  brandName: z.string().max(checkoutTextLimits.brandName),
  accent: checkoutAccent,
  theme: checkoutTheme,
  layout: checkoutLayout,
  font: checkoutFont,
  logo: storedImage(checkoutLogoMaxBytes),
  logoFormat: checkoutLogoFormat.default("square"),
  logoSizePercent: z.int().min(checkoutLogoSize.min).max(checkoutLogoSize.max).default(checkoutLogoSize.initial),
  summaryImage: storedImage(checkoutSummaryImageMaxBytes).default(null),
  summaryImageFit: checkoutSummaryImageFit.default("contain"),
  blocks: checkoutBlocks.default(defaultCheckoutBlocks),
  paymentMethods: checkoutPaymentMethods.default(pixCheckoutMethods),
  title: z.string().max(checkoutTextLimits.title),
  instructions: z.string().max(checkoutTextLimits.instructions),
  buttonText: z.string().max(checkoutTextLimits.buttonText),
  confirmation: z.string().max(checkoutTextLimits.confirmation),
});

export const checkoutDraftSchema = checkoutDraftFields.extend({
  brandName: checkoutDraftFields.shape.brandName.trim(),
  title: checkoutDraftFields.shape.title.trim().min(1),
  instructions: checkoutDraftFields.shape.instructions.trim().transform((value) => value || defaultPaymentInstructions),
  buttonText: checkoutDraftFields.shape.buttonText.trim().min(1),
  confirmation: checkoutDraftFields.shape.confirmation.trim().min(1),
});

export type CheckoutDraft = z.infer<typeof checkoutDraftSchema>;

const checkoutExample = z.object({
  chargeTitle: z.string().max(80),
  amountInCents: z.int().min(0).max(MAX_PIX_AMOUNT_IN_CENTS),
  payerName: z.string().min(1).max(100),
  adjustments: z.object({
    serviceFeeInCents: z.int().min(0).max(MAX_PIX_AMOUNT_IN_CENTS),
    discountInCents: z.int().min(0).max(MAX_PIX_AMOUNT_IN_CENTS),
  }).optional(),
});
export type CheckoutExample = z.infer<typeof checkoutExample>;

export const checkoutPreviewSnapshot = z.object({
  draft: checkoutDraftFields,
  example: checkoutExample.optional(),
});

export const defaultCheckoutDraft: CheckoutDraft = {
  brandName: "",
  accent: "#C6DD72",
  theme: "dark",
  layout: "split",
  font: "sans",
  logo: null,
  logoFormat: "square",
  logoSizePercent: checkoutLogoSize.initial,
  summaryImage: null,
  summaryImageFit: "contain",
  blocks: defaultCheckoutBlocks,
  paymentMethods: pixCheckoutMethods,
  title: "Pagar com Pix",
  instructions: defaultPaymentInstructions,
  buttonText: "Gerar Pix",
  confirmation: "Obrigado pela compra!",
};
