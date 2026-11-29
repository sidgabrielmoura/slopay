"use client";

import { useEffect, useId, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { Content as DialogSurface } from "@radix-ui/react-dialog";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Check, ImagePlus, Maximize, Menu, Minimize, Monitor, Pipette, Smartphone, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { CurrencyInput } from "@/components/ui/currency-input";
import { Dialog, DialogClose, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { GlideSelect } from "@/components/ui/glide-select";
import { ImageLoadingSurface } from "@/components/ui/image-loading";
import { Input } from "@/components/ui/input";
import { LoadingConfirmation, LoadingIndicator } from "@/components/ui/loading-indicator";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MAX_PIX_AMOUNT_IN_CENTS, MIN_ASAAS_PIX_AMOUNT_IN_CENTS } from "@/features/pix-receive/pix-receipt";
import { cn } from "@/lib/utils";
import { checkoutPreviewPath } from "./checkout";
import {
  checkoutDraftSchema, checkoutFont, checkoutImageMimeTypes, checkoutLayout, checkoutLogoMaxBytes, checkoutLogoSize, checkoutTextLimits,
  checkoutTheme, defaultCheckoutDraft, type CheckoutDraft, type CheckoutExample, type CheckoutServerDesign,
} from "./checkout-draft";
import { checkoutSaveUnavailable, saveCheckoutDesign } from "./checkout-gateway";
import { CheckoutLinkDialog } from "./checkout-link-dialog";
import { CheckoutPreview, type CheckoutPreviewDevice, type CheckoutPreviewStage } from "./checkout-preview";
import { CheckoutSummaryImageEditor } from "./checkout-summary-image";
import { readCheckoutPreview, readSavedCheckout, writeCheckoutPreview } from "./checkout-storage";
import styles from "./checkout-editor.module.css";

const draftFields = Object.keys(defaultCheckoutDraft) as Array<keyof CheckoutDraft>;
const themes = [{ value: "dark", label: "Escuro" }, { value: "light", label: "Claro" }];
const layouts = [{ value: "split", label: "Duas colunas" }, { value: "stacked", label: "Coluna única" }];
const fonts = [{ value: "sans", label: "Inter" }, { value: "serif", label: "Serifada" }];
const stages = [{ value: "payment", label: "Pagamento" }, { value: "confirmation", label: "Confirmação" }];
const colors = [
  { color: "#C6DD72", name: "Lima" },
  { color: "#9BBBD8", name: "Azul" },
  { color: "#D8BC7D", name: "Areia" },
  { color: "#C9B3E1", name: "Lavanda" },
];
const textFields = [
  { key: "title", label: "Título do pagamento" },
  { key: "instructions", label: "Instrução de pagamento", multiline: true, optional: true },
  { key: "buttonText", label: "Texto do botão" },
  { key: "confirmation", label: "Mensagem de confirmação", multiline: true },
] as const;
const labelClass = "text-sm font-medium";
const tabClass = "relative z-10 h-11 gap-2 px-2 transition-colors data-[state=active]:bg-transparent data-[state=active]:shadow-none";

type UpdateDraft = <Field extends keyof CheckoutDraft>(field: Field, value: CheckoutDraft[Field]) => void;

export function CheckoutEditor({ heading, storageKey, initialDraft, example, serverDesign, linkLimitInCents,
  pixCheckoutAvailable, cardCheckoutAvailable, cardLimitInCents, sandbox }: {
  heading: ReactNode;
  storageKey: string;
  initialDraft: CheckoutDraft;
  example?: CheckoutExample;
  serverDesign?: CheckoutServerDesign;
  linkLimitInCents?: number | null;
  pixCheckoutAvailable?: boolean;
  cardCheckoutAvailable?: boolean;
  cardLimitInCents?: number | null;
  sandbox?: boolean;
}) {
  const id = useId();
  const [draft, setDraft] = useState(initialDraft);
  const [savedDraft, setSavedDraft] = useState(initialDraft);
  const [fullscreen, setFullscreen] = useState(false);
  const browserFullscreen = useRef(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [preparingImage, setPreparingImage] = useState(false);
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState("appearance");
  const [device, setDevice] = useState<CheckoutPreviewDevice>("desktop");
  const [stage, setStage] = useState<CheckoutPreviewStage>("payment");
  const [previewExample, setPreviewExample] = useState(example);
  const cardUnavailable = savedDraft.paymentMethods.includes("CREDIT_CARD") && !cardCheckoutAvailable;
  const pixUnavailable = savedDraft.paymentMethods.includes("PIX") && pixCheckoutAvailable === false;
  const linkLimit = savedDraft.paymentMethods.includes("CREDIT_CARD") && cardLimitInCents
    ? Math.min(linkLimitInCents ?? cardLimitInCents, cardLimitInCents) : linkLimitInCents;
  const canCreateLink = !cardUnavailable && !pixUnavailable &&
    Boolean(linkLimit && linkLimit >= MIN_ASAAS_PIX_AMOUNT_IN_CENTS);
  const hasChanges = draftFields.some((field) => field !== "blocks" && field !== "paymentMethods" && draft[field] !== savedDraft[field]) ||
    draft.blocks.left.join() !== savedDraft.blocks.left.join() || draft.blocks.right.join() !== savedDraft.blocks.right.join() ||
    draft.paymentMethods.join() !== savedDraft.paymentMethods.join();
  const hasRequiredTexts = Boolean(draft.title.trim() && draft.buttonText.trim() && draft.confirmation.trim());

  useEffect(() => {
    if (window.matchMedia("(max-width: 639px)").matches) setDevice("mobile");
    const saved = serverDesign === "saved" ? undefined : readSavedCheckout(storageKey);
    const preview = readCheckoutPreview(storageKey);
    if (saved && !serverDesign) setSavedDraft(saved);
    if (preview) setDraft(preview.draft);
    else if (saved) setDraft(saved);
    const restoredExample = preview?.example;
    if (restoredExample) setPreviewExample((current) => current && restoredExample);
  }, [storageKey, serverDesign]);

  useEffect(() => {
    if (!fullscreen) return;

    function syncFullscreen() {
      if (browserFullscreen.current && !document.fullscreenElement) {
        browserFullscreen.current = false;
        setFullscreen(false);
      }
    }

    function exitWithEscape(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented || document.fullscreenElement) return;
      if (document.querySelector('[role="dialog"][data-state="open"], [aria-haspopup="listbox"][aria-expanded="true"]')) return;
      setFullscreen(false);
    }

    document.addEventListener("fullscreenchange", syncFullscreen);
    window.addEventListener("keydown", exitWithEscape);
    return () => {
      document.removeEventListener("fullscreenchange", syncFullscreen);
      window.removeEventListener("keydown", exitWithEscape);
      if (browserFullscreen.current && document.fullscreenElement === document.documentElement) {
        void document.exitFullscreen().catch(() => undefined);
      }
      browserFullscreen.current = false;
    };
  }, [fullscreen]);

  function toggleFullscreen() {
    setFullscreen(!fullscreen);
    if (!fullscreen && document.fullscreenEnabled && !document.fullscreenElement) {
      // Keeping the document in fullscreen also keeps portaled selects and dialogs visible.
      browserFullscreen.current = true;
      void document.documentElement.requestFullscreen().catch(() => { browserFullscreen.current = false; });
    }
  }

  const update: UpdateDraft = (field, value) => {
    setDraft((current) => ({ ...current, [field]: value }));
  };

  async function save() {
    if (saving || preparingImage || serverDesign === "unavailable") return;
    const result = checkoutDraftSchema.safeParse(draft);
    if (!result.success) return;
    setSaving(true);
    try {
      const persisted = serverDesign ? (await saveCheckoutDesign(result.data)).design : result.data;
      if (!serverDesign) window.localStorage.setItem(storageKey, JSON.stringify(persisted));
      setDraft((current) => current === draft ? persisted : current);
      setSavedDraft(persisted);
      toast.success(serverDesign ? "Personalização do checkout salva." : "Rascunho salvo neste navegador.", {
        icon: <LoadingConfirmation size={19} animate />,
      });
    } catch (failure) {
      toast.error(serverDesign ? (failure instanceof Error ? failure.message : checkoutSaveUnavailable)
        : "Não foi possível salvar o rascunho neste navegador.", {
        icon: <LoadingConfirmation size={19} outcome="failure" animate />,
      });
      return;
    } finally {
      setSaving(false);
    }
    try {
      window.sessionStorage.removeItem(storageKey + ":preview");
    } catch {
      // Saving the design does not depend on session storage.
    }
  }

  function openPreview() {
    try {
      writeCheckoutPreview(storageKey, draft, previewExample);
    } catch {
      toast.warning("O navegador bloqueou a cópia desta edição. A prévia usará o rascunho disponível.");
    }
  }

  return (
    <div className={cn(styles.editor, "flex min-h-0 min-w-0 flex-1 flex-col")} data-checkout-fullscreen={fullscreen || undefined}>
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-6 sm:py-4 lg:px-8">
        {heading}
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" className="h-11">
            <Link href={checkoutPreviewPath} prefetch={false} onNavigate={openPreview}>
              Abrir prévia <ArrowUpRight aria-hidden="true" />
            </Link>
          </Button>
          <Button type="button" variant="outline" className="size-11 shrink-0 sm:w-auto"
            aria-label={fullscreen ? "Sair da tela cheia" : "Tela cheia"} title={fullscreen ? "Sair da tela cheia" : "Tela cheia"}
            onClick={toggleFullscreen}>
            {fullscreen ? <Minimize aria-hidden="true" /> : <Maximize aria-hidden="true" />}
            <span className="hidden sm:inline">{fullscreen ? "Sair da tela cheia" : "Tela cheia"}</span>
          </Button>
          {canCreateLink && linkLimit ? (
            <CheckoutLinkDialog pixLimit={linkLimitInCents ?? linkLimit} cardLimit={cardLimitInCents ?? linkLimit}
              methods={savedDraft.paymentMethods} sandbox={sandbox} />
          ) : (
            (serverDesign === "saved" || serverDesign === "empty") && (
              <p className="text-sm text-muted-foreground">{cardUnavailable ? "Cartão indisponível nesta conta" : "Emissão Pix indisponível"}</p>
            )
          )}
          {serverDesign === "unavailable" ? null : (
            <Button type="button" className="h-11" aria-busy={saving}
              disabled={!hasChanges || !hasRequiredTexts || !draft.paymentMethods.length || preparingImage || saving} onClick={() => void save()}>
              {saving && <LoadingIndicator />}
              {saving ? "Salvando…" : serverDesign ? "Salvar personalização" : "Salvar rascunho"}
            </Button>
          )}
        </div>
      </div>
      <div className={styles.workspace}>
        <div key={stage} role="region" tabIndex={0} aria-label="Área de visualização do checkout" className={styles.previewCanvas}>
          <CheckoutPreview draft={draft} device={device} stage={stage} example={previewExample}
            onReorder={(blocks) => update("blocks", blocks)}
            summaryImageControl={<CheckoutSummaryImageEditor image={draft.summaryImage} fit={draft.summaryImageFit}
              onChange={(image) => update("summaryImage", image)} onFitChange={(fit) => update("summaryImageFit", fit)}
              onPreparing={setPreparingImage} />} />
        </div>
        <Dialog open={menuOpen} onOpenChange={setMenuOpen} modal={false}>
          <div className={styles["t-morph"]} data-open={menuOpen}>
            <DialogTrigger asChild>
              <Button type="button" variant="ghost" size="icon" aria-label="Abrir personalização do checkout"
                title="Personalizar checkout" tabIndex={menuOpen ? -1 : undefined}
                className={cn("focus-visible:ring-inset focus-visible:ring-offset-0 bg-primary hover:bg-primary hover:text-black cursor-pointer text-black", styles["t-morph-plus"])}>
                <Menu aria-hidden="true" />
              </Button>
            </DialogTrigger>
            <DialogSurface className={styles["t-morph-menu"]} aria-describedby={undefined}
              aria-hidden={!menuOpen || undefined} inert={!menuOpen}>
              <div className="flex min-h-11 shrink-0 items-center justify-between gap-2 ps-4">
                <DialogTitle className="text-balance text-base tracking-normal">Personalização</DialogTitle>
                <DialogClose asChild>
                  <Button type="button" variant="ghost" size="icon" aria-label="Fechar personalização"
                    className={cn("shrink-0 rounded-lg text-muted-foreground focus-visible:ring-inset focus-visible:ring-offset-0 cursor-pointer hover:bg-transparent", styles["t-morph-close"])}>
                    <X aria-hidden="true" />
                  </Button>
                </DialogClose>
              </div>
              <Tabs value={tab} onValueChange={setTab}
                className={cn("flex min-h-0 min-w-0 flex-1 flex-col pt-1", styles["t-morph-fields"])}>
                <TabsList aria-label="Configurações do checkout" data-tab={tab}
                  className={cn(styles["t-tabs"], "mx-3 grid h-13 shrink-0 grid-cols-3")}>
                  <span aria-hidden="true" className={styles["t-tabs-pill"]} />
                  <TabsTrigger value="appearance" className={tabClass}>Aparência</TabsTrigger>
                  <TabsTrigger value="content" className={tabClass}>Textos</TabsTrigger>
                  <TabsTrigger value="preview" className={tabClass}>Prévia</TabsTrigger>
                </TabsList>
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4">
                  <TabsContent value="appearance" className="mt-0"><AppearanceFields draft={draft} update={update}
                    cardCheckoutAvailable={cardCheckoutAvailable} /></TabsContent>
                  <TabsContent value="content" className="mt-0"><ContentFields draft={draft} update={update} /></TabsContent>
                  <TabsContent value="preview" className="mt-0 grid min-w-0 gap-4">
                    <div className="grid min-w-0 gap-2">
                      <label className={labelClass} htmlFor={id + "-stage"}>Tela da prévia</label>
                      <GlideSelect id={id + "-stage"} options={stages} value={stage} size="lg" className="w-full"
                        onChange={(value) => setStage(value === "confirmation" ? "confirmation" : "payment")} />
                    </div>
                    <fieldset className="min-w-0">
                      <legend className={cn(labelClass, "mb-2")}>Largura da prévia</legend>
                      <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
                        <Button type="button" variant={device === "desktop" ? "secondary" : "ghost"}
                          className="h-11 px-2" aria-pressed={device === "desktop"} onClick={() => setDevice("desktop")}>
                          <Monitor aria-hidden="true" /> Desktop
                        </Button>
                        <Button type="button" variant={device === "mobile" ? "secondary" : "ghost"}
                          className="h-11 px-2" aria-pressed={device === "mobile"} onClick={() => setDevice("mobile")}>
                          <Smartphone aria-hidden="true" /> Celular
                        </Button>
                      </div>
                    </fieldset>
                    {previewExample ? (
                      <fieldset className="grid min-w-0 gap-4 border-t border-border pt-4">
                        <legend className="sr-only">Cobrança de exemplo</legend>
                        <div className="grid min-w-0 gap-2">
                          <label className={labelClass} htmlFor={id + "-charge"}>Descrição de exemplo</label>
                          <Input id={id + "-charge"} value={previewExample.chargeTitle} maxLength={80} className="h-11"
                            onChange={(event) => setPreviewExample({ ...previewExample, chargeTitle: event.target.value })} />
                        </div>
                        <div className="grid min-w-0 gap-2">
                          <label className={labelClass} htmlFor={id + "-amount"}>Valor de exemplo</label>
                          <CurrencyInput id={id + "-amount"} valueInCents={previewExample.amountInCents} maxInCents={MAX_PIX_AMOUNT_IN_CENTS}
                            className="text-base" onValueChange={(amountInCents) => setPreviewExample({ ...previewExample, amountInCents })} />
                        </div>
                      </fieldset>
                    ) : null}
                  </TabsContent>
                </div>
              </Tabs>
            </DialogSurface>
          </div>
        </Dialog>
      </div>
    </div>
  );
}

function AppearanceFields({ draft, update, cardCheckoutAvailable }: {
  draft: CheckoutDraft; update: UpdateDraft; cardCheckoutAvailable?: boolean;
}) {
  const id = useId();

  return (
    <div className="grid min-w-0 gap-4">
      <fieldset className="grid min-w-0 gap-1">
        <legend className={cn(labelClass, "mb-2")}>Métodos de pagamento</legend>
        {(["PIX", "CREDIT_CARD"] as const).map((method) => (
          <label key={method} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md border border-border px-3 text-sm">
            <Checkbox checked={draft.paymentMethods.includes(method)}
              onChange={(event) => update("paymentMethods", event.currentTarget.checked
                ? [...draft.paymentMethods, method] : draft.paymentMethods.filter((item) => item !== method))} />
            {method === "PIX" ? "Pix" : "Cartão de crédito"}
          </label>
        ))}
        {!cardCheckoutAvailable && draft.paymentMethods.includes("CREDIT_CARD") && (
          <p className="mt-1 text-pretty text-sm text-muted-foreground">O cartão está disponível na prévia. A emissão depende da habilitação da carteira de recebimento.</p>
        )}
        {!draft.paymentMethods.length && <p role="status" className="mt-1 text-sm text-destructive">Ative pelo menos um método.</p>}
      </fieldset>
      <div className="grid min-w-0 gap-2">
        <label htmlFor={id + "-brand"} className={labelClass}>Nome da marca</label>
        <Input id={id + "-brand"} className="h-11" value={draft.brandName} maxLength={checkoutTextLimits.brandName}
          onChange={(event) => update("brandName", event.target.value)} />
      </div>
      <LogoField logo={draft.logo} format={draft.logoFormat} sizePercent={draft.logoSizePercent} update={update} />
      <fieldset className="min-w-0">
        <legend className={cn(labelClass, "mb-2")}>Cor principal</legend>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {colors.map(({ color, name }) => {
            const selected = draft.accent.toUpperCase() === color;
            return (
              <button key={color} type="button" aria-label={name} aria-pressed={selected} onClick={() => update("accent", color)}
                className={cn("grid size-11 place-items-center rounded-md border border-border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  selected && "border-primary")}>
                <span className="grid size-7 place-items-center rounded-sm text-neutral-950" style={{ backgroundColor: color }}>
                  {selected && <Check className="size-4" aria-hidden="true" />}
                </span>
              </button>
            );
          })}
          <label className="relative grid size-11 shrink-0 place-items-center rounded-md border border-border text-muted-foreground focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring">
            <Pipette className="size-4" aria-hidden="true" />
            <input type="color" aria-label="Cor personalizada" value={draft.accent}
              onChange={(event) => update("accent", event.target.value.toUpperCase())}
              className="absolute inset-0 size-full cursor-pointer opacity-0" />
          </label>
          <output className="text-xs text-muted-foreground tabular-nums">{draft.accent.toUpperCase()}</output>
        </div>
      </fieldset>
      <div className="grid min-w-0 grid-cols-2 items-end gap-3">
        <div className="grid min-w-0 gap-2">
          <label className={labelClass} htmlFor={id + "-theme"}>Tema</label>
          <GlideSelect id={id + "-theme"} size="lg" options={themes} value={draft.theme} className="w-full"
            onChange={(value) => update("theme", checkoutTheme.parse(value))} />
        </div>
        <div className="grid min-w-0 gap-2">
          <label className={labelClass} htmlFor={id + "-font"}>Fonte dos títulos</label>
          <GlideSelect id={id + "-font"} size="lg" options={fonts} value={draft.font} className="w-full"
            onChange={(value) => update("font", checkoutFont.parse(value))} />
        </div>
        <div className="col-span-2 grid min-w-0 gap-2">
          <label className={labelClass} htmlFor={id + "-layout"}>Layout no desktop</label>
          <GlideSelect id={id + "-layout"} size="lg" options={layouts} value={draft.layout} className="w-full"
            onChange={(value) => update("layout", checkoutLayout.parse(value))} />
        </div>
      </div>
    </div>
  );
}

function LogoField({ logo, format, sizePercent, update }: {
  logo: CheckoutDraft["logo"]; format: CheckoutDraft["logoFormat"]; sizePercent: number; update: UpdateDraft;
}) {
  const sizeId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const free = format === "free";

  async function chooseLogo(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!checkoutImageMimeTypes.some((type) => type === file.type) || file.size > checkoutLogoMaxBytes) {
      setError("Escolha um PNG, JPG ou WebP de até 500 KB.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject();
        reader.onerror = () => reject();
        reader.readAsDataURL(file);
      });
      const image = new window.Image();
      image.src = dataUrl;
      await image.decode();
      update("logo", dataUrl);
    } catch {
      setError("Não foi possível abrir a imagem.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid min-w-0 gap-2">
      <span className={labelClass}>Logotipo</span>
      <div className="min-w-0 rounded-lg border border-border">
        <div className="flex min-w-0 flex-wrap items-center gap-2.5 px-3 py-2.5">
          <ImageLoadingSurface state={loading ? "loading" : "ready"}
            className={logo && free ? cn(styles.freeLogoThumbnail, "h-10 w-24 shrink-0") : "size-10 shrink-0 rounded-md bg-muted"}>
            {logo ? <Image src={logo} alt="Logotipo da marca" fill unoptimized className={free ? "object-contain" : "object-cover"} />
              : <div className="grid size-10 place-items-center text-muted-foreground"><ImagePlus aria-hidden="true" className="size-4" /></div>}
          </ImageLoadingSurface>
          <input type="file" ref={input} tabIndex={-1} className="sr-only" aria-label="Arquivo do logotipo"
            accept={checkoutImageMimeTypes.join(",")} onChange={chooseLogo} />
          <Button type="button" variant="ghost" className="h-11 px-2" disabled={loading} onClick={() => input.current?.click()}>
            {logo ? "Trocar imagem" : "Adicionar imagem"}
          </Button>
          {logo && <Button type="button" variant="ghost" className="ml-auto size-11" size="icon" disabled={loading} aria-label="Remover logotipo"
            onClick={() => { update("logo", null); setError(""); }}><X aria-hidden="true" /></Button>}
        </div>
        <div className="flex min-h-11 flex-wrap items-center justify-between gap-2 border-t border-border px-3 py-1.5">
          <span className={labelClass}>Formato</span>
          <div className="flex items-center gap-2.5 text-sm">
            <span aria-hidden="true" className={free ? "text-muted-foreground" : "font-medium"}>Quadrado</span>
            <Switch type="button" aria-label="Logotipo em formato livre" checked={free}
              className="relative after:absolute after:-inset-x-1 after:-inset-y-3"
              onCheckedChange={(checked) => update("logoFormat", checked ? "free" : "square")} />
            <span aria-hidden="true" className={free ? "font-medium" : "text-muted-foreground"}>Livre</span>
          </div>
        </div>
        {logo && <div className="grid gap-1 border-t border-border px-3 pt-2.5 pb-1">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor={sizeId} className={labelClass}>Tamanho do logotipo</label>
            <span className="text-sm text-muted-foreground tabular-nums" aria-hidden="true">{sizePercent}%</span>
          </div>
          <input id={sizeId} type="range" min={checkoutLogoSize.min} max={checkoutLogoSize.max} value={sizePercent}
            aria-valuetext={`${sizePercent}%`} onChange={(event) => update("logoSizePercent", event.currentTarget.valueAsNumber)}
            className="block h-11 w-full cursor-pointer rounded-md accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" />
        </div>}
      </div>
      {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
    </div>
  );
}

function ContentFields({ draft, update }: { draft: CheckoutDraft; update: UpdateDraft }) {
  const id = useId();

  return (
    <div className="grid min-w-0 gap-4">
      {textFields.map((field) => {
        const fieldId = id + "-" + field.key;
        const required = !("optional" in field);
        return (
          <div key={field.key} className="grid min-w-0 gap-2">
            <label htmlFor={fieldId} className={labelClass}>{field.label}</label>
            {"multiline" in field ? (
              <textarea id={fieldId} value={draft[field.key]} maxLength={checkoutTextLimits[field.key]} rows={3} required={required}
                placeholder={field.key === "instructions" ? defaultCheckoutDraft.instructions : undefined}
                className="min-h-20 w-full resize-y rounded-md border border-input bg-card/60 px-3 py-2.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                onChange={(event) => update(field.key, event.target.value)} />
            ) : (
              <Input id={fieldId} value={draft[field.key]} maxLength={checkoutTextLimits[field.key]} className="h-11"
                required={required} onChange={(event) => update(field.key, event.target.value)} />
            )}
          </div>
        );
      })}
    </div>
  );
}
