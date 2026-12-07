(() => {
  const W = 1024, H = 780;
  const store = document.getElementById('store'), sc = store.getContext('2d');
  const beam = document.getElementById('beam'), bc = beam.getContext('2d');
  const $ = id => document.getElementById(id);
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const KEYS = ['r', 'x0', 'steps', 'baud'];
  try {
    const q = VectorHost.initial;
    KEYS.forEach(k => {
      if (!q.has(k) || !isFinite(+q.get(k))) return;
      const el = $(k), old = el.value;
      el.value = q.get(k);
      if (el.value === '') el.value = old;
    });
  } catch (e) {}
  $('rOut').textContent = (+$('r').value).toFixed(3);
  $('xOut').textContent = (+$('x0').value).toFixed(3);
  $('stepsOut').textContent = $('steps').value;
  $('baudPlate').textContent = +$('baud').value ? $('baud').value + ' baud' : 'Local';

  const PX = 172, PY = 50, PS = 680;
  const tx = x => PX + x * PS;
  const ty = y => H - PY - y * PS;

  let r = +$('r').value, x0 = +$('x0').value, x = x0, n = 0;
  let queue = [], running = false, budget = 0, last = performance.now();
  let beamPos = [tx(0), ty(0)], flash = 0;

  const fmt = (v, d) => v.toFixed(d);

  function glow(ctx, a) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `rgba(93,255,138,${a})`;
    ctx.fillStyle = `rgba(93,255,138,${a})`;
    ctx.shadowColor = 'rgba(93,255,138,0.8)';
    ctx.shadowBlur = 5;
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
  }

  function drawItem(it) {
    glow(sc, it.a ?? 0.5);
    if (it.t === 'line') {
      sc.beginPath(); sc.moveTo(it.x1, it.y1); sc.lineTo(it.x2, it.y2); sc.stroke();
      beamPos = [it.x2, it.y2];
    } else if (it.t === 'text') {
      sc.font = '26px Menlo, monospace';
      sc.shadowBlur = 3;
      sc.fillText(it.s, it.x, it.y);
      beamPos = [it.x + sc.measureText(it.s).width, it.y];
    } else if (it.t === 'orbit') {
      const y = it.to;
      const segs = [
        { t: 'line', x1: tx(it.from), y1: ty(it.from), x2: tx(it.from), y2: ty(y), a: 0.45 },
        { t: 'line', x1: tx(it.from), y1: ty(y), x2: tx(y), y2: ty(y), a: 0.45 }
      ];
      queue.unshift(...segs);
      return false;
    }
    return true;
  }

  function line(x1, y1, x2, y2, a) { queue.push({ t: 'line', x1, y1, x2, y2, a }); }

  function queueFrame() {
    const a = 0.55;
    line(tx(0), ty(0), tx(1), ty(0), a);
    line(tx(1), ty(0), tx(1), ty(1), a);
    line(tx(1), ty(1), tx(0), ty(1), a);
    line(tx(0), ty(1), tx(0), ty(0), a);
    for (let i = 1; i < 10; i++) {
      const t = i / 10, k = i === 5 ? 14 : 8;
      line(tx(t), ty(0), tx(t), ty(0) + k, a);
      line(tx(0), ty(t), tx(0) - k, ty(t), a);
    }
    queue.push({ t: 'text', s: '0', x: tx(0) - 22, y: ty(0) + 26 });
    queue.push({ t: 'text', s: '1', x: tx(1) - 6, y: ty(0) + 28 });
    queue.push({ t: 'text', s: '1', x: tx(0) - 24, y: ty(1) + 8 });
    queue.push({ t: 'text', s: 'x(n)', x: tx(0.5) - 20, y: ty(0) + 30 });
    queue.push({ t: 'text', s: 'x(n+1)', x: 18, y: ty(0.5) + 8 });
    const dashes = 40;
    for (let i = 0; i < dashes; i++) {
      const a0 = i / dashes, a1 = (i + 0.55) / dashes;
      line(tx(a0), ty(a0), tx(a1), ty(a1), 0.35);
    }
  }

  function queueCurve() {
    const N = 96;
    let px = 0, py = 0;
    for (let i = 1; i <= N; i++) {
      const xx = i / N, yy = r * xx * (1 - xx);
      line(tx(px), ty(py), tx(xx), ty(yy), 0.6);
      px = xx; py = yy;
    }
    const peak = r / 4;
    queue.push({ t: 'text', s: 'R=' + fmt(r, 3), x: tx(0.5) - 36, y: ty(peak) - 14 });
  }

  function newOrbit() {
    x = x0; n = 0;
    line(tx(x), ty(0), tx(x), ty(0), 0.5);
    updateReadout();
  }

  function iterate(k) {
    let from = x;
    for (let i = 0; i < k; i++) {
      const to = r * from * (1 - from);
      queue.push({ t: 'orbit', from, to });
      from = to;
    }
    x = from; n += k;
    updateReadout();
  }

  function erase() {
    queue = [];
    flash = 1;
    sc.globalCompositeOperation = 'source-over';
    sc.shadowBlur = 0;
    sc.clearRect(0, 0, W, H);
    queueFrame(); queueCurve(); newOrbit();
  }

  function updateReadout() {
    $('oN').textContent = n;
    $('oX').textContent = fmt(x, 6);
    $('oR').textContent = fmt(r, 3);
    $('oF').textContent = fmt(1 - 1 / r, 4);
  }

  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    const baud = +$('baud').value;
    if (baud === 0 || reduceMotion) {
      let guard = 0;
      while (queue.length && guard++ < 20000) { const it = queue.shift(); drawItem(it); }
    } else {
      budget += dt * baud / 10 / 5;
      while (queue.length && budget >= 1) {
        const it = queue.shift();
        if (drawItem(it)) budget -= 1;
      }
      if (!queue.length) budget = Math.min(budget, 1);
    }
    if (running && queue.length < 4) iterate(1);

    bc.clearRect(0, 0, W, H);
    if (flash > 0) {
      bc.globalCompositeOperation = 'source-over';
      bc.fillStyle = `rgba(120,255,160,${0.85 * flash})`;
      bc.fillRect(0, 0, W, H);
      flash = Math.max(0, flash - dt * 2.2);
    }
    if (queue.length) {
      bc.globalCompositeOperation = 'lighter';
      bc.fillStyle = 'rgba(200,255,215,0.95)';
      bc.shadowColor = 'rgba(93,255,138,1)';
      bc.shadowBlur = 14;
      bc.beginPath(); bc.arc(beamPos[0], beamPos[1], 3, 0, Math.PI * 2); bc.fill();
      bc.shadowBlur = 0;
    }
    $('oBeam').textContent = Math.round(beamPos[0]) + ',' + Math.round(H - beamPos[1]);
  }

  function setR(v) {
    r = v; $('r').value = v; $('rOut').textContent = fmt(r, 3);
    queueCurve(); newOrbit();
  }

  let rTimer = null;
  $('r').addEventListener('input', e => {
    $('rOut').textContent = fmt(+e.target.value, 3);
    clearTimeout(rTimer);
    rTimer = setTimeout(() => setR(+e.target.value), 250);
  });
  $('x0').addEventListener('input', e => {
    x0 = +e.target.value; $('xOut').textContent = fmt(x0, 3);
  });
  $('x0').addEventListener('change', newOrbit);
  $('steps').addEventListener('input', e => { $('stepsOut').textContent = e.target.value; });
  $('baud').addEventListener('change', e => {
    const v = +e.target.value;
    $('baudPlate').textContent = v ? v + ' baud' : 'Local';
  });
  $('iter').onclick = () => iterate(+$('steps').value);
  const toggleRun = () => {
    running = !running;
    $('run').setAttribute('aria-pressed', running);
    $('run').textContent = running ? 'Stop' : 'Run';
  };
  $('run').onclick = toggleRun;
  $('restart').onclick = newOrbit;
  $('curve').onclick = queueCurve;
  $('page').onclick = erase;

  function settings() {
    const q = new URLSearchParams();
    KEYS.forEach(k => q.set(k, $(k).value));
    return q;
  }
  document.querySelectorAll('[data-r]').forEach(b => b.onclick = () => setR(+b.dataset.r));
  addEventListener('keydown', e => {
    if (e.target.matches('input, select')) return;
    if (e.key === ' ') { e.preventDefault(); iterate(+$('steps').value); }
    else if (e.key === 'r' || e.key === 'R') toggleRun();
    else if (e.key === 'p' || e.key === 'P') erase();
  });

  // Power up with a legible stored trace. New strokes use the selected baud rate.
  queueFrame(); queueCurve(); newOrbit(); iterate(+$('steps').value);
  while (queue.length) drawItem(queue.shift());
  VectorHost.connect(settings, frame);
})();
