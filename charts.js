/**
 * Handcrafted Cute Visualizations for 小钱袋 · Mochi Pocket
 * - Multi-mode Category Visualizer (Donut Ring / Jelly Bubble Cloud / Candy Bar Ranking)
 * - Multi-mode Daily Rhythm Visualizer (Cream Area Spline Wave / Plush Pill Bars)
 * - Monthly Calendar Sticker Heatmap (+ All-time Monthly Capsules)
 * - Animated Money Flow River + Non-Expense Flow Tickets
 * - Scalloped Café Thermal Receipt + Washi-Tape Smart Insight Notes
 */

export const PASTEL_PALETTE = [
  { main: '#FF8577', soft: '#FFE8E4', border: '#FFC7BF', dark: '#C84B3E' }, // Strawberry Peach
  { main: '#FFB854', soft: '#FFF3DC', border: '#FFE0A6', dark: '#B67317' }, // Honey Mango
  { main: '#53CAA4', soft: '#E3F8F1', border: '#B2EAD8', dark: '#278668' }, // Matcha Mint
  { main: '#6EAFFF', soft: '#E8F3FF', border: '#BDDCFF', dark: '#306EC2' }, // Sky Soda
  { main: '#A88BFF', soft: '#F1ECFF', border: '#D4C6FF', dark: '#6749B8' }, // Taro Lavender
  { main: '#FF82B2', soft: '#FFEAF2', border: '#FFC2D9', dark: '#C44577' }, // Sakura Berry
  { main: '#7AD16F', soft: '#EAF8E7', border: '#C0E9B9', dark: '#418B38' }, // Melon Green
  { main: '#F6CB4E', soft: '#FFF8DF', border: '#F5E09B', dark: '#A67E14' }, // Butter Lemon
];

