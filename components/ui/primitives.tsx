"use client";

import {
  useLayoutEffect,
  useRef,
  type ComponentProps,
  type ReactNode,
} from "react";
import {
  AlertCircle,
  CheckCircle2,
  Inbox,
  Lock,
  WifiOff,
  X,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

export function Button({
  className,
  type = "button",
  ...props
}: ComponentProps<"button">) {
  return <button type={type} className={cn("btn", className)} {...props} />;
}

export function Field({
  label,
  error,
  id,
  ...props
}: ComponentProps<"input"> & { label: string; error?: string; id: string }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        {...props}
        id={id}
        aria-invalid={!!error}
        aria-describedby={error ? id + "-error" : undefined}
      />
      {error && (
        <span id={id + "-error"} role="alert">
          {error}
        </span>
      )}
    </div>
  );
}

export function Modal({
  title,
  close,
  children,
  drawer = false,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  drawer?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    const trigger = document.activeElement;
    el.showModal();
    return () => {
      el.close();
      if (trigger instanceof HTMLElement) trigger.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={drawer ? "drawer" : ""}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="dialog-inner">
        <div className="row">
          <h2>{title}</h2>
          <Button className="icon" aria-label="Close" onClick={close}>
            <X />
          </Button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function Reveal({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0.85, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduce ? 0 : 0.16 }}
    >
      {children}
    </motion.div>
  );
}

export const states = {
  Loading: [Inbox, "Loading records…"],
  Empty: [Inbox, "No matching records"],
  Error: [AlertCircle, "Could not load records"],
  Offline: [WifiOff, "You’re offline"],
  Forbidden: [Lock, "Access restricted"],
  Success: [CheckCircle2, "Preview updated"],
} as const;

export function Feedback({
  state,
  children,
}: {
  state: keyof typeof states;
  children?: ReactNode;
}) {
  const [Icon, message] = states[state];
  return (
    <div className="feedback">
      <div role={state === "Error" ? "alert" : "status"}>
        {state === "Loading" ? (
          <div className="skeleton" />
        ) : (
          <Icon aria-hidden />
        )}
        {message}
      </div>
      {children}
    </div>
  );
}

export function DataTable({
  headers,
  rows,
  label,
}: {
  headers: string[];
  rows: ReactNode[][];
  label: string;
}) {
  return (
    <table aria-label={label}>
      <thead>
        <tr>
          {headers.map((h) => (
            <th key={h} scope="col">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => (
          <tr key={i}>
            {row.map((cell, j) => (
              <td key={headers[j]} data-label={headers[j]}>
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
