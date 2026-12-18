import { useState } from 'react';
import { AlertTriangle, Save, Trash2 } from 'lucide-react';

interface UnsavedChangesModalProps {
  open: boolean;
  onSaveAndContinue: () => Promise<void>;
  onDiscardAndContinue: () => void;
  onCancel: () => void;
}

export function UnsavedChangesModal({
  open,
  onSaveAndContinue,
  onDiscardAndContinue,
  onCancel,
}: UnsavedChangesModalProps) {
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSaveAndContinue();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="unsaved-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-md rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 shadow-xl">
        <div className="flex items-start gap-3">
          <div className="h-10 w-10 rounded-xl bg-[#fbaa47]/15 text-[#fbaa47] flex items-center justify-center shrink-0">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <h2
              id="unsaved-modal-title"
              className="font-display text-base font-bold text-[var(--ink)]"
            >
              You have unsaved changes
            </h2>
            <p className="mt-1 text-xs text-[var(--mute)] leading-relaxed">
              Save your table edits before leaving, or discard them to keep your previously saved
              records.
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            className="px-4 py-2 rounded-[10px] border border-[var(--line)] text-xs font-bold text-[var(--ink)] hover:border-[#a62cff] min-h-[40px] cursor-pointer"
          >
            Stay
          </button>
          <button
            type="button"
            onClick={onDiscardAndContinue}
            disabled={saving}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-[10px] border border-[#fbaa47]/50 text-xs font-bold text-[#fbaa47] hover:bg-[#fbaa47]/10 min-h-[40px] cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Discard</span>
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-[10px] bg-gradient-to-br from-[#7b2cff] to-[#a62cff] hover:opacity-95 text-xs font-bold text-white min-h-[40px] cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? 'Saving...' : 'Save Changes'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
