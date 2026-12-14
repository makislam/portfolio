import React, { useEffect, useRef } from 'react';

// A corporate-style ID badge on a lanyard. Drag sideways to spin it (it coasts and
// settles on a face), click or press Enter to flip, arrow keys to nudge.
// The animation runs in one rAF loop writing transforms directly, so React never re-renders.

const W = 300;
const H = 470;

const STRAP = 190; // visible lanyard length above the clip

// One repeat of the lanyard print: a wordmark, then a block of angled colour stripes.
const STRAP_COLOURS =
  'linear-gradient(155deg, #7b3fe4 0 18%, #22c55e 18% 36%, #facc15 36% 54%, #f97316 54% 72%, #ec4899 72% 88%, #3b82f6 88%)';

function StrapFace({ back }) {
  return (
    <div
      className="absolute inset-0 overflow-hidden bg-black flex flex-col [backface-visibility:hidden]"
      // Fade per face: a mask on the shared parent would flatten the 3D and break the flip.
      style={{
        transform: back ? 'rotateY(180deg)' : undefined,
        maskImage: 'linear-gradient(to bottom, transparent, black 35%)',
        WebkitMaskImage: 'linear-gradient(to bottom, transparent, black 35%)',
      }}
    >
      {[0, 1, 2].map((i) => (
        <React.Fragment key={i}>
          <div className="h-[46px] flex-shrink-0" style={{ backgroundImage: STRAP_COLOURS }} />
          <div className="h-[86px] flex-shrink-0 flex items-center justify-center">
            <span className="[writing-mode:vertical-rl] rotate-180 text-white leading-none text-center">
              <span className="block text-[5px] tracking-[0.15em]">UNIVERSITY OF</span>
              <span className="block text-[10px] font-bold tracking-[0.12em]">WATERLOO</span>
            </span>
          </div>
        </React.Fragment>
      ))}
    </div>
  );
}

