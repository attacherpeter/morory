// ═══════════════════════════════════════════════════
//  app.js — Morory Frontend ↔ Backend Bridge
//  ضع هذا الملف بجانب mororybes_fixed.html
// ═══════════════════════════════════════════════════

const API_BASE = 'http://localhost:3000';

// ── Helper: fetch wrapper ──────────────────────────
async function apiFetch(method, path, body) {
  const token = sessionStorage.getItem('morory_token');
  const opts  = {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {})
    }
  };
  if (body) opts.body = JSON.stringify(body);
  const res  = await fetch(API_BASE + path, opts);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

// ── AUTH ───────────────────────────────────────────

// Override doLogin — login with email/phone + password
window.apiLogin = async function() {
  const inp  = document.getElementById('ll-inp');
  const pass = document.getElementById('ll-pass');
  const val  = (inp  || {}).value || '';
  const pw   = (pass || {}).value || '';

  if (!val || !pw) {
    showToast(lang === 'ar' ? '⚠️ أدخل بياناتك' : '⚠️ Enter your credentials');
    return;
  }
  try {
    const isEmail  = val.includes('@');
    const payload  = isEmail ? { email: val, password: pw } : { phone: val, password: pw };
    const { user, token } = await apiFetch('POST', '/auth/login', payload);

    sessionStorage.setItem('morory_token', token);
    setUser({
      name:  user.full_name,
      email: user.email,
      phone: user.phone,
      nid:   user.national_id
    });
    go('dashboard');
    const firstName = user.full_name.split(' ')[0];
    showToast('✅ ' + (lang === 'ar' ? 'أهلاً ' + firstName + '!' : 'Welcome back, ' + firstName + '!'));
  } catch (err) {
    showToast('❌ ' + (lang === 'ar' ? 'خطأ في البيانات' : err.message));
  }
};

// Override doRegister — create new account
window.doRegister = async function() {
  const name  = (document.getElementById('reg-name')  || {}).value || '';
  const email = (document.getElementById('reg-email') || {}).value || '';
  const phone = (document.getElementById('reg-phone') || {}).value || '';
  const nid   = (document.getElementById('reg-nid')   || {}).value || '';
  const pass  = (document.getElementById('reg-pass')  || {}).value || '';

  if (!name || !email || !phone || !pass) {
    showToast(lang === 'ar' ? '⚠️ من فضلك اكمل البيانات' : '⚠️ Please fill all required fields');
    return;
  }
  try {
    const { user, token } = await apiFetch('POST', '/auth/register', {
      full_name:   name,
      email:       email,
      phone:       phone,
      national_id: nid || undefined,
      password:    pass,
      lang:        lang || 'ar'
    });

    sessionStorage.setItem('morory_token', token);
    setUser({
      name:  user.full_name,
      email: user.email,
      phone: user.phone,
      nid:   user.national_id
    });
    go('dashboard');
    const firstName = user.full_name.split(' ')[0];
    showToast('🎉 ' + (lang === 'ar' ? 'تم إنشاء الحساب! أهلاً ' + firstName : 'Account created! Welcome, ' + firstName + '!'));
  } catch (err) {
    showToast('❌ ' + err.message);
  }
};

// Logout
window.apiLogout = function() {
  sessionStorage.removeItem('morory_token');
  sessionStorage.removeItem('morory_user');
  const loginTab = document.getElementById('auth-tab-login');
  if (loginTab && typeof setAuthTab === 'function') setAuthTab('login', loginTab);
  go('login');
  showToast(lang === 'ar' ? '👋 تم تسجيل الخروج' : '👋 Signed out');
};

// ── ACCIDENTS ─────────────────────────────────────

// Load accidents from DB into the UI list
window.loadAccidents = async function() {
  try {
    const accidents = await apiFetch('GET', '/accidents');
    const listEl = document.getElementById('acc-list-inner');
    if (!listEl || !accidents.length) return;

    listEl.innerHTML = accidents.map(function(a) {
      const statusColor = {
        resolved: 'var(--em)', submitted: 'var(--gold)',
        under_review: 'var(--sky)', closed: 'var(--t3)',
        under_investigation: 'var(--vio)', draft: 'var(--t3)'
      }[a.status] || 'var(--t3)';

      return `<div class="ar" onclick="openAccById('${a.id}')">
        <div>
          <div class="ar-loc">📍 ${a.location_desc || 'Unknown location'}</div>
          <div class="ar-dt">${new Date(a.accident_at).toLocaleDateString('ar-EG')} · ${a.make} ${a.model}</div>
          <div class="ar-amt">${a.damage_amount ? 'EGP ' + Number(a.damage_amount).toLocaleString() : '—'}</div>
        </div>
        <span class="bdg" style="background:transparent;border-color:${statusColor};color:${statusColor}">${a.status.replace('_',' ')}</span>
      </div>`;
    }).join('');
  } catch (e) {
    console.error('loadAccidents:', e);
  }
};

