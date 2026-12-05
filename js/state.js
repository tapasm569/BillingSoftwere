const CLIENT_ID = 'cli_' + Math.random().toString(36).slice(2, 10);
const LOCAL_PREFIX = 'retail_pos_v5_';
const SAVED_USER_KEY = 'retail_pos_logged_user_v5';
const LINKED_STORE_KEY = 'retail_pos_linked_store_uid';
const LOCAL_API_KEY = 'retail_pos_gst_apikey_local';

let IS_SALESPERSON_APP = new URLSearchParams(window.location.search).get('app') === 'salesperson';
let currentUser = null;
let activeSalesperson = null; saveSpSession(null);
let pinLocked = false;
let syncLabel = 'Offline (Local)';
let syncState = 'warn';
let syncTimer = null;
let diskBackupTimer = null;
let isApplyingRemote = false;
let cloudHasPending = false;
let cloudAuthVerified = false;
let lastLocalBackupSnap = null;
let modalOpen = false;

const GST_STATES = {
  '01':'Jammu & Kashmir','02':'Himachal Pradesh','03':'Punjab','04':'Chandigarh',
  '05':'Uttarakhand','06':'Haryana','07':'Delhi','08':'Rajasthan','09':'Uttar Pradesh',
  '10':'Bihar','11':'Sikkim','12':'Arunachal Pradesh','13':'Nagaland','14':'Manipur',
  '15':'Mizoram','16':'Tripura','17':'Meghalaya','18':'Assam','19':'West Bengal',
  '20':'Jharkhand','21':'Odisha','22':'Chhattisgarh','23':'Madhya Pradesh','24':'Gujarat',
  '26':'Dadra & Nagar Haveli and Daman & Diu','27':'Maharashtra','29':'Karnataka',
  '30':'Goa','31':'Lakshadweep','32':'Kerala','33':'Tamil Nadu','34':'Puducherry',
  '35':'Andaman & Nicobar','36':'Telangana','37':'Andhra Pradesh','38':'Ladakh'
};

function normState(s) {
  return String(s || '').trim().toLowerCase().replace(/[^a-z]/g, '');
}

function stateOptionsHtml(selectedState) {
  const normSel = normState(selectedState);
  return Object.values(GST_STATES).map(name =>
    `<option value="${esc(name)}" ${normState(name) === normSel ? 'selected' : ''}>${esc(name)}</option>`
  ).join('');
}

function thumb(txt, bg, fg = '#fff') {
  const safeTxt = String(txt || 'ITM').replace(/[^A-Z0-9]/gi, '').slice(0, 3) || 'ITM';
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" rx="5" fill="${bg}"/><text x="20" y="24" text-anchor="middle" fill="${fg}" font-family="sans-serif" font-size="11" font-weight="700">${safeTxt}</text></svg>`
  );
}

function safeImgSrc(src, fallbackLabel = 'ITM') {
  const s = String(src || '').trim();
  if (/^data:image\/(png|jpeg|jpg|webp|svg\+xml);/i.test(s)) return esc(s);
  return esc(thumb(fallbackLabel.slice(0, 3).toUpperCase(), '#3f62e0'));
}

function genDocId(prefix) {
  const cCode = (st?.store?.counterCode || 'C1').replace(/[^A-Z0-9]/gi, '').toUpperCase();
  const ts = Date.now().toString(36).toUpperCase().slice(-5);
  const rnd = Math.random().toString(36).toUpperCase().slice(2, 4);
  return `${prefix}${cCode}-${ts}${rnd}`;
}

function blankInvoiceTab(id, title) {
  return {
    id, type: 'invoice', title,
    customerId: 'c0', priceListId: 'pl-std', deliveryMode: '', shipTo: '', salesperson: '',
    billDiscPct: 0, autoRound: true, taxInclusive: false, notes: '', redeemPoints: 0, useCredits: 0,
    items: []
  };
}

function defaultState() {
  return {
    shell: 'pos', officePage: 'items',
    officeReport: 'Sales by Item', reportDateFrom: '', reportDateTo: '',
    itemFilter: 'Active Items', pkgFilter: 'All Packages', poFilter: 'All', billFilter: 'All',
    dueFilter: 'All',
    selectedCustId: '', custSubTab: 'overview', selectedVendorId: '', vendorSubTab: 'overview',
    selectedSessionId: '', sessionSubTab: 'overview', sidebarCollapsed: false,
    navOpen: { inventory: true, sales: true, purchases: true, reportsSales: true },
    store: {
      setupDone: false,
      name: '', branch: 'Main Branch', register: 'Default Register', counterCode: 'C1',
      cashier: '', cashierPin: '', cashierRole: 'Owner',
      address: '', phone: '', gstin: '', state: 'West Bengal',
      prefix: 'INV-', receiptPaper: '80mm', footer: 'Thank you for shopping with us!',
      allowNegativeStock: false, loyaltyEarnPct: 1,
      gstApiProvider: 'gstinapi',
      _updatedAt: 0
    },
    itemGroups: [],
    salespersons: [],
    priceLists: [
      { id: 'pl-std', name: 'Standard Retail', mode: 'markup', pct: 0 },
      { id: 'pl-whl', name: 'Wholesale (-10%)', mode: 'discount', pct: 10 },
      { id: 'pl-vip', name: 'VIP Member (-5%)', mode: 'discount', pct: 5 }
    ],
    compositeItems: [],
    conflicts: [],
    posTabs: [blankInvoiceTab('pt-1', 'Sales Invoice')],
    activePosTabId: 'pt-1',
    heldCarts: [],
    items: [],
    customers: [
      { id:'c0', name:'Walk-in Customer', phone:'', email:'', gstin:'', state:'', address:'', receivables:0, credits:0, loyalty:0, type:'Individual', terms:'Due On Receipt', comments:[] }
    ],
    packages: [],
    salesOrders: [],
    invoices: [],
    customerPayments: [],
    returns: [],
    creditNotes: [],
    adjustments: [],
    vendors: [],
    purchaseOrders: [],
    purchaseReceives: [],
    bills: [],
    paymentsMade: [],
    vendorCredits: [],
    sessions: []
  };
}

