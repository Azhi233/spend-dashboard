/**
 * 团团 (Mochi-Neko) Interactive SVG Mascot & 60fps Canvas Particle Engine
 * Handcrafted kawaii vector character with dynamic spending weather moods,
 * smooth cursor eye-tracking, blinking, jelly squish physics, and confetti bursts.
 */

export class ParticleFX {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext('2d') : null;
    this.particles = [];
    this.rafId = null;
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (this.canvas) {
      this.resize();
      window.addEventListener('resize', () => this.resize(), { passive: true });
    }
  }

  resize() {
    if (!this.canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    if (this.ctx) {
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  burst(x, y, preset = 'pet') {
    if (this.reducedMotion || !this.ctx) return;

    const presets = {
      pet: {
        count: 18,
        shapes: ['heart', 'star', 'coin', 'sparkle'],
        colors: ['#FF7E96', '#FFD25A', '#FF9F7A', '#74DFBA', '#B79BFF'],
        speedMin: 2.2,
        speedMax: 6.4,
        gravity: 0.14,
      },
      sparkle: {
        count: 14,
        shapes: ['star', 'sparkle', 'dot'],
        colors: ['#FFD25A', '#FF9680', '#7ADCC1', '#9BC5FF', '#C4A8FF'],
        speedMin: 1.8,
        speedMax: 5.0,
        gravity: 0.08,
      },
      clover: {
        count: 16,
        shapes: ['sparkle', 'star', 'heart'],
        colors: ['#58CA9A', '#9DE7C3', '#FFE066', '#FFB796'],
        speedMin: 2.0,
        speedMax: 5.6,
        gravity: 0.1,
      },
      fortune: {
        count: 24,
        shapes: ['coin', 'star', 'heart', 'confetti'],
        colors: ['#FF8273', '#FFD159', '#61D4AE', '#82B9FF', '#B99BFF', '#FF85BA'],
        speedMin: 2.8,
        speedMax: 7.4,
        gravity: 0.16,
      },
    };

    const cfg = presets[preset] || presets.sparkle;
    for (let i = 0; i < cfg.count; i++) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.45;
      const speed = cfg.speedMin + Math.random() * (cfg.speedMax - cfg.speedMin);
      this.particles.push({
        x: x + (Math.random() - 0.5) * 26,
        y: y + (Math.random() - 0.5) * 18,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.2,
        gravity: cfg.gravity,
        drag: 0.985,
        size: 7 + Math.random() * 7,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.16,
        life: 1,
        decay: 0.015 + Math.random() * 0.012,
        shape: cfg.shapes[i % cfg.shapes.length],
        color: cfg.colors[Math.floor(Math.random() * cfg.colors.length)],
      });
    }

    if (!this.rafId) {
      this.loop();
    }
  }

  loop() {
    if (!this.ctx) return;
    this.ctx.clearRect(0, 0, this.width, this.height);

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.vx *= p.drag;
      p.vy = p.vy * p.drag + p.gravity;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vrot;
      p.life -= p.decay;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      this.drawParticle(p);
    }

    if (this.particles.length > 0) {
      this.rafId = requestAnimationFrame(() => this.loop());
    } else {
      this.rafId = null;
      this.ctx.clearRect(0, 0, this.width, this.height);
    }
  }

  drawParticle(p) {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 1.25));
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    const s = p.size * (0.65 + p.life * 0.45);
    ctx.fillStyle = p.color;

    if (p.shape === 'heart') {
      ctx.beginPath();
      const k = s * 0.52;
      ctx.moveTo(0, k * 0.85);
      ctx.bezierCurveTo(-k * 1.4, -k * 0.2, -k * 0.9, -k * 1.35, 0, -k * 0.55);
      ctx.bezierCurveTo(k * 0.9, -k * 1.35, k * 1.4, -k * 0.2, 0, k * 0.85);
      ctx.fill();
    } else if (p.shape === 'sparkle') {
      ctx.beginPath();
      const r = s * 0.65;
      const ir = r * 0.26;
      for (let i = 0; i < 8; i++) {
        const rad = i % 2 === 0 ? r : ir;
        const a = (i * Math.PI) / 4;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
    } else if (p.shape === 'star') {
      ctx.beginPath();
      const r = s * 0.6;
      const ir = r * 0.48;
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? r : ir;
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
    } else if (p.shape === 'coin') {
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.54, 0, Math.PI * 2);
      ctx.fillStyle = '#FFD54F';
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#E09A1F';
      ctx.stroke();
      ctx.fillStyle = '#FFF7CE';
      ctx.beginPath();
      ctx.arc(-s * 0.16, -s * 0.16, s * 0.15, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.shape === 'confetti') {
      ctx.beginPath();
      ctx.roundRect(-s * 0.5, -s * 0.26, s, s * 0.52, s * 0.24);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.34, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

const PET_LINES = [
  '咪呜~ 摸头成功！祝你本月钱包鼓鼓哒 ✨',
  '好舒服呀 >ᴗ< 再摸一下给你发一颗小星星⭐',
  '团团会乖乖把转账和消费分开，绝不算错账！',
  '蹭蹭你~ 理性消费，快乐翻倍 🍓',
  '哇哦！解锁隐藏好心情，今天也要元气满满 ☀️',
  '小钱袋守护中…每一分钱都花在开心的地方 💛',
];

export class MochiMascot {
  constructor(mountEl, bubbleEl, petBadgeEl, fx) {
    this.mountEl = mountEl;
    this.bubbleEl = bubbleEl;
    this.petBadgeEl = petBadgeEl;
    this.fx = fx;
    this.mood = 'sprout';
    this.petCount = 0;
    this.happyTimer = null;
    this.contextLine = '等待第一笔账单落地，团团随时准备记账哒 🌱';
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.render();
    this.bindEvents();
  }

  setMood(mood, speechText) {
    this.mood = mood || 'sprout';
    if (speechText) {
      this.contextLine = speechText;
    }
    this.render();
    this.setBubble(this.contextLine);
  }

  setBubble(text) {
    if (!this.bubbleEl) return;
    this.bubbleEl.textContent = text;
    this.bubbleEl.classList.remove('pop');
    void this.bubbleEl.offsetWidth;
    this.bubbleEl.classList.add('pop');
  }

  triggerPet(clientX, clientY) {
    this.petCount += 1;
    if (this.petBadgeEl) {
      this.petBadgeEl.textContent = `摸摸 ×${this.petCount}`;
      this.petBadgeEl.classList.add('visible');
    }

    const svg = this.mountEl?.querySelector('.mochi-svg');
    if (svg) {
      svg.classList.remove('is-squishing');
      void svg.offsetWidth;
      svg.classList.add('is-squishing');
      svg.classList.add('is-giggling');
      clearTimeout(this.happyTimer);
      this.happyTimer = setTimeout(() => {
        svg.classList.remove('is-giggling');
      }, 1500);
    }

    const rect = this.mountEl?.getBoundingClientRect();
    const x = clientX || (rect ? rect.left + rect.width / 2 : window.innerWidth / 2);
    const y = clientY || (rect ? rect.top + rect.height * 0.42 : window.innerHeight / 2);
    this.fx?.burst(x, y, 'pet');

    const line = PET_LINES[(this.petCount - 1) % PET_LINES.length];
    this.setBubble(line);
  }

  bindEvents() {
    if (!this.mountEl) return;
    this.mountEl.addEventListener('click', (e) => {
      this.triggerPet(e.clientX, e.clientY);
    });
    this.mountEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        this.triggerPet();
      }
    });

    if (!this.reducedMotion) {
      window.addEventListener('pointermove', (e) => {
        const pupils = this.mountEl?.querySelector('.mochi-pupils');
        if (!pupils) return;
        const rect = this.mountEl.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dx = Math.max(-1, Math.min(1, (e.clientX - cx) / 260));
        const dy = Math.max(-1, Math.min(1, (e.clientY - cy) / 220));
        pupils.style.transform = `translate(${(dx * 3.4).toFixed(2)}px, ${(dy * 2.4).toFixed(2)}px)`;
      }, { passive: true });
    }
  }

  getAccessorySvg() {
    if (this.mood === 'sprout') {
      return `
        <!-- Cute bouncy green sprout on head -->
        <g class="mochi-accessory" transform="translate(140, 74)">
          <g class="mochi-sprout-anim">
            <path d="M0 4 Q -2 -12 0 -22" stroke="#53B678" stroke-width="4.2" stroke-linecap="round" fill="none"/>
            <path d="M0 -18 C -20 -34, -30 -12, -4 -11 Z" fill="#89E2A1" stroke="#478B60" stroke-width="3" stroke-linejoin="round"/>
            <path d="M0 -18 C 19 -36, 30 -14, 4 -12 Z" fill="#6ED690" stroke="#478B60" stroke-width="3" stroke-linejoin="round"/>
            <circle cx="-13" cy="-21" r="2.3" fill="#E8FFF0"/>
            <circle cx="13" cy="-22" r="2.3" fill="#E8FFF0"/>
          </g>
        </g>
        <!-- Tiny floating glowing star-seed -->
        <g transform="translate(226, 94)">
          <g class="mochi-prop-anim">
            <circle cx="0" cy="0" r="14" fill="#FFF4C2" stroke="#F0BE49" stroke-width="2.6"/>
            <path d="M0 -7 L2.1 -2.1 L7 0 L2.1 2.1 L0 7 L-2.1 2.1 L-7 0 L-2.1 -2.1 Z" fill="#FFAA3B"/>
          </g>
        </g>
      `;
    }

    if (this.mood === 'sunny') {
      return `
        <!-- Pastel rainbow arc behind -->
        <g class="mochi-rainbow" opacity="0.88">
          <path d="M 42 152 A 98 98 0 0 1 238 152" fill="none" stroke="#FFB2A6" stroke-width="9" stroke-linecap="round"/>
          <path d="M 52 152 A 88 88 0 0 1 228 152" fill="none" stroke="#FFE08A" stroke-width="9" stroke-linecap="round"/>
          <path d="M 62 152 A 78 78 0 0 1 218 152" fill="none" stroke="#9EE6C8" stroke-width="9" stroke-linecap="round"/>
        </g>
        <!-- Mini golden crown -->
        <g class="mochi-accessory" transform="translate(140, 68) rotate(-5)">
          <path d="M-20 8 L-24 -12 L-8 -2 L0 -18 L8 -2 L24 -12 L20 8 Z" fill="#FFD95E" stroke="#C88722" stroke-width="3.2" stroke-linejoin="round"/>
          <circle cx="-24" cy="-13" r="3.4" fill="#FF8E9E" stroke="#C88722" stroke-width="2"/>
          <circle cx="0" cy="-19" r="4" fill="#7ADCC1" stroke="#C88722" stroke-width="2"/>
          <circle cx="24" cy="-13" r="3.4" fill="#FF8E9E" stroke="#C88722" stroke-width="2"/>
          <ellipse cx="0" cy="3" rx="14" ry="3.5" fill="#FFF2AE" opacity="0.65"/>
        </g>
      `;
    }

    if (this.mood === 'rainy') {
      return `
        <!-- Falling pastel droplets -->
        <g class="mochi-raindrops">
          <path class="rain-drop d1" d="M56 76 C56 76 50 85 50 89 A6 6 0 1 0 62 89 C62 85 56 76 56 76 Z" fill="#8BC4FF"/>
          <path class="rain-drop d2" d="M234 84 C234 84 228 93 228 97 A6 6 0 1 0 240 97 C240 93 234 84 234 84 Z" fill="#FFB2C8"/>
          <path class="rain-drop d3" d="M214 54 C214 54 209 61 209 65 A5 5 0 1 0 219 65 C219 61 214 54 214 54 Z" fill="#FFE082"/>
        </g>
        <!-- Strawberry polka-dot mini umbrella -->
        <g class="mochi-accessory" transform="translate(152, 54) rotate(11)">
          <path d="M0 12 L0 54 Q 0 62 -7 62" fill="none" stroke="#8A5F52" stroke-width="3.6" stroke-linecap="round"/>
          <path d="M-44 16 C-44 -14, 44 -14, 44 16 Q 22 8 0 16 Q -22 8 -44 16 Z" fill="#FF879A" stroke="#5A3E36" stroke-width="3.4" stroke-linejoin="round"/>
          <circle cx="-18" cy="2" r="4" fill="#FFF7F8"/>
          <circle cx="4" cy="-3" r="4.5" fill="#FFF7F8"/>
          <circle cx="22" cy="4" r="3.5" fill="#FFF7F8"/>
          <circle cx="0" cy="-12" r="4" fill="#FFD86B" stroke="#5A3E36" stroke-width="2.4"/>
        </g>
      `;
    }

    // default 'cozy': Cute pastel strawberry beret + floating mini boba
    return `
      <!-- Cute cozy beret -->
      <g class="mochi-accessory" transform="translate(144, 71) rotate(7)">
        <ellipse cx="0" cy="0" rx="30" ry="12" fill="#FF9AA8" stroke="#5A3E36" stroke-width="3.2"/>
        <path d="M-24 -2 Q 0 -13 24 -2" fill="none" stroke="#FFD6DE" stroke-width="3.4" stroke-linecap="round"/>
        <path d="M0 -11 Q 3 -20 9 -18" fill="none" stroke="#5A3E36" stroke-width="3" stroke-linecap="round"/>
        <circle cx="-10" cy="-3" r="2.2" fill="#FFF8FA"/>
        <circle cx="11" cy="-2" r="2.2" fill="#FFF8FA"/>
      </g>
      <!-- Tiny floating milk-tea cup -->
      <g transform="translate(228, 120) rotate(8)">
        <g class="mochi-prop-anim">
          <rect x="-11" y="-12" width="22" height="26" rx="6" fill="#FFE6C4" stroke="#5A3E36" stroke-width="2.6"/>
          <rect x="-13" y="-14" width="26" height="6" rx="3" fill="#FF9DA9" stroke="#5A3E36" stroke-width="2.4"/>
          <line x1="2" y1="-14" x2="5" y2="-24" stroke="#5A3E36" stroke-width="3" stroke-linecap="round"/>
          <circle cx="-5" cy="7" r="2.4" fill="#5A3E36"/>
          <circle cx="1" cy="9" r="2.4" fill="#5A3E36"/>
          <circle cx="6" cy="6" r="2.4" fill="#5A3E36"/>
        </g>
      </g>
    `;
  }

  render() {
    if (!this.mountEl) return;
    const isSurprised = this.mood === 'rainy';
    const isSunny = this.mood === 'sunny';

    this.mountEl.innerHTML = `
      <svg class="mochi-svg mood-${this.mood}" viewBox="0 0 280 250" role="img" aria-label="小钱袋吉祥物团团">
        <defs>
          <radialGradient id="mochiHalo" cx="50%" cy="48%" r="50%">
            <stop offset="0%" stop-color="#FFF5D6" stop-opacity="0.95"/>
            <stop offset="58%" stop-color="#FFE1CF" stop-opacity="0.48"/>
            <stop offset="100%" stop-color="#FFE1CF" stop-opacity="0"/>
          </radialGradient>
          <linearGradient id="coinGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#FFF29C"/>
            <stop offset="55%" stop-color="#FFD04D"/>
            <stop offset="100%" stop-color="#F5A623"/>
          </linearGradient>
          <linearGradient id="cloudGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#FFFFFF"/>
            <stop offset="100%" stop-color="#FFF0E6"/>
          </linearGradient>
          <linearGradient id="bodyGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#FFFFFF"/>
            <stop offset="76%" stop-color="#FFFBF5"/>
            <stop offset="100%" stop-color="#FFEFE3"/>
          </linearGradient>
          <filter id="softGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="8" stdDeviation="6" flood-color="#C98D72" flood-opacity="0.22"/>
          </filter>
        </defs>

        <!-- Warm magical halo -->
        <circle cx="140" cy="134" r="106" fill="url(#mochiHalo)"/>

        <!-- Twinkling stars around -->
        <g class="mochi-twinkles">
          <path class="twinkle t1" d="M44 68 L47 75 L54 78 L47 81 L44 88 L41 81 L34 78 L41 75 Z" fill="#FFCA58"/>
          <path class="twinkle t2" d="M236 66 L238.5 71.5 L244 74 L238.5 76.5 L236 82 L233.5 76.5 L228 74 L233.5 71.5 Z" fill="#FF92A8"/>
          <circle class="twinkle t3" cx="56" cy="144" r="4.5" fill="#7FE0C0"/>
          <circle class="twinkle t2" cx="228" cy="164" r="4" fill="#B59BFF"/>
        </g>

        <!-- Back accessories (rainbow for sunny) -->
        ${isSunny ? this.getAccessorySvg().split('<!-- Mini golden crown -->')[0] : ''}

        <!-- Soft ground shadow -->
        <ellipse class="mochi-shadow" cx="140" cy="226" rx="76" ry="12" fill="rgba(164, 110, 86, 0.16)"/>

        <!-- Floating Puffy Cloud Cushion -->
        <g class="mochi-float-group" filter="url(#softGlow)">
          <g class="mochi-cloud">
            <path d="M 66 206 C 48 206, 44 184, 62 178 C 66 160, 94 156, 108 168 C 122 152, 158 152, 172 168 C 186 156, 214 160, 218 178 C 236 184, 232 206, 214 206 Z"
                  fill="url(#cloudGrad)" stroke="#5A3E36" stroke-width="3.8" stroke-linejoin="round"/>
            <path d="M 78 197 Q 140 205 202 197" fill="none" stroke="#FFE1D2" stroke-width="4" stroke-linecap="round"/>
          </g>

          <!-- Swishing tail behind body -->
          <path class="mochi-tail" d="M 192 178 C 220 176, 232 154, 222 138 C 216 128, 204 134, 208 144 C 212 154, 204 165, 192 167"
                fill="#FFB69E" stroke="#5A3E36" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round"/>

          <!-- Mochi Body with breathing animation -->
          <g class="mochi-body-group">
            <!-- Left & Right Cat Ears -->
            <g class="mochi-ear-left">
              <path d="M 86 108 C 76 74, 96 62, 118 82 Z" fill="#FFB9A2" stroke="#5A3E36" stroke-width="3.8" stroke-linejoin="round"/>
              <path d="M 92 100 C 87 82, 97 75, 110 86 Z" fill="#FFDAE2"/>
            </g>
            <g class="mochi-ear-right">
              <path d="M 194 108 C 204 74, 184 62, 162 82 Z" fill="#FFFDF9" stroke="#5A3E36" stroke-width="3.8" stroke-linejoin="round"/>
              <path d="M 188 100 C 193 82, 183 75, 170 86 Z" fill="#FFDAE2"/>
            </g>

            <!-- Plump Mochi Body Shape -->
            <path d="M 76 164 C 72 114, 94 78, 140 78 C 186 78, 208 114, 204 164 C 201 190, 176 200, 140 200 C 104 200, 79 190, 76 164 Z"
                  fill="url(#bodyGrad)" stroke="#5A3E36" stroke-width="4" stroke-linejoin="round"/>

            <!-- Cute Peach Calico Forehead Patch -->
            <path d="M 85 112 C 92 88, 112 79, 134 79 C 132 95, 114 108, 85 112 Z" fill="#FFC5B0" opacity="0.72"/>
            <!-- Soft butter cream spot on right cheek edge -->
            <ellipse cx="188" cy="166" rx="13" ry="10" fill="#FFE6A8" opacity="0.58"/>

            <!-- Soft Tummy Oval -->
            <ellipse cx="140" cy="176" rx="34" ry="20" fill="#FFF4E8" opacity="0.85"/>

            <!-- Kawaii Whiskers -->
            <g stroke="#8E685C" stroke-width="2.4" stroke-linecap="round" opacity="0.7">
              <line x1="78" y1="138" x2="64" y2="135"/>
              <line x1="79" y1="147" x2="65" y2="150"/>
              <line x1="202" y1="138" x2="216" y2="135"/>
              <line x1="201" y1="147" x2="215" y2="150"/>
            </g>

            <!-- Rosy Cheeks -->
            <g class="mochi-blush">
              <ellipse cx="97" cy="146" rx="12" ry="7.5" fill="#FFA1B5" opacity="0.68"/>
              <ellipse cx="183" cy="146" rx="12" ry="7.5" fill="#FFA1B5" opacity="0.68"/>
              <line x1="92" y1="148" x2="96" y2="144" stroke="#FF7596" stroke-width="1.8" stroke-linecap="round"/>
              <line x1="98" y1="148" x2="102" y2="144" stroke="#FF7596" stroke-width="1.8" stroke-linecap="round"/>
              <line x1="178" y1="148" x2="182" y2="144" stroke="#FF7596" stroke-width="1.8" stroke-linecap="round"/>
              <line x1="184" y1="148" x2="188" y2="144" stroke="#FF7596" stroke-width="1.8" stroke-linecap="round"/>
            </g>

            <!-- Eyes (Normal / Blinking + Happy Giggle Overlay) -->
            <g class="mochi-eyes-normal">
              <g class="mochi-blink">
                <g class="mochi-pupils">
                  ${isSurprised ? `
                    <circle cx="114" cy="131" r="9.5" fill="#4A322B"/>
                    <circle cx="166" cy="131" r="9.5" fill="#4A322B"/>
                    <circle cx="111" cy="127" r="3.6" fill="#FFFFFF"/>
                    <circle cx="117" cy="135" r="1.8" fill="#FFFFFF"/>
                    <circle cx="163" cy="127" r="3.6" fill="#FFFFFF"/>
                    <circle cx="169" cy="135" r="1.8" fill="#FFFFFF"/>
                    <!-- Cute little anime sweat drop -->
                    <path d="M192 114 C192 114 187 121 187 124.5 A5 5 0 1 0 197 124.5 C197 121 192 114 192 114 Z" fill="#8CCBFF" stroke="#5A3E36" stroke-width="1.8"/>
                  ` : `
                    <ellipse cx="114" cy="132" rx="8.5" ry="10" fill="#4A322B"/>
                    <ellipse cx="166" cy="132" rx="8.5" ry="10" fill="#4A322B"/>
                    <circle cx="111" cy="128" r="3.5" fill="#FFFFFF"/>
                    <circle cx="116.5" cy="136" r="1.7" fill="#FFFFFF"/>
                    <circle cx="163" cy="128" r="3.5" fill="#FFFFFF"/>
                    <circle cx="168.5" cy="136" r="1.7" fill="#FFFFFF"/>
                  `}
                </g>
              </g>
            </g>

            <!-- Happy Giggle Eyes (shown when petted or sunny smile) -->
            <g class="mochi-eyes-happy">
              <path d="M 104 134 Q 114 122 124 134" fill="none" stroke="#4A322B" stroke-width="4" stroke-linecap="round"/>
              <path d="M 156 134 Q 166 122 176 134" fill="none" stroke="#4A322B" stroke-width="4" stroke-linecap="round"/>
            </g>

            <!-- Tiny Pink Nose & Cat :3 Mouth -->
            <path d="M 136 138 Q 140 135 144 138 Q 140 143 136 138 Z" fill="#FF849B"/>
            <path class="mochi-mouth-normal" d="M 129 144 Q 134.5 150 140 144 Q 145.5 150 151 144" fill="none" stroke="#5A3E36" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
            <path class="mochi-mouth-happy" d="M 131 144 Q 140 158 149 144 Z" fill="#FF8C9F" stroke="#5A3E36" stroke-width="3" stroke-linejoin="round"/>

            <!-- Floating Golden Star Coin held by paws -->
            <g transform="translate(140, 174)">
              <g class="mochi-coin-anim">
                <circle cx="0" cy="0" r="18" fill="url(#coinGrad)" stroke="#5A3E36" stroke-width="3.2"/>
                <circle cx="0" cy="0" r="12.5" fill="none" stroke="#FFF4B8" stroke-width="2" stroke-dasharray="3 2.5"/>
                <text x="0" y="6" text-anchor="middle" font-size="16" font-weight="900" fill="#8C530A" font-family="ui-rounded, sans-serif">¥</text>
                <ellipse cx="-6" cy="-7" rx="4" ry="2.2" transform="rotate(-30 -6 -7)" fill="#FFFFFF" opacity="0.8"/>
              </g>
            </g>

            <!-- Chubby Little Paws hugging coin -->
            <ellipse cx="116" cy="176" rx="13" ry="10" transform="rotate(18 116 176)" fill="#FFFDF9" stroke="#5A3E36" stroke-width="3.6"/>
            <ellipse cx="164" cy="176" rx="13" ry="10" transform="rotate(-18 164 176)" fill="#FFFDF9" stroke="#5A3E36" stroke-width="3.6"/>
            <!-- Tiny pink paw beans -->
            <circle cx="115" cy="178" r="2.6" fill="#FFB5C5"/>
            <circle cx="165" cy="178" r="2.6" fill="#FFB5C5"/>

            <!-- Head Accessories -->
            ${isSunny ? '<!-- Mini golden crown -->' + this.getAccessorySvg().split('<!-- Mini golden crown -->')[1] : this.getAccessorySvg()}
          </g>
        </g>
      </svg>
    `;
  }
}
