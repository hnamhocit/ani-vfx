"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { NAVIGATION_PROGRESS_EVENT } from "@/utils/navigation-progress";

export function NavigationProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeKey = `${pathname}?${searchParams.toString()}`;
  const [isVisible, setIsVisible] = useState(false);
  const [progress, setProgress] = useState(0);
  const activeRef = useRef(false);
  const progressRef = useRef(0);
  const routeKeyRef = useRef(routeKey);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const hideTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimers = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    if (hideTimeoutRef.current) clearTimeout(hideTimeoutRef.current);
    intervalRef.current = null;
    hideTimeoutRef.current = null;
  }, []);

  const start = useCallback(() => {
    const wasActive = activeRef.current;
    clearTimers();
    activeRef.current = true;
    setIsVisible(true);
    progressRef.current = wasActive ? Math.max(progressRef.current, 8) : 8;
    setProgress(progressRef.current);
    intervalRef.current = setInterval(() => {
      if (progressRef.current >= 90) {
        if (intervalRef.current) clearInterval(intervalRef.current);
        intervalRef.current = null;
        return;
      }

      progressRef.current = Math.min(
        90,
        progressRef.current + Math.max(1, (90 - progressRef.current) * 0.08),
      );
      setProgress(progressRef.current);
    }, 120);
    hideTimeoutRef.current = setTimeout(() => {
      activeRef.current = false;
      clearTimers();
      progressRef.current = 0;
      setIsVisible(false);
      setProgress(0);
    }, 15000);
  }, [clearTimers]);

  const finish = useCallback(() => {
    if (!activeRef.current) return;
    activeRef.current = false;
    clearTimers();
    progressRef.current = 100;
    setProgress(100);
    hideTimeoutRef.current = setTimeout(() => {
      setIsVisible(false);
      progressRef.current = 0;
      setProgress(0);
      hideTimeoutRef.current = null;
    }, 180);
  }, [clearTimers]);

  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      if (!(event.target instanceof Element)) return;
      if (
        event.target.closest("button, input, select, textarea, [role='button']")
      ) {
        return;
      }
      const anchor = event.target.closest<HTMLAnchorElement>("a[href]");
      if (
        !anchor ||
        anchor.hasAttribute("download") ||
        (anchor.target && anchor.target !== "_self")
      ) {
        return;
      }

      const destination = new URL(anchor.href, window.location.href);
      if (destination.origin !== window.location.origin) return;
      if (
        destination.pathname === window.location.pathname &&
        destination.search === window.location.search
      ) {
        return;
      }

      window.dispatchEvent(new Event(NAVIGATION_PROGRESS_EVENT));
    };

    const handleNavigationStart = () => start();
    document.addEventListener("click", handleClick, true);
    window.addEventListener("popstate", handleNavigationStart);
    window.addEventListener(NAVIGATION_PROGRESS_EVENT, handleNavigationStart);

    return () => {
      document.removeEventListener("click", handleClick, true);
      window.removeEventListener("popstate", handleNavigationStart);
      window.removeEventListener(
        NAVIGATION_PROGRESS_EVENT,
        handleNavigationStart,
      );
    };
  }, [start]);

  useEffect(() => {
    if (routeKeyRef.current === routeKey) return;
    routeKeyRef.current = routeKey;
    finish();
  }, [finish, routeKey]);

  useEffect(() => clearTimers, [clearTimers]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[2px]"
    >
      <div
        className={`h-full bg-[#7950f2] shadow-[0_0_8px_#7950f2] transition-[width,opacity] duration-150 ease-out ${isVisible ? "opacity-100" : "opacity-0"}`}
        style={{ width: `${progress}%` }}
      />
    </div>
  );
}
