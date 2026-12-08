"use client";

import { useDevelopmentFeatures } from "@/providers/app-providers";
import { useRef, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, Ellipsis, List, Plus, Webhook } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Empty } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { IntegrationHeading } from "@/features/integrations/components/integration-heading";
import { webhookLogsPath } from "@/features/integrations/navigation";
import { sandboxWebhookGateway, sandboxWebhookKey } from "../sandbox-webhook-gateway";
import type { SandboxWebhook } from "../sandbox-webhooks";
import { newWebhookPath, webhookEventGroups, webhookEvents, webhooksPath } from "../webhooks";
import { SandboxWebhookActionDialog, type WebhookReview } from "./sandbox-webhook-action-dialog";
import { SandboxWebhookBadge, SandboxWebhookFallback } from "./sandbox-webhook-state";

function WebhookEventsDialog({ webhook }: { webhook: SandboxWebhook }) {
  const count = webhook.eventTypes.length;
  const label = `${count} ${count === 1 ? "evento" : "eventos"}`;

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button type="button" variant="ghost" className="min-h-11 gap-1.5 px-2.5 tabular-nums"
          aria-label={`Ver ${label} de ${webhook.name}`}>
          {label}<ChevronRight aria-hidden="true" className="text-muted-foreground" />
        </Button>
      </DialogTrigger>
      <DialogContent aria-describedby={undefined}
        className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-y-auto">
        <DialogHeader className="min-w-0 pr-8 text-left">
          <DialogTitle className="text-balance wrap-anywhere">Eventos de {webhook.name}</DialogTitle>
        </DialogHeader>
        <div className="grid divide-y divide-border">
          {webhookEventGroups.map((group) => {
            const selected = webhook.eventTypes.filter((event) => webhookEvents[event].group === group.id);
            if (!selected.length) return null;
            return (
              <section key={group.id} className="grid gap-2 py-3 first:pt-0 last:pb-0">
                <h3 className="text-balance text-sm font-medium">{group.label}</h3>
                <ul className="grid gap-1.5 text-sm text-muted-foreground">
                  {selected.map((event) => <li key={event}>{webhookEvents[event].label}</li>)}
                </ul>
              </section>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function SandboxWebhooksList({ accountId, canManage = true }: { accountId: string; canManage?: boolean }) {
  const development = useDevelopmentFeatures();
  const list = useQuery({
    queryKey: sandboxWebhookKey(accountId),
    queryFn: ({ signal }) => sandboxWebhookGateway.list(signal),
    retry: false,
  });
  const [review, setReview] = useState<WebhookReview | null>(null);
  const menu = useRef<HTMLButtonElement | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const openingConfirmation = useRef(false);

  function action(webhook: SandboxWebhook, kind: "pause" | "enable" | "resume" | "delete") {
    openingConfirmation.current = true;
    setReview({ name: webhook.name, action: { kind, id: webhook.id, version: webhook.version } });
  }

  async function copyUrl(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      toast.success("URL copiada.");
    } catch {
      toast.error("Não foi possível copiar a URL.");
    }
  }

  return (
    <div className="grid min-w-0 gap-5">
      <IntegrationHeading title="Webhooks" description="Gerencie os destinos que recebem eventos do Slopay."
        action={canManage && list.data?.connected && <Button asChild className="h-11 w-full sm:w-auto">
          <Link href={newWebhookPath}><Plus aria-hidden="true" data-icon="inline-start" /> Novo webhook</Link>
        </Button>} />

      {list.isPending ? (
        <div aria-busy="true" aria-label="Carregando webhooks" className="@container grid min-w-0 gap-3">
          <div className="flex h-11 items-center justify-between" aria-hidden="true">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-11 w-28" />
          </div>
          <div className="grid min-w-0 gap-3 @3xl:grid-cols-2" aria-hidden="true">
            <Card className="grid gap-3 p-4 sm:p-5">
              <Skeleton className="h-10 w-56 max-w-full" />
              <Skeleton className="h-5 w-40 max-w-full" />
              <Skeleton className="mt-1 h-7 w-24" />
            </Card>
          </div>
        </div>
      ) : !list.data?.connected ? (
        <SandboxWebhookFallback development={development} error={list.error} unlinked={list.data?.connected === false}
          retry={() => void list.refetch()} />
      ) : (
        <section aria-labelledby="webhook-destinations" className="@container grid min-w-0 gap-3">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <h2 id="webhook-destinations" ref={heading} tabIndex={-1} className="text-balance text-lg font-semibold">Destinos cadastrados</h2>
            <Button asChild variant="outline" className="h-11">
              <Link href={webhookLogsPath}><List aria-hidden="true" /> Ver entregas</Link>
            </Button>
          </div>
          {!list.data.webhooks.length ? (
            <Card>
              <Empty icon={<Webhook aria-hidden="true" />} className="border-0" title="Nenhum webhook cadastrado" />
            </Card>
          ) : (
            <ul role="list" className="grid min-w-0 gap-3 @3xl:grid-cols-2">
              {list.data.webhooks.map((webhook) => (
                <li key={webhook.id} className="min-w-0">
                  <Card className="flex h-full min-w-0 flex-col">
                    <div className="flex min-w-0 items-start justify-between gap-2 px-4 pt-4 sm:px-5">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-secondary text-muted-foreground">
                          <Webhook aria-hidden="true" className="size-4" />
                        </span>
                        <div className="grid min-w-0 gap-0.5">
                          <h3 className="text-balance wrap-anywhere font-semibold leading-snug">
                            <Link className="rounded-sm hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                              href={`${webhooksPath}/${webhook.id}`}>{webhook.name}</Link>
                          </h3>
                          <p title={webhook.endpointUrl} className="truncate font-mono text-xs text-muted-foreground">{webhook.endpointUrl}</p>
                        </div>
                      </div>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button type="button" size="icon" variant="ghost" className="-mr-1 size-11 shrink-0 text-muted-foreground"
                            aria-label={`Ações de ${webhook.name}`} onFocus={(event) => { menu.current = event.currentTarget; }}>
                            <Ellipsis aria-hidden="true" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" onCloseAutoFocus={(event) => {
                          if (openingConfirmation.current) event.preventDefault();
                        }}>
                          <DropdownMenuItem asChild><Link href={`${webhooksPath}/${webhook.id}`}>{!canManage ? "Ver destino" : webhook.verifiedAt ? "Editar destino" : "Verificar destino"}</Link></DropdownMenuItem>
                          <DropdownMenuItem asChild><Link href={`${webhookLogsPath}&destino=${webhook.id}`}>Ver entregas</Link></DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => void copyUrl(webhook.endpointUrl)}>Copiar URL</DropdownMenuItem>
                          {canManage && webhook.verifiedAt && <DropdownMenuItem onSelect={() => action(webhook, webhook.enabled ? "pause" : "enable")}>
                            {webhook.enabled ? "Pausar" : "Habilitar"}
                          </DropdownMenuItem>}
                          {canManage && webhook.verifiedAt && webhook.enabled && webhook.interruptedAt &&
                            <DropdownMenuItem onSelect={() => action(webhook, "resume")}>Reativar fila</DropdownMenuItem>}
                          {canManage && <>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem className="text-destructive" onSelect={() => action(webhook, "delete")}>Excluir webhook</DropdownMenuItem>
                          </>}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 pb-4 pt-3 sm:px-5">
                      <SandboxWebhookBadge webhook={webhook} />
                      <p className="text-pretty text-xs text-muted-foreground"><span className="sr-only">Modo de entrega: </span>
                        {webhook.deliveryMode === "SEQUENTIAL" ? "Sequencial" : "Não sequencial"}
                      </p>
                    </div>
                    <div className="mt-auto border-t border-border px-2 py-0.5 sm:px-3">
                      <WebhookEventsDialog webhook={webhook} />
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {canManage && review && <SandboxWebhookActionDialog accountId={accountId} review={review}
        onClose={() => { openingConfirmation.current = false; setReview(null); }}
        restoreFocus={() => (menu.current?.isConnected ? menu.current : heading.current)?.focus()} />}
    </div>
  );
}

