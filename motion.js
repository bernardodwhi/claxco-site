const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * (3 - 2 * t);
const NOIR = [10, 12, 16], STEEL = [145, 185, 204];
const tone = (t, alpha = 1) => `rgba(${NOIR.map((n, i) => Math.round(mix(n, STEEL[i], t))).join(',')},${alpha})`;

export function initMotion() {
  const hero = document.getElementById('hero');
  const stage = document.getElementById('hero-stage');
  const visual = document.getElementById('flow-visual');
  const canvas = document.getElementById('flow-canvas');
  const caption = document.getElementById('flow-caption');
  const progressBar = document.getElementById('page-progress');
  const method = document.getElementById('method-track');
  const sections = [...document.querySelectorAll('[data-progress-section]')];
  const reducedQuery = matchMedia('(prefers-reduced-motion: reduce)');
  if (!hero || !canvas || !visual) return { setPaused() {}, refresh() {}, destroy() {} };
  let ctx;
  try { ctx = canvas.getContext('2d', { alpha: true }); } catch (_) {}
  if (!ctx) return { setPaused() {}, refresh() {}, destroy() {} };
  document.body.classList.add('canvas-ready');
  let width = 0, height = 0, mobile = false, paused = false;
  let target = 0, position = 0, mouseX = 0, mouseY = 0, tiltX = 0, tiltY = 0;
  let raf = 0, active = true, destroyed = false, captionState = -1;
  const sectionBounds = [];
  let heroTop = 0, heroRun = 1, docRun = 1;
  const captions = [
    'Demandas diferentes. Um fluxo possível.',
    'Organizar antes de automatizar.',
    'Cada tarefa, no caminho certo.'
  ];
  const isStatic = () => paused || reducedQuery.matches;

  function project(x, y, z) {
    const ry = -.28 + tiltX * .12;
    const rx = .28 + tiltY * .10;
    const x1 = x * Math.cos(ry) + z * Math.sin(ry);
    const z1 = -x * Math.sin(ry) + z * Math.cos(ry);
    const y1 = y * Math.cos(rx) - z1 * Math.sin(rx);
    const z2 = y * Math.sin(rx) + z1 * Math.cos(rx);
    const rot = mix(-.37, 0, ease(position));
    const px = x1 * Math.cos(rot) - y1 * Math.sin(rot);
    const py = x1 * Math.sin(rot) + y1 * Math.cos(rot);
    const s = Math.min(width / 610, height / 580);
    const perspective = 1000 / (1000 - z2);
    return { x: width * .49 + px * s * perspective, y: height * .53 + py * s * perspective, z: z2 };
  }

  function vertex(u, across, band) {
    const p = ease(position);
    const x = (u - .5) * 500;
    const phase = u * Math.PI * 2.05 - .82 + (band - 1) * .15;
    const roll = u * Math.PI * 1.7 + band * .37;
    const sy = Math.sin(phase) * 122 + (band - 1) * 48 + across * 30 * Math.cos(roll);
    const sz = Math.cos(phase) * 88 + (band - 1) * 8 + across * 30 * Math.sin(roll);
    const endY = (band - 1) * 100 + across * 17;
    const endX = x * .88;
    return project(mix(x, endX, p), mix(sy, endY, p), mix(sz, 0, p));
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    const segments = mobile ? 64 : 100;
    const threads = mobile ? 13 : 22;
    const planes = [];
    for (let band = 0; band < 3; band++) {
      for (let j = 0; j < segments; j++) {
        const u = j / segments, v = (j + 1) / segments;
        const a = vertex(u, -1, band), b = vertex(v, -1, band);
        const c = vertex(v, 1, band), d = vertex(u, 1, band);
        planes.push({ band, j, a, b, c, d, z: (a.z + b.z + c.z + d.z) / 4 });
      }
    }
    planes.sort((a, b) => a.z - b.z);
    for (const plane of planes) {
      const { a, b, c, d, band, j } = plane;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
      ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.closePath();
      const depth = clamp((plane.z + 140) / 280);
      const shade = .12 + depth * .29 + band * .028;
      ctx.fillStyle = tone(shade, .96);
      ctx.fill();
      const u = j / segments, v = (j + 1) / segments;
      for (let k = 0; k <= threads; k++) {
        const across = -1 + k * 2 / threads;
        const p1 = vertex(u, across, band), p2 = vertex(v, across, band);
        const edge = k === 0 || k === threads;
        ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y);
        ctx.lineWidth = edge ? 1.25 : .68;
        ctx.strokeStyle = tone(edge ? .85 : .28 + depth * .48, edge ? .95 : .90);
        ctx.stroke();
      }
    }
    // Three short terminals make the ordered state visibly operational.
    if (position > .5) {
      ctx.globalAlpha = ease(clamp((position - .5) * 2));
      for (let band = 0; band < 3; band++) {
        const end = vertex(1, 0, band);
        ctx.beginPath(); ctx.moveTo(end.x + 7, end.y); ctx.lineTo(end.x + 27, end.y);
        ctx.lineWidth = 1; ctx.strokeStyle = tone(.8); ctx.stroke();
        ctx.fillStyle = tone(.95); ctx.fillRect(end.x + 29, end.y - 2, 4, 4);
      }
      ctx.globalAlpha = 1;
    }
    visual.style.setProperty('--lane-opacity', ease(clamp((position - .72) / .28)).toFixed(3));
  }

  function frame() {
    raf = 0;
    if (destroyed || document.hidden) return;
    const fixed = isStatic();
    const desired = fixed ? 1 : target;
    position = fixed ? 1 : mix(position, desired, .13);
    tiltX = fixed ? 0 : mix(tiltX, mouseX, .10);
    tiltY = fixed ? 0 : mix(tiltY, mouseY, .10);
    if (active || fixed) draw();
    hero.style.setProperty('--hero-progress', position.toFixed(4));
    const state = position > .78 ? 2 : position > .22 ? 1 : 0;
    if (caption && state !== captionState) {
      caption.textContent = captions[state]; captionState = state;
    }
    if (!fixed && active && (Math.abs(desired - position) > .0005 ||
        Math.abs(mouseX - tiltX) > .001 || Math.abs(mouseY - tiltY) > .001)) schedule();
  }

  function schedule() {
    if (!raf && !destroyed && !document.hidden) raf = requestAnimationFrame(frame);
  }
  function measure() {
    const bounds = visual.getBoundingClientRect();
    width = Math.max(1, bounds.width); height = Math.max(1, bounds.height);
    mobile = innerWidth < 768;
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`; canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    heroTop = hero.getBoundingClientRect().top + scrollY;
    const pinnedRun = hero.offsetHeight - (stage?.offsetHeight || innerHeight);
    heroRun = Math.max(1, pinnedRun > 80 ? pinnedRun : Math.min(hero.offsetHeight * .55, innerHeight * .7));
    docRun = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    sectionBounds.length = 0;
    for (const el of [...sections, ...(method ? [method] : [])]) {
      sectionBounds.push({ el, top: el.getBoundingClientRect().top + scrollY, h: el.offsetHeight });
    }
    updateScroll();
    // Paint the first frame synchronously, including background-tab loading.
    // RAF is intentionally suspended while hidden; the fallback must never
    // disappear before there is an actual raster in the canvas.
    if (isStatic()) position = 1;
    draw();
    schedule();
  }
  function updateScroll() {
    target = clamp((scrollY - heroTop) / heroRun);
    active = scrollY < heroTop + hero.offsetHeight + innerHeight * .2;
    if (progressBar) progressBar.style.transform = `scaleX(${clamp(scrollY / docRun)})`;
    for (const { el, top, h } of sectionBounds) {
      const p = clamp((scrollY + innerHeight * .65 - top) / Math.max(1, h));
      el.style.setProperty(el === method ? '--method-progress' : '--section-progress', p.toFixed(4));
    }
    schedule();
  }
  function pointer(event) {
    if (event.pointerType === 'touch' || isStatic()) return;
    const r = visual.getBoundingClientRect();
    mouseX = clamp((event.clientX - r.left) / r.width, 0, 1) * 2 - 1;
    mouseY = clamp((event.clientY - r.top) / r.height, 0, 1) * 2 - 1;
    schedule();
  }
  function resetPointer() { mouseX = mouseY = 0; schedule(); }
  function visibility() {
    if (document.hidden && raf) { cancelAnimationFrame(raf); raf = 0; }
    else if (!document.hidden) { measure(); }
  }
  function motionChange() {
    document.body.classList.toggle('reduced-motion', reducedQuery.matches);
    measure();
  }
  window.addEventListener('scroll', updateScroll, { passive: true });
  window.addEventListener('resize', measure, { passive: true });
  visual.addEventListener('pointermove', pointer, { passive: true });
  visual.addEventListener('pointerleave', resetPointer);
  document.addEventListener('visibilitychange', visibility);
  reducedQuery.addEventListener('change', motionChange);
  const observer = new ResizeObserver(measure);
  observer.observe(visual);
  motionChange();
  document.fonts.ready.then(() => { if (!destroyed) measure(); });
  return {
    setPaused(value) {
      paused = Boolean(value);
      document.body.classList.toggle('motion-paused', paused);
      measure();
    },
    refresh: measure,
    destroy() {
      destroyed = true;
      if (raf) cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener('scroll', updateScroll);
      window.removeEventListener('resize', measure);
      visual.removeEventListener('pointermove', pointer);
      visual.removeEventListener('pointerleave', resetPointer);
      document.removeEventListener('visibilitychange', visibility);
      reducedQuery.removeEventListener('change', motionChange);
    }
  };
}
