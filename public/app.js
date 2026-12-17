/**
 * "Где мои деньги" — клиентское SPA (Vanilla JS)
 * Курсовой проект, вариант 05. Егоренков Н.Д., АС-65.
 * Работает с API из ЛР06: /api/auth/*, /api/transactions, /api/categories, /api/accounts
 */
(() => {
  'use strict';

  // ---------- Config & state ----------
  const API = window.API_BASE || '/api';
  const TOKEN_KEY = 'gmd_token';
  const USER_KEY = 'gmd_user';

  const state = {
    user: readJSON(USER_KEY, null),
    token: localStorage.getItem(TOKEN_KEY) || '',
    route: { name: 'dashboard', params: {} },
    categories: [],
    accounts: [],
    tx: { items: [], meta: { total: 0, limit: 10, offset: 0, returned: 0 } },
    filters: { search: '', type: '', categoryId: '', accountId: '', from: '', to: '', sort: 'date', order: 'desc', limit: 10, offset: 0 },
    loading: false,
    error: null,
  };

  // ---------- Utilities ----------
  function readJSON(key, fallback) {
    try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
  }
  function saveAuth(token, user) {
    state.token = token || '';
    state.user = user || null;
    if (token) localStorage.setItem(TOKEN_KEY, token); else localStorage.removeItem(TOKEN_KEY);
    if (user) localStorage.setItem(USER_KEY, JSON.stringify(user)); else localStorage.removeItem(USER_KEY);
    syncAuthUI();
  }
  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  const FX_RATES_TO_BYN = { BYN: 1, USD: 3.25, EUR: 3.5, RUB: 0.035 };
  const CURRENCIES = ['BYN', 'USD', 'EUR', 'RUB'];
  function fmtMoney(n, currency = 'BYN') {
    const num = Number(n);
    if (!Number.isFinite(num)) return `0.00 ${currency}`;
    return num.toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ' + currency;
  }
  function toBYN(amount, currency = 'BYN') {
    const rate = FX_RATES_TO_BYN[currency] || 1;
    return Number(amount || 0) * rate;
  }
  function fmtDate(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return esc(iso);
    return d.toLocaleDateString('ru-RU');
  }
  function toInputDate(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const pad = (x) => String(x).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }
  function todayISO() { return toInputDate(new Date().toISOString()); }
  function uid() { return Math.random().toString(36).slice(2, 10); }
  function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }

  function toast(message, type = 'info') {
    const wrap = document.getElementById('toastWrap');
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = message;
    wrap.appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .2s'; setTimeout(() => el.remove(), 200); }, 2800);
  }

  // ---------- API ----------
  async function api(path, options = {}) {
    const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
    if (state.token) headers.Authorization = `Bearer ${state.token}`;
    let res;
    try {
      res = await fetch(API + path, { ...options, headers });
    } catch (e) {
      throw new Error('Не удалось связаться с сервером. Проверьте, что backend запущен.');
    }
    if (res.status === 204) return null;
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      const msg = data?.error?.message || data?.message || `Ошибка ${res.status}`;
      const err = new Error(msg);
      err.status = res.status;
      err.data = data;
      if (res.status === 401) {
        saveAuth('', null);
      }
      throw err;
    }
    return data;
  }

  async function checkApi() {
    const dot = document.getElementById('apiDot');
    const text = document.getElementById('apiText');
    try {
      const res = await fetch(API.replace(/\/api$/, '') + '/health');
      if (!res.ok) throw new Error();
      dot.className = 'dot ok';
      text.textContent = 'API: онлайн';
    } catch {
      dot.className = 'dot bad';
      text.textContent = 'API: нет связи';
    }
  }

  // ---------- Auth ----------
  function isAuthed() { return Boolean(state.token && state.user); }

  function syncAuthUI() {
    const name = document.getElementById('userName');
    const email = document.getElementById('userEmail');
    const avatar = document.getElementById('userAvatar');
    const logoutBtn = document.getElementById('logoutBtn');
    const loginLink = document.getElementById('loginLink');
    if (isAuthed()) {
      name.textContent = state.user.name || 'Пользователь';
      email.textContent = state.user.email || '';
      avatar.textContent = (state.user.name || state.user.email || 'U').trim().charAt(0).toUpperCase();
      logoutBtn.style.display = '';
      loginLink.style.display = 'none';
    } else {
      name.textContent = 'Гость';
      email.textContent = 'Войдите в систему';
      avatar.textContent = '?';
      logoutBtn.style.display = 'none';
      loginLink.style.display = '';
    }
  }

  async function handleLogin(e) {
    e.preventDefault();
    const form = e.target;
    const email = form.email.value.trim();
    const password = form.password.value;
    const errEl = form.querySelector('[data-error]');
    errEl.textContent = '';
    if (!email || !password) { errEl.textContent = 'Введите email и пароль.'; return; }
    setFormBusy(form, true);
    try {
      const data = await api('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
      saveAuth(data.token, data.user);
      toast('Вход выполнен', 'success');
      location.hash = '#/dashboard';
    } catch (err) {
      errEl.textContent = err.message;
    } finally {
      setFormBusy(form, false);
    }
  }

  async function handleRegister(e) {
    e.preventDefault();
    const form = e.target;
    const name = form.name.value.trim();
    const email = form.email.value.trim();
    const password = form.password.value;
    const errEl = form.querySelector('[data-error]');
    errEl.textContent = '';
    if (!name || name.length < 2) { errEl.textContent = 'Имя должно содержать минимум 2 символа.'; return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { errEl.textContent = 'Введите корректный email.'; return; }
    if (password.length < 6) { errEl.textContent = 'Пароль должен быть не короче 6 символов.'; return; }
    setFormBusy(form, true);
    try {
      const data = await api('/auth/signup', { method: 'POST', body: JSON.stringify({ name, email, password }) });
      saveAuth(data.token, data.user);
      toast('Аккаунт создан', 'success');
      location.hash = '#/dashboard';
    } catch (err) {
      errEl.textContent = err.message;
    } finally {
      setFormBusy(form, false);
    }
  }

  function logout() {
    saveAuth('', null);
    state.categories = [];
    state.accounts = [];
    state.tx = { items: [], meta: { total: 0, limit: 10, offset: 0, returned: 0 } };
    toast('Вы вышли из системы', 'info');
    location.hash = '#/login';
  }

  function setFormBusy(form, busy) {
    form.querySelectorAll('button, input, select, textarea').forEach(el => { el.disabled = busy; });
    const submit = form.querySelector('[type="submit"]');
    if (submit) submit.textContent = busy ? 'Подождите...' : (submit.dataset.label || submit.textContent);
  }

  // ---------- Data loading ----------
  async function loadReferenceData(force = false) {
    if (!isAuthed()) return;
    if (!force && state.categories.length && state.accounts.length) return;
    const [cats, accs] = await Promise.all([api('/categories'), api('/accounts')]);
    state.categories = cats.data || [];
    state.accounts = accs.data || [];
  }

  async function loadTransactions() {
    const p = new URLSearchParams();
    const f = state.filters;
    if (f.search) p.set('search', f.search);
    if (f.type) p.set('type', f.type);
    if (f.categoryId) p.set('categoryId', f.categoryId);
    if (f.accountId) p.set('accountId', f.accountId);
    if (f.from) p.set('from', new Date(f.from).toISOString());
    if (f.to) { const d = new Date(f.to); d.setHours(23,59,59,999); p.set('to', d.toISOString()); }
    p.set('sort', f.sort || 'date');
    p.set('order', f.order || 'desc');
    p.set('limit', String(f.limit || 10));
    p.set('offset', String(f.offset || 0));
    const data = await api('/transactions?' + p.toString());
    state.tx = { items: data.data || [], meta: data.meta || { total: 0, limit: 10, offset: 0, returned: 0 } };
    return state.tx;
  }

  async function loadAllTransactionsForReport() {
    // fetch up to 100 for dashboard summary (enough for demo)
    const data = await api('/transactions?limit=100&offset=0&sort=date&order=desc');
    return data.data || [];
  }

  // ---------- Router ----------
  function parseHash() {
    const raw = (location.hash || '#/dashboard').replace(/^#\/?/, '');
    const parts = raw.split('/').filter(Boolean);
    if (parts.length === 0) return { name: 'dashboard', params: {} };
    if (parts[0] === 'login') return { name: 'login', params: {} };
    if (parts[0] === 'register') return { name: 'register', params: {} };
    if (parts[0] === 'dashboard') return { name: 'dashboard', params: {} };
    if (parts[0] === 'about') return { name: 'about', params: {} };
    if (parts[0] === 'accounts') return { name: 'accounts', params: {} };
    if (parts[0] === 'categories') return { name: 'categories', params: {} };
    if (parts[0] === 'budgets') return { name: 'budgets', params: {} };
    if (parts[0] === 'transactions' && parts.length === 1) return { name: 'transactions', params: {} };
    if (parts[0] === 'transactions' && parts[1] === 'new') return { name: 'tx-new', params: {} };
    if (parts[0] === 'transactions' && parts[1] && parts[2] === 'edit') return { name: 'tx-edit', params: { id: parts[1] } };
    if (parts[0] === 'transactions' && parts[1]) return { name: 'tx-detail', params: { id: parts[1] } };
    return { name: 'notfound', params: {} };
  }

  const routeMeta = {
    dashboard:    { title: 'Обзор',        kicker: 'Финансовая панель',   nav: 'dashboard',    auth: true },
    transactions: { title: 'Транзакции',   kicker: 'Учёт операций',        nav: 'transactions', auth: true },
    'tx-new':     { title: 'Новая транзакция', kicker: 'Создание записи',  nav: 'transactions', auth: true },
    'tx-edit':    { title: 'Редактирование',   kicker: 'Изменение записи', nav: 'transactions', auth: true },
    'tx-detail':  { title: 'Детали транзакции', kicker: 'Просмотр записи', nav: 'transactions', auth: true },
    accounts:     { title: 'Счета',        kicker: 'Ваши счета',           nav: 'accounts',     auth: true },
    categories:   { title: 'Категории',    kicker: 'Справочник категорий', nav: 'categories',   auth: true },
    budgets:      { title: 'Бюджеты',      kicker: 'План расходов',        nav: 'budgets',      auth: true },
    about:        { title: 'О проекте',    kicker: 'Курсовая работа',      nav: 'about',        auth: false },
    login:        { title: 'Вход',         kicker: 'Авторизация',         nav: null,           auth: false },
    register:     { title: 'Регистрация',  kicker: 'Новый аккаунт',       nav: null,           auth: false },
    notfound:     { title: 'Страница не найдена', kicker: 'Ошибка 404',    nav: null,           auth: false },
  };

  function setTopbar(name) {
    const meta = routeMeta[name] || routeMeta.notfound;
    document.getElementById('pageTitle').textContent = meta.title;
    document.getElementById('pageKicker').textContent = meta.kicker;
    document.querySelectorAll('.nav-item[data-route]').forEach(a => {
      a.classList.toggle('active', a.dataset.route === meta.nav);
    });
  }

  async function navigate() {
    const route = parseHash();
    state.route = route;
    const meta = routeMeta[route.name] || routeMeta.notfound;
    if (meta.auth && !isAuthed()) {
      location.hash = '#/login';
      return;
    }
    if ((route.name === 'login' || route.name === 'register') && isAuthed()) {
      location.hash = '#/dashboard';
      return;
    }
    setTopbar(route.name);
    const root = document.getElementById('viewRoot');
    try {
      switch (route.name) {
        case 'login': renderLogin(root); break;
        case 'register': renderRegister(root); break;
        case 'dashboard': await renderDashboard(root); break;
        case 'transactions': await renderTransactions(root); break;
        case 'tx-new': await renderTxForm(root, null); break;
        case 'tx-edit': await renderTxForm(root, route.params.id); break;
        case 'tx-detail': await renderTxDetail(root, route.params.id); break;
        case 'accounts': await renderAccounts(root); break;
        case 'categories': await renderCategories(root); break;
        case 'budgets': await renderBudgets(root); break;
        case 'about': renderAbout(root); break;
        default: renderNotFound(root);
      }
    } catch (err) {
      if (err.status === 401) { location.hash = '#/login'; return; }
      root.innerHTML = errorState('Не удалось загрузить страницу', err.message, 'location.reload()');
    }
  }

  // ---------- Render helpers ----------
  function loadingState(text = 'Загрузка данных...') {
    return `<div class="loading-state"><div class="spinner"></div><h3>Подождите</h3><p>${esc(text)}</p></div>`;
  }
  function errorState(title, text, retryAction) {
    return `<div class="error-state"><h3>${esc(title)}</h3><p>${esc(text || 'Произошла ошибка.')}</p>${retryAction ? `<button class="btn btn-secondary" onclick="${esc(retryAction)}">Попробовать снова</button>` : ''}</div>`;
  }
  function emptyState(title, text, actionHtml = '') {
    return `<div class="empty-state"><div class="empty-icon">○</div><h3>${esc(title)}</h3><p>${esc(text || '')}</p>${actionHtml}</div>`;
  }

  function setRoot(root, html) { root.innerHTML = html; }

  // ---------- Pages: Auth ----------
  function renderLogin(root) {
    setRoot(root, `
      <div class="auth-wrap">
        <div class="card auth-card">
          <h2>Вход в систему</h2>
          <p class="lead">Войдите, чтобы управлять своими финансами.</p>
          <form class="form" id="loginForm" novalidate>
            <div class="field">
              <label for="loginEmail">Email</label>
              <input class="input" id="loginEmail" name="email" type="email" placeholder="demo@gde-dengi.local" value="demo@gde-dengi.local" required />
            </div>
            <div class="field">
              <label for="loginPassword">Пароль</label>
              <input class="input" id="loginPassword" name="password" type="password" placeholder="Введите пароль" value="demo12345" required />
            </div>
            <div class="field-error" data-error></div>
            <button class="btn btn-primary btn-block" type="submit" data-label="Войти">Войти</button>
          </form>
          <div class="auth-alt">Нет аккаунта? <a href="#/register">Зарегистрироваться</a></div>
          <div class="demo-box">
            <strong>Демо-доступ:</strong> <code>demo@gde-dengi.local</code> / <code>demo12345</code>
          </div>
        </div>
      </div>
    `);
    document.getElementById('loginForm').addEventListener('submit', handleLogin);
  }

  function renderRegister(root) {
    setRoot(root, `
      <div class="auth-wrap">
        <div class="card auth-card">
          <h2>Регистрация</h2>
          <p class="lead">Создайте аккаунт для учёта доходов и расходов.</p>
          <form class="form" id="registerForm" novalidate>
            <div class="field">
              <label for="regName">Имя</label>
              <input class="input" id="regName" name="name" type="text" placeholder="Иван Иванов" required minlength="2" />
            </div>
            <div class="field">
              <label for="regEmail">Email</label>
              <input class="input" id="regEmail" name="email" type="email" placeholder="you@example.com" required />
            </div>
            <div class="field">
              <label for="regPassword">Пароль</label>
              <input class="input" id="regPassword" name="password" type="password" placeholder="Минимум 6 символов" required minlength="6" />
              <div class="field-hint">Минимум 6 символов. Хранится на сервере только в виде bcrypt-хеша.</div>
            </div>
            <div class="field-error" data-error></div>
            <button class="btn btn-primary btn-block" type="submit" data-label="Создать аккаунт">Создать аккаунт</button>
          </form>
          <div class="auth-alt">Уже есть аккаунт? <a href="#/login">Войти</a></div>
        </div>
      </div>
    `);
    document.getElementById('registerForm').addEventListener('submit', handleRegister);
  }

  // ---------- Dashboard ----------
  async function renderDashboard(root) {
    setRoot(root, loadingState('Загружаем сводку...'));
    await loadReferenceData();
    const items = await loadAllTransactionsForReport();

    const income = items.filter(t => t.type === 'income').reduce((s, t) => s + toBYN(t.amount, t.currency || 'BYN'), 0);
    const expense = items.filter(t => t.type === 'expense').reduce((s, t) => s + toBYN(t.amount, t.currency || 'BYN'), 0);
    const balance = income - expense;
    const totalCount = items.length;

    // by category (expenses) in base currency BYN
    const byCat = new Map();
    for (const t of items.filter(x => x.type === 'expense')) {
      const name = t.category?.name || 'Без категории';
      byCat.set(name, (byCat.get(name) || 0) + toBYN(t.amount, t.currency || 'BYN'));
    }
    const catRows = [...byCat.entries()].sort((a,b) => b[1]-a[1]).slice(0, 7);
    const maxCat = Math.max(1, ...catRows.map(r => r[1]));

    // recent
    const recent = items.slice(0, 6);

    setRoot(root, `
      <div class="stack">
        <div class="grid-4">
          <div class="card stat-card">
            <div class="stat-label">Баланс (по загруженным)</div>
            <div class="stat-value ${balance >= 0 ? 'income' : 'expense'}">${esc(fmtMoney(balance))}</div>
            <div class="stat-meta">Доходы минус расходы</div>
          </div>
          <div class="card stat-card">
            <div class="stat-label">Доходы (в BYN)</div>
            <div class="stat-value income">+${esc(fmtMoney(income, 'BYN').replace(' BYN',''))} <span style="font-size:16px;font-weight:700">BYN</span></div>
            <div class="stat-meta">Сумма поступлений, пересчёт в базовую валюту</div>
          </div>
          <div class="card stat-card">
            <div class="stat-label">Расходы (в BYN)</div>
            <div class="stat-value expense">-${esc(fmtMoney(expense, 'BYN').replace(' BYN',''))} <span style="font-size:16px;font-weight:700">BYN</span></div>
            <div class="stat-meta">Сумма трат, пересчёт в базовую валюту</div>
          </div>
          <div class="card stat-card">
            <div class="stat-label">Операций</div>
            <div class="stat-value">${totalCount}</div>
            <div class="stat-meta">В выборке (до 100 последних)</div>
          </div>
        </div>

        <div class="grid-2">
          <div class="card">
            <div class="card-head">
              <div>
                <h2 class="card-title">Расходы по категориям</h2>
                <p class="card-sub">На что уходит больше всего</p>
              </div>
            </div>
            ${catRows.length ? `
              <div class="bar-list">
                ${catRows.map(([name, val]) => `
                  <div class="bar-row">
                    <div class="bar-label" title="${esc(name)}">${esc(name)}</div>
                    <div class="bar-track"><div class="bar-fill expense" style="width:${Math.max(4, (val/maxCat)*100).toFixed(1)}%"></div></div>
                    <div class="bar-val">${esc(fmtMoney(val, 'BYN'))}</div>
                  </div>
                `).join('')}
              </div>
            ` : emptyState('Нет данных для отчёта', 'Добавьте расходы, чтобы увидеть диаграмму.', `<a class="btn btn-primary btn-sm" href="#/transactions/new">Добавить</a>`)}
          </div>

          <div class="card">
            <div class="card-head">
              <div>
                <h2 class="card-title">Последние операции</h2>
                <p class="card-sub">Недавние доходы и расходы</p>
              </div>
              <a class="btn btn-secondary btn-sm" href="#/transactions">Все операции</a>
            </div>
            ${recent.length ? `
              <div class="table-wrap">
                <table>
                  <thead><tr><th>Дата</th><th>Название</th><th>Сумма</th></tr></thead>
                  <tbody>
                    ${recent.map(t => `
                      <tr>
                        <td>${fmtDate(t.date)}</td>
                        <td>
                          <a class="table-title" href="#/transactions/${esc(t.id)}">${esc(t.title)}</a>
                          <div class="table-sub">${esc(t.category?.name || 'Без категории')}</div>
                        </td>
                        <td><span class="amount ${t.type}">${t.type === 'income' ? '+' : '-'}${esc(fmtMoney(t.amount, t.currency || 'BYN'))}</span></td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
              </div>
            ` : emptyState('Пока пусто', 'Создайте первую транзакцию.', `<a class="btn btn-primary btn-sm" href="#/transactions/new">Создать</a>`)}
          </div>
        </div>
      </div>
    `);
  }

  // ---------- Transactions list ----------
  async function renderTransactions(root) {
    setRoot(root, loadingState('Загружаем транзакции...'));
    await loadReferenceData();

    async function loadAndRender() {
      const rootEl = document.getElementById('viewRoot');
      const tableArea = document.getElementById('txTableArea');
      if (tableArea) tableArea.innerHTML = loadingState('Обновляем список...');
      try {
        await loadTransactions();
        renderTxTable();
      } catch (err) {
        if (err.status === 401) { location.hash = '#/login'; return; }
        if (tableArea) tableArea.innerHTML = errorState('Ошибка загрузки', err.message, "window.__reloadTx && window.__reloadTx()");
      }
    }

    function renderTxTable() {
      const tableArea = document.getElementById('txTableArea');
      const meta = state.tx.meta;
      const items = state.tx.items;
      if (!items.length) {
        tableArea.innerHTML = emptyState(
          'Транзакций не найдено',
          'Попробуйте изменить фильтры или создайте новую запись.',
          `<a class="btn btn-primary btn-sm" href="#/transactions/new">+ Новая транзакция</a>`
        );
        return;
      }
      const from = meta.offset + 1;
      const to = meta.offset + items.length;
      tableArea.innerHTML = `
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Дата</th>
                <th>Название</th>
                <th class="hide-mobile">Категория</th>
                <th class="hide-mobile">Счёт</th>
                <th>Тип</th>
                <th>Сумма</th>
                <th>Действия</th>
              </tr>
            </thead>
            <tbody>
              ${items.map(t => `
                <tr>
                  <td>${fmtDate(t.date)}</td>
                  <td>
                    <a class="table-title" href="#/transactions/${esc(t.id)}">${esc(t.title)}</a>
                    ${t.note ? `<div class="table-sub">${esc(t.note)}</div>` : ''}
                  </td>
                  <td class="hide-mobile"><span class="badge cat">${esc(t.category?.name || '—')}</span></td>
                  <td class="hide-mobile">${esc(t.account?.name || '—')}</td>
                  <td><span class="badge ${t.type}">${t.type === 'income' ? 'Доход' : 'Расход'}</span></td>
                  <td><span class="amount ${t.type}">${t.type === 'income' ? '+' : '-'}${esc(fmtMoney(t.amount, t.currency || 'BYN'))}</span></td>
                  <td>
                    <div class="row-actions">
                      <a class="btn btn-secondary btn-sm" href="#/transactions/${esc(t.id)}/edit">Изменить</a>
                      <button class="btn btn-danger btn-sm" data-del="${esc(t.id)}" data-title="${esc(t.title)}">Удалить</button>
                    </div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
        <div class="pagination">
          <div class="page-info">Показано ${from}–${to} из ${meta.total}</div>
          <div class="page-btns">
            <button class="btn btn-secondary btn-sm" id="prevPage" ${meta.offset <= 0 ? 'disabled' : ''}>← Назад</button>
            <button class="btn btn-secondary btn-sm" id="nextPage" ${(meta.offset + meta.limit) >= meta.total ? 'disabled' : ''}>Вперёд →</button>
          </div>
        </div>
      `;

      tableArea.querySelectorAll('[data-del]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const id = btn.getAttribute('data-del');
          const title = btn.getAttribute('data-title') || '';
          if (!confirm(`Удалить транзакцию "${title}"?`)) return;
          btn.disabled = true;
          try {
            await api('/transactions/' + encodeURIComponent(id), { method: 'DELETE' });
            toast('Транзакция удалена', 'success');
            // adjust offset if last item on page
            if (state.tx.items.length === 1 && state.filters.offset > 0) {
              state.filters.offset = Math.max(0, state.filters.offset - state.filters.limit);
            }
            await loadAndRender();
          } catch (err) {
            toast(err.message || 'Ошибка удаления', 'error');
            btn.disabled = false;
          }
        });
      });

      const prev = document.getElementById('prevPage');
      const next = document.getElementById('nextPage');
      if (prev) prev.addEventListener('click', () => { state.filters.offset = Math.max(0, state.filters.offset - state.filters.limit); loadAndRender(); });
      if (next) next.addEventListener('click', () => { state.filters.offset = state.filters.offset + state.filters.limit; loadAndRender(); });
    }

    const f = state.filters;
    setRoot(root, `
      <div class="stack">
        <div class="card">
          <div class="card-head">
            <div>
              <h2 class="card-title">Список транзакций</h2>
              <p class="card-sub">Поиск, фильтрация, импорт/экспорт CSV и управление вашими операциями.</p>
            </div>
            <div class="row-actions">
              <button class="btn btn-secondary" id="exportCsvBtn">Экспорт CSV</button>
              <label class="btn btn-secondary" style="margin:0;cursor:pointer;">
                Импорт CSV
                <input type="file" id="importCsvInput" accept=".csv,text/csv" style="display:none;" />
              </label>
              <a class="btn btn-primary" href="#/transactions/new">+ Новая транзакция</a>
            </div>
          </div>

          <div class="filters" id="filtersBar">
            <div class="field search">
              <label for="fSearch">Поиск</label>
              <input class="input" id="fSearch" type="text" placeholder="Название или заметка..." value="${esc(f.search)}" />
            </div>
            <div class="field">
              <label for="fType">Тип</label>
              <select class="input" id="fType">
                <option value="" ${f.type===''?'selected':''}>Все</option>
                <option value="income" ${f.type==='income'?'selected':''}>Доход</option>
                <option value="expense" ${f.type==='expense'?'selected':''}>Расход</option>
              </select>
            </div>
            <div class="field">
              <label for="fCategory">Категория</label>
              <select class="input" id="fCategory">
                <option value="">Все категории</option>
                ${state.categories.map(c => `<option value="${esc(c.id)}" ${f.categoryId===c.id?'selected':''}>${esc(c.name)}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label for="fFrom">С даты</label>
              <input class="input" id="fFrom" type="date" value="${esc(f.from)}" />
            </div>
            <div class="field">
              <label for="fTo">По дату</label>
              <input class="input" id="fTo" type="date" value="${esc(f.to)}" />
            </div>
            <div class="field">
              <label for="fSort">Сортировка</label>
              <select class="input" id="fSort">
                <option value="date_desc" ${f.sort==='date'&&f.order==='desc'?'selected':''}>Сначала новые</option>
                <option value="date_asc" ${f.sort==='date'&&f.order==='asc'?'selected':''}>Сначала старые</option>
                <option value="amount_desc" ${f.sort==='amount'&&f.order==='desc'?'selected':''}>Сумма по убыванию</option>
                <option value="amount_asc" ${f.sort==='amount'&&f.order==='asc'?'selected':''}>Сумма по возрастанию</option>
              </select>
            </div>
            <div class="actions">
              <button class="btn btn-secondary" id="resetFilters">Сбросить</button>
            </div>
          </div>

          <div id="txTableArea">${loadingState('Загружаем транзакции...')}</div>
        </div>
      </div>
    `);

    const applyFilters = () => {
      state.filters.search = document.getElementById('fSearch').value.trim();
      state.filters.type = document.getElementById('fType').value;
      state.filters.categoryId = document.getElementById('fCategory').value;
      state.filters.from = document.getElementById('fFrom').value;
      state.filters.to = document.getElementById('fTo').value;
      const sortVal = document.getElementById('fSort').value;
      const [sort, order] = sortVal.split('_');
      state.filters.sort = sort;
      state.filters.order = order;
      state.filters.offset = 0;
      loadAndRender();
    };

    document.getElementById('fSearch').addEventListener('input', debounce(applyFilters, 350));
    ['fType','fCategory','fFrom','fTo','fSort'].forEach(id => {
      document.getElementById(id).addEventListener('change', applyFilters);
    });
    document.getElementById('resetFilters').addEventListener('click', () => {
      state.filters = { ...state.filters, search:'', type:'', categoryId:'', accountId:'', from:'', to:'', sort:'date', order:'desc', offset:0 };
      renderTransactions(document.getElementById('viewRoot'));
    });

    window.__reloadTx = loadAndRender;

    document.getElementById('exportCsvBtn').addEventListener('click', async () => {
      try {
        const data = await api('/transactions?limit=100&offset=0&sort=date&order=desc');
        const rows = data.data || [];
        const header = ['date','type','title','amount','category','account','note'];
        const escape = (v) => '"' + String(v ?? '').replace(/"/g,'""') + '"';
        const lines = [header.join(',')].concat(rows.map(t => [
          toInputDate(t.date), t.type, t.title, t.amount, t.category?.name||'', t.account?.name||'', t.note||''
        ].map(escape).join(',')));
        const blob = new Blob(["\uFEFF" + lines.join('\n')], {type:'text/csv;charset=utf-8;'});
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'transactions.csv';
        a.click();
        URL.revokeObjectURL(a.href);
        toast('CSV экспортирован', 'success');
      } catch (err) { toast(err.message || 'Ошибка экспорта', 'error'); }
    });

    document.getElementById('importCsvInput').addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const text = await file.text();
        const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter(Boolean);
        if (lines.length < 2) { toast('CSV пустой', 'error'); return; }
        const split = (line) => {
          const out=[]; let cur=''; let q=false;
          for (let i=0;i<line.length;i++){ const ch=line[i];
            if (q){ if(ch==='"' && line[i+1]==='"'){cur+='"'; i++;} else if(ch==='"'){q=false;} else cur+=ch; }
            else { if(ch==='"') q=true; else if(ch===','){out.push(cur); cur='';} else cur+=ch; }
          } out.push(cur); return out;
        };
        const headers = split(lines[0]).map(h=>h.trim().toLowerCase());
        const idx = (name) => headers.indexOf(name);
        let ok=0, fail=0;
        for (let i=1;i<lines.length;i++){
          const cols = split(lines[i]);
          const title = (cols[idx('title')]||'').trim();
          const type = (cols[idx('type')]||'expense').trim();
          const amount = Number((cols[idx('amount')]||'0').replace(',','.'));
          const date = (cols[idx('date')]||'').trim();
          const catName = (cols[idx('category')]||'').trim();
          const accName = (cols[idx('account')]||'').trim();
          const note = (cols[idx('note')]||'').trim();
          const category = state.categories.find(c=>c.name.toLowerCase()===catName.toLowerCase()) || state.categories[0];
          const account = state.accounts.find(a=>a.name.toLowerCase()===accName.toLowerCase()) || state.accounts[0];
          if (!title || !category || !account || !amount || !date) { fail++; continue; }
          try {
            await api('/transactions', { method:'POST', body: JSON.stringify({ title, type: type==='income'?'income':'expense', amount, date: new Date(date).toISOString(), categoryId: category.id, accountId: account.id, note }) });
            ok++;
          } catch { fail++; }
        }
        toast(`Импорт завершён: ${ok} добавлено, ${fail} пропущено`, fail? 'info':'success');
        await loadAndRender();
      } catch (err) { toast(err.message || 'Ошибка импорта', 'error'); }
      e.target.value = '';
    });

    await loadAndRender();
  }

  // ---------- Transaction detail ----------
  async function renderTxDetail(root, id) {
    setRoot(root, loadingState('Загружаем транзакцию...'));
    try {
      const res = await api('/transactions/' + encodeURIComponent(id));
      const t = res.data;
      setRoot(root, `
        <div class="stack">
          <div class="card">
            <div class="card-head">
              <div>
                <h2 class="card-title">${esc(t.title)}</h2>
                <p class="card-sub">Детальная информация о транзакции.</p>
              </div>
              <div class="row-actions">
                <a class="btn btn-secondary" href="#/transactions/${esc(t.id)}/edit">Редактировать</a>
                <button class="btn btn-danger" id="deleteTxBtn">Удалить</button>
                <a class="btn btn-ghost" href="#/transactions">К списку</a>
              </div>
            </div>

            <div class="detail-grid">
              <div class="detail-item">
                <div class="detail-label">Тип</div>
                <div class="detail-value"><span class="badge ${t.type}">${t.type === 'income' ? 'Доход' : 'Расход'}</span></div>
              </div>
              <div class="detail-item">
                <div class="detail-label">Сумма</div>
                <div class="detail-value"><span class="amount ${t.type}">${t.type === 'income' ? '+' : '-'}${esc(fmtMoney(t.amount, t.currency || 'BYN'))}</span></div>
              </div>
              <div class="detail-item">
                <div class="detail-label">Дата</div>
                <div class="detail-value">${fmtDate(t.date)}</div>
              </div>
              <div class="detail-item">
                <div class="detail-label">Категория</div>
                <div class="detail-value">${esc(t.category?.name || '—')}</div>
              </div>
              <div class="detail-item">
                <div class="detail-label">Счёт</div>
                <div class="detail-value">${esc(t.account?.name || '—')}</div>
              </div>
              <div class="detail-item">
                <div class="detail-label">ID записи</div>
                <div class="detail-value mono">${esc(t.id)}</div>
              </div>
            </div>

            <div class="detail-item" style="border-bottom:none; padding-bottom:0;">
              <div class="detail-label">Заметка</div>
              <div class="detail-value" style="font-weight:500;">${t.note ? esc(t.note) : '<span class="muted">Нет заметки</span>'}</div>
            </div>
          </div>
        </div>
      `);

      document.getElementById('deleteTxBtn').addEventListener('click', async () => {
        if (!confirm(`Удалить транзакцию "${t.title}"?`)) return;
        try {
          await api('/transactions/' + encodeURIComponent(t.id), { method: 'DELETE' });
          toast('Транзакция удалена', 'success');
          location.hash = '#/transactions';
        } catch (err) {
          toast(err.message || 'Ошибка удаления', 'error');
        }
      });
    } catch (err) {
      if (err.status === 401) { location.hash = '#/login'; return; }
      if (err.status === 404) {
        setRoot(root, errorState('Транзакция не найдена', 'Запись была удалена или у вас нет к ней доступа.', null) + `<div style="margin-top:16px"><a class="btn btn-secondary" href="#/transactions">К списку</a></div>`);
      } else {
        setRoot(root, errorState('Ошибка загрузки', err.message, `location.hash='#/transactions/${esc(id)}'; location.reload();`));
      }
    }
  }

  // ---------- OCR stub (bonus) ----------
  async function handleOcrMock() {
    const fileInput = document.getElementById('ocrFile');
    const hint = document.getElementById('ocrHint');
    const file = fileInput && fileInput.files && fileInput.files[0];
    if (!file) {
      toast('Выберите изображение чека для демо-OCR.', 'error');
      return;
    }
    if (hint) hint.textContent = 'Распознаём чек (демо)...';
    const btn = document.getElementById('ocrBtn');
    if (btn) { btn.disabled = true; btn.textContent = 'Обработка...'; }

    // Заглушка: имитируем распознавание и подставляем тестовые данные
    await new Promise((r) => setTimeout(r, 900));
    const samples = [
      { title: 'Покупка в магазине (OCR)', amount: 23.45, type: 'expense', note: 'Распознано демо-OCR из фото чека: магазин, сумма 23.45 BYN.' },
      { title: 'Кафе (OCR)', amount: 18.90, type: 'expense', note: 'Распознано демо-OCR: кафе, итог 18.90.' },
      { title: 'Такси (OCR)', amount: 12.00, type: 'expense', note: 'Распознано демо-OCR: поездка такси.' },
    ];
    const pick = samples[(file.name.length + file.size) % samples.length];
    const titleEl = document.getElementById('txTitle');
    const amountEl = document.getElementById('txAmount');
    const typeEl = document.getElementById('txType');
    const noteEl = document.getElementById('txNote');
    const dateEl = document.getElementById('txDate');
    if (titleEl) titleEl.value = pick.title;
    if (amountEl) amountEl.value = String(pick.amount);
    if (typeEl) typeEl.value = pick.type;
    if (noteEl) noteEl.value = pick.note + ` Файл: ${file.name}`;
    if (dateEl && !dateEl.value) dateEl.value = todayISO();

    if (hint) hint.textContent = `Демо-OCR: поля заполнены тестовыми данными по файлу "${file.name}". Проверьте и сохраните транзакцию.`;
    if (btn) { btn.disabled = false; btn.textContent = 'Распознать'; }
    toast('Чек распознан (демо). Проверьте поля перед сохранением.', 'success');
  }

  // ---------- Transaction form (create/edit) ----------
  async function renderTxForm(root, id) {
    const isEdit = Boolean(id);
    setRoot(root, loadingState(isEdit ? 'Загружаем транзакцию...' : 'Подготавливаем форму...'));
    try {
      await loadReferenceData();
      let tx = null;
      if (isEdit) {
        const res = await api('/transactions/' + encodeURIComponent(id));
        tx = res.data;
      }

      const cats = state.categories;
      const accs = state.accounts;
      const v = tx || { title:'', type:'expense', amount:'', date: new Date().toISOString(), categoryId:'', accountId:'', note:'' };

      setRoot(root, `
        <div class="stack">
          <div class="card" style="max-width: 860px;">
            <div class="card-head">
              <div>
                <h2 class="card-title">${isEdit ? 'Редактирование транзакции' : 'Новая транзакция'}</h2>
                <p class="card-sub">${isEdit ? 'Измените данные и сохраните изменения.' : 'Заполните форму, чтобы добавить доход или расход.'}</p>
              </div>
            </div>

            <form class="form" id="txForm" novalidate>
              <div class="field">
                <label for="txTitle">Название *</label>
                <input class="input" id="txTitle" name="title" type="text" maxlength="100" placeholder="Например: Продукты в магазине" value="${esc(v.title)}" required />
                <div class="field-error" data-err="title"></div>
              </div>

              <div class="form-row">
                <div class="field">
                  <label for="txType">Тип *</label>
                  <select class="input" id="txType" name="type">
                    <option value="expense" ${v.type==='expense'?'selected':''}>Расход</option>
                    <option value="income" ${v.type==='income'?'selected':''}>Доход</option>
                  </select>
                </div>
                <div class="field">
                  <label for="txAmount">Сумма *</label>
                  <input class="input" id="txAmount" name="amount" type="number" min="0.01" step="0.01" placeholder="0.00" value="${esc(v.amount)}" required />
                  <div class="field-error" data-err="amount"></div>
                </div>
              </div>

              <div class="form-row">
                <div class="field">
                  <label for="txCurrency">Валюта *</label>
                  <select class="input" id="txCurrency" name="currency">
                    ${CURRENCIES.map(c => `<option value="${c}" ${(v.currency || 'BYN')===c?'selected':''}>${c}${c==='BYN'?' (базовая)':''}</option>`).join('')}
                  </select>
                  <div class="field-hint">Поддержка мультивалютности: BYN, USD, EUR, RUB. В отчётах суммы пересчитываются в BYN по фиксированным курсам.</div>
                </div>
                <div class="field">
                  <label>OCR чека (заглушка)</label>
                  <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
                    <input class="input" id="ocrFile" type="file" accept="image/*" style="padding:8px" />
                    <button class="btn btn-secondary btn-sm" type="button" id="ocrBtn">Распознать</button>
                  </div>
                  <div class="field-hint" id="ocrHint">Демо-режим: выбираете фото чека, а форма заполняется тестовыми данными (без реального OCR).</div>
                </div>
              </div>

              <div class="form-row">
                <div class="field">
                  <label for="txDate">Дата *</label>
                  <input class="input" id="txDate" name="date" type="date" value="${esc(toInputDate(v.date) || todayISO())}" required />
                  <div class="field-error" data-err="date"></div>
                </div>
                <div class="field">
                  <label for="txCategory">Категория *</label>
                  <select class="input" id="txCategory" name="categoryId" required>
                    <option value="">Выберите категорию</option>
                    ${cats.map(c => `<option value="${esc(c.id)}" ${v.categoryId===c.id?'selected':''}>${esc(c.name)}</option>`).join('')}
                  </select>
                  <div class="field-error" data-err="categoryId"></div>
                </div>
              </div>

              <div class="field">
                <label for="txAccount">Счёт *</label>
                <select class="input" id="txAccount" name="accountId" required>
                  <option value="">Выберите счёт</option>
                  ${accs.map(a => `<option value="${esc(a.id)}" ${v.accountId===a.id?'selected':''}>${esc(a.name)}${a.bank ? ` (${esc(a.bank)})` : ''}</option>`).join('')}
                </select>
                <div class="field-error" data-err="accountId"></div>
              </div>

              <div class="field">
                <label for="txNote">Заметка</label>
                <textarea class="input" id="txNote" name="note" maxlength="300" placeholder="Необязательно">${esc(v.note || '')}</textarea>
                <div class="field-hint">До 300 символов.</div>
              </div>

              <div class="field-error" data-err="form"></div>

              <div class="form-actions">
                <button class="btn btn-primary" type="submit" data-label="${isEdit ? 'Сохранить изменения' : 'Создать транзакцию'}">${isEdit ? 'Сохранить изменения' : 'Создать транзакцию'}</button>
                <a class="btn btn-secondary" href="${isEdit ? `#/transactions/${esc(id)}` : '#/transactions'}">Отмена</a>
              </div>
            </form>
          </div>
        </div>
      `);

      const ocrBtn = document.getElementById('ocrBtn');
      if (ocrBtn) ocrBtn.addEventListener('click', handleOcrMock);

            document.getElementById('txForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const form = e.target;
        form.querySelectorAll('[data-err]').forEach(el => el.textContent = '');

        const payload = {
          title: form.title.value.trim(),
          type: form.type.value,
          amount: Number(form.amount.value),
          date: form.date.value ? new Date(form.date.value).toISOString() : '',
          categoryId: form.categoryId.value,
          accountId: form.accountId.value,
          note: form.note.value.trim(),
          currency: form.currency ? form.currency.value : 'BYN',
        };

        let ok = true;
        const setErr = (name, msg) => { const el = form.querySelector(`[data-err="${name}"]`); if (el) el.textContent = msg; ok = false; };
        if (!payload.title) setErr('title', 'Введите название.');
        if (!payload.amount || Number.isNaN(payload.amount) || payload.amount <= 0) setErr('amount', 'Сумма должна быть больше 0.');
        if (!payload.date) setErr('date', 'Выберите дату.');
        if (!payload.categoryId) setErr('categoryId', 'Выберите категорию.');
        if (!payload.accountId) setErr('accountId', 'Выберите счёт.');
        if (!ok) return;

        setFormBusy(form, true);
        try {
          if (isEdit) {
            await api('/transactions/' + encodeURIComponent(id), { method: 'PATCH', body: JSON.stringify(payload) });
            toast('Транзакция обновлена', 'success');
            location.hash = '#/transactions/' + encodeURIComponent(id);
          } else {
            const res = await api('/transactions', { method: 'POST', body: JSON.stringify(payload) });
            toast('Транзакция создана', 'success');
            location.hash = '#/transactions/' + encodeURIComponent(res.data.id);
          }
        } catch (err) {
          const msg = err.message || 'Ошибка сохранения';
          const formErr = form.querySelector('[data-err="form"]');
          if (formErr) formErr.textContent = msg;
          toast(msg, 'error');
        } finally {
          setFormBusy(form, false);
        }
      });
    } catch (err) {
      if (err.status === 401) { location.hash = '#/login'; return; }
      setRoot(root, errorState('Не удалось открыть форму', err.message, null));
    }
  }

  // ---------- Accounts ----------
  async function renderAccounts(root) {
    setRoot(root, loadingState('Загружаем счета...'));
    try {
      const res = await api('/accounts');
      const items = res.data || [];
      state.accounts = items;
      setRoot(root, `
        <div class="stack">
          <div class="card">
            <div class="card-head">
              <div>
                <h2 class="card-title">Счета</h2>
                <p class="card-sub">Счета, с которых вы ведёте учёт (карта, наличные, накопления).</p>
              </div>
            </div>

            <form class="form" id="accForm" style="margin-bottom:18px; max-width:720px;">
              <div class="form-row">
                <div class="field">
                  <label for="accName">Название счёта *</label>
                  <input class="input" id="accName" name="name" type="text" placeholder="Например: Основная карта" required />
                </div>
                <div class="field">
                  <label for="accBank">Банк / примечание</label>
                  <input class="input" id="accBank" name="bank" type="text" placeholder="Например: Приорбанк" />
                </div>
              </div>
              <div class="form-row">
                <div class="field">
                  <label for="accCurrency">Валюта счёта</label>
                  <select class="input" id="accCurrency" name="currency">
                    ${CURRENCIES.map(c => `<option value="${c}">${c}${c==='BYN'?' (базовая)':''}</option>`).join('')}
                  </select>
                </div>
                <div class="field"><div class="field-hint">Валюта используется как значение по умолчанию и для отображения мультивалютности.</div></div>
              </div>
              <div class="field-error" data-err></div>
              <div><button class="btn btn-primary" type="submit" data-label="Добавить счёт">Добавить счёт</button></div>
            </form>

            <div id="accList">
              ${items.length ? `
                <div class="table-wrap">
                  <table>
                    <thead><tr><th>Название</th><th>Банк</th><th>Валюта</th><th>ID</th><th>Действия</th></tr></thead>
                    <tbody>
                      ${items.map(a => `
                        <tr>
                          <td><span class="table-title">${esc(a.name)}</span></td>
                          <td>${esc(a.bank || '—')}</td>
                          <td><span class="pill">${esc(a.currency || 'BYN')}</span></td>
                          <td class="muted" style="font-family:Consolas,monospace;font-size:12px;">${esc(a.id)}</td>
                          <td><button class="btn btn-danger btn-sm" data-del-acc="${esc(a.id)}" data-name="${esc(a.name)}">Удалить</button></td>
                        </tr>
                      `).join('')}
                    </tbody>
                  </table>
                </div>
              ` : emptyState('Счетов пока нет', 'Добавьте первый счёт через форму выше.')}
            </div>
          </div>
        </div>
      `);

      document.getElementById('accForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const form = e.target;
        const errEl = form.querySelector('[data-err]');
        errEl.textContent = '';
        const name = form.name.value.trim();
        const bank = form.bank.value.trim();
        const currency = (form.currency && form.currency.value) || 'BYN';
        if (!name) { errEl.textContent = 'Введите название счёта.'; return; }
        setFormBusy(form, true);
        try {
          await api('/accounts', { method: 'POST', body: JSON.stringify({ name, bank, currency }) });
          toast('Счёт добавлен', 'success');
          state.accounts = [];
          await renderAccounts(document.getElementById('viewRoot'));
        } catch (err) {
          errEl.textContent = err.message;
          toast(err.message, 'error');
        } finally {
          setFormBusy(form, false);
        }
      });

      root.querySelectorAll('[data-del-acc]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const id = btn.getAttribute('data-del-acc');
          const name = btn.getAttribute('data-name');
          if (!confirm(`Удалить счёт "${name}"?`)) return;
          btn.disabled = true;
          try {
            await api('/accounts/' + encodeURIComponent(id), { method: 'DELETE' });
            toast('Счёт удалён', 'success');
            state.accounts = [];
            await renderAccounts(document.getElementById('viewRoot'));
          } catch (err) {
            toast(err.message || 'Ошибка удаления', 'error');
            btn.disabled = false;
          }
        });
      });
    } catch (err) {
      if (err.status === 401) { location.hash = '#/login'; return; }
      setRoot(root, errorState('Не удалось загрузить счета', err.message, "location.reload()"));
    }
  }

  // ---------- Categories ----------
  async function renderCategories(root) {
    setRoot(root, loadingState('Загружаем категории...'));
    try {
      const res = await api('/categories');
      const items = res.data || [];
      state.categories = items;
      setRoot(root, `
        <div class="stack">
          <div class="card">
            <div class="card-head">
              <div>
                <h2 class="card-title">Категории</h2>
                <p class="card-sub">Категории помогают группировать доходы и расходы в отчётах.</p>
              </div>
            </div>

            <form class="form" id="catForm" style="margin-bottom:18px; max-width:720px;">
              <div class="form-row">
                <div class="field">
                  <label for="catName">Название категории *</label>
                  <input class="input" id="catName" name="name" type="text" placeholder="Например: Продукты" required />
                </div>
                <div class="field">
                  <label for="catColor">Цвет</label>
                  <input class="input" id="catColor" name="color" type="color" value="#1f8f6a" style="padding:6px 10px; height:46px;" />
                </div>
              </div>
              <div class="field-error" data-err></div>
              <div><button class="btn btn-primary" type="submit" data-label="Добавить категорию">Добавить категорию</button></div>
            </form>

            <div id="catList">
              ${items.length ? `
                <div class="table-wrap">
                  <table>
                    <thead><tr><th>Категория</th><th>Цвет</th><th>ID</th><th>Действия</th></tr></thead>
                    <tbody>
                      ${items.map(c => `
                        <tr>
                          <td><span class="table-title">${esc(c.name)}</span></td>
                          <td><span style="display:inline-flex;align-items:center;gap:8px;"><span style="width:14px;height:14px;border-radius:4px;background:${esc(c.color || '#94a3b8')};display:inline-block;border:1px solid rgba(0,0,0,0.08);"></span>${esc(c.color || '—')}</span></td>
                          <td class="muted" style="font-family:Consolas,monospace;font-size:12px;">${esc(c.id)}</td>
                          <td><button class="btn btn-danger btn-sm" data-del-cat="${esc(c.id)}" data-name="${esc(c.name)}">Удалить</button></td>
                        </tr>
                      `).join('')}
                    </tbody>
                  </table>
                </div>
              ` : emptyState('Категорий пока нет', 'Добавьте первую категорию через форму выше.')}
            </div>
          </div>
        </div>
      `);

      document.getElementById('catForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const form = e.target;
        const errEl = form.querySelector('[data-err]');
        errEl.textContent = '';
        const name = form.name.value.trim();
        const color = form.color.value;
        if (!name) { errEl.textContent = 'Введите название категории.'; return; }
        setFormBusy(form, true);
        try {
          await api('/categories', { method: 'POST', body: JSON.stringify({ name, color, icon: 'tag' }) });
          toast('Категория добавлена', 'success');
          state.categories = [];
          await renderCategories(document.getElementById('viewRoot'));
        } catch (err) {
          errEl.textContent = err.message;
          toast(err.message, 'error');
        } finally {
          setFormBusy(form, false);
        }
      });

      root.querySelectorAll('[data-del-cat]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const id = btn.getAttribute('data-del-cat');
          const name = btn.getAttribute('data-name');
          if (!confirm(`Удалить категорию "${name}"?`)) return;
          btn.disabled = true;
          try {
            await api('/categories/' + encodeURIComponent(id), { method: 'DELETE' });
            toast('Категория удалена', 'success');
            state.categories = [];
            await renderCategories(document.getElementById('viewRoot'));
          } catch (err) {
            toast(err.message || 'Ошибка удаления (возможно, категория используется в транзакциях)', 'error');
            btn.disabled = false;
          }
        });
      });
    } catch (err) {
      if (err.status === 401) { location.hash = '#/login'; return; }
      setRoot(root, errorState('Не удалось загрузить категории', err.message, "location.reload()"));
    }
  }


  // ---------- Budgets ----------
  async function renderBudgets(root) {
    setRoot(root, loadingState('Загружаем бюджеты...'));
    try {
      await loadReferenceData();
      const budRes = await api('/budgets');
      const budgets = budRes.data || [];
      state.budgets = budgets;

      const now = new Date();
      const month = now.getMonth()+1;
      const year = now.getFullYear();

      const escapeHtml = esc;
      setRoot(root, `
        <div class="stack">
          <div class="card">
            <div class="card-head">
              <div>
                <h2 class="card-title">Бюджеты (план‑факт)</h2>
                <p class="card-sub">Планирование лимитов расходов по месяцу и категориям. Факт считается автоматически по транзакциям (в BYN по фиксированным курсам).</p>
              </div>
            </div>

            <form class="form" id="budgetForm" style="margin-bottom:18px; max-width:980px;">
              <div class="form-row">
                <div class="field">
                  <label for="bName">Название *</label>
                  <input class="input" id="bName" name="name" placeholder="Например: Еда на месяц" required />
                </div>
                <div class="field">
                  <label for="bLimit">Лимит / план (BYN) *</label>
                  <input class="input" id="bLimit" name="limit" type="number" min="0.01" step="0.01" placeholder="500" required />
                </div>
              </div>
              <div class="form-row">
                <div class="field">
                  <label for="bMonth">Месяц *</label>
                  <select class="input" id="bMonth" name="month">
                    ${[1,2,3,4,5,6,7,8,9,10,11,12].map(m => `<option value="${m}" ${m===month?'selected':''}>${String(m).padStart(2,'0')}</option>`).join('')}
                  </select>
                </div>
                <div class="field">
                  <label for="bYear">Год *</label>
                  <input class="input" id="bYear" name="year" type="number" min="2000" max="2100" value="${year}" />
                </div>
              </div>
              <div class="field">
                <label for="bCategory">Категория (необязательно)</label>
                <select class="input" id="bCategory" name="categoryId">
                  <option value="">Все категории (общий бюджет)</option>
                  ${state.categories.map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`).join('')}
                </select>
                <div class="field-hint">Если категория выбрана, в факте учитываются только расходы этой категории за выбранный месяц.</div>
              </div>
              <div class="field-error" data-err></div>
              <div><button class="btn btn-primary" type="submit" data-label="Создать бюджет">Создать бюджет</button></div>
            </form>

            <div id="budgetList">
              ${budgets.length ? `
                <div class="table-wrap">
                  <table>
                    <thead><tr><th>Период</th><th>Название</th><th>Категория</th><th>План</th><th>Факт</th><th>Остаток / перерасход</th><th>Выполнение</th><th></th></tr></thead>
                    <tbody>
                      ${budgets.map(b => {
                        const spent = Number(b.fact ?? 0);
                        const limit = Number(b.plan ?? b.limit ?? 0);
                        const left = Number((b.remaining ?? (limit - spent)).toFixed(2));
                        const pct = limit > 0 ? Math.min(999, (spent / limit) * 100) : 0;
                        const over = spent > limit;
                        return `
                          <tr>
                            <td>${String(b.month).padStart(2,'0')}.${b.year}</td>
                            <td style="font-weight:700">${escapeHtml(b.name)}</td>
                            <td>${b.category ? `<span class="pill">${escapeHtml(b.category.name)}</span>` : '<span class="muted">Все категории</span>'}</td>
                            <td>${escapeHtml(fmtMoney(limit, 'BYN'))}</td>
                            <td><span class="amount expense">-${escapeHtml(fmtMoney(spent, 'BYN'))}</span></td>
                            <td><span class="amount ${over ? 'expense' : 'income'}">${over ? '-' : ''}${escapeHtml(fmtMoney(Math.abs(left), 'BYN'))}</span></td>
                            <td style="min-width:170px">
                              <div class="bar-track" style="height:10px"><div class="bar-fill ${over ? 'expense' : 'income'}" style="width:${Math.min(100,pct).toFixed(1)}%"></div></div>
                              <div class="muted" style="font-size:12px;margin-top:4px">${pct.toFixed(0)}% ${over ? '(перерасход)' : ''}</div>
                            </td>
                            <td><button class="btn btn-danger btn-sm" data-del-budget="${escapeHtml(b.id)}">Удалить</button></td>
                          </tr>
                        `;
                      }).join('')}
                    </tbody>
                  </table>
                </div>
              ` : emptyState('Бюджетов пока нет', 'Создайте месячный бюджет (общий или по категории), чтобы контролировать план и факт расходов.', null)}
            </div>
          </div>
        </div>
      `);

      document.getElementById('budgetForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const form = e.target;
        const errEl = form.querySelector('[data-err]');
        errEl.textContent = '';
        const payload = {
          name: form.name.value.trim(),
          limit: Number(form.limit.value),
          month: Number(form.month.value),
          year: Number(form.year.value),
          period: 'month',
          categoryId: form.categoryId.value || null,
        };
        if (!payload.name) { errEl.textContent = 'Введите название бюджета.'; return; }
        if (!payload.limit || payload.limit <= 0) { errEl.textContent = 'Лимит должен быть больше 0.'; return; }
        setFormBusy(form, true);
        try {
          await api('/budgets', { method: 'POST', body: JSON.stringify(payload) });
          toast('Бюджет создан', 'success');
          await renderBudgets(document.getElementById('viewRoot'));
        } catch (err) {
          errEl.textContent = err.message || 'Ошибка сохранения';
          toast(err.message || 'Ошибка сохранения', 'error');
        } finally {
          setFormBusy(form, false);
        }
      });

      root.querySelectorAll('[data-del-budget]').forEach(btn => {
        btn.addEventListener('click', async () => {
          if (!confirm('Удалить бюджет?')) return;
          try {
            await api('/budgets/' + encodeURIComponent(btn.dataset.delBudget), { method: 'DELETE' });
            toast('Бюджет удалён', 'success');
            await renderBudgets(document.getElementById('viewRoot'));
          } catch (err) {
            toast(err.message || 'Не удалось удалить', 'error');
          }
        });
      });
    } catch (err) {
      if (err.status === 401) { location.hash = '#/login'; return; }
      setRoot(root, errorState('Не удалось загрузить бюджеты', err.message, "renderBudgets(document.getElementById('viewRoot'))"));
    }
  }

  // ---------- About ----------
  function renderAbout(root) {
    setRoot(root, `
      <div class="stack">
        <div class="card">
          <div class="card-head">
            <div>
              <h2 class="card-title">О проекте «Где мои деньги»</h2>
              <p class="card-sub">Курсовая работа по дисциплине «Веб-технологии». Вариант 05 — финучёт.</p>
            </div>
          </div>
          <div class="grid-2">
            <div class="card" style="box-shadow:none;">
              <h3 style="margin:0 0 10px; font-size:16px;">Что реализовано</h3>
              <ul class="simple-list">
                <li>JWT-авторизация (регистрация, вход, /me) и роли доступа (только свои данные).</li>
                <li>CRUD для транзакций, счетов, категорий и бюджетов.</li>
                <li>Фильтры, поиск, сортировка и пагинация в списке транзакций.</li>
                <li>Дашборд со сводкой и диаграммой расходов по категориям.</li>
                <li>План‑факт по бюджетам: лимит, факт, остаток/перерасход.</li>
                <li>Мультивалютность (BYN/USD/EUR/RUB) и пересчёт отчётов в базовую валюту BYN.</li>
                <li>OCR-заглушка: загрузка фото чека и автозаполнение формы (демо).</li>
                <li>Импорт/экспорт CSV, состояния loading/error/empty.</li>
                <li>Документация API (OpenAPI/Swagger) и автотесты.</li>
              </ul>
            </div>
            <div class="card" style="box-shadow:none;">
              <h3 style="margin:0 0 10px; font-size:16px;">Технологии</h3>
              <ul class="simple-list">
                <li><strong>Frontend:</strong> HTML, CSS, Vanilla JavaScript (SPA, hash routing).</li>
                <li><strong>Backend:</strong> Node.js, Express, REST API.</li>
                <li><strong>БД:</strong> SQLite + Prisma ORM.</li>
                <li><strong>Безопасность:</strong> bcrypt, JWT, Zod-валидация, ownerId.</li>
                <li><strong>DevOps:</strong> Docker, Kubernetes-манифесты, CI (GitHub Actions).</li>
                <li><strong>Документация:</strong> Swagger UI (/api-docs), OpenAPI (/openapi.yaml).</li>
              </ul>
              <div style="margin-top:14px; display:flex; gap:8px; flex-wrap:wrap;">
                <span class="badge income">SPA</span><span class="badge">REST</span><span class="badge">JWT</span><span class="badge">Prisma</span><span class="badge">Swagger</span><span class="badge">CI</span><span class="badge">K8s</span>
              </div>
            </div>
          </div>
          <div class="card" style="box-shadow:none;">
            <h3 style="margin:0 0 10px; font-size:16px;">Ссылки и демо</h3>
            <p class="muted" style="margin:0 0 10px;">API: <code>/api/*</code> • Swagger: <a href="/api-docs" target="_blank">/api-docs</a> • OpenAPI: <a href="/openapi.yaml" target="_blank">/openapi.yaml</a> • Health: <a href="/health" target="_blank">/health</a></p>
            <p class="muted" style="margin:0;">Демо-аккаунт: <code>demo@gde-dengi.local</code> / <code>demo12345</code>. Второй пользователь: <code>second@gde-dengi.local</code> / <code>second12345</code>.</p>
          </div>
        </div>
      </div>
    `);
  }

  function renderNotFound(root) {
    setRoot(root, `
      <div class="empty-state" style="margin-top:20px;">
        <div class="empty-icon">404</div>
        <h3>Страница не найдена</h3>
        <p>Такого раздела в приложении нет.</p>
        <a class="btn btn-primary" href="#/dashboard">На главную</a>
      </div>
    `);
  }

  // ---------- Init ----------
  async function init() {
    syncAuthUI();
    checkApi();
    setInterval(checkApi, 30000);

    document.getElementById('logoutBtn').addEventListener('click', logout);
    document.getElementById('quickAddBtn').addEventListener('click', () => {
      if (!isAuthed()) { location.hash = '#/login'; toast('Сначала войдите в систему', 'info'); return; }
      location.hash = '#/transactions/new';
    });

    window.addEventListener('hashchange', navigate);

    // restore session user name from token if needed
    if (state.token && !state.user) {
      try {
        const me = await api('/auth/me');
        state.user = me.data || me.user || me;
        localStorage.setItem(USER_KEY, JSON.stringify(state.user));
        syncAuthUI();
      } catch {
        saveAuth('', null);
      }
    }

    if (!location.hash) location.hash = '#/dashboard';
    await navigate();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
