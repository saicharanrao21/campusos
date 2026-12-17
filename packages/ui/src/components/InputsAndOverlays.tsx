import React, { useId } from 'react';
import { Upload, X } from 'lucide-react';

export function Button({
  variant = 'secondary',
  children,
  disabledReason,
  disabled,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'gold' | 'danger' | 'ghost';
  disabledReason?: string;
}) {
  const isDisabled = Boolean(disabled || disabledReason);
  return (
    <button
      {...rest}
      disabled={isDisabled}
      title={disabledReason ?? rest.title}
      className={`cos-btn cos-btn-${variant} ${rest.className ?? ''}`.trim()}
    >
      {children}
    </button>
  );
}

export interface TenantSwitchOption {
  id: string;
  label: string;
}

export function TenantSwitcher({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly TenantSwitchOption[];
  value: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  return (
    <div style={{ display: 'grid', gap: 4 }}>
      <label htmlFor={id} style={{ fontSize: 12, fontWeight: 700, color: 'var(--cos-muted)' }}>
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="cos-input"
      >
        {options.map((opt) => (
          <option key={opt.id} value={opt.id}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function StepperWizard({
  steps,
  currentStepIndex,
}: {
  steps: readonly string[];
  currentStepIndex: number;
}) {
  return (
    <nav aria-label="Workflow progress">
      <ol
        style={{
          listStyle: 'none',
          padding: 0,
          margin: '0 0 18px',
          display: 'flex',
          gap: 10,
          flexWrap: 'wrap',
        }}
      >
        {steps.map((step, idx) => {
          const active = idx === currentStepIndex;
          const completed = idx < currentStepIndex;
          return (
            <li
              key={step}
              aria-current={active ? 'step' : undefined}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '8px 14px',
                borderRadius: 999,
                background: active
                  ? 'var(--cos-green)'
                  : completed
                    ? 'var(--cos-green-tint)'
                    : '#eef2f1',
                color: active ? '#ffffff' : 'var(--cos-ink)',
                fontWeight: active ? 700 : 500,
                fontSize: 14,
              }}
            >
              <span>{idx + 1}.</span>
              <span>{step}</span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function FormSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <fieldset
      style={{
        border: '1px solid var(--cos-line)',
        borderRadius: 16,
        padding: 18,
        margin: '0 0 16px',
        background: '#ffffff',
      }}
    >
      <legend style={{ fontWeight: 700, padding: '0 8px' }}>{title}</legend>
      {description ? <p style={{ margin: '0 0 12px', fontSize: 14, color: 'var(--cos-muted)' }}>{description}</p> : null}
      <div style={{ display: 'grid', gap: 12 }}>{children}</div>
    </fieldset>
  );
}

export function FieldErrorSummary({ errors }: { errors: readonly string[] }) {
  if (errors.length === 0) return null;
  return (
    <div
      role="alert"
      style={{
        padding: 14,
        borderRadius: 14,
        background: 'var(--cos-red-bg)',
        border: '1px solid #f0b5b0',
        marginBottom: 14,
      }}
    >
      <strong style={{ color: 'var(--cos-red)' }}>Please fix the following issues:</strong>
      <ul style={{ margin: '8px 0 0 18px', padding: 0 }}>
        {errors.map((err) => (
          <li key={err}>{err}</li>
        ))}
      </ul>
    </div>
  );
}

export function UploadDropzone({
  label,
  accept,
  onFilesSelected,
}: {
  label: string;
  accept?: string;
  onFilesSelected: (files: FileList) => void;
}) {
  const inputId = useId();
  return (
    <label
      htmlFor={inputId}
      style={{
        display: 'grid',
        placeItems: 'center',
        gap: 8,
        minHeight: 112,
        padding: 18,
        border: '2px dashed #89a59c',
        borderRadius: 16,
        background: 'var(--cos-chalk)',
        cursor: 'pointer',
        textAlign: 'center',
      }}
    >
      <Upload size={22} aria-hidden="true" />
      <span style={{ fontWeight: 600 }}>{label}</span>
      <input
        id={inputId}
        type="file"
        accept={accept}
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onFilesSelected(e.target.files);
          }
        }}
        style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }}
      />
    </label>
  );
}

export function ConfirmDialog({
  open,
  title,
  impactSummary,
  confirmLabel = 'Confirm action',
  destructive = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  impactSummary: string;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cos-confirm-title"
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(20, 33, 61, 0.48)',
        display: 'grid',
        placeItems: 'center',
        padding: 16,
        zIndex: 80,
      }}
    >
      <div className="cos-card" style={{ maxWidth: 460, width: '100%' }}>
        <h3 id="cos-confirm-title" style={{ margin: '0 0 8px' }}>
          {title}
        </h3>
        <p style={{ margin: '0 0 18px', color: 'var(--cos-muted)' }}>{impactSummary}</p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, flexWrap: 'wrap' }}>
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
          <Button variant={destructive ? 'danger' : 'primary'} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function SideDrawer({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(20, 33, 61, 0.4)',
        display: 'flex',
        justifyContent: 'flex-end',
        zIndex: 75,
      }}
    >
      <div
        style={{
          width: 'min(480px, 100vw)',
          height: '100%',
          background: '#ffffff',
          padding: 22,
          overflowY: 'auto',
          boxShadow: '-8px 0 32px rgba(20, 33, 61, 0.16)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h3 style={{ margin: 0 }}>{title}</h3>
          <Button variant="ghost" onClick={onClose} aria-label={`Close ${title}`}>
            <X size={20} aria-hidden="true" />
          </Button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ToastLiveRegion({ message }: { message: string | null }) {
  return (
    <div
      aria-live="polite"
      role="status"
      style={{
        position: 'fixed',
        bottom: 84,
        right: 20,
        zIndex: 90,
        pointerEvents: 'none',
      }}
    >
      {message ? (
        <div
          style={{
            background: 'var(--cos-ink)',
            color: '#ffffff',
            padding: '12px 18px',
            borderRadius: 14,
            boxShadow: '0 8px 24px rgba(20, 33, 61, 0.25)',
            fontWeight: 600,
          }}
        >
          {message}
        </div>
      ) : null}
    </div>
  );
}

export function AccessibleDatePicker({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
}) {
  const id = useId();
  return (
    <div style={{ display: 'grid', gap: 6 }}>
      <label htmlFor={id} style={{ fontSize: 14, fontWeight: 600 }}>
        {label}
      </label>
      <input
        id={id}
        type="date"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="cos-input"
      />
    </div>
  );
}

export function CommandSearch({
  open,
  query,
  onQueryChange,
  items,
  onSelect,
  onClose,
}: {
  open: boolean;
  query: string;
  onQueryChange: (q: string) => void;
  items: readonly { id: string; label: string; category: string }[];
  onSelect: (id: string) => void;
  onClose: () => void;
}) {
  if (!open) return null;
  const filtered = items.filter((item) =>
    `${item.label} ${item.category}`.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Command search"
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(20, 33, 61, 0.48)',
        display: 'grid',
        placeItems: 'start center',
        paddingTop: '10vh',
        paddingInline: 16,
        zIndex: 85,
      }}
    >
      <div className="cos-card" style={{ width: 'min(560px, 100%)', display: 'grid', gap: 12 }}>
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            autoFocus
            type="search"
            aria-label="Search modules, screens, or actions"
            placeholder="Jump to overview, attendance, students, fees..."
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            className="cos-input"
          />
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
        <div style={{ display: 'grid', gap: 6, maxHeight: 280, overflowY: 'auto' }}>
          {filtered.length === 0 ? (
            <p style={{ color: 'var(--cos-muted)', margin: 8 }}>No matching workspace destinations.</p>
          ) : (
            filtered.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelect(item.id);
                  onClose();
                }}
                className="cos-btn cos-btn-ghost"
                style={{ justifyContent: 'space-between', borderRadius: 12 }}
              >
                <span>{item.label}</span>
                <span style={{ fontSize: 12, color: 'var(--cos-muted)' }}>{item.category}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
