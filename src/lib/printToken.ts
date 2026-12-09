/**
 * Prints a small token slip for patients who don't use WhatsApp.
 * Sized for 58/80 mm receipt printers; also prints fine on A4.
 */
export interface TokenSlip {
  clinicName?: string;
  token: number | null | undefined;
  patientName?: string | null;
  doctorName?: string | null;
  ahead?: number;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

export function printToken(slip: TokenSlip) {
  const when = new Date().toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Token ${slip.token ?? ''}</title>
<style>
  @page { margin: 4mm; }
  body { font-family: system-ui, -apple-system, 'Noto Sans Devanagari', sans-serif; text-align: center; margin: 0; color: #000; }
  .clinic { font-size: 15px; font-weight: 700; }
  .label { font-size: 13px; margin-top: 10px; }
  .token { font-size: 64px; font-weight: 800; line-height: 1; margin: 4px 0 8px; }
  .name { font-size: 18px; font-weight: 600; }
  .doc { font-size: 14px; margin-top: 4px; }
  .ahead { font-size: 13px; margin-top: 8px; }
  .foot { font-size: 11px; margin-top: 12px; border-top: 1px dashed #000; padding-top: 6px; }
</style></head><body>
  ${slip.clinicName ? `<div class="clinic">${esc(slip.clinicName)}</div>` : ''}
  <div class="label">टोकन नंबर / Token</div>
  <div class="token">${slip.token ?? '-'}</div>
  ${slip.patientName ? `<div class="name">${esc(slip.patientName)}</div>` : ''}
  ${slip.doctorName ? `<div class="doc">${esc(slip.doctorName)}</div>` : ''}
  ${slip.ahead !== undefined ? `<div class="ahead">आपसे पहले ${slip.ahead} मरीज़ / ${slip.ahead} ahead of you</div>` : ''}
  <div class="foot">अपना नंबर बुलाए जाने तक इंतज़ार करें<br>Please wait for your number to be called<br>${esc(when)}</div>
</body></html>`;

  // Print from a hidden frame so the app itself stays put
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  Object.assign(frame.style, { position: 'fixed', right: '0', bottom: '0', width: '0', height: '0', border: '0' });
  document.body.appendChild(frame);
  const doc = frame.contentDocument;
  if (!doc || !frame.contentWindow) {
    frame.remove();
    return;
  }
  doc.open();
  doc.write(html);
  doc.close();
  const win = frame.contentWindow;
  setTimeout(() => {
    win.focus();
    win.print();
    setTimeout(() => frame.remove(), 1000);
  }, 150);
}
