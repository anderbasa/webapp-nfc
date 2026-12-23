// Motor de la entrada en 3D. Un solo valor, el scroll (0–1), mueve cámara, puertas y textos:
// al subir se rebobina todo. Sin vídeos ni imágenes: la escena se dibuja con código.
export const ramp = (p, a, b) => { const t = Math.min(1, Math.max(0, (p - a) / (b - a))); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a + (b - a) * t;

/**
 * cfg: { bg, fonts[], fog:[cerca,lejos], keys(ancho) → [[p,x,y,z,grados]…], caps[[de,a,texto]…],
 *        stops[[nombre,p]…], ms, live(p) → ¿se mueve sola?, build(M) → pose(p, segundos) }
 * opts: { signal: al abortar se libera todo, atEnd: empezar ya al final, scroller: elemento que desliza }
 * Devuelve null si se canceló antes de empezar.
 */
export async function montar(THREE, host, cfg, { signal, atEnd = false, scroller = null }) {
  const $ = name => host.querySelector(`[data-e="${name}"]`);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const show = (el, on) => { el.classList.toggle('off', !on); el.inert = !on; };
  // Los carteles se pintan en un canvas: hacen falta las letras antes de empezar
  await Promise.race([Promise.all(cfg.fonts.map(f => document.fonts.load(f))).catch(() => {}), new Promise(r => setTimeout(r, 3000))]);
  if (signal.aborted) return null;

  const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' });
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, .05, 400);
  scene.background = new THREE.Color(cfg.bg); scene.fog = new THREE.Fog(cfg.bg, ...cfg.fog);
  const M = kit(THREE, renderer, scene);
  M.repaint = () => { dirty = true; };
  const world = cfg.build(M);

  let KEYS, path;
  function smooth(col) { // interpolación cúbica que no se pasa de los puntos
    const x = KEYS.map(k => k[0]), y = KEYS.map(k => k[col]), d = [], m = [];
    for (let i = 0; i < x.length - 1; i++) d.push((y[i + 1] - y[i]) / (x[i + 1] - x[i]));
    m[0] = m[x.length - 1] = 0;
    for (let i = 1; i < x.length - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]);
    return p => { let i = 0; while (i < x.length - 2 && p > x[i + 1]) i++; const h = x[i + 1] - x[i], t = Math.min(1, Math.max(0, (p - x[i]) / h)), a = t * t, b = a * t; return (2 * b - 3 * a + 1) * y[i] + (b - 2 * a + t) * h * m[i] + (3 * a - 2 * b) * y[i + 1] + (b - a) * h * m[i + 1]; };
  }
  const STOPS = cfg.stops, line = $('line'), bar = line.querySelector('i');
  const dots = STOPS.map(([name, p], i) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', name); b.title = name; b.style.top = i * 57.3 + 'px'; b.onclick = () => glide(p, 1600); line.append(b); return b; });

  let W = 0, H = 0, sx = 0, sy = 0, dirty = true, cur = 0, capNow = '';
  function size() {
    W = $('stage').clientWidth; H = $('stage').clientHeight;
    const a = W / H, side = W >= 900 || innerHeight <= 560;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(W, H, false);
    camera.aspect = a; camera.fov = a < .8 ? 72 : a < 1.2 ? 64 : 60;
    KEYS = cfg.keys(a >= 1.2); path = [1, 2, 3, 4].map(smooth);
    // Al final, lo importante queda centrado en el hueco que deja el panel
    const box = $('panel');
    sx = side ? (W >= 900 ? W * .17 : box.offsetWidth / 2) : 0; sy = side ? 0 : box.offsetHeight / 2;
    dirty = true;
  }
  function pose(p, t) {
    const [x, y, z, r] = path.map(f => f(p));
    camera.position.set(x, y, z); camera.rotation.set(r * Math.PI / 180, 0, 0);
    const k = ramp(p, .86, 1);
    if (k) camera.setViewOffset(W, H, sx * k, sy * k, W, H); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    world(p, t);
    show($('go'), p < .035); show($('skip'), p < .93); show(line, p > .04 && p < .945); show($('panel'), p > .965);
    const cap = cfg.caps.find(c => p >= c[0] && p <= c[1])?.[2] || '';
    if (cap !== capNow) { capNow = cap; if (cap) $('cap').textContent = cap; show($('cap'), !!cap); }
    const n = STOPS.length - 1; let i = 0; while (i < n - 1 && p >= STOPS[i + 1][1]) i++;
    bar.style.transform = `scaleY(${(i + Math.min(1, (p - STOPS[i][1]) / (STOPS[i + 1][1] - STOPS[i][1]))) / n})`;
    const on = p > .97 ? n : i; dots.forEach((b, k) => k === on ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'));
  }
  // Se desliza la página entera o, si la entrada va por encima de otra página, solo ella
  const sc = scroller || document.documentElement;
  const max = () => Math.max(1, sc.scrollHeight - (scroller ? sc.clientHeight : innerHeight));
  const at = () => scroller ? sc.scrollTop : scrollY;
  const to = y => scroller ? (sc.scrollTop = y) : scrollTo(0, y);
  const on = (type, fn, o) => addEventListener(type, fn, { ...o, signal });
  const want = () => reduce ? 1 : Math.min(1, Math.max(0, at() / max()));
  let ride = null;
  function glide(end, ms, ease = t => t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2) { ride = { from: at() / max(), to: end, t0: performance.now(), ms, ease }; }
  const stop = () => { ride = null; };
  on('wheel', stop, { passive: true });
  on('touchstart', e => { if (!e.target.closest('button')) stop(); }, { passive: true });
  on('keydown', e => { if (/Arrow|Page|Home|End| /.test(e.key) && !e.target.closest('button,input,a')) stop(); });
  $('ride').onclick = () => glide(1, cfg.ms || 15000, t => { const a = .06; return t < a ? t * t / (2 * a * (1 - a)) : t > 1 - a ? 1 - (1 - t) ** 2 / (2 * a * (1 - a)) : (t - a / 2) / (1 - a); });
  function jump(p) { stop(); $('veil').classList.add('on'); setTimeout(() => { to(p * max()); cur = p; dirty = true; setTimeout(() => $('veil').classList.remove('on'), 60); }, 300); }
  $('skip').onclick = () => jump(1); $('again').onclick = () => jump(0);
  if (reduce) { host.classList.add('still'); $('again').hidden = true; }

  let prev = 0, raf = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - prev) / 1000 || .016); prev = now;
    if (ride) { const t = Math.min(1, (now - ride.t0) / ride.ms); to(mix(ride.from, ride.to, ride.ease(t)) * max()); if (t === 1) ride = null; }
    const w = want(), old = cur; cur = reduce ? w : cur + (w - cur) * (1 - Math.exp(-dt / .14)); if (Math.abs(w - cur) < .00004) cur = w;
    if (dirty || cur !== old || (!reduce && cfg.live?.(cur))) { pose(cur, reduce ? 0 : now / 1000); renderer.render(scene, camera); dirty = false; }
  }
  if (!scroller) history.scrollRestoration = 'manual';
  if (!reduce) { cur = atEnd ? 1 : 0; to(cur * max()); }
  on('resize', size); size(); renderer.compile(scene, camera);
  host.classList.add('ready'); raf = requestAnimationFrame(frame);

  // Al salir se suelta todo: ni memoria gráfica ni escuchas
  signal.addEventListener('abort', () => {
    cancelAnimationFrame(raf);
    if (!scroller) { history.scrollRestoration = 'auto'; scrollTo(0, 0); }
    scene.traverse(o => { o.geometry?.dispose(); [o.material].flat().forEach(q => { q?.map?.dispose(); q?.dispose(); }); });
    renderer.dispose(); renderer.forceContextLoss();
  });
  return { toEnd: () => { if (want() < .97) jump(1); } };
}