let st = defaultState();

function localKey(uid) { return LOCAL_PREFIX + (uid || (currentUser ? currentUser.uid : 'guest')); }
function getLocalGstApiKey() { try { return localStorage.getItem(LOCAL_API_KEY) || ''; } catch (e) { return ''; } }
function setLocalGstApiKey(k) { try { localStorage.setItem(LOCAL_API_KEY, k || ''); } catch (e) {} }

function loadLocal(uid) {
  try {
    const raw = localStorage.getItem(localKey(uid));
    if (raw) {
      const parsed = JSON.parse(raw);
      const merged = Object.assign(defaultState(), parsed);
      merged.store = Object.assign(defaultState().store, parsed.store || {});
      delete merged.store.gstApiKey;
      if (!merged.customers || !merged.customers.some(c => c.id === 'c0')) {
        merged.customers = [defaultState().customers[0], ...(merged.customers || [])];
      }
      if (!merged.posTabs || !merged.posTabs.length) {
        merged.posTabs = [blankInvoiceTab('pt-1', 'Sales Invoice')];
        merged.activePosTabId = 'pt-1';
      }
      return merged;
    }
  } catch (e) {}
  return defaultState();
}

const dirtyRecords = new Set();
const deletedRecords = [];

function markDirty(collectionName, id) {
  if (id) dirtyRecords.add(`${collectionName}:${id}`);
}
function markDeleted(collectionName, id) {
  if (id) {
    dirtyRecords.delete(`${collectionName}:${id}`);
    deletedRecords.push({ colName: collectionName, id: String(id) });
  }
}

function save(dirtyHints = []) {
  if (!currentUser) return;
  dirtyHints.forEach(([col, id]) => markDirty(col, id));
  const serialized = JSON.stringify(st);

  try { localStorage.setItem(localKey(currentUser.uid), serialized); } catch (e) {}

  // Debounce disk backups so UI navigation never triggers synchronous disk churn
  if (window.posAPI?.saveBackup) {
    clearTimeout(diskBackupTimer);
    diskBackupTimer = setTimeout(() => {
      window.posAPI.saveBackup(serialized).catch(() => {});
    }, 2000);
  }

  // Only schedule cloud sync when actual records or deletions are queued
  if (window.fbBridge && !isApplyingRemote && (dirtyRecords.size > 0 || deletedRecords.length > 0)) {
    cloudHasPending = true;
    refreshSyncBadge();
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => flushDirtyToCloud(), 500);
  }
}

async function flushDirtyToCloud(forceAll = false) {
  if (!currentUser || !window.fbBridge) return;
  if (forceAll) {
    markDirty('settings', 'main');
    const cols = ['items','customers','salesOrders','invoices','customerPayments','returns','creditNotes','adjustments','vendors','purchaseOrders','purchaseReceives','bills','paymentsMade','vendorCredits','sessions','packages'];
    cols.forEach(c => (st[c] || []).forEach(r => { if (r && r.id && !(c === 'customers' && r.id === 'c0')) markDirty(c, r.id); }));
  }
  if (dirtyRecords.size === 0 && deletedRecords.length === 0) {
    cloudHasPending = false;
    refreshSyncBadge();
    return;
  }
  if (!navigator.onLine) { refreshSyncBadge(); return; }
  try {
    await window.fbBridge.syncRecords(currentUser.uid, st, dirtyRecords, deletedRecords, CLIENT_ID);
    dirtyRecords.clear();
    cloudHasPending = false;
    refreshSyncBadge();
  } catch (err) {
    syncLabel = 'Sync Error';
    syncState = 'err';
    refreshSyncBadge();
  }
}

function refreshSyncBadge() {
  if (!navigator.onLine) {
    syncLabel = cloudHasPending ? 'Offline (Queued)' : 'Offline (Local)';
    syncState = 'warn';
  } else if (!cloudAuthVerified && !isSalespersonMode()) {
    syncLabel = 'Re-auth Required';
    syncState = 'err';
  } else if (cloudHasPending) {
    syncLabel = 'Syncing...';
    syncState = 'warn';
  } else {
    syncLabel = 'Cloud Synced';
    syncState = 'ok';
  }
  const chip = document.getElementById('sync-chip-el');
  if (chip) {
    chip.className = 'sync-chip' + (syncState === 'ok' ? '' : ' ' + syncState);
    chip.innerHTML = `<span class="dot"></span><span>${esc(syncLabel)}</span>`;
  }
}

