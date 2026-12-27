import type { ComponentProps, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Button, Feedback, Field, Modal } from "@/components/ui/primitives";

type Content = { children: ReactNode };
type Titled = Content & { title: string };
type Overlay = Titled & { close: () => void };

export function PageHeader({ title, children }: Titled) {
  return (
    <div className="mg-title">
      <h1>{title}</h1>
      {children}
    </div>
  );
}

export function MetricCard({
  label,
  value,
  icon: Icon,
  note,
  onSelect,
}: {
  note?: ReactNode;
  onSelect?: () => void;
  label: ReactNode;
  value: ReactNode;
  icon: LucideIcon;
}) {
  return (
    <div className="mg-panel mg-card">
      <div>
        <span className="mg-tile">
          <Icon aria-hidden />
        </span>
        {onSelect ? (
          <button className="mg-drill" onClick={onSelect}>
            {label}
          </button>
        ) : (
          label
        )}
      </div>
      <strong>{value ?? <DataUnavailable />}</strong>
      {note && <p className="mg-note">{note}</p>}
    </div>
  );
}

export function AttentionStrip({ title, children }: Titled) {
  return (
    <section className="mg-panel mg-attention" aria-label={title}>
      <h2>{title}</h2>
      {children}
    </section>
  );
}

export function StatusBadge({
  children,
  tone = "positive",
}: Content & {
  tone?: "positive" | "warning" | "critical" | "neutral";
}) {
  return (
    <span className="mg-badge" data-tone={tone}>
      {children}
    </span>
  );
}

export function ChartContainer({ title, children }: Titled) {
  return (
    <figure className="mg-panel">
      <figcaption>{title}</figcaption>
      {children}
    </figure>
  );
}

export function SearchInput(props: Omit<ComponentProps<typeof Field>, "type">) {
  return <Field {...props} type="search" />;
}

export function FilterControls({ title, children }: Titled) {
  return (
    <div role="group" aria-label={title} className="mg-filters">
      {children}
    </div>
  );
}

export function ConfirmationDialog(props: Overlay) {
  return <Modal {...props} />;
}

export function DetailDrawer(props: Overlay) {
  return (
    <div className="mg-detail">
      <Modal {...props} drawer />
    </div>
  );
}

export function LoadingSkeleton() {
  return <Feedback state="Loading" />;
}

export function EmptyState({ children }: { children?: ReactNode }) {
  return <Feedback state="Empty">{children}</Feedback>;
}

export function ErrorState({ children }: Content) {
  return <Feedback state="Error">{children}</Feedback>;
}

export function DataUnavailable() {
  return <span className="mg-unavailable">Unavailable</span>;
}

export function Toast({
  children,
  dismiss,
}: Content & { dismiss: () => void }) {
  return (
    <div className="mg-toast">
      <span role="status">{children}</span>
      <Button onClick={dismiss}>Dismiss</Button>
    </div>
  );
}
