function openFirstTimeSetup() {
  document.getElementById('setup-screen').classList.remove('hidden');
  document.getElementById('su-name').value = st.store.name || '';
  document.getElementById('su-cashier').value = st.store.cashier || currentUser?.displayName || '';
  document.getElementById('su-gstin').value = st.store.gstin || '';
  document.getElementById('su-state').innerHTML = stateOptionsHtml(st.store.state || 'West Bengal');
  document.getElementById('su-phone').value = st.store.phone || '';
  document.getElementById('su-counter').value = st.store.counterCode || 'C1';
  document.getElementById('su-prefix').value = st.store.prefix || 'INV-';
  document.getElementById('su-addr').value = st.store.address || '';
  document.getElementById('su-paper').value = st.store.receiptPaper || '80mm';
}

function completeStoreSetup() {
  const name = document.getElementById('su-name').value.trim();
  const cashier = document.getElementById('su-cashier').value.trim();
  const state = document.getElementById('su-state').value;
  if (!name) return toast('Please enter your Store Name', 'err');
  if (!cashier) return toast('Please enter Cashier / Owner Name', 'err');

  st.store.setupDone = true;
  st.store.name = name;
  st.store.cashier = cashier;
  st.store.gstin = document.getElementById('su-gstin').value.trim().toUpperCase();
  st.store.state = state;
  st.store.phone = document.getElementById('su-phone').value.trim();
  st.store.counterCode = (document.getElementById('su-counter').value.trim() || 'C1').toUpperCase();
  st.store.prefix = document.getElementById('su-prefix').value.trim() || 'INV-';
  st.store.address = document.getElementById('su-addr').value.trim();
  st.store.receiptPaper = document.getElementById('su-paper').value;

  const hints = [['settings', 'main']];
  const floatAmt = Math.max(0, parseFloat(document.getElementById('su-float').value) || 0);
  if (!st.sessions.length) {
    const sesId = genDocId('SES-');
    st.sessions.push({
      id: sesId, cashier, register: st.store.register, status: 'Open',
      openedAt: todayStr(), closedAt: '-', prevClosure: 0, openingCounted: floatAmt,
      cashIn: 0, cashOut: 0, cashRefunds: 0, countedClosing: 0, denominations: {},
      activities: [{ time: new Date().toLocaleTimeString(), type: 'Opening', reason: 'Initial register float', amount: floatAmt }]
    });
    st.selectedSessionId = sesId;
    hints.push(['sessions', sesId]);
  }

  document.getElementById('setup-screen').classList.add('hidden');
  render(hints);
  focusScan();
  toast('Store setup complete!', 'ok');
}

function renderOfficeShell(root) {
  const p = st.officePage, n = st.navOpen;
  root.innerHTML = `
  <div class="office-shell">
    <nav class="o-rail">
      <button class="o-rail-btn" onclick="st.sidebarCollapsed=!st.sidebarCollapsed;render()" title="Toggle Menu"><svg viewBox="0 0 24 24"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg></button>
      <button class="o-store-circle" onclick="goOffice('dashboard')" title="${esc(st.store.name || 'Retail POS')}">${storeInitials()}</button>
      <button class="o-rail-btn" onclick="goPos()" title="POS Counter"><svg viewBox="0 0 24 24"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg></button>
      <button class="o-rail-btn ${p==='reports'?'active':''}" onclick="goOffice('reports')" title="Reports"><svg viewBox="0 0 24 24"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg></button>
      <div style="flex:1"></div>
      <button class="o-rail-btn" onclick="goPosSessions()" title="Sessions"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/></svg></button>
      <button class="o-rail-btn ${p==='settings'?'active':''}" onclick="goOffice('settings')" title="Preferences"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83"/></svg></button>
      <div class="avatar" style="width:24px;height:24px;font-size:10px" onclick="openAccountModal()">${avatarHtml()}</div>
    </nav>

    <aside class="o-side ${st.sidebarCollapsed ? 'hide' : ''}">
      <div class="o-side-pos-bar" onclick="goPos()"><div class="o-pos-chip"><span class="o-pos-sq">RP</span><span>Retail POS</span></div><span style="font-size:10.5px;color:#60a5fa">Billing &rarr;</span></div>
      ${p === 'reports' ? renderReportsSidebar() : `
        <div class="o-org-row"><span>${esc(st.store.name || 'My Store')}</span></div>
        <button class="o-nav-item ${p==='dashboard'?'active':''}" onclick="goOffice('dashboard')"><span>Dashboard</span></button>
        <button class="o-nav-sec" onclick="st.navOpen.inventory=!st.navOpen.inventory;render()"><span>Inventory</span><span>${n.inventory?'v':'>'}</span></button>
        <div class="o-sub-wrap ${n.inventory?'':'closed'}">
          <button class="o-sub-item ${p==='items'?'active':''}" onclick="goOffice('items')"><span>Items</span><span class="o-plus" onclick="event.stopPropagation();openItemModal()">+</span></button>
          <button class="o-sub-item ${p==='itemgroups'?'active':''}" onclick="goOffice('itemgroups')"><span>Item Groups</span></button>
          <button class="o-sub-item ${p==='composite'?'active':''}" onclick="goOffice('composite')"><span>Composite Items</span></button>
          <button class="o-sub-item ${p==='pricelists'?'active':''}" onclick="goOffice('pricelists')"><span>Price Lists</span></button>
          <button class="o-sub-item ${p==='adjustments'?'active':''}" onclick="goOffice('adjustments')"><span>Adjustments</span></button>
        </div>
        <button class="o-nav-sec" onclick="st.navOpen.sales=!st.navOpen.sales;render()"><span>Sales</span><span>${n.sales?'v':'>'}</span></button>
        <div class="o-sub-wrap ${n.sales?'':'closed'}">
          <button class="o-sub-item ${p==='customers'?'active':''}" onclick="goOffice('customers')"><span>Customers</span><span class="o-plus" onclick="event.stopPropagation();openCustModal()">+</span></button>
          <button class="o-sub-item ${p==='orders'?'active':''}" onclick="goOffice('orders')"><span>Orders</span><span class="o-plus" onclick="event.stopPropagation();openNewSOModal()">+</span></button>
          <button class="o-sub-item ${p==='invoices'?'active':''}" onclick="goOffice('invoices')"><span>Invoices</span></button>
          <button class="o-sub-item ${p==='payments'?'active':''}" onclick="goOffice('payments')"><span>Payments Received</span></button>
          <button class="o-sub-item ${p==='packages'?'active':''}" onclick="goOffice('packages')"><span>Packages</span><span class="o-plus" onclick="event.stopPropagation();openPkgModal()">+</span></button>
          <button class="o-sub-item ${p==='shipments'?'active':''}" onclick="goOffice('shipments')"><span>Shipments</span></button>
          <button class="o-sub-item ${p==='returns'?'active':''}" onclick="goOffice('returns')"><span>Returns</span></button>
          <button class="o-sub-item ${p==='creditnotes'?'active':''}" onclick="goOffice('creditnotes')"><span>Credit Notes</span></button>
          <button class="o-sub-item ${p==='conflicts'?'active':''}" onclick="goOffice('conflicts')"><span>Conflicts ${st.conflicts.length?`(${st.conflicts.length})`:''}</span></button>
        </div>
        <button class="o-nav-sec" onclick="st.navOpen.purchases=!st.navOpen.purchases;render()"><span>Purchases</span><span>${n.purchases?'v':'>'}</span></button>
        <div class="o-sub-wrap ${n.purchases?'':'closed'}">
          <button class="o-sub-item ${p==='vendors'?'active':''}" onclick="goOffice('vendors')"><span>Vendors</span><span class="o-plus" onclick="event.stopPropagation();openVendorModal()">+</span></button>
          <button class="o-sub-item ${p==='purchaseorders'?'active':''}" onclick="goOffice('purchaseorders')"><span>Purchase Orders</span><span class="o-plus" onclick="event.stopPropagation();openNewPOModal()">+</span></button>
          <button class="o-sub-item ${p==='purchasereceives'?'active':''}" onclick="goOffice('purchasereceives')"><span>Purchase Receives</span><span class="o-plus" onclick="event.stopPropagation();openNewReceiveModal()">+</span></button>
          <button class="o-sub-item ${p==='bills'?'active':''}" onclick="goOffice('bills')"><span>Bills</span><span class="o-plus" onclick="event.stopPropagation();openNewBillModal()">+</span></button>
          <button class="o-sub-item ${p==='paymentsmade'?'active':''}" onclick="goOffice('paymentsmade')"><span>Payments Made</span><span class="o-plus" onclick="event.stopPropagation();openRecordPaymentMadeModal()">+</span></button>
          <button class="o-sub-item ${p==='vendorcredits'?'active':''}" onclick="goOffice('vendorcredits')"><span>Vendor Credits</span><span class="o-plus" onclick="event.stopPropagation();openNewVendorCreditModal()">+</span></button>
        </div>
      `}
    </aside>
    <section id="o-main" class="o-main"></section>
  </div>`;

  const main = document.getElementById('o-main');
  if (p === 'dashboard') renderDashboard(main);
  else if (p === 'items') renderItemsPage(main);
  else if (p === 'itemgroups') renderItemGroupsPage(main);
  else if (p === 'composite') renderCompositeItemsPage(main);
  else if (p === 'pricelists') renderPriceListsPage(main);
  else if (p === 'adjustments') renderAdjustmentsPage(main);
  else if (p === 'customers') renderCustomersPage(main);
  else if (p === 'orders') renderOrdersPage(main);
  else if (p === 'invoices') renderInvoicesPage(main);
  else if (p === 'payments') renderPaymentsPage(main);
  else if (p === 'packages' || p === 'shipments') renderPackagesPage(main, p === 'shipments');
  else if (p === 'returns') renderReturnsPage(main);
  else if (p === 'creditnotes') renderCreditNotesPage(main);
  else if (p === 'conflicts') renderConflictsPage(main);
  else if (p === 'vendors') renderVendorsPage(main);
  else if (p === 'purchaseorders') renderPurchaseOrdersPage(main);
  else if (p === 'purchasereceives') renderPurchaseReceivesPage(main);
  else if (p === 'bills') renderBillsPage(main);
  else if (p === 'paymentsmade') renderPaymentsMadePage(main);
  else if (p === 'vendorcredits') renderVendorCreditsPage(main);
  else if (p === 'reports') renderReportsPage(main);
  else if (p === 'settings') renderSettingsPage(main);
}

/* ==================== DASHBOARD & SESSIONS (EXCLUDES VOID & RETURNED) ==================== */
function renderDashboard(main) {
  const validInvs = st.invoices.filter(i => i.status !== 'Void' && i.status !== 'Returned');
  const returnsTotal = st.returns.reduce((s, r) => s + Number(r.amount || 0), 0);
  const netSales = Math.max(0, validInvs.reduce((s, i) => s + Number(i.summary.total || 0), 0) - st.returns.filter(r => {
    const inv = st.invoices.find(x => x.id === r.invId);
    return inv && inv.status === 'Partially Returned';
  }).reduce((s, r) => s + Number(r.amount || 0), 0));

  const rec = st.customers.reduce((s, c) => s + Number(c.receivables || 0), 0);
  const pay = st.bills.filter(b => b.status !== 'Void' && b.status !== 'Draft').reduce((s, b) => s + Number(b.balance || 0), 0);

  main.innerHTML = `<div class="o-hdr"><div class="o-title">Dashboard — ${esc(st.store.name || 'Retail POS')}</div><div style="display:flex;gap:8px"><button class="btn-line" onclick="openItemModal()">+ Add Item</button><button class="btn-blue" onclick="goPos()">Open POS Billing</button></div></div>
    <div class="o-scroll" style="padding:18px">
      <div class="kpi-4">
        <div class="kpi-c"><div class="kpi-l">Net Sales</div><div class="kpi-v" style="color:var(--blue)">${fmt(netSales)}</div></div>
        <div class="kpi-c"><div class="kpi-l">Customer Receivables</div><div class="kpi-v" style="color:var(--amber)">${fmt(rec)}</div></div>
        <div class="kpi-c"><div class="kpi-l">Vendor Payables</div><div class="kpi-v" style="color:var(--red)">${fmt(pay)}</div></div>
        <div class="kpi-c"><div class="kpi-l">Total Returns</div><div class="kpi-v" style="color:var(--muted)">${fmt(returnsTotal)}</div></div>
      </div>
    </div>`;
}

function sessionStats(ses) {
  // Exclude Void and fully Returned invoices; Credit Sales are NOT counted as Card/Cash
  const invs = st.invoices.filter(i => i.sessionId === ses.id && i.status !== 'Void' && i.status !== 'Returned');
  let cash = 0, upi = 0, card = 0, credit = 0;
  invs.forEach(i => {
    if (i.status === 'Credit') credit += Number(i.summary.total || 0);
    (i.payments || []).forEach(p => {
      if (p.mode === 'Credit Sale') return;
      if (p.mode === 'Cash') cash += Number(p.amount || 0);
      else if (p.mode.includes('UPI') || p.mode.includes('Paytm')) upi += Number(p.amount || 0);
      else card += Number(p.amount || 0);
    });
  });
  const netSales = +(cash + upi + card + credit - (ses.cashRefunds || 0)).toFixed(2);
  const exp = +(ses.openingCounted + cash + ses.cashIn - ses.cashOut - ses.cashRefunds).toFixed(2);
  return { total: netSales, cash: +cash.toFixed(2), upi: +upi.toFixed(2), card: +card.toFixed(2), credit: +credit.toFixed(2), exp };
}

