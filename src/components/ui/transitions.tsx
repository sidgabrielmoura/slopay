"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import styles from "./transitions.module.css";

/* React wrappers for the Transitions.dev snippets in transitions.module.css.
   Each one reads its timing from the CSS tokens and skips the motion when the
   device or the panel preference asks for reduced motion. */

function cssMs(name: string, fallback: number) {
  const value = parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name));
  return Number.isFinite(value) ? value : fallback;
}

export function motionReduced() {
  return document.documentElement.classList.contains("reduce-motion") ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** 04 Text states swap: the old status exits up, the new one enters from below. */
export function TextStatesSwap({ text, className }: { text: string; className?: string }) {
  const element = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(text);
  const [phase, setPhase] = useState<"idle" | "exit" | "enter">("idle");

  useEffect(() => {
    if (text === shown) return;
    if (motionReduced()) {
      setShown(text);
      return;
    }
    setPhase("exit");
    const timer = window.setTimeout(() => {
      setShown(text);
      setPhase("enter");
    }, cssMs("--text-swap-dur", 150));
    return () => window.clearTimeout(timer);
  }, [text, shown]);

  useLayoutEffect(() => {
    if (phase !== "enter" || !element.current) return;
    void element.current.offsetHeight; // commit the start position before it transitions back
    setPhase("idle");
  }, [phase]);

  return (
    <span ref={element} className={cn(styles["t-text-swap"], phase === "exit" && styles["is-exit"],
      phase === "enter" && styles["is-enter-start"], className)}>
      {shown}
    </span>
  );
}

/** 34 Text swap soft: old and new text cross-blur in the same place. */
export function TextSoft({ text, className }: { text: string; className?: string }) {
  const [swap, setSwap] = useState<{ from: string; to: string; running: boolean } | null>(null);
  const [shown, setShown] = useState(text);

  useEffect(() => {
    if (text === shown) return;
    if (motionReduced()) {
      setShown(text);
      return;
    }
    setSwap({ from: shown, to: text, running: false });
    setShown(text);
  }, [text, shown]);

  useLayoutEffect(() => {
    if (!swap || swap.running) return;
    const frame = requestAnimationFrame(() => setSwap(current => current && { ...current, running: true }));
    return () => cancelAnimationFrame(frame);
  }, [swap]);

  useEffect(() => {
    if (!swap?.running) return;
    const timer = window.setTimeout(() => setSwap(null), cssMs("--text-soft-dur", 200) + 40);
    return () => window.clearTimeout(timer);
  }, [swap]);

  if (!swap) return <span className={className}>{shown}</span>;
  return (
    <span className={cn(styles["t-text-soft"], swap.running && styles["is-swapping"], className)}>
      <span className={styles["t-text-soft-old"]} aria-hidden="true">{swap.from}</span>
      <span className={styles["t-text-soft-new"]}>{swap.to}</span>
    </span>
  );
}

/** 33 Text morph: the shared letters stay; only the part that changes cross-blurs. */
export function TextMorph({ text, className }: { text: string; className?: string }) {
  const [morph, setMorph] = useState<{ from: string; to: string; running: boolean } | null>(null);
  const [shown, setShown] = useState(text);

  useEffect(() => {
    if (text === shown) return;
    if (motionReduced()) {
      setShown(text);
      return;
    }
    setMorph({ from: shown, to: text, running: false });
    setShown(text);
  }, [text, shown]);

  useLayoutEffect(() => {
    if (!morph || morph.running) return;
    const frame = requestAnimationFrame(() => setMorph(current => current && { ...current, running: true }));
    return () => cancelAnimationFrame(frame);
  }, [morph]);

  useEffect(() => {
    if (!morph?.running) return;
    const timer = window.setTimeout(() => setMorph(null), cssMs("--text-morph-dur", 180) + 40);
    return () => window.clearTimeout(timer);
  }, [morph]);

  if (!morph) return <span className={cn(styles["t-morph"], className)}>{shown}</span>;
  const { from, to } = morph;
  let start = 0;
  while (start < from.length && start < to.length && from[start] === to[start]) start++;
  let end = 0;
  while (end < from.length - start && end < to.length - start &&
    from[from.length - 1 - end] === to[to.length - 1 - end]) end++;
  return (
    <span className={cn(styles["t-morph"], className)}>
      {to.slice(0, start)}
      <span className={cn(styles["t-morph-swap"], morph.running && styles["is-morphing"])}>
        <span className={styles["t-morph-old"]} aria-hidden="true">{from.slice(start, from.length - end)}</span>
        <span className={styles["t-morph-new"]}>{to.slice(start, to.length - end)}</span>
      </span>
      {to.slice(to.length - end)}
    </span>
  );
}

/** 09 Icon swap: both icons share one cell and cross-fade with blur and scale. */
export function IconSwap({ showSecond, first, second, className }: {
  showSecond: boolean; first: ReactNode; second: ReactNode; className?: string;
}) {
  return (
    <span className={cn(styles["t-icon-swap"], className)} data-state={showSecond ? "b" : "a"} aria-hidden="true">
      <span className={styles["t-icon"]} data-icon="a">{first}</span>
      <span className={styles["t-icon"]} data-icon="b">{second}</span>
    </span>
  );
}

/** 12 Error state shake: replay the shake on the field wrapper after an invalid submit. */
export function useErrorShake<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const timer = useRef<number>(undefined);
  const shake = useCallback(() => {
    const element = ref.current;
    if (!element || motionReduced()) return;
    element.classList.remove(styles["is-shaking"]);
    void element.offsetWidth; // replay from a clean baseline
    element.classList.add(styles["is-shaking"]);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => element.classList.remove(styles["is-shaking"]),
      cssMs("--shake-dur-a", 80) * 2 + cssMs("--shake-dur-b", 60) * 2 + 20);
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return { ref, shake, className: styles["t-input"] };
}

/** 15 Shimmer text: a looping highlight on a waiting label, paused off screen. */
export function ShimmerText({ text, className }: { text: string; className?: string }) {
  const element = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const node = element.current;
    if (!node || typeof IntersectionObserver !== "function") return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry) node.toggleAttribute("data-offscreen", !entry.isIntersecting);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return <span ref={element} className={cn(styles["t-shimmer"], className)} data-text={text}>{text}</span>;
}