function fmt(n) { return '₹' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function fmtRs(n) { return 'Rs.' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function esc(s) {
  if (s === null || s === undefined) return '';
  return String(s).replace(/[&<>"']/g, m => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m]));
}
function todayStr() { return new Date().toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' }); }
function todayISO() { return new Date().toISOString().slice(0, 10); }
function activePosTab() { return st.posTabs.find(t => t.id === st.activePosTabId) || st.posTabs[0]; }
function getCust(id) { return st.customers.find(c => c.id === id) || st.customers[0]; }
function getVendor(id) { return st.vendors.find(v => v.id === id) || st.vendors[0]; }
function getItem(id) { return st.items.find(i => i.id === id); }
function openSession() { return st.sessions.find(s => s.status === 'Open'); }
function vendorPayable(vid) {
  return +(st.bills.filter(b => b.vendorId === vid && b.status !== 'Void' && b.status !== 'Draft').reduce((s, b) => s + Number(b.balance || 0), 0)).toFixed(2);
}
function storeInitials() { return esc((st.store.name || 'RP').split(/\s+/).map(w => w[0]).join('').slice(0,2).toUpperCase() || 'RP'); }

function avatarHtml() {
  const init = (currentUser?.displayName || currentUser?.email || st.store.cashier || 'RP').replace(/[^a-zA-Z0-9]/g, '').slice(0, 2).toUpperCase() || 'RP';
  const url = currentUser?.photoURL || '';
  if (url && /^https?:\/\//i.test(url)) {
    return `<img src="${esc(url)}" alt="${esc(init)}" data-fallback="${esc(init)}" referrerpolicy="no-referrer" crossorigin="anonymous" onerror="this.parentElement.textContent=this.dataset.fallback">`;
  }
  return esc(init);
}

function toast(msg, kind = '') {
  const el = document.createElement('div');
  el.className = 'toast ' + kind;
  el.textContent = msg;
  document.getElementById('toasts').appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = '0.25s'; setTimeout(() => el.remove(), 250); }, 2800);
}

function validateGstinChecksum(gstin) {
  const g = String(gstin || '').trim().toUpperCase();
  if (!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(g)) return false;
  const chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const prod = chars.indexOf(g[i]) * (i % 2 === 0 ? 1 : 2);
    sum += Math.floor(prod / 36) + (prod % 36);
  }
  return g[14] === chars[(36 - (sum % 36)) % 36];
}

async function fetchGstinDetails(gstinInputId, prefix = 'vm') {
  const gstin = document.getElementById(gstinInputId).value.trim().toUpperCase();
  const statusEl = document.getElementById('gst-fetch-status');
  const isSandbox = gstin === '00AAAAA0000A1ZT';
  if (!isSandbox && !validateGstinChecksum(gstin)) {
    toast('Invalid 15-digit GSTIN (check digit failed)', 'err');
    if (statusEl) statusEl.innerHTML = '<span style="color:var(--red)">Invalid GSTIN format or check digit</span>';
    return;
  }
  const stateFromCode = GST_STATES[gstin.slice(0, 2)] || st.store.state;
  const key = getLocalGstApiKey().trim();
  const provider = st.store.gstApiProvider || 'gstinapi';
  if (statusEl) statusEl.innerHTML = '<span style="color:var(--blue)">Fetching details...</span>';

  try {
    let data = null;
    if ((provider === 'gstportal' || !key) && window.posAPI?.gstPortalCaptcha) {
      await openInlineGstCaptcha(gstin, prefix, stateFromCode);
      return;
    }
    if (!key) {
      data = { tradeName: '', legalName: '', state: stateFromCode, address: '', status: 'Valid Checksum (Free CAPTCHA lookup available in Windows App)' };
    } else if (window.posAPI?.lookupGstin) {
      data = await window.posAPI.lookupGstin({ provider, apiKey: key, gstin });
    } else if (provider === 'gstinapi') {
      const res = await fetch(`https://www.gstinapi.in/v1/gstin/${encodeURIComponent(gstin)}`, { headers: { 'x-api-key': key } });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Lookup failed');
      const d = json.data || json;
      data = { tradeName: d.trade_name || d.legal_name || '', legalName: d.legal_name || '', state: GST_STATES[d.state_code] || stateFromCode, address: [d.address, d.pincode].filter(Boolean).join(', '), status: d.status || 'Active' };
    } else if (provider === 'appyflow') {
      const res = await fetch(`https://appyflow.in/api/verifyGST?gstNo=${encodeURIComponent(gstin)}&key_secret=${encodeURIComponent(key)}`);
      const json = await res.json();
      if (json.error) throw new Error(json.message || 'AppyFlow error');
      const info = json.taxpayerInfo || {}, a = info.pradr?.addr || {};
      data = { tradeName: info.tradeNam || info.lgnm || '', legalName: info.lgnm || '', state: a.stcd || stateFromCode, address: [a.bno, a.bnm, a.flno, a.st, a.loc, a.dst, a.stcd, a.pncd].filter(Boolean).join(', '), status: info.sts || 'Active' };
    } else {
      const res = await fetch(`https://sheet.gstincheck.co.in/check/${encodeURIComponent(key)}/${encodeURIComponent(gstin)}`);
      const json = await res.json();
      if (!json.flag) throw new Error(json.message || 'GSTIN not found');
      const d = json.data || {};
      data = { tradeName: d.tradeNam || d.lgnm || '', legalName: d.lgnm || '', state: d.pradr?.addr?.stcd || stateFromCode, address: d.pradr?.adr || '', status: d.sts || 'Active' };
    }

    if (data.tradeName && document.getElementById(`${prefix}-n`)) document.getElementById(`${prefix}-n`).value = data.tradeName;
    if (data.legalName && document.getElementById(`${prefix}-co`)) document.getElementById(`${prefix}-co`).value = data.legalName;
    if (data.state && document.getElementById(`${prefix}-st`)) document.getElementById(`${prefix}-st`).value = data.state;
    if (data.address && document.getElementById(`${prefix}-ad`)) document.getElementById(`${prefix}-ad`).value = data.address;

    const cancelled = String(data.status).toLowerCase().includes('cancel');
    if (statusEl) statusEl.innerHTML = `<span style="color:${cancelled?'var(--red)':'var(--green)'};font-weight:600">${esc(data.status)} • PAN: ${gstin.slice(2,12)} • State: ${esc(data.state)}</span>`;
    toast(key ? `Loaded GSTIN details for ${data.tradeName || gstin}` : `Valid GSTIN — State set to ${stateFromCode}`, cancelled ? 'warn' : 'ok');
  } catch (err) {
    if (statusEl) statusEl.innerHTML = `<span style="color:var(--red)">${esc(err.message)}</span>`;
    toast('GST Lookup error: ' + err.message, 'err');
  }
}

function parseCsvRow(line) {
  const out = [];
  let cur = '', inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') { cur += '"'; i++; }
      else inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function exportCSV(which) {
  const rows = which === 'items'
    ? [['Name','SKU','Barcode','HSN','Unit','Category','Brand','PurchaseRate','SellingRate','Stock','Reorder','TaxRate'], ...st.items.map(i=>[i.name,i.sku,i.barcode,i.hsn||'',i.unit||'PCS',i.category,i.brand,i.purchaseRate,i.sellingRate,i.stock,i.reorder,i.taxRate])]
    : [['PO#','Date','Vendor','Status','Total'], ...st.purchaseOrders.map(p=>[p.id,p.date,getVendor(p.vendorId).name,p.status,p.total])];
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([rows.map(r=>r.map(v=>`"${String(v ?? '').replace(/"/g,'""')}"`).join(',')).join('\n')], { type:'text/csv' }));
  a.download = `retail-pos-${which}-${todayISO()}.csv`;
  a.click();
}

function openImportItemsCSVModal() {
  openModal('Import Items from CSV', `
    <p style="font-size:12px;color:var(--muted)">CSV columns: <code>Name, SKU, Barcode, HSN, Unit, Category, Brand, PurchaseRate, SellingRate, Stock, Reorder, TaxRate</code></p>
    <input id="csv-file-inp" type="file" accept=".csv,text/csv">
  `, `<button type="button" class="btn-line" onclick="closeModal()">Cancel</button><button type="button" class="btn-blue" onclick="processItemsCSV()">Import Items</button>`);
}

function processItemsCSV() {
  const file = document.getElementById('csv-file-inp')?.files?.[0];
  if (!file) return toast('Choose a CSV file first', 'err');
  const reader = new FileReader();
  reader.onload = () => {
    const lines = String(reader.result || '').split(/\r?\n/).filter(l => l.trim());
    if (lines.length < 2) return toast('CSV has no data rows', 'err');
    let added = 0, skipped = 0;
    const hints = [];
    for (let idx = 1; idx < lines.length; idx++) {
      const cols = parseCsvRow(lines[idx]);
      const name = cols[0];
      if (!name) continue;
      const sku = cols[1] || '', barcode = cols[2] || '';
      if ((sku && st.items.some(x => x.sku && x.sku.toLowerCase() === sku.toLowerCase())) ||
          (barcode && st.items.some(x => x.barcode && x.barcode === barcode))) {
        skipped++; continue;
      }
      const id = genDocId('ITM-');
      st.items.unshift({
        id, name, sku, barcode, hsn: cols[3] || '', unit: cols[4] || 'PCS',
        category: cols[5] || 'General', brand: cols[6] || '', manufacturer: cols[6] || '',
        account: 'Sales', status: 'Active',
        purchaseRate: Math.max(0, parseFloat(cols[7]) || 0),
        sellingRate: Math.max(0, parseFloat(cols[8]) || 0),
        stock: Math.max(0, parseFloat(cols[9]) || 0),
        reorder: Math.max(0, parseFloat(cols[10]) || 5),
        taxRate: Math.min(100, Math.max(0, parseFloat(cols[11]) || 0)),
        img: thumb(name.slice(0,3).toUpperCase(), '#3f62e0')
      });
      hints.push(['items', id]);
      added++;
    }
    closeModal();
    render(hints);
    toast(`Imported ${added} items${skipped ? ` (${skipped} duplicates skipped)` : ''}`, 'ok');
  };
  reader.readAsText(file);
}

function backupJSON() {
  const copy = JSON.parse(JSON.stringify(st));
  delete copy.store?.gstApiKey;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(copy, null, 2)], { type:'application/json' }));
  a.download = `retail-pos-backup-${todayISO()}.json`;
  a.click();
}