function renderSessionsBody(body) {
  if (!st.sessions.length) {
    body.innerHTML = `<div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px"><div style="color:var(--muted)">No register session open yet.</div><button class="btn-blue" onclick="openStartSessionModal()">+ Start Register Session</button></div>`;
    return;
  }
  const ses = st.sessions.find(s => s.id === st.selectedSessionId) || st.sessions[0], ss = sessionStats(ses);
  body.innerHTML = `<div class="md-split"><div class="md-list"><div class="md-list-h"><span>Sessions</span>${!openSession()?`<button class="btn-blue" style="padding:3px 8px" onclick="openStartSessionModal()">+ Start</button>`:''}</div><div class="md-scroll">${st.sessions.map(s=>`<div class="md-row ${s.id===ses.id?'sel':''}" onclick="st.selectedSessionId='${s.id}';render()"><b>${s.id}</b> — ${s.status}<div style="font-size:11px;color:var(--muted)">${s.openedAt}</div></div>`).join('')}</div></div><div class="md-detail"><div class="o-hdr"><div class="o-title">${ses.id}</div><div style="display:flex;gap:8px">${ses.status==='Open'?`<button class="btn-line" onclick="openCashMove('Cash In')">+ Cash In</button><button class="btn-line" onclick="openCashMove('Cash Out')">- Cash Out</button><button class="btn-red" onclick="openCloseSession('${ses.id}')">Close</button>`:''}</div></div><div class="o-scroll" style="padding:18px"><div class="kpi-4"><div class="kpi-c"><div class="kpi-l">Net Session Sales</div><div class="kpi-v">${fmt(ss.total)}</div></div><div class="kpi-c"><div class="kpi-l">Expected Drawer Cash</div><div class="kpi-v" style="color:var(--green)">${fmt(ss.exp)}</div></div><div class="kpi-c"><div class="kpi-l">UPI / Card</div><div class="kpi-v" style="color:var(--blue)">${fmt(ss.upi + ss.card)}</div></div><div class="kpi-c"><div class="kpi-l">Cash Refunds</div><div class="kpi-v" style="color:var(--red)">${fmt(ses.cashRefunds)}</div></div></div><table class="o-tbl" style="border:1px solid var(--border)"><thead><tr><th>Time</th><th>Type</th><th>Notes</th><th class="tr-r">Amount</th></tr></thead><tbody>${ses.activities.map(a=>`<tr><td>${a.time}</td><td>${a.type}</td><td>${esc(a.reason)}</td><td class="tr-r">${fmt(a.amount)}</td></tr>`).join('')}</tbody></table></div></div></div>`;
}

/* ==================== INVENTORY (ITEMS, GROUPS, COMPOSITE, PRICE LISTS, ADJUSTMENTS) ==================== */
function renderItemsPage(main) {
  let list = st.items;
  if (st.itemFilter === 'Low Stock') list = st.items.filter(i => i.status !== 'Inactive' && i.stock <= i.reorder);
  else if (st.itemFilter === 'Inactive') list = st.items.filter(i => i.status === 'Inactive');
  else list = st.items.filter(i => i.status !== 'Inactive');

  main.innerHTML = `<div class="o-hdr"><div class="o-title"><select onchange="st.itemFilter=this.value;render()" style="border:none;font-size:16px;font-weight:600"><option value="Active Items" ${st.itemFilter==='Active Items'?'selected':''}>Active Items</option><option value="Low Stock" ${st.itemFilter==='Low Stock'?'selected':''}>Low Stock</option><option value="Inactive" ${st.itemFilter==='Inactive'?'selected':''}>Inactive Items</option></select></div><div style="display:flex;gap:8px"><input placeholder="Search..." oninput="filterItemsDom(this.value)" style="width:170px;padding:5px 8px;font-size:12px"><button class="btn-blue" onclick="openItemModal()">+ New Item</button><button class="btn-line" onclick="openImportItemsCSVModal()">Import CSV</button><button class="btn-line" onclick="exportCSV('items')">Export CSV</button></div></div>
    <div class="o-scroll"><table class="o-tbl"><thead><tr><th>NAME</th><th>SKU / BARCODE</th><th>HSN</th><th class="tr-r">STOCK</th><th class="tr-r">REORDER</th><th class="tr-r">SELLING RATE</th><th class="tr-r">ACTIONS</th></tr></thead><tbody id="items-tbody">${list.map(it=>`<tr data-q="${esc((it.name+' '+it.sku+' '+it.barcode+' '+it.hsn).toLowerCase())}"><td><div style="display:flex;align-items:center;gap:10px"><img class="thumb" src="${it.img}" alt=""><span class="a-blue" onclick="openItemModal('${it.id}')">${esc(it.name)}</span></div></td><td>${esc(it.sku || it.barcode || '-')}</td><td>${esc(it.hsn || '-')}</td><td class="tr-r" style="${it.stock<=it.reorder?'color:var(--red);font-weight:700':''}">${Number(it.stock).toFixed(2)} ${esc(it.unit||'PCS')}</td><td class="tr-r">${it.reorder}</td><td class="tr-r"><b>${fmtRs(it.sellingRate)}</b></td><td class="tr-r" style="white-space:nowrap">${it.status!=='Inactive'?`<button class="btn-line" style="padding:3px 7px;font-size:11px" onclick="addCartItem('${it.id}');goPos()">+ POS</button>`:''} <button class="btn-line" style="padding:3px 7px;font-size:11px" onclick="toggleItemActive('${it.id}')">${it.status==='Inactive'?'Activate':'Deactivate'}</button> <button class="btn-red" style="padding:3px 7px;font-size:11px" onclick="deleteItem('${it.id}')">Del</button></td></tr>`).join('') || '<tr><td colspan="7" class="empty-box">No items found. Click <b>+ New Item</b> or <b>Import CSV</b>.</td></tr>'}</tbody></table></div>`;
}
function filterItemsDom(q) { const s = q.toLowerCase(); document.querySelectorAll('#items-tbody tr').forEach(tr => tr.style.display = (tr.dataset.q || '').includes(s) ? '' : 'none'); }
function toggleItemActive(id) { const it = getItem(id); if (!it) return; it.status = it.status === 'Inactive' ? 'Active' : 'Inactive'; render([['items', id]]); }
function deleteItem(id) {
  if (!confirm('Delete this item permanently?')) return;
  st.items = st.items.filter(x => x.id !== id);
  render(); toast('Item deleted', 'warn');
}

function openItemModal(editId = null) {
  const it = editId ? getItem(editId) : { name:'', sku:'', barcode:'', hsn:'', unit:'PCS', brand:'', category:'General', purchaseRate:0, sellingRate:0, stock:0, reorder:5, taxRate:18, img:'' };
  openModal(editId ? 'Edit Item' : 'New Item', `
    <div class="fg-2">
      <div class="fg s2"><label>Item Name *</label><input id="im-n" value="${esc(it.name)}" placeholder="Product name"></div>
      <div class="fg"><label>SKU Code (Unique)</label><input id="im-s" value="${esc(it.sku)}"></div>
      <div class="fg"><label>Barcode (Unique)</label><input id="im-bc" value="${esc(it.barcode||'')}"></div>
      <div class="fg"><label>HSN / SAC Code</label><input id="im-hsn" value="${esc(it.hsn||'')}"></div>
      <div class="fg"><label>Unit of Measure</label><select id="im-u">${['PCS','KG','GM','LTR','ML','BOX','PKT','MTR'].map(u=>`<option ${(it.unit||'PCS')===u?'selected':''}>${u}</option>`).join('')}</select></div>
      <div class="fg"><label>Category</label><input id="im-cat" value="${esc(it.category||'General')}"></div>
      <div class="fg"><label>Brand</label><input id="im-br" value="${esc(it.brand||'')}"></div>
      <div class="fg"><label>Purchase Rate (₹)</label><input id="im-pr" type="number" min="0" step="0.01" value="${it.purchaseRate}"></div>
      <div class="fg"><label>Selling Rate (₹) *</label><input id="im-sr" type="number" min="0" step="0.01" value="${it.sellingRate}"></div>
      <div class="fg"><label>Opening / Current Stock</label><input id="im-st" type="number" step="any" value="${it.stock}"></div>
      <div class="fg"><label>Reorder Level</label><input id="im-re" type="number" min="0" step="any" value="${it.reorder ?? 5}"></div>
      <div class="fg"><label>GST Tax Rate % (Custom allowed)</label><input id="im-tx" type="number" min="0" max="100" step="0.1" value="${it.taxRate}" list="gst-slabs"><datalist id="gst-slabs"><option value="0"><option value="5"><option value="12"><option value="18"><option value="28"></datalist></div>
      <div class="fg"><label>Item Image (Optional)</label><input id="im-img-file" type="file" accept="image/*" onchange="previewItemImg(this)"></div>
    </div>
    <input type="hidden" id="im-img-data" value="${esc(it.img||'')}">
  `, `<button class="btn-line" onclick="closeModal()">Cancel</button><button class="btn-blue" onclick="saveItem('${editId||''}')">Save Item</button>`);
}

function previewItemImg(input) {
  const f = input.files?.[0]; if (!f) return;
  const r = new FileReader();
  r.onload = () => { document.getElementById('im-img-data').value = r.result; toast('Image attached', 'ok'); };
  r.readAsDataURL(f);
}

function saveItem(editId) {
  const name = document.getElementById('im-n').value.trim(); if (!name) return toast('Item name required', 'err');
  const sku = document.getElementById('im-s').value.trim();
  const barcode = document.getElementById('im-bc').value.trim();

  // Duplicate SKU and Barcode validation
  if (sku && st.items.some(x => x.id !== editId && x.sku && x.sku.toLowerCase() === sku.toLowerCase())) {
    return toast(`Duplicate SKU "${sku}" already exists on another item`, 'err');
  }
  if (barcode && st.items.some(x => x.id !== editId && x.barcode && x.barcode === barcode)) {
    return toast(`Duplicate Barcode "${barcode}" already exists on another item`, 'err');
  }

  const imgVal = document.getElementById('im-img-data').value || thumb(name.slice(0,3).toUpperCase(), '#3f62e0');
  const d = {
    name, sku, barcode,
    hsn: document.getElementById('im-hsn').value.trim(),
    unit: document.getElementById('im-u').value,
    category: document.getElementById('im-cat').value.trim() || 'General',
    brand: document.getElementById('im-br').value.trim(),
    manufacturer: document.getElementById('im-br').value.trim(),
    account: 'Sales', status: 'Active',
    purchaseRate: Math.max(0, parseFloat(document.getElementById('im-pr').value) || 0),
    sellingRate: Math.max(0, parseFloat(document.getElementById('im-sr').value) || 0),
    stock: parseFloat(document.getElementById('im-st').value) || 0,
    reorder: Math.max(0, parseFloat(document.getElementById('im-re').value) || 0),
    taxRate: Math.min(100, Math.max(0, parseFloat(document.getElementById('im-tx').value) || 0)),
    img: imgVal
  };
  let id = editId;
  if (editId) Object.assign(getItem(editId), d);
  else { id = genDocId('ITM-'); st.items.unshift({ id, ...d }); }
  closeModal(); render([['items', id]]); toast('Item saved', 'ok');
}

function renderItemGroupsPage(main) {
  const cats = [...new Set(st.items.map(i => i.category || 'General'))];
  main.innerHTML = `<div class="o-hdr"><div class="o-title">Item Groups (By Category)</div></div><div class="o-scroll"><table class="o-tbl"><thead><tr><th>Category</th><th class="tr-r">SKUs</th><th class="tr-r">Total Stock</th></tr></thead><tbody>${cats.map(c=>`<tr><td><b>${esc(c)}</b></td><td class="tr-r">${st.items.filter(i=>(i.category||'General')===c).length}</td><td class="tr-r">${st.items.filter(i=>(i.category||'General')===c).reduce((s,i)=>s+Number(i.stock||0),0).toFixed(2)}</td></tr>`).join('') || '<tr><td colspan="3" class="empty-box">No item groups yet.</td></tr>'}</tbody></table></div>`;
}

function renderCompositeItemsPage(main) {
  main.innerHTML = `<div class="o-hdr"><div class="o-title">Composite Items (Bundles / Combos)</div><button class="btn-blue" onclick="openNewCompositeModal()">+ New Bundle</button></div><div class="o-scroll"><table class="o-tbl"><thead><tr><th>Bundle Name</th><th>Components</th><th class="tr-r">Bundle Price</th><th class="tr-r">Action</th></tr></thead><tbody>${(st.compositeItems||[]).map((b,i)=>`<tr><td><b>${esc(b.name)}</b></td><td>${esc(b.components)}</td><td class="tr-r">${fmt(b.price)}</td><td class="tr-r"><button class="btn-red" style="padding:3px 7px;font-size:11px" onclick="st.compositeItems.splice(${i},1);render([['settings','main']])">Remove</button></td></tr>`).join('') || '<tr><td colspan="4" class="empty-box">No composite bundles created yet.</td></tr>'}</tbody></table></div>`;
}
function openNewCompositeModal() {
  openModal('New Composite Bundle', `<div class="fg"><label>Bundle Name</label><input id="cb-n" placeholder="e.g. Festive Gift Hamper"></div><div class="fg"><label>Included Items</label><input id="cb-c" placeholder="e.g. 1x Tea + 2x Biscuits"></div><div class="fg"><label>Bundle Price (₹)</label><input id="cb-p" type="number" value="0"></div>`, `<button class="btn-line" onclick="closeModal()">Cancel</button><button class="btn-blue" onclick="st.compositeItems.push({id:genDocId('CMP-'),name:document.getElementById('cb-n').value,components:document.getElementById('cb-c').value,price:parseFloat(document.getElementById('cb-p').value)||0});closeModal();render([['settings','main']])">Save</button>`);
}