const CATEGORY_ICON_RULES = [
  [/咖啡|奶茶|饮品|茶|果汁|星巴克|瑞幸|喜茶|霸王/, '🧋'],
  [/餐饮|美食|外卖|早|午|晚|饭|火锅|烧烤|小吃|面|甜品|蛋糕|面包|超市|买菜|水果/, '🍜'],
  [/交通|地铁|公交|打车|滴滴|高铁|机票|加油|停车|出行|单车/, '🚇'],
  [/购物|网购|淘宝|京东|拼多多|日用|百货|数码|电子|电器/, '🛍️'],
  [/服饰|衣服|鞋|包|美妆|护肤|理发|穿搭/, '👗'],
  [/娱乐|游戏|电影|演出|会员|音乐|影音|KTV|游乐/, '🎮'],
  [/居家|房租|物业|水电|燃气|宽带|家居|维修|清洁/, '🏠'],
  [/医疗|看病|买药|体检|医院|牙科|健康/, '💊'],
  [/学习|书|课程|教育|办公|文具|软件|订阅/, '📚'],
  [/运动|健身|游泳|羽毛球|跑步|球/, '🏃'],
  [/旅行|旅游|酒店|民宿|门票|景点/, '✈️'],
  [/通讯|话费|流量|充值/, '📱'],
  [/宠物|猫|狗|粮/, '🐾'],
  [/礼物|红包|请客|人情|社交|花/, '🎁'],
];

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function fmtMoney(val, decimals = 2) {
  const num = Number(val) || 0;
  return num.toLocaleString('zh-CN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function fmtCompact(val) {
  const num = Number(val) || 0;
  if (num >= 10000) return `${(num / 10000).toFixed(1)}w`;
  if (num >= 1000) return `${(num / 1000).toFixed(1)}k`;
  return num % 1 === 0 ? String(num) : num.toFixed(1);
}

export function cleanNote(note) {
  if (!note) return '';
  return String(note)
    .replace(/\bevent:[A-Za-z0-9_-]+\b/g, '')
    .replace(/^\s*[,;|·-]+\s*/, '')
    .trim();
}

export function getCategoryMeta(name, index = 0, itemHint = '') {
  const text = `${name || ''} ${itemHint || ''}`;
  let icon = '🎀';
  for (const [regex, emoji] of CATEGORY_ICON_RULES) {
    if (regex.test(text)) {
      icon = emoji;
      break;
    }
  }
  const palette = PASTEL_PALETTE[Math.abs(index) % PASTEL_PALETTE.length];
  return { icon, ...palette };
}

export const FLOW_KIND_META = {
  transfer: { label: '账户互转', icon: '🔄', tone: 'sky' },
  loan_out: { label: '借出给好友', icon: '🤝', tone: 'butter' },
  loan_repay: { label: '好友还款', icon: '💰', tone: 'mint' },
  debt_repay: { label: '归还借款', icon: '💌', tone: 'lilac' },
  refund: { label: '退款冲销', icon: '🎁', tone: 'berry' },
  income: { label: '其他入账', icon: '✨', tone: 'mint' },
  possible_duplicate: { label: '疑似重复', icon: '👯', tone: 'peach' },
};

/* ---------- Floating Interactive Tooltip ---------- */
export class FloatingTooltip {
  constructor(el) {
    this.el = el;
    this.visible = false;
    document.addEventListener('pointerdown', (e) => {
      if (this.visible && !e.target.closest('[data-tip-anchor]')) {
        this.hide();
      }
    }, { passive: true });
  }

  show(x, y, html) {
    if (!this.el) return;
    this.el.innerHTML = html;
    this.el.classList.add('visible');
    this.visible = true;
    this.position(x, y);
  }

  position(x, y) {
    if (!this.el || !this.visible) return;
    const pad = 14;
    const rect = this.el.getBoundingClientRect();
    let left = x - rect.width / 2;
    let top = y - rect.height - 16;
    if (left < pad) left = pad;
    if (left + rect.width > window.innerWidth - pad) {
      left = window.innerWidth - rect.width - pad;
    }
    if (top < pad) {
      top = y + 18;
    }
    this.el.style.left = `${Math.round(left)}px`;
    this.el.style.top = `${Math.round(top)}px`;
  }

  hide() {
    if (!this.el) return;
    this.el.classList.remove('visible');
    this.visible = false;
  }
}

/* ---------- 1. Multi-Mode Category Visualizer ---------- */
export function renderCategoryViz(container, categories, total, options) {
  const { mode = 'donut', selectedCategory = null, onSelectCategory, tooltip } = options;

  if (!categories || categories.length === 0 || total <= 0) {
    container.innerHTML = `
      <div class="cute-empty-stage">
        <svg class="empty-doodle" viewBox="0 0 180 124" aria-hidden="true">
          <ellipse cx="90" cy="108" rx="62" ry="9" fill="rgba(164,110,86,0.10)"/>
          <path d="M 38 78 C 30 46, 60 22, 98 26 C 138 30, 152 56, 138 78 C 128 92, 108 92, 96 84 C 88 78, 76 86, 66 90 C 50 94, 42 88, 38 78 Z"
                fill="#FFFDF9" stroke="#5A3E36" stroke-width="3.2" stroke-linejoin="round"/>
          <circle cx="62" cy="54" r="9" fill="#FF9285"/>
          <circle cx="88" cy="44" r="9" fill="#FFD166"/>
          <circle cx="116" cy="52" r="9" fill="#6FD9B6"/>
          <circle cx="116" cy="74" r="8" fill="#8BBFFF"/>
          <circle cx="66" cy="74" r="7.5" fill="#FFF3E8" stroke="#5A3E36" stroke-width="2.4"/>
          <path d="M138 22 L141 28 L147 31 L141 34 L138 40 L135 34 L129 31 L135 28 Z" fill="#FFCA58"/>
          <circle cx="38" cy="34" r="4" fill="#FF9EB5"/>
        </svg>
        <div class="empty-title">调色盘正等着第一抹颜色 🎨</div>
        <div class="empty-sub">同步真实账单后，餐饮、交通、购物会变成软萌甜甜圈和气泡球~</div>
      </div>
    `;
    return;
  }

  const enriched = categories.map((cat, idx) => ({
    ...cat,
    pct: total > 0 ? (cat.value / total) * 100 : 0,
    meta: getCategoryMeta(cat.name, idx),
    idx,
  }));

  if (mode === 'donut') {
    renderCategoryDonut(container, enriched, total, selectedCategory, onSelectCategory, tooltip);
  } else if (mode === 'bubble') {
    renderCategoryBubbles(container, enriched, total, selectedCategory, onSelectCategory, tooltip);
  } else {
    renderCategoryBars(container, enriched, total, selectedCategory, onSelectCategory);
  }
}

function renderCategoryDonut(container, items, total, selectedCategory, onSelectCategory, tooltip) {
  const size = 216;
  const cx = size / 2;
  const cy = size / 2;
  const r = 74;
  const circ = 2 * Math.PI * r;
  let offset = 0;

  const activeItem = selectedCategory ? items.find((i) => i.name === selectedCategory) : null;

  const slicesSvg = items.map((item, idx) => {
    const segLen = Math.max(4, (item.pct / 100) * circ);
    const gap = items.length > 1 ? Math.min(5.5, segLen * 0.28) : 0;
    const drawLen = Math.max(2, segLen - gap);
    const dashOffset = -offset;
    offset += segLen;
    const isSel = selectedCategory === item.name;
    const isDim = selectedCategory && !isSel;

    return `
      <circle
        class="donut-seg ${isSel ? 'is-selected' : ''} ${isDim ? 'is-dim' : ''}"
        cx="${cx}" cy="${cy}" r="${r}"
        fill="none"
        stroke="${item.meta.main}"
        stroke-width="${isSel ? 28 : 24}"
        stroke-linecap="round"
        stroke-dasharray="${drawLen.toFixed(2)} ${circ.toFixed(2)}"
        stroke-dashoffset="${dashOffset.toFixed(2)}"
        style="--target-offset: ${dashOffset.toFixed(2)}; animation-delay: ${idx * 70}ms"
        data-cat="${escapeHtml(item.name)}"
        data-tip-anchor="1"
        tabindex="0"
        role="button"
        aria-label="${escapeHtml(item.name)} ¥${fmtMoney(item.value)} (${item.pct.toFixed(1)}%)"
      />
    `;
  }).join('');

  const legendHtml = items.map((item) => {
    const isSel = selectedCategory === item.name;
    return `
      <button type="button"
              class="cat-pill-row ${isSel ? 'is-selected' : ''}"
              data-cat="${escapeHtml(item.name)}"
              style="--cat-main:${item.meta.main};--cat-soft:${item.meta.soft};--cat-border:${item.meta.border}">
        <span class="cat-emoji-chip">${item.meta.icon}</span>
        <span class="cat-row-main">
          <span class="cat-row-name">${escapeHtml(item.name)}</span>
          <span class="cat-row-bar"><span style="width:${Math.max(4, item.pct).toFixed(1)}%"></span></span>
        </span>
        <span class="cat-row-nums">
          <strong>¥${fmtMoney(item.value)}</strong>
          <em>${item.pct.toFixed(1)}%</em>
        </span>
      </button>
    `;
  }).join('');

  container.innerHTML = `
    <div class="donut-stage">
      <div class="donut-ring-box">
        <svg class="donut-svg" viewBox="0 0 ${size} ${size}">
          <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--track-soft)" stroke-width="24"/>
          <g transform="rotate(-90 ${cx} ${cy})">
            ${slicesSvg}
          </g>
        </svg>
        <div class="donut-medallion" id="donutMedallion">
          <div class="medallion-emoji">${activeItem ? activeItem.meta.icon : '🧁'}</div>
          <div class="medallion-val">¥${fmtCompact(activeItem ? activeItem.value : total)}</div>
          <div class="medallion-label">${activeItem ? `${escapeHtml(activeItem.name)} · ${activeItem.pct.toFixed(0)}%` : '总消费'}</div>
        </div>
      </div>
      <div class="cat-legend-list">${legendHtml}</div>
    </div>
  `;

  const medallion = container.querySelector('#donutMedallion');
  const setCenter = (item) => {
    if (!medallion) return;
    if (!item) {
      medallion.innerHTML = `
        <div class="medallion-emoji">🧁</div>
        <div class="medallion-val">¥${fmtCompact(total)}</div>
        <div class="medallion-label">总消费</div>
      `;
    } else {
      medallion.innerHTML = `
        <div class="medallion-emoji">${item.meta.icon}</div>
        <div class="medallion-val">¥${fmtMoney(item.value)}</div>
        <div class="medallion-label">${escapeHtml(item.name)} · ${item.pct.toFixed(1)}%</div>
      `;
    }
  };

  container.querySelectorAll('[data-cat]').forEach((el) => {
    const catName = el.getAttribute('data-cat');
    const item = items.find((i) => i.name === catName);
    if (!item) return;

    el.addEventListener('pointerenter', (e) => {
      setCenter(item);
      if (el.classList.contains('donut-seg') && tooltip) {
        tooltip.show(
          e.clientX,
          e.clientY,
          `<div class="tip-title">${item.meta.icon} ${escapeHtml(item.name)}</div>
           <div class="tip-val">¥${fmtMoney(item.value)}</div>
           <div class="tip-sub">占比 ${item.pct.toFixed(1)}% · 点击筛选明细</div>`
        );
      }
    });
    el.addEventListener('pointermove', (e) => {
      if (el.classList.contains('donut-seg') && tooltip?.visible) {
        tooltip.position(e.clientX, e.clientY);
      }
    });
    el.addEventListener('pointerleave', () => {
      setCenter(activeItem);
      tooltip?.hide();
    });
    el.addEventListener('click', () => {
      tooltip?.hide();
      onSelectCategory?.(selectedCategory === catName ? null : catName);
    });
  });
}

function renderCategoryBubbles(container, items, total, selectedCategory, onSelectCategory, tooltip) {
  // Deterministic soft-physics circle packing in a 520x280 canvas
  const W = 520;
  const H = 280;
  const cx = W / 2;
  const cy = H / 2;
  const topItems = items.slice(0, 8);
  const maxVal = topItems[0]?.value || 1;

  const nodes = topItems.map((item, i) => {
    const ratio = Math.sqrt(item.value / maxVal);
    const r = Math.max(30, Math.min(68, 28 + ratio * 40));
    const angle = i * 2.39996; // Golden angle spiral seed
    const dist = i === 0 ? 0 : 38 + i * 16;
    return {
      ...item,
      r,
      x: cx + Math.cos(angle) * dist,
      y: cy + Math.sin(angle) * dist * 0.72,
    };
  });

  // Relax collisions gently so bubbles kiss without overlapping
  for (let iter = 0; iter < 90; iter++) {
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      // Soft pull toward center
      a.x += (cx - a.x) * 0.045;
      a.y += (cy - a.y) * 0.065;
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let dist = Math.hypot(dx, dy) || 0.01;
        const minDist = a.r + b.r + 8;
        if (dist < minDist) {
          const push = (minDist - dist) * 0.52;
          const ux = dx / dist;
          const uy = dy / dist;
          a.x -= ux * push;
          a.y -= uy * push;
          b.x += ux * push;
          b.y += uy * push;
        }
      }
      // Keep inside bounds
      a.x = Math.max(a.r + 10, Math.min(W - a.r - 10, a.x));
      a.y = Math.max(a.r + 10, Math.min(H - a.r - 10, a.y));
    }
  }

  const bubblesHtml = nodes.map((n, idx) => {
    const isSel = selectedCategory === n.name;
    const isDim = selectedCategory && !isSel;
    const leftPct = (n.x / W) * 100;
    const topPct = (n.y / H) * 100;
    const sizePx = Math.round(n.r * 2);
    const compact = n.r < 42;
    return `
      <button type="button"
              class="jelly-bubble ${isSel ? 'is-selected' : ''} ${isDim ? 'is-dim' : ''} ${compact ? 'is-compact' : ''}"
              data-cat="${escapeHtml(n.name)}"
              data-tip-anchor="1"
              style="
                left:${leftPct.toFixed(2)}%;
                top:${topPct.toFixed(2)}%;
                width:${sizePx}px;
                height:${sizePx}px;
                --b-main:${n.meta.main};
                --b-soft:${n.meta.soft};
                --b-dark:${n.meta.dark};
                --b-delay:${(idx * 0.35).toFixed(2)}s;
              "
              aria-label="${escapeHtml(n.name)} ¥${fmtMoney(n.value)}">
        <span class="bubble-shine" aria-hidden="true"></span>
        <span class="bubble-emoji">${n.meta.icon}</span>
        <span class="bubble-name">${escapeHtml(n.name)}</span>
        ${compact ? '' : `<span class="bubble-val">¥${fmtCompact(n.value)}</span>`}
      </button>
    `;
  }).join('');

  container.innerHTML = `
    <div class="bubble-cloud-stage">
      ${bubblesHtml}
      <div class="bubble-hint">点击任意软糖球即可筛选下方消费小票 ✨</div>
    </div>
  `;

  container.querySelectorAll('.jelly-bubble').forEach((el) => {
    const catName = el.getAttribute('data-cat');
    const item = items.find((i) => i.name === catName);
    if (!item) return;

    el.addEventListener('pointerenter', (e) => {
      tooltip?.show(
        e.clientX,
        e.clientY,
        `<div class="tip-title">${item.meta.icon} ${escapeHtml(item.name)}</div>
         <div class="tip-val">¥${fmtMoney(item.value)}</div>
         <div class="tip-sub">占总消费 ${item.pct.toFixed(1)}% · 点击筛选</div>`
      );
    });
    el.addEventListener('pointermove', (e) => tooltip?.position(e.clientX, e.clientY));
    el.addEventListener('pointerleave', () => tooltip?.hide());
    el.addEventListener('click', () => {
      tooltip?.hide();
      onSelectCategory?.(selectedCategory === catName ? null : catName);
    });
  });
}