function openRestoreBackupModal() {
  openModal('Restore from JSON Backup', `
    <p style="font-size:12px;color:var(--muted)">Select a previously exported <code>retail-pos-backup-*.json</code> file to restore your store data locally and queue cloud sync.</p>
    <input id="restore-file-inp" type="file" accept=".json,application/json">
  `, `<button type="button" class="btn-line" onclick="closeModal()">Cancel</button><button type="button" class="btn-blue" onclick="processRestoreBackup()">Restore Backup</button>`);
}

function processRestoreBackup() {
  const file = document.getElementById('restore-file-inp')?.files?.[0];
  if (!file) return toast('Choose a JSON backup file first', 'err');
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result || '{}'));
      if (!parsed.store || !Array.isArray(parsed.items)) throw new Error('Invalid Retail POS backup format');
      lastLocalBackupSnap = JSON.stringify(st);
      const base = defaultState();
      st = Object.assign(base, parsed);
      st.store = Object.assign(base.store, parsed.store || {}, { _updatedAt: Date.now() });
      delete st.store.gstApiKey;
      st.store.setupDone = true;

      const cols = ['items','customers','salesOrders','invoices','customerPayments','returns','creditNotes','adjustments','vendors','purchaseOrders','purchaseReceives','bills','paymentsMade','vendorCredits','sessions','packages'];
      const hints = [['settings', 'main']];
      cols.forEach(c => {
        (st[c] || []).forEach(rec => {
          if (rec && rec.id && !(c === 'customers' && rec.id === 'c0')) hints.push([c, rec.id]);
        });
      });

      closeModal();
      render(hints);
      toast('Backup restored successfully!', 'ok');
    } catch (err) {
      toast('Restore failed: ' + err.message, 'err');
    }
  };
  reader.readAsText(file);
}

function isSalespersonMode() {
  const sp = (typeof activeSalesperson !== 'undefined' && activeSalesperson && activeSalesperson.username)
    ? activeSalesperson
    : loadSpSession();
  return Boolean((typeof IS_SALESPERSON_APP !== 'undefined' && IS_SALESPERSON_APP) || (sp && sp.username));
}