function renderPriceListsPage(main) {
  main.innerHTML = `<div class="o-hdr"><div class="o-title">Price Lists</div><button class="btn-blue" onclick="openNewPriceListModal()">+ New Price List</button></div><div class="o-scroll"><table class="o-tbl"><thead><tr><th>Name</th><th>Rule</th><th class="tr-r">Action</th></tr></thead><tbody>${(st.priceLists||[]).map((pl,idx)=>`<tr><td><b>${esc(pl.name)}</b></td><td>${pl.pct?`${pl.mode==='discount'?'Discount':'Markup'} ${pl.pct}%`:'Base Selling Price'}</td><td class="tr-r"><button class="btn-line" style="padding:3px 8px;font-size:11px" onclick="applyPriceListToPos('${pl.id}')">Apply in POS</button> ${idx>0?`<button class="btn-red" style="padding:3px 7px;font-size:11px" onclick="st.priceLists.splice(${idx},1);render([['settings','main']])">Del</button>`:''}</td></tr>`).join('')}</tbody></table></div>`;
}
function openNewPriceListModal() {
  openModal('New Price List', `<div class="fg"><label>Name</label><input id="pl-n" placeholder="e.g. Bulk Dealer (-15%)"></div><div class="fg-2"><div class="fg"><label>Type</label><select id="pl-m"><option value="discount">Discount (-)</option><option value="markup">Markup (+)</option></select></div><div class="fg"><label>Percentage %</label><input id="pl-p" type="number" min="0" max="100" value="10"></div></div>`, `<button class="btn-line" onclick="closeModal()">Cancel</button><button class="btn-blue" onclick="st.priceLists.push({id:genDocId('PL-'),name:document.getElementById('pl-n').value||'Custom',mode:document.getElementById('pl-m').value,pct:parseFloat(document.getElementById('pl-p').value)||0});closeModal();render([['settings','main']])">Save</button>`);
}

function renderAdjustmentsPage(main) {
  main.innerHTML = `<div class="o-hdr"><div class="o-title">Inventory Adjustments</div><button class="btn-blue" onclick="openAdjModal()">+ Adjust Stock</button></div><div class="o-scroll"><table class="o-tbl"><thead><tr><th>Ref</th><th>Date</th><th>Item</th><th>Reason</th><th class="tr-r">Qty Change</th></tr></thead><tbody>${st.adjustments.map(a=>`<tr><td>${a.id}</td><td>${a.date}</td><td>${esc(a.item)}</td><td>${esc(a.reason)}</td><td class="tr-r">${a.qtyChange}</td></tr>`).join('') || '<tr><td colspan="5" class="empty-box">No stock adjustments yet.</td></tr>'}</tbody></table></div>`;
}
function openAdjModal() {
  if (!st.items.length) return toast('Add items first', 'err');
  openModal('Stock Adjustment', `<select id="aj-i">${st.items.map(i=>`<option value="${i.id}">${esc(i.name)} (${i.stock})</option>`).join('')}</select><div class="fg-2"><div class="fg"><label>Qty (+ / -)</label><input id="aj-q" type="number" value="10"></div><div class="fg"><label>Reason</label><input id="aj-r" value="Stock recount"></div></div>`, `<button class="btn-line" onclick="closeModal()">Cancel</button><button class="btn-blue" onclick="const it=getItem(document.getElementById('aj-i').value),q=parseFloat(document.getElementById('aj-q').value)||0;it.stock=Math.max(0,+(it.stock+q).toFixed(2));const aid=genDocId('ADJ-');st.adjustments.unshift({id:aid,date:todayStr(),item:it.name,reason:document.getElementById('aj-r').value,qtyChange:q});closeModal();render([['items',it.id],['adjustments',aid]])">Save</button>`);
}

/* ==================== SALES (CUSTOMERS, ORDERS, INVOICES, PAYMENTS, RETURNS, CREDIT NOTES, CONFLICTS) ==================== */
function renderCustomersPage(main) {
  const list = st.customers.filter(c => c.id !== 'c0');
  if (!list.length) {
    main.innerHTML = `<div class="o-hdr"><div class="o-title">Customers</div><button class="btn-blue" onclick="openCustModal()">+ New Customer</button></div><div class="empty-box">No named customers added yet (Walk-in Customer is always available at POS).</div>`;
    return;
  }
  const cur = list.find(c => c.id === st.selectedCustId) || list[0];
  main.innerHTML = `<div class="md-split"><div class="md-list"><div class="md-list-h"><span>All Customers</span><button class="btn-blue" style="padding:3px 8px" onclick="openCustModal()">+</button></div><div class="md-scroll">${list.map(c=>`<div class="md-row ${c.id===cur.id?'sel':''}" onclick="st.selectedCustId='${c.id}';render()"><div style="color:var(--blue);font-weight:500">${esc(c.name)}</div><div style="font-size:11.5px;color:var(--muted)">Due: ${fmtRs(c.receivables)}</div></div>`).join('')}</div></div><div class="md-detail"><div class="o-hdr"><div class="o-title">${esc(cur.name)}</div><div style="display:flex;gap:7px"><button class="btn-line" onclick="openCustModal('${cur.id}')">Edit</button><button class="btn-blue" onclick="billForCustomer('${cur.id}')">New Bill</button><button class="btn-green" onclick="openReceiveDueModal('${cur.id}')">Receive Due</button></div></div><div class="cust-2col"><div class="cust-c1"><b>${esc(cur.name)}</b><div style="color:var(--muted);font-size:12px;margin:4px 0 12px">${esc(cur.email)} • ${esc(cur.phone)}</div><div style="font-size:12px;color:var(--muted);white-space:pre-line">${esc(cur.address||'-')}</div><div style="font-size:12px;margin-top:10px">GSTIN: <b>${esc(cur.gstin||'Unregistered')}</b> • State: ${esc(cur.state)}</div></div><div class="cust-c2"><div><b>Receivables:</b> <span style="color:var(--red);font-weight:700">${fmtRs(cur.receivables)}</span></div><div style="margin-top:6px"><b>Unused Credits:</b> <span style="color:var(--green);font-weight:700">${fmtRs(cur.credits)}</span></div><div style="margin-top:6px"><b>Loyalty Points:</b> <b>${cur.loyalty || 0} pts</b></div></div></div></div></div>`;
}
function billForCustomer(cid) { st.shell = 'pos'; if (activePosTab().type !== 'invoice') addPosTab(); activePosTab().customerId = cid; render(); focusScan(); }

function openCustModal(editId = null, pickPos = false) {
  const c = editId ? getCust(editId) : { name:'', email:'', phone:'', gstin:'', state:st.store.state, address:'' };
  openModal(editId ? 'Edit Customer' : 'New Customer', `<div class="fg-2"><div class="fg s2"><label>GSTIN (Optional — Auto-Fill)</label><div style="display:flex;gap:6px"><input id="cm-g" value="${esc(c.gstin||'')}" maxlength="15" style="flex:1;text-transform:uppercase"><button type="button" class="btn-blue" onclick="fetchGstinDetails('cm-g','cm')">Get Details</button></div><div id="gst-fetch-status" style="font-size:11.5px;margin-top:2px"></div></div><div class="fg s2"><label>Customer Name *</label><input id="cm-n" value="${esc(c.name)}"></div><div class="fg"><label>Email</label><input id="cm-e" value="${esc(c.email)}"></div><div class="fg"><label>Phone</label><input id="cm-p" value="${esc(c.phone)}"></div><div class="fg"><label>State</label><select id="cm-st">${stateOptionsHtml(c.state || st.store.state)}</select></div><div class="fg s2"><label>Address</label><input id="cm-ad" value="${esc(c.address)}"></div></div>`, `<button class="btn-line" onclick="closeModal()">Cancel</button><button class="btn-blue" onclick="saveCust('${editId||''}',${pickPos})">Save</button>`);
}
function saveCust(editId, pickPos) {
  const name = document.getElementById('cm-n').value.trim(); if (!name) return toast('Customer name required', 'err');
  const d = { name, email:document.getElementById('cm-e').value.trim(), phone:document.getElementById('cm-p').value.trim(), gstin:document.getElementById('cm-g').value.trim().toUpperCase(), state:document.getElementById('cm-st').value, address:document.getElementById('cm-ad').value.trim(), type:'Business', terms:'Due On Receipt' };
  let id = editId;
  if (editId) Object.assign(getCust(editId), d);
  else { id = genDocId('CUST-'); st.customers.push({ id, receivables:0, credits:0, loyalty:0, comments:[], ...d }); st.selectedCustId = id; if (pickPos) activePosTab().customerId = id; }
  closeModal(); render([['customers', id]]);
}

function openReceiveDueModal(cid) {
  const c = getCust(cid);
  const unpaidInvs = st.invoices.filter(i => i.customerId === cid && i.balanceDue > 0 && i.status !== 'Void');
  openModal(`Receive Payment — ${c.name}`, `
    <div class="s-row"><span>Total Receivables</span><b style="color:var(--red)">${fmt(c.receivables)}</b></div>
    <div class="fg"><label>Apply to Credit Invoice</label><select id="rd-inv">${unpaidInvs.length ? unpaidInvs.map(i=>`<option value="${i.id}">${i.id} (Due: ${fmt(i.balanceDue)})</option>`).join('') : '<option value="">General Account Due</option>'}</select></div>
    <div class="fg-2">
      <div class="fg"><label>Amount Received (₹)</label><input id="rd-v" type="number" min="0.01" step="0.01" value="${c.receivables}"></div>
      <div class="fg"><label>Payment Mode</label><select id="rd-m"><option>Cash</option><option>UPI</option><option>Card</option><option>Bank Transfer</option></select></div>
    </div>
  `, `<button class="btn-line" onclick="closeModal()">Cancel</button><button class="btn-green" onclick="recordCustomerDuePayment('${cid}')">Record Payment</button>`);
}

function recordCustomerDuePayment(cid) {
  const c = getCust(cid);
  const amt = Math.max(0, parseFloat(document.getElementById('rd-v').value) || 0);
  if (amt <= 0) return toast('Enter a positive amount', 'err');
  const invId = document.getElementById('rd-inv').value;
  const mode = document.getElementById('rd-m').value;
  const dirtyHints = [['customers', cid]];

  c.receivables = Math.max(0, +(c.receivables - amt).toFixed(2));
  if (invId) {
    const inv = st.invoices.find(i => i.id === invId);
    if (inv) {
      inv.paidAmount = +((inv.paidAmount || 0) + amt).toFixed(2);
      inv.balanceDue = Math.max(0, +(inv.summary.total - inv.paidAmount).toFixed(2));
      inv.status = inv.balanceDue <= 0.01 ? 'Paid' : 'Partially Paid';
      inv.payments = inv.payments || [];
      inv.payments.push({ mode, amount: amt, ref: `Due Collection (${todayStr()})` });
      dirtyHints.push(['invoices', inv.id]);
    }
  }

  const payId = genDocId('CPAY-');
  st.customerPayments.unshift({ id: payId, date: todayStr(), customerId: cid, customerName: c.name, invId: invId || 'Account Due', mode, amount: amt });
  dirtyHints.push(['customerPayments', payId]);

  if (mode === 'Cash' && openSession()) {
    const ses = openSession();
    ses.cashIn = +(ses.cashIn + amt).toFixed(2);
    ses.activities.unshift({ time: new Date().toLocaleTimeString(), type: 'Due Received', reason: `${c.name} (${invId || 'Account'})`, amount: amt });
    dirtyHints.push(['sessions', ses.id]);
  }

  closeModal(); render(dirtyHints); toast(`Recorded ${fmt(amt)} payment`, 'ok');
}

