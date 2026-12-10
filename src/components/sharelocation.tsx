'use client';
export function ShareLocation({ on, toggle, className }: { on: boolean; toggle: (v: boolean) => void; className?: string }) {
  return (
    <label className={`flex min-h-[48px] cursor-pointer items-start gap-3 rounded-xl bg-surface2 p-3 text-sm ${className ?? ''}`}>
      <input type="checkbox" className="mt-1 h-5 w-5 accent-[var(--brand)]" checked={on} onChange={(e) => toggle(e.target.checked)} data-testid="share-location" />
      <span><b>Share my location to show I am at the pump (optional).</b><br /><span className="text-mute">Used once to check you are within 500 m of the outlet. It is not stored. Leave it off to rely on a QR scan instead.</span></span>
    </label>
  );
}
