import React, { useEffect, useRef } from 'react';

interface WinDialogProps {
  placeName: string;
  capturedAt: string;
  nextLabel: string;
  onNext: () => void;
  onClose: () => void;
}

/** Native modal dialog: the browser traps focus, handles Escape and restores focus on close. */
export const WinDialog: React.FC<WinDialogProps> = ({ placeName, capturedAt, nextLabel, onNext, onClose }) => {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog ref={ref} className="dialog" aria-labelledby="win-title" onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <h2 id="win-title" className="lettering text-4xl">You solved {placeName}</h2>
      <p className="figures mb-6 mt-3 text-muted">Sentinel-2, {capturedAt}</p>
      <div className="space-y-2">
        <button type="button" className="btn btn-primary" onClick={onNext}>{nextLabel}</button>
        <button type="button" className="btn" onClick={onClose}>Look at the finished map</button>
      </div>
    </dialog>
  );
};