function renderCategoryBars(container, items, total, selectedCategory, onSelectCategory) {
  const medals = ['🥇', '🥈', '🥉'];
  const maxVal = items[0]?.value || 1;
  const rowsHtml = items.map((item, idx) => {
    const isSel = selectedCategory === item.name;
    const widthPct = Math.max(8, (item.value / maxVal) * 100);
    return `
      <button type="button"
              class="candy-rank-row ${isSel ? 'is-selected' : ''}"
              data-cat="${escapeHtml(item.name)}"
              style="--c-main:${item.meta.main};--c-soft:${item.meta.soft};--c-border:${item.meta.border};animation-delay:${idx * 55}ms">
        <span class="rank-medal">${medals[idx] || `#${idx + 1}`}</span>
        <span class="rank-emoji">${item.meta.icon}</span>
        <span class="rank-body">
          <span class="rank-head">
            <span class="rank-name">${escapeHtml(item.name)}</span>
            <span class="rank-amount">¥${fmtMoney(item.value)} <small>(${item.pct.toFixed(1)}%)</small></span>
          </span>
          <span class="candy-track">
            <span class="candy-fill" style="width:${widthPct.toFixed(1)}%"></span>
          </span>
        </span>
      </button>
    `;
  }).join('');

  container.innerHTML = `<div class="candy-rank-list">${rowsHtml}</div>`;
  container.querySelectorAll('.candy-rank-row').forEach((el) => {
    const catName = el.getAttribute('data-cat');
    el.addEventListener('click', () => {
      onSelectCategory?.(selectedCategory === catName ? null : catName);
    });
  });
}

/* ---------- 2. Multi-Mode Daily Rhythm Visualizer ---------- */
export function renderDailyViz(container, daily, options) {
  const { mode = 'wave', tooltip } = options;

  if (!daily || daily.length === 0) {
    container.innerHTML = `
      <div class="cute-empty-stage">
        <svg class="empty-doodle" viewBox="0 0 210 124" aria-hidden="true">
          <path d="M 16 96 Q 60 64 105 84 T 194 76 L 194 106 L 16 106 Z" fill="#FFEBE0"/>
          <path d="M 16 96 Q 60 64 105 84 T 194 76" fill="none" stroke="#FF9B8C" stroke-width="4" stroke-linecap="round" stroke-dasharray="8 8"/>
          <g transform="translate(105, 52)">
            <circle cx="0" cy="0" r="16" fill="#FFF2B2" stroke="#5A3E36" stroke-width="3"/>
            <path d="M-6 -1 Q-4 -4 -2 -1 M2 -1 Q4 -4 6 -1" fill="none" stroke="#5A3E36" stroke-width="2.2" stroke-linecap="round"/>
            <path d="M-3 4 Q0 7 3 4" fill="none" stroke="#5A3E36" stroke-width="2.2" stroke-linecap="round"/>
            <circle cx="-8" cy="3" r="2.2" fill="#FF9EB5"/>
            <circle cx="8" cy="3" r="2.2" fill="#FF9EB5"/>
          </g>
          <text x="132" y="34" font-size="12" font-weight="800" fill="#B4958A">Zzz</text>
        </svg>
        <div class="empty-title">开销波形还在温柔打盹 ☁️</div>
        <div class="empty-sub">有消费记录后，每日奶油山丘和软糖柱状图会自动升起~</div>
      </div>
    `;
    return;
  }

  // Show latest 18 active points cleanly so labels stay cozy and legible
  const points = daily.slice(-18);
  const values = points.map((d) => Number(d.value) || 0);
  const maxVal = Math.max(...values, 1);
  const avgVal = values.reduce((a, b) => a + b, 0) / values.length;
  const peakIdx = values.indexOf(maxVal);

  if (mode === 'bars') {
    renderDailyBars(container, points, maxVal, avgVal, peakIdx, tooltip);
  } else {
    renderDailyWave(container, points, maxVal, avgVal, peakIdx, tooltip);
  }
}

function shortDate(iso) {
  if (!iso || iso.length < 10) return iso || '';
  return `${iso.slice(5, 7)}/${iso.slice(8, 10)}`;
}

function renderDailyWave(container, points, maxVal, avgVal, peakIdx, tooltip) {
  const W = 540;
  const H = 228;
  const padL = 44;
  const padR = 20;
  const padT = 30;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const yCeiling = maxVal * 1.18;

  const coords = points.map((p, i) => {
    const x = points.length === 1
      ? padL + plotW / 2
      : padL + (i / (points.length - 1)) * plotW;
    const y = padT + plotH - ((Number(p.value) || 0) / yCeiling) * plotH;
    return { x, y, ...p, value: Number(p.value) || 0 };
  });

  // Smooth monotone-ish cubic spline
  let linePath = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  if (coords.length === 1) {
    linePath = `M ${(coords[0].x - 36).toFixed(1)} ${(padT + plotH).toFixed(1)} Q ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)} ${(coords[0].x + 36).toFixed(1)} ${(padT + plotH).toFixed(1)}`;
  } else {
    for (let i = 0; i < coords.length - 1; i++) {
      const p0 = coords[Math.max(0, i - 1)];
      const p1 = coords[i];
      const p2 = coords[i + 1];
      const p3 = coords[Math.min(coords.length - 1, i + 2)];
      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = Math.min(padT + plotH, Math.max(padT, p1.y + (p2.y - p0.y) / 6));
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = Math.min(padT + plotH, Math.max(padT, p2.y - (p3.y - p1.y) / 6));
      linePath += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
    }
  }

  const areaPath = coords.length === 1
    ? `${linePath} Z`
    : `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;

  const avgY = padT + plotH - (avgVal / yCeiling) * plotH;
  const gridTicks = [0, 0.5, 1].map((t) => {
    const val = yCeiling * t;
    const y = padT + plotH - t * plotH;
    return `
      <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="var(--grid-line)" stroke-dasharray="4 5"/>
      <text x="${padL - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" class="axis-txt">¥${fmtCompact(val)}</text>
    `;
  }).join('');

  const labelStep = Math.max(1, Math.ceil(coords.length / 6));
  const minTailGap = Math.max(2, Math.ceil(labelStep * 0.65));
  const xLabels = coords.map((c, i) => {
    const isLast = i === coords.length - 1;
    if (!isLast && coords.length - 1 - i < minTailGap) return '';
    if (i !== 0 && !isLast && i % labelStep !== 0) return '';
    return `<text x="${c.x.toFixed(1)}" y="${H - 10}" text-anchor="middle" class="axis-txt">${shortDate(c.date)}</text>`;
  }).join('');

  const dots = coords.map((c, i) => {
    const isPeak = i === peakIdx && coords.length > 1;
    return `
      <g class="wave-point" data-idx="${i}" data-tip-anchor="1" tabindex="0" role="button" aria-label="${escapeHtml(c.date)} ¥${fmtMoney(c.value)}">
        <line class="wave-guide" x1="${c.x.toFixed(1)}" y1="${padT}" x2="${c.x.toFixed(1)}" y2="${padT + plotH}" stroke="var(--accent)" stroke-width="1.5" stroke-dasharray="3 3" opacity="0"/>
        <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="14" fill="transparent"/>
        <circle class="wave-dot-outer" cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="${isPeak ? 8 : 6.2}" fill="#FFFFFF" stroke="${isPeak ? '#FFB338' : 'var(--accent)'}" stroke-width="3.2"/>
        <circle class="wave-dot-inner" cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="${isPeak ? 3.2 : 2.3}" fill="${isPeak ? '#FFB338' : 'var(--accent)'}"/>
        ${isPeak ? `<text x="${c.x.toFixed(1)}" y="${(c.y - 13).toFixed(1)}" text-anchor="middle" font-size="14">👑</text>` : ''}
      </g>
    `;
  }).join('');

  container.innerHTML = `
    <div class="wave-stage">
      <svg class="wave-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">
        <defs>
          <linearGradient id="creamWaveFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.34"/>
            <stop offset="85%" stop-color="var(--accent)" stop-opacity="0.04"/>
            <stop offset="100%" stop-color="var(--accent)" stop-opacity="0"/>
          </linearGradient>
        </defs>
        ${gridTicks}
        <!-- Daily average line & collision-free top-right legend pill -->
        <line x1="${padL}" y1="${avgY.toFixed(1)}" x2="${W - padR}" y2="${avgY.toFixed(1)}"
              stroke="#4DC59E" stroke-width="1.8" stroke-dasharray="6 5" opacity="0.82"/>
        <g transform="translate(${W - padR}, 14)">
          <rect x="-92" y="-11" width="92" height="20" rx="10" fill="#E6FAF3" stroke="#9CE3CB" stroke-width="1.4"/>
          <line x1="-83" y1="-1" x2="-71" y2="-1" stroke="#36A984" stroke-width="2" stroke-dasharray="3 2.5"/>
          <text x="-38" y="3" text-anchor="middle" font-size="10.5" font-weight="800" fill="#21795C">日均 ¥${fmtCompact(avgVal)}</text>
        </g>

        <path class="wave-area" d="${areaPath}" fill="url(#creamWaveFill)"/>
        <path class="wave-stroke" d="${linePath}" fill="none" stroke="var(--accent)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
        ${xLabels}
        ${dots}
      </svg>
    </div>
  `;

  container.querySelectorAll('.wave-point').forEach((pt) => {
    const idx = Number(pt.getAttribute('data-idx'));
    const c = coords[idx];
    if (!c) return;
    const diffAvg = avgVal > 0 ? ((c.value - avgVal) / avgVal) * 100 : 0;
    const avgNote = diffAvg > 12
      ? `比日均高 ${diffAvg.toFixed(0)}% 🔥`
      : diffAvg < -12
        ? `比日均省 ${Math.abs(diffAvg).toFixed(0)}% 🍀`
        : '接近平时的节奏 ✨';

    const showTip = (e) => {
      pt.classList.add('is-hover');
      const rect = pt.getBoundingClientRect();
      tooltip?.show(
        e.clientX || rect.left + rect.width / 2,
        e.clientY || rect.top,
        `<div class="tip-title">📅 ${escapeHtml(c.date)} ${idx === peakIdx ? '👑 峰值日' : ''}</div>
         <div class="tip-val">¥${fmtMoney(c.value)}</div>
         <div class="tip-sub">${avgNote}</div>`
      );
    };
    pt.addEventListener('pointerenter', showTip);
    pt.addEventListener('click', showTip);
    pt.addEventListener('pointermove', (e) => tooltip?.position(e.clientX, e.clientY));
    pt.addEventListener('pointerleave', () => {
      pt.classList.remove('is-hover');
      tooltip?.hide();
    });
  });
}

