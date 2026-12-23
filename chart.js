// TypeFlow High-DPI Canvas Performance Chart
// Visualizes WPM, Raw WPM, and Errors second-by-second

export class PerformanceChart {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.data = [];
    this.hoverIndex = -1;
    this.setupListeners();
  }

  setupListeners() {
    this.canvas.addEventListener("mousemove", (e) => {
      if (!this.data || this.data.length < 2) return;
      const rect = this.canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const padding = { top: 30, right: 30, bottom: 40, left: 50 };
      const chartWidth = rect.width - padding.left - padding.right;
      
      const ratio = (x - padding.left) / chartWidth;
      const idx = Math.round(ratio * (this.data.length - 1));
      
      if (idx >= 0 && idx < this.data.length) {
        this.hoverIndex = idx;
        this.draw();
      }
    });

    this.canvas.addEventListener("mouseleave", () => {
      this.hoverIndex = -1;
      this.draw();
    });
  }

  setData(dataPoints) {
    // dataPoints: Array of { second: number, wpm: number, rawWpm: number, errors: number }
    this.data = dataPoints;
    this.hoverIndex = -1;
    this.draw();
  }

  draw() {
    const canvas = this.canvas;
    const ctx = this.ctx;
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();

    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const width = rect.width;
    const height = rect.height;

    ctx.clearRect(0, 0, width, height);

    if (!this.data || this.data.length < 2) {
      // Empty state
      ctx.fillStyle = "rgba(150, 150, 150, 0.4)";
      ctx.font = "14px 'JetBrains Mono', monospace";
      ctx.textAlign = "center";
      ctx.fillText("Complete a test to view performance analytics", width / 2, height / 2);
      return;
    }

    const padding = { top: 35, right: 30, bottom: 35, left: 50 };
    const chartWidth = width - padding.left - padding.right;
    const chartHeight = height - padding.top - padding.bottom;

    // Determine max WPM
    let maxWpm = Math.max(...this.data.map(d => Math.max(d.wpm, d.rawWpm)), 20);
    maxWpm = Math.ceil((maxWpm + 10) / 10) * 10; // Round up to nearest 10

    // Coordinate mapping functions
    const getX = (index) => padding.left + (index / (this.data.length - 1)) * chartWidth;
    const getY = (wpm) => padding.top + chartHeight - (wpm / maxWpm) * chartHeight;

    // Draw Gridlines and Y-axis labels
    const steps = 4;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.05)";
    ctx.lineWidth = 1;
    ctx.font = "11px 'JetBrains Mono', monospace";
    ctx.fillStyle = "rgba(160, 160, 175, 0.6)";
    ctx.textAlign = "right";

    for (let i = 0; i <= steps; i++) {
      const wpmVal = Math.round((maxWpm / steps) * i);
      const y = getY(wpmVal);

      ctx.beginPath();
      ctx.moveTo(padding.left, y);
      ctx.lineTo(width - padding.right, y);
      ctx.stroke();

      ctx.fillText(wpmVal.toString(), padding.left - 10, y + 4);
    }

    // Draw X-axis labels
    ctx.textAlign = "center";
    const xStep = Math.max(1, Math.floor(this.data.length / 5));
    for (let i = 0; i < this.data.length; i += xStep) {
      const x = getX(i);
      ctx.fillText(`${this.data[i].second}s`, x, height - padding.bottom + 18);
    }
    // Always show last point's time
    const lastX = getX(this.data.length - 1);
    ctx.fillText(`${this.data[this.data.length - 1].second}s`, lastX, height - padding.bottom + 18);

    // Get Accent colors from CSS variables
    const style = getComputedStyle(document.documentElement);
    const primaryColor = style.getPropertyValue("--accent-primary").trim() || "#e2b714";
    const secondaryColor = style.getPropertyValue("--accent-secondary").trim() || "rgba(255, 255, 255, 0.35)";
    const errorColor = style.getPropertyValue("--accent-error").trim() || "#ca4754";

    // 1. Draw WPM Gradient Fill Area
    const gradient = ctx.createLinearGradient(0, padding.top, 0, height - padding.bottom);
    gradient.addColorStop(0, hexToRgba(primaryColor, 0.25));
    gradient.addColorStop(1, hexToRgba(primaryColor, 0.0));

    ctx.beginPath();
    ctx.moveTo(getX(0), getY(this.data[0].wpm));
    for (let i = 1; i < this.data.length; i++) {
      ctx.lineTo(getX(i), getY(this.data[i].wpm));
    }
    ctx.lineTo(getX(this.data.length - 1), height - padding.bottom);
    ctx.lineTo(getX(0), height - padding.bottom);
    ctx.closePath();
    ctx.fillStyle = gradient;
    ctx.fill();

    // 2. Draw Raw WPM line (dashed)
    ctx.beginPath();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = secondaryColor;
    ctx.lineWidth = 1.5;
    ctx.moveTo(getX(0), getY(this.data[0].rawWpm));
    for (let i = 1; i < this.data.length; i++) {
      ctx.lineTo(getX(i), getY(this.data[i].rawWpm));
    }
    ctx.stroke();
    ctx.setLineDash([]); // Reset dash

    // 3. Draw Net WPM line (solid bold)
    ctx.beginPath();
    ctx.strokeStyle = primaryColor;
    ctx.lineWidth = 2.5;
    ctx.moveTo(getX(0), getY(this.data[0].wpm));
    for (let i = 1; i < this.data.length; i++) {
      ctx.lineTo(getX(i), getY(this.data[i].wpm));
    }
    ctx.stroke();

    // 4. Draw Error Markers
    this.data.forEach((point, i) => {
      if (point.errors > 0) {
        const x = getX(i);
        const y = getY(point.wpm);

        ctx.beginPath();
        ctx.arc(x, y, 4, 0, Math.PI * 2);
        ctx.fillStyle = errorColor;
        ctx.fill();
        ctx.strokeStyle = "#121216";
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Cross or mark
        ctx.fillStyle = errorColor;
        ctx.font = "bold 10px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("✕", x, y - 8);
      }
    });

    // 5. Draw Hover Tooltip if active
    if (this.hoverIndex >= 0 && this.hoverIndex < this.data.length) {
      const pt = this.data[this.hoverIndex];
      const x = getX(this.hoverIndex);
      const y = getY(pt.wpm);

      // Vertical guideline
      ctx.beginPath();
      ctx.setLineDash([2, 2]);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.3)";
      ctx.moveTo(x, padding.top);
      ctx.lineTo(x, height - padding.bottom);
      ctx.stroke();
      ctx.setLineDash([]);

      // Point circle
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fillStyle = primaryColor;
      ctx.fill();
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Tooltip Card
      const tipText1 = `${pt.second}s : ${pt.wpm} WPM (raw ${pt.rawWpm})`;
      const tipText2 = pt.errors > 0 ? `Errors: ${pt.errors}` : "No errors";
      
      ctx.font = "11px 'JetBrains Mono', monospace";
      const tipWidth = Math.max(ctx.measureText(tipText1).width, ctx.measureText(tipText2).width) + 16;
      const tipHeight = 42;
      
      let tipX = x - tipWidth / 2;
      tipX = Math.max(padding.left, Math.min(width - padding.right - tipWidth, tipX));
      let tipY = y - tipHeight - 12;
      if (tipY < padding.top) tipY = y + 16;

      ctx.fillStyle = "rgba(22, 22, 29, 0.95)";
      ctx.strokeStyle = "rgba(255, 255, 255, 0.15)";
      ctx.lineWidth = 1;
      roundRect(ctx, tipX, tipY, tipWidth, tipHeight, 6);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.fillStyle = primaryColor;
      ctx.fillText(tipText1, tipX + 8, tipY + 16);
      ctx.fillStyle = pt.errors > 0 ? errorColor : "rgba(160, 160, 175, 0.8)";
      ctx.fillText(tipText2, tipX + 8, tipY + 32);
    }
  }
}

function hexToRgba(hex, alpha) {
  hex = hex.replace("#", "");
  if (hex.length === 3) {
    hex = hex.split("").map(c => c + c).join("");
  }
  const num = parseInt(hex, 16);
  if (isNaN(num)) return `rgba(226, 183, 20, ${alpha})`;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}