export default function IdCard({ bio }) {
  const rigRef = useRef(null);
  const sheenRef = useRef(null);
  const holoRef = useRef(null);
  const shadowRef = useRef(null);
  const s = useRef({
    angle: 0, // rotateY in degrees
    vel: 0,
    target: 0,
    mode: 'spring', // 'coast' after a fling, 'spring' while settling on a face
    tilt: 0,
    hoverX: 0, // -1..1 pointer position over the card
    hoverY: 0,
    hovering: false,
    dragging: false,
    lastX: 0,
    moved: 0,
  });

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf;
    const t0 = performance.now();
    const nearest = (a) => Math.round(a / 180) * 180;

    const tick = (now) => {
      const st = s.current;
      if (!st.dragging) {
        if (st.mode === 'coast') {
          st.vel *= 0.965;
          st.angle += st.vel;
          st.target = nearest(st.angle);
          if (Math.abs(st.vel) < 1.5) st.mode = 'spring';
        } else {
          st.vel = (st.vel + (st.target - st.angle) * 0.012) * 0.86;
          st.angle += st.vel;
        }
      }
      // Tilt toward the pointer while hovering; otherwise hang level.
      const tiltGoal = st.hovering && !st.dragging ? -st.hoverY * 10 : 0;
      st.tilt += (tiltGoal - st.tilt) * 0.12;
      const idle = !reduced && !st.dragging && !st.hovering ? Math.sin((now - t0) / 1400) * 4 : 0;
      const lean = st.hovering && !st.dragging ? st.hoverX * 10 : 0;
      const y = st.angle + idle + lean;

      if (rigRef.current) rigRef.current.style.transform = `rotateX(${st.tilt}deg) rotateY(${y}deg)`;
      const rad = (y * Math.PI) / 180;
      if (sheenRef.current) sheenRef.current.style.backgroundPosition = `${50 + Math.sin(rad) * 60 - st.tilt * 2}% 0`;
      if (holoRef.current) {
        holoRef.current.style.backgroundPosition = `${50 + Math.sin(rad) * 80 + st.hoverX * 20}% ${50 + st.tilt * 4}%`;
        holoRef.current.style.opacity = String(0.6 * Math.abs(Math.sin(rad)) ** 1.5);
      }
      if (shadowRef.current) shadowRef.current.style.transform = `scaleX(${0.25 + 0.75 * Math.abs(Math.cos(rad))})`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const flip = (dir = 1) => {
    const st = s.current;
    st.target = Math.round(st.angle / 180) * 180 + 180 * dir;
    st.mode = 'spring';
  };

  const onPointerDown = (e) => {
    const st = s.current;
    st.dragging = true;
    st.lastX = e.clientX;
    st.moved = 0;
    st.vel = 0;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e) => {
    const st = s.current;
    const r = e.currentTarget.getBoundingClientRect();
    st.hoverX = ((e.clientX - r.left) / r.width) * 2 - 1;
    st.hoverY = ((e.clientY - r.top) / r.height) * 2 - 1;
    if (!st.dragging) return;
    const dx = e.clientX - st.lastX;
    st.lastX = e.clientX;
    st.moved += Math.abs(dx);
    st.angle += dx * 0.7;
    st.vel = dx * 0.7;
  };

  const onPointerUp = () => {
    const st = s.current;
    if (!st.dragging) return;
    st.dragging = false;
    if (st.moved < 5) flip(1);
    else st.mode = 'coast';
  };

  const onKeyDown = (e) => {
    const st = s.current;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      flip(1);
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      st.vel = e.key === 'ArrowRight' ? 14 : -14;
      st.mode = 'coast';
    }
  };

  const face =
    'absolute inset-0 rounded-[18px] overflow-hidden bg-[#FAFAF7] text-slate-900 border border-black/10 shadow-[0_20px_40px_-12px_rgba(0,0,0,0.35)] [backface-visibility:hidden]';

  return (
    <div className="flex flex-col items-center select-none">
      <div style={{ perspective: 1400 }}>
        <div
          role="button"
          tabIndex={0}
          aria-label="ID card for Makis Lam. Press Enter to flip, arrow keys to spin."
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onPointerEnter={() => (s.current.hovering = true)}
          onPointerLeave={() => (s.current.hovering = false)}
          onKeyDown={onKeyDown}
          className="relative cursor-grab active:cursor-grabbing touch-pan-y outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-[18px]"
          style={{ width: W, height: STRAP + 28 + H }}
        >
          {/* Lanyard, clip and card turn together, pivoting from the top of the strap. */}
          <div
            ref={rigRef}
            className="absolute inset-0 [transform-style:preserve-3d] will-change-transform"
            style={{ transformOrigin: '50% 0%' }}
          >
            <div
              className="absolute left-1/2 -translate-x-1/2 top-0 w-6 [transform-style:preserve-3d]"
              style={{ height: STRAP }}
            >
              <StrapFace />
              <StrapFace back />
            </div>
            {/* Swivel clip */}
            <div className="absolute left-1/2 -translate-x-1/2 flex flex-col items-center" style={{ top: STRAP - 4 }}>
              <div className="w-8 h-4 rounded-sm bg-gradient-to-b from-zinc-200 to-zinc-500 shadow" />
              <div className="w-4 h-7 -mt-0.5 rounded-b-full border-[3px] border-t-0 border-zinc-400" />
            </div>

            <div className="absolute left-0 [transform-style:preserve-3d]" style={{ top: STRAP + 28, width: W, height: H }}>
              <div className="relative w-full h-full [transform-style:preserve-3d]">
                {/* Front */}
                <div className={face}>
                  <span className="absolute left-1/2 -translate-x-1/2 top-4 w-14 h-3 rounded-full bg-slate-900/15 shadow-inner" />

                  <div className="absolute inset-x-6 top-12 bottom-6 flex flex-col">
                    <div className="relative w-full aspect-[3/4] rounded-xl overflow-hidden bg-ivory-dark">
                      <picture>
                        <source srcSet="/about/portrait.webp" type="image/webp" />
                        <img
                          src="/about/portrait.jpg"
                          alt="Makis Lam"
                          draggable="false"
                          className="w-full h-full object-cover pointer-events-none"
                        />
                      </picture>
                    </div>
                    <div className="mt-auto flex items-end justify-between">
                      <div>
                        <p className="text-[26px] font-light tracking-tight leading-none">Makis Lam</p>
                        <p className="mt-2 text-[12px] text-cloud-dark">Mechanical Engineering</p>
                      </div>
                      <span className="w-2 h-2 rounded-full bg-accent mb-1" aria-hidden="true" />
                    </div>
                  </div>

                  {/* holographic foil: invisible face-on, shows as the card turns */}
                  <div
                    ref={holoRef}
                    aria-hidden="true"
                    className="absolute inset-0 pointer-events-none mix-blend-color-dodge"
                    style={{
                      backgroundImage:
                        'repeating-linear-gradient(115deg, #ff8fc8 0%, #ffe08a 7%, #8affd0 14%, #8ad4ff 21%, #c39bff 28%, #ff8fc8 35%)',
                      backgroundSize: '300% 300%',
                    }}
                  />
                  <div
                    ref={sheenRef}
                    aria-hidden="true"
                    className="absolute inset-0 pointer-events-none mix-blend-soft-light [background-image:linear-gradient(105deg,transparent_35%,rgba(255,255,255,0.85)_50%,transparent_65%)] [background-size:250%_100%]"
                  />
                </div>

                {/* Back */}
                <div className={face} style={{ transform: 'rotateY(180deg)' }}>
                  <span className="absolute left-1/2 -translate-x-1/2 top-4 w-14 h-3 rounded-full bg-slate-900/15 shadow-inner" />
                  <div className="absolute inset-x-6 top-14 bottom-6 flex flex-col">
                    <p className="text-[10px] uppercase tracking-[0.3em] text-accent">About</p>
                    <p className="mt-3 text-[14px] leading-relaxed text-slate-800">{bio}</p>
                    <p className="mt-auto font-serif italic text-xl text-slate-700">Makis Lam</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div ref={shadowRef} aria-hidden="true" className="mt-4 w-48 h-3 rounded-full bg-black/15 dark:bg-black/40 blur-md" />
      <p className="mt-3 text-xs text-cloud-dark dark:text-cloud-light">Drag to spin · click to flip</p>
    </div>
  );
}
