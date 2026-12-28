import { useState, type FormEvent } from 'react';
import { AlertTriangle, KeyRound, Loader2, ShieldAlert, X } from 'lucide-react';

interface AdminResetModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmReset: (confirmText: string, adminToken: string) => Promise<void>;
}

export function AdminResetModal({
  isOpen,
  onClose,
  onConfirmReset,
}: AdminResetModalProps) {
  const [confirmText, setConfirmText] = useState('');
  const [adminToken, setAdminToken] = useState('');
  const [isResetting, setIsResetting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const isValid = confirmText.trim().toUpperCase() === 'RESET' && adminToken.trim().length > 0;

  const handleClose = () => {
    if (isResetting) return;
    setConfirmText('');
    setAdminToken('');
    setError(null);
    onClose();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isValid || isResetting) return;
    setIsResetting(true);
    setError(null);
    try {
      await onConfirmReset('RESET', adminToken.trim());
      setConfirmText('');
      setAdminToken('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset demo seats.');
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 print:hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-reset-title"
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-rose-500/35 bg-[#0c111d] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="h-5 w-5 text-rose-400" aria-hidden="true" />
            <h2 id="admin-reset-title" className="font-display text-base font-bold text-white">
              Developer / Admin Seat Reset
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close admin reset dialog"
            className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
            <p>
              Server-gated action: disabled in production unless <span className="font-mono">ALLOW_DEMO_RESET=true</span> and requires your server <span className="font-mono">ADMIN_API_TOKEN</span>. Cloud Firestore records remain protected by security rules.
            </p>
          </div>

          <div>
            <label
              htmlFor="admin-token-input"
              className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-300"
            >
              <KeyRound className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
              <span>Admin API Token</span>
            </label>
            <input
              id="admin-token-input"
              data-testid="admin-token-input"
              type="password"
              autoComplete="off"
              value={adminToken}
              onChange={(e) => {
                setAdminToken(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Enter ADMIN_API_TOKEN"
              className="w-full rounded-lg border border-white/15 bg-[#090d16] px-3 py-2 font-mono text-sm text-white placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="admin-reset-input"
              className="mb-1.5 block text-xs font-medium text-slate-300"
            >
              Type <span className="font-mono font-bold text-rose-300">RESET</span> to confirm
            </label>
            <input
              id="admin-reset-input"
              data-testid="admin-reset-input"
              type="text"
              autoComplete="off"
              value={confirmText}
              onChange={(e) => {
                setConfirmText(e.target.value);
                if (error) setError(null);
              }}
              placeholder="RESET"
              className="w-full rounded-lg border border-white/15 bg-[#090d16] px-3 py-2 font-mono text-sm text-white placeholder:text-slate-600 focus:border-rose-400 focus:outline-none"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs text-rose-400">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleClose}
              disabled={isResetting}
              className="rounded-lg border border-white/15 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!isValid || isResetting}
              data-testid="admin-reset-confirm"
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-rose-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isResetting && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
              <span>Confirm Reset</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