function renderOrdersPage(main) {
  main.innerHTML = `<div class="o-hdr"><div class="o-title">Sales Orders (${st.salesOrders.length})</div><button class="btn-blue" onclick="openNewSOModal()">+ New Sales Order</button></div><div class="o-scroll"><table class="o-tbl"><thead><tr><th>Order#</th><th>Date</th><th>Customer</th><th>Status</th><th class="tr-r">Items</th><th class="tr-r">Action</th></tr></thead><tbody>${st.salesOrders.map(o=>`<tr><td><b>${o.id}</b></td><td>${o.date}</td><td>${esc(getCust(o.customerId).name)}</td><td><span class="pill ${o.status.toLowerCase()}">${o.status}</span></td><td class="tr-r">${o.items.reduce((s,x)=>s+x.qty,0)}</td><td class="tr-r">${o.status!=='Invoiced'?`<button class="btn-blue" style="padding:3px 8px;font-size:11px" onclick="loadSOIntoPos('${o.id}')">Convert to POS Bill</button>`:'Invoiced'}</td></tr>`).join('') || '<tr><td colspan="6" class="empty-box">No sales orders yet. Click <b>+ New Sales Order</b>.</td></tr>'}</tbody></table></div>`;
}
function openNewSOModal() {
  if (!st.items.length) return toast('Add items first', 'err');
  openModal('New Sales Order', `
    <div class="fg-2">
      <div class="fg"><label>Customer</label><select id="so-c">${st.customers.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></div>
      <div class="fg"><label>Item</label><select id="so-i">${st.items.map(i=>`<option value="${i.id}">${esc(i.name)}</option>`).join('')}</select></div>
      <div class="fg"><label>Quantity</label><input id="so-q" type="number" min="1" value="1"></div>
      <div class="fg"><label>Note</label><input id="so-n" placeholder="Delivery / packing note"></div>
    </div>
  `, `<button class="btn-line" onclick="closeModal()">Cancel</button><button class="btn-blue" onclick="saveNewSO()">Create Order</button>`);
}
function saveNewSO() {
  const id = genDocId('SO-');
  const qty = Math.max(1, parseFloat(document.getElementById('so-q').value) || 1);
  st.salesOrders.unshift({ id, date: todayStr(), customerId: document.getElementById('so-c').value, status: 'Confirmed', note: document.getElementById('so-n').value, items: [{ itemId: document.getElementById('so-i').value, qty }] });
  closeModal(); goOffice('orders'); render([['salesOrders', id]]); toast(`Sales Order ${id} created`, 'ok');
}

function renderInvoicesPage(main) {
  main.innerHTML = `<div class="o-hdr"><div class="o-title">Invoices (${st.invoices.length})</div><button class="btn-blue" onclick="goPos()">+ New Bill</button></div><div class="o-scroll"><table class="o-tbl"><thead><tr><th>Invoice</th><th>Date</th><th>Customer</th><th>Status</th><th class="tr-r">Total</th><th class="tr-r">Balance Due</th><th class="tr-r">Actions</th></tr></thead><tbody>${st.invoices.map(i=>`<tr><td class="a-blue" onclick="openReceiptModal('${i.id}')">${i.id}</td><td>${i.date}</td><td>${esc(i.customerName)}</td><td><span class="pill ${i.status.toLowerCase().split(' ')[0]}">${i.status}</span></td><td class="tr-r">${fmt(i.summary.total)}</td><td class="tr-r" style="color:${(i.balanceDue||0)>0?'var(--red)':'var(--muted)'}">${fmt(i.balanceDue||0)}</td><td class="tr-r" style="white-space:nowrap"><button class="btn-line" style="padding:3px 7px;font-size:11px" onclick="openReceiptModal('${i.id}')">Receipt</button> ${i.status!=='Void'&&i.status!=='Returned'?`<button class="btn-line" style="padding:3px 7px;font-size:11px" onclick="openPartialReturnModal('${i.id}')">Return</button>`:''}</td></tr>`).join('') || '<tr><td colspan="7" class="empty-box">No invoices created yet.</td></tr>'}</tbody></table></div>`;
}

function renderPaymentsPage(main) {
  // Exclude Credit Sales from Payments Received until actual money is collected
  const rows = [];
  st.invoices.filter(i => i.status !== 'Void').forEach(i => {
    (i.payments || []).forEach((p, idx) => {
      if (p.mode === 'Credit Sale') return;
      rows.push({ id: `${i.id}-P${idx+1}`, date: i.date, inv: i.id, cust: i.customerName, mode: p.mode, amt: p.amount });
    });
  });
  (st.customerPayments || []).forEach(cp => {
    rows.push({ id: cp.id, date: cp.date, inv: cp.invId, cust: cp.customerName, mode: cp.mode, amt: cp.amount });
  });
  main.innerHTML = `<div class="o-hdr"><div class="o-title">Payments Received (${rows.length})</div></div><div class="o-scroll"><table class="o-tbl"><thead><tr><th>Payment#</th><th>Date</th><th>Invoice</th><th>Customer</th><th>Mode</th><th class="tr-r">Amount</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${r.id}</td><td>${r.date}</td><td>${r.inv}</td><td>${esc(r.cust)}</td><td><span class="pill paid">${esc(r.mode)}</span></td><td class="tr-r"><b>${fmt(r.amt)}</b></td></tr>`).join('') || '<tr><td colspan="6" class="empty-box">No payments received yet.</td></tr>'}</tbody></table></div>`;
}

function renderPackagesPage(main, onlyShipped = false) {
  let rows = onlyShipped ? st.packages.filter(p => p.status !== 'NOT SHIPPED') : st.packages;
  const stC = s => s === 'DELIVERED' ? 'var(--green)' : s === 'SHIPPED' ? 'var(--blue)' : 'var(--red)';
  main.innerHTML = `<div class="o-hdr"><div class="o-title">${onlyShipped?'Shipments':'Packages'}</div><button class="btn-blue" onclick="openPkgModal()">+ New</button></div><div class="o-scroll"><table class="o-tbl"><thead><tr><th>DATE</th><th>PACKAGE#</th><th>SO#</th><th>STATUS</th><th>CUSTOMER</th><th class="tr-r">QTY</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${r.date}</td><td class="a-blue">${r.pkgNo}</td><td>${r.so}</td><td style="font-weight:600;cursor:pointer;color:${stC(r.status)}" onclick="advancePkgStatus('${r.pkgNo}')">${r.status}</td><td>${esc(r.customer)}</td><td class="tr-r">${r.qty}</td></tr>`).join('') || '<tr><td colspan="6" class="empty-box">No packages yet.</td></tr>'}</tbody></table></div>`;
}
function advancePkgStatus(no) { const p = st.packages.find(x => x.pkgNo === no); if (!p) return; p.status = p.status === 'NOT SHIPPED' ? 'SHIPPED' : p.status === 'SHIPPED' ? 'DELIVERED' : 'NOT SHIPPED'; render([['packages', p.id || no]]); }
function openPkgModal() {
  const id = genDocId('PKG-');
  openModal('New Package', `<div class="fg-2"><div class="fg"><label>Customer</label><input id="pk-c"></div><div class="fg"><label>Qty</label><input id="pk-q" type="number" value="1"></div></div>`, `<button class="btn-line" onclick="closeModal()">Cancel</button><button class="btn-blue" onclick="st.packages.unshift({id:'${id}',date:todayStr(),pkgNo:'${id}',carrier:'Home Delivery',tracking:'',so:'-',status:'NOT SHIPPED',shipDate:'',customer:document.getElementById('pk-c').value||'Walk-in',qty:parseFloat(document.getElementById('pk-q').value)||1});closeModal();render([['packages','${id}']])">Create</button>`);
}

function renderReturnsPage(main) {
  main.innerHTML = `<div class="o-hdr"><div class="o-title">Sales Returns (${st.returns.length})</div><button class="btn-blue" onclick="openPartialReturnModal()">+ New Return</button></div><div class="o-scroll"><table class="o-tbl"><thead><tr><th>Return#</th><th>Date</th><th>Invoice</th><th>Customer</th><th>Settlement</th><th class="tr-r">Amount</th></tr></thead><tbody>${st.returns.map(r=>`<tr><td><b>${r.id}</b></td><td>${r.date}</td><td>${r.invId}</td><td>${esc(r.customer)}</td><td>${esc(r.mode)}</td><td class="tr-r">${fmt(r.amount)}</td></tr>`).join('')||'<tr><td colspan="6" class="empty-box">No returns yet.</td></tr>'}</tbody></table></div>`;
}
function renderCreditNotesPage(main) {
  main.innerHTML = `<div class="o-hdr"><div class="o-title">Credit Notes (${st.creditNotes.length})</div></div><div class="o-scroll"><table class="o-tbl"><thead><tr><th>CN#</th><th>Date</th><th>Customer</th><th>Invoice</th><th>Status</th><th class="tr-r">Balance</th></tr></thead><tbody>${st.creditNotes.map(c=>`<tr><td><b>${c.id}</b></td><td>${c.date||'-'}</td><td>${esc(c.customer)}</td><td>${c.invoice||'-'}</td><td><span class="pill ${c.status.toLowerCase()}">${c.status}</span></td><td class="tr-r">${fmt(c.balance)}</td></tr>`).join('') || '<tr><td colspan="6" class="empty-box">No credit notes yet. Credit notes are created automatically when you return an invoice to Store Credit.</td></tr>'}</tbody></table></div>`;
}
function renderConflictsPage(main) {
  main.innerHTML = `<div class="o-hdr"><div class="o-title">Sync Conflicts (${st.conflicts.length})</div>${st.conflicts.length?`<button class="btn-line" onclick="st.conflicts=[];render()">Clear Log</button>`:''}</div><div class="o-scroll">${st.conflicts.length ? `<table class="o-tbl"><thead><tr><th>Time</th><th>Module</th><th>Record ID</th><th>Details</th></tr></thead><tbody>${st.conflicts.map(c=>`<tr><td>${c.time}</td><td>${esc(c.collection)}</td><td>${esc(c.recordId)}</td><td>${esc(c.detail)}</td></tr>`).join('')}</tbody></table>` : `<div class="empty-box">No multi-counter sync conflicts detected.</div>`}</div>`;
}

/* ==================== ALL 6 REPORTS WITH DATE FILTERING ==================== */
function renderReportsSidebar() {
  const salesReps = ['Sales by Customer', 'Sales by Item', 'Order Fulfillment By Item', 'Sales Return History', 'Sales by Category'];
  return `<div class="o-org-row"><span>Reports</span><button style="color:#94a3b8;font-size:11px" onclick="goOffice('items')">Back</button></div>
    <button class="o-nav-sec" onclick="st.navOpen.reportsSales=!st.navOpen.reportsSales;render()"><span>Sales</span><span>${st.navOpen.reportsSales?'v':'>'}</span></button>
    <div class="o-sub-wrap ${st.navOpen.reportsSales?'':'closed'}">${salesReps.map(r=>`<button class="o-sub-item ${st.officeReport===r?'active':''}" onclick="st.officeReport='${r}';st.officePage='reports';render()"><span>${r}</span></button>`).join('')}</div>
    <button class="o-nav-sec" onclick="st.officeReport='Purchases by Vendor';st.officePage='reports';render()"><span>Purchases by Vendor</span><span>></span></button>`;
}

function inDateRange(isoDate) {
  if (!isoDate) return true;
  if (st.reportDateFrom && isoDate < st.reportDateFrom) return false;
  if (st.reportDateTo && isoDate > st.reportDateTo) return false;
  return true;
}

