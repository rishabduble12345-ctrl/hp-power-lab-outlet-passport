'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Camera, ScanLine } from 'lucide-react';
import { useApi } from '@/lib/api';
import { Button, Card, Container, Notice, PageTitle } from '@/components/ui';

export default function Page() {
  const router = useRouter(); const video = useRef<HTMLVideoElement>(null); const [cam, setCam] = useState(false); const [err, setErr] = useState(''); const [scanning, setScanning] = useState(false);
  const { data } = useApi<any>('outlets?sort=proof');
  const supported = typeof window !== 'undefined' && 'BarcodeDetector' in window && !!navigator.mediaDevices?.getUserMedia;
  const land = (txt: string) => { const m = txt.match(/\/o\/([A-Za-z0-9-]+)(\?[^\s]*)?/) ?? txt.match(/^([A-Za-z]{2,3}-\d{2})$/); if (m) router.push(`/o/${m[1].toUpperCase()}${m[2] ?? ''}`); else setErr('That QR is not an outlet QR.'); };
  const startCam = async () => {
    setErr('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }); setCam(true);
      setTimeout(async () => { if (!video.current) return; video.current.srcObject = stream; await video.current.play(); const det = new (window as any).BarcodeDetector({ formats: ['qr_code'] });
        const tick = async () => { if (!video.current?.srcObject) return; try { const r = await det.detect(video.current); if (r[0]) { stream.getTracks().forEach((t) => t.stop()); land(r[0].rawValue); return; } } catch { /* keep trying */ } requestAnimationFrame(tick); }; tick(); }, 50);
    } catch { setErr('Camera is not available. Use the simulated scan below.'); }
  };
  useEffect(() => () => { (video.current?.srcObject as MediaStream | null)?.getTracks().forEach((t) => t.stop()); }, []);
  const simulate = (code?: string) => { setScanning(true); const pick = code ?? data?.outlets?.[Math.floor(Math.random() * Math.min(10, data.outlets.length))]?.code ?? 'KOL-01'; setTimeout(() => router.push(`/o/${pick}?pump=${1 + Math.floor(Math.random() * 2)}`), 1100); };
  return <Container className="max-w-xl"><PageTitle title="Scan pump QR" sub="Point your camera at the QR on the pump. No camera? Use the simulated scan." />
    <Card className="mb-4 overflow-hidden p-0"><div className="relative grid aspect-square place-items-center bg-brand-800 text-white">
      {cam ? <video ref={video} className="h-full w-full object-cover" muted playsInline aria-label="Camera view" /> : <ScanLine className={`h-24 w-24 ${scanning ? 'animate-pulse text-signal' : 'text-white/70'}`} aria-hidden />}
      <div className="pointer-events-none absolute inset-8 rounded-2xl border-4 border-white/70" />{scanning && <div className="absolute bottom-4 rounded-full bg-black/60 px-4 py-2 text-sm" role="status">Reading QR…</div>}</div></Card>
    {err && <Notice tone="warn" className="mb-3">{err}</Notice>}
    <div className="grid gap-2"><Button size="lg" onClick={() => simulate()} loading={scanning} data-testid="sim-scan"><ScanLine className="h-5 w-5" aria-hidden />Simulate a camera scan</Button>
      {supported && <Button size="lg" v="outline" onClick={startCam}><Camera className="h-5 w-5" aria-hidden />Use my camera</Button>}</div>
    <p className="mt-4 text-sm text-mute">Real camera scanning works in browsers that support it (for example Chrome on Android). The QR holds a link such as /o/KOL-01.</p>
  </Container>;
}
