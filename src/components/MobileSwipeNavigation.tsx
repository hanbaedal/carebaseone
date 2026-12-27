"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "@/i18n/navigation";
import { normalizePublicPath, sectionNavForPath } from "@/lib/section-nav";
import { headerNav } from "@/lib/site";

function swipeTargets(path: string): { prev?: string; next?: string } {
  const mainIndex = headerNav.findIndex((item) => item.href === path);
  if (mainIndex >= 0) {
    return {
      prev: headerNav[mainIndex - 1]?.href,
      next: headerNav[mainIndex + 1]?.href,
    };
  }

  const ctx = sectionNavForPath(path);
  if (!ctx || ctx.onHub) return {};
  return {
    prev: ctx.prev?.href,
    next: ctx.next?.href,
  };
}

export function MobileSwipeNavigation() {
  const pathname = usePathname() ?? "";
  const path = normalizePublicPath(pathname);
  const router = useRouter();
  const { prev: prevHref, next: nextHref } = swipeTargets(path);

  useEffect(() => {
    if (!prevHref && !nextHref) return;

    let start: { x: number; y: number; id: number; time: number } | null = null;
    let navigating = false;
    let resetTimer: ReturnType<typeof setTimeout> | undefined;
    let suppressClick = false;
    let clickTimer: ReturnType<typeof setTimeout> | undefined;

    const blocked = (target: EventTarget | null) => {
      if (!(target instanceof Element)) return true;
      if (document.querySelector('[role="dialog"], [aria-modal="true"]')) return true;
      if (
        target.closest(
          'header, footer, form, input, textarea, select, video, audio, iframe, canvas, [contenteditable="true"], [data-swipe-local], nav[aria-label="SNS 바로가기"]',
        )
      ) {
        return true;
      }
      let node: Element | null = target;
      while (node && node !== document.body && node !== document.documentElement) {
        const overflowX = window.getComputedStyle(node).overflowX;
        if (
          (overflowX === "auto" || overflowX === "scroll") &&
          node.scrollWidth > node.clientWidth + 1
        ) {
          return true;
        }
        node = node.parentElement;
      }
      return false;
    };

    const onStart = (event: TouchEvent) => {
      start = null;
      suppressClick = false;
      if (navigating || event.touches.length !== 1) return;
      if (!window.matchMedia("(max-width: 1023px), (pointer: coarse)").matches) return;
      if (window.visualViewport && window.visualViewport.scale > 1.01) return;
      const touch = event.touches[0];
      // 화면 가장자리에서 시작하는 브라우저 뒤로 가기 제스처는 유지합니다.
      if (touch.clientX < 24 || touch.clientX > window.innerWidth - 24) return;
      if (blocked(event.target)) return;
      start = {
        x: touch.clientX,
        y: touch.clientY,
        id: touch.identifier,
        time: Date.now(),
      };
    };

    const onMove = (event: TouchEvent) => {
      if (!start) return;
      if (event.touches.length !== 1) {
        start = null;
        return;
      }
      const touch = event.touches[0];
      const dx = Math.abs(touch.clientX - start.x);
      const dy = Math.abs(touch.clientY - start.y);
      if (dy > 20 && dy > dx) start = null;
    };

    const onEnd = (event: TouchEvent) => {
      const initial = start;
      start = null;
      if (!initial || navigating) return;
      const touch = Array.from(event.changedTouches).find((t) => t.identifier === initial.id);
      if (!touch || Date.now() - initial.time > 1000) return;
      const dx = touch.clientX - initial.x;
      const dy = touch.clientY - initial.y;
      if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      if (window.getSelection()?.toString()) return;
      if (document.querySelector('[role="dialog"], [aria-modal="true"]')) return;

      const href = dx < 0 ? nextHref : prevHref;
      if (!href) return;

      suppressClick = true;
      clearTimeout(clickTimer);
      clickTimer = setTimeout(() => {
        suppressClick = false;
      }, 500);
      navigating = true;
      resetTimer = setTimeout(() => {
        navigating = false;
      }, 1500);
      router.push(href);
    };

    const onCancel = () => {
      start = null;
    };

    const onClick = (event: MouseEvent) => {
      if (!suppressClick) return;
      suppressClick = false;
      event.preventDefault();
      event.stopPropagation();
    };

    document.addEventListener("touchstart", onStart, { passive: true });
    document.addEventListener("touchmove", onMove, { passive: true });
    document.addEventListener("touchend", onEnd, { passive: true });
    document.addEventListener("touchcancel", onCancel, { passive: true });
    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("touchstart", onStart);
      document.removeEventListener("touchmove", onMove);
      document.removeEventListener("touchend", onEnd);
      document.removeEventListener("touchcancel", onCancel);
      document.removeEventListener("click", onClick, true);
      clearTimeout(resetTimer);
      clearTimeout(clickTimer);
    };
  }, [path, prevHref, nextHref, router]);

  return null;
}
