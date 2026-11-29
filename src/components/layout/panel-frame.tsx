"use client";

import { createContext, useContext, useLayoutEffect, useRef, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { SessionMonitor } from "@/features/auth/components/session-monitor";
import { checkoutPath } from "@/features/checkout/checkout";
import { cn } from "@/lib/utils";

type PanelKind = "admin" | "merchant";
const EnclosingPanel = createContext<PanelKind | undefined>(undefined);

function PanelContent({ children, hasBottomNav }: { children: ReactNode; hasBottomNav: boolean }) {
  const pathname = usePathname();
  const fullWidth = pathname === checkoutPath;
  const content = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    if (content.current) content.current.scrollTop = 0;
  }, [pathname]);

  return (
    <main ref={content} data-panel-content className={cn("relative min-h-0 flex-1",
      fullWidth
        ? cn("flex flex-col overflow-hidden", hasBottomNav && "mb-16 lg:mb-0")
        : "overflow-y-auto px-4 py-5 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:px-6 sm:py-7 lg:px-8 lg:py-8 lg:pb-12")}>
      <div className={fullWidth ? "flex min-h-0 w-full flex-1 flex-col" : "mx-auto w-full max-w-[1440px] space-y-8 animate-in fade-in-50 duration-150"}>
        {children}
      </div>
    </main>
  );
}

export function PanelFrame({
  notice,
  sidebar,
  topbar,
  bottomNav,
  children,
  className,
  kind,
}: {
  notice?: ReactNode;
  sidebar: ReactNode;
  topbar: ReactNode;
  bottomNav?: ReactNode;
  children: ReactNode;
  className?: string;
  kind?: PanelKind;
}) {
  const parent = useContext(EnclosingPanel);
  if (kind && parent === kind) return children;

  return (
    <EnclosingPanel value={kind}>
      {kind && <SessionMonitor />}
      <div data-panel-frame className={cn("flex h-dvh w-full flex-col overflow-hidden bg-background", className)}>
        {notice && <div className="contents" data-panel-chrome>{notice}</div>}
        <div className="flex min-h-0 flex-1 overflow-hidden">
          <div className="contents" data-panel-chrome>{sidebar}</div>
          <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
            <div className="contents" data-panel-chrome>{topbar}</div>
            <PanelContent hasBottomNav={Boolean(bottomNav)}>{children}</PanelContent>
            {bottomNav && <div className="contents" data-panel-chrome>{bottomNav}</div>}
          </div>
        </div>
      </div>
    </EnclosingPanel>
  );
}

export function PanelTopbarFrame({ children }: { children: ReactNode }) {
  return (
    <header className="sticky top-0 z-40 flex h-16 shrink-0 items-center justify-between gap-2 border-b border-border bg-card px-4 sm:gap-4 sm:px-6 lg:px-8">
      {children}
    </header>
  );
}
