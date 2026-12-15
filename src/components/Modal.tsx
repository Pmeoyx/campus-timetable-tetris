import type { ReactNode } from "react";

interface ModalProps {
  open: boolean;
  title: string;
  tone?: "default" | "danger" | "warning" | "notice";
  children: ReactNode;
  footer?: ReactNode;
}

export function Modal({ open, title, tone = "default", children, footer }: ModalProps) {
  if (!open) return null;
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={title}>
      <div className={`modal modal-${tone}`}>
        <h3 className="modal-title">{title}</h3>
        <div className="modal-body">{children}</div>
        {footer ? <div className="modal-footer">{footer}</div> : null}
      </div>
    </div>
  );
}