/* ───────────── Piezas para dibujar ───────────── */
function kit(THREE, renderer, scene) {
  const tint = new THREE.Color(), v = [0, 1, 2].map(() => new THREE.Vector3()), n = new THREE.Vector3(), e1 = new THREE.Vector3(), m4 = new THREE.Matrix4();
  const basic = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  /* Un lote junta muchas piezas planas en una sola malla, con sombra según hacia dónde mira cada cara */
  class Batch {
    p = []; c = [];
    tri(a, b, c, hex, flat) {
      n.crossVectors(e1.subVectors(b, a), n.subVectors(c, a)).normalize();
      const s = flat ?? Math.min(1, .9 + .1 * n.y + .06 * n.z - .07 * Math.abs(n.x));
      tint.set(hex).multiplyScalar(s * s);
      for (const q of [a, b, c]) { this.p.push(q.x, q.y, q.z); this.c.push(tint.r, tint.g, tint.b); }
      return this;
    }
    quad(a, b, c, d, hex, flat) { return this.tri(a, b, c, hex, flat).tri(a, c, d, hex, flat); }
    add(geo, hex, x = 0, y = 0, z = 0, o = {}) {
      const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position;
      m4.makeRotationFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0)).setPosition(x, y, z);
      for (let i = 0; i < P.count; i += 3) { for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(P, i + k).applyMatrix4(m4); this.tri(v[0], v[1], v[2], hex, o.shade); }
      return this;
    }
    box(w, h, d, hex, x, y, z, o) { return this.add(new THREE.BoxGeometry(w, h, d), hex, x, y, z, o); }
    cyl(r1, r2, h, hex, x, y, z, o = {}) { return this.add(new THREE.CylinderGeometry(r1, r2, h, o.seg || 20), hex, x, y, z, o); }
    disc(r, hex, x, y, z, o = {}) { return this.add(new THREE.CircleGeometry(r, 36), hex, x, y, z, { shade: 1, ...o }); }
    /* Torneado: perfil [[radio, altura]…] */
    lathe(pts, hex, x, y, z, o = {}) { return this.add(new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(...q)), o.seg || 16), hex, x, y, z, o); }
    to(group) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
      const m = new THREE.Mesh(g, basic); group.add(m); return m;
    }
  }
  const aniso = renderer.capabilities.getMaxAnisotropy();
  function tex(w, h, draw, repeat) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }
  function card(group, w, h, x, y, z, draw, o = {}) {
    const px = o.px || 256, map = tex(Math.round(w * px), Math.round(h * px), draw);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent: !!o.alpha, fog: o.fog !== false, side: o.both ? THREE.DoubleSide : THREE.FrontSide }));
    m.position.set(x, y, z); m.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ'); group.add(m); return m;
  }
  /* Suelo o pared con dibujo repetido; k = metros por baldosa */
  function tiled(group, w, h, x, y, z, map, o = {}) {
    const g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv, k = o.k || 1; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * w / k, u.getY(i) * h / k);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map, color: o.tint || '#fff', side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.rotation.set(o.rx || 0, o.ry || 0, 0, 'YXZ'); group.add(m); return m;
  }
  /* Resplandor: suma luz a lo que hay detrás */
  let halo;
  function glow(group, w, h, x, y, z, hex, k = .5, o = {}) {
    halo ??= tex(128, 128, g => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, '#fff'); r.addColorStop(.35, 'rgba(255,255,255,.42)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: halo, color: hex, transparent: true, opacity: k, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    m.position.set(x, y, z); m.rotation.set(o.rx || 0, o.ry || 0, 0, 'YXZ'); group.add(m); return m;
  }
  const fill = (g, col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  function text(g, s, x, y, font, col, o = {}) {
    g.font = font; g.fillStyle = col; g.textAlign = o.align || 'center'; g.textBaseline = 'alphabetic';
    const w = g.measureText(s).width, k = o.max && w > o.max ? o.max / w : 1;
    g.save(); g.translate(x, y); g.scale(k, k); g.fillText(s, 0, 0); g.restore();
  }
  const pen = g => {
    g.lineCap = g.lineJoin = 'round';
    return {
      line: (pts, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.stroke(); },
      shape: (c, f) => { g.fillStyle = c; g.beginPath(); f(g); g.closePath(); g.fill(); },
      poly: (c, pts) => { g.fillStyle = c; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); g.fill(); },
      dot: (c, x, y, r, r2 = r) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r, r2, 0, 0, 7); g.fill(); },
    };
  };
  const S = pts => { const s = new THREE.Shape(); pts.forEach((p, i) => i ? s.lineTo(...p) : s.moveTo(...p)); return s; };
  const rect = (x, y, w, h) => { const s = new THREE.Path(); s.moveTo(x, y); s.lineTo(x + w, y); s.lineTo(x + w, y + h); s.lineTo(x, y + h); s.closePath(); return s; };
  const round = (x, y, w, h, r) => { const s = new THREE.Shape(); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5); return s; };
  const extrude = (shape, depth) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 20 });
  const group = (x = 0, y = 0, z = 0, parent = scene) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; // azar fijo: siempre sale igual
  return { THREE, scene, V, Batch, tex, card, tiled, glow, fill, text, pen, S, rect, round, extrude, group, rnd };
}