function applyAuthModeUI() {
  const titleEl = document.getElementById('auth-app-title');
  const descEl = document.getElementById('auth-app-desc');
  const oPanel = document.getElementById('owner-login-panel');
  const sPanel = document.getElementById('sales-login-panel');
  if (IS_SALESPERSON_APP) {
    if (titleEl) titleEl.textContent = 'Retail POS — Salesperson';
    if (descEl) descEl.textContent = 'Sales-only counter terminal. Sign in with the credentials provided by your store owner.';
    if (oPanel) oPanel.remove();
    if (sPanel) sPanel.style.display = 'block';
  } else {
    if (titleEl) titleEl.textContent = 'Retail POS — Owner';
    if (descEl) descEl.textContent = 'Sign in with your Google account to manage your store, inventory, and billing.';
    if (sPanel) sPanel.remove();
    if (oPanel) oPanel.style.display = 'block';
  }
}
applyAuthModeUI();

function findStoreWithSalesperson(username, password, storeCodeOverride = '') {
  const uNorm = String(username || '').trim().toLowerCase();
  const pass = String(password || '');
  const matchInCur = (st.salespersons || []).find(sp =>
    sp.active !== false &&
    String(sp.username || '').trim().toLowerCase() === uNorm &&
    String(sp.password || '') === pass
  );
  if (matchInCur) return { sp: matchInCur, uid: currentUser?.uid || storeCodeOverride || null, stateObj: st };

  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k || !k.startsWith(LOCAL_PREFIX)) continue;
    const uid = k.slice(LOCAL_PREFIX.length);
    if (storeCodeOverride && uid !== storeCodeOverride) continue;
    try {
      const data = JSON.parse(localStorage.getItem(k));
      const found = (data.salespersons || []).find(sp =>
        sp.active !== false &&
        String(sp.username || '').trim().toLowerCase() === uNorm &&
        String(sp.password || '') === pass
      );
      if (found) {
        return { sp: found, uid, stateObj: Object.assign(defaultState(), data) };
      }
    } catch (_) {}
  }
  return null;
}

function loginAsSalesperson() {
  const storeCodeInp = (document.getElementById('sp-login-store')?.value || '').trim() || (localStorage.getItem(LINKED_STORE_KEY) || '').trim();
  const userInp = (document.getElementById('sp-login-user')?.value || '').trim();
  const passInp = document.getElementById('sp-login-pass')?.value || '';
  const msg = document.getElementById('auth-status-msg');

  if (!userInp || !passInp) {
    if (msg) { msg.textContent = 'Enter Salesperson Login ID and Password.'; msg.style.color = 'var(--red)'; }
    return toast('Enter Salesperson ID and Password', 'err');
  }

  const res = findStoreWithSalesperson(userInp, passInp, storeCodeInp);
  if (!res && storeCodeInp) {
    try { localStorage.setItem(LINKED_STORE_KEY, storeCodeInp); } catch (_) {}
    currentUser = { uid: storeCodeInp, email: '', displayName: userInp, photoURL: '' };
    st = loadLocal(storeCodeInp);
    activeSalesperson = { id: 'SP-LINK', name: userInp, username: userInp }; saveSpSession(activeSalesperson);
    st.shell = 'pos';
    if (activePosTab().type === 'invoice') activePosTab().salesperson = userInp;
    document.getElementById('auth-screen').classList.add('hidden');
    document.getElementById('setup-screen').classList.add('hidden');
    render();
    if (window.subscribeStoreForUid) window.subscribeStoreForUid(storeCodeInp);
    focusScan();
    return toast('Linked to Store & Logged in as ' + userInp, 'ok');
  }

  if (!res) {
    if (msg) { msg.textContent = 'Invalid credentials or enter Store Link Code first.'; msg.style.color = 'var(--red)'; }
    return toast('Invalid salesperson credentials', 'err');
  }

  if (res.uid) {
    try { localStorage.setItem(LINKED_STORE_KEY, res.uid); } catch (_) {}
    currentUser = { uid: res.uid, email: currentUser?.email || '', displayName: res.sp.name, photoURL: '' };
    st = res.stateObj;
  }
  activeSalesperson = { id: res.sp.id, name: res.sp.name, username: res.sp.username }; saveSpSession(activeSalesperson);
  st.shell = 'pos';
  if (activePosTab().type === 'invoice') activePosTab().salesperson = res.sp.name;
  document.getElementById('auth-screen').classList.add('hidden');
  document.getElementById('setup-screen').classList.add('hidden');
  render();
  if (res.uid && window.subscribeStoreForUid) window.subscribeStoreForUid(res.uid);
  focusScan();
  toast('Logged in as Salesperson: ' + res.sp.name, 'ok');
}

function logoutSalespersonToLogin() {
  activeSalesperson = null; saveSpSession(null);
  const passEl = document.getElementById('sp-login-pass');
  if (passEl) passEl.value = '';
  document.getElementById('auth-screen').classList.remove('hidden');
  applyAuthModeUI();
}

