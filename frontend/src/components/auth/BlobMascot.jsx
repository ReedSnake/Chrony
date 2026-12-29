import { useEffect, useId, useRef, useState } from 'react';
import { CarrotArt } from './CarrotArt';
import { beginRabbitTurn, advanceRabbitTurn, rabbitPoseWeights } from './rabbitTurn';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const ease = (a, b, dt, ms) => a + (b - a) * (1 - Math.exp(-dt / ms));
const initial = { yaw: 0, lift: 0, lean: 0, squash: 0, pet: 0, eye: 1, gx: 0, gy: 0, ear: 0, step: 0, chew: 0, food: 0, foodProgress: 0 };

function RabbitArt({ pose }) {
  const id = useId();
  const paint = name => `url(#${id}-${name})`;
  const { lift, lean, squash, pet, eye, gx, gy, ear, step, chew, food, foodProgress } = pose;
  // Three fixed illustrated drawings: front, side, and back.
  const weights = rabbitPoseWeights(pose.yaw, pose.reduced);
  const hy = 5 * pet;
  const earShape = 'M -22 8 C -30 -17 -37 -57 -29 -85 C -24 -106 -12 -118 3 -118 C 25 -118 35 -94 32 -66 C 29 -40 22 -10 15 8 Q -4 19 -22 8 Z';
  const body = `M 180 ${105 + hy}
    C 141.06 ${104 + hy} 114 ${126 + hy} 114 ${155 + hy}
    C 114 ${176 + hy} 125.88 185 121 197
    C 100 217 88 247 103 270
    C 118 294 153 291 170 284
    Q 180 279 190 284
    C 212 293 244 293 257 269
    C 271 244 256 211 237 197
    C 230.82 185 246 ${177 + hy} 246 ${154 + hy}
    C 246 ${125 + hy} 218.94 ${104 + hy} 180 ${105 + hy} Z`;
  const ears = [-1, 1].map(sign => ({
    sign,
    angle: sign * (12 + pet * 55 + ear * 3),
    x: 180 + sign * 30,
    y: 130 + hy,
  }));
  const closed = clamp((1 - eye) * 1.25, 0, 1);

  return (
    <svg className="rabbit-art" viewBox="0 -46 360 352" preserveAspectRatio="xMidYMid meet" width="100%" height="100%" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={id + '-body'} x1="22%" y1="100%" x2="75%" y2="4%">
          <stop offset="0" stopColor="#ffb447" />
          <stop offset=".18" stopColor="#ff914c" />
          <stop offset=".39" stopColor="#f4b7b1" />
          <stop offset=".65" stopColor="#a9a0e4" />
          <stop offset="1" stopColor="#7396ed" />
        </linearGradient>
        <radialGradient id={id + '-blue'} cx="79%" cy="25%" r="73%">
          <stop offset="0" stopColor="#4777dd" stopOpacity=".62" />
          <stop offset=".46" stopColor="#7795ee" stopOpacity=".31" />
          <stop offset="1" stopColor="#859be9" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id + '-warm'} cx="16%" cy="85%" r="71%">
          <stop offset="0" stopColor="#ff7d2f" stopOpacity=".78" />
          <stop offset=".50" stopColor="#ffc17b" stopOpacity=".34" />
          <stop offset="1" stopColor="#ffdbb1" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id + '-rim'} cx="53%" cy="55%" r="66%">
          <stop offset=".55" stopColor="#fff4dc" stopOpacity="0" />
          <stop offset=".82" stopColor="#fff4dc" stopOpacity=".17" />
          <stop offset="1" stopColor="#fff8ef" stopOpacity=".78" />
        </radialGradient>
        <linearGradient id={id + '-ear'} x1="8%" y1="65%" x2="91%" y2="22%">
          <stop offset="0" stopColor="#ffe7b8" />
          <stop offset=".28" stopColor="#e8bed9" />
          <stop offset=".60" stopColor="#8299ed" />
          <stop offset="1" stopColor="#537cdb" />
        </linearGradient>
        <radialGradient id={id + '-earLight'} cx="25%" cy="15%" r="85%">
          <stop offset="0" stopColor="#edf5ff" stopOpacity=".78" />
          <stop offset=".45" stopColor="#d4ddff" stopOpacity=".13" />
          <stop offset="1" stopColor="#496bd3" stopOpacity=".16" />
        </radialGradient>
        <radialGradient id={id + '-foot'} cx="22%" cy="19%" r="87%">
          <stop offset="0" stopColor="#ffedac" />
          <stop offset=".58" stopColor="#ffc069" />
          <stop offset="1" stopColor="#fb9746" />
        </radialGradient>
        <radialGradient id={id + '-tail'} cx="33%" cy="21%" r="86%">
          <stop offset="0" stopColor="#fff0d9" />
          <stop offset=".56" stopColor="#ffc7a2" />
          <stop offset="1" stopColor="#ffab58" />
        </radialGradient>
        <radialGradient id={id + '-blush'}>
          <stop offset="0" stopColor="#f285a4" stopOpacity=".57" />
          <stop offset="1" stopColor="#f285a4" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id + '-iris'} cx="33%" cy="20%" r="85%">
          <stop offset="0" stopColor="#68618c" />
          <stop offset=".55" stopColor="#2d2850" />
          <stop offset="1" stopColor="#241e3b" />
        </radialGradient>
        <linearGradient id={id + '-nose'} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffb1a2" /><stop offset="1" stopColor="#e9778c" />
        </linearGradient>
        <radialGradient id={id + '-shadow'}>
          <stop offset="0" stopColor="#a47779" stopOpacity=".19" />
          <stop offset="1" stopColor="#a47779" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="180" cy="291" rx={85 - Math.abs(lift) * .6} ry="9" fill={paint('shadow')} opacity={1 - Math.min(.6, Math.abs(lift) / 40)} />
      <g transform={`translate(180 ${286 + lift}) rotate(${lean}) scale(${1 + squash * .45} ${1 - squash}) translate(-180 -286)`}>
        <g opacity={weights.front}>
          {[-1, 1].map(sign => <ellipse key={sign} cx={180 + sign * 65} cy={251 - Math.max(0, sign * step) * 7} rx="25" ry="31" fill={paint('foot')} />)}
          {ears.map(e => <g key={e.sign} transform={`translate(${e.x} ${e.y}) rotate(${e.angle}) scale(1 ${1 - pet * .06})`}>
            <path d={earShape} fill={paint('ear')} />
            <path d={earShape} fill={paint('earLight')} />
            <path d={earShape} fill={paint('rim')} opacity=".65" />
          </g>)}
          <path d={body} fill={paint('body')} />
          <path d={body} fill={paint('blue')} />
          <path d={body} fill={paint('warm')} />
          <path d={body} fill={paint('rim')} />

          <g transform={`translate(180 ${151 + hy})`}>
            <ellipse cx="-35" cy="16" rx="19" ry="14" fill={paint('blush')} opacity={.85 + pet * .15} />
            <ellipse cx="35" cy="16" rx="19" ry="14" fill={paint('blush')} opacity={.85 + pet * .15} />
            {[-24, 24].map(ex => <g key={ex} transform={`translate(${ex + gx} ${gy})`}>
              <g opacity={1 - closed} transform={`scale(1 ${Math.max(.08, eye)})`}>
                <ellipse rx="6.5" ry="10" fill={paint('iris')} />
                <ellipse cx="-1.9" cy="-3.9" rx="1.9" ry="2.3" fill="#fff7fc" opacity=".93" />
                <circle cx="2.6" cy="4.2" r="1" fill="#b6a8dc" opacity=".55" />
              </g>
              <path d="M -7 2 Q 0 -6 7 2" fill="none" stroke="#33264b" strokeWidth="2.4" strokeLinecap="round" opacity={closed} />
            </g>)}
            <path d="M -6 7 Q -7 3 -3.8 3 Q 0 2 3.8 3 Q 7 3 6 7 Q 4 11 0 11 Q -4 11 -6 7Z" fill={paint('nose')} />
            <ellipse cx="0" cy="17" rx={3.2 + chew * 2.2} ry={1.1 + chew * 3.4} fill="#70446a" opacity={food * chew} />
            <path d={`M 0 11 V 14 M ${-9 - pet} ${15 - pet} Q ${-4 - pet} ${20 + pet} 0 15 Q ${4 + pet} ${20 + pet} ${9 + pet} ${15 - pet}`} stroke="#4a3156" strokeWidth="1.7" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            {food > .001 && <g opacity={food} transform={`translate(${-5 - chew * 1.5} ${20 + chew}) rotate(66) scale(.68) translate(0 ${-(24 + 54 * (1 - foodProgress))})`}><CarrotArt progress={foodProgress} /></g>}
          </g>
        </g>
        <g opacity={weights.side}>
          <ellipse cx="119" cy="248" rx="23" ry="24" fill={paint('tail')} />
          <g transform="translate(167 126) rotate(-15) scale(.86 .94)"><path d={earShape} fill={paint('ear')} /><path d={earShape} fill={paint('earLight')} /></g>
          <g transform="translate(193 128) rotate(10)"><path d={earShape} fill={paint('ear')} /><path d={earShape} fill={paint('earLight')} /></g>
          <path d="M 178 105 C 222 102 248 126 246 155 C 245 166 255 167 258 176 Q 259 184 244 189 C 228 197 218 197 213 201 C 232 220 246 255 226 275 C 212 290 158 293 135 279 C 107 263 119 225 140 203 C 152 190 133 179 134 154 C 133 128 150 109 178 105Z" fill={paint('body')} />
          <path d="M 178 105 C 222 102 248 126 246 155 C 245 166 255 167 258 176 Q 259 184 244 189 C 228 197 218 197 213 201 C 232 220 246 255 226 275 C 212 290 158 293 135 279 C 107 263 119 225 140 203 C 152 190 133 179 134 154 C 133 128 150 109 178 105Z" fill={paint('warm')} />
          <ellipse cx="205" cy="164" rx="19" ry="13" fill={paint('blush')} />
          <ellipse cx="224" cy="151" rx="6.5" ry="9" fill={paint('iris')} /><circle cx="222" cy="148" r="1.8" fill="#fff7fc" />
          <path d="M 250 173 Q 256 170 258 175 Q 257 179 252 178Z" fill={paint('nose')} />
          <path d="M 251 180 Q 247 186 241 183" fill="none" stroke="#4a3156" strokeWidth="1.6" strokeLinecap="round" />
        </g>
        <g opacity={weights.back}>
          {[-1, 1].map(sign => <g key={sign} transform={`translate(${180 + sign * 30} 130) rotate(${sign * 12})`}><path d={earShape} fill={paint('ear')} /><path d={earShape} fill={paint('earLight')} /></g>)}
          <path d={body} fill={paint('body')} /><path d={body} fill={paint('blue')} /><path d={body} fill={paint('warm')} /><path d={body} fill={paint('rim')} />
          <ellipse cx="180" cy="252" rx="27" ry="25" fill={paint('tail')} />
        </g>
      </g>
    </svg>
  );
}

