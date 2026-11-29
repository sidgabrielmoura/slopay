"use client";

import * as Collapsible from "@radix-ui/react-collapsible";
import { ChevronDown, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { panelNavItemClass } from "./integration-navigation";
import styles from "./sidebar.module.css";

export type PanelNavLink = { title: string; path: string; icon: LucideIcon };

export function PanelNavDisclosure({ title, icon: Icon, links, compact = false, onExpand, onNavigate }: {
  title: string;
  icon: LucideIcon;
  links: readonly PanelNavLink[];
  compact?: boolean;
  onExpand?: () => void;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const active = links.some((link) => pathname === link.path);
  const [choice, setChoice] = useState<{ pathname: string | null; open: boolean }>();
  const open = !compact && (choice?.open === true || (active && choice?.pathname !== pathname));
  const trigger = (
    <Collapsible.Trigger type="button" aria-label={title} className={cn(panelNavItemClass,
      "w-full text-left", active ? "text-sidebar-accent-foreground" : "text-sidebar-foreground hover:bg-sidebar-accent/50 hover:text-foreground")}>
      <Icon aria-hidden="true" className={cn("size-4 shrink-0", active ? "text-primary" : "text-muted-foreground")} />
      <span aria-hidden="true" className={cn(styles.label, "truncate")}>{title}</span>
      <ChevronDown aria-hidden="true" className={cn(styles.disclosureChevron, "ml-auto size-4 shrink-0 text-muted-foreground")} />
    </Collapsible.Trigger>
  );

  return (
    <Collapsible.Root className={styles.disclosure} open={open} onOpenChange={(next) => {
      if (compact) onExpand?.();
      setChoice({ pathname, open: next });
    }}>
      <TooltipProvider delayDuration={150}>
        <Tooltip>
          <TooltipTrigger asChild>{trigger}</TooltipTrigger>
          {compact && <TooltipContent side="right" className="font-medium">{title}</TooltipContent>}
        </Tooltip>
      </TooltipProvider>
      <Collapsible.Content forceMount inert={!open} aria-hidden={!open || undefined} className={styles.disclosurePanel}>
        <div className={styles.disclosureInner}>
          <ul className="ml-5 space-y-1 border-l border-sidebar-border py-1 pl-2">
            {links.map(({ title, path, icon: LinkIcon }) => {
              const current = pathname === path;
              return <li key={path}>
                <Link href={path} prefetch={false} scroll={false} onNavigate={onNavigate}
                  aria-current={current ? "page" : undefined} className={cn(panelNavItemClass, "min-h-11 gap-2",
                    current ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground" : "text-sidebar-foreground hover:bg-sidebar-accent/50 hover:text-foreground")}>
                  <LinkIcon aria-hidden="true" className={cn("size-4 shrink-0", current ? "text-primary" : "text-muted-foreground")} />
                  <span className="truncate">{title}</span>
                </Link>
              </li>;
            })}
          </ul>
        </div>
      </Collapsible.Content>
    </Collapsible.Root>
  );
}