/* ==================== ZOHO POS CSV MIGRATION WIZARD ==================== */
function openZohoMigrationModal() {
  openModal('Migrate Data from Zoho POS', `
    <p style="font-size:12px;color:var(--muted);line-height:1.45">
      Export your CSV files from <b>Zoho POS</b> (Items, Customers, Vendors) and upload them below.
      Columns are auto-detected from Zoho's standard export format.
    </p>
    <div style="display:flex;flex-direction:column;gap:10px;margin-top:6px">
      <div style="border:1px solid var(--border);border-radius:6px;padding:10px;background:var(--bg-sub)">
        <div style="font-weight:600;margin-bottom:4px">1. Zoho POS Items CSV</div>
        <div style="display:flex;gap:8px;align-items:center">
          <input id="zm-items-file" type="file" accept=".csv,text/csv" style="flex:1">
          <button type="button" class="btn-blue" onclick="importZohoCSV('items')">Import Items</button>
        </div>
      </div>

      <div style="border:1px solid var(--border);border-radius:6px;padding:10px;background:var(--bg-sub)">
        <div style="font-weight:600;margin-bottom:4px">2. Zoho POS Customers CSV</div>
        <div style="display:flex;gap:8px;align-items:center">
          <input id="zm-cust-file" type="file" accept=".csv,text/csv" style="flex:1">
          <button type="button" class="btn-blue" onclick="importZohoCSV('customers')">Import Customers</button>
        </div>
      </div>

      <div style="border:1px solid var(--border);border-radius:6px;padding:10px;background:var(--bg-sub)">
        <div style="font-weight:600;margin-bottom:4px">3. Zoho POS Vendors CSV</div>
        <div style="display:flex;gap:8px;align-items:center">
          <input id="zm-vend-file" type="file" accept=".csv,text/csv" style="flex:1">
          <button type="button" class="btn-blue" onclick="importZohoCSV('vendors')">Import Vendors</button>
        </div>
      </div>

      <div id="zm-log" style="font-size:12px;color:var(--green);min-height:18px"></div>
    </div>
  `, `<button type="button" class="btn-line" onclick="closeModal()">Done</button>`, true);
}

function zohoCol(rowObj, candidates) {
  for (const c of candidates) {
    const k = c.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (rowObj[k] !== undefined && String(rowObj[k]).trim() !== '') {
      return String(rowObj[k]).trim();
    }
  }
  return '';
}

function parseZohoNum(val, fallback = 0) {
  const cleaned = String(val || '').replace(/[^0-9.-]/g, '');
  const n = parseFloat(cleaned);
  return Number.isFinite(n) ? n : fallback;
}

function resolveZohoState(raw) {
  const s = String(raw || '').trim();
  if (!s) return st.store.state || 'West Bengal';
  // Match 2-digit GST state code prefix if present (e.g. "19-West Bengal" or "WB")
  const codeMatch = s.match(/^(\d{2})/);
  if (codeMatch && GST_STATES[codeMatch[1]]) return GST_STATES[codeMatch[1]];
  const norm = normState(s);
  const found = Object.values(GST_STATES).find(v => normState(v) === norm || normState(v).includes(norm));
  return found || st.store.state || 'West Bengal';
}

