import { useEffect, useRef } from 'react';

export function HubAnimatedBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let width = (canvas.width = canvas.offsetWidth || window.innerWidth);
    let height = (canvas.height = canvas.offsetHeight || window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = canvas.offsetWidth || window.innerWidth;
      height = canvas.height = canvas.offsetHeight || window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    // Network lines definition (M1 blue, M2 red, N37 amber)
    const lines = [
      {
        color: 'rgba(0, 102, 204, 0.45)',
        glowColor: 'rgba(0, 102, 204, 0.8)',
        points: [
          { x: width * 0.1, y: height * 0.2 },
          { x: width * 0.3, y: height * 0.4 },
          { x: width * 0.5, y: height * 0.5 },
          { x: width * 0.7, y: height * 0.75 },
          { x: width * 0.9, y: height * 0.85 },
        ],
        progress: 0,
        speed: 0.0015,
      },
      {
        color: 'rgba(230, 57, 70, 0.45)',
        glowColor: 'rgba(230, 57, 70, 0.8)',
        points: [
          { x: width * 0.85, y: height * 0.15 },
          { x: width * 0.65, y: height * 0.35 },
          { x: width * 0.45, y: height * 0.5 },
          { x: width * 0.25, y: height * 0.7 },
          { x: width * 0.15, y: height * 0.9 },
        ],
        progress: 0.3,
        speed: 0.0012,
      },
      {
        color: 'rgba(245, 199, 26, 0.35)',
        glowColor: 'rgba(245, 199, 26, 0.7)',
        points: [
          { x: width * 0.2, y: height * 0.8 },
          { x: width * 0.4, y: height * 0.65 },
          { x: width * 0.6, y: height * 0.4 },
          { x: width * 0.8, y: height * 0.3 },
          { x: width * 0.95, y: height * 0.2 },
        ],
        progress: 0.6,
        speed: 0.0018,
      },
    ];

    let gridOffset = 0;

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      // Deep dark gradient background
      const bgGrad = ctx.createLinearGradient(0, 0, width, height);
      bgGrad.addColorStop(0, '#05080f');
      bgGrad.addColorStop(0.5, '#070b16');
      bgGrad.addColorStop(1, '#04060b');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // Technical grid / radar overlay
      gridOffset = (gridOffset + 0.2) % 40;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.035)';
      ctx.lineWidth = 1;

      for (let x = gridOffset; x < width; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = gridOffset; y < height; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      // Render flowing network lines and moving nodes
      lines.forEach((line) => {
        line.progress = (line.progress + line.speed) % 1;

        ctx.strokeStyle = line.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        line.points.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.stroke();

        // Draw station nodes
        line.points.forEach((pt) => {
          ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 3, 0, Math.PI * 2);
          ctx.fill();
        });

        // Moving pulse point along line segments
        const totalSegments = line.points.length - 1;
        const currentSegFloat = line.progress * totalSegments;
        const segIdx = Math.floor(currentSegFloat);
        const t = currentSegFloat - segIdx;

        if (segIdx < totalSegments) {
          const p1 = line.points[segIdx];
          const p2 = line.points[segIdx + 1];
          const curX = p1.x + (p2.x - p1.x) * t;
          const curY = p1.y + (p2.y - p1.y) * t;

          ctx.shadowColor = line.glowColor;
          ctx.shadowBlur = 15;
          ctx.fillStyle = line.glowColor;
          ctx.beginPath();
          ctx.arc(curX, curY, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0; // reset
        }
      });

      // Soft ambient radial glow
      const radialGlow = ctx.createRadialGradient(
        width * 0.5,
        height * 0.4,
        50,
        width * 0.5,
        height * 0.4,
        width * 0.7
      );
      radialGlow.addColorStop(0, 'rgba(0, 102, 204, 0.05)');
      radialGlow.addColorStop(0.5, 'rgba(230, 57, 70, 0.03)');
      radialGlow.addColorStop(1, 'transparent');
      ctx.fillStyle = radialGlow;
      ctx.fillRect(0, 0, width, height);

      animationFrameId = requestAnimationFrame(render);
    };

    animationFrameId = requestAnimationFrame(render);

    return () => {
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 pointer-events-none z-0 w-full h-full object-cover opacity-90"
    />
  );
}
