const CLIENT_ID = 'cli_' + Math.random().toString(36).slice(2, 10);
const LOCAL_PREFIX = 'retail_pos_v3_';
const SAVED_USER_KEY = 'retail_pos_logged_user_v3';
const LOCAL_API_KEY = 'retail_pos_gst_apikey_local';

let currentUser = null;
let syncLabel = 'Offline (Local)';
let syncState = 'warn'; // 'ok' | 'warn' | 'err'
let syncTimer = null;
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
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" rx="5" fill="${bg}"/><text x="20" y="24" text-anchor="middle" fill="${fg}" font-family="sans-serif" font-size="11" font-weight="700">${txt}</text></svg>`
  );
}

// Collision-safe IDs across multiple counters (Counter Code + Timestamp + Random)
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
    shell: 'pos', posLayout: 'classic', touchCatIdx: 0, officePage: 'items',
    officeReport: 'Sales by Item', reportDateFrom: '', reportDateTo: '',
    itemFilter: 'Active Items', pkgFilter: 'All Packages', poFilter: 'All', billFilter: 'All',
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
      gstApiProvider: 'gstinapi'
    },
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
      delete merged.store.gstApiKey; // Never keep secret API key in synced state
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

// Track dirty entity keys for delta per-record sync
const dirtyRecords = new Set();
function markDirty(collectionName, id) {
  if (id) dirtyRecords.add(`${collectionName}:${id}`);
}

function save(dirtyHints = []) {
  if (!currentUser) return;
  dirtyHints.forEach(([col, id]) => markDirty(col, id));
  const serialized = JSON.stringify(st);

  // 1. Always write locally first
  try { localStorage.setItem(localKey(currentUser.uid), serialized); } catch (e) {}
  if (window.posAPI?.saveBackup) {
    window.posAPI.saveBackup(serialized).catch(() => {});
  }

  // 2. Queue per-record sync to Cloud Firestore
  if (window.fbBridge && !isApplyingRemote) {
    cloudHasPending = true;
    refreshSyncBadge();
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => flushDirtyToCloud(), 450);
  }
}

async function flushDirtyToCloud() {
  if (!currentUser || !window.fbBridge) return;
  if (!navigator.onLine) { refreshSyncBadge(); return; }
  try {
    await window.fbBridge.syncRecords(currentUser.uid, st, dirtyRecords, CLIENT_ID);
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
  } else if (!cloudAuthVerified) {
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

/* ==================== FORMATTING & LOOKUP HELPERS ==================== */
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
  if (currentUser?.photoURL) return `<img src="${esc(currentUser.photoURL)}" alt="">`;
  return esc((currentUser?.displayName || st.store.cashier || 'RP').slice(0,2).toUpperCase());
}
function toast(msg, kind = '') {
  const el = document.createElement('div');
  el.className = 'toast ' + kind;
  el.textContent = msg;
  document.getElementById('toasts').appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = '0.25s'; setTimeout(() => el.remove(), 250); }, 2800);
}