function renderDailyBars(container, points, maxVal, avgVal, peakIdx, tooltip) {
  const avgPct = Math.min(92, Math.max(8, (avgVal / (maxVal * 1.12)) * 100));
  const barsHtml = points.map((p, i) => {
    const val = Number(p.value) || 0;
    const hPct = Math.max(10, (val / (maxVal * 1.12)) * 100);
    const isPeak = i === peakIdx && points.length > 1;
    return `
      <button type="button"
              class="plush-bar-col ${isPeak ? 'is-peak' : ''}"
              data-idx="${i}"
              data-tip-anchor="1"
              aria-label="${escapeHtml(p.date)} ¥${fmtMoney(val)}">
        <span class="plush-bar-wrap">
          ${isPeak ? '<span class="peak-crown" aria-hidden="true">👑</span>' : ''}
          <span class="plush-bar-pill" style="--bar-h:${hPct.toFixed(1)}%; animation-delay:${i * 38}ms">
            <span class="plush-bar-shine"></span>
          </span>
        </span>
        <span class="plush-bar-date">${shortDate(p.date)}</span>
      </button>
    `;
  }).join('');

  container.innerHTML = `
    <div class="plush-bars-stage">
      <div class="plush-avg-pill">┄ 日均 ¥${fmtCompact(avgVal)}</div>
      <div class="plush-avg-line" style="bottom: calc(${avgPct.toFixed(1)}% + 24px)"></div>
      <div class="plush-bars-grid">${barsHtml}</div>
    </div>
  `;

  container.querySelectorAll('.plush-bar-col').forEach((col) => {
    const idx = Number(col.getAttribute('data-idx'));
    const p = points[idx];
    if (!p) return;
    const val = Number(p.value) || 0;
    const showTip = (e) => {
      const rect = col.getBoundingClientRect();
      tooltip?.show(
        e.clientX || rect.left + rect.width / 2,
        e.clientY || rect.top,
        `<div class="tip-title">🧸 ${escapeHtml(p.date)} ${idx === peakIdx ? '👑 最高花销日' : ''}</div>
         <div class="tip-val">¥${fmtMoney(val)}</div>
         <div class="tip-sub">当日真实消费总额</div>`
      );
    };
    col.addEventListener('pointerenter', showTip);
    col.addEventListener('click', showTip);
    col.addEventListener('pointermove', (e) => tooltip?.position(e.clientX, e.clientY));
    col.addEventListener('pointerleave', () => tooltip?.hide());
  });
}

