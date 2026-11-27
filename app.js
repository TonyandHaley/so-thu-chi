(() => {
  'use strict';

  /* ========================================================================
     Constants & Configuration
     ======================================================================== */
  const STORAGE_KEY = 'so_thu_chi_transactions';
  const PRIVACY_KEY = 'so_thu_chi_privacy';

  const WALLETS = {
    cash: { id: 'cash', label: 'Tiền mặt' },
    bank: { id: 'bank', label: 'Ngân hàng' },
    ewallet: { id: 'ewallet', label: 'Ví điện tử' }
  };

  const CATEGORIES = {
    expense: [
      'Ăn uống',
      'Di chuyển',
      'Mua sắm',
      'Hóa đơn',
      'Nhà cửa',
      'Sức khỏe',
      'Giải trí',
      'Khác'
    ],
    income: [
      'Lương',
      'Thưởng',
      'Kinh doanh',
      'Đầu tư',
      'Được tặng',
      'Khác'
    ]
  };

  const DEFAULT_NOTES = {
    expense: ['Ăn sáng', 'Cà phê', 'Ăn trưa', 'Đổ xăng', 'Siêu thị', 'Tiền điện'],
    income: ['Lương tháng', 'Thưởng', 'Bán hàng', 'Hoàn tiền']
  };

  const CHART_COLORS = [
    '#2563EB',
    '#10B981',
    '#F59E0B',
    '#EF4444',
    '#8B5CF6',
    '#EC4899',
    '#06B6D4',
    '#64748B',
    '#84CC16'
  ];

  const WEEKDAYS_VI = [
    'Chủ nhật',
    'Thứ 2',
    'Thứ 3',
    'Thứ 4',
    'Thứ 5',
    'Thứ 6',
    'Thứ 7'
  ];

  /* ========================================================================
     Application State
     ======================================================================== */
  const now = new Date();
  const state = {
    transactions: [],
    activeTab: 'ledger',
    selectedYear: now.getFullYear(),
    selectedMonth: now.getMonth() + 1, // 1..12
    walletFilter: 'all',               // all | cash | bank | ewallet
    typeFilter: 'all',                 // all | expense | income
    searchQuery: '',
    statsMode: 'expense',              // expense | income
    privacyHidden: false,
    // Form state
    editingId: null,
    formType: 'expense',
    formWallet: 'cash',
    formCategory: null,
    // Undo & PWA
    lastDeleted: null,
    deferredInstallPrompt: null
  };

  /* ========================================================================
     DOM References
     ======================================================================== */
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  const dom = {
    btnPrevMonth: $('#btn-prev-month'),
    btnCurrentMonth: $('#btn-current-month'),
    btnNextMonth: $('#btn-next-month'),
    offlineBanner: $('#offline-banner'),

    // Ledger summary
    monthNet: $('#month-net'),
    alltimeNet: $('#alltime-net'),
    monthIncome: $('#month-income'),
    monthExpense: $('#month-expense'),
    btnTogglePrivacy: $('#btn-toggle-privacy'),
    iconEyeOpen: $('#icon-eye-open'),
    iconEyeClosed: $('#icon-eye-closed'),

    // Quick add & filters
    btnQuickExpense: $('#btn-quick-expense'),
    btnQuickIncome: $('#btn-quick-income'),
    walletFilterStrip: $('#wallet-filter-strip'),
    searchInput: $('#search-input'),
    btnClearSearch: $('#btn-clear-search'),
    txListContainer: $('#tx-list-container'),

    // Analytics
    statsCount: $('#stats-count'),
    statsAvgDay: $('#stats-avg-day'),
    statsSavingsRate: $('#stats-savings-rate'),
    statsMonthSubtitle: $('#stats-month-subtitle'),
    statsModeExpense: $('#stats-mode-expense'),
    statsModeIncome: $('#stats-mode-income'),
    statsDonutContainer: $('#stats-donut-container'),
    statsDailyLabel: $('#stats-daily-label'),
    statsDailyContainer: $('#stats-daily-container'),
    statsWalletContainer: $('#stats-wallet-container'),

    // Wallets & Settings
    walletsSummaryList: $('#wallets-summary-list'),
    pwaCacheStatus: $('#pwa-cache-status'),
    btnInstallPwa: $('#btn-install-pwa'),
    storageCountBadge: $('#storage-count-badge'),
    btnExportJson: $('#btn-export-json'),
    btnExportCsv: $('#btn-export-csv'),
    btnImportJson: $('#btn-import-json'),
    importFileInput: $('#import-file-input'),
    btnSeedSample: $('#btn-seed-sample'),
    btnClearAll: $('#btn-clear-all'),

    // Navigation & FAB
    btnOpenAdd: $('#btn-open-add'),

    // Sheet Modal
    sheetBackdrop: $('#tx-sheet-backdrop'),
    sheetTitle: $('#sheet-title'),
    btnCloseSheet: $('#btn-close-sheet'),
    txForm: $('#tx-form'),
    txId: $('#tx-id'),
    typeExpenseBtn: $('#type-expense-btn'),
    typeIncomeBtn: $('#type-income-btn'),
    txAmount: $('#tx-amount'),
    quickAmountChips: $('#quick-amount-chips'),
    errorAmount: $('#error-amount'),
    txNote: $('#tx-note'),
    noteSuggestions: $('#note-suggestions'),
    errorNote: $('#error-note'),
    walletSelector: $('#wallet-selector'),
    categoryGrid: $('#category-grid'),
    txDate: $('#tx-date'),
    txTime: $('#tx-time'),
    btnDeleteTx: $('#btn-delete-tx'),
    btnSubmitTx: $('#btn-submit-tx'),

    // Confirm Dialog & Toast
    confirmDialog: $('#confirm-dialog'),
    dialogTitle: $('#dialog-title'),
    dialogDesc: $('#dialog-desc'),
    btnDialogCancel: $('#btn-dialog-cancel'),
    btnDialogConfirm: $('#btn-dialog-confirm'),
    toastContainer: $('#toast-container')
  };

  /* ========================================================================
     Utilities & Formatting
     ======================================================================== */
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function generateId() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function getTodayDateString() {
    const d = new Date();
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }

  function getCurrentTimeString() {
    const d = new Date();
    return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  }

  function formatNumberVi(amount) {
    return Math.round(Math.abs(Number(amount) || 0)).toLocaleString('vi-VN');
  }

  function formatVND(amount, options = {}) {
    const { showSign = false, maskable = true } = options;
    if (maskable && state.privacyHidden) {
      return '•••••• ₫';
    }
    const num = Math.round(Number(amount) || 0);
    const absStr = Math.abs(num).toLocaleString('vi-VN');
    if (num < 0) return `-${absStr} ₫`;
    if (showSign && num > 0) return `+${absStr} ₫`;
    return `${absStr} ₫`;
  }

  function formatCompactVND(amount) {
    if (state.privacyHidden) return '••••';
    const num = Math.abs(Number(amount) || 0);
    if (num >= 1_000_000_000) return `${(num / 1_000_000_000).toFixed(1).replace(/\.0$/, '')} tỷ`;
    if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, '')} tr`;
    if (num >= 1_000) return `${Math.round(num / 1_000)}k`;
    return `${num} ₫`;
  }

  function parseAmountDigits(str) {
    const digits = String(str || '').replace(/[^\d]/g, '');
    if (!digits) return 0;
    const val = parseInt(digits, 10);
    return Number.isFinite(val) ? val : 0;
  }

  function formatDateHeading(dateStr) {
    const todayStr = getTodayDateString();
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = `${yesterday.getFullYear()}-${pad2(yesterday.getMonth() + 1)}-${pad2(yesterday.getDate())}`;

    const [y, m, d] = dateStr.split('-').map(Number);
    const dateObj = new Date(y, m - 1, d);
    const dm = `${pad2(d)}/${pad2(m)}`;

    if (dateStr === todayStr) return `Hôm nay, ${dm}`;
    if (dateStr === yesterdayStr) return `Hôm qua, ${dm}`;
    return `${WEEKDAYS_VI[dateObj.getDay()]}, ${dm}/${y}`;
  }

  function getMonthKey(year, month) {
    return `${year}-${pad2(month)}`;
  }

  function getDaysInMonth(year, month) {
    return new Date(year, month, 0).getDate();
  }

  function normalizeStringForSearch(str) {
    return String(str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd');
  }

  /* ========================================================================
     Storage Layer (Strict Schema Compliance: so_thu_chi_transactions)
     ======================================================================== */
  function sanitizeTransaction(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const type = raw.type === 'income' ? 'income' : 'expense';
    const amount = Math.round(Number(raw.amount));
    const note = typeof raw.note === 'string' ? raw.note.trim() : '';
    if (!Number.isFinite(amount) || amount <= 0 || !note) return null;

    const wallet = WALLETS[raw.wallet] ? raw.wallet : 'cash';
    const category =
      typeof raw.category === 'string' && raw.category.trim().length > 0
        ? raw.category.trim()
        : null;

    const dateValid = typeof raw.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.date);
    const timeValid = typeof raw.time === 'string' && /^\d{2}:\d{2}$/.test(raw.time);

    return {
      id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : generateId(),
      type,
      amount,
      note,
      wallet,
      category,
      date: dateValid ? raw.date : getTodayDateString(),
      time: timeValid ? raw.time : getCurrentTimeString()
    };
  }

  function loadTransactions() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.map(sanitizeTransaction).filter(Boolean);
    } catch (err) {
      console.error('Lỗi đọc dữ liệu localStorage:', err);
      return [];
    }
  }

  function saveTransactions() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.transactions));
    } catch (err) {
      console.error('Lỗi lưu dữ liệu localStorage:', err);
      showToast('Không thể lưu dữ liệu (bộ nhớ trình duyệt đầy).');
    }
  }

  function sortTransactionsDesc(list) {
    return [...list].sort((a, b) => {
      const cmpDate = b.date.localeCompare(a.date);
      if (cmpDate !== 0) return cmpDate;
      const cmpTime = b.time.localeCompare(a.time);
      if (cmpTime !== 0) return cmpTime;
      return String(b.id).localeCompare(String(a.id));
    });
  }

  /* ========================================================================
     SVG Icons Helper
     ======================================================================== */
  function getWalletSvg(walletId, size = 18) {
    if (walletId === 'bank') {
      return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18"/><path d="M3 10h18"/><path d="M5 6l7-3 7 3"/><path d="M4 10v11"/><path d="M20 10v11"/><path d="M8 14v3"/><path d="M12 14v3"/><path d="M16 14v3"/></svg>`;
    }
    if (walletId === 'ewallet') {
      return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="2" width="14" height="20" rx="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>`;
    }
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/></svg>`;
  }

  function getTxDirectionSvg(type) {
    if (type === 'income') {
      return `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>`;
    }
    return `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/></svg>`;
  }

  /* ========================================================================
     Computed Data Selectors
     ======================================================================== */
  function getMonthTransactions() {
    const prefix = getMonthKey(state.selectedYear, state.selectedMonth);
    return state.transactions.filter((tx) => tx.date.startsWith(prefix));
  }

  function getFilteredLedgerTransactions() {
    const monthList = getMonthTransactions();
    const q = normalizeStringForSearch(state.searchQuery.trim());

    return sortTransactionsDesc(
      monthList.filter((tx) => {
        if (state.walletFilter !== 'all' && tx.wallet !== state.walletFilter) return false;
        if (state.typeFilter !== 'all' && tx.type !== state.typeFilter) return false;
        if (q) {
          const hay = normalizeStringForSearch(
            `${tx.note} ${tx.category || ''} ${WALLETS[tx.wallet]?.label || ''}`
          );
          if (!hay.includes(q)) return false;
        }
        return true;
      })
    );
  }

  function computeTotals(list) {
    let income = 0;
    let expense = 0;
    for (const tx of list) {
      if (tx.type === 'income') income += tx.amount;
      else expense += tx.amount;
    }
    return { income, expense, net: income - expense };
  }

  /* ========================================================================
     Rendering: Header & Main Views
     ======================================================================== */
  function renderHeader() {
    dom.btnCurrentMonth.textContent = `Th${pad2(state.selectedMonth)} / ${state.selectedYear}`;
    dom.iconEyeOpen.hidden = state.privacyHidden;
    dom.iconEyeClosed.hidden = !state.privacyHidden;
  }

  function renderLedger() {
    const monthTxs = getMonthTransactions();
    const scopedMonthTxs =
      state.walletFilter === 'all'
        ? monthTxs
        : monthTxs.filter((tx) => tx.wallet === state.walletFilter);

    const monthTotals = computeTotals(scopedMonthTxs);
    const alltimeScope =
      state.walletFilter === 'all'
        ? state.transactions
        : state.transactions.filter((tx) => tx.wallet === state.walletFilter);
    const alltimeTotals = computeTotals(alltimeScope);

    dom.monthNet.textContent = formatVND(monthTotals.net, { showSign: monthTotals.net > 0 });
    dom.monthNet.classList.toggle('negative', !state.privacyHidden && monthTotals.net < 0);
    dom.alltimeNet.textContent = formatVND(alltimeTotals.net);
    dom.monthIncome.textContent = state.privacyHidden
      ? '•••••• ₫'
      : `+${formatNumberVi(monthTotals.income)} ₫`;
    dom.monthExpense.textContent = state.privacyHidden
      ? '•••••• ₫'
      : `-${formatNumberVi(monthTotals.expense)} ₫`;

    // Update wallet filter chips active state
    $$('#wallet-filter-strip .filter-chip').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.wallet === state.walletFilter);
    });

    // Update type toggle active state
    $$('.type-toggle-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.type === state.typeFilter);
    });

    dom.btnClearSearch.hidden = !state.searchQuery;

    // Render grouped transactions
    const filtered = getFilteredLedgerTransactions();
    if (filtered.length === 0) {
      const hasAnyData = state.transactions.length > 0;
      const hasFilters =
        state.walletFilter !== 'all' ||
        state.typeFilter !== 'all' ||
        state.searchQuery.trim().length > 0;

      if (!hasAnyData) {
        dom.txListContainer.innerHTML = `
          <div class="empty-state">
            <div class="empty-icon" aria-hidden="true">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/>
                <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>
                <line x1="9" y1="9" x2="15" y2="9"/>
                <line x1="9" y1="13" x2="13" y2="13"/>
              </svg>
            </div>
            <h2 class="empty-title">Sổ thu chi đang trống</h2>
            <p class="empty-desc">Bắt đầu ghi lại khoản chi hoặc thu đầu tiên chỉ trong vài giây. Mọi dữ liệu lưu trực tiếp trên máy và dùng được cả khi ngoại tuyến.</p>
            <div class="empty-actions">
              <button id="btn-empty-add" class="btn btn-primary btn-full" type="button">Ghi giao dịch đầu tiên</button>
              <button id="btn-empty-sample" class="btn btn-secondary btn-full" type="button">Tạo dữ liệu mẫu</button>
            </div>
          </div>
        `;
        $('#btn-empty-add')?.addEventListener('click', () => openSheet({ type: 'expense' }));
        $('#btn-empty-sample')?.addEventListener('click', seedSampleData);
      } else {
        dom.txListContainer.innerHTML = `
          <div class="empty-state">
            <div class="empty-icon" aria-hidden="true">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="11" cy="11" r="8"/>
                <line x1="21" y1="21" x2="16.65" y2="16.65"/>
              </svg>
            </div>
            <h2 class="empty-title">Không có giao dịch phù hợp</h2>
            <p class="empty-desc">${
              hasFilters
                ? 'Thử xóa bộ lọc hoặc từ khóa tìm kiếm để xem các giao dịch khác.'
                : `Chưa có khoản thu chi nào trong tháng ${pad2(state.selectedMonth)}/${state.selectedYear}.`
            }</p>
            <div class="empty-actions">
              ${
                hasFilters
                  ? '<button id="btn-reset-filters" class="btn btn-secondary btn-full" type="button">Xóa bộ lọc</button>'
                  : '<button id="btn-month-add" class="btn btn-primary btn-full" type="button">Thêm giao dịch tháng này</button>'
              }
            </div>
          </div>
        `;
        $('#btn-reset-filters')?.addEventListener('click', () => {
          state.walletFilter = 'all';
          state.typeFilter = 'all';
          state.searchQuery = '';
          dom.searchInput.value = '';
          renderAll();
        });
        $('#btn-month-add')?.addEventListener('click', () => openSheet({ type: 'expense' }));
      }
      return;
    }

    // Group by date
    const groups = new Map();
    for (const tx of filtered) {
      if (!groups.has(tx.date)) groups.set(tx.date, []);
      groups.get(tx.date).push(tx);
    }

    const htmlParts = [];
    for (const [dateStr, items] of groups.entries()) {
      const dayTotals = computeTotals(items);
      const netClass = dayTotals.net > 0 ? 'pos' : dayTotals.net < 0 ? 'neg' : '';
      const netText = formatVND(dayTotals.net, { showSign: dayTotals.net > 0 });

      const rowsHtml = items
        .map((tx) => {
          const walletLabel = WALLETS[tx.wallet]?.label || 'Tiền mặt';
          const amountText = state.privacyHidden
            ? '•••••• ₫'
            : `${tx.type === 'income' ? '+' : '-'}${formatNumberVi(tx.amount)} ₫`;
          const catPill = tx.category
            ? `<span class="meta-pill cat">${escapeHtml(tx.category)}</span>`
            : '';

          return `
            <button class="tx-item" type="button" data-tx-id="${escapeHtml(tx.id)}">
              <div class="tx-avatar ${tx.type}" aria-hidden="true">
                ${getTxDirectionSvg(tx.type)}
              </div>
              <div class="tx-info">
                <div class="tx-note">${escapeHtml(tx.note)}</div>
                <div class="tx-meta">
                  <span class="tabular">${escapeHtml(tx.time)}</span>
                  <span class="meta-pill">${escapeHtml(walletLabel)}</span>
                  ${catPill}
                </div>
              </div>
              <div class="tx-amount ${tx.type} tabular">${amountText}</div>
            </button>
          `;
        })
        .join('');

      htmlParts.push(`
        <div class="tx-group">
          <div class="tx-group-header">
            <span class="tx-group-date">${escapeHtml(formatDateHeading(dateStr))}</span>
            <span class="tx-group-net ${netClass} tabular">${netText}</span>
          </div>
          <div class="tx-list-card">${rowsHtml}</div>
        </div>
      `);
    }

    dom.txListContainer.innerHTML = htmlParts.join('');
  }

  /* ========================================================================
     Rendering: Analytics Tab
     ======================================================================== */
  function renderStats() {
    const monthTxs = getMonthTransactions();
    const totals = computeTotals(monthTxs);
    const daysInMonth = getDaysInMonth(state.selectedYear, state.selectedMonth);

    // Determine denominator for average daily spend
    const isCurrentMonth =
      state.selectedYear === now.getFullYear() &&
      state.selectedMonth === now.getMonth() + 1;
    const elapsedDays = isCurrentMonth ? Math.max(1, now.getDate()) : daysInMonth;
    const avgDailyExpense = Math.round(totals.expense / elapsedDays);

    let savingsRate = 0;
    if (totals.income > 0) {
      savingsRate = Math.round(((totals.income - totals.expense) / totals.income) * 100);
    }

    dom.statsCount.textContent = String(monthTxs.length);
    dom.statsAvgDay.textContent = formatCompactVND(avgDailyExpense);
    dom.statsSavingsRate.textContent = state.privacyHidden ? '••%' : `${savingsRate}%`;
    dom.statsSavingsRate.classList.toggle('expense', savingsRate < 0);
    dom.statsSavingsRate.classList.toggle('income', savingsRate >= 0);
    dom.statsMonthSubtitle.textContent = `Th${pad2(state.selectedMonth)}/${state.selectedYear}`;

    dom.statsModeExpense.classList.toggle('active', state.statsMode === 'expense');
    dom.statsModeIncome.classList.toggle('active', state.statsMode === 'income');
    dom.statsDailyLabel.textContent = state.statsMode === 'expense' ? 'Chi tiêu' : 'Thu nhập';

    const modeTxs = monthTxs.filter((tx) => tx.type === state.statsMode);
    const modeTotal = modeTxs.reduce((sum, tx) => sum + tx.amount, 0);

    // 1. Donut Chart by Category (including null -> "Chưa phân loại")
    if (modeTxs.length === 0 || modeTotal === 0) {
      dom.statsDonutContainer.innerHTML = `
        <div style="text-align:center; padding: 20px 8px; color: var(--text-secondary); font-size: 0.85rem;">
          Chưa có dữ liệu ${state.statsMode === 'expense' ? 'chi tiêu' : 'thu nhập'} trong tháng ${pad2(state.selectedMonth)}/${state.selectedYear}.
        </div>
      `;
    } else {
      const catMap = new Map();
      for (const tx of modeTxs) {
        const key = tx.category || 'Chưa phân loại';
        const cur = catMap.get(key) || { name: key, amount: 0, count: 0 };
        cur.amount += tx.amount;
        cur.count += 1;
        catMap.set(key, cur);
      }
      const slices = Array.from(catMap.values()).sort((a, b) => b.amount - a.amount);

      const radius = 68;
      const circumference = 2 * Math.PI * radius;
      let cumulativePct = 0;

      const svgCircles = slices
        .map((slice, idx) => {
          const color =
            slice.name === 'Chưa phân loại'
              ? '#94A3B8'
              : CHART_COLORS[idx % CHART_COLORS.length];
          const pct = slice.amount / modeTotal;
          const dashLen = pct * circumference;
          const dashOffset = -cumulativePct * circumference;
          cumulativePct += pct;
          return `<circle cx="92" cy="92" r="${radius}" fill="none" stroke="${color}" stroke-width="20" stroke-dasharray="${dashLen.toFixed(2)} ${circumference.toFixed(2)}" stroke-dashoffset="${dashOffset.toFixed(2)}"/>`;
        })
        .join('');

      const breakdownHtml = slices
        .map((slice, idx) => {
          const color =
            slice.name === 'Chưa phân loại'
              ? '#94A3B8'
              : CHART_COLORS[idx % CHART_COLORS.length];
          const pctVal = (slice.amount / modeTotal) * 100;
          const pctStr = pctVal >= 10 ? `${Math.round(pctVal)}%` : `${pctVal.toFixed(1)}%`;

          return `
            <div class="cat-row">
              <div class="cat-row-top">
                <div class="cat-name-wrap">
                  <span class="cat-dot" style="background:${color}"></span>
                  <span class="cat-name">${escapeHtml(slice.name)}</span>
                  <span class="cat-count tabular">(${slice.count})</span>
                </div>
                <div class="cat-nums">
                  <span class="cat-amount tabular">${formatVND(slice.amount)}</span>
                  <span class="cat-pct tabular">${pctStr}</span>
                </div>
              </div>
              <div class="cat-bar-track">
                <div class="cat-bar-fill" style="width:${Math.max(2, pctVal).toFixed(1)}%; background:${color}"></div>
              </div>
            </div>
          `;
        })
        .join('');

      dom.statsDonutContainer.innerHTML = `
        <div class="donut-svg-box">
          <svg class="donut-svg" viewBox="0 0 184 184" aria-hidden="true">
            <circle cx="92" cy="92" r="${radius}" fill="none" stroke="#F1F5F9" stroke-width="20"/>
            ${svgCircles}
          </svg>
          <div class="donut-center">
            <span class="donut-center-label">${state.statsMode === 'expense' ? 'Tổng chi' : 'Tổng thu'}</span>
            <span class="donut-center-value tabular">${formatCompactVND(modeTotal)}</span>
          </div>
        </div>
        <div class="cat-breakdown">${breakdownHtml}</div>
      `;
    }

    // 2. Daily Bar Chart
    const dailyTotals = new Array(daysInMonth).fill(0);
    for (const tx of modeTxs) {
      const dayNum = parseInt(tx.date.slice(8, 10), 10);
      if (dayNum >= 1 && dayNum <= daysInMonth) {
        dailyTotals[dayNum - 1] += tx.amount;
      }
    }
    const maxDaily = Math.max(...dailyTotals, 0);
    const peakDayIdx = maxDaily > 0 ? dailyTotals.indexOf(maxDaily) : -1;

    const barsHtml = dailyTotals
      .map((val, idx) => {
        const heightPct = maxDaily > 0 ? Math.max(val > 0 ? 6 : 2, Math.round((val / maxDaily) * 100)) : 2;
        const isPeak = idx === peakDayIdx && maxDaily > 0;
        const cls = [
          'daily-bar',
          state.statsMode,
          val > 0 ? 'has-val' : '',
          isPeak ? 'peak' : ''
        ]
          .filter(Boolean)
          .join(' ');
        const title = `Ngày ${idx + 1}/${state.selectedMonth}: ${formatVND(val)}`;
        return `<div class="daily-bar-col" title="${escapeHtml(title)}"><div class="${cls}" style="height:${heightPct}%"></div></div>`;
      })
      .join('');

    const midDay = Math.ceil(daysInMonth / 2);
    dom.statsDailyContainer.innerHTML = `
      <div class="daily-bars">${barsHtml}</div>
      <div class="daily-axis tabular">
        <span>01/${pad2(state.selectedMonth)}</span>
        <span>${pad2(midDay)}/${pad2(state.selectedMonth)}</span>
        <span>${pad2(daysInMonth)}/${pad2(state.selectedMonth)}</span>
      </div>
      <div class="daily-insight">
        <span>Cao nhất: <strong class="tabular">${peakDayIdx >= 0 ? `Ngày ${pad2(peakDayIdx + 1)} (${formatCompactVND(maxDaily)})` : '—'}</strong></span>
        <span>Tổng tháng: <strong class="tabular">${formatCompactVND(modeTotal)}</strong></span>
      </div>
    `;

    // 3. Monthly Wallet Breakdown
    const walletCards = Object.values(WALLETS)
      .map((w) => {
        const wTxs = monthTxs.filter((tx) => tx.wallet === w.id);
        const t = computeTotals(wTxs);
        const balCls = t.net > 0 ? 'pos' : t.net < 0 ? 'neg' : '';
        return `
          <div class="wallet-card">
            <div class="wallet-left">
              <div class="wallet-icon">${getWalletSvg(w.id)}</div>
              <div>
                <div class="wallet-name">${w.label}</div>
                <div class="wallet-sub tabular">Thu ${formatCompactVND(t.income)} • Chi ${formatCompactVND(t.expense)}</div>
              </div>
            </div>
            <div class="wallet-balance ${balCls} tabular">${formatVND(t.net, { showSign: t.net > 0 })}</div>
          </div>
        `;
      })
      .join('');

    dom.statsWalletContainer.innerHTML = walletCards;
  }

  /* ========================================================================
     Rendering: Wallets & Settings Tab
     ======================================================================== */
  function renderWalletsTab() {
    const allTotals = computeTotals(state.transactions);
    const walletRows = Object.values(WALLETS)
      .map((w) => {
        const list = state.transactions.filter((tx) => tx.wallet === w.id);
        const t = computeTotals(list);
        const cls = t.net < 0 ? 'neg' : '';
        return `
          <div class="wallet-card">
            <div class="wallet-left">
              <div class="wallet-icon">${getWalletSvg(w.id)}</div>
              <div>
                <div class="wallet-name">${w.label}</div>
                <div class="wallet-sub tabular">${list.length} giao dịch</div>
              </div>
            </div>
            <div class="wallet-balance ${cls} tabular">${formatVND(t.net)}</div>
          </div>
        `;
      })
      .join('');

    dom.walletsSummaryList.innerHTML = `
      ${walletRows}
      <div class="wallet-card" style="background: var(--primary-soft); border-color: #BFDBFE;">
        <div class="wallet-left">
          <div class="wallet-icon" style="background: var(--primary); color: #FFFFFF;">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="12" y1="1" x2="12" y2="23"/>
              <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>
            </svg>
          </div>
          <div>
            <div class="wallet-name" style="color: var(--primary);">Tổng tất cả các ví</div>
            <div class="wallet-sub tabular">${state.transactions.length} giao dịch ghi nhận</div>
          </div>
        </div>
        <div class="wallet-balance ${allTotals.net < 0 ? 'neg' : ''} tabular" style="color: ${allTotals.net < 0 ? 'var(--expense)' : 'var(--primary)'};">${formatVND(allTotals.net)}</div>
      </div>
    `;

    dom.storageCountBadge.textContent = `${state.transactions.length} giao dịch`;
  }

  function renderAll() {
    renderHeader();
    renderLedger();
    renderStats();
    renderWalletsTab();
  }

  /* ========================================================================
     Bottom Sheet Modal (Add / Edit Transaction)
     ======================================================================== */
  function renderQuickAmountChips() {
    const rawDigits = parseAmountDigits(dom.txAmount.value);
    let suggestions = [];

    if (rawDigits === 0) {
      suggestions = [20000, 50000, 100000, 200000, 500000];
    } else if (rawDigits < 1000) {
      suggestions = [rawDigits * 1000, rawDigits * 10000, rawDigits * 100000, rawDigits * 1000000];
    } else if (rawDigits < 100000) {
      suggestions = [rawDigits * 1000, rawDigits * 10000];
    } else {
      suggestions = [];
    }

    dom.quickAmountChips.innerHTML = suggestions
      .filter((v) => v <= 999_000_000_000)
      .map(
        (val) =>
          `<button class="quick-amt-chip tabular" type="button" data-amt="${val}">${formatNumberVi(val)} ₫</button>`
      )
      .join('');
  }

  function renderNoteSuggestions() {
    // Combine recent distinct notes of the active type + defaults
    const recent = [];
    const seen = new Set();
    for (const tx of sortTransactionsDesc(state.transactions)) {
      if (tx.type !== state.formType) continue;
      const key = tx.note.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        recent.push(tx.note);
        if (recent.length >= 4) break;
      }
    }
    for (const def of DEFAULT_NOTES[state.formType]) {
      if (recent.length >= 6) break;
      if (!seen.has(def.toLowerCase())) {
        seen.add(def.toLowerCase());
        recent.push(def);
      }
    }

    dom.noteSuggestions.innerHTML = recent
      .map(
        (note) =>
          `<button class="quick-amt-chip" type="button" data-note="${escapeHtml(note)}" style="background:#F1F5F9; color: var(--text-secondary);">${escapeHtml(note)}</button>`
      )
      .join('');
  }

  function renderCategoryChips() {
    const list = CATEGORIES[state.formType] || [];
    dom.categoryGrid.innerHTML = list
      .map(
        (cat) =>
          `<button class="cat-chip ${state.formCategory === cat ? 'active' : ''}" type="button" data-cat="${escapeHtml(cat)}">${escapeHtml(cat)}</button>`
      )
      .join('');
  }

  function syncFormModeUI() {
    const isExpense = state.formType === 'expense';
    dom.typeExpenseBtn.classList.toggle('active', isExpense);
    dom.typeIncomeBtn.classList.toggle('active', !isExpense);

    dom.txAmount.classList.toggle('expense-mode', isExpense);
    dom.txAmount.classList.toggle('income-mode', !isExpense);

    dom.btnSubmitTx.classList.toggle('btn-expense', isExpense);
    dom.btnSubmitTx.classList.toggle('btn-income', !isExpense);

    if (state.editingId) {
      dom.btnSubmitTx.textContent = 'Cập nhật giao dịch';
    } else {
      dom.btnSubmitTx.textContent = isExpense ? 'Lưu khoản chi' : 'Lưu khoản thu';
    }

    // If current selected category isn't in the switched type's list (and not a custom imported one), keep or reset cleanly
    if (state.formCategory && !CATEGORIES[state.formType].includes(state.formCategory)) {
      state.formCategory = null;
    }

    renderCategoryChips();
    renderNoteSuggestions();
  }

  function syncWalletSelectorUI() {
    $$('#wallet-selector .wallet-opt').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.walletVal === state.formWallet);
    });
  }

  function clearFormErrors() {
    dom.errorAmount.textContent = '';
    dom.errorNote.textContent = '';
    dom.txAmount.classList.remove('error');
    dom.txNote.classList.remove('error');
  }

  function openSheet({ type = 'expense', transaction = null } = {}) {
    clearFormErrors();

    if (transaction) {
      state.editingId = transaction.id;
      state.formType = transaction.type;
      state.formWallet = transaction.wallet || 'cash';
      state.formCategory = transaction.category || null;

      dom.sheetTitle.textContent = 'Chi tiết & Chỉnh sửa';
      dom.txId.value = transaction.id;
      dom.txAmount.value = formatNumberVi(transaction.amount);
      dom.txNote.value = transaction.note;
      dom.txDate.value = transaction.date;
      dom.txTime.value = transaction.time;
      dom.btnDeleteTx.hidden = false;
    } else {
      state.editingId = null;
      state.formType = type;
      state.formWallet = state.walletFilter !== 'all' ? state.walletFilter : 'cash';
      state.formCategory = null;

      dom.sheetTitle.textContent = 'Ghi giao dịch mới';
      dom.txId.value = '';
      dom.txAmount.value = '';
      dom.txNote.value = '';

      // Default date to today if viewing current month, otherwise 1st of selected month
      const isCurrentMonth =
        state.selectedYear === now.getFullYear() &&
        state.selectedMonth === now.getMonth() + 1;
      dom.txDate.value = isCurrentMonth
        ? getTodayDateString()
        : `${state.selectedYear}-${pad2(state.selectedMonth)}-01`;
      dom.txTime.value = getCurrentTimeString();
      dom.btnDeleteTx.hidden = true;
    }

    syncFormModeUI();
    syncWalletSelectorUI();
    renderQuickAmountChips();

    dom.sheetBackdrop.classList.add('open');
    dom.sheetBackdrop.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';

    if (!transaction) {
      setTimeout(() => dom.txAmount.focus(), 220);
    }
  }

  function closeSheet() {
    dom.sheetBackdrop.classList.remove('open');
    dom.sheetBackdrop.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  function handleFormSubmit(e) {
    e.preventDefault();
    clearFormErrors();

    const amount = parseAmountDigits(dom.txAmount.value);
    const note = dom.txNote.value.trim();
    const date = dom.txDate.value || getTodayDateString();
    const time = dom.txTime.value || getCurrentTimeString();

    let hasError = false;
    if (!amount || amount <= 0) {
      dom.errorAmount.textContent = 'Vui lòng nhập số tiền lớn hơn 0 đ.';
      dom.txAmount.classList.add('error');
      hasError = true;
    }
    if (!note) {
      dom.errorNote.textContent = 'Vui lòng nhập nội dung / ghi chú giao dịch.';
      dom.txNote.classList.add('error');
      hasError = true;
    }
    if (hasError) {
      if (!amount || amount <= 0) dom.txAmount.focus();
      else dom.txNote.focus();
      return;
    }

    const txRecord = {
      id: state.editingId || generateId(),
      type: state.formType,
      amount,
      note,
      wallet: state.formWallet || 'cash',
      category: state.formCategory || null,
      date,
      time
    };

    if (state.editingId) {
      const idx = state.transactions.findIndex((t) => t.id === state.editingId);
      if (idx !== -1) state.transactions[idx] = txRecord;
      showToast('Đã cập nhật giao dịch');
    } else {
      state.transactions.push(txRecord);
      showToast(txRecord.type === 'expense' ? 'Đã lưu khoản chi' : 'Đã lưu khoản thu');
    }

    // Jump month view to transaction's month if different
    const [txY, txM] = txRecord.date.split('-').map(Number);
    if (txY && txM) {
      state.selectedYear = txY;
      state.selectedMonth = txM;
    }

    saveTransactions();
    closeSheet();
    renderAll();
  }

  function handleDeleteCurrentTx() {
    if (!state.editingId) return;
    const idx = state.transactions.findIndex((t) => t.id === state.editingId);
    if (idx === -1) return;

    const [removed] = state.transactions.splice(idx, 1);
    state.lastDeleted = removed;
    saveTransactions();
    closeSheet();
    renderAll();

    showToast(`Đã xóa "${removed.note}"`, {
      undoCallback: () => {
        if (!state.lastDeleted) return;
        state.transactions.push(state.lastDeleted);
        state.lastDeleted = null;
        saveTransactions();
        renderAll();
        showToast('Đã khôi phục giao dịch');
      }
    });
  }

  /* ========================================================================
     Backup, Restore, Sample Data & Confirm Dialog
     ======================================================================== */
  function downloadFile(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportJson() {
    const dateStamp = getTodayDateString();
    const json = JSON.stringify(state.transactions, null, 2);
    downloadFile(json, `so-thu-chi-${dateStamp}.json`, 'application/json');
    showToast(`Đã sao lưu ${state.transactions.length} giao dịch (JSON)`);
  }

  function exportCsv() {
    const dateStamp = getTodayDateString();
    const headers = ['ID', 'Ngày', 'Giờ', 'Loại', 'Số tiền (VNĐ)', 'Ghi chú', 'Ví', 'Danh mục'];
    const csvEscape = (val) => {
      const s = String(val ?? '');
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };

    const rows = sortTransactionsDesc(state.transactions).map((tx) => [
      tx.id,
      tx.date,
      tx.time,
      tx.type === 'income' ? 'Thu' : 'Chi',
      tx.amount,
      tx.note,
      WALLETS[tx.wallet]?.label || tx.wallet,
      tx.category || ''
    ]);

    // UTF-8 BOM for flawless Vietnamese rendering in Excel
    const csvContent =
      '\uFEFF' + [headers, ...rows].map((row) => row.map(csvEscape).join(',')).join('\n');

    downloadFile(csvContent, `so-thu-chi-${dateStamp}.csv`, 'text/csv;charset=utf-8;');
    showToast(`Đã xuất ${state.transactions.length} giao dịch (CSV)`);
  }

  function handleImportFile(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        const list = Array.isArray(parsed) ? parsed : parsed?.transactions;
        if (!Array.isArray(list)) {
          showToast('Tệp JSON không đúng định dạng Sổ Thu Chi.');
          return;
        }
        const validItems = list.map(sanitizeTransaction).filter(Boolean);
        if (validItems.length === 0) {
          showToast('Không tìm thấy giao dịch hợp lệ trong tệp.');
          return;
        }

        const existingIds = new Set(state.transactions.map((t) => t.id));
        let added = 0;
        for (const item of validItems) {
          if (!existingIds.has(item.id)) {
            state.transactions.push(item);
            existingIds.add(item.id);
            added++;
          }
        }
        saveTransactions();
        renderAll();
        showToast(`Đã nhập ${added} giao dịch mới (bỏ qua ${validItems.length - added} trùng lặp)`);
      } catch (err) {
        console.error(err);
        showToast('Không thể đọc tệp JSON. Vui lòng kiểm tra lại.');
      }
    };
    reader.readAsText(file);
  }

  function seedSampleData() {
    const y = state.selectedYear;
    const m = state.selectedMonth;
    const maxDay = Math.min(
      getDaysInMonth(y, m),
      y === now.getFullYear() && m === now.getMonth() + 1 ? now.getDate() : 25
    );
    const day = (offset) => `${y}-${pad2(m)}-${pad2(Math.max(1, maxDay - offset))}`;

    const samples = [
      {
        id: generateId(),
        type: 'income',
        amount: 18500000,
        note: 'Lương tháng ' + m,
        wallet: 'bank',
        category: 'Lương',
        date: day(Math.min(maxDay - 1, 10)),
        time: '09:05'
      },
      {
        id: generateId(),
        type: 'expense',
        amount: 4500000,
        note: 'Tiền thuê phòng + gửi xe',
        wallet: 'bank',
        category: 'Nhà cửa',
        date: day(Math.min(maxDay - 1, 9)),
        time: '10:30'
      },
      {
        id: generateId(),
        type: 'expense',
        amount: 55000,
        note: 'Phở bò tái nạm + trà đá',
        wallet: 'cash',
        category: 'Ăn uống',
        date: day(0),
        time: '07:45'
      },
      {
        id: generateId(),
        type: 'expense',
        amount: 39000,
        note: 'Cà phê muối Highland',
        wallet: 'ewallet',
        category: 'Ăn uống',
        date: day(0),
        time: '09:20'
      },
      {
        id: generateId(),
        type: 'expense',
        amount: 120000,
        note: 'Đổ xăng đầy bình',
        wallet: 'cash',
        category: 'Di chuyển',
        date: day(1),
        time: '17:50'
      },
      {
        id: generateId(),
        type: 'expense',
        amount: 485000,
        note: 'Đi siêu thị mua thực phẩm tuần',
        wallet: 'ewallet',
        category: 'Mua sắm',
        date: day(2),
        time: '18:15'
      },
      {
        id: generateId(),
        type: 'expense',
        amount: 640000,
        note: 'Tiền điện nước & internet',
        wallet: 'bank',
        category: 'Hóa đơn',
        date: day(4),
        time: '20:10'
      },
      {
        id: generateId(),
        type: 'expense',
        amount: 85000,
        note: 'Mua sách cũ gần nhà',
        wallet: 'cash',
        category: null, // Demonstrates optional null category
        date: day(3),
        time: '14:30'
      },
      {
        id: generateId(),
        type: 'income',
        amount: 1200000,
        note: 'Hoàn tiền & làm thêm cuối tuần',
        wallet: 'ewallet',
        category: 'Thưởng',
        date: day(1),
        time: '19:40'
      }
    ];

    state.transactions.push(...samples);
    saveTransactions();
    renderAll();
    showToast(`Đã thêm ${samples.length} giao dịch mẫu cho Th${pad2(m)}/${y}`);
  }

  /* ========================================================================
     Confirm Dialog & Toast Notifications
     ======================================================================== */
  let pendingConfirmAction = null;

  function openConfirmDialog({ title, desc, confirmLabel = 'Xác nhận', onConfirm }) {
    dom.dialogTitle.textContent = title;
    dom.dialogDesc.textContent = desc;
    dom.btnDialogConfirm.textContent = confirmLabel;
    pendingConfirmAction = onConfirm;
    dom.confirmDialog.classList.add('open');
    dom.confirmDialog.setAttribute('aria-hidden', 'false');
  }

  function closeConfirmDialog() {
    dom.confirmDialog.classList.remove('open');
    dom.confirmDialog.setAttribute('aria-hidden', 'true');
    pendingConfirmAction = null;
  }

  function showToast(message, { undoCallback = null, duration = 4000 } = {}) {
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = `<span>${escapeHtml(message)}</span>`;

    if (typeof undoCallback === 'function') {
      const undoBtn = document.createElement('button');
      undoBtn.type = 'button';
      undoBtn.className = 'toast-undo';
      undoBtn.textContent = 'Hoàn tác';
      undoBtn.addEventListener('click', () => {
        undoCallback();
        toast.remove();
      });
      toast.appendChild(undoBtn);
      duration = 5500;
    }

    dom.toastContainer.innerHTML = '';
    dom.toastContainer.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transition = 'opacity 0.2s ease';
      setTimeout(() => toast.remove(), 220);
    }, duration);
  }

  /* ========================================================================
     Tab Switching & Month Navigation
     ======================================================================== */
  function switchTab(tabName) {
    state.activeTab = tabName;
    $$('.tab-panel').forEach((panel) => {
      panel.classList.toggle('active', panel.id === `tab-${tabName}`);
    });
    $$('.bottom-nav .nav-item').forEach((btn) => {
      const active = btn.dataset.tab === tabName;
      btn.classList.toggle('active', active);
      if (active) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function shiftMonth(delta) {
    let m = state.selectedMonth + delta;
    let y = state.selectedYear;
    if (m < 1) {
      m = 12;
      y -= 1;
    } else if (m > 12) {
      m = 1;
      y += 1;
    }
    state.selectedYear = y;
    state.selectedMonth = m;
    renderAll();
  }

  /* ========================================================================
     PWA Registration, Install Prompt & Offline Status
     ======================================================================== */
  function initPWA() {
    const updateOnlineStatus = () => {
      const offline = !navigator.onLine;
      dom.offlineBanner.hidden = !offline;
      if (dom.pwaCacheStatus) {
        dom.pwaCacheStatus.textContent = offline ? 'Đang chạy ngoại tuyến' : 'Ngoại tuyến sẵn sàng';
      }
    };

    window.addEventListener('online', () => {
      updateOnlineStatus();
      showToast('Đã kết nối mạng trở lại');
    });
    window.addEventListener('offline', updateOnlineStatus);
    updateOnlineStatus();

    // Capture native install prompt (Chrome / Edge / Android)
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      state.deferredInstallPrompt = e;
      dom.btnInstallPwa.hidden = false;
    });

    window.addEventListener('appinstalled', () => {
      state.deferredInstallPrompt = null;
      dom.btnInstallPwa.hidden = true;
      showToast('Đã cài đặt Sổ Thu Chi ra màn hình chính!');
    });

    dom.btnInstallPwa.addEventListener('click', async () => {
      if (!state.deferredInstallPrompt) return;
      state.deferredInstallPrompt.prompt();
      const { outcome } = await state.deferredInstallPrompt.userChoice;
      if (outcome === 'accepted') {
        dom.btnInstallPwa.hidden = true;
      }
      state.deferredInstallPrompt = null;
    });

    // Register Service Worker
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker
          .register('./sw.js')
          .then((reg) => {
            reg.addEventListener('updatefound', () => {
              const newWorker = reg.installing;
              if (!newWorker) return;
              newWorker.addEventListener('statechange', () => {
                if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                  showToast('Đã có phiên bản mới, tải lại để cập nhật.');
                }
              });
            });
          })
          .catch((err) => {
            console.warn('Không thể đăng ký Service Worker:', err);
          });
      });
    }
  }

  /* ========================================================================
     Event Listeners Wiring
     ======================================================================== */
  function bindEvents() {
    // Month Switcher
    dom.btnPrevMonth.addEventListener('click', () => shiftMonth(-1));
    dom.btnNextMonth.addEventListener('click', () => shiftMonth(1));
    dom.btnCurrentMonth.addEventListener('click', () => {
      const today = new Date();
      state.selectedYear = today.getFullYear();
      state.selectedMonth = today.getMonth() + 1;
      renderAll();
    });

    // Privacy Mask Toggle
    dom.btnTogglePrivacy.addEventListener('click', () => {
      state.privacyHidden = !state.privacyHidden;
      try {
        localStorage.setItem(PRIVACY_KEY, state.privacyHidden ? '1' : '0');
      } catch (_) {}
      renderAll();
    });

    // Bottom Navigation & FAB
    $$('.bottom-nav .nav-item').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });
    dom.btnOpenAdd.addEventListener('click', () => openSheet({ type: 'expense' }));
    dom.btnQuickExpense.addEventListener('click', () => openSheet({ type: 'expense' }));
    dom.btnQuickIncome.addEventListener('click', () => openSheet({ type: 'income' }));

    // Wallet Filter Chips
    dom.walletFilterStrip.addEventListener('click', (e) => {
      const btn = e.target.closest('.filter-chip');
      if (!btn) return;
      state.walletFilter = btn.dataset.wallet;
      renderLedger();
    });

    // Type Toggle Filter
    $$('.type-toggle-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.typeFilter = btn.dataset.type;
        renderLedger();
      });
    });

    // Search Input
    dom.searchInput.addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      renderLedger();
    });
    dom.btnClearSearch.addEventListener('click', () => {
      state.searchQuery = '';
      dom.searchInput.value = '';
      renderLedger();
      dom.searchInput.focus();
    });

    // Transaction Click -> Edit Sheet
    dom.txListContainer.addEventListener('click', (e) => {
      const row = e.target.closest('.tx-item');
      if (!row) return;
      const id = row.dataset.txId;
      const tx = state.transactions.find((t) => t.id === id);
      if (tx) openSheet({ transaction: tx });
    });

    // Analytics Mode Toggle
    dom.statsModeExpense.addEventListener('click', () => {
      state.statsMode = 'expense';
      renderStats();
    });
    dom.statsModeIncome.addEventListener('click', () => {
      state.statsMode = 'income';
      renderStats();
    });

    // Sheet Interactions
    dom.btnCloseSheet.addEventListener('click', closeSheet);
    dom.sheetBackdrop.addEventListener('click', (e) => {
      if (e.target === dom.sheetBackdrop) closeSheet();
    });

    dom.typeExpenseBtn.addEventListener('click', () => {
      state.formType = 'expense';
      syncFormModeUI();
    });
    dom.typeIncomeBtn.addEventListener('click', () => {
      state.formType = 'income';
      syncFormModeUI();
    });

    // Live VNĐ formatting while typing amount
    dom.txAmount.addEventListener('input', () => {
      const digits = parseAmountDigits(dom.txAmount.value);
      dom.txAmount.value = digits > 0 ? formatNumberVi(digits) : '';
      dom.errorAmount.textContent = '';
      dom.txAmount.classList.remove('error');
      renderQuickAmountChips();
    });

    dom.quickAmountChips.addEventListener('click', (e) => {
      const chip = e.target.closest('.quick-amt-chip');
      if (!chip) return;
      const val = Number(chip.dataset.amt);
      if (val > 0) {
        dom.txAmount.value = formatNumberVi(val);
        dom.errorAmount.textContent = '';
        dom.txAmount.classList.remove('error');
        renderQuickAmountChips();
        if (!dom.txNote.value.trim()) dom.txNote.focus();
      }
    });

    dom.txNote.addEventListener('input', () => {
      dom.errorNote.textContent = '';
      dom.txNote.classList.remove('error');
    });

    dom.noteSuggestions.addEventListener('click', (e) => {
      const chip = e.target.closest('.quick-amt-chip');
      if (!chip) return;
      dom.txNote.value = chip.dataset.note || '';
      dom.errorNote.textContent = '';
      dom.txNote.classList.remove('error');
    });

    dom.walletSelector.addEventListener('click', (e) => {
      const btn = e.target.closest('.wallet-opt');
      if (!btn) return;
      state.formWallet = btn.dataset.walletVal;
      syncWalletSelectorUI();
    });

    // Optional Category: tap again to toggle OFF (null)
    dom.categoryGrid.addEventListener('click', (e) => {
      const chip = e.target.closest('.cat-chip');
      if (!chip) return;
      const cat = chip.dataset.cat;
      state.formCategory = state.formCategory === cat ? null : cat;
      renderCategoryChips();
    });

    dom.txForm.addEventListener('submit', handleFormSubmit);
    dom.btnDeleteTx.addEventListener('click', handleDeleteCurrentTx);

    // Settings Actions
    dom.btnExportJson.addEventListener('click', exportJson);
    dom.btnExportCsv.addEventListener('click', exportCsv);
    dom.btnImportJson.addEventListener('click', () => dom.importFileInput.click());
    dom.importFileInput.addEventListener('change', handleImportFile);
    dom.btnSeedSample.addEventListener('click', seedSampleData);

    dom.btnClearAll.addEventListener('click', () => {
      if (state.transactions.length === 0) {
        showToast('Sổ hiện đang trống.');
        return;
      }
      openConfirmDialog({
        title: 'Xóa toàn bộ dữ liệu?',
        desc: `Bạn sắp xóa vĩnh viễn ${state.transactions.length} giao dịch trên thiết bị này. Hãy sao lưu JSON trước nếu cần.`,
        confirmLabel: 'Xóa tất cả',
        onConfirm: () => {
          state.transactions = [];
          saveTransactions();
          renderAll();
          showToast('Đã xóa toàn bộ dữ liệu');
        }
      });
    });

    // Confirm Dialog
    dom.btnDialogCancel.addEventListener('click', closeConfirmDialog);
    dom.confirmDialog.addEventListener('click', (e) => {
      if (e.target === dom.confirmDialog) closeConfirmDialog();
    });
    dom.btnDialogConfirm.addEventListener('click', () => {
      const cb = pendingConfirmAction;
      closeConfirmDialog();
      if (typeof cb === 'function') cb();
    });

    // Keyboard Escape Support
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (dom.confirmDialog.classList.contains('open')) closeConfirmDialog();
        else if (dom.sheetBackdrop.classList.contains('open')) closeSheet();
      }
    });
  }

  /* ========================================================================
     Bootstrap
     ======================================================================== */
  function init() {
    state.transactions = loadTransactions();
    try {
      state.privacyHidden = localStorage.getItem(PRIVACY_KEY) === '1';
    } catch (_) {}

    bindEvents();
    initPWA();
    renderAll();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