/* ==================== GSTIN VALIDATOR + LIVE LOOKUP ==================== */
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
    if (!key) {
      data = { tradeName: '', legalName: '', state: stateFromCode, address: '', status: 'Valid Checksum (Add local API key in Preferences for live fetch)', taxpayerType: 'Regular' };
    } else if (window.posAPI?.lookupGstin) {
      data = await window.posAPI.lookupGstin({ provider, apiKey: key, gstin });
    } else if (provider === 'gstinapi') {
      const res = await fetch(`https://www.gstinapi.in/v1/gstin/${gstin}`, { headers: { 'x-api-key': key } });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Lookup failed');
      const d = json.data || json;
      data = { tradeName: d.trade_name || d.legal_name || '', legalName: d.legal_name || '', state: GST_STATES[d.state_code] || stateFromCode, address: [d.address, d.pincode].filter(Boolean).join(', '), status: d.status || 'Active', taxpayerType: d.taxpayer_type || 'Regular' };
    } else if (provider === 'appyflow') {
      const res = await fetch(`https://appyflow.in/api/verifyGST?gstNo=${gstin}&key_secret=${encodeURIComponent(key)}`);
      const json = await res.json();
      if (json.error) throw new Error(json.message || 'AppyFlow error');
      const info = json.taxpayerInfo || {}, a = info.pradr?.addr || {};
      data = { tradeName: info.tradeNam || info.lgnm || '', legalName: info.lgnm || '', state: a.stcd || stateFromCode, address: [a.bno, a.bnm, a.flno, a.st, a.loc, a.dst, a.stcd, a.pncd].filter(Boolean).join(', '), status: info.sts || 'Active', taxpayerType: info.dty || 'Regular' };
    } else {
      const res = await fetch(`https://sheet.gstincheck.co.in/check/${encodeURIComponent(key)}/${gstin}`);
      const json = await res.json();
      if (!json.flag) throw new Error(json.message || 'GSTIN not found');
      const d = json.data || {};
      data = { tradeName: d.tradeNam || d.lgnm || '', legalName: d.lgnm || '', state: d.pradr?.addr?.stcd || stateFromCode, address: d.pradr?.adr || '', status: d.sts || 'Active', taxpayerType: d.dty || 'Regular' };
    }

    if (data.tradeName && document.getElementById(`${prefix}-n`)) document.getElementById(`${prefix}-n`).value = data.tradeName;
    if (data.legalName && document.getElementById(`${prefix}-co`)) document.getElementById(`${prefix}-co`).value = data.legalName;
    if (data.state && document.getElementById(`${prefix}-st`)) {
      const stEl = document.getElementById(`${prefix}-st`);
      stEl.value = data.state;
    }
    if (data.address && document.getElementById(`${prefix}-ad`)) document.getElementById(`${prefix}-ad`).value = data.address;

    const cancelled = String(data.status).toLowerCase().includes('cancel');
    if (statusEl) statusEl.innerHTML = `<span style="color:${cancelled?'var(--red)':'var(--green)'};font-weight:600">${esc(data.status)} • PAN: ${gstin.slice(2,12)} • State: ${esc(data.state)}</span>`;
    toast(key ? `Loaded GSTIN details for ${data.tradeName || gstin}` : `Valid GSTIN — State set to ${stateFromCode}`, cancelled ? 'warn' : 'ok');
  } catch (err) {
    if (statusEl) statusEl.innerHTML = `<span style="color:var(--red)">${esc(err.message)}</span>`;
    toast('GST Lookup error: ' + err.message, 'err');
  }
}

/* ==================== CSV / JSON IMPORT, EXPORT & BACKUP RESTORE ==================== */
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
  `, `<button class="btn-line" onclick="closeModal()">Cancel</button><button class="btn-blue" onclick="processItemsCSV()">Import Items</button>`);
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
      const cols = lines[idx].split(',').map(c => c.replace(/^"|"$/g, '').trim());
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
        taxRate: Math.max(0, parseFloat(cols[11]) || 0),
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
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(st, null, 2)], { type:'application/json' }));
  a.download = `retail-pos-backup-${todayISO()}.json`;
  a.click();
}

function openRestoreBackupModal() {
  openModal('Restore from JSON Backup', `
    <p style="font-size:12px;color:var(--muted)">Select a previously exported <code>retail-pos-backup-*.json</code> file to restore your store data locally and queue cloud sync.</p>
    <input id="restore-file-inp" type="file" accept=".json,application/json">
  `, `<button class="btn-line" onclick="closeModal()">Cancel</button><button class="btn-blue" onclick="processRestoreBackup()">Restore Backup</button>`);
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
      st = Object.assign(defaultState(), parsed);
      st.store.setupDone = true;
      // Mark all restored collections dirty so they sync safely
      st.items.forEach(x => markDirty('items', x.id));
      st.customers.filter(x => x.id !== 'c0').forEach(x => markDirty('customers', x.id));
      st.invoices.forEach(x => markDirty('invoices', x.id));
      st.vendors.forEach(x => markDirty('vendors', x.id));
      st.bills.forEach(x => markDirty('bills', x.id));
      markDirty('settings', 'main');
      closeModal();
      render();
      toast('Backup restored successfully!', 'ok');
    } catch (err) {
      toast('Restore failed: ' + err.message, 'err');
    }
  };
  reader.readAsText(file);
}