// Open accident by real DB id
window.openAccById = async function(id) {
  try {
    const a = await apiFetch('GET', '/accidents/' + id);
    document.getElementById('acc-list').style.display = 'none';
    document.getElementById('acc-detail').style.display = 'block';

    document.getElementById('ai-conf').textContent =
      '🤖 AI ANALYSIS — ' + (a.ai_fault_score || '—') + '% CONFIDENCE';

    document.getElementById('acc-dg').innerHTML = [
      ['Date',     new Date(a.accident_at).toLocaleDateString()],
      ['Location', a.location_desc || '—'],
      ['Status',   a.status],
      ['Photos',   (a.photos||[]).length + ' uploaded'],
      ['Ref',      a.ref_number],
      ['GPS',      a.latitude ? '📍 Tagged' : '—']
    ].map(r => `<div><div class="dl">${r[0]}</div><div class="dv">${r[1]}</div></div>`).join('');

    document.getElementById('acc-ag').innerHTML = [
      ['Damage Estimate', a.damage_amount ? 'EGP ' + Number(a.damage_amount).toLocaleString() : '—', 'var(--rose)'],
      ['Fault %',         (a.fault_percent || '—') + '%',      'var(--gold)'],
      ['AI Damage Est',   a.ai_damage_est  ? 'EGP ' + Number(a.ai_damage_est).toLocaleString() : '—', 'var(--vio)'],
      ['Other Party',     a.other_party_plate || '—',           'var(--em)']
    ].map(r => `<div class="ai-it"><div class="dl">${r[0]}</div><div class="ai-v" style="color:${r[2]}">${r[1]}</div></div>`).join('');
  } catch (e) {
    showToast('❌ ' + (lang === 'ar' ? 'تعذر تحميل الحادث' : 'Failed to load accident'));
  }
};

// ── NOTIFICATIONS ─────────────────────────────────

window.loadNotifications = async function() {
  try {
    const notifs  = await apiFetch('GET', '/notifications');
    const unread  = await apiFetch('GET', '/notifications/unread-count');

    // Update badge
    const badge = document.getElementById('notif-badge');
    if (badge) {
      badge.textContent = unread.count || '';
      badge.style.display = unread.count ? 'flex' : 'none';
    }

    // Render notifications list if screen exists
    const el = document.getElementById('notif-list');
    if (!el || !notifs.length) return;
    el.innerHTML = notifs.map(function(n) {
      const icon = { accident_update:'🚗', claim_update:'📋', reminder:'⏰', ai_result:'🤖', system:'🔔' }[n.type] || '🔔';
      return `<div class="ar" onclick="markNotifRead('${n.id}',this)" style="${n.is_read?'opacity:.6':''}">
        <div>
          <div class="ar-loc">${icon} ${n.title}</div>
          <div class="ar-dt">${n.body}</div>
          <div class="ar-dt" style="margin-top:4px">${new Date(n.sent_at).toLocaleString()}</div>
        </div>
        ${!n.is_read ? '<span class="bdg bg-g" style="flex-shrink:0">جديد</span>' : ''}
      </div>`;
    }).join('');
  } catch (e) {
    console.error('loadNotifications:', e);
  }
};

window.markNotifRead = async function(id, el) {
  try {
    await apiFetch('PATCH', '/notifications/' + id + '/read');
    if (el) el.style.opacity = '0.6';
    loadNotifications();
  } catch(e) {}
};

// ── AUTO-LOAD on screen navigation ────────────────
(function patchGo() {
  var _origGo = window.go;
  window.go = function(key) {
    if (typeof _origGo === 'function') _origGo(key);
    if (key === 'sacc')   setTimeout(loadAccidents,    100);
    if (key === 'snotif') setTimeout(loadNotifications, 100);
  };
})();

// ── RESTORE session on page load ──────────────────
(function restoreSession() {
  var token = sessionStorage.getItem('morory_token');
  var user  = sessionStorage.getItem('morory_user');
  if (token && user && typeof applyUserToUI === 'function') {
    try { applyUserToUI(JSON.parse(user)); } catch(e) {}
  }
})();
