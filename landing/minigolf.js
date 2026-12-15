// Minigolf na planszy „Strona w budowie”. Bez zależności, canvas 2D.
(() => {
  const W = 760, H = 380, R = 7, HOLE_R = 11, EDGE = 20;
  const MAX_SPEED = 17, MAX_DRAG = 140, MAX_STROKES = 8;
  const C = { paper: '#E4E1D8', fringe: '#AFC0A6', green: '#93AC88', ink: '#161616', red: '#B3261E', sand: '#E9DDBF', water: '#7FA6B8', ball: '#FBFAF7' };

  const LEVELS = [
    { name: 'Rozgrzewka', par: 2, tee: [110, 190], hole: [640, 190], walls: [], sand: [], water: [] },
    { name: 'Zygzak', par: 3, tee: [90, 90], hole: [670, 290],
      walls: [[340, EDGE, 28, 230], [500, 130, 28, 230]], sand: [], water: [] },
    { name: 'Bunkier', par: 2, tee: [110, 190], hole: [640, 190],
      walls: [[300, 60, 24, 90], [300, 230, 24, 90]], sand: [[480, 120, 100, 140]], water: [] },
    { name: 'Mostek', par: 3, tee: [100, 100], hole: [660, 100],
      walls: [], sand: [[540, 250, 90, 110]], water: [[300, EDGE, 160, 250]] },
    { name: 'Wyspa', par: 3, tee: [100, 190], hole: [610, 190],
      walls: [[440, 160, 18, 60, { axis: 'y', range: 70, speed: 1.6 }]], sand: [],
      water: [[520, 90, 180, 40], [520, 250, 180, 40], [660, 130, 40, 120], [520, 130, 40, 35], [520, 215, 40, 35]] },
  ];

  const canvas = document.getElementById('minigolf');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const hud = document.getElementById('mg-hud');
  const card = document.getElementById('mg-card');
  const again = document.getElementById('mg-again');
  const BEST_KEY = 'golfpl-minigolf-best';

  let level, ball, vel, lastPos, strokes, scores, state, drag, msg, msgUntil, t = 0;

  function bestScore() { const v = +localStorage.getItem(BEST_KEY); return v > 0 ? v : null; }

  function startGame() {
    scores = [];
    loadLevel(0);
    again.hidden = true;
  }

  function loadLevel(i) {
    level = i;
    const L = LEVELS[i];
    ball = { x: L.tee[0], y: L.tee[1] };
    lastPos = { ...ball };
    vel = { x: 0, y: 0 };
    strokes = 0;
    state = 'aim';
    drag = null;
    flash(`Dołek ${i + 1}: ${L.name}`);
    renderCard();
  }

  function flash(text, ms = 1600) { msg = text; msgUntil = performance.now() + ms; }

  function wallRect(w) {
    const [x, y, ww, hh, m] = w;
    if (!m) return [x, y, ww, hh];
    const off = Math.sin(t * m.speed) * m.range;
    return m.axis === 'y' ? [x, y + off, ww, hh] : [x + off, y, ww, hh];
  }

  const inside = (p, [x, y, w, h]) => p.x > x && p.x < x + w && p.y > y && p.y < y + h;

  function collideRect(rect) {
    const [x, y, w, h] = rect;
    const cx = Math.max(x, Math.min(ball.x, x + w));
    const cy = Math.max(y, Math.min(ball.y, y + h));
    let dx = ball.x - cx, dy = ball.y - cy;
    let d = Math.hypot(dx, dy);
    if (d >= R) return;
    if (d === 0) {
      // środek piłki w ścianie: wypchnij najkrótszą drogą
      const opts = [[ball.x - x, -1, 0], [x + w - ball.x, 1, 0], [ball.y - y, 0, -1], [y + h - ball.y, 0, 1]];
      opts.sort((a, b) => a[0] - b[0]);
      dx = opts[0][1]; dy = opts[0][2]; d = 1;
      ball.x += dx * (opts[0][0] + R); ball.y += dy * (opts[0][0] + R);
    } else {
      ball.x = cx + (dx / d) * R; ball.y = cy + (dy / d) * R;
    }
    const nx = dx / d, ny = dy / d;
    const vn = vel.x * nx + vel.y * ny;
    if (vn < 0) { vel.x -= 1.75 * vn * nx; vel.y -= 1.75 * vn * ny; }
  }

  function step() {
    const L = LEVELS[level];
    const walls = L.walls.map(wallRect);
    if (state === 'rolling') {
      const sub = 4;
      for (let s = 0; s < sub; s++) {
        ball.x += vel.x / sub; ball.y += vel.y / sub;
        if (ball.x < EDGE + R) { ball.x = EDGE + R; vel.x = Math.abs(vel.x) * 0.75; }
        if (ball.x > W - EDGE - R) { ball.x = W - EDGE - R; vel.x = -Math.abs(vel.x) * 0.75; }
        if (ball.y < EDGE + R) { ball.y = EDGE + R; vel.y = Math.abs(vel.y) * 0.75; }
        if (ball.y > H - EDGE - R) { ball.y = H - EDGE - R; vel.y = -Math.abs(vel.y) * 0.75; }
        walls.forEach(collideRect);
      }
      if (L.water.some(r => inside(ball, r))) {
        strokes++;
        ball = { ...lastPos }; vel = { x: 0, y: 0 };
        state = 'aim';
        flash('Plusk! +1 uderzenie karne');
        renderCard();
        return checkLimit();
      }
      const inSand = L.sand.some(r => inside(ball, r));
      const f = inSand ? 0.9 : 0.983;
      vel.x *= f; vel.y *= f;
      const speed = Math.hypot(vel.x, vel.y);
      const hx = L.hole[0] - ball.x, hy = L.hole[1] - ball.y, hd = Math.hypot(hx, hy);
      if (hd < HOLE_R) {
        if (speed < 7) return sink();
        vel.x += hx * 0.08; vel.y += hy * 0.08; // piłka „liże” dołek
      }
      if (speed < 0.08) { vel = { x: 0, y: 0 }; state = 'aim'; checkLimit(); }
    } else if (state === 'aim') {
      // ruchoma przeszkoda może popchnąć leżącą piłkę
      walls.forEach(collideRect);
    }
  }

  function checkLimit() {
    if (state === 'aim' && strokes >= MAX_STROKES) {
      flash('Limit uderzeń. Idziemy dalej.');
      finishHole();
    }
  }

  function sink() {
    const L = LEVELS[level];
    state = 'sunk';
    ball = { x: L.hole[0], y: L.hole[1] };
    vel = { x: 0, y: 0 };
    const d = strokes - L.par;
    const names = { '-3': 'Albatros!', '-2': 'Eagle!', '-1': 'Birdie!', '0': 'Par', '1': 'Bogey', '2': 'Double bogey' };
    flash(strokes === 1 ? 'Hole in one!' : (names[d] || `+${d}`), 1500);
    finishHole();
  }

  function finishHole() {
    state = 'sunk';
    scores[level] = strokes;
    renderCard();
    setTimeout(() => {
      if (level + 1 < LEVELS.length) loadLevel(level + 1);
      else endGame();
    }, 1500);
  }

  function endGame() {
    state = 'done';
    const total = scores.reduce((a, b) => a + b, 0);
    const best = bestScore();
    if (!best || total < best) localStorage.setItem(BEST_KEY, total);
    again.hidden = false;
    renderCard();
  }

  function renderCard() {
    const par = LEVELS.reduce((a, l) => a + l.par, 0);
    const total = scores.reduce((a, b) => a + (b || 0), 0);
    const parDone = LEVELS.reduce((a, l, i) => a + (scores[i] != null ? l.par : 0), 0);
    const diff = total - parDone;
    const rel = diff === 0 ? 'E' : diff > 0 ? `+${diff}` : `${diff}`;
    const best = bestScore();
    card.innerHTML =
      '<tr><th>Dołek</th>' + LEVELS.map((_, i) => `<td>${i + 1}</td>`).join('') + '<td>Suma</td></tr>' +
      '<tr><th>Par</th>' + LEVELS.map(l => `<td>${l.par}</td>`).join('') + `<td>${par}</td></tr>` +
      '<tr><th>Ty</th>' + LEVELS.map((_, i) => `<td>${scores[i] ?? ''}</td>`).join('') +
      `<td>${scores.length ? `${total} (${rel})` : ''}</td></tr>`;
    hud.textContent = state === 'done'
      ? `Koniec rundy: ${total} uderzeń (${rel}).${best ? ` Rekord: ${Math.min(best, total)}.` : ''}`
      : `Dołek ${level + 1}/${LEVELS.length} · Par ${LEVELS[level].par} · Uderzenia: ${strokes}${best ? ` · Rekord: ${best}` : ''}`;
  }

  // --- sterowanie: przeciągnij do tyłu i puść ---
  function toCourse(e) {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (W / r.width), y: (e.clientY - r.top) * (H / r.height) };
  }
  canvas.addEventListener('pointerdown', e => {
    if (state !== 'aim') return;
    canvas.setPointerCapture(e.pointerId);
    drag = { start: toCourse(e), now: toCourse(e) };
  });
  canvas.addEventListener('pointermove', e => { if (drag) drag.now = toCourse(e); });
  const release = () => {
    if (!drag || state !== 'aim') { drag = null; return; }
    const dx = drag.start.x - drag.now.x, dy = drag.start.y - drag.now.y;
    const len = Math.hypot(dx, dy);
    drag = null;
    if (len < 6) return;
    const power = Math.min(len, MAX_DRAG) / MAX_DRAG * MAX_SPEED;
    lastPos = { ...ball };
    vel = { x: dx / len * power, y: dy / len * power };
    strokes++;
    state = 'rolling';
    renderCard();
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', () => { drag = null; });
  again.addEventListener('click', startGame);

  // --- rysowanie ---
  function rrect(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }

  function render() {
    const L = LEVELS[level];
    ctx.fillStyle = C.paper; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = C.fringe; rrect(EDGE - 10, EDGE - 10, W - 2 * EDGE + 20, H - 2 * EDGE + 20, 18); ctx.fill();
    ctx.fillStyle = C.green; rrect(EDGE, EDGE, W - 2 * EDGE, H - 2 * EDGE, 10); ctx.fill();
    // pasy koszenia
    ctx.fillStyle = 'rgba(255,255,255,.06)';
    for (let x = EDGE; x < W - EDGE; x += 80) ctx.fillRect(x, EDGE, 40, H - 2 * EDGE);
    ctx.strokeStyle = C.ink; ctx.lineWidth = 3; rrect(EDGE, EDGE, W - 2 * EDGE, H - 2 * EDGE, 10); ctx.stroke();

    L.sand.forEach(([x, y, w, h]) => { ctx.fillStyle = C.sand; rrect(x, y, w, h, 24); ctx.fill(); });
    L.water.forEach(([x, y, w, h]) => {
      ctx.fillStyle = C.water; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 1.5;
      for (let yy = y + 10; yy < y + h - 4; yy += 14) {
        ctx.beginPath();
        for (let xx = x + 4; xx < x + w - 4; xx += 2) ctx.lineTo(xx, yy + Math.sin(xx / 8 + t * 2) * 2);
        ctx.stroke();
      }
    });
    L.walls.map(wallRect).forEach(([x, y, w, h]) => { ctx.fillStyle = C.ink; ctx.fillRect(x, y, w, h); });

    // tee
    ctx.fillStyle = 'rgba(22,22,22,.25)';
    ctx.fillRect(L.tee[0] - 3, L.tee[1] + 12, 6, 6);
    // dołek i flaga
    ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(L.hole[0], L.hole[1], HOLE_R, 0, Math.PI * 2); ctx.fill();
    if (state !== 'sunk') {
      ctx.strokeStyle = C.ink; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(L.hole[0], L.hole[1]); ctx.lineTo(L.hole[0], L.hole[1] - 70); ctx.stroke();
      const wave = Math.sin(t * 3) * 3;
      ctx.fillStyle = C.red; ctx.beginPath();
      ctx.moveTo(L.hole[0], L.hole[1] - 70); ctx.lineTo(L.hole[0] + 34, L.hole[1] - 60 + wave); ctx.lineTo(L.hole[0], L.hole[1] - 50); ctx.fill();
    }

    // celowanie
    if (drag && state === 'aim') {
      const dx = drag.start.x - drag.now.x, dy = drag.start.y - drag.now.y;
      const len = Math.min(Math.hypot(dx, dy), MAX_DRAG);
      if (len > 6) {
        const k = len / Math.hypot(dx, dy);
        ctx.setLineDash([6, 6]); ctx.strokeStyle = C.ink; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(ball.x, ball.y); ctx.lineTo(ball.x + dx * k * 1.4, ball.y + dy * k * 1.4); ctx.stroke();
        ctx.setLineDash([]);
        // pasek siły
        const p = len / MAX_DRAG;
        ctx.fillStyle = 'rgba(251,250,247,.85)'; ctx.fillRect(W - EDGE - 130, H - EDGE - 26, 116, 14);
        ctx.fillStyle = p > 0.85 ? C.red : C.ink; ctx.fillRect(W - EDGE - 128, H - EDGE - 24, 112 * p, 10);
      }
    }

    // piłka
    if (state !== 'sunk' || performance.now() < msgUntil - 1200) {
      ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(ball.x + 2, ball.y + 3, R, R * 0.7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = C.ball; ctx.strokeStyle = C.ink; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(ball.x, ball.y, R, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }

    // komunikat
    if (msg && performance.now() < msgUntil) {
      ctx.font = '700 34px Newsreader, Georgia, serif';
      const w = ctx.measureText(msg).width + 40;
      ctx.fillStyle = 'rgba(251,250,247,.92)'; rrect(W / 2 - w / 2, 34, w, 52, 6); ctx.fill();
      ctx.fillStyle = C.ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(msg, W / 2, 61);
    }
    if (state === 'done') {
      ctx.fillStyle = 'rgba(251,250,247,.85)'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = C.ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '700 44px Newsreader, Georgia, serif';
      const total = scores.reduce((a, b) => a + b, 0);
      ctx.fillText(`Runda zakończona: ${total}`, W / 2, H / 2 - 14);
      ctx.font = '400 18px Inter, system-ui, sans-serif'; ctx.fillStyle = '#5C5C5C';
      ctx.fillText(`Par pola: ${LEVELS.reduce((a, l) => a + l.par, 0)}`, W / 2, H / 2 + 26);
    }
  }

  function setupCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  let prev = performance.now();
  function loop(now) {
    const dt = Math.min((now - prev) / 1000, 0.05); prev = now;
    t += dt;
    // fizyka w stałych krokach 60 Hz
    let n = Math.max(1, Math.round(dt * 60));
    while (n--) step();
    render();
    requestAnimationFrame(loop);
  }

  setupCanvas();
  startGame();
  renderCard();
  requestAnimationFrame(loop);
})();
