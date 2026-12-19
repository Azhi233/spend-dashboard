/**
 * 小钱袋 · Mochi Pocket — Main Controller
 * Connects read-only to /api/summary, manages month navigation, period toggle,
 * 3 pastel themes, smooth odometer numbers, interactive cross-filtering,
 * explicit opt-in Demo Preview mode, and 团团 mood choreography.
 */

import { ParticleFX, MochiMascot } from './mascot.js';
import {
  FloatingTooltip,
  fmtMoney,
  fmtCompact,
  renderCategoryViz,
  renderDailyViz,
  renderCalendarHeatmap,
  renderFlowsPanel,
  renderReceiptList,
  renderInsights,
} from './charts.js';

const THEME_META_COLORS = {
  peach: '#FFF6EC',
  matcha: '#F2FAF3',
  taro: '#F7F2FF',
};

const FORTUNES = [
  '【大吉 🌟】今天忍住一杯临时奶茶，下周就能轻松拿下心愿单小礼物！',
  '【上上签 🍀】每一笔花在健康和美食上的钱，都在偷偷给未来的你充电~',
  '【守财签 💛】下单前先放购物车吹吹风 24 小时，80% 的冲动都会自己溜走哦！',
  '【好运签 🍓】转账和消费分得清清楚楚，你的钱包秩序感打败了 99% 的人！',
  '【招财签 🐱】团团挥挥小爪：近期会有意想不到的退款或小确幸进账✨',
  '【轻松签 ☁️】记账不是为了焦虑，而是为了放心把钱花在真正喜欢的事情上~',
  '【晴天签 ☀️】尝试挑战明天「零消费打卡」，给日历点亮一颗绿色四叶草吧！',
];

function nowYearMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function shiftMonth(ymStr, delta) {
  const [y, m] = ymStr.split('-').map(Number);
  const d = new Date(y, (m - 1) + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function formatMonthCN(ymStr) {
  const [y, m] = (ymStr || nowYearMonth()).split('-');
  return `${y}年${Number(m)}月`;
}

/**
 * Rich, realistic opt-in demo preview dataset (NEVER mixed with real data).
 * Mirrors the exact JSON contract of /api/summary.
 */
function buildDemoSummary(period, month) {
  const ym = month || nowYearMonth();
  const prevYm = shiftMonth(ym, -1);

  const monthDaily = [
    { date: `${ym}-01`, value: 42.5 },
    { date: `${ym}-02`, value: 18.0 },
    { date: `${ym}-03`, value: 126.8 },
    { date: `${ym}-05`, value: 64.0 },
    { date: `${ym}-06`, value: 238.5 },
    { date: `${ym}-08`, value: 31.5 },
    { date: `${ym}-09`, value: 89.0 },
    { date: `${ym}-11`, value: 428.0 },
    { date: `${ym}-12`, value: 52.0 },
    { date: `${ym}-14`, value: 146.4 },
    { date: `${ym}-15`, value: 28.0 },
    { date: `${ym}-17`, value: 94.5 },
    { date: `${ym}-18`, value: 168.0 },
    { date: `${ym}-19`, value: 46.8 },
  ];

  const allDaily = [
    { date: `${prevYm}-04`, value: 98.0 },
    { date: `${prevYm}-09`, value: 215.0 },
    { date: `${prevYm}-15`, value: 340.0 },
    { date: `${prevYm}-21`, value: 164.0 },
    { date: `${prevYm}-27`, value: 188.0 },
    ...monthDaily,
  ];

  const monthCats = [
    { name: '餐饮美食', value: 586.4 },
    { name: '购物数码', value: 428.0 },
    { name: '咖啡奶茶', value: 178.5 },
    { name: '交通出行', value: 156.0 },
    { name: '居家日用', value: 129.1 },
    { name: '娱乐影音', value: 96.0 },
  ];

  const allCats = [
    { name: '餐饮美食', value: 1126.4 },
    { name: '购物数码', value: 648.0 },
    { name: '咖啡奶茶', value: 294.5 },
    { name: '交通出行', value: 268.0 },
    { name: '居家日用', value: 192.1 },
    { name: '娱乐影音', value: 150.0 },
  ];

  const isAll = period === 'all';
  const total = isAll ? 2679.0 : 1574.0;
  const count = isAll ? 34 : 21;

  return {
    generated_at: new Date().toISOString().slice(0, 19),
    period,
    month: ym,
    book_label: '演示账本',
    total,
    previous_total: isAll ? 0 : 1835.6,
    change_percent: isAll ? null : -14.3,
    count,
    average: Number((total / count).toFixed(2)),
    largest: {
      date: `${ym}-11`,
      category: '购物数码',
      item: '降噪耳机保护壳与充电头',
      amount: 428.0,
      note: '京东自营 · 换新装备',
    },
    categories: isAll ? allCats : monthCats,
    daily: isAll ? allDaily : monthDaily,
    recent: [
      { date: `${ym}-19`, category: '咖啡奶茶', item: '生椰拿铁 & 草莓大福', amount: 46.8, note: '下午茶续命 🍓' },
      { date: `${ym}-18`, category: '餐饮美食', item: '寿喜烧双人小火锅', amount: 168.0, note: '周末开心聚餐' },
      { date: `${ym}-17`, category: '居家日用', item: '香薰蜡烛与柔顺剂', amount: 94.5, note: '家里香喷喷' },
      { date: `${ym}-15`, category: '交通出行', item: '地铁通勤卡充值', amount: 28.0, note: '微信乘车码' },
      { date: `${ym}-14`, category: '娱乐影音', item: '周末电影票两张', amount: 96.0, note: 'IMAX 场' },
      { date: `${ym}-14`, category: '餐饮美食', item: '日式豚骨拉面', amount: 50.4, note: '加了一颗溏心蛋' },
      { date: `${ym}-12`, category: '咖啡奶茶', item: '抹茶奶盖少糖去冰', amount: 24.0, note: '自提免排队' },
      { date: `${ym}-11`, category: '购物数码', item: '降噪耳机保护壳与充电头', amount: 428.0, note: '京东自营 · 换新装备' },
    ],
    flows: [
      { date: `${ym}-19`, time: '12:15:57', kind: 'transfer', amount: 3000.0, merchant: '银行卡（示例）', description: '电子钱包提现到银行卡', status: 'imported' },
      { date: `${ym}-16`, time: '19:40:12', kind: 'loan_out', amount: 500.0, merchant: '朋友（示例）', description: '临时周转借款 · 待确认', status: 'review' },
      { date: `${ym}-13`, time: '09:18:05', kind: 'transfer', amount: 1200.0, merchant: '电子钱包（示例）', description: '银行卡转入电子钱包备用', status: 'imported' },
      { date: `${ym}-10`, time: '21:05:30', kind: 'loan_repay', amount: 168.0, merchant: '朋友（示例）', description: '聚餐垫付收回', status: 'imported' },
      { date: `${ym}-07`, time: '14:22:18', kind: 'refund', amount: 129.0, merchant: '商户（示例）', description: '商品退货退款', status: 'review' },
    ],
    review_count: 2,
    has_data: true,
    _isDemo: true,
  };
}

class SpendDashboardApp {
  constructor() {
    const params = new URLSearchParams(window.location.search);
    this.state = {
      period: 'month',
      month: nowYearMonth(),
      catMode: 'donut',
      dailyMode: 'wave',
      selectedCategory: null,
      searchQuery: '',
      demoMode: params.get('demo') === '1',
      theme: localStorage.getItem('mochi_theme') || 'peach',
      data: null,
      prevAnimated: { total: 0, avg: 0, largest: 0 },
      fortuneIdx: -1,
    };

    this.fx = new ParticleFX(document.getElementById('fxCanvas'));
    this.tooltip = new FloatingTooltip(document.getElementById('floatingTip'));
    this.mascot = new MochiMascot(
      document.getElementById('mascotMount'),
      document.getElementById('mascotBubble'),
      document.getElementById('petBadge'),
      this.fx
    );
    this.toastTimer = null;
    this.animHandles = new Map();

    this.applyTheme(this.state.theme, false);
    this.bindControls();
    this.updateMonthUI();
    this.loadData();
  }

  showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('visible');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => el.classList.remove('visible'), 2500);
  }

  applyTheme(theme, notify = true) {
    const valid = THEME_META_COLORS[theme] ? theme : 'peach';
    this.state.theme = valid;
    document.documentElement.setAttribute('data-theme', valid);
    localStorage.setItem('mochi_theme', valid);
    const meta = document.getElementById('themeColorMeta');
    if (meta) meta.setAttribute('content', THEME_META_COLORS[valid]);

    document.querySelectorAll('.theme-dot').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-theme-opt') === valid);
    });

    if (notify) {
      const names = { peach: '🍑 已切换「蜜桃奶盖」主题', matcha: '🍵 已切换「抹茶布丁」主题', taro: '🫐 已切换「芋泥啵啵」主题' };
      this.showToast(names[valid]);
    }
  }

  bindControls() {
    // Period toggle
    document.querySelectorAll('.period-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const period = btn.getAttribute('data-period');
        if (period === this.state.period) return;
        this.state.period = period;
        this.state.selectedCategory = null;
        document.getElementById('periodCapsule')?.setAttribute('data-active', period);
        document.querySelectorAll('.period-btn').forEach((b) => {
          const on = b.getAttribute('data-period') === period;
          b.classList.toggle('active', on);
          b.setAttribute('aria-selected', String(on));
        });
        this.updateMonthUI();
        this.loadData();
      });
    });

    // Month stepper
    document.getElementById('prevMonthBtn')?.addEventListener('click', () => {
      this.state.month = shiftMonth(this.state.month, -1);
      this.state.selectedCategory = null;
      this.updateMonthUI();
      this.loadData();
    });

    document.getElementById('nextMonthBtn')?.addEventListener('click', () => {
      const maxYm = nowYearMonth();
      const nextYm = shiftMonth(this.state.month, 1);
      if (nextYm > maxYm) return;
      this.state.month = nextYm;
      this.state.selectedCategory = null;
      this.updateMonthUI();
      this.loadData();
    });

    // Theme switcher
    document.querySelectorAll('.theme-dot').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const t = btn.getAttribute('data-theme-opt');
        this.applyTheme(t, true);
        this.fx.burst(e.clientX, e.clientY, 'sparkle');
      });
    });

    // Demo preview toggles
    const toggleDemo = (forceOn, event) => {
      this.state.demoMode = typeof forceOn === 'boolean' ? forceOn : !this.state.demoMode;
      this.state.selectedCategory = null;
      this.syncDemoButtons();
      if (event) {
        this.fx.burst(event.clientX || window.innerWidth / 2, event.clientY || 120, 'fortune');
      }
      this.showToast(this.state.demoMode ? '🍬 已进入演示预览模式（非真实账本）' : '📒 已切回你的真实 DSH 账本');
      this.loadData();
    };

    document.getElementById('demoToggleBtn')?.addEventListener('click', (e) => toggleDemo(undefined, e));
    document.getElementById('demoExitBtn')?.addEventListener('click', (e) => toggleDemo(false, e));
    document.getElementById('heroDemoBtn')?.addEventListener('click', (e) => toggleDemo(true, e));

    // Refresh
    const doRefresh = (e) => {
      const btn = document.getElementById('refreshBtn');
      btn?.classList.add('spinning');
      if (e) this.fx.burst(e.clientX || window.innerWidth - 40, e.clientY || 40, 'sparkle');
      this.loadData().finally(() => {
        setTimeout(() => btn?.classList.remove('spinning'), 450);
      });
    };
    document.getElementById('refreshBtn')?.addEventListener('click', doRefresh);
    document.getElementById('heroRetryBtn')?.addEventListener('click', doRefresh);

    // Category view mode switch
    document.querySelectorAll('[data-cat-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.getAttribute('data-cat-mode');
        if (mode === this.state.catMode) return;
        this.state.catMode = mode;
        document.querySelectorAll('[data-cat-mode]').forEach((b) => {
          const on = b.getAttribute('data-cat-mode') === mode;
          b.classList.toggle('active', on);
          b.setAttribute('aria-selected', String(on));
        });
        this.renderCategorySection();
      });
    });

    // Daily view mode switch
    document.querySelectorAll('[data-daily-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.getAttribute('data-daily-mode');
        if (mode === this.state.dailyMode) return;
        this.state.dailyMode = mode;
        document.querySelectorAll('[data-daily-mode]').forEach((b) => {
          const on = b.getAttribute('data-daily-mode') === mode;
          b.classList.toggle('active', on);
          b.setAttribute('aria-selected', String(on));
        });
        this.renderDailySection();
      });
    });

    // Clear category filter
    document.getElementById('clearFilterBtn')?.addEventListener('click', () => {
      this.setSelectedCategory(null);
    });

    // Receipt live search
    document.getElementById('receiptSearch')?.addEventListener('input', (e) => {
      this.state.searchQuery = e.target.value || '';
      this.renderReceiptSection();
    });

    // Fortune gacha button
    document.getElementById('fortuneBtn')?.addEventListener('click', (e) => {
      let next = Math.floor(Math.random() * FORTUNES.length);
      if (next === this.state.fortuneIdx) next = (next + 1) % FORTUNES.length;
      this.state.fortuneIdx = next;
      const out = document.getElementById('fortuneResult');
      if (out) {
        out.textContent = FORTUNES[next];
        out.style.animation = 'none';
        void out.offsetWidth;
        out.style.animation = 'popIn 0.4s var(--spring)';
      }
      this.fx.burst(e.clientX, e.clientY, 'fortune');
    });

    this.syncDemoButtons();
  }

  syncDemoButtons() {
    const on = this.state.demoMode;
    const btn = document.getElementById('demoToggleBtn');
    const icon = document.getElementById('demoToggleIcon');
    const text = document.getElementById('demoToggleText');
    const banner = document.getElementById('demoBanner');

    btn?.classList.toggle('is-on', on);
    btn?.setAttribute('aria-pressed', String(on));
    if (icon) icon.textContent = on ? '🍬' : '✨';
    if (text) text.textContent = on ? '演示中' : '演示预览';
    banner?.classList.toggle('visible', on);
  }

  updateMonthUI() {
    const stepper = document.getElementById('monthStepper');
    const display = document.getElementById('monthDisplay');
    const nextBtn = document.getElementById('nextMonthBtn');

    if (display) display.textContent = formatMonthCN(this.state.month);
    if (stepper) stepper.classList.toggle('is-disabled', this.state.period === 'all');
    if (nextBtn) nextBtn.disabled = this.state.month >= nowYearMonth();
  }

  animateNumber(key, fromVal, toVal, onFrame, duration = 680) {
    if (this.animHandles.has(key)) {
      cancelAnimationFrame(this.animHandles.get(key));
    }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || Math.abs(toVal - fromVal) < 0.005) {
      onFrame(toVal);
      return;
    }
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      // Smooth easeOutExpo
      const eased = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
      onFrame(fromVal + (toVal - fromVal) * eased);
      if (t < 1) {
        this.animHandles.set(key, requestAnimationFrame(tick));
      } else {
        this.animHandles.delete(key);
      }
    };
    this.animHandles.set(key, requestAnimationFrame(tick));
  }

  async loadData() {
    const syncPill = document.getElementById('syncPill');
    const syncText = document.getElementById('syncText');

    if (this.state.demoMode) {
      const demo = buildDemoSummary(this.state.period, this.state.month);
      this.state.data = demo;
      syncPill?.classList.remove('is-error');
      if (syncText) syncText.textContent = '演示数据预览';
      this.renderAll();
      return;
    }

    try {
      const url = `/api/summary?period=${encodeURIComponent(this.state.period)}&month=${encodeURIComponent(this.state.month)}`;
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      this.state.data = data;

      syncPill?.classList.remove('is-error');
      const hhmm = (data.generated_at || '').slice(11, 16) || '刚刚';
      if (syncText) syncText.textContent = `已同步 · ${hhmm}`;
      this.renderAll();
    } catch (err) {
      syncPill?.classList.add('is-error');
      if (syncText) syncText.textContent = '连接稍慢，点刷新重试';
      this.mascot.setMood('rainy', '呜哇~ 暂时没连上本地账本服务，点一下右上角刷新试试看 ☁️');
      this.showToast('暂时无法连接账本后端，请稍后重试');
    }
  }

  setSelectedCategory(catName) {
    this.state.selectedCategory = catName;
    this.renderCategorySection();
    this.renderReceiptSection();
    if (catName) {
      this.showToast(`🏷️ 已筛选「${catName}」消费小票`);
    }
  }

  computeMood(data) {
    if (!data.has_data) {
      return {
        mood: 'sprout',
        emoji: '🌱',
        badge: '账本正在发芽中',
        speech: '账本还干干净净的呢~ 导入首笔账单后我会立刻帮你画出彩色开销天气 🌱',
      };
    }
    const chg = data.change_percent;
    if (chg !== null && chg <= -5) {
      return {
        mood: 'sunny',
        emoji: '☀️',
        badge: '晴朗守财日 · 比上月省啦',
        speech: `太厉害啦！比上月少花了 ${Math.abs(chg).toFixed(1)}%，奖励你一朵小红花和彩虹 🌈`,
      };
    }
    if (chg !== null && chg >= 18) {
      return {
        mood: 'rainy',
        emoji: '🌧️',
        badge: '剁手小阵雨 · 本期偏活跃',
        speech: `本月比上月多花了 ${chg.toFixed(1)}% 哦~ 团团撑起草莓伞陪你一起慢慢看账 🍓`,
      };
    }
    const topName = data.categories?.[0]?.name || '日常';
    return {
      mood: 'cozy',
      emoji: '🌤️',
      badge: data.period === 'all' ? '全周期手账总览' : '暖阳惬意 · 节奏稳稳的',
      speech: `本月一共 ${data.count} 笔消费，「${topName}」最受宠爱！点我摸摸头有小彩蛋 ✨`,
    };
  }

  renderAll() {
    const data = this.state.data;
    if (!data) return;

    this.renderHero(data);
    this.renderKpis(data);
    this.renderCategorySection();
    this.renderDailySection();

    const calStats = renderCalendarHeatmap(
      document.getElementById('calendarMount'),
      document.getElementById('calendarBadge'),
      data,
      { tooltip: this.tooltip, fx: this.fx }
    );

    renderFlowsPanel(
      document.getElementById('flowRiverMount'),
      document.getElementById('flowPillsMount'),
      document.getElementById('flowListMount'),
      data.flows,
      data.review_count
    );

    this.renderReceiptSection();
    renderInsights(document.getElementById('insightsMount'), data, calStats);
  }

  renderHero(data) {
    const moodInfo = this.computeMood(data);
    const weatherBadge = document.getElementById('weatherBadge');
    const weatherEmoji = document.getElementById('weatherEmoji');
    const weatherText = document.getElementById('weatherText');
    const eyebrow = document.getElementById('heroEyebrow');
    const totalEl = document.getElementById('heroTotal');
    const trendEl = document.getElementById('trendPill');
    const emptyActions = document.getElementById('heroEmptyActions');

    if (weatherBadge) weatherBadge.className = `weather-badge mood-${moodInfo.mood}`;
    if (weatherEmoji) weatherEmoji.textContent = moodInfo.emoji;
    if (weatherText) weatherText.textContent = moodInfo.badge;

    if (eyebrow) {
      const prefix = data._isDemo ? '演示账本 · ' : '';
      eyebrow.textContent = data.period === 'all'
        ? `${prefix}全部累计 · 我真实承担的消费`
        : `${prefix}${formatMonthCN(data.month)} · 我真实承担的消费`;
    }

    const fromTotal = this.state.prevAnimated.total;
    const toTotal = Number(data.total) || 0;
    this.state.prevAnimated.total = toTotal;

    this.animateNumber('heroTotal', fromTotal, toTotal, (val) => {
      if (!totalEl) return;
      const formatted = fmtMoney(val, 2);
      const [intPart, decPart] = formatted.split('.');
      totalEl.innerHTML = `${intPart}<span class="dec-part">.${decPart}</span>`;
    });

    if (trendEl) {
      trendEl.className = 'trend-pill';
      if (!data.has_data) {
        trendEl.textContent = '✨ 等待首笔真实账单同步 · 或点下方体验演示模式';
      } else if (data.period === 'all') {
        trendEl.textContent = `📒 累计记录 ${data.count} 笔真实消费 · 非消费资金已自动隔离`;
      } else if (data.change_percent === null) {
        trendEl.textContent = '🌱 上月暂无对比数据，下个月就能看到省钱曲线啦';
      } else if (data.change_percent <= 0) {
        const saved = Math.max(0, (data.previous_total || 0) - toTotal);
        trendEl.classList.add('is-down');
        trendEl.textContent = `↓ 较上月减少 ${Math.abs(data.change_percent).toFixed(1)}% · 省下 ¥${fmtMoney(saved)}`;
      } else {
        const diff = Math.max(0, toTotal - (data.previous_total || 0));
        trendEl.classList.add('is-up');
        trendEl.textContent = `↑ 较上月增加 ${data.change_percent.toFixed(1)}% · 多花 ¥${fmtMoney(diff)}`;
      }
    }

    const chipCount = document.getElementById('chipCount');
    const chipAvg = document.getElementById('chipAvg');
    const chipTop = document.getElementById('chipTop');
    if (chipCount) chipCount.textContent = String(data.count || 0);
    if (chipAvg) chipAvg.textContent = `¥${fmtCompact(data.average || 0)}`;
    if (chipTop) chipTop.textContent = data.categories?.[0]?.name || '待揭晓';

    emptyActions?.classList.toggle('visible', !data.has_data && !data._isDemo);

    this.mascot.setMood(moodInfo.mood, moodInfo.speech);
  }

  renderKpis(data) {
    // 1. Average
    const avgEl = document.getElementById('kpiAvg');
    const avgHint = document.getElementById('kpiAvgHint');
    const fromAvg = this.state.prevAnimated.avg;
    const toAvg = Number(data.average) || 0;
    this.state.prevAnimated.avg = toAvg;
    this.animateNumber('kpiAvg', fromAvg, toAvg, (v) => {
      if (avgEl) avgEl.textContent = `¥${fmtMoney(v)}`;
    }, 560);
    if (avgHint) {
      avgHint.textContent = !data.has_data
        ? '把大额留给真正开心的事 ✨'
        : toAvg < 50
          ? '每笔都小小巧巧，超会过日子 🍀'
          : toAvg < 180
            ? '温柔舒服的日常花销节奏 🧋'
            : '单笔偏高，可能有大件好物入账 🎁';
    }

    // 2. Top Category
    const topCat = data.categories?.[0];
    const topEl = document.getElementById('kpiTopCat');
    const topHint = document.getElementById('kpiTopHint');
    const topBar = document.getElementById('kpiTopBar');
    if (topCat && data.total > 0) {
      const pct = (topCat.value / data.total) * 100;
      if (topEl) topEl.textContent = topCat.name;
      if (topHint) topHint.textContent = `¥${fmtMoney(topCat.value)} · 占比 ${pct.toFixed(1)}%`;
      if (topBar) topBar.style.width = `${Math.min(100, Math.max(8, pct)).toFixed(1)}%`;
    } else {
      if (topEl) topEl.textContent = '待揭晓';
      if (topHint) topHint.textContent = '等待分类数据落地';
      if (topBar) topBar.style.width = '0%';
    }

    // 3. Largest single purchase
    const lgEl = document.getElementById('kpiLargest');
    const lgHint = document.getElementById('kpiLargestHint');
    const fromLg = this.state.prevAnimated.largest;
    const toLg = Number(data.largest?.amount) || 0;
    this.state.prevAnimated.largest = toLg;
    this.animateNumber('kpiLargest', fromLg, toLg, (v) => {
      if (lgEl) lgEl.textContent = `¥${fmtMoney(v)}`;
    }, 620);
    if (lgHint) {
      lgHint.textContent = data.largest
        ? `${data.largest.item} · ${data.largest.date}`
        : '还没有大额消费记录';
    }

    // 4. Pending review items
    const revCount = Number(data.review_count) || 0;
    const revEl = document.getElementById('kpiReview');
    const revHint = document.getElementById('kpiReviewHint');
    if (revEl) revEl.textContent = `${revCount} 笔`;
    if (revHint) {
      revHint.textContent = revCount > 0
        ? '有转账/借款或退款等你确认 🔍'
        : '全部清清爽爽，零待办 ✨';
    }
  }

  renderCategorySection() {
    const data = this.state.data;
    if (!data) return;
    const kicker = document.getElementById('catKicker');
    if (kicker) {
      kicker.textContent = data.categories?.length
        ? `共 ${data.categories.length} 个分类 · 点击色块可筛选下方消费小票`
        : '只统计真实消费 · 分类占比一目了然';
    }
    renderCategoryViz(
      document.getElementById('categoryVizMount'),
      data.categories,
      data.total,
      {
        mode: this.state.catMode,
        selectedCategory: this.state.selectedCategory,
        onSelectCategory: (cat) => this.setSelectedCategory(cat),
        tooltip: this.tooltip,
      }
    );
  }

  renderDailySection() {
    const data = this.state.data;
    if (!data) return;
    renderDailyViz(
      document.getElementById('dailyVizMount'),
      data.daily,
      {
        mode: this.state.dailyMode,
        tooltip: this.tooltip,
      }
    );
  }

  renderReceiptSection() {
    const data = this.state.data;
    if (!data) return;
    const filterChip = document.getElementById('clearFilterBtn');
    const filterLabel = document.getElementById('filterChipLabel');
    if (filterChip && filterLabel) {
      filterChip.classList.toggle('visible', Boolean(this.state.selectedCategory));
      if (this.state.selectedCategory) {
        filterLabel.textContent = `🏷️ 仅看：${this.state.selectedCategory}`;
      }
    }
    renderReceiptList(
      document.getElementById('receiptListMount'),
      data.recent,
      data.categories,
      {
        selectedCategory: this.state.selectedCategory,
        searchQuery: this.state.searchQuery,
        totalCount: data.count || 0,
      }
    );
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new SpendDashboardApp();
});
