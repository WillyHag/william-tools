"use client";

import { useEffect, useRef, type ReactNode } from "react";

export function MobileMenu({ children }: { children: ReactNode }) {
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const element = menu.current!;
    function dismiss(event: Event) {
      if (event.target instanceof Node && !element.contains(event.target)) element.open = false;
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape" && element.open) {
        element.open = false;
        element.querySelector("summary")?.focus();
      }
    }
    document.addEventListener("keydown", escape);
    document.addEventListener("click", dismiss);
    document.addEventListener("focusin", dismiss);
    return () => {
      document.removeEventListener("keydown", escape);
      document.removeEventListener("click", dismiss);
      document.removeEventListener("focusin", dismiss);
    };
  }, []);

  return (
    <details className="menu" ref={menu}>
      <summary>Meny <i aria-hidden="true" /></summary>
      <nav aria-label="Mobilmeny" onClick={event => {
        if (event.target instanceof Element && event.target.closest("a") && menu.current) {
          menu.current.open = false;
        }
      }}>{children}</nav>
    </details>
  );
}