export function BlobMascot({ turnedAway = false, compact = false, feeding = null }) {
  const stage = useRef(null);
  const current = useRef({ turnedAway, feeding });
  current.current = { turnedAway, feeding };
  const [pose, setPose] = useState(() => ({ ...initial, yaw: turnedAway ? Math.PI : 0 }));
  const [activity, setActivity] = useState(turnedAway ? 'away' : 'idle');

  useEffect(() => {
    const el = stage.current;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let p = { ...initial, yaw: current.current.turnedAway ? Math.PI : 0 };
    let pointer = { x: 0, y: 0, at: -Infinity, onHead: false, since: 0 };
    let raf = 0, last = performance.now(), lastPaint = 0, visible = true;
    let blinkAt = last + 4200, blinkStart = -Infinity, clickAt = -Infinity;
    let prevTurnedAway = current.current.turnedAway;
    let transition = null;
    let lastActivity = '';

    function move(e) {
      if (e.pointerType === 'touch') return;
      const svg = el.querySelector('svg');
      const rect = svg.getBoundingClientRect();
      const scale = Math.min(rect.width / 360, rect.height / 352);
      if (!scale) return;
      const now = performance.now();
      const px = (e.clientX - rect.left - (rect.width - 360 * scale) / 2) / scale;
      const py = (e.clientY - rect.top - (rect.height - 352 * scale) / 2) / scale - 46;
      const headY = 115 + p.lift;
      const onHead = !compact && ((px - 180) / 76) ** 2 + ((py - headY) / 114) ** 2 < 1 && py < headY + 60;
      pointer = { x: clamp((px - 180) / 185, -1, 1), y: clamp((py - 150) / 145, -1, 1), at: now, onHead, since: onHead && pointer.onHead ? pointer.since : now };
    }
    function leave() { pointer.onHead = false; }
    function reset() { pointer = { x: 0, y: 0, at: -Infinity, onHead: false, since: 0 }; }
    function click(event) {
      if (event.button !== undefined && event.button !== 0) return;
      if (compact || current.current.turnedAway || transition) return;
      clickAt = performance.now();
      pointer.onHead = false;
    }

    function draw(now) {
      raf = requestAnimationFrame(draw);
      if (!visible || document.hidden) { last = now; return; }
      if (now - lastPaint < 1000 / 60 - 1) return;
      const dt = Math.max(0, Math.min(48, now - last));
      last = lastPaint = now;
      const reduced = motion.matches;
      p.reduced = reduced;
      const { turnedAway: nextTurnedAway, feeding: meal } = current.current;
      if (nextTurnedAway !== prevTurnedAway) {
        if (nextTurnedAway) clickAt = -Infinity;
        transition = beginRabbitTurn(p.yaw, nextTurnedAway ? Math.PI : 0);
        pointer.onHead = false;
        prevTurnedAway = nextTurnedAway;
      }
      const turning = nextTurnedAway || transition !== null;
      const mealAge = meal ? now - meal.startedAt : 0;
      const eating = !turning && !compact && Boolean(meal) && mealAge < 3000;
      const jumpAge = now - clickAt;
      const jumping = !turning && !eating && !reduced && jumpAge >= 0 && jumpAge < 900;
      const petting = !turning && !eating && !jumping && pointer.onHead && now - pointer.since > 260;
      const following = !compact && !turning && !eating && !jumping && !petting && now - pointer.at < 3800;
      const jumpProgress = jumping ? clamp((jumpAge - 100) / 670, 0, 1) : 0;
      const surprise = jumping ? Math.pow(Math.sin(Math.PI * jumpProgress), 1.15) * 34 : 0;
      const jumpSquash = jumping ? (jumpAge < 100 ? Math.sin(Math.PI * jumpAge / 200) * .075 : jumpAge > 770 ? Math.sin(Math.PI * (jumpAge - 770) / 130) * .055 : -Math.sin(Math.PI * jumpProgress) * .035) : 0;
      const k = (a, b, ms) => reduced ? b : ease(a, b, dt, ms);
      let turningStep = 0, turnLift = 0, turnLean = 0;
      if (transition) {
        const frame = advanceRabbitTurn(transition, dt, reduced);
        transition = frame.turn;
        const progress = frame.progress;
        p.yaw = frame.yaw;
        turningStep = Math.sin(progress * Math.PI * 4) * Math.sin(progress * Math.PI);
        turnLift = -Math.sin(Math.PI * progress) * 10;
        turnLean = Math.sign(transition.to - transition.from) * Math.sin(Math.PI * progress) * 2;
        if (progress >= 1) transition = null;
      } else {
        p.yaw = nextTurnedAway ? Math.PI : 0;
      }
      p.step = k(p.step, reduced ? 0 : turning ? turningStep : 0, 85);
      p.lift = k(p.lift, reduced ? 0 : turning ? turnLift : -surprise, jumping ? 35 : 115);
      p.pet = k(p.pet, petting ? 1 : 0, 380);
      p.food = k(p.food, eating ? 1 : 0, 90);
      p.foodProgress = eating ? clamp(mealAge / 3000, 0, 1) : p.food > .01 ? p.foodProgress : 0;
      p.chew = k(p.chew, eating && !reduced ? (.5 - .5 * Math.cos(mealAge / 370 * Math.PI * 2)) : 0, 45);
      p.lean = k(p.lean, reduced ? 0 : turning ? turnLean : petting ? pointer.x * 1.2 : 0, 230);
      p.squash = k(p.squash, p.pet * .06 + jumpSquash + (reduced ? 0 : Math.sin(now / 1050) * .006), 170);
      p.ear = k(p.ear, reduced || turning ? 0 : Math.sin(now / 1300) * .12, 200);
      if (now >= blinkAt) { blinkStart = now; blinkAt = now + 3500 + Math.random() * 3200; }
      const blinkAge = (now - blinkStart) / 300;
      const blink = !reduced && blinkAge >= 0 && blinkAge <= 1 ? 1 - .95 * Math.sin(blinkAge * Math.PI) : 1;
      p.eye = k(p.eye, petting ? .04 : blink, petting ? 140 : 75);
      p.gx = k(p.gx, turning ? 0 : following ? pointer.x * 3.5 : 0, 150);
      p.gy = k(p.gy, turning ? 0 : following ? pointer.y * 2.4 : 0, 150);
      const nextActivity = nextTurnedAway
        ? (transition ? 'turning' : 'away')
        : transition ? 'returning'
        : eating ? 'eating'
        : jumping ? 'jumping'
        : petting ? 'petting'
        : 'idle';
      if (nextActivity !== lastActivity) { lastActivity = nextActivity; setActivity(nextActivity); }
      setPose({ ...p });
    }

    const observer = typeof IntersectionObserver === 'function' ? new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }) : null;
    observer?.observe(el);
    window.addEventListener('pointermove', move, { passive: true, capture: true });
    window.addEventListener('blur', reset);
    el.addEventListener('pointerleave', leave);
    el.addEventListener('pointerdown', click);
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      observer?.disconnect();
      window.removeEventListener('pointermove', move, true);
      window.removeEventListener('blur', reset);
      el.removeEventListener('pointerleave', leave);
      el.removeEventListener('pointerdown', click);
    };
  }, [compact]);

  return (
    <div ref={stage} className="chrony-mascot rabbit-stage" data-pose={activity} data-compact={compact ? 'true' : undefined} aria-hidden="true">
      <RabbitArt pose={pose} />
    </div>
  );
}