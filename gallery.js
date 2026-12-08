/* Curved drifting gallery.
 *
 * Every card is projected with a 2D homography so the row bends like a
 * shallow, inward-curving wall: cards keep their width, grow taller toward
 * the edges, and their inner edge recedes (a trapezoid). This is what gives
 * the top and bottom silhouettes their soft arch.
 */

(() => {
  const stage = document.getElementById("stage");
  if (!stage) return;

  const IMAGES = [
    { src: "assets/01-glass-living.jpg", alt: "Glass-walled living room opening onto a forest" },
    { src: "assets/02-bedroom.jpg", alt: "Warm bedroom with a sculptural pendant light" },
    { src: "assets/03-grey-lounge.jpg", alt: "Muted grey lounge with built-in oak shelving" },
    { src: "assets/04-garden.jpg", alt: "Courtyard garden under a pergola of string lights" },
    { src: "assets/05-terrace.jpg", alt: "Covered terrace at sunset with linen sofas" },
    { src: "assets/06-hallway.jpg", alt: "Cream hallway with a curving staircase" },
  ];

  const N = IMAGES.length;
  const COPIES = 3;

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* ------------------------------------------------------------- build */

  const cards = [];

  for (let c = 0; c < COPIES; c += 1) {
    for (let k = 0; k < N; k += 1) {
      const card = document.createElement("figure");
      card.className = "card";
      card.style.setProperty("--i", k);
      if (c !== 1) card.setAttribute("aria-hidden", "true");

      const img = document.createElement("img");
      img.src = IMAGES[k].src;
      img.alt = c === 1 ? IMAGES[k].alt : "";
      img.draggable = false;
      img.decoding = "async";

      card.appendChild(img);
      stage.appendChild(card);
      cards.push(card);
    }
  }

  /* ------------------------------------------------------------ layout */

  let cardW = 0;
  let cardH = 0;
  let gap = 0;
  let pitch = 0;
  let loopW = 0;
  let stageW = 0;
  let stageH = 0;

  let offset = 0;
  let offsetVel = 0;
  let driftFrom = 0;
  let dragging = false;
  let hovering = false;
  let visible = true;

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  function measure() {
    if (!cards.length) return;
    const first = cards[0];
    cardW = first.offsetWidth;
    cardH = first.offsetHeight;
    const styles = getComputedStyle(document.documentElement);
    gap = parseFloat(styles.getPropertyValue("--gap")) || 0;
    pitch = cardW + gap;
    stageW = stage.clientWidth;
    stageH = stage.clientHeight;
    loopW = pitch * N;

    if (!loopW) return;

    /* Keep the same focus point when the viewport changes. */
    offset = ((offset % loopW) + loopW) % loopW;
  }

  function squareToQuad(p0, p1, p2, p3) {
    const [x0, y0] = p0;
    const [x1, y1] = p1;
    const [x2, y2] = p2;
    const [x3, y3] = p3;

    const sx = x0 - x1 + x2 - x3;
    const sy = y0 - y1 + y2 - y3;

    if (Math.abs(sx) < 1e-7 && Math.abs(sy) < 1e-7) {
      return [x1 - x0, x3 - x0, x0, y1 - y0, y3 - y0, y0, 0, 0];
    }

    const dx1 = x1 - x2;
    const dx2 = x3 - x2;
    const dy1 = y1 - y2;
    const dy2 = y3 - y2;
    const den = dx1 * dy2 - dx2 * dy1 || 1e-7;

    const g = (sx * dy2 - dx2 * sy) / den;
    const h = (dx1 * sy - sx * dy1) / den;

    return [
      x1 - x0 + g * x1,
      x3 - x0 + h * x3,
      x0,
      y1 - y0 + g * y1,
      y3 - y0 + h * y3,
      y0,
      g,
      h,
    ];
  }

  function render() {
    if (!stageW || !cardW) return;

    const cy = stageH / 2;
    const half = stageW / 2;
    const project = (v) => Math.min(Math.abs(v), 1.15);

    for (let i = 0; i < cards.length; i += 1) {
      const card = cards[i];
      const x = i * pitch - offset - loopW;

      /* Skip cards well outside the viewport. */
      if (x > stageW + cardW || x < -cardW * 2) {
        if (card.style.visibility !== "hidden") card.style.visibility = "hidden";
        continue;
      }
      if (card.style.visibility === "hidden") card.style.visibility = "visible";

      const dx = x + cardW / 2 - half;
      const n = clamp(dx / half, -1.15, 1.15);
      const a = project(n);

      /* Taller toward the edges; inner edge recedes. */
      const sy = 1 + 0.22 * a;
      const grad = 0.1 * Math.min(n, 1.15);

      const hL = cardH * sy * (1 - grad);
      const hR = cardH * sy * (1 + grad);

      const xL = x;
      const xR = x + cardW;
      const yTL = cy - hL / 2;
      const yTR = cy - hR / 2;
      const yBR = cy + hR / 2;
      const yBL = cy + hL / 2;

      const [m11, m21, m41, m12, m22, m42, m14, m24] = squareToQuad(
        [xL, yTL],
        [xR, yTR],
        [xR, yBR],
        [xL, yBL]
      );

      /* Convert normalized homography to pixels for matrix3d (column-major). */
      card.style.transform =
        `matrix3d(${m11 / cardW},${m12 / cardW},0,${m14 / cardW},` +
        `${m21 / cardH},${m22 / cardH},0,${m24 / cardH},` +
        `0,0,1,0,` +
        `${m41},${m42},0,1)`;
    }
  }

  /* ------------------------------------------------------------- motion */

  let last = performance.now();

  function tick(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;

    if (visible) {
      if (!dragging) {
        if (Math.abs(offsetVel) > 1.5) {
          offset += offsetVel * dt;
          offsetVel *= Math.pow(0.9, dt * 60);
        } else {
          offsetVel = 0;
        }

        if (!reduced.matches && now > driftFrom) {
          const base = hovering ? 7 : 46; // px per second
          offset += base * dt;
        }

        offset = ((offset % loopW) + loopW) % loopW;
      }

      render();
    }

    requestAnimationFrame(tick);
  }

  /* ----------------------------------------------------------- pointers */

  let startX = 0;
  let startOffset = 0;
  let lastX = 0;
  let lastMove = 0;

  stage.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    dragging = true;
    startX = e.clientX;
    startOffset = offset;
    lastX = e.clientX;
    lastMove = performance.now();
    offsetVel = 0;
    stage.classList.add("is-dragging");
    try { stage.setPointerCapture(e.pointerId); } catch { /* synthetic events */ }
  });

  stage.addEventListener("pointermove", (e) => {
    if (!dragging) return;

    const now = performance.now();
    const dt = Math.max(8, now - lastMove);

    offset = startOffset - (e.clientX - startX);
    offsetVel = clamp((-((e.clientX - lastX) / dt) * 1000), -2600, 2600);

    lastX = e.clientX;
    lastMove = now;
    render();
  });

  const endDrag = (e) => {
    if (!dragging) return;
    dragging = false;
    stage.classList.remove("is-dragging");
    if (e && e.pointerId != null && stage.hasPointerCapture?.(e.pointerId)) {
      stage.releasePointerCapture(e.pointerId);
    }
    offsetVel = clamp(offsetVel, -2600, 2600);
  };

  stage.addEventListener("pointerup", endDrag);
  stage.addEventListener("pointercancel", endDrag);
  stage.addEventListener("lostpointercapture", endDrag);

  stage.addEventListener("dragstart", (e) => e.preventDefault());

  if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    stage.addEventListener("mouseenter", () => { hovering = true; });
    stage.addEventListener("mouseleave", () => { hovering = false; });
  }

  /* Keyboard */
  stage.tabIndex = 0;
  stage.setAttribute("aria-label", "Gallery — use left and right arrow keys to browse");

  stage.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      offsetVel = -Math.max(900, pitch * 3.2);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      offsetVel = Math.max(900, pitch * 3.2);
    } else if (e.key === "Home") {
      e.preventDefault();
      offset = initialOffset();
      offsetVel = 0;
    }
  });

  /* ---------------------------------------------------------- lifecycle */

  function initialOffset() {
    const raw = 2 * pitch - (stageW - cardW) / 2;
    return ((raw % loopW) + loopW) % loopW;
  }

  function init() {
    measure();
    offset = initialOffset();
    offsetVel = 0;
    driftFrom = performance.now() + 1500;
    last = performance.now();
    render();
  }

  let resizeTimer = 0;
  const onResize = () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      const ratio = loopW ? offset / loopW : 0;
      measure();
      offset = ratio * loopW;
      render();
    }, 120);
  };

  if ("ResizeObserver" in window) {
    const ro = new ResizeObserver(() => onResize());
    ro.observe(stage);
  } else {
    window.addEventListener("resize", onResize);
  }

  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) visible = entry.isIntersecting;
      },
      { threshold: 0 }
    );
    io.observe(stage);
  }

  let started = false;
  function start() {
    if (started) return;
    started = true;
    init();
    last = performance.now();
    requestAnimationFrame(tick);
  }

  if (document.readyState === "complete") start();
  else window.addEventListener("load", start, { once: true });
  /* Fallback in case load fires late while images are still decoding */
  setTimeout(start, 900);
})();