/* ---------- 3. Monthly Calendar Sticker Heatmap ---------- */
export function renderCalendarHeatmap(container, badgeEl, data, options) {
  const { tooltip, fx } = options;
  const dailyMap = new Map();
  (data.daily || []).forEach((d) => {
    if (d.date) dailyMap.set(d.date, Number(d.value) || 0);
  });

  // Determine target YYYY-MM for calendar grid
  let targetMonth = data.month || new Date().toISOString().slice(0, 7);
  if (data.period === 'all' && data.daily && data.daily.length > 0) {
    targetMonth = data.daily[data.daily.length - 1].date.slice(0, 7);
  }

  const [yStr, mStr] = targetMonth.split('-');
  const year = Number(yStr) || new Date().getFullYear();
  const monthIdx = (Number(mStr) || 1) - 1;
  const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
  // Monday = 0 ... Sunday = 6
  const firstDow = (new Date(year, monthIdx, 1).getDay() + 6) % 7;

  const todayIso = new Date().toISOString().slice(0, 10);
  const monthValues = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${year}-${String(monthIdx + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const v = dailyMap.get(iso) || 0;
    if (v > 0) monthValues.push(v);
  }
  const maxDay = Math.max(...monthValues, 1);

  let zeroSpendDays = 0;
  let activeDays = 0;

  const blanks = Array.from({ length: firstDow }, () => `<div class="cal-cell is-blank"></div>`).join('');
  const dayCells = Array.from({ length: daysInMonth }, (_, i) => {
    const day = i + 1;
    const iso = `${year}-${String(monthIdx + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const val = dailyMap.get(iso) || 0;
    const isToday = iso === todayIso;
    const isFuture = iso > todayIso;

    let tier = 0;
    if (val > 0) {
      activeDays += 1;
      const ratio = val / maxDay;
      if (ratio >= 0.78) tier = 4;
      else if (ratio >= 0.45) tier = 3;
      else if (ratio >= 0.2) tier = 2;
      else tier = 1;
    } else if (!isFuture && data.has_data) {
      zeroSpendDays += 1;
    }

    const showClover = tier === 0 && !isFuture && data.has_data;
    return `
      <button type="button"
              class="cal-cell tier-${tier} ${isToday ? 'is-today' : ''} ${isFuture ? 'is-future' : ''}"
              data-iso="${iso}"
              data-val="${val}"
              data-future="${isFuture ? '1' : '0'}"
              data-tip-anchor="1"
              aria-label="${iso} ¥${fmtMoney(val)}">
        <span class="cal-num">${day}</span>
        ${tier === 4 ? '<span class="cal-mark">★</span>' : showClover ? '<span class="cal-clover" aria-hidden="true">🍀</span>' : tier > 0 ? `<span class="cal-mini-val">¥${fmtCompact(val)}</span>` : ''}
      </button>
    `;
  }).join('');

  // Optional monthly capsule strip when viewing 'all' with multiple months
  let allMonthsStrip = '';
  if (data.period === 'all' && data.daily && data.daily.length > 0) {
    const byMonth = new Map();
    data.daily.forEach((d) => {
      const m = d.date.slice(0, 7);
      byMonth.set(m, (byMonth.get(m) || 0) + (Number(d.value) || 0));
    });
    if (byMonth.size > 1) {
      const entries = [...byMonth.entries()].slice(-6);
      const maxM = Math.max(...entries.map((e) => e[1]), 1);
      allMonthsStrip = `
        <div class="month-capsules">
          ${entries.map(([m, v]) => `
            <div class="month-cap">
              <span class="month-cap-name">${m.slice(5)}月</span>
              <span class="month-cap-bar"><span style="width:${Math.max(10, (v / maxM) * 100).toFixed(0)}%"></span></span>
              <span class="month-cap-val">¥${fmtCompact(v)}</span>
            </div>
          `).join('')}
        </div>
      `;
    }
  }

  if (badgeEl) {
    badgeEl.textContent = data.has_data
      ? `🍀 零消费 ${zeroSpendDays} 天`
      : `${year}年${monthIdx + 1}月`;
  }

  container.innerHTML = `
    ${allMonthsStrip}
    <div class="cal-weekdays">
      <span>一</span><span>二</span><span>三</span><span>四</span><span>五</span><span>六</span><span>日</span>
    </div>
    <div class="cal-grid">
      ${blanks}
      ${dayCells}
    </div>
    <div class="cal-legend">
      <span class="cal-legend-label">热度：</span>
      <span class="cal-swatch tier-0" title="零消费">🍀</span>
      <span class="cal-swatch tier-1" title="轻度"></span>
      <span class="cal-swatch tier-2" title="适中"></span>
      <span class="cal-swatch tier-3" title="较高"></span>
      <span class="cal-swatch tier-4" title="峰值">★</span>
      <span class="cal-legend-note">${data.has_data ? `活跃 ${activeDays} 天` : '同步账单后自动点亮贴纸'}</span>
    </div>
  `;

  container.querySelectorAll('.cal-cell[data-iso]').forEach((cell) => {
    const iso = cell.getAttribute('data-iso');
    const val = Number(cell.getAttribute('data-val')) || 0;
    const isFuture = cell.getAttribute('data-future') === '1';

    const showTip = (e) => {
      const rect = cell.getBoundingClientRect();
      const sub = isFuture
        ? '还没到这一天呢 ⏳'
        : val === 0
          ? (data.has_data ? '零消费打卡成功！太棒啦 🍀' : '暂无消费记录')
          : val >= maxDay * 0.78
            ? '本月消费小高潮 ✨'
            : '温柔生活的一天 ☁️';
      tooltip?.show(
        e.clientX || rect.left + rect.width / 2,
        e.clientY || rect.top,
        `<div class="tip-title">📆 ${escapeHtml(iso)}</div>
         <div class="tip-val">¥${fmtMoney(val)}</div>
         <div class="tip-sub">${sub}</div>`
      );
    };

    cell.addEventListener('pointerenter', showTip);
    cell.addEventListener('pointermove', (e) => tooltip?.position(e.clientX, e.clientY));
    cell.addEventListener('pointerleave', () => tooltip?.hide());
    cell.addEventListener('click', (e) => {
      showTip(e);
      if (val === 0 && !isFuture && data.has_data) {
        const rect = cell.getBoundingClientRect();
        fx?.burst(rect.left + rect.width / 2, rect.top + rect.height / 2, 'clover');
      }
    });
  });

  return { zeroSpendDays, activeDays };
}

/* ---------- 4. Animated Money Flow River + Tickets ---------- */
export function renderFlowsPanel(riverEl, pillsEl, listEl, flows, reviewCount) {
  const safeFlows = Array.isArray(flows) ? flows : [];

  // Count by semantic buckets
  let transferCount = 0;
  let transferSum = 0;
  let loanCount = 0;
  let loanSum = 0;
  let otherCount = 0;

  safeFlows.forEach((f) => {
    const amt = Number(f.amount) || 0;
    if (f.kind === 'transfer') {
      transferCount += 1;
      transferSum += amt;
    } else if (f.kind === 'loan_out' || f.kind === 'loan_repay' || f.kind === 'debt_repay') {
      loanCount += 1;
      loanSum += amt;
    } else {
      otherCount += 1;
    }
  });

  if (riverEl) {
    riverEl.innerHTML = `
      <svg class="flow-river-svg" viewBox="0 0 460 128" aria-label="非消费资金流动示意图">
        <!-- Lane 1: Bank <-> Wallet Transfer -->
        <g transform="translate(0, 8)">
          <path d="M 104 28 C 175 10, 285 46, 356 28" fill="none" stroke="#C5E8F7" stroke-width="10" stroke-linecap="round"/>
          <path class="river-dash" d="M 104 28 C 175 10, 285 46, 356 28" fill="none" stroke="#5EB4FF" stroke-width="3" stroke-linecap="round" stroke-dasharray="7 9"/>
          <circle class="river-bead b1" r="5.5" fill="#FFD159" stroke="#5A3E36" stroke-width="1.8">
            <animateMotion dur="3.4s" repeatCount="indefinite" path="M 104 28 C 175 10, 285 46, 356 28"/>
          </circle>
          <rect x="8" y="6" width="98" height="44" rx="16" fill="#FFFFFF" stroke="#B8DCF8" stroke-width="2.4"/>
          <text x="57" y="25" text-anchor="middle" font-size="14">🏦</text>
          <text x="57" y="42" text-anchor="middle" font-size="11" font-weight="800" fill="#4A352F">本人银行卡</text>

          <rect x="354" y="6" width="98" height="44" rx="16" fill="#FFFFFF" stroke="#B3E8D4" stroke-width="2.4"/>
          <text x="403" y="25" text-anchor="middle" font-size="14">💚💙</text>
          <text x="403" y="42" text-anchor="middle" font-size="11" font-weight="800" fill="#4A352F">微信 / 支付宝</text>

          <rect x="192" y="15" width="76" height="22" rx="11" fill="#EBF6FF" stroke="#B8DCF8" stroke-width="1.5"/>
          <text x="230" y="30" text-anchor="middle" font-size="10.5" font-weight="800" fill="#2E74B5">账户互转</text>
        </g>

        <!-- Lane 2: Loan Out <-> Repay -->
        <g transform="translate(0, 68)">
          <path d="M 104 28 C 175 46, 285 10, 356 28" fill="none" stroke="#FFE7C4" stroke-width="10" stroke-linecap="round"/>
          <path class="river-dash reverse" d="M 104 28 C 175 46, 285 10, 356 28" fill="none" stroke="#FFB24C" stroke-width="3" stroke-linecap="round" stroke-dasharray="7 9"/>
          <circle class="river-bead b2" r="5.5" fill="#6CD8B2" stroke="#5A3E36" stroke-width="1.8">
            <animateMotion dur="3.8s" repeatCount="indefinite" path="M 356 28 C 285 10, 175 46, 104 28"/>
          </circle>
          <rect x="8" y="6" width="98" height="44" rx="16" fill="#FFFFFF" stroke="#F8D89E" stroke-width="2.4"/>
          <text x="57" y="25" text-anchor="middle" font-size="14">🤝</text>
          <text x="57" y="42" text-anchor="middle" font-size="11" font-weight="800" fill="#4A352F">借出 / 垫付</text>

          <rect x="354" y="6" width="98" height="44" rx="16" fill="#FFFFFF" stroke="#D9CAFF" stroke-width="2.4"/>
          <text x="403" y="25" text-anchor="middle" font-size="14">↩️</text>
          <text x="403" y="42" text-anchor="middle" font-size="11" font-weight="800" fill="#4A352F">收回 / 还款</text>

          <rect x="192" y="15" width="76" height="22" rx="11" fill="#FFF6E2" stroke="#F8D89E" stroke-width="1.5"/>
          <text x="230" y="30" text-anchor="middle" font-size="10.5" font-weight="800" fill="#A66A14">往来不入账</text>
        </g>
      </svg>
    `;
  }

  if (pillsEl) {
    pillsEl.innerHTML = `
      <span class="flow-stat-pill tone-sky">🔄 互转 <strong>${transferCount}</strong>${transferSum > 0 ? ` · ¥${fmtCompact(transferSum)}` : ''}</span>
      <span class="flow-stat-pill tone-butter">🤝 借还 <strong>${loanCount}</strong>${loanSum > 0 ? ` · ¥${fmtCompact(loanSum)}` : ''}</span>
      <span class="flow-stat-pill tone-berry">🎁 退款/其他 <strong>${otherCount}</strong></span>
      <span class="flow-stat-pill ${reviewCount > 0 ? 'tone-warn is-pulsing' : 'tone-mint'}">🔍 待复核 <strong>${reviewCount || 0}</strong></span>
    `;
  }

  if (!listEl) return;

  if (safeFlows.length === 0) {
    listEl.innerHTML = `
      <div class="flow-empty-box">
        <span class="flow-empty-boat">⛵</span>
        <div>
          <strong>资金小河风平浪静</strong>
          <p>微信提现银行卡、银行卡充支付宝、给朋友借钱/还款都会停泊在这里，绝不污染你的真实消费总额~</p>
        </div>
      </div>
    `;
    return;
  }

  listEl.innerHTML = safeFlows.map((f, idx) => {
    const meta = FLOW_KIND_META[f.kind] || { label: f.kind || '资金流水', icon: '💸', tone: 'sky' };
    const isReview = f.status === 'review';
    const desc = cleanNote(f.description);
    return `
      <div class="flow-ticket tone-${meta.tone}" style="animation-delay:${idx * 45}ms">
        <span class="flow-ticket-icon">${meta.icon}</span>
        <div class="flow-ticket-body">
          <div class="flow-ticket-top">
            <span class="flow-ticket-title">${escapeHtml(f.merchant || '未命名流水')}</span>
            <span class="flow-kind-tag tone-${meta.tone}">${escapeHtml(meta.label)}</span>
            ${isReview ? '<span class="review-pill">● 待确认</span>' : ''}
          </div>
          <div class="flow-ticket-meta">
            <span>${escapeHtml(f.date || '')}${f.time ? ` ${escapeHtml(f.time.slice(0, 5))}` : ''}</span>
            ${desc ? `<span>· ${escapeHtml(desc)}</span>` : ''}
          </div>
        </div>
        <div class="flow-ticket-amt">¥${fmtMoney(f.amount)}</div>
      </div>
    `;
  }).join('');
}

/* ---------- 5. Scalloped Stationery Café Receipt ---------- */
export function renderReceiptList(container, items, categoryOrder, options) {
  const { selectedCategory = null, searchQuery = '', totalCount = 0 } = options;
  const query = (searchQuery || '').trim().toLowerCase();

  if (!items || items.length === 0) {
    container.innerHTML = `
      <div class="receipt-empty">
        <div class="receipt-empty-icon">🧾</div>
        <div class="receipt-empty-title">小票打印机准备就绪啦</div>
        <div class="receipt-empty-sub">第一笔真实消费同步后，会像咖啡馆手账小票一样整整齐齐打印出来 ✨</div>
      </div>
    `;
    return;
  }

  const filtered = items.filter((row) => {
    if (selectedCategory && row.category !== selectedCategory) return false;
    if (query) {
      const hay = `${row.item || ''} ${row.category || ''} ${cleanNote(row.note)} ${row.date || ''}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="receipt-empty">
        <div class="receipt-empty-icon">🔍</div>
        <div class="receipt-empty-title">最近的明细里没找到匹配项</div>
        <div class="receipt-empty-sub">换个关键词，或者点一下上方「清除筛选」看看全部最近消费吧~</div>
      </div>
    `;
    return;
  }

  const catIndexMap = new Map();
  (categoryOrder || []).forEach((c, i) => catIndexMap.set(c.name, i));

  const rowsHtml = filtered.map((row, i) => {
    const idx = catIndexMap.has(row.category) ? catIndexMap.get(row.category) : i;
    const meta = getCategoryMeta(row.category, idx, row.item);
    const note = cleanNote(row.note);
    return `
      <div class="receipt-row" style="animation-delay:${i * 45}ms">
        <span class="receipt-sticker" style="background:${meta.soft};border-color:${meta.border}">${meta.icon}</span>
        <div class="receipt-info">
          <div class="receipt-item-line">
            <span class="receipt-item-name">${escapeHtml(row.item || '未命名消费')}</span>
            <span class="receipt-cat-chip" style="background:${meta.soft};color:${meta.dark};border-color:${meta.border}">${escapeHtml(row.category || '未分类')}</span>
          </div>
          <div class="receipt-meta-line">
            <span>${escapeHtml(row.date || '')}</span>
            ${note ? `<span class="receipt-note">· ${escapeHtml(note)}</span>` : ''}
          </div>
        </div>
        <div class="receipt-amt">-¥${fmtMoney(row.amount)}</div>
      </div>
    `;
  }).join('');

  const shownSum = filtered.reduce((s, r) => s + (Number(r.amount) || 0), 0);
  container.innerHTML = `
    <div class="receipt-rows">${rowsHtml}</div>
    <div class="receipt-footer-line">
      <span>展示 ${filtered.length} / 近期 ${items.length} 笔${totalCount > items.length ? ` (总计 ${totalCount} 笔)` : ''}</span>
      <strong>小计 ¥${fmtMoney(shownSum)} ♥</strong>
    </div>
  `;
}

/* ---------- 6. Washi-Tape Smart Insight Notes ---------- */
export function renderInsights(container, data, calStats) {
  const notes = [];

  if (!data.has_data) {
    notes.push({
      tone: 'butter',
      emoji: '🌱',
      title: '准备迎接第一批账单',
      text: '把常用支付平台的账单导出为 CSV 后，导入器会自动去重，这里立刻变身你的彩色花钱手账！',
    });
    notes.push({
      tone: 'mint',
      emoji: '🛡️',
      title: '聪明区分「花钱」和「搬钱」',
      text: '银行卡转支付宝、微信提现、借给朋友或收回借款，都会被温柔请进「资金流动小河」，绝不乱算消费。',
    });
    notes.push({
      tone: 'peach',
      emoji: '🍬',
      title: '先玩一下「演示预览」？',
      text: '点右上角「✨ 演示预览」就能体验甜甜圈、软糖气泡、奶油波形、花钱日历和团团的心情变化，随时一键切回真实账本~',
    });
  } else {
    const topCat = data.categories?.[0];
    if (topCat && data.total > 0) {
      const pct = ((topCat.value / data.total) * 100).toFixed(1);
      const meta = getCategoryMeta(topCat.name, 0);
      notes.push({
        tone: 'peach',
        emoji: meta.icon,
        title: `头号快乐源泉：${topCat.name}`,
        text: `占总消费的 ${pct}%（¥${fmtMoney(topCat.value)}）。点击左侧分类图里的任意色块，可以直接筛选对应小票哦~`,
      });
    }

    if (data.largest) {
      const share = data.total > 0 ? ((data.largest.amount / data.total) * 100).toFixed(0) : 0;
      notes.push({
        tone: 'lilac',
        emoji: '👑',
        title: `最高单笔：${data.largest.item}`,
        text: `${data.largest.date} 花了 ¥${fmtMoney(data.largest.amount)}（占总额 ${share}%），把大额留给真正喜欢的事物吧！`,
      });
    }

    if (calStats && calStats.zeroSpendDays > 0) {
      notes.push({
        tone: 'mint',
        emoji: '🍀',
        title: `零消费打卡 ${calStats.zeroSpendDays} 天`,
        text: `本月已经有 ${calStats.zeroSpendDays} 天一分未花！点日历里的绿色四叶草会有小惊喜特效哦 ✨`,
      });
    } else if ((data.flows?.length || 0) > 0 || (data.review_count || 0) > 0) {
      const flowSum = (data.flows || []).reduce((s, f) => s + (Number(f.amount) || 0), 0);
      notes.push({
        tone: 'sky',
        emoji: '⛵',
        title: `已隔离 ${data.flows.length} 笔非消费流动`,
        text: `共 ¥${fmtMoney(flowSum)} 的转账/借还单独停泊在资金小河${data.review_count > 0 ? `，其中 ${data.review_count} 笔待你在终端确认` : '，账目清清爽爽'}！`,
      });
    }
  }

  container.innerHTML = notes.slice(0, 3).map((n, i) => `
    <div class="sticky-note tone-${n.tone}" style="animation-delay:${i * 75}ms">
      <div class="sticky-note-head">
        <span class="sticky-emoji">${n.emoji}</span>
        <strong>${escapeHtml(n.title)}</strong>
      </div>
      <p>${escapeHtml(n.text)}</p>
    </div>
  `).join('');
}