function renderReportsPage(main) {
  const rep = st.officeReport;
  const activeInvs = st.invoices.filter(i => i.status !== 'Void' && i.status !== 'Returned' && inDateRange(i.dateISO));
  let headers = [], rows = [];

  if (rep === 'Purchases by Vendor') {
    headers = ['VENDOR', 'PO COUNT', 'TOTAL BILLED', 'TOTAL PAID', 'BALANCE PAYABLE'];
    rows = st.vendors.map(v => {
      const vb = st.bills.filter(b => b.vendorId === v.id && b.status !== 'Void');
      const tot = vb.reduce((s, b) => s + Number(b.total || 0), 0);
      const pd = vb.reduce((s, b) => s + Number(b.paidAmount || 0), 0);
      return [v.name, String(st.purchaseOrders.filter(p => p.vendorId === v.id).length), fmtRs(tot), fmtRs(pd), fmtRs(tot - pd)];
    });
  } else if (rep === 'Sales by Customer') {
    headers = ['CUSTOMER', 'INVOICES', 'GROSS SALES', 'COLLECTED', 'DUE BALANCE'];
    const map = {};
    activeInvs.forEach(inv => {
      if (!map[inv.customerName]) map[inv.customerName] = { count: 0, total: 0, due: 0 };
      map[inv.customerName].count++;
      map[inv.customerName].total += Number(inv.summary.total || 0);
      map[inv.customerName].due += Number(inv.balanceDue || 0);
    });
    rows = Object.entries(map).map(([name, d]) => [name, String(d.count), fmtRs(d.total), fmtRs(d.total - d.due), fmtRs(d.due)]);
  } else if (rep === 'Sales by Category') {
    headers = ['CATEGORY', 'QTY SOLD', 'NET SALES'];
    const map = {};
    activeInvs.forEach(inv => inv.items.forEach(l => {
      const cat = getItem(l.itemId)?.category || 'General';
      if (!map[cat]) map[cat] = { qty: 0, amt: 0 };
      const netQty = Math.max(0, l.qty - (l.returnedQty || 0));
      map[cat].qty += netQty;
      map[cat].amt += netQty * l.rate * (1 - (l.discPct || 0) / 100);
    }));
    rows = Object.entries(map).map(([cat, d]) => [cat, d.qty.toFixed(2), fmtRs(d.amt)]);
  } else if (rep === 'Sales Return History') {
    headers = ['RETURN#', 'DATE', 'INVOICE#', 'CUSTOMER', 'MODE', 'REFUND AMOUNT'];
    rows = st.returns.filter(r => inDateRange(r.dateISO)).map(r => [r.id, r.date, r.invId, r.customer, r.mode, fmtRs(r.amount)]);
  } else if (rep === 'Order Fulfillment By Item') {
    headers = ['ITEM NAME', 'ORDERED QTY', 'STATUS SUMMARY'];
    const map = {};
    st.salesOrders.forEach(o => o.items.forEach(l => {
      const nm = getItem(l.itemId)?.name || l.itemId;
      if (!map[nm]) map[nm] = { qty: 0, inv: 0, open: 0 };
      map[nm].qty += Number(l.qty || 0);
      if (o.status === 'Invoiced') map[nm].inv += Number(l.qty || 0); else map[nm].open += Number(l.qty || 0);
    }));
    rows = Object.entries(map).map(([nm, d]) => [nm, d.qty.toFixed(2), `Invoiced: ${d.inv} | Pending: ${d.open}`]);
  } else {
    headers = ['ITEM NAME', 'SKU', 'NET QTY SOLD', 'AMOUNT', 'AVG PRICE'];
    const map = {};
    activeInvs.forEach(inv => inv.items.forEach(l => {
      const netQty = Math.max(0, l.qty - (l.returnedQty || 0));
      if (netQty <= 0) return;
      if (!map[l.name]) map[l.name] = { name: l.name, sku: l.sku || '-', qty: 0, amount: 0 };
      map[l.name].qty += netQty;
      map[l.name].amount += netQty * l.rate * (1 - (l.discPct || 0) / 100);
    }));
    rows = Object.values(map).map(r => [r.name, r.sku, r.qty.toFixed(2), fmtRs(r.amount), fmtRs(r.qty > 0 ? r.amount / r.qty : 0)]);
  }

  main.innerHTML = `<div class="o-hdr"><div class="o-title">${esc(rep)}</div><button class="btn-line" onclick="window.print()">Print Report</button></div>
    <div class="filter-bar">
      <label style="font-size:12px;color:var(--muted)">From: <input type="date" value="${st.reportDateFrom}" onchange="st.reportDateFrom=this.value;render()"></label>
      <label style="font-size:12px;color:var(--muted)">To: <input type="date" value="${st.reportDateTo}" onchange="st.reportDateTo=this.value;render()"></label>
      ${st.reportDateFrom||st.reportDateTo?`<button class="btn-line" style="padding:4px 8px;font-size:11px" onclick="st.reportDateFrom='';st.reportDateTo='';render()">Reset Dates</button>`:''}
    </div>
    <div class="o-scroll" style="padding:18px" id="print-area"><table class="o-tbl"><thead><tr>${headers.map((h,i)=>`<th class="${i>=2?'tr-r':''}">${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map((v,i)=>`<td class="${i>=2?'tr-r':''}">${esc(v)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${headers.length}" class="empty-box">No records found for this report / date range.</td></tr>`}</tbody></table></div>`;
}

/* ==================== PURCHASES (ALL 6 MODULES — DOUBLE BILLING BLOCKED) ==================== */
function renderVendorsPage(main) {
  if (!st.vendors.length) {
    main.innerHTML = `<div class="o-hdr"><div class="o-title">Vendors</div><button class="btn-blue" onclick="openVendorModal()">+ New Vendor</button></div><div class="empty-box">No vendors added yet. Click <b>+ New Vendor</b> to add your first supplier.</div>`;
    return;
  }
  const cur = st.vendors.find(v => v.id === st.selectedVendorId) || st.vendors[0];
  const payable = vendorPayable(cur.id);
  const vPOs = st.purchaseOrders.filter(x => x.vendorId === cur.id), vBills = st.bills.filter(x => x.vendorId === cur.id), vPays = st.paymentsMade.filter(x => x.vendorId === cur.id);
  main.innerHTML = `
  <div class="md-split">
    <div class="md-list">
      <div class="md-list-h"><span>All Vendors</span><button class="btn-blue" style="padding:3px 8px" onclick="openVendorModal()">+</button></div>
      <div class="md-scroll">${st.vendors.map(v=>`<div class="md-row ${v.id===cur.id?'sel':''}" onclick="st.selectedVendorId='${v.id}';render()"><div style="display:flex;justify-content:space-between"><span style="font-weight:500;color:var(--blue)">${esc(v.name)}</span>${v.status==='Inactive'?'<span class="pill inactive">Inactive</span>':''}</div><div style="font-size:11.5px;color:var(--muted);margin-top:2px">Payable: ${fmtRs(vendorPayable(v.id))}</div></div>`).join('')}</div>
    </div>
    <div class="md-detail">
      <div class="o-hdr"><div class="o-title"><span>${esc(cur.name)}</span><span class="pill ${cur.status.toLowerCase()}">${cur.status}</span></div><div style="display:flex;gap:7px"><button class="btn-line" onclick="openVendorModal('${cur.id}')">Edit</button><button class="btn-blue" onclick="openNewPOModal('${cur.id}')">+ PO</button><button class="btn-line" onclick="toggleVendorStatus('${cur.id}')">${cur.status==='Active'?'Mark Inactive':'Mark Active'}</button></div></div>
      <div class="sub-tabs">${['overview','comments','purchases','statement'].map(tb=>`<button class="sub-tab ${st.vendorSubTab===tb?'on':''}" onclick="st.vendorSubTab='${tb}';render()">${tb[0].toUpperCase()+tb.slice(1)}</button>`).join('')}</div>
      ${st.vendorSubTab==='overview' ? `
        <div class="cust-2col">
          <div class="cust-c1">
            <div style="font-weight:700;font-size:14px">${esc(cur.contact||cur.name)}</div>
            <div style="font-size:12px;color:var(--muted);margin-bottom:12px">${esc(cur.company||'')} • ${esc(cur.email)} • ${esc(cur.phone)}</div>
            <div style="font-size:12px;color:var(--muted);white-space:pre-line;margin-bottom:14px">${esc(cur.address||'-')}</div>
            <div style="font-size:12px;color:var(--muted)">GSTIN: <b>${esc(cur.gstin||'Unregistered')}</b> • State: ${esc(cur.state)}</div>
          </div>
          <div class="cust-c2">
            <table class="o-tbl" style="background:#fff;border:1px solid var(--border);margin-bottom:14px"><thead><tr><th>CURRENCY</th><th class="tr-r">PAYABLES</th><th class="tr-r">CREDITS</th></tr></thead><tbody><tr><td>INR</td><td class="tr-r" style="color:var(--red);font-weight:700">${fmtRs(payable)}</td><td class="tr-r" style="color:var(--green);font-weight:700">${fmtRs(cur.unusedCredits)}</td></tr></tbody></table>
            <div style="display:flex;gap:8px"><button class="btn-line" onclick="openNewBillModal('${cur.id}')">+ Bill</button>${payable>0?`<button class="btn-green" onclick="openRecordPaymentMadeModal('${cur.id}')">Record Payment</button>`:''}</div>
          </div>
        </div>
      ` : st.vendorSubTab==='comments' ? `<div class="o-scroll" style="padding:18px"><div style="display:flex;gap:8px;margin-bottom:12px"><input id="v-cm-inp" placeholder="Add comment..." style="flex:1"><button class="btn-blue" onclick="addVendorComment('${cur.id}')">Add</button></div>${(cur.comments||[]).map(cm=>`<div style="padding:9px;border:1px solid var(--border);border-radius:4px;margin-bottom:6px"><small style="color:var(--muted)">${cm.date}</small><div>${esc(cm.text)}</div></div>`).join('')||'No comments.'}</div>`
      : st.vendorSubTab==='purchases' ? `<div class="o-scroll" style="padding:16px"><b>Purchase Orders (${vPOs.length})</b><table class="o-tbl" style="border:1px solid var(--border);margin:6px 0 14px"><thead><tr><th>PO#</th><th>Date</th><th>Status</th><th class="tr-r">Total</th></tr></thead><tbody>${vPOs.map(x=>`<tr><td>${x.id}</td><td>${x.date}</td><td>${x.status}</td><td class="tr-r">${fmt(x.total)}</td></tr>`).join('')||'<tr><td colspan="4">None</td></tr>'}</tbody></table><b>Bills (${vBills.length})</b><table class="o-tbl" style="border:1px solid var(--border);margin-top:6px"><thead><tr><th>Bill#</th><th>Date</th><th>Status</th><th class="tr-r">Balance</th></tr></thead><tbody>${vBills.map(x=>`<tr><td>${x.id}</td><td>${x.date}</td><td>${x.status}</td><td class="tr-r">${fmt(x.balance)}</td></tr>`).join('')||'<tr><td colspan="4">None</td></tr>'}</tbody></table></div>`
      : `<div class="o-scroll" style="padding:20px" id="print-area"><div style="max-width:600px;border:1px solid var(--border);border-radius:6px;padding:16px"><div style="display:flex;justify-content:space-between;margin-bottom:10px"><b>Vendor Statement — ${esc(cur.name)}</b><button class="btn-blue" onclick="window.print()">Print</button></div><div class="s-row"><span>Total Billed</span><b>${fmt(vBills.reduce((s,b)=>s+b.total,0))}</b></div><div class="s-row"><span>Total Paid</span><b style="color:var(--green)">${fmt(vPays.reduce((s,p)=>s+p.amount,0))}</b></div><div class="s-row"><span>Balance Payable</span><b style="color:var(--red)">${fmt(payable)}</b></div></div></div>`}
    </div>
  </div>`;
}
function addVendorComment(vid) { const t = document.getElementById('v-cm-inp').value.trim(); if (!t) return; const v = getVendor(vid); v.comments = v.comments || []; v.comments.unshift({ date: todayStr(), text: t }); render([['vendors', vid]]); }
function toggleVendorStatus(vid) { const v = getVendor(vid); v.status = v.status === 'Active' ? 'Inactive' : 'Active'; render([['vendors', vid]]); }

function renderPurchaseOrdersPage(main) {
  const rows = st.poFilter === 'All' ? st.purchaseOrders : st.purchaseOrders.filter(p => p.status === st.poFilter);
  main.innerHTML = `<div class="o-hdr"><div class="o-title">Purchase Orders (${rows.length})</div><div style="display:flex;gap:8px"><button class="btn-line" onclick="exportCSV('po')">CSV</button><button class="btn-blue" onclick="openNewPOModal()">+ New Purchase Order</button></div></div>
    <div class="filter-bar">${['All','Draft','Issued','Cancelled'].map(f=>`<button class="${st.poFilter===f?'btn-blue':'btn-line'}" style="padding:4px 10px" onclick="st.poFilter='${f}';render()">${f}</button>`).join('')}</div>
    <div class="o-scroll"><table class="o-tbl"><thead><tr><th>DATE</th><th>PO#</th><th>VENDOR</th><th>STATUS</th><th>RECEIVED</th><th>BILLED</th><th class="tr-r">AMOUNT</th><th class="tr-r">ACTIONS</th></tr></thead><tbody>
      ${rows.map(po=>`<tr><td>${po.date}</td><td class="a-blue" onclick="printPOModal('${po.id}')">${po.id}</td><td>${esc(getVendor(po.vendorId).name)}</td><td><span class="pill ${po.status.toLowerCase()}">${po.status}</span></td><td><span class="pill ${po.receivedStatus==='Received'?'received':po.receivedStatus==='Partially Received'?'partial':'draft'}">${po.receivedStatus}</span></td><td><span class="pill ${po.billedStatus==='Billed'?'billed':'draft'}">${po.billedStatus}</span></td><td class="tr-r"><b>${fmt(po.total)}</b></td><td class="tr-r" style="white-space:nowrap">${po.status==='Draft'?`<button class="btn-blue" style="padding:3px 7px;font-size:11px" onclick="issuePO('${po.id}')">Issue</button>`:''} ${po.status==='Issued'&&po.receivedStatus!=='Received'?`<button class="btn-green" style="padding:3px 7px;font-size:11px" onclick="openNewReceiveModal('${po.id}')">Receive Goods</button>`:''} ${po.status==='Issued'&&po.billedStatus!=='Billed'?`<button class="btn-line" style="padding:3px 7px;font-size:11px" onclick="convertPOToBill('${po.id}')">Convert to Bill</button>`:''} ${po.status!=='Cancelled'&&po.billedStatus!=='Billed'?`<button class="btn-red" style="padding:3px 7px;font-size:11px" onclick="cancelPO('${po.id}')">Cancel</button>`:''}</td></tr>`).join('') || '<tr><td colspan="8" class="empty-box">No purchase orders yet.</td></tr>'}
    </tbody></table></div>`;
}
function renderPurchaseReceivesPage(main) {
  main.innerHTML = `<div class="o-hdr"><div class="o-title">Purchase Receives (${st.purchaseReceives.length})</div><button class="btn-blue" onclick="openNewReceiveModal()">+ New Purchase Receive</button></div><div class="o-scroll"><table class="o-tbl"><thead><tr><th>DATE</th><th>RECEIVE#</th><th>PO#</th><th>VENDOR</th><th>STATUS</th><th>BILLED</th><th class="tr-r">QTY</th><th class="tr-r">ACTION</th></tr></thead><tbody>${st.purchaseReceives.map(pr=>{const po=st.purchaseOrders.find(x=>x.id===pr.poId);const isBilled=pr.billed||(po&&po.billedStatus==='Billed');return`<tr><td>${pr.date}</td><td class="a-blue">${pr.id}</td><td>${pr.poId}</td><td>${esc(getVendor(pr.vendorId).name)}</td><td><span class="pill received">${pr.status}</span></td><td><span class="pill ${isBilled?'billed':'draft'}">${isBilled?'Billed':'Not Billed'}</span></td><td class="tr-r"><b>${pr.totalQty}</b></td><td class="tr-r">${!isBilled?`<button class="btn-blue" style="padding:3px 8px;font-size:11px" onclick="convertReceiveToBill('${pr.id}')">Convert to Bill</button>`:'Billed'}</td></tr>`;}).join('') || '<tr><td colspan="8" class="empty-box">No purchase receives yet.</td></tr>'}</tbody></table></div>`;
}
function renderBillsPage(main) {
  const rows = st.billFilter === 'All' ? st.bills : st.bills.filter(b => b.status === st.billFilter);
  const due = st.bills.filter(b => b.status !== 'Void' && b.status !== 'Draft').reduce((s, b) => s + b.balance, 0);
  main.innerHTML = `<div class="o-hdr"><div class="o-title">Bills (${rows.length}) <span style="font-size:12px;color:var(--red)">Payable: ${fmt(due)}</span></div><button class="btn-blue" onclick="openNewBillModal()">+ New Bill</button></div>
    <div class="filter-bar">${['All','Draft','Open','Partially Paid','Paid','Void'].map(f=>`<button class="${st.billFilter===f?'btn-blue':'btn-line'}" style="padding:4px 10px" onclick="st.billFilter='${f}';render()">${f}</button>`).join('')}</div>
    <div class="o-scroll"><table class="o-tbl"><thead><tr><th>DATE</th><th>BILL#</th><th>PO#</th><th>VENDOR</th><th>STATUS</th><th class="tr-r">AMOUNT</th><th class="tr-r">BALANCE</th><th class="tr-r">ACTIONS</th></tr></thead><tbody>
      ${rows.map(b=>{const v=getVendor(b.vendorId);return`<tr><td>${b.date}</td><td class="a-blue" onclick="printBillModal('${b.id}')">${b.id}</td><td>${b.poId||'-'}</td><td>${esc(v.name)}</td><td><span class="pill ${b.status.toLowerCase().split(' ')[0]}">${b.status}</span></td><td class="tr-r">${fmt(b.total)}</td><td class="tr-r" style="font-weight:700;color:${b.balance>0?'var(--red)':'var(--green)'}">${fmt(b.balance)}</td><td class="tr-r" style="white-space:nowrap">${b.status==='Draft'?`<button class="btn-blue" style="padding:3px 7px;font-size:11px" onclick="markBillOpen('${b.id}')">Open</button>`:''} ${(b.status==='Open'||b.status==='Partially Paid')?`<button class="btn-green" style="padding:3px 7px;font-size:11px" onclick="openRecordPaymentMadeModal('${b.vendorId}','${b.id}')">Record Payment</button>`:''} ${(b.status==='Open'||b.status==='Partially Paid')&&v.unusedCredits>0?`<button class="btn-line" style="padding:3px 7px;font-size:11px" onclick="applyVendorCreditToBill('${b.id}')">Apply Credit</button>`:''}</td></tr>`;}).join('') || '<tr><td colspan="8" class="empty-box">No vendor bills yet.</td></tr>'}
    </tbody></table></div>`;
}
function renderPaymentsMadePage(main) {
  main.innerHTML = `<div class="o-hdr"><div class="o-title">Payments Made (${st.paymentsMade.length})</div><button class="btn-blue" onclick="openRecordPaymentMadeModal()">+ Record Payment</button></div><div class="o-scroll"><table class="o-tbl"><thead><tr><th>DATE</th><th>PAYMENT#</th><th>VENDOR</th><th>BILL#</th><th>MODE</th><th>PAID THROUGH</th><th class="tr-r">AMOUNT</th><th class="tr-r">EXCESS</th></tr></thead><tbody>${st.paymentsMade.map(p=>`<tr><td>${p.date}</td><td class="a-blue">${p.id}</td><td>${esc(getVendor(p.vendorId).name)}</td><td>${p.billId||'Advance'}</td><td><span class="pill paid">${p.mode}</span></td><td>${esc(p.paidThrough)}</td><td class="tr-r"><b>${fmt(p.amount)}</b></td><td class="tr-r">${p.excess>0?fmt(p.excess):'-'}</td></tr>`).join('') || '<tr><td colspan="8" class="empty-box">No payments made yet.</td></tr>'}</tbody></table></div>`;
}
function renderVendorCreditsPage(main) {
  main.innerHTML = `<div class="o-hdr"><div class="o-title">Vendor Credits (${st.vendorCredits.length})</div><button class="btn-blue" onclick="openNewVendorCreditModal()">+ New Vendor Credit</button></div><div class="o-scroll"><table class="o-tbl"><thead><tr><th>DATE</th><th>CREDIT#</th><th>VENDOR</th><th>REASON</th><th>STATUS</th><th class="tr-r">BALANCE</th><th class="tr-r">ACTION</th></tr></thead><tbody>${st.vendorCredits.map(vc=>`<tr><td>${vc.date}</td><td class="a-blue">${vc.id}</td><td>${esc(getVendor(vc.vendorId).name)}</td><td>${esc(vc.reason)}</td><td><span class="pill ${vc.status.toLowerCase()}">${vc.status}</span></td><td class="tr-r" style="color:var(--green);font-weight:700">${fmt(vc.balance)}</td><td class="tr-r">${vc.balance>0?`<button class="btn-blue" style="padding:3px 8px;font-size:11px" onclick="openApplyCreditPicker('${vc.id}')">Apply to Bill</button>`:'Applied'}</td></tr>`).join('') || '<tr><td colspan="7" class="empty-box">No vendor credits yet.</td></tr>'}</tbody></table></div>`;
}

function openVendorModal(editId = null) {
  const v = editId ? getVendor(editId) : { name:'', company:'', contact:'', email:'', phone:'', gstin:'', state:st.store.state, address:'', terms:'Net 15' };
  openModal(editId ? 'Edit Vendor' : 'New Vendor', `
    <div class="fg-2">
      <div class="fg s2"><label>GSTIN (15-Digit — Auto-Fill)</label><div style="display:flex;gap:6px"><input id="vm-g" value="${esc(v.gstin)}" maxlength="15" style="flex:1;text-transform:uppercase" placeholder="e.g. 19AAAAA0000A1Z5"><button type="button" class="btn-blue" onclick="fetchGstinDetails('vm-g','vm')">Get Details</button></div><div id="gst-fetch-status" style="font-size:11.5px;margin-top:2px"></div></div>
      <div class="fg"><label>Vendor Name *</label><input id="vm-n" value="${esc(v.name)}"></div>
      <div class="fg"><label>Company Name</label><input id="vm-co" value="${esc(v.company)}"></div>
      <div class="fg"><label>Contact Person</label><input id="vm-ct" value="${esc(v.contact)}"></div>
      <div class="fg"><label>Phone</label><input id="vm-ph" value="${esc(v.phone)}"></div>
      <div class="fg"><label>Email</label><input id="vm-em" value="${esc(v.email)}"></div>
      <div class="fg"><label>State</label><select id="vm-st">${stateOptionsHtml(v.state || st.store.state)}</select></div>
      <div class="fg s2"><label>Address</label><textarea id="vm-ad" rows="2">${esc(v.address)}</textarea></div>
    </div>
  `, `<button class="btn-line" onclick="closeModal()">Cancel</button><button class="btn-blue" onclick="saveVendorModal('${editId||''}')">Save Vendor</button>`);
}
function saveVendorModal(editId) {
  const name = document.getElementById('vm-n').value.trim(); if (!name) return toast('Vendor name required', 'err');
  const d = { name, company:document.getElementById('vm-co').value.trim(), contact:document.getElementById('vm-ct').value.trim(), phone:document.getElementById('vm-ph').value.trim(), email:document.getElementById('vm-em').value.trim(), gstin:document.getElementById('vm-g').value.trim().toUpperCase(), state:document.getElementById('vm-st').value, terms:'Net 15', address:document.getElementById('vm-ad').value.trim() };
  let id = editId;
  if (editId) Object.assign(getVendor(editId), d);
  else { id = genDocId('VND-'); st.vendors.unshift({ id, status:'Active', unusedCredits:0, comments:[], timeline:[], ...d }); st.selectedVendorId = id; }
  closeModal(); render([['vendors', id]]); toast('Vendor saved', 'ok');
}

let draftPOLines = [];
function openNewPOModal(presetVendorId = null) {
  const activeV = st.vendors.filter(v => v.status === 'Active');
  if (!activeV.length) return toast('Add a Vendor first', 'err');
  if (!st.items.length) return toast('Add Items first', 'err');
  draftPOLines = [{ itemId: st.items[0].id, qty: 10, rate: st.items[0].purchaseRate, taxRate: st.items[0].taxRate }];
  openModal('New Purchase Order', `
    <div class="fg-2">
      <div class="fg"><label>Vendor</label><select id="po-v">${activeV.map(v=>`<option value="${v.id}" ${v.id===presetVendorId?'selected':''}>${esc(v.name)}</option>`).join('')}</select></div>
      <div class="fg"><label>Expected Date</label><input id="po-exp" type="date" value="${todayISO()}"></div>
      <div class="fg"><label>Ref #</label><input id="po-ref" value="${genDocId('REF-')}"></div>
      <div class="fg"><label>Discount (%)</label><input id="po-disc" type="number" min="0" max="100" value="0" oninput="renderDraftPOLines()"></div>
    </div>
    <div style="display:flex;justify-content:space-between;align-items:center"><b>Line Items</b><button class="btn-line" style="padding:3px 8px;font-size:11px" onclick="draftPOLines.push({itemId:st.items[0].id,qty:5,rate:st.items[0].purchaseRate,taxRate:st.items[0].taxRate});renderDraftPOLines()">+ Add Row</button></div>
    <div id="po-lines-host"></div>
  `, `<button class="btn-line" onclick="closeModal()">Cancel</button><button class="btn-line" onclick="saveNewPO('Draft')">Save Draft</button><button class="btn-blue" onclick="saveNewPO('Issued')">Save &amp; Issue</button>`, true);
  renderDraftPOLines();
}
function updPOLine(i, f, v) { if (f === 'itemId') { const it = getItem(v); draftPOLines[i].itemId = v; draftPOLines[i].rate = it.purchaseRate; draftPOLines[i].taxRate = it.taxRate; } else draftPOLines[i][f] = Math.max(0, parseFloat(v) || 0); renderDraftPOLines(); }
function renderDraftPOLines() {
  const dp = Math.min(100, Math.max(0, parseFloat(document.getElementById('po-disc')?.value) || 0)); let sub = 0, tax = 0;
  const rows = draftPOLines.map((l, i) => {
    const s = l.qty * l.rate * (1 - dp / 100), t = s * (l.taxRate / 100); sub += s; tax += t;
    return `<tr><td><select onchange="updPOLine(${i},'itemId',this.value)" style="width:100%">${st.items.map(it=>`<option value="${it.id}" ${it.id===l.itemId?'selected':''}>${esc(it.name.slice(0,36))}</option>`).join('')}</select></td><td><input type="number" min="1" value="${l.qty}" style="width:64px" onchange="updPOLine(${i},'qty',this.value)"></td><td><input type="number" min="0" step="0.01" value="${l.rate}" style="width:82px" onchange="updPOLine(${i},'rate',this.value)"></td><td>${l.taxRate}%</td><td class="tr-r"><b>${fmt(s+t)}</b></td><td>${draftPOLines.length>1?`<button style="color:var(--red)" onclick="draftPOLines.splice(${i},1);renderDraftPOLines()">&times;</button>`:''}</td></tr>`;
  }).join('');
  document.getElementById('po-lines-host').innerHTML = `<table class="o-tbl" style="border:1px solid var(--border)"><thead><tr><th>Item</th><th>Qty</th><th>Rate</th><th>GST</th><th class="tr-r">Total</th><th></th></tr></thead><tbody>${rows}</tbody></table><div style="text-align:right;margin-top:6px">Grand Total: <b style="color:var(--blue)">${fmt(sub+tax)}</b></div>`;
}
function saveNewPO(status) {
  const vendorId = document.getElementById('po-v').value, dp = Math.min(100, Math.max(0, parseFloat(document.getElementById('po-disc').value) || 0));
  let sub = 0, tax = 0;
  const items = draftPOLines.map(l => { const it = getItem(l.itemId), s = l.qty * l.rate * (1 - dp / 100), t = s * (l.taxRate / 100); sub += s; tax += t; return { itemId: it.id, name: it.name, sku: it.sku, qty: l.qty, receivedQty: 0, rate: l.rate, taxRate: l.taxRate }; });
  const id = genDocId('PO-'), total = +(sub + tax).toFixed(2);
  st.purchaseOrders.unshift({ id, date: todayStr(), expectedDate: document.getElementById('po-exp').value, vendorId, ref: document.getElementById('po-ref').value, status, receivedStatus: 'Not Received', billedStatus: 'Not Billed', discountPct: dp, items, subTotal: +sub.toFixed(2), tax: +tax.toFixed(2), total });
  closeModal(); goOffice('purchaseorders'); render([['purchaseOrders', id]]); toast(`${id} saved`, 'ok');
}
function issuePO(id) { st.purchaseOrders.find(x => x.id === id).status = 'Issued'; render([['purchaseOrders', id]]); }
function cancelPO(id) { st.purchaseOrders.find(x => x.id === id).status = 'Cancelled'; render([['purchaseOrders', id]]); }
function printPOModal(id) { const po = st.purchaseOrders.find(x => x.id === id); openModal(`PO — ${po.id}`, `<div id="print-area" class="receipt a4"><b>${po.id}</b> — ${esc(getVendor(po.vendorId).name)}<div class="r-hr"></div>${po.items.map(l=>`<div>${esc(l.name)} x${l.qty} @ ${fmt(l.rate)}</div>`).join('')}<div class="r-hr"></div><b>Total: ${fmt(po.total)}</b></div>`, `<button class="btn-blue" onclick="window.print()">Print</button><button class="btn-line" onclick="closeModal()">Close</button>`, true); }

function openNewReceiveModal(presetPoId = null) {
  const openPOs = st.purchaseOrders.filter(p => p.status === 'Issued' && p.receivedStatus !== 'Received');
  if (!openPOs.length) return toast('No open Issued POs to receive', 'warn');
  const po = presetPoId ? openPOs.find(x => x.id === presetPoId) || openPOs[0] : openPOs[0];
  openModal('Receive Goods (Purchase Receive)', `
    <select onchange="openNewReceiveModal(this.value)">${openPOs.map(x=>`<option value="${x.id}" ${x.id===po.id?'selected':''}>${x.id} — ${esc(getVendor(x.vendorId).name)}</option>`).join('')}</select>
    <table class="o-tbl" style="border:1px solid var(--border)"><thead><tr><th>Item</th><th class="tr-r">Ordered</th><th class="tr-r">Recv Now</th></tr></thead><tbody>
      ${po.items.map((l,i)=>{const rem=Math.max(0,l.qty-(l.receivedQty||0));return`<tr><td>${esc(l.name)}</td><td class="tr-r">${l.qty}</td><td class="tr-r"><input id="prq-${i}" type="number" min="0" max="${rem}" value="${rem}" style="width:70px;text-align:right"></td></tr>`;}).join('')}
    </tbody></table>
  `, `<button class="btn-line" onclick="closeModal()">Cancel</button><button class="btn-green" onclick="saveReceive('${po.id}')">Save &amp; Add Stock</button>`, true);
}
function saveReceive(poId) {
  const po = st.purchaseOrders.find(x => x.id === poId); const rec = []; let tq = 0;
  const dirtyHints = [['purchaseOrders', po.id]];
  po.items.forEach((l, i) => {
    const q = Math.min(l.qty - (l.receivedQty || 0), Math.max(0, parseFloat(document.getElementById(`prq-${i}`).value) || 0));
    if (q > 0) { l.receivedQty = (l.receivedQty || 0) + q; const it = getItem(l.itemId); if (it) { it.stock = +(it.stock + q).toFixed(2); dirtyHints.push(['items', it.id]); } rec.push({ itemId: l.itemId, name: l.name, qty: q, rate: l.rate, taxRate: l.taxRate }); tq += q; }
  });
  if (tq <= 0) return toast('Enter qty > 0', 'err');
  po.receivedStatus = po.items.every(l => (l.receivedQty || 0) >= l.qty) ? 'Received' : 'Partially Received';
  const id = genDocId('PR-');
  const alreadyBilled = po.billedStatus === 'Billed';
  st.purchaseReceives.unshift({ id, date: todayStr(), poId: po.id, vendorId: po.vendorId, status: 'Received', billed: alreadyBilled, items: rec, totalQty: tq });
  dirtyHints.push(['purchaseReceives', id]);
  closeModal(); goOffice('purchasereceives'); render(dirtyHints); toast(`${id}: +${tq} added to Stock`, 'ok');
}

function convertPOToBill(poId) {
  const po = st.purchaseOrders.find(x => x.id === poId);
  if (!po || po.billedStatus === 'Billed') return toast('This PO has already been billed', 'warn');
  const id = genDocId('BILL-');
  st.bills.unshift({ id, date: todayStr(), dueDate: todayStr(), vendorId: po.vendorId, poId: po.id, status: 'Open', items: JSON.parse(JSON.stringify(po.items)), subTotal: po.subTotal, tax: po.tax, total: po.total, paidAmount: 0, balance: po.total, notes: `From ${po.id}` });
  po.billedStatus = 'Billed';
  st.purchaseReceives.filter(r => r.poId === po.id).forEach(r => { r.billed = true; });
  goOffice('bills'); render([['bills', id], ['purchaseOrders', po.id]]); toast(`${id} created`, 'ok');
}

function convertReceiveToBill(prId) {
  const pr = st.purchaseReceives.find(x => x.id === prId);
  const po = st.purchaseOrders.find(x => x.id === pr?.poId);
  if (!pr || pr.billed || (po && po.billedStatus === 'Billed')) {
    return toast('Already billed — duplicate bill prevented', 'warn');
  }
  let s = 0, t = 0;
  pr.items.forEach(l => { const x = l.qty * l.rate; s += x; t += x * (l.taxRate / 100); });
  const tot = +(s + t).toFixed(2), id = genDocId('BILL-');
  st.bills.unshift({ id, date: todayStr(), dueDate: todayStr(), vendorId: pr.vendorId, poId: pr.poId, status: 'Open', items: JSON.parse(JSON.stringify(pr.items)), subTotal: +s.toFixed(2), tax: +t.toFixed(2), total: tot, paidAmount: 0, balance: tot, notes: `From ${pr.id}` });
  pr.billed = true;
  const hints = [['bills', id], ['purchaseReceives', pr.id]];
  if (po) { po.billedStatus = 'Billed'; hints.push(['purchaseOrders', po.id]); }
  goOffice('bills'); render(hints); toast(`${id} created`, 'ok');
}

function openNewBillModal(vid = null) {
  const av = st.vendors.filter(v => v.status === 'Active');
  if (!av.length) return toast('Add a Vendor first', 'err');
  if (!st.items.length) return toast('Add Items first', 'err');
  openModal('New Vendor Bill', `<div class="fg-2"><div class="fg"><label>Vendor</label><select id="bl-v">${av.map(v=>`<option value="${v.id}" ${v.id===vid?'selected':''}>${esc(v.name)}</option>`).join('')}</select></div><div class="fg"><label>Bill#</label><input id="bl-no" value="${genDocId('BILL-')}"></div><div class="fg"><label>Item</label><select id="bl-it">${st.items.map(i=>`<option value="${i.id}">${esc(i.name.slice(0,32))}</option>`).join('')}</select></div><div class="fg"><label>Qty</label><input id="bl-q" type="number" min="1" value="10"></div></div>`, `<button class="btn-line" onclick="closeModal()">Cancel</button><button class="btn-blue" onclick="saveManualBill()">Save Open Bill</button>`);
}
function saveManualBill() {
  const vendorId = document.getElementById('bl-v').value, it = getItem(document.getElementById('bl-it').value), qty = Math.max(1, parseFloat(document.getElementById('bl-q').value) || 1);
  const sub = +(qty * it.purchaseRate).toFixed(2), tax = +(sub * (it.taxRate / 100)).toFixed(2), total = +(sub + tax).toFixed(2);
  it.stock = +(it.stock + qty).toFixed(2);
  const id = document.getElementById('bl-no').value.trim() || genDocId('BILL-');
  st.bills.unshift({ id, date: todayStr(), dueDate: todayStr(), vendorId, poId: '', status: 'Open', items: [{ itemId: it.id, name: it.name, qty, rate: it.purchaseRate, taxRate: it.taxRate }], subTotal: sub, tax, total, paidAmount: 0, balance: total, notes: '' });
  closeModal(); goOffice('bills'); render([['bills', id], ['items', it.id]]); toast('Bill saved & stock added', 'ok');
}
function markBillOpen(id) { st.bills.find(x => x.id === id).status = 'Open'; render([['bills', id]]); }
function printBillModal(id) { const b = st.bills.find(x => x.id === id); openModal(`Bill — ${b.id}`, `<div id="print-area" class="receipt a4"><b>${b.id}</b> — ${esc(getVendor(b.vendorId).name)}<div class="r-hr"></div>Total: <b>${fmt(b.total)}</b> | Balance: <b style="color:var(--red)">${fmt(b.balance)}</b></div>`, `<button class="btn-blue" onclick="window.print()">Print</button><button class="btn-line" onclick="closeModal()">Close</button>`, true); }

function openRecordPaymentMadeModal(presetVid = null, presetBid = null) {
  if (!st.vendors.length) return toast('Add a Vendor first', 'err');
  const vId = presetVid || st.vendors[0].id;
  const unpaid = st.bills.filter(b => b.vendorId === vId && (b.status === 'Open' || b.status === 'Partially Paid'));
  const tb = presetBid ? unpaid.find(b => b.id === presetBid) : unpaid[0];
  openModal('Record Payment Made', `<div class="fg-2"><div class="fg"><label>Vendor</label><select id="pm-v" onchange="openRecordPaymentMadeModal(this.value)">${st.vendors.map(v=>`<option value="${v.id}" ${v.id===vId?'selected':''}>${esc(v.name)}</option>`).join('')}</select></div><div class="fg"><label>Bill</label><select id="pm-b">${unpaid.length?unpaid.map(b=>`<option value="${b.id}" ${tb&&b.id===tb.id?'selected':''}>${b.id} (${fmt(b.balance)})</option>`).join(''):'<option value="">Advance Credit</option>'}</select></div><div class="fg"><label>Amount (₹)</label><input id="pm-a" type="number" min="0.01" step="0.01" value="${tb?tb.balance:500}"></div><div class="fg"><label>Mode</label><select id="pm-m"><option>Bank Transfer</option><option>UPI</option><option>Cash</option></select></div><div class="fg s2"><label>Paid Through</label><select id="pm-t"><option>Bank Account</option><option>Petty Cash (Register Drawer)</option></select></div></div>`, `<button class="btn-line" onclick="closeModal()">Cancel</button><button class="btn-green" onclick="savePaymentMade()">Save Payment</button>`);
}
function savePaymentMade() {
  const vendorId = document.getElementById('pm-v').value, billId = document.getElementById('pm-b').value, amt = Math.max(0, parseFloat(document.getElementById('pm-a').value) || 0);
  if (amt <= 0) return;
  const mode = document.getElementById('pm-m').value, paidThrough = document.getElementById('pm-t').value, v = getVendor(vendorId);
  const hints = [['vendors', vendorId]];
  let excess = 0;
  if (billId) {
    const b = st.bills.find(x => x.id === billId), app = Math.min(b.balance, amt);
    excess = +(amt - app).toFixed(2); b.paidAmount = +(b.paidAmount + app).toFixed(2); b.balance = +(b.total - b.paidAmount).toFixed(2);
    b.status = b.balance <= 0.01 ? 'Paid' : 'Partially Paid';
    hints.push(['bills', b.id]);
  } else excess = amt;
  if (excess > 0) {
    const dnId = genDocId('DN-');
    v.unusedCredits = +(v.unusedCredits + excess).toFixed(2);
    st.vendorCredits.unshift({ id: dnId, date: todayStr(), vendorId, ref: 'EXCESS', reason: 'Excess payment', total: excess, balance: excess, status: 'Open' });
    hints.push(['vendorCredits', dnId]);
  }
  if (paidThrough.includes('Petty Cash') && openSession()) {
    const ses = openSession();
    ses.cashOut += amt;
    ses.activities.unshift({ time: new Date().toLocaleTimeString(), type: 'Cash Out', reason: `Paid ${v.name}`, amount: amt });
    hints.push(['sessions', ses.id]);
  }
  const pmId = genDocId('PM-');
  st.paymentsMade.unshift({ id: pmId, date: todayStr(), vendorId, billId, mode, paidThrough, ref: '', amount: amt, excess });
  hints.push(['paymentsMade', pmId]);
  closeModal(); render(hints); toast('Payment recorded', 'ok');
}
function openNewVendorCreditModal(vid = null) {
  if (!st.vendors.length) return toast('Add a Vendor first', 'err');
  openModal('New Vendor Credit', `<div class="fg-2"><div class="fg"><label>Vendor</label><select id="vc-v">${st.vendors.map(v=>`<option value="${v.id}" ${v.id===vid?'selected':''}>${esc(v.name)}</option>`).join('')}</select></div><div class="fg"><label>Amount (₹)</label><input id="vc-a" type="number" min="1" value="500"></div><div class="fg s2"><label>Reason</label><input id="vc-r" value="Purchase return"></div></div>`, `<button class="btn-line" onclick="closeModal()">Cancel</button><button class="btn-blue" onclick="const v=getVendor(document.getElementById('vc-v').value),a=parseFloat(document.getElementById('vc-a').value)||0;if(a>0){v.unusedCredits+=a;const id=genDocId('DN-');st.vendorCredits.unshift({id,date:todayStr(),vendorId:v.id,ref:'RET',reason:document.getElementById('vc-r').value,total:a,balance:a,status:'Open'});closeModal();goOffice('vendorcredits');render([['vendors',v.id],['vendorCredits',id]]);}">Save</button>`);
}
function applyVendorCreditToBill(billId) {
  const b = st.bills.find(x => x.id === billId), v = getVendor(b.vendorId), app = Math.min(b.balance, v.unusedCredits);
  if (app <= 0) return toast('No credits', 'warn');
  b.paidAmount = +(b.paidAmount + app).toFixed(2); b.balance = +(b.total - b.paidAmount).toFixed(2); b.status = b.balance <= 0.01 ? 'Paid' : 'Partially Paid';
  v.unusedCredits = +(v.unusedCredits - app).toFixed(2);
  let rem = app; st.vendorCredits.filter(vc => vc.vendorId === v.id && vc.balance > 0).forEach(vc => { const tk = Math.min(vc.balance, rem); vc.balance = +(vc.balance - tk).toFixed(2); if (vc.balance <= 0.01) vc.status = 'Closed'; rem -= tk; });
  render([['bills', b.id], ['vendors', v.id]]); toast(`Applied ${fmt(app)} credit`, 'ok');
}
function openApplyCreditPicker(vcId) {
  const vc = st.vendorCredits.find(x => x.id === vcId), obs = st.bills.filter(b => b.vendorId === vc.vendorId && b.balance > 0);
  if (!obs.length) return toast('No open bills for this vendor', 'warn');
  openModal(`Apply ${vc.id}`, obs.map(b=>`<button class="btn-line" style="justify-content:space-between" onclick="closeModal();applyVendorCreditToBill('${b.id}')"><span>${b.id}</span><b>${fmt(b.balance)}</b></button>`).join(''), `<button class="btn-line" onclick="closeModal()">Close</button>`);
}

/* ==================== PREFERENCES, SECURITY & MODAL INFRASTRUCTURE ==================== */
function renderSettingsPage(main) {
  const s = st.store;
  main.innerHTML = `
    <div class="o-hdr">
      <div class="o-title">Store Preferences, Security &amp; Cloud Sync</div>
      <div style="display:flex;gap:8px">
        <button class="btn-line" onclick="backupJSON()">Backup JSON</button>
        <button class="btn-line" onclick="openRestoreBackupModal()">Restore Backup</button>
        <button class="btn-red" onclick="clearLocalStoreOnly()">Reset Local Cache</button>
        <button class="btn-blue" onclick="saveSettings()">Save Settings</button>
      </div>
    </div>
    <div class="o-scroll" style="padding:18px;max-width:780px;display:flex;flex-direction:column;gap:18px">
      <div style="border:1px solid var(--border);border-radius:6px;padding:14px;background:var(--bg-sub)">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
          <div>
            <b>Google Account &amp; Per-Record Cloud Firestore</b>
            <div style="font-size:12px;color:var(--muted);margin-top:2px">Signed in: <b>${esc(currentUser?.email || '')}</b> • Status: <b>${esc(syncLabel)}</b></div>
          </div>
          <div style="display:flex;gap:8px">
            <button class="btn-blue" onclick="flushDirtyToCloud();toast('Synced to Firestore','ok')">Sync Now</button>
            <button class="btn-red" onclick="signOutApp()">Sign Out</button>
          </div>
        </div>
      </div>

      <div class="fg-2">
        <div class="fg"><label>Store Name *</label><input id="s-n" value="${esc(s.name)}"></div>
        <div class="fg"><label>Cashier / Operator Name</label><input id="s-c" value="${esc(s.cashier)}"></div>
        <div class="fg"><label>Store GSTIN</label><input id="s-g" value="${esc(s.gstin)}" maxlength="15" style="text-transform:uppercase"></div>
        <div class="fg"><label>Home State (CGST/SGST vs IGST)</label><select id="s-s">${stateOptionsHtml(s.state)}</select></div>
        <div class="fg"><label>Phone</label><input id="s-p" value="${esc(s.phone)}"></div>
        <div class="fg"><label>Counter Code &amp; Invoice Prefix</label><div style="display:flex;gap:6px"><input id="s-cc" value="${esc(s.counterCode||'C1')}" maxlength="4" style="width:65px"><input id="s-pr" value="${esc(s.prefix)}" style="flex:1"></div></div>
        <div class="fg"><label>Receipt Paper Layout</label><select id="s-pp"><option value="80mm" ${s.receiptPaper==='80mm'?'selected':''}>80mm Thermal</option><option value="58mm" ${s.receiptPaper==='58mm'?'selected':''}>58mm Thermal</option><option value="a4" ${s.receiptPaper==='a4'?'selected':''}>A4 Tax Invoice</option></select></div>
        <div class="fg"><label>Cashier Lock PIN (4-6 digits, optional)</label><input id="s-pin" type="password" maxlength="6" value="${esc(s.cashierPin||'')}" placeholder="Leave blank to disable"></div>
        <div class="fg"><label>Loyalty Earn % (1 pt = ₹1)</label><input id="s-loy" type="number" min="0" max="50" step="0.5" value="${s.loyaltyEarnPct||0}"></div>
        <div class="fg" style="justify-content:center"><label style="display:flex;align-items:center;gap:6px;cursor:pointer;margin-top:16px"><input id="s-neg" type="checkbox" ${s.allowNegativeStock?'checked':''}> Allow billing when stock is 0</label></div>
        <div class="fg s2"><label>Store Address</label><input id="s-a" value="${esc(s.address)}"></div>
        <div class="fg s2"><label>Receipt Footer</label><input id="s-ft" value="${esc(s.footer)}"></div>
        <div class="fg"><label>GSTIN Lookup API Provider</label><select id="s-gprov"><option value="gstinapi" ${s.gstApiProvider==='gstinapi'?'selected':''}>gstinapi.in</option><option value="appyflow" ${s.gstApiProvider==='appyflow'?'selected':''}>AppyFlow</option><option value="gstincheck" ${s.gstApiProvider==='gstincheck'?'selected':''}>GSTINCheck</option></select></div>
        <div class="fg"><label>GSTIN API Key (Stored locally on this PC only — never synced to cloud)</label><input id="s-gkey" type="password" value="${esc(getLocalGstApiKey())}" placeholder="Paste API key"></div>
      </div>
    </div>`;
}

function saveSettings() {
  const s = st.store;
  s.name = document.getElementById('s-n').value.trim() || s.name;
  s.cashier = document.getElementById('s-c').value.trim() || s.cashier;
  s.gstin = document.getElementById('s-g').value.trim().toUpperCase();
  s.state = document.getElementById('s-s').value;
  s.phone = document.getElementById('s-p').value.trim();
  s.counterCode = (document.getElementById('s-cc').value.trim() || 'C1').toUpperCase();
  s.prefix = document.getElementById('s-pr').value.trim() || 'INV-';
  s.receiptPaper = document.getElementById('s-pp').value;
  s.cashierPin = document.getElementById('s-pin').value.trim();
  s.loyaltyEarnPct = Math.max(0, parseFloat(document.getElementById('s-loy').value) || 0);
  s.allowNegativeStock = document.getElementById('s-neg').checked;
  s.address = document.getElementById('s-a').value.trim();
  s.footer = document.getElementById('s-ft').value.trim();
  s.gstApiProvider = document.getElementById('s-gprov').value;
  // Store API key strictly in local device storage, never in Firestore state
  setLocalGstApiKey(document.getElementById('s-gkey').value.trim());
  render([['settings', 'main']]);
  toast('Settings saved locally & queued for cloud sync', 'ok');
}

function clearLocalStoreOnly() {
  if (!confirm('Reset local cache on this PC? Your Cloud Firestore records remain intact and will re-download.')) return;
  if (currentUser) {
    lastLocalBackupSnap = localStorage.getItem(localKey(currentUser.uid));
    localStorage.removeItem(localKey(currentUser.uid));
  }
  st = defaultState();
  openFirstTimeSetup();
  toast('Local cache cleared (Cloud data preserved)', 'warn');
}

function openModal(title, body, foot, wide = false) { modalOpen = true; document.getElementById('modal-t').textContent = title; document.getElementById('modal-b').innerHTML = body; document.getElementById('modal-f').innerHTML = foot; document.getElementById('modal-win').className = 'modal-win' + (wide ? ' wide' : ''); document.getElementById('modal-bg').classList.add('open'); }
function closeModal() { modalOpen = false; document.getElementById('modal-bg').classList.remove('open'); focusScan(); }

function openAccountModal() {
  openModal('Account & Cloud Sync', `
    <div><b>User:</b> ${esc((currentUser?.displayName || '') + ' (' + (currentUser?.email || '') + ')')}</div>
    <div><b>Store:</b> ${esc(st.store.name || 'Not configured')} (Counter ${esc(st.store.counterCode || 'C1')})</div>
    <div><b>Sync Status:</b> ${esc(syncLabel)}</div>
  `, `<button class="btn-blue" onclick="flushDirtyToCloud();closeModal()">Force Cloud Sync</button><button class="btn-red" onclick="closeModal();signOutApp()">Sign Out</button><button class="btn-line" onclick="closeModal()">Close</button>`);
}

function openCashMove(type) { openModal(type, `<div class="fg"><label>Amount (₹)</label><input id="cmv" type="number" min="0.01" step="0.01"></div><div class="fg"><label>Reason</label><input id="cmr" value="${type}"></div>`, `<button class="btn-line" onclick="closeModal()">Cancel</button><button class="btn-blue" onclick="const a=parseFloat(document.getElementById('cmv').value)||0;if(a>0){const s=openSession();if('${type}'==='Cash In')s.cashIn+=a;else s.cashOut+=a;s.activities.unshift({time:new Date().toLocaleTimeString(),type:'${type}',reason:document.getElementById('cmr').value,amount:a});closeModal();render([['sessions',s.id]]);}">Save</button>`); }
function openCloseSession(sid) { const s = st.sessions.find(x => x.id === sid), ss = sessionStats(s); openModal(`Close ${sid}`, `<div class="s-row"><span>Expected Drawer Cash</span><b>${fmt(ss.exp)}</b></div><div class="fg"><label>Counted Cash in Drawer (₹)</label><input id="csc" type="number" step="0.01" value="${ss.exp}"></div>`, `<button class="btn-line" onclick="closeModal()">Cancel</button><button class="btn-red" onclick="const x=st.sessions.find(y=>y.id==='${sid}');x.countedClosing=parseFloat(document.getElementById('csc').value)||0;x.status='Closed';x.closedAt=todayStr();closeModal();render([['sessions','${sid}']])">Close Session</button>`); }
function openStartSessionModal() { openModal('Start Register Session', `<div class="fg"><label>Opening Cash Float (₹)</label><input id="osv" type="number" min="0" value="0"></div>`, `<button class="btn-line" onclick="closeModal()">Cancel</button><button class="btn-blue" onclick="const v=Math.max(0,parseFloat(document.getElementById('osv').value)||0),id=genDocId('SES-');st.sessions.unshift({id,cashier:st.store.cashier,register:st.store.register,status:'Open',openedAt:todayStr(),closedAt:'-',prevClosure:0,openingCounted:v,cashIn:0,cashOut:0,cashRefunds:0,countedClosing:0,denominations:{},activities:[{time:new Date().toLocaleTimeString(),type:'Opening',reason:'Float',amount:v}]});st.selectedSessionId=id;closeModal();render([['sessions',id]])">Start Session</button>`); }
function openShortcuts() { openModal('Keyboard Shortcuts (Browser & Desktop Safe)', `<div><b>Alt+1</b> Cash • <b>Alt+2</b> Card • <b>Alt+3</b> UPI • <b>Alt+4</b> Credit Sale • <b>F6</b> Clear Cart • <b>F7</b> Hold • <b>F9</b> Customer • <b>F10</b> Focus Scan • <b>F12</b> Split Payment • <b>Alt+N</b> New Bill Tab</div>`, `<button class="btn-blue" onclick="closeModal()">Close</button>`); }

function toggleLauncher(e) { e.stopPropagation(); const l = document.getElementById('launcher'), r = e.currentTarget.getBoundingClientRect(); l.style.left = Math.min(r.left, window.innerWidth - Math.min(572, window.innerWidth - 20)) + 'px'; l.classList.toggle('open'); }
function closeLauncher() { document.getElementById('launcher').classList.remove('open'); }
document.addEventListener('click', closeLauncher);

document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && modalOpen) { e.preventDefault(); closeModal(); return; }
  if (e.key === 'F1') { e.preventDefault(); openShortcuts(); return; }
  if (e.altKey && e.key.toLowerCase() === 'n') { e.preventDefault(); addPosTab(); return; }
  if (modalOpen || !st.store.setupDone || st.shell !== 'pos' || activePosTab().type !== 'invoice') return;
  if (e.altKey && e.key === '1') { e.preventDefault(); openPaymentModal('Cash'); }
  else if (e.altKey && e.key === '2') { e.preventDefault(); openPaymentModal('Card'); }
  else if (e.altKey && e.key === '3') { e.preventDefault(); openPaymentModal('UPI'); }
  else if (e.altKey && e.key === '4') { e.preventDefault(); openPaymentModal('Credit Sale'); }
  else if (e.key === 'F6') { e.preventDefault(); clearActiveCart(); }
  else if (e.key === 'F7') { e.preventDefault(); holdActiveCart(); }
  else if (e.key === 'F9') { e.preventDefault(); openCustPicker(); }
  else if (e.shiftKey && e.key === 'F10') { e.preventDefault(); openSalespersonPicker(); }
  else if (e.key === 'F10') { e.preventDefault(); focusScan(); }
  else if (e.key === 'F12') { e.preventDefault(); openMorePayModal(); }
  else if (e.altKey && e.shiftKey && e.key.toLowerCase() === 'l') { e.preventDefault(); openPriceListPicker(); }
  else if (e.altKey && e.shiftKey && e.key.toLowerCase() === 'd') { e.preventDefault(); openDeliveryPicker(); }
});