function importZohoCSV(kind) {
  const inputId = kind === 'items' ? 'zm-items-file' : kind === 'customers' ? 'zm-cust-file' : 'zm-vend-file';
  const file = document.getElementById(inputId)?.files?.[0];
  if (!file) return toast(`Select a Zoho ${kind} CSV file first`, 'err');

  const reader = new FileReader();
  reader.onload = () => {
    const text = String(reader.result || '').replace(/^\uFEFF/, '');
    const lines = text.split(/\r?\n/).filter(l => l.trim());
    if (lines.length < 2) return toast('CSV file has no data rows', 'err');

    const rawHeaders = parseCsvRow(lines[0]);
    const normHeaders = rawHeaders.map(h => h.toLowerCase().replace(/[^a-z0-9]/g, ''));

    let added = 0, skipped = 0;
    const hints = [];

    for (let i = 1; i < lines.length; i++) {
      const cols = parseCsvRow(lines[i]);
      const row = {};
      normHeaders.forEach((h, idx) => { row[h] = cols[idx] ?? ''; });

      if (kind === 'items') {
        const name = zohoCol(row, ['Item Name', 'Name', 'Product Name']);
        if (!name) continue;
        const sku = zohoCol(row, ['SKU', 'Item Code']);
        const barcode = zohoCol(row, ['UPC', 'EAN', 'ISBN', 'Barcode', 'Part Number']);
        if ((sku && st.items.some(x => x.sku && x.sku.toLowerCase() === sku.toLowerCase())) ||
            (barcode && st.items.some(x => x.barcode && x.barcode === barcode))) {
          skipped++; continue;
        }
        const category = zohoCol(row, ['Category Name', 'Item Group Name', 'Category', 'Group']) || 'General';
        st.itemGroups = st.itemGroups || [];
        if (!st.itemGroups.some(g => g.name.toLowerCase() === category.toLowerCase())) {
          st.itemGroups.push({ id: genDocId('GRP-'), name: category, desc: 'Imported from Zoho POS' });
          hints.push(['settings', 'main']);
        }
        const statusRaw = zohoCol(row, ['Status']).toLowerCase();
        const taxRaw = zohoCol(row, ['Intra State Tax Rate', 'Tax Percentage', 'Tax Rate', 'GST %', 'Intra State Tax Name']);
        const id = genDocId('ITM-');
        st.items.unshift({
          id,
          name,
          sku,
          barcode,
          hsn: zohoCol(row, ['HSN/SAC', 'HSN', 'SAC']),
          unit: zohoCol(row, ['Unit', 'Usage unit']) || 'PCS',
          category,
          brand: zohoCol(row, ['Brand', 'Manufacturer']),
          manufacturer: zohoCol(row, ['Manufacturer', 'Brand']),
          account: 'Sales',
          status: statusRaw === 'inactive' ? 'Inactive' : 'Active',
          purchaseRate: Math.max(0, parseZohoNum(zohoCol(row, ['Purchase Rate', 'Purchase Price', 'Cost Price']), 0)),
          sellingRate: Math.max(0, parseZohoNum(zohoCol(row, ['Rate', 'Selling Price', 'Sales Rate', 'MRP']), 0)),
          stock: Math.max(0, parseZohoNum(zohoCol(row, ['Stock On Hand', 'Opening Stock', 'Available Stock', 'Stock']), 0)),
          reorder: Math.max(0, parseZohoNum(zohoCol(row, ['Reorder Point', 'Reorder Level']), 5)),
          taxRate: Math.min(100, Math.max(0, parseZohoNum(taxRaw, 0))),
          img: thumb(name.slice(0, 3).toUpperCase(), '#3f62e0')
        });
        hints.push(['items', id]);
        added++;
      } else if (kind === 'customers') {
        const name = zohoCol(row, ['Display Name', 'Customer Name', 'Contact Name', 'Name']);
        if (!name || name.toLowerCase() === 'walk-in customer') continue;
        const phone = zohoCol(row, ['MobilePhone', 'Phone', 'Mobile', 'Work Phone']);
        if (st.customers.some(c => c.name.toLowerCase() === name.toLowerCase() && (!phone || c.phone === phone))) {
          skipped++; continue;
        }
        const addr = [
          zohoCol(row, ['Billing Address', 'Billing Street', 'Address']),
          zohoCol(row, ['Billing City', 'City']),
          zohoCol(row, ['Billing Code', 'Pincode'])
        ].filter(Boolean).join(', ');
        const id = genDocId('CUST-');
        st.customers.push({
          id,
          name,
          phone,
          email: zohoCol(row, ['EmailID', 'Email', 'Email Address']),
          gstin: zohoCol(row, ['GST Identification Number (GSTIN)', 'GSTIN', 'Tax ID']).toUpperCase(),
          state: resolveZohoState(zohoCol(row, ['Place of Supply', 'Billing State', 'State'])),
          address: addr,
          receivables: Math.max(0, parseZohoNum(zohoCol(row, ['Opening Balance', 'Receivables', 'Unused Receivables']), 0)),
          credits: Math.max(0, parseZohoNum(zohoCol(row, ['Unused Credits', 'Credits']), 0)),
          loyalty: 0,
          type: zohoCol(row, ['Customer Sub Type', 'Type']) || 'Business',
          terms: zohoCol(row, ['Payment Terms Label', 'Payment Terms']) || 'Due On Receipt',
          comments: []
        });
        hints.push(['customers', id]);
        added++;
      } else if (kind === 'vendors') {
        const name = zohoCol(row, ['Display Name', 'Vendor Name', 'Contact Name', 'Name']);
        if (!name) continue;
        if (st.vendors.some(v => v.name.toLowerCase() === name.toLowerCase())) {
          skipped++; continue;
        }
        const addr = [
          zohoCol(row, ['Billing Address', 'Billing Street', 'Address']),
          zohoCol(row, ['Billing City', 'City']),
          zohoCol(row, ['Billing Code', 'Pincode'])
        ].filter(Boolean).join(', ');
        const id = genDocId('VND-');
        st.vendors.unshift({
          id,
          name,
          company: zohoCol(row, ['Company Name', 'Company']) || name,
          contact: zohoCol(row, ['First Name', 'Primary Contact']),
          phone: zohoCol(row, ['MobilePhone', 'Phone', 'Work Phone']),
          email: zohoCol(row, ['EmailID', 'Email']),
          gstin: zohoCol(row, ['GST Identification Number (GSTIN)', 'GSTIN']).toUpperCase(),
          state: resolveZohoState(zohoCol(row, ['Source of Supply', 'Billing State', 'State'])),
          terms: zohoCol(row, ['Payment Terms Label', 'Payment Terms']) || 'Net 15',
          address: addr,
          status: 'Active',
          unusedCredits: 0,
          comments: [],
          timeline: []
        });
        hints.push(['vendors', id]);
        added++;
      }
    }

    st.store._updatedAt = Date.now();
    render(hints);
    const logEl = document.getElementById('zm-log');
    const summary = `✓ Imported ${added} Zoho ${kind}${skipped ? ` (${skipped} duplicates skipped)` : ''}.`;
    if (logEl) logEl.textContent = summary;
    toast(summary, 'ok');
  };
  reader.readAsText(file);
}

async function openInlineGstCaptcha(gstin, prefix, fallbackState) {
  const statusEl = document.getElementById('gst-fetch-status');
  if (!statusEl) return;
  statusEl.innerHTML = '<span style="color:var(--blue)">Loading GST Portal CAPTCHA...</span>';
  try {
    const res = await window.posAPI.gstPortalCaptcha();
    statusEl.innerHTML = `
      <div style="margin-top:6px;padding:8px;border:1px solid var(--border);border-radius:5px;background:var(--bg-sub);display:flex;align-items:center;gap:8px;flex-wrap:wrap">
        <img src="${res.image}" alt="CAPTCHA" style="height:34px;border:1px solid var(--border-s);border-radius:3px;background:#fff">
        <input id="gst-cap-inp" placeholder="Enter CAPTCHA" style="width:120px;padding:5px 8px" onkeydown="if(event.key==='Enter'){event.preventDefault();submitInlineGstCaptcha('${esc(gstin)}','${esc(prefix)}','${esc(fallbackState)}')}">
        <button type="button" class="btn-green" style="padding:5px 10px" onclick="submitInlineGstCaptcha('${esc(gstin)}','${esc(prefix)}','${esc(fallbackState)}')">Verify</button>
        <button type="button" class="btn-line" style="padding:5px 8px" onclick="openInlineGstCaptcha('${esc(gstin)}','${esc(prefix)}','${esc(fallbackState)}')">Refresh</button>
      </div>
    `;
    setTimeout(() => document.getElementById('gst-cap-inp')?.focus(), 20);
  } catch (err) {
    statusEl.innerHTML = `<span style="color:var(--red)">${esc(err.message)}</span>`;
    toast('CAPTCHA load failed: ' + err.message, 'err');
  }
}

