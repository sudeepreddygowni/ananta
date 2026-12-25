"use client";
import { useEffect, useImperativeHandle, useRef, useState, type HTMLAttributes, type Ref } from "react";

/**
 * A part of the page that may scroll by itself. People who use a keyboard need to reach it to scroll, so it takes a Tab stop,
 * but only while something is out of view. Name it with aria-label or aria-labelledby.
 */
export function ScrollRegion({ box, ...p }: HTMLAttributes<HTMLDivElement> & { box?: Ref<HTMLDivElement> }) {
  const own = useRef<HTMLDivElement>(null), [scrolls, setScrolls] = useState(true);
  useImperativeHandle(box, () => own.current!, []);
  useEffect(() => {
    const el = own.current!, look = () => setScrolls(el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1), size = new ResizeObserver(look), inside = new MutationObserver(look);
    size.observe(el); for (const c of el.children) size.observe(c);
    inside.observe(el, { childList: true, subtree: true, characterData: true });
    return () => { size.disconnect(); inside.disconnect(); };
  }, []);
  return <div {...p} role="region" tabIndex={scrolls ? 0 : undefined} ref={own} />;
}
