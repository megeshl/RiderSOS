import { useEffect, useRef } from "react";
import { AccelSample } from "../types";

interface LiveAccelChartProps {
  samples: AccelSample[];
  impactThresholdG: number;
  active: boolean;
}

/**
 * Crisp HiDPI canvas chart showing real-time acceleration magnitude (g)
 * against the configured Impact threshold line.
 */
export function LiveAccelChart({ samples, impactThresholdG, active }: LiveAccelChartProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = canvas.clientWidth || 320;
    const height = canvas.clientHeight || 140;
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    const padLeft = 30;
    const padRight = 10;
    const padTop = 12;
    const padBottom = 18;
    const chartW = width - padLeft - padRight;
    const chartH = height - padTop - padBottom;

    const maxG = Math.max(7, impactThresholdG + 2, ...samples.map((s) => s.g + 0.5));
    const yForG = (g: number) => padTop + chartH - (Math.min(maxG, Math.max(0, g)) / maxG) * chartH;

    // Horizontal grid lines
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1;
    ctx.font = '500 10px "JetBrains Mono", monospace';
    ctx.fillStyle = "#64748b";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";

    const ticks = [0, 1, 3, 5, Math.floor(maxG)];
    const uniqueTicks = Array.from(new Set(ticks)).filter((v) => v <= maxG);
    for (const tick of uniqueTicks) {
      const y = yForG(tick);
      ctx.beginPath();
      ctx.moveTo(padLeft, y);
      ctx.lineTo(width - padRight, y);
      ctx.stroke();
      ctx.fillText(`${tick}g`, padLeft - 6, y);
    }

    // Impact threshold line
    const threshY = yForG(impactThresholdG);
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = "#dc2626";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(padLeft, threshY);
    ctx.lineTo(width - padRight, threshY);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = "#dc2626";
    ctx.textAlign = "right";
    ctx.textBaseline = "bottom";
    ctx.font = '600 10px "JetBrains Mono", monospace';
    ctx.fillText(`Impact ${impactThresholdG.toFixed(1)}g`, width - padRight - 2, threshY - 3);

    // Baseline idle message or waveform
    if (!active && samples.length === 0) {
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 1.5;
      const idleY = yForG(1);
      ctx.beginPath();
      ctx.moveTo(padLeft, idleY);
      ctx.lineTo(width - padRight, idleY);
      ctx.stroke();

      ctx.fillStyle = "#64748b";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = '500 12px "Plus Jakarta Sans", sans-serif';
      ctx.fillText("Start Ride to activate motion sensors", padLeft + chartW / 2, padTop + chartH / 2 - 14);
      ctx.restore();
      return;
    }

    if (samples.length > 1) {
      const maxPoints = 60;
      const view = samples.slice(-maxPoints);
      const stepX = chartW / Math.max(1, maxPoints - 1);
      const startOffset = maxPoints - view.length;

      // Subtle filled area under curve
      ctx.beginPath();
      view.forEach((sample, i) => {
        const x = padLeft + (startOffset + i) * stepX;
        const y = yForG(sample.g);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.lineTo(padLeft + (startOffset + view.length - 1) * stepX, yForG(0));
      ctx.lineTo(padLeft + startOffset * stepX, yForG(0));
      ctx.closePath();

      const grad = ctx.createLinearGradient(0, padTop, 0, padTop + chartH);
      grad.addColorStop(0, "rgba(220, 38, 38, 0.20)");
      grad.addColorStop(1, "rgba(220, 38, 38, 0.01)");
      ctx.fillStyle = grad;
      ctx.fill();

      // Main line
      ctx.beginPath();
      view.forEach((sample, i) => {
        const x = padLeft + (startOffset + i) * stepX;
        const y = yForG(sample.g);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      const hasHighSpike = view.some((s) => s.g >= impactThresholdG);
      ctx.strokeStyle = hasHighSpike ? "#dc2626" : "#0f172a";
      ctx.lineWidth = 2.2;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.stroke();

      // Latest sample dot
      const last = view[view.length - 1];
      const lx = padLeft + (startOffset + view.length - 1) * stepX;
      const ly = yForG(last.g);
      ctx.beginPath();
      ctx.arc(lx, ly, 4, 0, Math.PI * 2);
      ctx.fillStyle = last.g >= impactThresholdG ? "#dc2626" : "#0f172a";
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Bottom axis label
    ctx.fillStyle = "#94a3b8";
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    ctx.font = '500 10px "Plus Jakarta Sans", sans-serif';
    ctx.fillText("Last ~6 seconds", padLeft, height - 2);

    ctx.restore();
  }, [samples, impactThresholdG, active]);

  return (
    <div className="relative h-36 w-full select-none">
      <canvas ref={canvasRef} className="h-full w-full block" aria-label="Live acceleration magnitude graph" />
    </div>
  );
}
