import { useEffect, useRef, useState } from "react";
import { Download, ShieldCheck, X } from "lucide-react";
import { formatINR } from "../lib/indianFormat";
import { FireInputs, FireResult } from "../lib/types";
import { ThemeMode } from "./CompoundHorizonBackground";

interface FireShareCardModalProps {
  isOpen: boolean;
  onClose: () => void;
  inputs: FireInputs;
  result: FireResult;
  savingsRatePct: number;
  theme: ThemeMode;
}

export function FireShareCardModal({
  isOpen,
  onClose,
  inputs,
  result,
  savingsRatePct,
  theme,
}: FireShareCardModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [downloaded, setDownloaded] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setDownloaded(false);

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const isLight = theme === "light";
    const W = 1200;
    const H = 675;
    canvas.width = W;
    canvas.height = H;

    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    if (isLight) {
      bgGrad.addColorStop(0, "#F3ECE0");
      bgGrad.addColorStop(0.55, "#FAF6F0");
      bgGrad.addColorStop(1, "#E7DECD");
    } else {
      bgGrad.addColorStop(0, "#18110E");
      bgGrad.addColorStop(0.6, "#241A16");
      bgGrad.addColorStop(1, "#142F40");
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Architectural vault dial rings in the right horizon
    ctx.strokeStyle = isLight
      ? "rgba(88, 17, 26, 0.14)"
      : "rgba(231, 222, 205, 0.16)";
    ctx.lineWidth = 2;
    [195, 295, 410].forEach((r) => {
      ctx.beginPath();
      ctx.ellipse(965, 325, r, r * 0.48, -0.22, 0, Math.PI * 2);
      ctx.stroke();
    });

    const glow = ctx.createRadialGradient(965, 325, 10, 965, 325, 250);
    glow.addColorStop(
      0,
      isLight ? "rgba(166, 68, 93, 0.14)" : "rgba(166, 68, 93, 0.22)",
    );
    glow.addColorStop(1, "rgba(166, 68, 93, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = isLight ? "#D2C4AE" : "rgba(231, 222, 205, 0.22)";
    ctx.lineWidth = 2;
    ctx.strokeRect(32, 32, W - 64, H - 64);

    const primaryText = isLight ? "#142F40" : "#E7DECD";
    const mutedText = isLight ? "rgba(42, 30, 23, 0.68)" : "#B8AC99";
    const milestoneText = isLight ? "#393A10" : "#62929E";
    const crimsonText = isLight ? "#58111A" : "#A6445D";
    const tealText = "#62929E";
    const alertText = isLight ? "#6E1E1B" : "#E07A86";

    ctx.fillStyle = crimsonText;
    ctx.font = "600 17px 'Plus Jakarta Sans', sans-serif";
    ctx.fillText("PAISA ORBIT · PRIVATE FIRE SNAPSHOT", 72, 92);

    ctx.fillStyle = mutedText;
    ctx.font = "400 15px 'Plus Jakarta Sans', sans-serif";
    ctx.fillText("Anonymous milestone card · Zero personal or bank details", 72, 120);

    ctx.fillStyle = mutedText;
    ctx.font = "500 19px 'Plus Jakarta Sans', sans-serif";
    ctx.fillText("Target FIRE Corpus (Today's Rupees)", 72, 198);

    ctx.fillStyle = primaryText;
    ctx.font = "700 66px 'Plus Jakarta Sans', sans-serif";
    ctx.fillText(formatINR(result.fireNumber, true), 72, 272);

    ctx.fillStyle = result.reachable ? milestoneText : alertText;
    ctx.font = "700 32px 'Cormorant Garamond', Georgia, serif";
    const statusText = result.alreadyReached
      ? "Financially Independent Today"
      : result.reachable
        ? `${result.yearsToFire} Years to FIRE (Age ${result.fireAge})`
        : "Beyond 60-Year Horizon";
    ctx.fillText(statusText, 72, 336);

    const cards = [
      {
        label: "Lean FIRE (70%)",
        value: formatINR(result.leanFireNumber, true),
        color: primaryText,
      },
      {
        label: "Fat FIRE (150%)",
        value: formatINR(result.fatFireNumber, true),
        color: crimsonText,
      },
      {
        label: "Coast FIRE",
        value: formatINR(result.coastFireNumber, true),
        color: tealText,
      },
      {
        label: "SWR / Real Return",
        value: `${inputs.withdrawalRatePct.toFixed(1)}% / ${result.realReturnPct.toFixed(1)}%`,
        color: primaryText,
      },
    ];

    cards.forEach((c, idx) => {
      const x = 72 + idx * 265;
      const y = 412;
      ctx.fillStyle = isLight
        ? "rgba(250, 246, 240, 0.92)"
        : "rgba(36, 26, 22, 0.88)";
      ctx.strokeStyle = isLight ? "#D2C4AE" : "rgba(231, 222, 205, 0.18)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(x, y, 244, 130, 14);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = mutedText;
      ctx.font = "500 15px 'Plus Jakarta Sans', sans-serif";
      ctx.fillText(c.label, x + 20, y + 40);

      ctx.fillStyle = c.color;
      ctx.font = "700 27px 'Plus Jakarta Sans', sans-serif";
      ctx.fillText(c.value, x + 20, y + 92);
    });

    ctx.fillStyle = mutedText;
    ctx.font = "400 15px 'Plus Jakarta Sans', sans-serif";
    ctx.fillText(
      `Savings Rate: ${savingsRatePct.toFixed(1)}%  ·  Estimates in today's rupees, not financial advice.`,
      72,
      606,
    );
  }, [isOpen, inputs, result, savingsRatePct, theme]);

  if (!isOpen) return null;

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = "paisa-orbit-fire-card.png";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setDownloaded(true);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Shareable FIRE Card Preview"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#18110E]/75 p-4"
    >
      <div className="monsoon-card rounded-2xl max-w-3xl w-full p-6 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h3 className="text-xl font-bold text-[#142F40] dark:text-[#E7DECD] font-display">
              Share FIRE Card
            </h3>
            <p className="text-xs text-[#2A1E17]/70 dark:text-[#B8AC99] flex items-center gap-1.5 mt-0.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#393A10] dark:text-[#62929E]" />
              <span>Zero personal or bank details</span>
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close share card preview"
            className="btn-3d btn-3d-surface rounded-lg p-2"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-xl overflow-hidden border border-[#D2C4AE] dark:border-[#E7DECD]/18">
          <canvas ref={canvasRef} className="w-full h-auto block" />
        </div>

        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-[#393A10] dark:text-[#62929E]">
            {downloaded ? "Downloaded PNG" : "1200×675 PNG"}
          </span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="btn-3d btn-3d-surface rounded-xl px-4 py-2.5 text-xs"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="btn-3d btn-3d-saffron rounded-xl px-5 py-2.5 text-xs"
            >
              <Download className="w-4 h-4" />
              <span>Download PNG</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
