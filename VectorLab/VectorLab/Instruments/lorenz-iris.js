(() => {
  const vp = document.getElementById('vp');
  const cv = document.getElementById('gl'), g = cv.getContext('2d');
  const $ = id => document.getElementById(id);
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const hashQ = VectorHost.initial;
  const SLIDERS = ['sigma', 'rho', 'beta', 'gap', 'speed', 'trail'];
  const hnum = (k, d) => hashQ.has(k) && isFinite(+hashQ.get(k)) ? +hashQ.get(k) : d;
  SLIDERS.forEach(k => { if (hashQ.has(k) && isFinite(+hashQ.get(k))) $(k).value = hashQ.get(k); });

  let sigma = 10, rho = 28, beta = 8 / 3, gapExp = -5;
  let speedSteps = [0, 1, 2, 4, 6, 10, 16, 24, 40];
  let stepsPerFrame = speedSteps[3];
  let trailMax = 5000;
  const DT = 0.005;
  let yaw = hnum('yaw', 0.6), pitch = Math.max(-1.5, Math.min(1.5, hnum('pitch', -0.35)));
  let spin = !reduceMotion && hashQ.get('spin') !== '0', paused = reduceMotion, showB = hashQ.get('second') !== '0';
  let zoom = 1;
  const setZoom = z => { zoom = Math.max(0.3, Math.min(12, z)); };
  setZoom(hnum('zoom', 1));
  let t = 0;
  let A, B;

  function makeTraj(p) { return { p: p.slice(), buf: new Float32Array(20000 * 3), head: 0, len: 0 }; }
  function push(tr) {
    const i = tr.head * 3;
    tr.buf[i] = tr.p[0]; tr.buf[i + 1] = tr.p[1]; tr.buf[i + 2] = tr.p[2];
    tr.head = (tr.head + 1) % 20000;
    tr.len = Math.min(tr.len + 1, 20000);
  }
  function f(x, y, z) { return [sigma * (y - x), x * (rho - z) - y, x * y - beta * z]; }
  function rk4(p) {
    const [x, y, z] = p;
    const k1 = f(x, y, z);
    const k2 = f(x + k1[0] * DT / 2, y + k1[1] * DT / 2, z + k1[2] * DT / 2);
    const k3 = f(x + k2[0] * DT / 2, y + k2[1] * DT / 2, z + k2[2] * DT / 2);
    const k4 = f(x + k3[0] * DT, y + k3[1] * DT, z + k3[2] * DT);
    for (let i = 0; i < 3; i++) p[i] += DT / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]);
  }

  function restart() {
    const start = [1, 1, 1];
    A = makeTraj(start);
    B = makeTraj([start[0] + Math.pow(10, gapExp), start[1], start[2]]);
    t = 0;
    push(A); push(B);
  }

  let W = 0, H = 0, dpr = 1;
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = vp.clientWidth; H = vp.clientHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  }
  new ResizeObserver(resize).observe(vp);
  resize();

  const BUCKETS = 8;
  function project(x, y, z, cy, sy, cp, sp, s) {
    const X = x, Y = y, Z = z - 25;
    const x1 = X * cy - Y * sy, y1 = X * sy + Y * cy;
    const y2 = y1 * cp - Z * sp, z2 = y1 * sp + Z * cp;
    const persp = 1 / (1 + y2 / 160);
    return [W / 2 + x1 * s * persp, H / 2 - z2 * s * persp, y2];
  }

  function drawTraj(tr, color, cy, sy, cp, sp, s) {
    const n = Math.min(tr.len, trailMax);
    if (n < 2) return;
    const paths = Array.from({ length: BUCKETS }, () => new Path2D());
    let idx = (tr.head - n + 20000) % 20000;
    let prev = project(tr.buf[idx * 3], tr.buf[idx * 3 + 1], tr.buf[idx * 3 + 2], cy, sy, cp, sp, s);
    for (let k = 1; k < n; k++) {
      idx = (idx + 1) % 20000;
      const cur = project(tr.buf[idx * 3], tr.buf[idx * 3 + 1], tr.buf[idx * 3 + 2], cy, sy, cp, sp, s);
      const depth = (cur[2] + 30) / 60;
      const age = k / n;
      const b = Math.max(0, Math.min(BUCKETS - 1, Math.floor((1 - depth) * 0.6 * BUCKETS + age * 0.4 * BUCKETS)));
      paths[b].moveTo(prev[0], prev[1]); paths[b].lineTo(cur[0], cur[1]);
      prev = cur;
    }
    g.strokeStyle = color;
    g.lineWidth = 1.3;
    for (let b = 0; b < BUCKETS; b++) {
      g.globalAlpha = 0.12 + 0.88 * (b + 1) / BUCKETS;
      g.stroke(paths[b]);
    }
    g.globalAlpha = 1;
    g.fillStyle = color;
    g.beginPath(); g.arc(prev[0], prev[1], 3.2, 0, Math.PI * 2); g.fill();
  }

  function drawAxes(cy, sy, cp, sp, s) {
    const o = project(0, 0, 25, cy, sy, cp, sp, s);
    const ends = [[[20, 0, 25], 'x'], [[0, 20, 25], 'y'], [[0, 0, 45], 'z']];
    g.strokeStyle = '#4fd0ff'; g.fillStyle = '#4fd0ff'; g.lineWidth = 1; g.globalAlpha = 0.55;
    g.font = '12px "IBM Plex Mono", monospace';
    for (const [p, label] of ends) {
      const e = project(p[0], p[1], p[2], cy, sy, cp, sp, s);
      g.beginPath(); g.moveTo(o[0], o[1]); g.lineTo(e[0], e[1]); g.stroke();
      g.fillText(label, e[0] + 4, e[1] - 4);
    }
    g.globalAlpha = 1;
  }

  const fmt = v => (v >= 0 ? ' ' : '') + v.toFixed(2);
  function hud() {
    $('hT').textContent = t.toFixed(2);
    $('hA').textContent = A.p.map(fmt).join(',');
    $('hB').textContent = showB ? B.p.map(fmt).join(',') : '—';
    const d = Math.hypot(A.p[0] - B.p[0], A.p[1] - B.p[1], A.p[2] - B.p[2]);
    $('hD').textContent = showB ? (d < 0.01 ? d.toExponential(2) : d.toFixed(2)) : '—';
    $('hZ').textContent = zoom.toFixed(1) + '×';
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!paused) {
      for (let i = 0; i < stepsPerFrame; i++) {
        rk4(A.p); rk4(B.p); push(A); push(B); t += DT;
        if (!isFinite(A.p[0]) || Math.abs(A.p[0]) > 1e6) { restart(); break; }
      }
    }
    if (spin && !dragging) yaw += dt * 0.25;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const s = Math.min(W, H) / 62 * zoom;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    drawAxes(cy, sy, cp, sp, s);
    if (showB) drawTraj(B, '#ff4fd8', cy, sy, cp, sp, s);
    drawTraj(A, '#ffd23f', cy, sy, cp, sp, s);
    hud();
  }

  let dragging = false, lx = 0, ly = 0, pinch0 = 0, zoom0 = 1;
  const pts = new Map();
  const pinchDist = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  vp.addEventListener('pointerdown', e => {
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    vp.setPointerCapture(e.pointerId);
    if (pts.size === 1) { lx = e.clientX; ly = e.clientY; }
    if (pts.size === 2) { pinch0 = pinchDist(); zoom0 = zoom; }
    dragging = true;
  });
  vp.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size >= 2) { if (pinch0) setZoom(zoom0 * pinchDist() / pinch0); return; }
    yaw += (e.clientX - lx) * 0.008;
    pitch = Math.max(-1.5, Math.min(1.5, pitch + (e.clientY - ly) * 0.008));
    lx = e.clientX; ly = e.clientY;
  });
  const end = e => {
    pts.delete(e.pointerId);
    if (pts.size === 1) { const p = [...pts.values()][0]; lx = p.x; ly = p.y; }
    if (pts.size < 2) pinch0 = 0;
    dragging = pts.size > 0;
  };
  vp.addEventListener('pointerup', end);
  vp.addEventListener('pointercancel', end);
  vp.addEventListener('wheel', e => { e.preventDefault(); setZoom(zoom * Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
  vp.addEventListener('dblclick', () => { setZoom(1); yaw = 0.6; pitch = -0.35; });
  $('zoomIn').onclick = () => setZoom(zoom * 1.25);
  $('zoomOut').onclick = () => setZoom(zoom / 1.25);
  $('resetView').onclick = () => { setZoom(1); yaw = 0.6; pitch = -0.35; };

  function bind(id, fn, show) {
    const el = $(id);
    const upd = () => { const v = +el.value; fn(v); $(id + 'Out').textContent = show(v); };
    el.addEventListener('input', upd);
    upd();
  }
  bind('sigma', v => sigma = v, v => v.toFixed(2));
  bind('rho', v => rho = v, v => v.toFixed(2));
  bind('beta', v => beta = v, v => v.toFixed(3));
  bind('speed', v => stepsPerFrame = speedSteps[v], v => v === 0 ? 'stopped' : String(speedSteps[v] / 4) + '×');
  bind('trail', v => trailMax = v, v => String(v));
  $('gap').addEventListener('input', e => { gapExp = +e.target.value; $('gapOut').textContent = '1e' + gapExp; restart(); });
  gapExp = +$('gap').value; $('gapOut').textContent = '1e' + gapExp;

  function settings() {
    const q = new URLSearchParams();
    SLIDERS.forEach(k => q.set(k, $(k).value));
    const tau = 2 * Math.PI;
    q.set('zoom', zoom.toFixed(2));
    q.set('yaw', (((yaw % tau) + tau) % tau).toFixed(2));
    q.set('pitch', pitch.toFixed(2));
    if (!spin) q.set('spin', '0');
    if (!showB) q.set('second', '0');
    return q;
  }

  const toggle = (id, get, set) => $(id).onclick = () => { set(!get()); $(id).setAttribute('aria-pressed', get()); };
  $('restart').onclick = restart;
  $('pause').onclick = () => { paused = !paused; $('pause').setAttribute('aria-pressed', paused); $('pause').textContent = paused ? 'Resume' : 'Pause'; };
  toggle('spin', () => spin, v => spin = v);
  $('spin').setAttribute('aria-pressed', spin);
  toggle('showB', () => showB, v => showB = v);
  $('showB').setAttribute('aria-pressed', showB);
  $('pause').setAttribute('aria-pressed', paused);
  $('pause').textContent = paused ? 'Resume' : 'Pause';
  const setSlider = (id, v) => { $(id).value = v; $(id).dispatchEvent(new Event('input')); };
  $('classic').onclick = () => { setSlider('sigma', 10); setSlider('rho', 28); setSlider('beta', 2.6667); restart(); };
  document.querySelectorAll('[data-rho]').forEach(b => b.onclick = () => { setSlider('rho', +b.dataset.rho); restart(); });

  restart();
  // Begin with a visible orbit. Restart always returns to the two initial points.
  for (let i = 0; i < 3600; i++) { rk4(A.p); rk4(B.p); push(A); push(B); t += DT; }
  VectorHost.connect(settings, frame);
})();