async function submitInlineGstCaptcha(gstin, prefix, fallbackState) {
  const cap = (document.getElementById('gst-cap-inp')?.value || '').trim();
  const statusEl = document.getElementById('gst-fetch-status');
  if (!cap) return toast('Enter the CAPTCHA shown in the image', 'warn');
  if (statusEl) statusEl.innerHTML = '<span style="color:var(--blue)">Verifying with GST Portal...</span>';

  try {
    const data = await window.posAPI.gstPortalLookup({ gstin, captcha: cap });
    const finalState = data.state || fallbackState;
    if (data.tradeName && document.getElementById(`${prefix}-n`)) document.getElementById(`${prefix}-n`).value = data.tradeName;
    if (data.legalName && document.getElementById(`${prefix}-co`)) document.getElementById(`${prefix}-co`).value = data.legalName;
    if (finalState && document.getElementById(`${prefix}-st`)) document.getElementById(`${prefix}-st`).value = finalState;
    if (data.address && document.getElementById(`${prefix}-ad`)) document.getElementById(`${prefix}-ad`).value = data.address;

    const cancelled = String(data.status).toLowerCase().includes('cancel');
    if (statusEl) statusEl.innerHTML = `<span style="color:${cancelled?'var(--red)':'var(--green)'};font-weight:600">${esc(data.status)} • ${esc(data.taxpayerType || 'Regular')} • PAN: ${gstin.slice(2,12)}</span>`;
    toast('Loaded GSTIN details for ' + (data.tradeName || gstin), cancelled ? 'warn' : 'ok');
  } catch (err) {
    toast(err.message, 'err');
    await openInlineGstCaptcha(gstin, prefix, fallbackState);
  }
}

/* ==================== IN-APP UPDATE CHECKER ==================== */
let latestUpdateInfo = null;

async function checkForAppUpdates(manual = false) {
  if (!window.posAPI?.checkAppUpdate) {
    if (manual) toast('In-app updates are only available in the Windows desktop app', 'warn');
    return;
  }
  if (!navigator.onLine) {
    if (manual) toast('Connect to the internet to check for updates', 'warn');
    return;
  }
  if (manual) toast('Checking for updates...', 'ok');
  try {
    const info = await window.posAPI.checkAppUpdate();
    latestUpdateInfo = info;
    if (info.updateAvailable) {
      openModal('Update Available — v' + info.latestVersion, `
        <div style="display:flex;flex-direction:column;gap:10px">
          <div style="font-size:13px">A new version of <b>${IS_SALESPERSON_APP ? 'Retail POS Salesperson' : 'Retail POS'}</b> is ready.</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;background:var(--bg-sub);padding:10px;border-radius:6px;border:1px solid var(--border)">
            <div><div style="font-size:11px;color:var(--muted)">CURRENT VERSION</div><b>v${esc(info.currentVersion)}</b></div>
            <div><div style="font-size:11px;color:var(--muted)">LATEST VERSION</div><b style="color:var(--green)">v${esc(info.latestVersion)}</b></div>
          </div>
          ${info.releaseNotes ? `<div style="font-size:12px;color:var(--muted);max-height:140px;overflow-y:auto;white-space:pre-line;border:1px solid var(--border);padding:8px;border-radius:5px">${esc(info.releaseNotes)}</div>` : ''}
          <div id="upd-dl-status" style="font-size:12px;color:var(--blue)"></div>
        </div>
      `, `
        <button type="button" class="btn-line" onclick="closeModal()">Later</button>
        <button type="button" class="btn-line" onclick="window.posAPI.openExternalUrl('${esc(info.releaseUrl)}')">View on GitHub</button>
        ${info.downloadUrl ? `<button id="btn-dl-upd" type="button" class="btn-green" onclick="startAppUpdateDownload()">Download &amp; Install</button>` : ''}
      `);
    } else if (manual) {
      toast('You are on the latest version (v' + info.currentVersion + ')', 'ok');
    }
  } catch (err) {
    if (manual) toast('Update check failed: ' + err.message, 'err');
  }
}

async function startAppUpdateDownload() {
  if (!latestUpdateInfo?.downloadUrl) return;
  const btn = document.getElementById('btn-dl-upd');
  const statusEl = document.getElementById('upd-dl-status');
  if (btn) btn.disabled = true;
  if (statusEl) statusEl.textContent = 'Downloading ' + latestUpdateInfo.fileName + ' to your Downloads folder...';
  try {
    await window.posAPI.downloadAppUpdate({
      downloadUrl: latestUpdateInfo.downloadUrl,
      fileName: latestUpdateInfo.fileName
    });
    if (statusEl) {
      statusEl.style.color = 'var(--green)';
      statusEl.textContent = 'Installer launched! Follow the setup window to finish updating.';
    }
    toast('Update downloaded and installer launched', 'ok');
  } catch (err) {
    if (statusEl) {
      statusEl.style.color = 'var(--red)';
      statusEl.textContent = err.message;
    }
    toast('Update download failed: ' + err.message, 'err');
    if (btn) btn.disabled = false;
  }
}

// Auto-check silently 6 seconds after app opens
setTimeout(() => { checkForAppUpdates(false); }, 6000);

const SP_SESSION_KEY_V2 = 'retail_pos_sp_session_v2';

function saveSpSession(sp) {
  try {
    if (sp && sp.username) {
      sessionStorage.setItem(SP_SESSION_KEY_V2, JSON.stringify(sp));
      localStorage.setItem(SP_SESSION_KEY_V2, JSON.stringify(sp));
    } else {
      sessionStorage.removeItem(SP_SESSION_KEY_V2);
      localStorage.removeItem(SP_SESSION_KEY_V2);
    }
  } catch (_) {}
}

function loadSpSession() {
  if (typeof activeSalesperson !== 'undefined' && activeSalesperson && activeSalesperson.username) {
    return activeSalesperson;
  }
  try {
    const raw = sessionStorage.getItem(SP_SESSION_KEY_V2) || localStorage.getItem(SP_SESSION_KEY_V2);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.username) {
        activeSalesperson = parsed;
        return parsed;
      }
    }
  } catch (_) {}
  return null;
}
