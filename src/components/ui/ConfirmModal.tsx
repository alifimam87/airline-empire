'use client';
// src/components/ui/ConfirmModal.tsx
import { AlertTriangle } from 'lucide-react';
import { Modal } from './Modal';
import { Button } from './Button';

export interface ConfirmImpactRow {
  label: string;
  value: string;
  tone?: 'neutral' | 'loss' | 'gain' | 'warning';
}

interface ConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  impacts?: ConfirmImpactRow[];
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'amber';
}

export function ConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  impacts = [],
  confirmLabel = 'Konfirmasi',
  cancelLabel = 'Batal',
  variant = 'danger',
}: ConfirmModalProps) {
  const toneClass = (tone?: ConfirmImpactRow['tone']) => {
    switch (tone) {
      case 'loss':
        return 'text-rose-400';
      case 'gain':
        return 'text-emerald-400';
      case 'warning':
        return 'text-amber-400';
      default:
        return 'text-slate-200';
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {cancelLabel}
          </Button>
          <Button
            variant={variant}
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3 p-3.5 rounded-xl bg-rose-950/30 border border-rose-500/30">
          <div className="w-9 h-9 rounded-lg bg-rose-500/20 border border-rose-500/30 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5 text-rose-400" />
          </div>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{description}</p>
        </div>

        {impacts.length > 0 && (
          <div className="bg-[#0A1328] border border-[#1E2D4F] rounded-xl p-3.5 space-y-2 text-xs">
            {impacts.map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between gap-3 py-1 border-b border-[#1E2D4F]/70 last:border-0"
              >
                <span className="text-slate-400">{row.label}</span>
                <span className={`font-mono font-bold ${toneClass(row.tone)}`}>{row.value}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
}

export default ConfirmModal;
