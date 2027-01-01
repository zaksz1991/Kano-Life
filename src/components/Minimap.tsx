import { useEffect, useRef } from 'react';
import { ROAD_CENTERS } from '../game/data';
import { HudSnapshot } from '../game/types';

interface MinimapProps {
  hud: HudSnapshot;
  colorblind: boolean;
}

export function Minimap({ hud, colorblind }: MinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;

    const size = c.width;
    const half = size / 2;
    const viewRange = 135; // world meters visible from center
    const scale = half / viewRange;

    ctx.clearRect(0, 0, size, size);

    // Warm dark radar ground
    ctx.fillStyle = 'rgba(20, 14, 10, 0.92)';
    ctx.fillRect(0, 0, size, size);

    const toMap = (wx: number, wz: number): [number, number] => [
      half + (wx - hud.playerX) * scale,
      half + (wz - hud.playerZ) * scale,
    ];

    // Road grid lines
    ctx.strokeStyle = 'rgba(247, 242, 232, 0.16)';
    ctx.lineWidth = Math.max(2.5, 13 * scale);
    ctx.beginPath();
    for (const rc of ROAD_CENTERS) {
      const [vx] = toMap(rc, 0);
      ctx.moveTo(vx, 0);
      ctx.lineTo(vx, size);
      const [, hz] = toMap(0, rc);
      ctx.moveTo(0, hz);
      ctx.lineTo(size, hz);
    }
    ctx.stroke();

    // Entities
    for (const e of hud.minimapEntities) {
      if (e.kind === 'player') continue;
      const [mx, my] = toMap(e.x, e.z);
      if (mx < -6 || mx > size + 6 || my < -6 || my > size + 6) continue;

      if (e.kind === 'traffic') {
        ctx.fillStyle = 'rgba(247, 242, 232, 0.42)';
        ctx.fillRect(mx - 1.5, my - 1.5, 3, 3);
      } else if (e.kind === 'fuel') {
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(mx - 4, my - 4, 8, 8);
        ctx.strokeStyle = '#120d0a';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(mx - 4, my - 4, 8, 8);
      } else if (e.kind === 'food') {
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.arc(mx, my, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fef3c7';
        ctx.lineWidth = 1;
        ctx.stroke();
      } else if (e.kind === 'shop') {
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(mx - 3.2, my - 3.2, 6.4, 6.4);
      } else if (e.kind === 'pos') {
        ctx.fillStyle = '#06b6d4';
        ctx.beginPath();
        ctx.moveTo(mx, my - 4.2);
        ctx.lineTo(mx + 4.2, my);
        ctx.lineTo(mx, my + 4.2);
        ctx.lineTo(mx - 4.2, my);
        ctx.closePath();
        ctx.fill();
      } else if (e.kind === 'atm') {
        ctx.fillStyle = '#3b82f6';
        ctx.fillRect(mx - 3.5, my - 3.5, 7, 7);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(mx - 3.5, my - 3.5, 7, 7);
      } else if (e.kind === 'repair') {
        ctx.fillStyle = colorblind ? '#c084fc' : '#38bdf8';
        ctx.fillRect(mx - 3, my - 3, 6, 6);
      } else if (e.kind === 'market') {
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#14532d';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(mx, my - 5);
        ctx.lineTo(mx + 5, my);
        ctx.lineTo(mx, my + 5);
        ctx.lineTo(mx - 5, my);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (e.kind === 'patrol') {
        ctx.fillStyle = '#15803d';
        ctx.fillRect(mx - 3.5, my - 3.5, 7, 7);
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(mx - 3.5, my - 3.5, 7, 7);
      } else if (e.kind === 'pickup') {
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(mx, my, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#120d0a';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else if (e.kind === 'dropoff') {
        ctx.fillStyle = colorblind ? '#38bdf8' : '#10b981';
        ctx.beginPath();
        ctx.arc(mx, my, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
    }

    // Player chevron centered
    ctx.save();
    ctx.translate(half, half);
    // In canvas +Y is down (+Z world), +X is right (+X world)
    ctx.rotate(-hud.playerHeading + Math.PI);
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5.5, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5.5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#120d0a';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }, [hud, colorblind]);

  return (
    <div className="relative w-[62px] h-[62px] sm:w-[144px] sm:h-[144px] rounded-lg sm:rounded-xl overflow-hidden border border-[var(--border-hairline)] shadow-lg bg-[#140e0a] shrink-0">
      <canvas
        ref={canvasRef}
        width={160}
        height={160}
        className="w-full h-full block"
        aria-label={`City radar showing ${hud.districtName}`}
      />
      <div className="absolute bottom-0.5 sm:bottom-1 left-1 sm:left-2 right-1 sm:right-2 flex items-center justify-between text-[7px] sm:text-[10px] font-medium text-[#f7f2e8]/90 pointer-events-none">
        <span className="truncate">{hud.districtName}</span>
        <span className="font-mono-num shrink-0 ml-0.5">N</span>
      </div>
    </div>
  );
}
