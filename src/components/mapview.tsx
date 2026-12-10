'use client';
import { useEffect, useRef } from 'react';
import 'leaflet/dist/leaflet.css';

const COLORS = ['#8a847b', '#0A3D91', '#0A3D91', '#0b6e37', '#0b6e37'];
export default function MapView({ outlets, center, height = 380, onPick }: { outlets: any[]; center?: { lat: number; lng: number } | null; height?: number; onPick?: (code: string) => void }) {
  const el = useRef<HTMLDivElement>(null); const map = useRef<any>(null); const layer = useRef<any>(null); const L = useRef<any>(null);
  useEffect(() => {
    let dead = false;
    (async () => {
      const lf = (await import('leaflet')).default; if (dead || !el.current) return; L.current = lf;
      map.current = lf.map(el.current, { scrollWheelZoom: false }).setView([center?.lat ?? 22.9, center?.lng ?? 88.0], 7);
      lf.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenStreetMap contributors' }).addTo(map.current);
      layer.current = lf.layerGroup().addTo(map.current); draw();
    })();
    return () => { dead = true; map.current?.remove(); map.current = null; };
  }, []);
  const draw = () => {
    const lf = L.current; if (!lf || !map.current) return;
    layer.current.clearLayers();
    const pts: [number, number][] = [];
    for (const o of outlets) {
      const icon = lf.divIcon({ className: '', html: `<div style="background:${COLORS[o.level] ?? '#0A3D91'};color:#fff;width:28px;height:28px;border-radius:50%;border:3px solid #fff;display:grid;place-items:center;font:700 12px system-ui;box-shadow:0 2px 6px rgba(0,0,0,.35)" aria-hidden="true">${o.level}</div>`, iconSize: [28, 28], iconAnchor: [14, 14] });
      const m = lf.marker([o.lat, o.lng], { icon, title: `${o.name}, level ${o.level}`, keyboard: true }).addTo(layer.current);
      const node = document.createElement('div'); node.innerHTML = `<strong></strong><br/><span></span><br/><a style="color:#0A3D91;font-weight:700" href="/o/${o.code}">Open passport</a>`;
      node.querySelector('strong')!.textContent = o.name; node.querySelector('span')!.textContent = `Level ${o.level}: ${o.levelLabel}`;
      m.bindPopup(node); if (onPick) m.on('click', () => onPick(o.code));
      pts.push([o.lat, o.lng]);
    }
    if (center) { lf.circleMarker([center.lat, center.lng], { radius: 8, color: '#E4002B', fillColor: '#E4002B', fillOpacity: 0.9 }).addTo(layer.current).bindTooltip('Search centre'); pts.push([center.lat, center.lng]); }
    if (pts.length) map.current.fitBounds(pts, { padding: [30, 30], maxZoom: 13 });
  };
  useEffect(draw, [outlets, center]);
  return <div ref={el} style={{ height }} className="w-full overflow-hidden rounded-card border border-line" role="region" aria-label="Map of outlets" />;
}
