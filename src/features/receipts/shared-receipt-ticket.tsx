"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { LoadingConfirmation } from "@/components/ui/loading-indicator";
import { Skeleton } from "@/components/ui/skeleton";
import { SkeletonReveal } from "@/components/ui/skeleton-reveal";
import { ApiError } from "@/lib/api-client";
import { fetchSharedReceipt, receiptLinkUnavailable, shareTokenSchema, sharedReceiptUnavailable, type SharedReceipt } from "./pix-receipt-share";
import { PixReceiptDocument, PixReceiptTicket, receiptDetails, receiptFooter, receiptHeader, receiptSummary } from "./pix-receipt-ticket";
import receiptStyles from "./receipts.module.css";
import styles from "./shared-receipt.module.css";

type ReceiptState =
  | { status: "loading" }
  | { status: "error"; message: string; retry: boolean }
  | { status: "ready"; data: SharedReceipt };

export function SharedReceiptTicket() {
  const [state, setState] = useState<ReceiptState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let request: AbortController | undefined;
    function load() {
      request?.abort();
      const token = shareTokenSchema.safeParse(window.location.hash.slice(1));
      if (!token.success) {
        setState({ status: "error", message: receiptLinkUnavailable, retry: false });
        return;
      }

      const controller = new AbortController();
      request = controller;
      setState({ status: "loading" });
      void fetchSharedReceipt(token.data, controller.signal).then((data) => {
        if (!controller.signal.aborted) setState({ status: "ready", data });
      }, (error: unknown) => {
        if (controller.signal.aborted) return;
        const missing = error instanceof ApiError && error.status === 404;
        setState({ status: "error", message: missing ? receiptLinkUnavailable : sharedReceiptUnavailable, retry: !missing });
      });
    }
    load();
    window.addEventListener("hashchange", load);
    return () => {
      request?.abort();
      window.removeEventListener("hashchange", load);
    };
  }, [attempt]);

  return (
    <PixReceiptTicket>
      {state.status === "loading" && <p role="status" className="sr-only">Abrindo comprovante…</p>}
      <SkeletonReveal flow className={receiptStyles.reveal} revealed={state.status !== "loading"} skeleton={<ReceiptDocumentSkeleton />}>
        {state.status === "ready" && <PixReceiptDocument data={state.data} />}
        {state.status === "error" && (
          <div role="alert" className="grid justify-items-center gap-3 px-6 py-9 text-center">
            <LoadingConfirmation outcome="failure" size={44} />
            <h1 className="text-balance text-xl font-semibold">Comprovante indisponível</h1>
            <p className="text-pretty text-sm text-muted-foreground">{state.message}</p>
            {state.retry && (
              <Button type="button" variant="outline" className={styles.action} onClick={() => setAttempt((value) => value + 1)}>
                Tentar novamente
              </Button>
            )}
          </div>
        )}
      </SkeletonReveal>
    </PixReceiptTicket>
  );
}

function ReceiptDocumentSkeleton() {
  return (
    <div data-receipt-ticket-skeleton>
      <div className={receiptHeader}>
        <Skeleton className="h-5 w-16 animate-none" />
        <Skeleton className="size-11 animate-none rounded-full" />
        <Skeleton className="h-7 w-40 animate-none" />
        <Skeleton className="h-5 w-44 animate-none" />
        <Skeleton className="h-5 w-52 max-w-full animate-none" />
      </div>
      <div className={styles.perforation} />
      <div className={receiptDetails}>
        <div className={receiptSummary}>
          <div className="grid gap-1">
            <Skeleton className="h-4 w-20 animate-none" />
            <Skeleton className="h-8 w-32 animate-none" />
          </div>
          <div className="grid gap-1 sm:justify-items-end">
            <Skeleton className="h-4 w-24 animate-none" />
            <Skeleton className="h-5 w-28 animate-none" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="grid gap-1">
            <Skeleton className="h-4 w-16 max-w-full animate-none" />
            <Skeleton className="h-5 w-20 max-w-full animate-none" />
          </div>
          <div className="grid gap-1">
            <Skeleton className="h-4 w-20 max-w-full animate-none" />
            <Skeleton className="h-5 w-24 max-w-full animate-none" />
          </div>
        </div>
        <div className="flex gap-3 rounded-lg bg-muted p-3">
          <Skeleton className="size-5 shrink-0 animate-none" />
          <div className="grid min-w-0 flex-1 gap-2">
            <Skeleton className="h-3 w-44 max-w-full animate-none" />
            <Skeleton className="h-4 w-32 max-w-full animate-none" />
            <Skeleton className="h-4 w-28 max-w-full animate-none" />
          </div>
        </div>
      </div>
      <div className={styles.perforation} />
      <div className={receiptFooter}>
        <div className="grid min-w-0 gap-1">
          <Skeleton className="h-4 w-36 max-w-full animate-none" />
          <Skeleton className="h-5 w-44 max-w-full animate-none" />
        </div>
        <div className="grid min-w-0 gap-1">
          <Skeleton className="h-4 w-40 max-w-full animate-none" />
          <Skeleton className="h-5 w-60 max-w-full animate-none" />
        </div>
        <Skeleton className="h-11 w-60 max-w-full animate-none" />
        <Skeleton className="h-4 w-44 max-w-full animate-none" />
      </div>
    </div>
  );
}
