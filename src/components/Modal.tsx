"use client";

import { useEffect } from "react";
import s from "./Modal.module.css";

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className={s.backdrop} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={s.modal} role="dialog" aria-modal="true" aria-label={title}>
        <h2 className={s.title}>{title}</h2>
        {children}
      </div>
    </div>
  );
}

/** Text + right-aligned buttons, the usual modal body. */
export function ModalText({ children }: { children: React.ReactNode }) {
  return <p className={s.text}>{children}</p>;
}
export function ModalActions({ children }: { children: React.ReactNode }) {
  return <div className={s.actions}>{children}</div>;
}
