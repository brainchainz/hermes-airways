(function () {
  "use strict";
  const SDK = window.__HERMES_PLUGIN_SDK__;
  const { React } = SDK;
  const { useState, useEffect, useRef, useCallback } = SDK.hooks;

  /* ============================================================
     UTILS
     ============================================================ */
  function fmtUptime(s) {
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    return String(h).padStart(2, "0") + ":" + String(m).padStart(2, "0") + ":" + String(sec).padStart(2, "0");
  }

  /* ============================================================
     CANVAS HELPERS
     ============================================================ */
  function setupCanvas(canvas, w, h) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);
    return ctx;
  }

  function drawScrew(ctx, x, y, r) {
    const g = ctx.createRadialGradient(x - r * 0.2, y - r * 0.2, 0, x, y, r);
    g.addColorStop(0, "rgba(255,255,255,0.3)");
    g.addColorStop(0.5, "rgba(65,68,76,0.85)");
    g.addColorStop(1, "rgba(32,34,42,0.95)");
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.4)"; ctx.lineWidth = 0.4;
    ctx.beginPath(); ctx.arc(x, y, r + 0.5, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "rgba(0,0,0,0.5)"; ctx.lineWidth = 0.5;
    ctx.beginPath(); ctx.moveTo(x - r * 0.5, y); ctx.lineTo(x + r * 0.5, y); ctx.stroke();
  }

  function drawBezel(ctx, cx, cy, r) {
    // Outer metal ring
    const bg = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
    bg.addColorStop(0, "#45474f"); bg.addColorStop(0.3, "#35373f"); bg.addColorStop(0.6, "#252730");
    bg.addColorStop(0.85, "#171920"); bg.addColorStop(1, "#0e1016");
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = bg; ctx.fill();
    ctx.lineWidth = 1.2; ctx.strokeStyle = "rgba(255,255,255,0.05)";
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 0.8; ctx.strokeStyle = "rgba(0,0,0,0.35)";
    ctx.beginPath(); ctx.arc(cx, cy, r - 1.5, 0, Math.PI * 2); ctx.stroke();
    // Screws at 4 compass points
    const sr = r - 2;
    [0, Math.PI / 2, Math.PI, Math.PI * 1.5].forEach(a => drawScrew(ctx, cx + Math.cos(a) * sr, cy + Math.sin(a) * sr, 2.8));
    // Glass face inset
    const gr = r - 5;
    ctx.beginPath(); ctx.arc(cx, cy, gr, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(14,16,22,0.95)"; ctx.fill();
    const fg = ctx.createRadialGradient(cx - gr * 0.25, cy - gr * 0.25, gr * 0.1, cx, cy, gr);
    fg.addColorStop(0, "rgba(34,36,46,0.98)"); fg.addColorStop(0.5, "rgba(20,22,30,0.99)"); fg.addColorStop(1, "rgba(10,12,18,0.99)");
    ctx.beginPath(); ctx.arc(cx, cy, gr, 0, Math.PI * 2); ctx.fillStyle = fg; ctx.fill();
    ctx.lineWidth = 0.6; ctx.strokeStyle = "rgba(120,112,96,0.08)";
    ctx.beginPath(); ctx.arc(cx, cy, gr - 1, 0, Math.PI * 2); ctx.stroke();
    return gr; // glass radius
  }

  function drawGlassReflections(ctx, cx, cy, gr) {
    // Specular arc top-left
    ctx.save(); ctx.globalAlpha = 0.07;
    const sg = ctx.createLinearGradient(cx - gr * 0.5, cy - gr * 0.5, cx + gr * 0.3, cy + gr * 0.3);
    sg.addColorStop(0, "rgba(255,255,255,0.9)"); sg.addColorStop(0.4, "rgba(255,255,255,0.15)"); sg.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = sg;
    ctx.beginPath(); ctx.arc(cx, cy, gr - 2, Math.PI * 1.1, Math.PI * 1.6); ctx.lineTo(cx, cy); ctx.closePath(); ctx.fill();
    ctx.restore();
    // Edge highlight
    ctx.save(); ctx.globalAlpha = 0.05; ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(cx, cy, gr - 3, Math.PI * 1.3, Math.PI * 1.7); ctx.stroke(); ctx.restore();
    // Center boss
    const bg = ctx.createRadialGradient(cx - 2, cy - 2, 0, cx, cy, 5);
    bg.addColorStop(0, "rgba(255,255,255,0.25)"); bg.addColorStop(0.5, "rgba(70,73,82,0.9)"); bg.addColorStop(1, "rgba(35,38,46,0.95)");
    ctx.beginPath(); ctx.arc(cx, cy, 4.5, 0, Math.PI * 2); ctx.fillStyle = bg; ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.4)"; ctx.lineWidth = 0.6;
    ctx.beginPath(); ctx.moveTo(cx - 2.5, cy); ctx.lineTo(cx + 2.5, cy); ctx.stroke();
  }

  function drawNeedle(ctx, cx, cy, angle, len, color, width) {
    const nx = cx + Math.cos(angle) * len, ny = cy + Math.sin(angle) * len;
    // Shadow
    ctx.beginPath(); ctx.moveTo(cx + 1, cy + 1); ctx.lineTo(nx + 1, ny + 1);
    ctx.lineWidth = (width || 2) + 0.8; ctx.strokeStyle = "rgba(0,0,0,0.25)"; ctx.stroke();
    // Needle
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(nx, ny);
    ctx.lineWidth = width || 2; ctx.strokeStyle = color || "#c9a44a";
    ctx.shadowColor = color || "#c9a44a"; ctx.shadowBlur = 3;
    ctx.stroke(); ctx.shadowBlur = 0;
  }

  /* ============================================================
     SKY WINDOW (porthole)
     ============================================================ */
  function SkyWindow() {
    const ref = useRef(null);
    useEffect(() => {
      const c = ref.current; if (!c) return;
      const ctx = setupCanvas(c, 200, 130);
      const W = 200, H = 130;
      const clouds = Array.from({ length: 12 }, () => ({
        x: Math.random() * W, y: 15 + Math.random() * (H - 45),
        w: 30 + Math.random() * 70, h: 10 + Math.random() * 18,
        s: 0.1 + Math.random() * 0.3, o: 0.25 + Math.random() * 0.45, l: Math.random() > 0.6 ? 1 : 0,
      }));
      let id;
      function draw() {
        ctx.clearRect(0, 0, W, H);
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, "#3a7bc8"); g.addColorStop(0.35, "#5a9ad8"); g.addColorStop(0.65, "#8bb8e0"); g.addColorStop(1, "#c8d8e0");
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = "rgba(200,210,220,0.25)"; ctx.fillRect(0, H - 22, W, 22);
        // Sun
        const sg = ctx.createRadialGradient(W - 28, 22, 0, W - 28, 22, 45);
        sg.addColorStop(0, "rgba(255,248,220,0.3)"); sg.addColorStop(1, "rgba(255,248,220,0)");
        ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H);
        // Clouds
        clouds.forEach(cl => {
          cl.x -= cl.s * (cl.l + 0.6); if (cl.x + cl.w < -30) { cl.x = W + 30; cl.y = 15 + Math.random() * (H - 50); }
          ctx.save(); ctx.globalAlpha = cl.o * (cl.l ? 0.9 : 0.7);
          const cx = cl.x + cl.w / 2, cy = cl.y;
          ctx.beginPath(); ctx.ellipse(cx, cy + cl.h * 0.35, cl.w * 0.4, cl.h * 0.2, 0, 0, Math.PI * 2); ctx.fillStyle = "rgba(160,175,190,0.2)"; ctx.fill();
          [{ dx: 0, dy: 0, rw: cl.w * 0.45, rh: cl.h * 0.55 }, { dx: -cl.w * 0.22, dy: cl.h * 0.08, rw: cl.w * 0.32, rh: cl.h * 0.45 },
           { dx: cl.w * 0.22, dy: cl.h * 0.05, rw: cl.w * 0.3, rh: cl.h * 0.42 }, { dx: -cl.w * 0.08, dy: -cl.h * 0.12, rw: cl.w * 0.28, rh: cl.h * 0.35 }]
            .forEach(p => { ctx.beginPath(); ctx.ellipse(cx + p.dx, cy + p.dy, p.rw, p.rh, 0, 0, Math.PI * 2); ctx.fillStyle = "#f0f4f8"; ctx.fill(); });
          ctx.restore();
        });
        // Scratches
        ctx.save(); ctx.globalAlpha = 0.035; ctx.strokeStyle = "#fff"; ctx.lineWidth = 0.4;
        [[20, 30, 55, 28], [80, 50, 140, 48], [45, 80, 100, 82], [120, 20, 160, 22], [150, 70, 190, 68], [60, 15, 90, 14], [130, 90, 170, 92]]
          .forEach(([x1, y1, x2, y2]) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); });
        ctx.beginPath(); ctx.arc(100, 65, 40, 0.5, 1.2); ctx.stroke(); ctx.restore();
        // Frame
        ctx.save(); const rw = 6;
        ctx.lineWidth = rw; ctx.strokeStyle = "#24262e"; ctx.lineJoin = "round";
        roundRect(ctx, rw / 2, rw / 2, W - rw, H - rw, 18); ctx.stroke();
        ctx.lineWidth = 2; ctx.strokeStyle = "rgba(255,255,255,0.05)";
        roundRect(ctx, rw + 1, rw + 1, W - rw * 2 - 2, H - rw * 2 - 2, 14); ctx.stroke();
        ctx.lineWidth = 2; ctx.strokeStyle = "rgba(0,0,0,0.35)";
        roundRect(ctx, rw - 1, rw - 1, W - rw * 2 + 2, H - rw * 2 + 2, 16); ctx.stroke();
        ctx.restore();
        // Screws
        [[14, 10], [W - 14, 10], [14, H - 10], [W - 14, H - 10], [W / 2, 8], [W / 2, H - 8], [8, H / 2], [W - 8, H / 2]]
          .forEach(([sx, sy]) => drawScrew(ctx, sx, sy, 3));
        // Reflection
        ctx.save(); ctx.globalAlpha = 0.06;
        const rg = ctx.createLinearGradient(15, 10, 60, 50);
        rg.addColorStop(0, "rgba(255,255,255,0.8)"); rg.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = rg;
        roundRect(ctx, 10, 8, 55, 40, 14); ctx.fill(); ctx.restore();
        id = requestAnimationFrame(draw);
      }
      function roundRect(ctx, x, y, w, h, r) {
        ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h); ctx.lineTo(x + r, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - r); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
      }
      draw();
      return () => cancelAnimationFrame(id);
    }, []);
    return React.createElement("div", { className: "ha-instrument" },
      React.createElement("div", { className: "ha-instrument-label" }, "Window"),
      React.createElement("div", { className: "ha-window-frame" },
        React.createElement("canvas", { ref, className: "ha-window-canvas", width: 200, height: 130 })
      )
    );
  }

  /* ============================================================
     AIRSPEED INDICATOR
     ============================================================ */
  function Airspeed({ value }) {
    const ref = useRef(null);
    useEffect(() => {
      const c = ref.current; if (!c) return;
      const size = 150, ctx = setupCanvas(c, size, size);
      const cx = size / 2, cy = size / 2, r = size / 2 - 4;
      const gr = drawBezel(ctx, cx, cy, r);
      const ir = gr - 4; // inner radius for ticks

      // Ticks and numbers
      const maxKnots = 200;
      for (let k = 0; k <= maxKnots; k += 10) {
        const pct = k / maxKnots;
        const ang = Math.PI * 1.25 + pct * (Math.PI * 1.5);
        const isMajor = k % 20 === 0;
        const i1 = isMajor ? ir - 10 : ir - 6;
        const i2 = ir - 2;
        ctx.beginPath(); ctx.moveTo(cx + Math.cos(ang) * i1, cy + Math.sin(ang) * i1);
        ctx.lineTo(cx + Math.cos(ang) * i2, cy + Math.sin(ang) * i2);
        ctx.lineWidth = isMajor ? 1.8 : 0.8;
        ctx.strokeStyle = isMajor ? "rgba(170,162,146,0.5)" : "rgba(170,162,146,0.2)";
        ctx.stroke();
        if (isMajor && k % 40 === 0) {
          ctx.font = "9px 'Share Tech Mono'"; ctx.fillStyle = "rgba(170,162,146,0.45)";
          ctx.textAlign = "center"; ctx.textBaseline = "middle";
          const lx = cx + Math.cos(ang) * (ir - 18);
          const ly = cy + Math.sin(ang) * (ir - 18);
          ctx.fillText(String(k), lx, ly);
        }
      }

      // Color arcs
      // Green arc 60-120
      ctx.beginPath(); ctx.arc(cx, cy, ir - 2, Math.PI * 1.25 + (60 / maxKnots) * Math.PI * 1.5, Math.PI * 1.25 + (120 / maxKnots) * Math.PI * 1.5);
      ctx.lineWidth = 2.5; ctx.strokeStyle = "rgba(56,120,72,0.55)"; ctx.stroke();
      // Yellow arc 120-165
      ctx.beginPath(); ctx.arc(cx, cy, ir - 2, Math.PI * 1.25 + (120 / maxKnots) * Math.PI * 1.5, Math.PI * 1.25 + (165 / maxKnots) * Math.PI * 1.5);
      ctx.lineWidth = 2.5; ctx.strokeStyle = "rgba(160,128,40,0.5)"; ctx.stroke();
      // Red line at 185
      const redAng = Math.PI * 1.25 + (185 / maxKnots) * Math.PI * 1.5;
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(redAng) * (ir - 6), cy + Math.sin(redAng) * (ir - 6));
      ctx.lineTo(cx + Math.cos(redAng) * (ir + 2), cy + Math.sin(redAng) * (ir + 2));
      ctx.lineWidth = 2.5; ctx.strokeStyle = "rgba(154,48,48,0.7)"; ctx.stroke();

      // Needle
      const pct = Math.min(Math.max(value / maxKnots, 0), 1);
      const nAng = Math.PI * 1.25 + pct * (Math.PI * 1.5);
      drawNeedle(ctx, cx, cy, nAng, ir - 6, "#c9a44a", 2);

      // Readout
      ctx.font = "bold 13px 'Share Tech Mono'"; ctx.fillStyle = "rgba(195,185,165,0.75)";
      ctx.textAlign = "center"; ctx.fillText(String(Math.round(value)).padStart(3, "0"), cx, cy + 20);
      ctx.font = "7px 'Saira'"; ctx.fillStyle = "rgba(168,136,53,0.45)";
      ctx.fillText("KNOTS", cx, cy + 30);

      drawGlassReflections(ctx, cx, cy, gr);
    }, [value]);
    return React.createElement("div", { className: "ha-instrument" },
      React.createElement("div", { className: "ha-instrument-label" }, "Airspeed"),
      React.createElement("canvas", { ref, className: "ha-gauge-canvas", width: 150, height: 150 })
    );
  }

  /* ============================================================
     ARTIFICIAL HORIZON
     ============================================================ */
  function ArtificialHorizon({ pitch, bank }) {
    const ref = useRef(null);
    useEffect(() => {
      const c = ref.current; if (!c) return;
      const size = 150, ctx = setupCanvas(c, size, size);
      const cx = size / 2, cy = size / 2, r = size / 2 - 4;
      const gr = drawBezel(ctx, cx, cy, r);
      const ir = gr - 3;

      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, ir, 0, Math.PI * 2); ctx.clip();

      // Sky (blue, rotates with bank)
      ctx.save();
      ctx.translate(cx, cy); ctx.rotate((-bank * Math.PI) / 180);
      const skyGrad = ctx.createLinearGradient(0, -ir, 0, ir);
      skyGrad.addColorStop(0, "#3a7bc8"); skyGrad.addColorStop(0.5, "#5a9ad8"); skyGrad.addColorStop(1, "#6aa8d8");
      ctx.fillStyle = skyGrad;
      ctx.fillRect(-ir, -ir, ir * 2, ir * 2);
      // Ground (brown, offset by pitch)
      const pitchPx = (pitch / 90) * ir;
      const groundGrad = ctx.createLinearGradient(0, pitchPx, 0, ir);
      groundGrad.addColorStop(0, "#6b5038"); groundGrad.addColorStop(1, "#4a3828");
      ctx.fillStyle = groundGrad;
      ctx.fillRect(-ir, pitchPx, ir * 2, ir * 2);
      // Horizon line
      ctx.strokeStyle = "rgba(255,255,255,0.6)"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(-ir, pitchPx); ctx.lineTo(ir, pitchPx); ctx.stroke();
      // Pitch ladder
      ctx.strokeStyle = "rgba(255,255,255,0.25)"; ctx.lineWidth = 0.8;
      for (let p = -40; p <= 40; p += 10) {
        if (p === 0) continue;
        const py = pitchPx - (p / 90) * ir * 0.6;
        const w = Math.abs(p) % 20 === 0 ? ir * 0.4 : ir * 0.2;
        ctx.beginPath(); ctx.moveTo(-w, py); ctx.lineTo(w, py); ctx.stroke();
      }
      ctx.restore();

      // Fixed airplane symbol (wings + nose)
      ctx.strokeStyle = "#c94040"; ctx.lineWidth = 2; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(cx - 22, cy); ctx.lineTo(cx - 8, cy); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + 8, cy); ctx.lineTo(cx + 22, cy); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx, cy - 4); ctx.lineTo(cx, cy + 10); ctx.stroke();
      // Nose dot
      ctx.fillStyle = "#c94040"; ctx.beginPath(); ctx.arc(cx, cy - 2, 2, 0, Math.PI * 2); ctx.fill();

      ctx.restore();

      // Bank angle arc at top
      ctx.strokeStyle = "rgba(170,162,146,0.2)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(cx, cy, ir - 2, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      // Bank tick marks
      [-30, -20, -10, 0, 10, 20, 30].forEach(b => {
        const ang = Math.PI * 1.5 + (b * Math.PI) / 180;
        const i1 = ir - 2, i2 = ir - (b === 0 ? 8 : 5);
        ctx.beginPath(); ctx.moveTo(cx + Math.cos(ang) * i1, cy + Math.sin(ang) * i1);
        ctx.lineTo(cx + Math.cos(ang) * i2, cy + Math.sin(ang) * i2);
        ctx.lineWidth = b === 0 ? 1.5 : 0.8;
        ctx.strokeStyle = b === 0 ? "rgba(201,64,64,0.5)" : "rgba(170,162,146,0.25)";
        ctx.stroke();
      });

      drawGlassReflections(ctx, cx, cy, gr);
    }, [pitch, bank]);
    return React.createElement("div", { className: "ha-instrument" },
      React.createElement("div", { className: "ha-instrument-label" }, "Attitude"),
      React.createElement("canvas", { ref, className: "ha-gauge-canvas", width: 150, height: 150 })
    );
  }

  /* ============================================================
     ALTIMETER
     ============================================================ */
  function Altimeter({ value }) {
    const ref = useRef(null);
    useEffect(() => {
      const c = ref.current; if (!c) return;
      const size = 150, ctx = setupCanvas(c, size, size);
      const cx = size / 2, cy = size / 2, r = size / 2 - 4;
      const gr = drawBezel(ctx, cx, cy, r);
      const ir = gr - 4;

      // Ticks (0-50, each unit = 100ft)
      for (let i = 0; i <= 50; i++) {
        const pct = i / 50;
        const ang = Math.PI * 1.25 + pct * (Math.PI * 1.5);
        const major = i % 5 === 0;
        const i1 = major ? ir - 10 : ir - 5;
        const i2 = ir - 2;
        ctx.beginPath(); ctx.moveTo(cx + Math.cos(ang) * i1, cy + Math.sin(ang) * i1);
        ctx.lineTo(cx + Math.cos(ang) * i2, cy + Math.sin(ang) * i2);
        ctx.lineWidth = major ? 1.8 : 0.7;
        ctx.strokeStyle = major ? "rgba(170,162,146,0.45)" : "rgba(170,162,146,0.18)";
        ctx.stroke();
        if (major) {
          ctx.font = "8px 'Share Tech Mono'"; ctx.fillStyle = "rgba(170,162,146,0.4)";
          ctx.textAlign = "center"; ctx.textBaseline = "middle";
          const lx = cx + Math.cos(ang) * (ir - 17);
          const ly = cy + Math.sin(ang) * (ir - 17);
          ctx.fillText(String(i), lx, ly);
        }
      }

      // Needle (100s pointer)
      const hundreds = (value / 100) % 10;
      const ang1 = Math.PI * 1.25 + (hundreds / 10) * (Math.PI * 1.5);
      drawNeedle(ctx, cx, cy, ang1, ir - 6, "#c9a44a", 2);
      // Small needle (1000s)
      const thousands = Math.floor(value / 1000) % 10;
      const ang2 = Math.PI * 1.25 + (thousands / 10) * (Math.PI * 1.5);
      drawNeedle(ctx, cx, cy, ang2, ir - 12, "#b88840", 1.2);

      // Digital window
      ctx.fillStyle = "rgba(8,10,14,0.8)"; ctx.fillRect(cx - 22, cy + 10, 44, 14);
      ctx.strokeStyle = "rgba(120,112,96,0.15)"; ctx.lineWidth = 0.5;
      ctx.strokeRect(cx - 22, cy + 10, 44, 14);
      ctx.font = "bold 10px 'Share Tech Mono'"; ctx.fillStyle = "rgba(195,185,165,0.75)";
      ctx.textAlign = "center"; ctx.fillText(String(Math.round(value)).padStart(4, "0"), cx, cy + 21);
      ctx.font = "6px 'Saira'"; ctx.fillStyle = "rgba(168,136,53,0.4)";
      ctx.fillText("FEET", cx, cy + 34);

      drawGlassReflections(ctx, cx, cy, gr);
    }, [value]);
    return React.createElement("div", { className: "ha-instrument" },
      React.createElement("div", { className: "ha-instrument-label" }, "Altimeter"),
      React.createElement("canvas", { ref, className: "ha-gauge-canvas", width: 150, height: 150 })
    );
  }

  /* ============================================================
     TURN COORDINATOR
     ============================================================ */
  function TurnCoordinator({ turnRate, ballPos }) {
    const ref = useRef(null);
    useEffect(() => {
      const c = ref.current; if (!c) return;
      const size = 150, ctx = setupCanvas(c, size, size);
      const cx = size / 2, cy = size / 2, r = size / 2 - 4;
      const gr = drawBezel(ctx, cx, cy, r);
      const ir = gr - 4;

      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, ir, 0, Math.PI * 2); ctx.clip();

      // Background
      ctx.fillStyle = "rgba(18,20,28,0.95)"; ctx.fillRect(cx - ir, cy - ir, ir * 2, ir * 2);

      // Curved tube for ball
      ctx.strokeStyle = "rgba(170,162,146,0.15)"; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.arc(cx, cy + 15, ir * 0.7, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      // Tube center marks
      ctx.strokeStyle = "rgba(170,162,146,0.3)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(cx - 2, cy + 15); ctx.lineTo(cx + 2, cy + 15); ctx.stroke();

      // Ball
      const ballX = cx + (ballPos / 100) * ir * 0.6;
      const ballY = cy + 15 - Math.abs(ballPos / 100) * 8;
      const ballGrad = ctx.createRadialGradient(ballX - 3, ballY - 3, 0, ballX, ballY, 7);
      ballGrad.addColorStop(0, "rgba(255,255,255,0.3)"); ballGrad.addColorStop(1, "rgba(40,42,50,0.9)");
      ctx.beginPath(); ctx.arc(ballX, ballY, 7, 0, Math.PI * 2); ctx.fillStyle = ballGrad; ctx.fill();
      ctx.lineWidth = 0.5; ctx.strokeStyle = "rgba(255,255,255,0.1)"; ctx.stroke();

      // Airplane symbol that banks
      ctx.save(); ctx.translate(cx, cy - 5); ctx.rotate((-turnRate * Math.PI) / 180);
      ctx.strokeStyle = "#c9a44a"; ctx.lineWidth = 2; ctx.lineCap = "round";
      // Left wing
      ctx.beginPath(); ctx.moveTo(-26, 2); ctx.lineTo(-6, 0); ctx.stroke();
      // Right wing
      ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(26, 2); ctx.stroke();
      // Fuselage
      ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(0, 12); ctx.stroke();
      // Tail
      ctx.beginPath(); ctx.moveTo(-6, 10); ctx.lineTo(6, 10); ctx.stroke();
      ctx.restore();

      // Turn rate marks (L/R 2min turns)
      ctx.strokeStyle = "rgba(170,162,146,0.25)"; ctx.lineWidth = 1;
      [-2, -1, 0, 1, 2].forEach(t => {
        const ang = Math.PI * 1.5 + (t / 3) * (Math.PI * 0.4);
        const i1 = ir - 4, i2 = ir - 8;
        ctx.beginPath(); ctx.moveTo(cx + Math.cos(ang) * i1, cy + Math.sin(ang) * i1);
        ctx.lineTo(cx + Math.cos(ang) * i2, cy + Math.sin(ang) * i2); ctx.stroke();
      });

      ctx.restore();
      drawGlassReflections(ctx, cx, cy, gr);
    }, [turnRate, ballPos]);
    return React.createElement("div", { className: "ha-instrument" },
      React.createElement("div", { className: "ha-instrument-label" }, "Turn Coord"),
      React.createElement("canvas", { ref, className: "ha-gauge-canvas", width: 150, height: 150 })
    );
  }

  /* ============================================================
     HEADING INDICATOR
     ============================================================ */
  function HeadingIndicator({ heading }) {
    const ref = useRef(null);
    useEffect(() => {
      const c = ref.current; if (!c) return;
      const size = 150, ctx = setupCanvas(c, size, size);
      const cx = size / 2, cy = size / 2, r = size / 2 - 4;
      const gr = drawBezel(ctx, cx, cy, r);
      const ir = gr - 4;

      // Compass rose (rotates opposite to heading so it turns with aircraft)
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, ir, 0, Math.PI * 2); ctx.clip();
      ctx.translate(cx, cy); ctx.rotate((-heading * Math.PI) / 180);

      // Direction labels
      const dirs = [["N", 0, "#c94040"], ["3", 30, "rgba(170,162,146,0.35)"], ["6", 60, "rgba(170,162,146,0.35)"],
        ["E", 90, "rgba(170,162,146,0.45)"], ["12", 120, "rgba(170,162,146,0.35)"], ["15", 150, "rgba(170,162,146,0.35)"],
        ["S", 180, "rgba(170,162,146,0.45)"], ["21", 210, "rgba(170,162,146,0.35)"], ["24", 240, "rgba(170,162,146,0.35)"],
        ["W", 270, "rgba(170,162,146,0.45)"], ["30", 300, "rgba(170,162,146,0.35)"], ["33", 330, "rgba(170,162,146,0.35)"]];
      dirs.forEach(([lbl, deg, col]) => {
        const rad = (deg * Math.PI) / 180;
        const tx = Math.sin(rad) * (ir - 16);
        const ty = -Math.cos(rad) * (ir - 16);
        ctx.font = lbl === "N" ? "bold 9px 'Share Tech Mono'" : "8px 'Share Tech Mono'";
        ctx.fillStyle = col; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(lbl, tx, ty);
      });

      // Tick marks
      for (let d = 0; d < 360; d += 5) {
        const rad = (d * Math.PI) / 180;
        const major = d % 30 === 0;
        const i1 = major ? ir - 8 : d % 10 === 0 ? ir - 5 : ir - 3;
        const i2 = ir - 1;
        ctx.beginPath(); ctx.moveTo(Math.sin(rad) * i1, -Math.cos(rad) * i1);
        ctx.lineTo(Math.sin(rad) * i2, -Math.cos(rad) * i2);
        ctx.lineWidth = major ? 1.5 : 0.6;
        ctx.strokeStyle = major ? "rgba(170,162,146,0.35)" : "rgba(170,162,146,0.15)";
        ctx.stroke();
      }

      ctx.restore();

      // Fixed lubber line at top
      ctx.beginPath(); ctx.moveTo(cx, cy - ir + 2); ctx.lineTo(cx - 5, cy - ir + 10); ctx.lineTo(cx + 5, cy - ir + 10); ctx.closePath();
      ctx.fillStyle = "#c94040"; ctx.shadowColor = "rgba(201,64,64,0.3)"; ctx.shadowBlur = 3; ctx.fill(); ctx.shadowBlur = 0;

      // Digital readout
      ctx.fillStyle = "rgba(8,10,14,0.8)"; ctx.fillRect(cx - 20, cy + 12, 40, 12);
      ctx.strokeStyle = "rgba(120,112,96,0.12)"; ctx.lineWidth = 0.5; ctx.strokeRect(cx - 20, cy + 12, 40, 12);
      ctx.font = "bold 9px 'Share Tech Mono'"; ctx.fillStyle = "rgba(195,185,165,0.7)";
      ctx.textAlign = "center"; ctx.fillText(String(Math.round(heading)).padStart(3, "0"), cx, cy + 21);

      drawGlassReflections(ctx, cx, cy, gr);
    }, [heading]);
    return React.createElement("div", { className: "ha-instrument" },
      React.createElement("div", { className: "ha-instrument-label" }, "Heading"),
      React.createElement("canvas", { ref, className: "ha-gauge-canvas", width: 150, height: 150 })
    );
  }

  /* ============================================================
     VSI (VERTICAL SPEED)
     ============================================================ */
  function VSI({ value }) {
    const ref = useRef(null);
    useEffect(() => {
      const c = ref.current; if (!c) return;
      const size = 150, ctx = setupCanvas(c, size, size);
      const cx = size / 2, cy = size / 2, r = size / 2 - 4;
      const gr = drawBezel(ctx, cx, cy, r);
      const ir = gr - 4;

      // Scale: -2000 to +2000 ft/min
      const max = 2000;
      const rates = [-20, -15, -10, -5, 0, 5, 10, 15, 20];
      rates.forEach((rate, i) => {
        const pct = (rate + max / 100) / (max / 50); // normalize
        const ang = Math.PI * 1.25 + (i / (rates.length - 1)) * (Math.PI * 1.5);
        const major = rate % 10 === 0;
        const i1 = major ? ir - 10 : ir - 5;
        const i2 = ir - 2;
        ctx.beginPath(); ctx.moveTo(cx + Math.cos(ang) * i1, cy + Math.sin(ang) * i1);
        ctx.lineTo(cx + Math.cos(ang) * i2, cy + Math.sin(ang) * i2);
        ctx.lineWidth = major ? 1.5 : 0.7;
        ctx.strokeStyle = rate === 0 ? "rgba(201,64,64,0.45)" : major ? "rgba(170,162,146,0.4)" : "rgba(170,162,146,0.18)";
        ctx.stroke();
        if (major && rate !== 0) {
          ctx.font = "8px 'Share Tech Mono'"; ctx.fillStyle = "rgba(170,162,146,0.35)";
          ctx.textAlign = "center"; ctx.textBaseline = "middle";
          const lx = cx + Math.cos(ang) * (ir - 18);
          const ly = cy + Math.sin(ang) * (ir - 18);
          ctx.fillText(String(Math.abs(rate)), lx, ly);
        }
      });

      // Needle
      const pct = Math.min(Math.max((value + max) / (max * 2), 0), 1);
      const ang = Math.PI * 1.25 + pct * (Math.PI * 1.5);
      drawNeedle(ctx, cx, cy, ang, ir - 6, "#c9a44a", 2);

      // Digital readout
      ctx.font = "bold 10px 'Share Tech Mono'"; ctx.fillStyle = "rgba(195,185,165,0.7)";
      ctx.textAlign = "center"; ctx.fillText((value >= 0 ? "+" : "") + String(Math.round(value)), cx, cy + 22);
      ctx.font = "6px 'Saira'"; ctx.fillStyle = "rgba(168,136,53,0.4)"; ctx.fillText("FT/MIN", cx, cy + 32);

      drawGlassReflections(ctx, cx, cy, gr);
    }, [value]);
    return React.createElement("div", { className: "ha-instrument" },
      React.createElement("div", { className: "ha-instrument-label" }, "VSI"),
      React.createElement("canvas", { ref, className: "ha-gauge-canvas", width: 150, height: 150 })
    );
  }

  /* ============================================================
     ANNUNCIATOR LIGHT
     ============================================================ */
  function Annunciator({ label, color, on }) {
    const onClass = on ? " on-" + color : "";
    return React.createElement("div", { className: "ha-annunciator" },
      React.createElement("div", { className: "ha-annunciator-lamp" + onClass }),
      React.createElement("span", { className: "ha-annunciator-label" }, label)
    );
  }

  /* ============================================================
     TOGGLE SWITCH
     ============================================================ */
  function ToggleSwitch({ label, on, onChange }) {
    return React.createElement("div", { className: "ha-toggle", onClick: onChange },
      React.createElement("div", { className: "ha-toggle-track " + (on ? "on" : "") },
        React.createElement("div", { className: "ha-toggle-knob" })
      ),
      React.createElement("span", { className: "ha-toggle-label" }, label)
    );
  }

  /* ============================================================
     YOKE SVG
     ============================================================ */
  function Yoke() {
    return React.createElement("svg", { viewBox: "0 0 200 120", className: "ha-yoke-svg" },
      // Column
      React.createElement("rect", { x: 92, y: 50, width: 16, height: 70, rx: 3, fill: "#2a2c34", stroke: "rgba(255,255,255,0.04)", strokeWidth: 0.5 }),
      // Wheel arc
      React.createElement("path", {
        d: "M 20 60 Q 100 10 180 60",
        fill: "none", stroke: "#3a3c44", strokeWidth: 8, strokeLinecap: "round"
      }),
      // Inner arc highlight
      React.createElement("path", {
        d: "M 20 60 Q 100 10 180 60",
        fill: "none", stroke: "rgba(255,255,255,0.04)", strokeWidth: 2, strokeLinecap: "round"
      }),
      // Spokes
      React.createElement("line", { x1: 100, y1: 60, x2: 30, y2: 58, stroke: "#3a3c44", strokeWidth: 4, strokeLinecap: "round" }),
      React.createElement("line", { x1: 100, y1: 60, x2: 170, y2: 58, stroke: "#3a3c44", strokeWidth: 4, strokeLinecap: "round" }),
      // Center hub
      React.createElement("circle", { cx: 100, cy: 60, r: 12, fill: "#35373f", stroke: "rgba(255,255,255,0.05)", strokeWidth: 0.5 }),
      React.createElement("circle", { cx: 100, cy: 60, r: 6, fill: "#2a2c34" }),
      // Buttons on yoke
      React.createElement("rect", { x: 94, y: 54, width: 12, height: 6, rx: 2, fill: "#45474f" }),
      React.createElement("rect", { x: 94, y: 62, width: 12, height: 6, rx: 2, fill: "#45474f" })
    );
  }

  /* ============================================================
     THROTTLE LEVER
     ============================================================ */
  function ThrottleLever({ label, pos }) {
    return React.createElement("div", { className: "ha-lever" },
      React.createElement("div", {
        className: "ha-lever-handle",
        style: { bottom: (pos * 100) + "%" }
      }),
      React.createElement("span", { className: "ha-lever-label" }, label)
    );
  }

  /* ============================================================
     MAIN COCKPIT PAGE
     ============================================================ */
  function CockpitPage() {
    const [status, setStatus] = useState(null);
    const [tick, setTick] = useState(0);
    const [switches, setSwitches] = useState({ nav: true, com: true, strobe: false, land: false, pump: true, pitot: true });

    useEffect(() => {
      SDK.api.getStatus().then(s => setStatus(s)).catch(() => {});
      const iv = setInterval(() => { setTick(t => t + 1); SDK.api.getStatus().then(s => setStatus(s)).catch(() => {}); }, 3000);
      return () => clearInterval(iv);
    }, []);

    const sessions = status?.session_count ?? 0;
    const memPct = status?.memory_percent ?? 0;
    const cpuPct = status?.cpu_percent ?? 0;
    const uptime = status?.uptime_seconds ?? 0;
    const state = status?.state || "offline";

    // Simulated instrument values that update
    const heading = (tick * 7) % 360;
    const airspeed = 60 + Math.sin(tick * 0.3) * 30 + sessions * 0.5;
    const pitch = Math.sin(tick * 0.2) * 8;
    const bank = Math.sin(tick * 0.15) * 15;
    const altitude = 1200 + Math.sin(tick * 0.1) * 400 + sessions * 10;
    const turnRate = Math.sin(tick * 0.25) * 12;
    const ballPos = Math.sin(tick * 0.18) * 40;
    const vsi = Math.sin(tick * 0.12) * 800;

    const toggle = (k) => setSwitches(s => ({ ...s, [k]: !s[k] }));

    return React.createElement("div", { className: "ha-cockpit" },
      // Glare shield
      React.createElement("div", { className: "ha-glare-shield" },
        React.createElement("div", { className: "ha-crest" },
          React.createElement("div", { className: "ha-crest-badge" },
            React.createElement("svg", { viewBox: "0 0 24 24", width: 14, height: 14 },
              React.createElement("path", { d: "M2 12h20M12 2v20M4.93 4.93l14.14 14.14M19.07 4.93L4.93 19.07", stroke: "#a88835", strokeWidth: 1.5, fill: "none" }),
              React.createElement("circle", { cx: 12, cy: 12, r: 3, stroke: "#a88835", strokeWidth: 1.5, fill: "none" })
            )
          ),
          React.createElement("div", null,
            React.createElement("div", { className: "ha-crest-title" }, "Hermes Airways"),
            React.createElement("div", { className: "ha-crest-sub" }, "Hackathon Flight 26")
          )
        ),
        React.createElement("div", { style: { display: "flex", alignItems: "center", gap: "0.5rem" } },
          React.createElement("span", { style: { fontFamily: "'Share Tech Mono'", fontSize: "0.65rem", color: "rgba(175,165,145,0.5)" } }, "UTC " + new Date().toISOString().slice(11, 16)),
          React.createElement("div", { style: { width: 6, height: 6, borderRadius: "50%", background: state === "idle" || state === "ready" ? "#387848" : "#a88028", boxShadow: "0 0 6px " + (state === "idle" || state === "ready" ? "rgba(56,120,72,0.3)" : "rgba(168,128,40,0.2)") } })
        )
      ),

      // Annunciator row
      React.createElement("div", { className: "ha-annunciator-row" },
        React.createElement(Annunciator, { label: "Master", color: "green", on: true }),
        React.createElement(Annunciator, { label: "Engine", color: "green", on: state !== "offline" }),
        React.createElement(Annunciator, { label: "Oil Press", color: "green", on: true }),
        React.createElement(Annunciator, { label: "Vacuum", color: "green", on: true }),
        React.createElement(Annunciator, { label: "Gen", color: "amber", on: cpuPct > 70 }),
        React.createElement(Annunciator, { label: "Fuel Pump", color: "green", on: switches.pump }),
        React.createElement(Annunciator, { label: "Pitot Heat", color: "amber", on: switches.pitot }),
        React.createElement(Annunciator, { label: "Strobe", color: "green", on: switches.strobe }),
        React.createElement(Annunciator, { label: "Landing", color: "green", on: switches.land }),
        React.createElement(Annunciator, { label: "Low Fuel", color: "red", on: memPct > 90 }),
        React.createElement(Annunciator, { label: "Door", color: "red", on: false })
      ),

      // Main instrument panel
      React.createElement("div", { className: "ha-panel" },
        // 6-pack
        React.createElement("div", { className: "ha-sixpack" },
          React.createElement(Airspeed, { value: airspeed }),
          React.createElement(ArtificialHorizon, { pitch, bank }),
          React.createElement(Altimeter, { value: altitude }),
          React.createElement(TurnCoordinator, { turnRate, ballPos }),
          React.createElement(HeadingIndicator, { heading }),
          React.createElement(VSI, { value: vsi })
        ),

        // Sky window (small)
        React.createElement("div", { style: { display: "flex", justifyContent: "center" } },
          React.createElement(SkyWindow)
        ),

        // Bottom row: switches, yoke, throttles
        React.createElement("div", { className: "ha-bottom-row" },
          React.createElement("div", { className: "ha-switch-panel" },
            React.createElement("div", { className: "ha-instrument-label", style: { marginBottom: "0.3rem" } }, "Switch Panel"),
            React.createElement("div", { className: "ha-switch-grid" },
              React.createElement(ToggleSwitch, { label: "Nav", on: switches.nav, onChange: () => toggle("nav") }),
              React.createElement(ToggleSwitch, { label: "Com", on: switches.com, onChange: () => toggle("com") }),
              React.createElement(ToggleSwitch, { label: "Strobe", on: switches.strobe, onChange: () => toggle("strobe") }),
              React.createElement(ToggleSwitch, { label: "Land", on: switches.land, onChange: () => toggle("land") }),
              React.createElement(ToggleSwitch, { label: "Pump", on: switches.pump, onChange: () => toggle("pump") }),
              React.createElement(ToggleSwitch, { label: "Pitot", on: switches.pitot, onChange: () => toggle("pitot") })
            )
          ),
          React.createElement("div", { className: "ha-yoke-area", style: { display: "flex", alignItems: "center", justifyContent: "center" } },
            React.createElement(Yoke)
          ),
          React.createElement("div", { className: "ha-throttle-panel" },
            React.createElement("div", { className: "ha-instrument-label", style: { marginBottom: "0.3rem" } }, "Throttle"),
            React.createElement("div", { className: "ha-throttle-track" },
              React.createElement(ThrottleLever, { label: "THR", pos: 0.7 + Math.sin(tick * 0.08) * 0.15 }),
              React.createElement(ThrottleLever, { label: "PROP", pos: 0.6 + Math.sin(tick * 0.06) * 0.1 }),
              React.createElement(ThrottleLever, { label: "MIX", pos: 0.8 + Math.sin(tick * 0.04) * 0.05 })
            )
          )
        )
      )
    );
  }

  /* ============================================================
     SIDEBAR — Compact telemetry strip
     ============================================================ */
  function SidebarPanel() {
    const [status, setStatus] = useState(null);
    const [tick, setTick] = useState(0);

    useEffect(() => {
      SDK.api.getStatus().then(s => setStatus(s)).catch(() => {});
      const iv = setInterval(() => { setTick(t => t + 1); SDK.api.getStatus().then(s => setStatus(s)).catch(() => {}); }, 3000);
      return () => clearInterval(iv);
    }, []);

    const state = status?.state || "--";

    return React.createElement("div", { className: "ha-sidebar" },
      React.createElement("div", { className: "ha-sidebar-header" }, "Systems"),
      React.createElement("div", { className: "ha-sidebar-row" },
        React.createElement("span", { className: "ha-sidebar-key" }, "Status"),
        React.createElement("span", { className: "ha-sidebar-val " + ((state === "idle" || state === "ready") ? "online" : "busy") }, state)
      ),
      React.createElement("div", { className: "ha-sidebar-row" },
        React.createElement("span", { className: "ha-sidebar-key" }, "CPU"),
        React.createElement("span", { className: "ha-sidebar-val" }, Math.round(status?.cpu_percent ?? 0) + "%")
      ),
      React.createElement("div", { className: "ha-sidebar-row" },
        React.createElement("span", { className: "ha-sidebar-key" }, "Mem"),
        React.createElement("span", { className: "ha-sidebar-val" }, Math.round(status?.memory_percent ?? 0) + "%")
      ),
      React.createElement("div", { className: "ha-sidebar-row" },
        React.createElement("span", { className: "ha-sidebar-key" }, "Sess"),
        React.createElement("span", { className: "ha-sidebar-val" }, status?.session_count ?? 0)
      ),
      React.createElement("div", { className: "ha-sidebar-row" },
        React.createElement("span", { className: "ha-sidebar-key" }, "Up"),
        React.createElement("span", { className: "ha-sidebar-val" }, status ? fmtUptime(status.uptime_seconds) : "--")
      ),
      React.createElement("div", { className: "ha-sidebar-row" },
        React.createElement("span", { className: "ha-sidebar-key" }, "Ver"),
        React.createElement("span", { className: "ha-sidebar-val" }, status?.version || "--")
      )
    );
  }

  /* ============================================================
     HEADER CREST (for sidebar slot)
     ============================================================ */
  function HeaderCrest() {
    return React.createElement("div", { className: "ha-crest" },
      React.createElement("div", { className: "ha-crest-badge" },
        React.createElement("svg", { viewBox: "0 0 24 24", width: 14, height: 14 },
          React.createElement("path", { d: "M2 12h20M12 2v20M4.93 4.93l14.14 14.14M19.07 4.93L4.93 19.07", stroke: "#a88835", strokeWidth: 1.5, fill: "none" }),
          React.createElement("circle", { cx: 12, cy: 12, r: 3, stroke: "#a88835", strokeWidth: 1.5, fill: "none" })
        )
      ),
      React.createElement("div", null,
        React.createElement("div", { className: "ha-crest-title" }, "Hermes Airways"),
        React.createElement("div", { className: "ha-crest-sub" }, "Hackathon Flight 26")
      )
    );
  }

  function FooterTagline() {
    return React.createElement("span", { className: "ha-footer" }, "Cleared for takeoff · Hermes Hackathon 2026");
  }

  /* ============================================================
     REGISTER
     ============================================================ */
  window.__HERMES_PLUGINS__.register("hermes-airways", CockpitPage);
  window.__HERMES_PLUGINS__.registerSlot("hermes-airways", "sidebar", SidebarPanel);
  window.__HERMES_PLUGINS__.registerSlot("hermes-airways", "header-left", HeaderCrest);
  window.__HERMES_PLUGINS__.registerSlot("hermes-airways", "footer-right", FooterTagline);
})();
