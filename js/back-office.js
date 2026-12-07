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
  const totalDueCount = st.invoices.filter(i => i.status !== 'Void' && (i.balanceDue || 0) > 0).length;
  root.innerHTML = `
  <div class="office-shell">
    <nav class="o-rail">
      <button class="o-rail-btn" onclick="st.sidebarCollapsed=!st.sidebarCollapsed;render()" title="Toggle Menu"><svg viewBox="0 0 24 24"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg></button>
      <button class="o-store-circle" onclick="goOffice('dashboard')" title="${esc(st.store.name || 'Retail POS')}">${storeInitials()}</button></button>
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
        <button type="button" class="o-nav-item ${p==='reports'&&st.officeReport==='GST Report (CA)'?'active':''}" onclick="st.officeReport='GST Report (CA)';goOffice('reports')">GST Report (CA)</button>
        <button type="button" class="o-nav-item" onclick="openZohoMigrationModal()">Zoho POS Migration</button>
        <button class="o-nav-sec" onclick="st.navOpen.inventory=!st.navOpen.inventory;render()"><span>Inventory</span><span>${n.inventory?'v':'>'}</span></button>
        <div class="o-sub-wrap ${n.inventory?'':'closed'}">
          <button class="o-sub-item ${p==='items'?'active':''}" onclick="goOffice('items')"><span>Items</span><span class="o-plus" onclick="event.stopPropagation();openItemModal()">+</span></button>
          <button class="o-sub-item ${p==='itemgroups'?'active':''}" onclick="goOffice('itemgroups')"><span>Item Groups</span><span class="o-plus" onclick="event.stopPropagation();openNewItemGroupModal()">+</span></button>
          <button class="o-sub-item ${p==='composite'?'active':''}" onclick="goOffice('composite')"><span>Composite Items</span></button>
          <button class="o-sub-item ${p==='pricelists'?'active':''}" onclick="goOffice('pricelists')"><span>Price Lists</span></button>
          <button class="o-sub-item ${p==='adjustments'?'active':''}" onclick="goOffice('adjustments')"><span>Adjustments</span></button>
        </div>
        <button class="o-nav-sec" onclick="st.navOpen.sales=!st.navOpen.sales;render()"><span>Sales</span><span>${n.sales?'v':'>'}</span></button>
        <div class="o-sub-wrap ${n.sales?'':'closed'}">
          <button class="o-sub-item ${p==='customers'?'active':''}" onclick="goOffice('customers')"><span>Customers</span><span class="o-plus" onclick="event.stopPropagation();openCustModal()">+</span></button>
          <button class="o-sub-item ${p==='duetracker'?'active':''}" onclick="goOffice('duetracker')"><span>Due Tracker ${totalDueCount?`(${totalDueCount})`:''}</span></button>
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
  else if (p === 'duetracker') renderDueTrackerPage(main);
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

/* ==================== DUE TRACKER PAGE ==================== */
function renderDueTrackerPage(main) {
  const dueInvoices = st.invoices.filter(i => i.status !== 'Void' && (i.balanceDue || 0) > 0);
  const custDues = st.customers.filter(c => c.id !== 'c0' && (c.receivables || 0) > 0);
  const totalDue = dueInvoices.reduce((s, i) => s + Number(i.balanceDue || 0), 0);

  main.innerHTML = `
    <div class="o-hdr">
      <div class="o-title">Due Balance Tracker <span style="font-size:12px;color:var(--red)">Total Due: ${fmt(totalDue)}</span></div>
      <button class="btn-blue" onclick="goPos()">+ New Bill with Due</button>
    </div>
    <div class="filter-bar">
      <button class="${st.dueFilter==='All'?'btn-blue':'btn-line'}" style="padding:4px 10px" onclick="st.dueFilter='All';render()">Invoice-Wise Dues (${dueInvoices.length})</button>
      <button class="${st.dueFilter==='Customer'?'btn-blue':'btn-line'}" style="padding:4px 10px" onclick="st.dueFilter='Customer';render()">Customer-Wise Summary (${custDues.length})</button>
    </div>
    <div class="o-scroll" style="padding:16px">
      ${st.dueFilter === 'Customer' ? `
        <table class="o-tbl" style="border:1px solid var(--border)">
          <thead><tr><th>Customer</th><th>Phone</th><th class="tr-r">Total Due Balance</th><th class="tr-r">Action</th></tr></thead>
          <tbody>
            ${custDues.map(c => `<tr><td><b>${esc(c.name)}</b></td><td>${esc(c.phone || '-')}</td><td class="tr-r" style="color:var(--red);font-weight:700">${fmt(c.receivables)}</td><td class="tr-r"><button class="btn-green" style="padding:4px 9px;font-size:11px" onclick="openReceiveDueModal('${c.id}')">Collect Due</button></td></tr>`).join('') || '<tr><td colspan="4" class="empty-box">No customer due balances pending.</td></tr>'}
          </tbody>
        </table>
      ` : `
        <table class="o-tbl" style="border:1px solid var(--border)">
          <thead><tr><th>Invoice#</th><th>Date</th><th>Customer</th><th>Status</th><th class="tr-r">Bill Total</th><th class="tr-r">Paid</th><th class="tr-r">Due Balance</th><th class="tr-r">Action</th></tr></thead>
          <tbody>
            ${dueInvoices.map(inv => `<tr>
              <td class="a-blue" onclick="openReceiptModal('${inv.id}')">${inv.id}</td>
              <td>${inv.date}</td>
              <td><b>${esc(inv.customerName)}</b>${inv.dueNote?`<div style="font-size:11px;color:var(--muted)">${esc(inv.dueNote)}</div>`:''}</td>
              <td><span class="pill ${inv.status.toLowerCase().split(' ')[0]}">${inv.status}</span></td>
              <td class="tr-r">${fmt(inv.summary.total)}</td>
              <td class="tr-r" style="color:var(--green)">${fmt(inv.paidAmount || 0)}</td>
              <td class="tr-r" style="color:var(--red);font-weight:700">${fmt(inv.balanceDue)}</td>
              <td class="tr-r"><button class="btn-green" style="padding:4px 9px;font-size:11px" onclick="openCollectInvoiceDueModal('${inv.id}')">Collect Due</button></td>
            </tr>`).join('') || '<tr><td colspan="8" class="empty-box">No due balances pending.</td></tr>'}
          </tbody>
        </table>
      `}
    </div>`;
}

function openCollectInvoiceDueModal(invId) {
  const inv = st.invoices.find(i => i.id === invId); if (!inv) return;
  const cust = getCust(inv.customerId);
  openModal(`Collect Due — ${inv.id} (${inv.customerName})`, `
    <div class="s-row"><span>Invoice Total</span><b>${fmt(inv.summary.total)}</b></div>
    <div class="s-row"><span>Already Paid</span><b style="color:var(--green)">${fmt(inv.paidAmount || 0)}</b></div>
    <div class="s-row"><span>Remaining Due</span><b style="color:var(--red)">${fmt(inv.balanceDue)}</b></div>
    <div class="fg-2" style="margin-top:8px">
      <div class="fg"><label>Amount Receiving Now (₹)</label><input id="cd-amt" type="number" min="0.01" max="${inv.balanceDue}" step="0.01" value="${inv.balanceDue}"></div>
      <div class="fg"><label>Payment Mode</label><select id="cd-mode"><option>Cash</option><option>UPI</option><option>Card</option><option>Bank Transfer</option></select></div>
    </div>
  `, `<button class="btn-line" onclick="closeModal()">Cancel</button><button class="btn-green" onclick="submitCollectInvoiceDue('${inv.id}','${cust.id}')">Receive Payment</button>`);
}

function submitCollectInvoiceDue(invId, custId) {
  const inv = st.invoices.find(i => i.id === invId); if (!inv) return;
  const recv = Math.max(0, parseFloat(document.getElementById('cd-amt').value) || 0);
  if (recv <= 0) return toast('Enter amount > 0', 'err');
  const applied = Math.min(inv.balanceDue, recv);
  const mode = document.getElementById('cd-mode').value;
  const hints = [['invoices', inv.id]];

  inv.paidAmount = +((inv.paidAmount || 0) + applied).toFixed(2);
  inv.balanceDue = Math.max(0, +(inv.balanceDue - applied).toFixed(2));
  inv.status = inv.balanceDue <= 0.01 ? 'Paid' : 'Partially Paid';
  inv.payments = inv.payments || [];
  inv.payments.push({ mode, amount: applied, ref: `Due Collected (${todayStr()})` });

  const cust = getCust(custId);
  if (cust && cust.id !== 'c0') {
    cust.receivables = Math.max(0, +(cust.receivables - applied).toFixed(2));
    hints.push(['customers', cust.id]);
  }

  const payId = genDocId('CPAY-');
  st.customerPayments.unshift({ id: payId, date: todayStr(), customerId: custId, customerName: inv.customerName, invId: inv.id, mode, amount: applied });
  hints.push(['customerPayments', payId]);

  if (mode === 'Cash' && openSession()) {
    const ses = openSession();
    ses.cashIn = +(ses.cashIn + applied).toFixed(2);
    ses.activities.unshift({ time: new Date().toLocaleTimeString(), type: 'Due Collected', reason: `${inv.customerName} (${inv.id})`, amount: applied });
    hints.push(['sessions', ses.id]);
  }

  closeModal();
  render(hints);
  toast(`Collected ${fmt(applied)} for ${inv.id}`, 'ok');
}

/* ==================== ITEM GROUPS (+ NEW GROUP) ==================== */
function renderItemGroupsPage(main) {
  const customGroups = (st.itemGroups || []).map(g => g.name);
  const itemCats = st.items.map(i => i.category || 'General');
  const allGroups = [...new Set([...customGroups, ...itemCats])];

  main.innerHTML = `
    <div class="o-hdr">
      <div class="o-title">Item Groups (${allGroups.length})</div>
      <button class="btn-blue" onclick="openNewItemGroupModal()">+ New Group</button>
    </div>
    <div class="o-scroll">
      <table class="o-tbl">
        <thead><tr><th>Group Name</th><th>Description</th><th class="tr-r">Items Count</th><th class="tr-r">Total Stock</th></tr></thead>
        <tbody>
          ${allGroups.map(gName => {
            const meta = (st.itemGroups || []).find(x => x.name.toLowerCase() === gName.toLowerCase());
            const matching = st.items.filter(i => (i.category || 'General').toLowerCase() === gName.toLowerCase());
            const stockSum = matching.reduce((s, i) => s + Number(i.stock || 0), 0);
            return `<tr><td><b>${esc(gName)}</b></td><td style="color:var(--muted)">${esc(meta?.desc || '-')}</td><td class="tr-r">${matching.length}</td><td class="tr-r">${stockSum.toFixed(2)}</td></tr>`;
          }).join('') || '<tr><td colspan="4" class="empty-box">No item groups yet. Click <b>+ New Group</b> to create one.</td></tr>'}
        </tbody>
      </table>
    </div>`;
}

function openNewItemGroupModal() {
  openModal('New Item Group', `
    <div class="fg"><label>Group Name *</label><input id="ig-n" placeholder="e.g. Groceries, Beverages, Electronics"></div>
    <div class="fg"><label>Description (Optional)</label><input id="ig-d" placeholder="Short description for this group"></div>
  `, `<button class="btn-line" onclick="closeModal()">Cancel</button><button class="btn-blue" onclick="saveNewItemGroup()">Create Group</button>`);
}

function saveNewItemGroup() {
  const name = document.getElementById('ig-n').value.trim();
  if (!name) return toast('Enter group name', 'err');
  st.itemGroups = st.itemGroups || [];
  if (st.itemGroups.some(g => g.name.toLowerCase() === name.toLowerCase())) {
    return toast('Group already exists', 'warn');
  }
  st.itemGroups.push({ id: genDocId('GRP-'), name, desc: document.getElementById('ig-d').value.trim() });
  closeModal();
  render([['settings', 'main']]);
  toast(`Item Group "${name}" created`, 'ok');
}

/* ==================== DASHBOARD, SESSIONS, ITEMS, SALES, PURCHASES, REPORTS & SETTINGS ==================== */
function renderDashboard(main) {
  const period = st.dashPeriod || 'This Month';
  const now = new Date();
  const todayIso = todayISO();
  const monthPrefix = todayIso.slice(0, 7);
  const sevenAgo = new Date(now.getTime() - 6 * 86400000).toISOString().slice(0, 10);

  const inPeriod = (iso) => {
    if (!iso || period === 'All Time') return true;
    if (period === 'Today') return iso === todayIso;
    if (period === 'Last 7 Days') return iso >= sevenAgo && iso <= todayIso;
    return iso.startsWith(monthPrefix);
  };

  const validInvs = st.invoices.filter(i => i.status !== 'Void' && i.status !== 'Returned' && inPeriod(i.dateISO));
  const periodReturns = st.returns.filter(r => inPeriod(r.dateISO));
  const partialRetDed = periodReturns.filter(r => {
    const inv = st.invoices.find(x => x.id === r.invId);
    return inv && inv.status === 'Partially Returned';
  }).reduce((s, r) => s + Number(r.amount || 0), 0);

  const grossSales = validInvs.reduce((s, i) => s + Number(i.summary?.total || 0), 0);
  const netSales = Math.max(0, +(grossSales - partialRetDed).toFixed(2));
  const totalTax = validInvs.reduce((s, i) => s + Number(i.summary?.taxSum || 0), 0);
  const avgOrder = validInvs.length ? +(netSales / validInvs.length).toFixed(2) : 0;

  let totalCost = 0;
  validInvs.forEach(inv => (inv.items || []).forEach(l => {
    const netQty = Math.max(0, Number(l.qty || 0) - Number(l.returnedQty || 0));
    const cost = Number(getItem(l.itemId)?.purchaseRate || 0);
    totalCost += netQty * cost;
  }));
  const estProfit = +(netSales - totalTax - totalCost).toFixed(2);

  const rec = st.customers.reduce((s, c) => s + Number(c.receivables || 0), 0);
  const pay = st.bills.filter(b => b.status !== 'Void' && b.status !== 'Draft').reduce((s, b) => s + Number(b.balance || 0), 0);
  const totalPurchases = st.bills.filter(b => b.status !== 'Void' && b.status !== 'Draft').reduce((s, b) => s + Number(b.total || 0), 0);

  // 1. Daily Sales Trend (Last 10 days)
  const days = [];
  for (let d = 9; d >= 0; d--) {
    const dt = new Date(now.getTime() - d * 86400000);
    const iso = dt.toISOString().slice(0, 10);
    const lbl = dt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
    const daySum = st.invoices
      .filter(i => i.status !== 'Void' && i.status !== 'Returned' && i.dateISO === iso)
      .reduce((s, i) => s + Number(i.summary?.total || 0), 0);
    days.push({ iso, lbl, val: +daySum.toFixed(2) });
  }
  const maxDay = Math.max(1, ...days.map(d => d.val));

  // 2. Payment Mode Breakdown (Donut SVG)
  const modeTotals = { Cash: 0, UPI: 0, Card: 0, Due: 0 };
  validInvs.forEach(inv => {
    (inv.payments || []).forEach(p => {
      const m = String(p.mode || '');
      const amt = Number(p.amount || 0);
      if (m === 'Due Balance' || m === 'Credit Sale') modeTotals.Due += amt;
      else if (m === 'Cash') modeTotals.Cash += amt;
      else if (m.includes('UPI') || m.includes('Paytm')) modeTotals.UPI += amt;
      else modeTotals.Card += amt;
    });
  });
  const modeSum = Object.values(modeTotals).reduce((a, b) => a + b, 0);
  const modePalette = [
    { key: 'Cash', color: '#3f62e0', val: modeTotals.Cash },
    { key: 'UPI', color: '#16a34a', val: modeTotals.UPI },
    { key: 'Card', color: '#8b5cf6', val: modeTotals.Card },
    { key: 'Due', color: '#f59e0b', val: modeTotals.Due }
  ];
  let cumPct = 0;
  const donutSegments = modeSum > 0 ? modePalette.map(seg => {
    const pct = (seg.val / modeSum) * 100;
    const dash = `${pct.toFixed(2)} ${(100 - pct).toFixed(2)}`;
    const offset = (25 - cumPct).toFixed(2);
    cumPct += pct;
    return `<circle cx="21" cy="21" r="15.915" fill="transparent" stroke="${seg.color}" stroke-width="5.2" stroke-dasharray="${dash}" stroke-dashoffset="${offset}"></circle>`;
  }).join('') : `<circle cx="21" cy="21" r="15.915" fill="transparent" stroke="#e5e7eb" stroke-width="5.2"></circle>`;

  // 3. Top Selling Items
  const itemMap = {};
  validInvs.forEach(inv => (inv.items || []).forEach(l => {
    const netQty = Math.max(0, Number(l.qty || 0) - Number(l.returnedQty || 0));
    if (netQty <= 0) return;
    if (!itemMap[l.name]) itemMap[l.name] = { name: l.name, qty: 0, rev: 0 };
    itemMap[l.name].qty += netQty;
    itemMap[l.name].rev += netQty * Number(l.rate || 0) * (1 - (Number(l.discPct) || 0) / 100);
  }));
  const topItems = Object.values(itemMap).sort((a, b) => b.rev - a.rev).slice(0, 5);
  const maxTopRev = Math.max(1, ...topItems.map(x => x.rev));

  // 4. Low Stock Items
  const lowStock = st.items.filter(i => i.status !== 'Inactive' && Number(i.stock) <= Number(i.reorder)).slice(0, 6);

  main.innerHTML = `
    <div class="o-hdr">
      <div class="o-title">Dashboard — ${esc(st.store.name || 'Retail POS')}</div>
      <div style="display:flex;gap:8px;align-items:center">
        <select onchange="st.dashPeriod=this.value;render()" style="padding:5px 9px;font-size:12px">
          ${['Today','Last 7 Days','This Month','All Time'].map(opt => `<option ${period===opt?'selected':''}>${opt}</option>`).join('')}
        </select>
        <button type="button" class="btn-line" onclick="openItemModal()">+ Add Item</button>
        <button type="button" class="btn-blue" onclick="goPos()">Open POS Billing</button>
      </div>
    </div>

    <div class="o-scroll">
      <div class="dash-wrap">
        <div class="dash-kpi-grid">
          <div class="dash-kpi">
            <div class="dash-kpi-top"><span>Net Sales (${esc(period)})</span><span>${validInvs.length} Bills</span></div>
            <div class="dash-kpi-val" style="color:var(--blue)">${fmt(netSales)}</div>
            <div class="dash-kpi-sub">Avg Bill: <b>${fmt(avgOrder)}</b> • Tax: ${fmt(totalTax)}</div>
          </div>
          <div class="dash-kpi green">
            <div class="dash-kpi-top"><span>Est. Gross Margin</span><span>Excl. GST</span></div>
            <div class="dash-kpi-val" style="color:var(--green)">${fmt(estProfit)}</div>
            <div class="dash-kpi-sub">Based on item purchase vs selling rate</div>
          </div>
          <div class="dash-kpi amber">
            <div class="dash-kpi-top"><span>Customer Dues</span><span class="a-blue" onclick="goOffice('duetracker')">View All</span></div>
            <div class="dash-kpi-val" style="color:var(--amber)">${fmt(rec)}</div>
            <div class="dash-kpi-sub">${st.invoices.filter(i=>i.status!=='Void'&&(i.balanceDue||0)>0).length} pending due invoices</div>
          </div>
          <div class="dash-kpi red">
            <div class="dash-kpi-top"><span>Vendor Payables</span><span class="a-blue" onclick="goOffice('bills')">Bills</span></div>
            <div class="dash-kpi-val" style="color:var(--red)">${fmt(pay)}</div>
            <div class="dash-kpi-sub">Stock Value: <b>${fmt(st.items.reduce((s,i)=>s+(Number(i.stock||0)*Number(i.purchaseRate||0)),0))}</b></div>
          </div>
        </div>

        <div class="dash-row-2">
          <div class="dash-card">
            <div class="dash-card-h"><span>Daily Sales Trend (Last 10 Days)</span><span style="font-size:11.5px;color:var(--muted)">Peak: ${fmt(Math.max(...days.map(d=>d.val)))}</span></div>
            <div class="dash-card-b">
              <div class="bar-chart">
                ${days.map(d => {
                  const hPct = Math.round((d.val / maxDay) * 100);
                  return `<div class="bar-col" title="${d.lbl}: ${fmt(d.val)}">
                    <div class="bar-val">${d.val > 0 ? '₹' + Math.round(d.val) : ''}</div>
                    <div class="bar-fill" style="height:${Math.max(2, hPct)}%"></div>
                  </div>`;
                }).join('')}
              </div>
              <div class="bar-lbls">${days.map(d => `<div class="bar-lbl">${d.lbl}</div>`).join('')}</div>
            </div>
          </div>

          <div class="dash-card">
            <div class="dash-card-h"><span>Sales by Payment Mode</span><span style="font-size:11.5px;color:var(--muted)">${esc(period)}</span></div>
            <div class="dash-card-b">
              <div class="donut-wrap">
                <svg width="136" height="136" viewBox="0 0 42 42">
                  ${donutSegments}
                  <text x="21" y="20" text-anchor="middle" font-size="3.6" fill="#6b7280" font-weight="600">TOTAL</text>
                  <text x="21" y="24.5" text-anchor="middle" font-size="3.8" fill="#1f2937" font-weight="700">₹${Math.round(modeSum).toLocaleString('en-IN')}</text>
                </svg>
                <div class="donut-legend">
                  ${modePalette.map(m => `<div class="leg-row"><span><i class="leg-dot" style="background:${m.color}"></i>${m.key}</span><b>${fmt(m.val)}</b></div>`).join('')}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="dash-row-eq">
          <div class="dash-card">
            <div class="dash-card-h"><span>Top Selling Items</span><span class="a-blue" style="font-size:12px" onclick="goOffice('reports')">Full Report</span></div>
            <div class="dash-card-b" style="justify-content:flex-start">
              ${topItems.length ? topItems.map(it => `
                <div class="rank-row">
                  <div class="rank-top"><span><b>${esc(it.name)}</b> <small style="color:var(--muted)">(${it.qty.toFixed(1)} sold)</small></span><b>${fmt(it.rev)}</b></div>
                  <div class="rank-track"><div class="rank-bar" style="width:${Math.round((it.rev / maxTopRev) * 100)}%"></div></div>
                </div>
              `).join('') : '<div class="empty-box" style="padding:20px">No item sales recorded in this period yet.</div>'}
            </div>
          </div>

          <div class="dash-card">
            <div class="dash-card-h"><span>Low Stock Alerts &amp; Purchase Summary</span><span class="a-blue" style="font-size:12px" onclick="st.itemFilter='Low Stock';goOffice('items')">Manage Stock</span></div>
            <div class="dash-card-b" style="justify-content:flex-start;gap:10px">
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;background:var(--bg-sub);padding:10px;border-radius:6px;border:1px solid var(--border)">
                <div><div style="font-size:10.5px;color:var(--muted);font-weight:700">TOTAL PURCHASES</div><div style="font-size:15px;font-weight:700;margin-top:2px">${fmt(totalPurchases)}</div></div>
                <div><div style="font-size:10.5px;color:var(--muted);font-weight:700">ACTIVE CATALOG</div><div style="font-size:15px;font-weight:700;margin-top:2px">${st.items.filter(i=>i.status!=='Inactive').length} Items</div></div>
              </div>
              <table class="o-tbl" style="border:1px solid var(--border)">
                <thead><tr><th>Low Stock Item</th><th class="tr-r">On Hand</th><th class="tr-r">Reorder</th></tr></thead>
                <tbody>
                  ${lowStock.map(i => `<tr><td class="a-blue" onclick="openItemModal('${esc(i.id)}')">${esc(i.name)}</td><td class="tr-r" style="color:var(--red);font-weight:700">${i.stock}</td><td class="tr-r">${i.reorder}</td></tr>`).join('') || '<tr><td colspan="3" style="text-align:center;color:var(--muted);padding:14px">All items are above reorder level.</td></tr>'}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>`;
}


function sessionStats(ses) {
  const invs = st.invoices.filter(i => i.sessionId === ses.id && i.status !== 'Void' && i.status !== 'Returned');
  let cash = 0, upi = 0, card = 0, credit = 0;
  invs.forEach(i => {
    if (i.status === 'Credit' || i.status === 'Partially Paid') credit += Number(i.balanceDue || 0);
    (i.payments || []).forEach(p => {
      if (p.mode === 'Credit Sale' || p.mode === 'Due Balance') return;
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
  body.innerHTML = `<div class="md-split"><div class="md-list"><div class="md-list-h"><span>Sessions</span>${!openSession()?`<button class="btn-blue" style="padding:3px 8px" onclick="openStartSessionModal()">+ Start</button>`:''}</div><div class="md-scroll">${st.sessions.map(s=>`<div class="md-row ${s.id===ses.id?'sel':''}" onclick="st.selectedSessionId='${s.id}';render()"><b>${s.id}</b> — ${s.status}<div style="font-size:11px;color:var(--muted)">${s.openedAt}</div></div>`).join('')}</div></div><div class="md-detail"><div class="o-hdr"><div class="o-title">${ses.id}</div><div style="display:flex;gap:8px">${ses.status==='Open'?`<button class="btn-line" onclick="openCashMove('Cash In')">+ Cash In</button><button class="btn-line" onclick="openCashMove('Cash Out')">- Cash Out</button><button class="btn-red" onclick="openCloseSession('${ses.id}')">Close</button>`:''}</div></div><div class="o-scroll" style="padding:18px"><div class="kpi-4"><div class="kpi-c"><div class="kpi-l">Net Session Sales</div><div class="kpi-v">${fmt(ss.total)}</div></div><div class="kpi-c"><div class="kpi-l">Expected Drawer Cash</div><div class="kpi-v" style="color:var(--green)">${fmt(ss.exp)}</div></div><div class="kpi-c"><div class="kpi-l">Pending Due</div><div class="kpi-v" style="color:var(--amber)">${fmt(ss.credit)}</div></div><div class="kpi-c"><div class="kpi-l">Cash Refunds</div><div class="kpi-v" style="color:var(--red)">${fmt(ses.cashRefunds)}</div></div></div><table class="o-tbl" style="border:1px solid var(--border)"><thead><tr><th>Time</th><th>Type</th><th>Notes</th><th class="tr-r">Amount</th></tr></thead><tbody>${ses.activities.map(a=>`<tr><td>${a.time}</td><td>${a.type}</td><td>${esc(a.reason)}</td><td class="tr-r">${fmt(a.amount)}</td></tr>`).join('')}</tbody></table></div></div></div>`;
}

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
function deleteItem(id) { if (!confirm('Delete this item permanently?')) return; st.items = st.items.filter(x => x.id !== id); render(); toast('Item deleted', 'warn'); }

function openItemModal(editId = null) {
  const it = editId ? getItem(editId) : { name:'', sku:'', barcode:'', hsn:'', unit:'PCS', brand:'', category:'General', purchaseRate:0, sellingRate:0, stock:0, reorder:5, taxRate:18, img:'' };
  const grpOpts = [...new Set([...(st.itemGroups||[]).map(g=>g.name), 'General', it.category || 'General'])];
  openModal(editId ? 'Edit Item' : 'New Item', `
    <div class="fg-2">
      <div class="fg s2"><label>Item Name *</label><input id="im-n" value="${esc(it.name)}" placeholder="Product name"></div>
      <div class="fg"><label>SKU Code (Unique)</label><input id="im-s" value="${esc(it.sku)}"></div>
      <div class="fg"><label>Barcode (Unique)</label><input id="im-bc" value="${esc(it.barcode||'')}"></div>
      <div class="fg"><label>HSN / SAC Code</label><input id="im-hsn" value="${esc(it.hsn||'')}"></div>
      <div class="fg"><label>Unit of Measure</label><select id="im-u">${['PCS','KG','GM','LTR','ML','BOX','PKT','MTR'].map(u=>`<option ${(it.unit||'PCS')===u?'selected':''}>${u}</option>`).join('')}</select></div>
      <div class="fg"><label>Item Group / Category</label><input id="im-cat" list="grp-list" value="${esc(it.category||'General')}"><datalist id="grp-list">${grpOpts.map(g=>`<option value="${esc(g)}">`).join('')}</datalist></div>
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
  if (sku && st.items.some(x => x.id !== editId && x.sku && x.sku.toLowerCase() === sku.toLowerCase())) return toast(`Duplicate SKU "${sku}"`, 'err');
  if (barcode && st.items.some(x => x.id !== editId && x.barcode && x.barcode === barcode)) return toast(`Duplicate Barcode "${barcode}"`, 'err');

  const catName = document.getElementById('im-cat').value.trim() || 'General';
  st.itemGroups = st.itemGroups || [];
  if (!st.itemGroups.some(g => g.name.toLowerCase() === catName.toLowerCase())) {
    st.itemGroups.push({ id: genDocId('GRP-'), name: catName, desc: '' });
  }

  const imgVal = document.getElementById('im-img-data').value || thumb(name.slice(0,3).toUpperCase(), '#3f62e0');
  const d = {
    name, sku, barcode,
    hsn: document.getElementById('im-hsn').value.trim(),
    unit: document.getElementById('im-u').value,
    category: catName,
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
  closeModal(); render([['items', id], ['settings', 'main']]); toast('Item saved', 'ok');
}

function renderCompositeItemsPage(main) {
  main.innerHTML = `<div class="o-hdr"><div class="o-title">Composite Items (Bundles)</div><button class="btn-blue" onclick="openNewCompositeModal()">+ New Bundle</button></div><div class="o-scroll"><table class="o-tbl"><thead><tr><th>Bundle Name</th><th>Components</th><th class="tr-r">Bundle Price</th><th class="tr-r">Action</th></tr></thead><tbody>${(st.compositeItems||[]).map((b,i)=>`<tr><td><b>${esc(b.name)}</b></td><td>${esc(b.components)}</td><td class="tr-r">${fmt(b.price)}</td><td class="tr-r"><button class="btn-red" style="padding:3px 7px;font-size:11px" onclick="st.compositeItems.splice(${i},1);render([['settings','main']])">Remove</button></td></tr>`).join('') || '<tr><td colspan="4" class="empty-box">No composite bundles created yet.</td></tr>'}</tbody></table></div>`;
}
function openNewCompositeModal() {
  openModal('New Composite Bundle', `<div class="fg"><label>Bundle Name</label><input id="cb-n"></div><div class="fg"><label>Included Items</label><input id="cb-c"></div><div class="fg"><label>Bundle Price (₹)</label><input id="cb-p" type="number" value="0"></div>`, `<button class="btn-line" onclick="closeModal()">Cancel</button><button class="btn-blue" onclick="st.compositeItems.push({id:genDocId('CMP-'),name:document.getElementById('cb-n').value,components:document.getElementById('cb-c').value,price:parseFloat(document.getElementById('cb-p').value)||0});closeModal();render([['settings','main']])">Save</button>`);
}

function renderPriceListsPage(main) {
  main.innerHTML = `<div class="o-hdr"><div class="o-title">Price Lists</div><button class="btn-blue" onclick="openNewPriceListModal()">+ New Price List</button></div><div class="o-scroll"><table class="o-tbl"><thead><tr><th>Name</th><th>Rule</th><th class="tr-r">Action</th></tr></thead><tbody>${(st.priceLists||[]).map((pl,idx)=>`<tr><td><b>${esc(pl.name)}</b></td><td>${pl.pct?`${pl.mode==='discount'?'Discount':'Markup'} ${pl.pct}%`:'Base Selling Price'}</td><td class="tr-r"><button class="btn-line" style="padding:3px 8px;font-size:11px" onclick="applyPriceListToPos('${pl.id}')">Apply in POS</button> ${idx>0?`<button class="btn-red" style="padding:3px 7px;font-size:11px" onclick="st.priceLists.splice(${idx},1);render([['settings','main']])">Del</button>`:''}</td></tr>`).join('')}</tbody></table></div>`;
}
function openNewPriceListModal() {
  openModal('New Price List', `<div class="fg"><label>Name</label><input id="pl-n"></div><div class="fg-2"><div class="fg"><label>Type</label><select id="pl-m"><option value="discount">Discount (-)</option><option value="markup">Markup (+)</option></select></div><div class="fg"><label>Percentage %</label><input id="pl-p" type="number" min="0" max="100" value="10"></div></div>`, `<button class="btn-line" onclick="closeModal()">Cancel</button><button class="btn-blue" onclick="st.priceLists.push({id:genDocId('PL-'),name:document.getElementById('pl-n').value||'Custom',mode:document.getElementById('pl-m').value,pct:parseFloat(document.getElementById('pl-p').value)||0});closeModal();render([['settings','main']])">Save</button>`);
}

function renderAdjustmentsPage(main) {
  main.innerHTML = `<div class="o-hdr"><div class="o-title">Inventory Adjustments</div><button class="btn-blue" onclick="openAdjModal()">+ Adjust Stock</button></div><div class="o-scroll"><table class="o-tbl"><thead><tr><th>Ref</th><th>Date</th><th>Item</th><th>Reason</th><th class="tr-r">Qty Change</th></tr></thead><tbody>${st.adjustments.map(a=>`<tr><td>${a.id}</td><td>${a.date}</td><td>${esc(a.item)}</td><td>${esc(a.reason)}</td><td class="tr-r">${a.qtyChange}</td></tr>`).join('') || '<tr><td colspan="5" class="empty-box">No stock adjustments yet.</td></tr>'}</tbody></table></div>`;
}
function openAdjModal() {
  if (!st.items.length) return toast('Add items first', 'err');
  openModal('Stock Adjustment', `<select id="aj-i">${st.items.map(i=>`<option value="${i.id}">${esc(i.name)} (${i.stock})</option>`).join('')}</select><div class="fg-2"><div class="fg"><label>Qty (+ / -)</label><input id="aj-q" type="number" value="10"></div><div class="fg"><label>Reason</label><input id="aj-r" value="Stock recount"></div></div>`, `<button class="btn-line" onclick="closeModal()">Cancel</button><button class="btn-blue" onclick="const it=getItem(document.getElementById('aj-i').value),q=parseFloat(document.getElementById('aj-q').value)||0;it.stock=Math.max(0,+(it.stock+q).toFixed(2));const aid=genDocId('ADJ-');st.adjustments.unshift({id:aid,date:todayStr(),item:it.name,reason:document.getElementById('aj-r').value,qtyChange:q});closeModal();render([['items',it.id],['adjustments',aid]])">Save</button>`);
}

function renderCustomersPage(main) {
  const list = st.customers.filter(c => c.id !== 'c0');
  if (!list.length) {
    main.innerHTML = `<div class="o-hdr"><div class="o-title">Customers</div><button class="btn-blue" onclick="openCustModal()">+ New Customer</button></div><div class="empty-box">No named customers added yet. Click <b>+ New Customer</b> to add customers and track due balances.</div>`;
    return;
  }
  const cur = list.find(c => c.id === st.selectedCustId) || list[0];
  main.innerHTML = `<div class="md-split"><div class="md-list"><div class="md-list-h"><span>All Customers</span><button class="btn-blue" style="padding:3px 8px" onclick="openCustModal()">+</button></div><div class="md-scroll">${list.map(c=>`<div class="md-row ${c.id===cur.id?'sel':''}" onclick="st.selectedCustId='${c.id}';render()"><div style="color:var(--blue);font-weight:500">${esc(c.name)}</div><div style="font-size:11.5px;color:var(--muted)">Due: ${fmtRs(c.receivables)}</div></div>`).join('')}</div></div><div class="md-detail"><div class="o-hdr"><div class="o-title">${esc(cur.name)}</div><div style="display:flex;gap:7px"><button class="btn-line" onclick="openCustModal('${cur.id}')">Edit</button><button class="btn-blue" onclick="billForCustomer('${cur.id}')">New Bill</button>${(cur.receivables||0)>0?`<button class="btn-green" onclick="openReceiveDueModal('${cur.id}')">Collect Due</button>`:''}</div></div><div class="cust-2col"><div class="cust-c1"><b>${esc(cur.name)}</b><div style="color:var(--muted);font-size:12px;margin:4px 0 12px">${esc(cur.email)} • ${esc(cur.phone)}</div><div style="font-size:12px;color:var(--muted);white-space:pre-line">${esc(cur.address||'-')}</div><div style="font-size:12px;margin-top:10px">GSTIN: <b>${esc(cur.gstin||'Unregistered')}</b> • State: ${esc(cur.state)}</div></div><div class="cust-c2"><div><b>Due / Receivables:</b> <span style="color:var(--red);font-weight:700">${fmtRs(cur.receivables)}</span></div><div style="margin-top:6px"><b>Unused Credits:</b> <span style="color:var(--green);font-weight:700">${fmtRs(cur.credits)}</span></div><div style="margin-top:6px"><b>Loyalty Points:</b> <b>${cur.loyalty || 0} pts</b></div></div></div></div></div>`;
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
  const unpaidInvs = st.invoices.filter(i => i.customerId === cid && (i.balanceDue || 0) > 0 && i.status !== 'Void');
  if (unpaidInvs.length) {
    openCollectInvoiceDueModal(unpaidInvs[0].id);
    return;
  }
  openModal(`Receive Payment — ${c.name}`, `
    <div class="s-row"><span>Total Due Balance</span><b style="color:var(--red)">${fmt(c.receivables)}</b></div>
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
  const mode = document.getElementById('rd-m').value;
  const hints = [['customers', cid]];
  c.receivables = Math.max(0, +(c.receivables - amt).toFixed(2));
  const payId = genDocId('CPAY-');
  st.customerPayments.unshift({ id: payId, date: todayStr(), customerId: cid, customerName: c.name, invId: 'Account Due', mode, amount: amt });
  hints.push(['customerPayments', payId]);
  if (mode === 'Cash' && openSession()) {
    const ses = openSession();
    ses.cashIn = +(ses.cashIn + amt).toFixed(2);
    ses.activities.unshift({ time: new Date().toLocaleTimeString(), type: 'Due Received', reason: c.name, amount: amt });
    hints.push(['sessions', ses.id]);
  }
  closeModal(); render(hints); toast(`Recorded ${fmt(amt)} payment`, 'ok');
}

function renderOrdersPage(main) {
  main.innerHTML = `<div class="o-hdr"><div class="o-title">Sales Orders (${st.salesOrders.length})</div><button class="btn-blue" onclick="openNewSOModal()">+ New Sales Order</button></div><div class="o-scroll"><table class="o-tbl"><thead><tr><th>Order#</th><th>Date</th><th>Customer</th><th>Status</th><th class="tr-r">Items</th><th class="tr-r">Action</th></tr></thead><tbody>${st.salesOrders.map(o=>`<tr><td><b>${o.id}</b></td><td>${o.date}</td><td>${esc(getCust(o.customerId).name)}</td><td><span class="pill ${o.status.toLowerCase()}">${o.status}</span></td><td class="tr-r">${o.items.reduce((s,x)=>s+x.qty,0)}</td><td class="tr-r">${o.status!=='Invoiced'?`<button class="btn-blue" style="padding:3px 8px;font-size:11px" onclick="loadSOIntoPos('${o.id}')">Convert to POS Bill</button>`:'Invoiced'}</td></tr>`).join('') || '<tr><td colspan="6" class="empty-box">No sales orders yet.</td></tr>'}</tbody></table></div>`;
}
function openNewSOModal() {
  if (!st.items.length) return toast('Add items first', 'err');
  openModal('New Sales Order', `<div class="fg-2"><div class="fg"><label>Customer</label><select id="so-c">${st.customers.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></div><div class="fg"><label>Item</label><select id="so-i">${st.items.map(i=>`<option value="${i.id}">${esc(i.name)}</option>`).join('')}</select></div><div class="fg"><label>Quantity</label><input id="so-q" type="number" min="1" value="1"></div><div class="fg"><label>Note</label><input id="so-n"></div></div>`, `<button class="btn-line" onclick="closeModal()">Cancel</button><button class="btn-blue" onclick="saveNewSO()">Create Order</button>`);
}
function saveNewSO() {
  const id = genDocId('SO-');
  const qty = Math.max(1, parseFloat(document.getElementById('so-q').value) || 1);
  st.salesOrders.unshift({ id, date: todayStr(), customerId: document.getElementById('so-c').value, status: 'Confirmed', note: document.getElementById('so-n').value, items: [{ itemId: document.getElementById('so-i').value, qty }] });
  closeModal(); goOffice('orders'); render([['salesOrders', id]]); toast(`Sales Order ${id} created`, 'ok');
}

function renderInvoicesPage(main) {
  main.innerHTML = `<div class="o-hdr"><div class="o-title">Invoices (${st.invoices.length})</div><button class="btn-blue" onclick="goPos()">+ New Bill</button></div><div class="o-scroll"><table class="o-tbl"><thead><tr><th>Invoice</th><th>Date</th><th>Customer</th><th>Status</th><th class="tr-r">Total</th><th class="tr-r">Due</th><th class="tr-r">Actions</th></tr></thead><tbody>${st.invoices.map(i=>`<tr><td class="a-blue" onclick="openReceiptModal('${i.id}')">${i.id}</td><td>${i.date}</td><td>${esc(i.customerName)}</td><td><span class="pill ${i.status.toLowerCase().split(' ')[0]}">${i.status}</span></td><td class="tr-r">${fmt(i.summary.total)}</td><td class="tr-r" style="color:${(i.balanceDue||0)>0?'var(--red)':'var(--muted)'}">${fmt(i.balanceDue||0)}</td><td class="tr-r" style="white-space:nowrap"><button class="btn-line" style="padding:3px 7px;font-size:11px" onclick="openReceiptModal('${i.id}')">Receipt</button> ${(i.balanceDue||0)>0&&i.status!=='Void'?`<button class="btn-green" style="padding:3px 7px;font-size:11px" onclick="openCollectInvoiceDueModal('${i.id}')">Collect</button>`:''} ${i.status!=='Void'&&i.status!=='Returned'?`<button class="btn-line" style="padding:3px 7px;font-size:11px" onclick="openPartialReturnModal('${i.id}')">Return</button>`:''}</td></tr>`).join('') || '<tr><td colspan="7" class="empty-box">No invoices created yet.</td></tr>'}</tbody></table></div>`;
}

function renderPaymentsPage(main) {
  const rows = [];
  st.invoices.filter(i => i.status !== 'Void').forEach(i => {
    (i.payments || []).forEach((p, idx) => {
      if (p.mode === 'Credit Sale' || p.mode === 'Due Balance') return;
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
  main.innerHTML = `<div class="o-hdr"><div class="o-title">Credit Notes (${st.creditNotes.length})</div></div><div class="o-scroll"><table class="o-tbl"><thead><tr><th>CN#</th><th>Date</th><th>Customer</th><th>Invoice</th><th>Status</th><th class="tr-r">Balance</th></tr></thead><tbody>${st.creditNotes.map(c=>`<tr><td><b>${c.id}</b></td><td>${c.date||'-'}</td><td>${esc(c.customer)}</td><td>${c.invoice||'-'}</td><td><span class="pill ${c.status.toLowerCase()}">${c.status}</span></td><td class="tr-r">${fmt(c.balance)}</td></tr>`).join('') || '<tr><td colspan="6" class="empty-box">No credit notes yet.</td></tr>'}</tbody></table></div>`;
}
function renderConflictsPage(main) {
  main.innerHTML = `<div class="o-hdr"><div class="o-title">Sync Conflicts (${st.conflicts.length})</div>${st.conflicts.length?`<button class="btn-line" onclick="st.conflicts=[];render()">Clear Log</button>`:''}</div><div class="o-scroll">${st.conflicts.length ? `<table class="o-tbl"><thead><tr><th>Time</th><th>Module</th><th>Record ID</th><th>Details</th></tr></thead><tbody>${st.conflicts.map(c=>`<tr><td>${c.time}</td><td>${esc(c.collection)}</td><td>${esc(c.recordId)}</td><td>${esc(c.detail)}</td></tr>`).join('')}</tbody></table>` : `<div class="empty-box">No multi-counter sync conflicts detected.</div>`}</div>`;
}

function renderReportsSidebar() {
  const salesReps = ['GST Report (CA)', 'Sales by Customer', 'Sales by Item', 'Order Fulfillment By Item', 'Sales Return History', 'Sales by Category'];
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
  if (rep === 'GST Report (CA)' && typeof renderGstCaReportPage === 'function') return renderGstCaReportPage(main);
  const activeInvs = st.invoices.filter(i => i.status !== 'Void' && i.status !== 'Returned' && inDateRange(i.dateISO));
  let headers = [], rows = [];
  if (rep === 'Purchases by Vendor') {
    headers = ['VENDOR', 'PO COUNT', 'TOTAL BILLED', 'TOTAL PAID', 'BALANCE PAYABLE'];
    rows = st.vendors.map(v => { const vb = st.bills.filter(b => b.vendorId === v.id && b.status !== 'Void'); const tot = vb.reduce((s, b) => s + Number(b.total || 0), 0); const pd = vb.reduce((s, b) => s + Number(b.paidAmount || 0), 0); return [v.name, String(st.purchaseOrders.filter(p => p.vendorId === v.id).length), fmtRs(tot), fmtRs(pd), fmtRs(tot - pd)]; });
  } else if (rep === 'Sales by Customer') {
    headers = ['CUSTOMER', 'INVOICES', 'GROSS SALES', 'COLLECTED', 'DUE BALANCE'];
    const map = {};
    activeInvs.forEach(inv => { if (!map[inv.customerName]) map[inv.customerName] = { count: 0, total: 0, due: 0 }; map[inv.customerName].count++; map[inv.customerName].total += Number(inv.summary.total || 0); map[inv.customerName].due += Number(inv.balanceDue || 0); });
    rows = Object.entries(map).map(([name, d]) => [name, String(d.count), fmtRs(d.total), fmtRs(d.total - d.due), fmtRs(d.due)]);
  } else if (rep === 'Sales by Category') {
    headers = ['CATEGORY', 'QTY SOLD', 'NET SALES'];
    const map = {};
    activeInvs.forEach(inv => inv.items.forEach(l => { const cat = getItem(l.itemId)?.category || 'General'; if (!map[cat]) map[cat] = { qty: 0, amt: 0 }; const netQty = Math.max(0, l.qty - (l.returnedQty || 0)); map[cat].qty += netQty; map[cat].amt += netQty * l.rate * (1 - (l.discPct || 0) / 100); }));
    rows = Object.entries(map).map(([cat, d]) => [cat, d.qty.toFixed(2), fmtRs(d.amt)]);
  } else if (rep === 'Sales Return History') {
    headers = ['RETURN#', 'DATE', 'INVOICE#', 'CUSTOMER', 'MODE', 'REFUND AMOUNT'];
    rows = st.returns.filter(r => inDateRange(r.dateISO)).map(r => [r.id, r.date, r.invId, r.customer, r.mode, fmtRs(r.amount)]);
  } else if (rep === 'Order Fulfillment By Item') {
    headers = ['ITEM NAME', 'ORDERED QTY', 'STATUS SUMMARY'];
    const map = {};
    st.salesOrders.forEach(o => o.items.forEach(l => { const nm = getItem(l.itemId)?.name || l.itemId; if (!map[nm]) map[nm] = { qty: 0, inv: 0, open: 0 }; map[nm].qty += Number(l.qty || 0); if (o.status === 'Invoiced') map[nm].inv += Number(l.qty || 0); else map[nm].open += Number(l.qty || 0); }));
    rows = Object.entries(map).map(([nm, d]) => [nm, d.qty.toFixed(2), `Invoiced: ${d.inv} | Pending: ${d.open}`]);
  } else {
    headers = ['ITEM NAME', 'SKU', 'NET QTY SOLD', 'AMOUNT', 'AVG PRICE'];
    const map = {};
    activeInvs.forEach(inv => inv.items.forEach(l => { const netQty = Math.max(0, l.qty - (l.returnedQty || 0)); if (netQty <= 0) return; if (!map[l.name]) map[l.name] = { name: l.name, sku: l.sku || '-', qty: 0, amount: 0 }; map[l.name].qty += netQty; map[l.name].amount += netQty * l.rate * (1 - (l.discPct || 0) / 100); }));
    rows = Object.values(map).map(r => [r.name, r.sku, r.qty.toFixed(2), fmtRs(r.amount), fmtRs(r.qty > 0 ? r.amount / r.qty : 0)]);
  }
  main.innerHTML = `<div class="o-hdr"><div class="o-title">${esc(rep)}</div><button class="btn-line" onclick="window.print()">Print Report</button></div><div class="filter-bar"><label style="font-size:12px;color:var(--muted)">From: <input type="date" value="${st.reportDateFrom}" onchange="st.reportDateFrom=this.value;render()"></label><label style="font-size:12px;color:var(--muted)">To: <input type="date" value="${st.reportDateTo}" onchange="st.reportDateTo=this.value;render()"></label></div><div class="o-scroll" style="padding:18px" id="print-area"><table class="o-tbl"><thead><tr>${headers.map((h,i)=>`<th class="${i>=2?'tr-r':''}">${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map((v,i)=>`<td class="${i>=2?'tr-r':''}">${esc(v)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${headers.length}" class="empty-box">No records found.</td></tr>`}</tbody></table></div>`;
}

function renderVendorsPage(main) {
  if (!st.vendors.length) { main.innerHTML = `<div class="o-hdr"><div class="o-title">Vendors</div><button class="btn-blue" onclick="openVendorModal()">+ New Vendor</button></div><div class="empty-box">No vendors added yet.</div>`; return; }
  const cur = st.vendors.find(v => v.id === st.selectedVendorId) || st.vendors[0];
  const payable = vendorPayable(cur.id);
  main.innerHTML = `<div class="md-split"><div class="md-list"><div class="md-list-h"><span>All Vendors</span><button class="btn-blue" style="padding:3px 8px" onclick="openVendorModal()">+</button></div><div class="md-scroll">${st.vendors.map(v=>`<div class="md-row ${v.id===cur.id?'sel':''}" onclick="st.selectedVendorId='${v.id}';render()"><div style="font-weight:500;color:var(--blue)">${esc(v.name)}</div><div style="font-size:11.5px;color:var(--muted)">Payable: ${fmtRs(vendorPayable(v.id))}</div></div>`).join('')}</div></div><div class="md-detail"><div class="o-hdr"><div class="o-title">${esc(cur.name)}</div><div style="display:flex;gap:7px"><button class="btn-line" onclick="openVendorModal('${cur.id}')">Edit</button><button class="btn-blue" onclick="openNewPOModal('${cur.id}')">+ PO</button><button class="btn-line" onclick="openNewBillModal('${cur.id}')">+ Bill</button></div></div><div class="cust-2col"><div class="cust-c1"><b>${esc(cur.name)}</b><div style="color:var(--muted);font-size:12px;margin-top:4px">${esc(cur.phone)} • ${esc(cur.email)}</div><div style="font-size:12px;margin-top:8px">GSTIN: <b>${esc(cur.gstin||'Unregistered')}</b> • State: ${esc(cur.state)}</div></div><div class="cust-c2"><b>Payables:</b> <span style="color:var(--red);font-weight:700">${fmtRs(payable)}</span></div></div></div></div>`;
}
function renderPurchaseOrdersPage(main) { const rows = st.poFilter === 'All' ? st.purchaseOrders : st.purchaseOrders.filter(p => p.status === st.poFilter); main.innerHTML = `<div class="o-hdr"><div class="o-title">Purchase Orders (${rows.length})</div><button class="btn-blue" onclick="openNewPOModal()">+ New Purchase Order</button></div><div class="o-scroll"><table class="o-tbl"><thead><tr><th>DATE</th><th>PO#</th><th>VENDOR</th><th>STATUS</th><th>RECEIVED</th><th>BILLED</th><th class="tr-r">AMOUNT</th><th class="tr-r">ACTIONS</th></tr></thead><tbody>${rows.map(po=>`<tr><td>${po.date}</td><td>${po.id}</td><td>${esc(getVendor(po.vendorId).name)}</td><td>${po.status}</td><td>${po.receivedStatus}</td><td>${po.billedStatus}</td><td class="tr-r"><b>${fmt(po.total)}</b></td><td class="tr-r">${po.status==='Draft'?`<button class="btn-blue" style="padding:3px 7px;font-size:11px" onclick="issuePO('${po.id}')">Issue</button>`:''} ${po.status==='Issued'&&po.receivedStatus!=='Received'?`<button class="btn-green" style="padding:3px 7px;font-size:11px" onclick="openNewReceiveModal('${po.id}')">Receive</button>`:''} ${po.status==='Issued'&&po.billedStatus!=='Billed'?`<button class="btn-line" style="padding:3px 7px;font-size:11px" onclick="convertPOToBill('${po.id}')">Bill</button>`:''}</td></tr>`).join('') || '<tr><td colspan="8" class="empty-box">No purchase orders yet.</td></tr>'}</tbody></table></div>`; }
function renderPurchaseReceivesPage(main) { main.innerHTML = `<div class="o-hdr"><div class="o-title">Purchase Receives (${st.purchaseReceives.length})</div><button class="btn-blue" onclick="openNewReceiveModal()">+ New Receive</button></div><div class="o-scroll"><table class="o-tbl"><thead><tr><th>DATE</th><th>RECEIVE#</th><th>PO#</th><th>VENDOR</th><th>BILLED</th><th class="tr-r">QTY</th><th class="tr-r">ACTION</th></tr></thead><tbody>${st.purchaseReceives.map(pr=>{const po=st.purchaseOrders.find(x=>x.id===pr.poId);const isBilled=pr.billed||(po&&po.billedStatus==='Billed');return`<tr><td>${pr.date}</td><td>${pr.id}</td><td>${pr.poId}</td><td>${esc(getVendor(pr.vendorId).name)}</td><td>${isBilled?'Billed':'Not Billed'}</td><td class="tr-r">${pr.totalQty}</td><td class="tr-r">${!isBilled?`<button class="btn-blue" style="padding:3px 8px;font-size:11px" onclick="convertReceiveToBill('${pr.id}')">Convert to Bill</button>`:'Billed'}</td></tr>`;}).join('') || '<tr><td colspan="7" class="empty-box">No purchase receives yet.</td></tr>'}</tbody></table></div>`; }
function renderBillsPage(main) { const rows = st.billFilter === 'All' ? st.bills : st.bills.filter(b => b.status === st.billFilter); main.innerHTML = `<div class="o-hdr"><div class="o-title">Bills (${rows.length})</div><button class="btn-blue" onclick="openNewBillModal()">+ New Bill</button></div><div class="o-scroll"><table class="o-tbl"><thead><tr><th>DATE</th><th>BILL#</th><th>VENDOR</th><th>STATUS</th><th class="tr-r">AMOUNT</th><th class="tr-r">BALANCE</th><th class="tr-r">ACTION</th></tr></thead><tbody>${rows.map(b=>`<tr><td>${b.date}</td><td>${b.id}</td><td>${esc(getVendor(b.vendorId).name)}</td><td>${b.status}</td><td class="tr-r">${fmt(b.total)}</td><td class="tr-r">${fmt(b.balance)}</td><td class="tr-r">${b.balance>0?`<button class="btn-green" style="padding:3px 7px;font-size:11px" onclick="openRecordPaymentMadeModal('${b.vendorId}','${b.id}')">Pay</button>`:'Paid'}</td></tr>`).join('') || '<tr><td colspan="7" class="empty-box">No bills yet.</td></tr>'}</tbody></table></div>`; }
function renderPaymentsMadePage(main) { main.innerHTML = `<div class="o-hdr"><div class="o-title">Payments Made (${st.paymentsMade.length})</div><button class="btn-blue" onclick="openRecordPaymentMadeModal()">+ Record Payment</button></div><div class="o-scroll"><table class="o-tbl"><thead><tr><th>DATE</th><th>PAYMENT#</th><th>VENDOR</th><th>MODE</th><th class="tr-r">AMOUNT</th></tr></thead><tbody>${st.paymentsMade.map(p=>`<tr><td>${p.date}</td><td>${p.id}</td><td>${esc(getVendor(p.vendorId).name)}</td><td>${p.mode}</td><td class="tr-r"><b>${fmt(p.amount)}</b></td></tr>`).join('') || '<tr><td colspan="5" class="empty-box">No payments made yet.</td></tr>'}</tbody></table></div>`; }
function renderVendorCreditsPage(main) { main.innerHTML = `<div class="o-hdr"><div class="o-title">Vendor Credits (${st.vendorCredits.length})</div><button class="btn-blue" onclick="openNewVendorCreditModal()">+ New Credit</button></div><div class="o-scroll"><table class="o-tbl"><thead><tr><th>DATE</th><th>CREDIT#</th><th>VENDOR</th><th>REASON</th><th class="tr-r">BALANCE</th></tr></thead><tbody>${st.vendorCredits.map(vc=>`<tr><td>${vc.date}</td><td>${vc.id}</td><td>${esc(getVendor(vc.vendorId).name)}</td><td>${esc(vc.reason)}</td><td class="tr-r">${fmt(vc.balance)}</td></tr>`).join('') || '<tr><td colspan="5" class="empty-box">No vendor credits yet.</td></tr>'}</tbody></table></div>`; }

function openVendorModal(editId = null) { const v = editId ? getVendor(editId) : { name:'', company:'', contact:'', email:'', phone:'', gstin:'', state:st.store.state, address:'', terms:'Net 15' }; openModal(editId?'Edit Vendor':'New Vendor', `<div class="fg-2"><div class="fg s2"><label>GSTIN</label><div style="display:flex;gap:6px"><input id="vm-g" value="${esc(v.gstin)}" maxlength="15" style="flex:1;text-transform:uppercase"><button type="button" class="btn-blue" onclick="fetchGstinDetails('vm-g','vm')">Get Details</button></div><div id="gst-fetch-status" style="font-size:11.5px;margin-top:2px"></div></div><div class="fg"><label>Vendor Name *</label><input id="vm-n" value="${esc(v.name)}"></div><div class="fg"><label>Company</label><input id="vm-co" value="${esc(v.company)}"></div><div class="fg"><label>Phone</label><input id="vm-ph" value="${esc(v.phone)}"></div><div class="fg"><label>Email</label><input id="vm-em" value="${esc(v.email)}"></div><div class="fg"><label>State</label><select id="vm-st">${stateOptionsHtml(v.state || st.store.state)}</select></div><div class="fg s2"><label>Address</label><textarea id="vm-ad" rows="2">${esc(v.address)}</textarea></div></div>`, `<button class="btn-line" onclick="closeModal()">Cancel</button><button class="btn-blue" onclick="saveVendorModal('${editId||''}')">Save</button>`); }
function saveVendorModal(editId) { const name = document.getElementById('vm-n').value.trim(); if (!name) return toast('Vendor name required', 'err'); const d = { name, company:document.getElementById('vm-co').value.trim(), contact:'', phone:document.getElementById('vm-ph').value.trim(), email:document.getElementById('vm-em').value.trim(), gstin:document.getElementById('vm-g').value.trim().toUpperCase(), state:document.getElementById('vm-st').value, terms:'Net 15', address:document.getElementById('vm-ad').value.trim() }; let id = editId; if (editId) Object.assign(getVendor(editId), d); else { id = genDocId('VND-'); st.vendors.unshift({ id, status:'Active', unusedCredits:0, comments:[], timeline:[], ...d }); st.selectedVendorId = id; } closeModal(); render([['vendors', id]]); }

let draftPOLines = [];
function openNewPOModal(presetVendorId = null) { const av = st.vendors.filter(v => v.status === 'Active'); if (!av.length) return toast('Add a Vendor first', 'err'); if (!st.items.length) return toast('Add Items first', 'err'); draftPOLines = [{ itemId: st.items[0].id, qty: 10, rate: st.items[0].purchaseRate, taxRate: st.items[0].taxRate }]; openModal('New Purchase Order', `<div class="fg-2"><div class="fg"><label>Vendor</label><select id="po-v">${av.map(v=>`<option value="${v.id}" ${v.id===presetVendorId?'selected':''}>${esc(v.name)}</option>`).join('')}</select></div><div class="fg"><label>Discount %</label><input id="po-disc" type="number" min="0" max="100" value="0" oninput="renderDraftPOLines()"></div></div><div id="po-lines-host"></div>`, `<button class="btn-line" onclick="closeModal()">Cancel</button><button class="btn-blue" onclick="saveNewPO('Issued')">Save &amp; Issue</button>`, true); renderDraftPOLines(); }
function updPOLine(i, f, v) { if (f === 'itemId') { const it = getItem(v); draftPOLines[i].itemId = v; draftPOLines[i].rate = it.purchaseRate; draftPOLines[i].taxRate = it.taxRate; } else draftPOLines[i][f] = Math.max(0, parseFloat(v) || 0); renderDraftPOLines(); }
function renderDraftPOLines() { const dp = Math.min(100, Math.max(0, parseFloat(document.getElementById('po-disc')?.value) || 0)); let sub = 0, tax = 0; const rows = draftPOLines.map((l, i) => { const s = l.qty * l.rate * (1 - dp / 100), t = s * (l.taxRate / 100); sub += s; tax += t; return `<tr><td><select onchange="updPOLine(${i},'itemId',this.value)" style="width:100%">${st.items.map(it=>`<option value="${it.id}" ${it.id===l.itemId?'selected':''}>${esc(it.name.slice(0,36))}</option>`).join('')}</select></td><td><input type="number" min="1" value="${l.qty}" style="width:64px" onchange="updPOLine(${i},'qty',this.value)"></td><td><input type="number" min="0" step="0.01" value="${l.rate}" style="width:82px" onchange="updPOLine(${i},'rate',this.value)"></td><td>${l.taxRate}%</td><td class="tr-r"><b>${fmt(s+t)}</b></td><td></td></tr>`; }).join(''); document.getElementById('po-lines-host').innerHTML = `<table class="o-tbl" style="border:1px solid var(--border)"><thead><tr><th>Item</th><th>Qty</th><th>Rate</th><th>GST</th><th class="tr-r">Total</th><th></th></tr></thead><tbody>${rows}</tbody></table><div style="text-align:right;margin-top:6px">Total: <b>${fmt(sub+tax)}</b></div>`; }
function saveNewPO(status) { const vendorId = document.getElementById('po-v').value, dp = Math.min(100, Math.max(0, parseFloat(document.getElementById('po-disc').value) || 0)); let sub = 0, tax = 0; const items = draftPOLines.map(l => { const it = getItem(l.itemId), s = l.qty * l.rate * (1 - dp / 100), t = s * (l.taxRate / 100); sub += s; tax += t; return { itemId: it.id, name: it.name, sku: it.sku, qty: l.qty, receivedQty: 0, rate: l.rate, taxRate: l.taxRate }; }); const id = genDocId('PO-'), total = +(sub + tax).toFixed(2); st.purchaseOrders.unshift({ id, date: todayStr(), vendorId, status, receivedStatus: 'Not Received', billedStatus: 'Not Billed', discountPct: dp, items, subTotal: +sub.toFixed(2), tax: +tax.toFixed(2), total }); closeModal(); goOffice('purchaseorders'); render([['purchaseOrders', id]]); }
function issuePO(id) { st.purchaseOrders.find(x => x.id === id).status = 'Issued'; render([['purchaseOrders', id]]); }
function openNewReceiveModal(presetPoId = null) { const openPOs = st.purchaseOrders.filter(p => p.status === 'Issued' && p.receivedStatus !== 'Received'); if (!openPOs.length) return toast('No open Issued POs', 'warn'); const po = presetPoId ? (openPOs.find(x => x.id === presetPoId) || openPOs[0]) : openPOs[0]; openModal('Receive Goods', `<table class="o-tbl" style="border:1px solid var(--border)"><thead><tr><th>Item</th><th class="tr-r">Ordered</th><th class="tr-r">Recv Now</th></tr></thead><tbody>${po.items.map((l,i)=>{const rem=Math.max(0,l.qty-(l.receivedQty||0));return`<tr><td>${esc(l.name)}</td><td class="tr-r">${l.qty}</td><td class="tr-r"><input id="prq-${i}" type="number" min="0" max="${rem}" value="${rem}" style="width:70px;text-align:right"></td></tr>`;}).join('')}</tbody></table>`, `<button class="btn-line" onclick="closeModal()">Cancel</button><button class="btn-green" onclick="saveReceive('${po.id}')">Save &amp; Add Stock</button>`, true); }
function saveReceive(poId) { const po = st.purchaseOrders.find(x => x.id === poId); const rec = []; let tq = 0; const hints = [['purchaseOrders', po.id]]; po.items.forEach((l, i) => { const q = Math.min(l.qty - (l.receivedQty || 0), Math.max(0, parseFloat(document.getElementById(`prq-${i}`).value) || 0)); if (q > 0) { l.receivedQty = (l.receivedQty || 0) + q; const it = getItem(l.itemId); if (it) { it.stock = +(it.stock + q).toFixed(2); hints.push(['items', it.id]); } rec.push({ itemId: l.itemId, name: l.name, qty: q, rate: l.rate, taxRate: l.taxRate }); tq += q; } }); if (tq <= 0) return toast('Enter qty > 0', 'err'); po.receivedStatus = po.items.every(l => (l.receivedQty || 0) >= l.qty) ? 'Received' : 'Partially Received'; const id = genDocId('PR-'); st.purchaseReceives.unshift({ id, date: todayStr(), poId: po.id, vendorId: po.vendorId, status: 'Received', billed: po.billedStatus === 'Billed', items: rec, totalQty: tq }); hints.push(['purchaseReceives', id]); closeModal(); goOffice('purchasereceives'); render(hints); }
function convertPOToBill(poId) { const po = st.purchaseOrders.find(x => x.id === poId); if (!po || po.billedStatus === 'Billed') return toast('Already billed', 'warn'); const id = genDocId('BILL-'); st.bills.unshift({ id, date: todayStr(), dateISO: todayISO(), vendorId: po.vendorId, poId: po.id, status: 'Open', items: JSON.parse(JSON.stringify(po.items)), subTotal: po.subTotal, tax: po.tax, total: po.total, paidAmount: 0, balance: po.total }); po.billedStatus = 'Billed'; st.purchaseReceives.filter(r => r.poId === po.id).forEach(r => { r.billed = true; }); goOffice('bills'); render([['bills', id], ['purchaseOrders', po.id]]); }
function convertReceiveToBill(prId) { const pr = st.purchaseReceives.find(x => x.id === prId); const po = st.purchaseOrders.find(x => x.id === pr?.poId); if (!pr || pr.billed || (po && po.billedStatus === 'Billed')) return toast('Already billed', 'warn'); let s = 0, t = 0; pr.items.forEach(l => { const x = l.qty * l.rate; s += x; t += x * (l.taxRate / 100); }); const tot = +(s + t).toFixed(2), id = genDocId('BILL-'); st.bills.unshift({ id, date: todayStr(), dateISO: todayISO(), vendorId: pr.vendorId, poId: pr.poId, status: 'Open', items: JSON.parse(JSON.stringify(pr.items)), subTotal: +s.toFixed(2), tax: +t.toFixed(2), total: tot, paidAmount: 0, balance: tot }); pr.billed = true; const hints = [['bills', id], ['purchaseReceives', pr.id]]; if (po) { po.billedStatus = 'Billed'; hints.push(['purchaseOrders', po.id]); } goOffice('bills'); render(hints); }
function openNewBillModal(vid = null) { const av = st.vendors.filter(v => v.status === 'Active'); if (!av.length) return toast('Add a Vendor first', 'err'); if (!st.items.length) return toast('Add Items first', 'err'); openModal('New Vendor Bill', `<div class="fg-2"><div class="fg"><label>Vendor</label><select id="bl-v">${av.map(v=>`<option value="${v.id}" ${v.id===vid?'selected':''}>${esc(v.name)}</option>`).join('')}</select></div><div class="fg"><label>Item</label><select id="bl-it">${st.items.map(i=>`<option value="${i.id}">${esc(i.name.slice(0,32))}</option>`).join('')}</select></div><div class="fg"><label>Qty</label><input id="bl-q" type="number" min="1" value="10"></div></div>`, `<button class="btn-line" onclick="closeModal()">Cancel</button><button class="btn-blue" onclick="saveManualBill()">Save Bill</button>`); }
function saveManualBill() { const vendorId = document.getElementById('bl-v').value, it = getItem(document.getElementById('bl-it').value), qty = Math.max(1, parseFloat(document.getElementById('bl-q').value) || 1); const sub = +(qty * it.purchaseRate).toFixed(2), tax = +(sub * (it.taxRate / 100)).toFixed(2), total = +(sub + tax).toFixed(2); it.stock = +(it.stock + qty).toFixed(2); const id = genDocId('BILL-'); st.bills.unshift({ id, date: todayStr(), dateISO: todayISO(), vendorId, poId: '', status: 'Open', items: [{ itemId: it.id, name: it.name, qty, rate: it.purchaseRate, taxRate: it.taxRate }], subTotal: sub, tax, total, paidAmount: 0, balance: total }); closeModal(); goOffice('bills'); render([['bills', id], ['items', it.id]]); }
function openRecordPaymentMadeModal(presetVid = null, presetBid = null) { if (!st.vendors.length) return toast('Add a Vendor first', 'err'); const vId = presetVid || st.vendors[0].id; const unpaid = st.bills.filter(b => b.vendorId === vId && b.balance > 0 && b.status !== 'Void'); const tb = presetBid ? unpaid.find(b => b.id === presetBid) : unpaid[0]; openModal('Record Payment Made', `<div class="fg-2"><div class="fg"><label>Vendor</label><select id="pm-v">${st.vendors.map(v=>`<option value="${v.id}" ${v.id===vId?'selected':''}>${esc(v.name)}</option>`).join('')}</select></div><div class="fg"><label>Bill</label><select id="pm-b">${unpaid.map(b=>`<option value="${b.id}" ${tb&&b.id===tb.id?'selected':''}>${b.id} (${fmt(b.balance)})</option>`).join('')}</select></div><div class="fg"><label>Amount (₹)</label><input id="pm-a" type="number" min="0.01" step="0.01" value="${tb?tb.balance:0}"></div><div class="fg"><label>Mode</label><select id="pm-m"><option>Bank Transfer</option><option>UPI</option><option>Cash</option></select></div></div>`, `<button class="btn-line" onclick="closeModal()">Cancel</button><button class="btn-green" onclick="savePaymentMade()">Save</button>`); }
function savePaymentMade() { const vendorId = document.getElementById('pm-v').value, billId = document.getElementById('pm-b').value, amt = Math.max(0, parseFloat(document.getElementById('pm-a').value) || 0); if (amt <= 0) return; const mode = document.getElementById('pm-m').value, hints = [['vendors', vendorId]]; if (billId) { const b = st.bills.find(x => x.id === billId), app = Math.min(b.balance, amt); b.paidAmount = +(b.paidAmount + app).toFixed(2); b.balance = +(b.total - b.paidAmount).toFixed(2); b.status = b.balance <= 0.01 ? 'Paid' : 'Partially Paid'; hints.push(['bills', b.id]); } const pmId = genDocId('PM-'); st.paymentsMade.unshift({ id: pmId, date: todayStr(), vendorId, billId, mode, paidThrough: mode === 'Cash' ? 'Petty Cash' : 'Bank', amount: amt }); hints.push(['paymentsMade', pmId]); closeModal(); render(hints); }
function openNewVendorCreditModal(vid = null) { if (!st.vendors.length) return toast('Add a Vendor first', 'err'); openModal('New Vendor Credit', `<div class="fg-2"><div class="fg"><label>Vendor</label><select id="vc-v">${st.vendors.map(v=>`<option value="${v.id}" ${v.id===vid?'selected':''}>${esc(v.name)}</option>`).join('')}</select></div><div class="fg"><label>Amount (₹)</label><input id="vc-a" type="number" min="1" value="0"></div><div class="fg s2"><label>Reason</label><input id="vc-r" value="Purchase return"></div></div>`, `<button class="btn-line" onclick="closeModal()">Cancel</button><button class="btn-blue" onclick="const v=getVendor(document.getElementById('vc-v').value),a=parseFloat(document.getElementById('vc-a').value)||0;if(a>0){v.unusedCredits+=a;const id=genDocId('DN-');st.vendorCredits.unshift({id,date:todayStr(),vendorId:v.id,ref:'RET',reason:document.getElementById('vc-r').value,total:a,balance:a,status:'Open'});closeModal();goOffice('vendorcredits');render([['vendors',v.id],['vendorCredits',id]]);}">Save</button>`); }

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
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;gap:10px;flex-wrap:wrap">
          <div>
            <b>Salesperson Login Credentials (Sales-Only Access)</b>
            <div style="font-size:12px;color:var(--muted)">Create Login ID &amp; Password for your salesperson. Store Link Code: <code style="user-select:all;color:var(--blue)">${esc(currentUser?.uid || '')}</code></div>
          </div>
          <button type="button" class="btn-blue" onclick="openAddSalespersonModal()">+ Add Salesperson</button>
        </div>
        <table class="o-tbl" style="background:#fff;border:1px solid var(--border)">
          <thead><tr><th>Name</th><th>Login ID</th><th>Password</th><th>Status</th><th class="tr-r">Actions</th></tr></thead>
          <tbody>
            ${(st.salespersons||[]).map((sp, idx) => `<tr><td><b>${esc(sp.name)}</b></td><td><code>${esc(sp.username)}</code></td><td><span style="color:var(--muted);font-size:11.5px">•••••••• (Secured)</span></td><td><span class="pill ${sp.active!==false?'active':'inactive'}">${sp.active!==false?'Active':'Disabled'}</span></td><td class="tr-r"><button type="button" class="btn-line" style="padding:3px 7px;font-size:11px" onclick="toggleSalespersonActive(${idx})">${sp.active!==false?'Disable':'Enable'}</button> <button type="button" class="btn-red" style="padding:3px 7px;font-size:11px" onclick="removeSalesperson(${idx})">Delete</button></td></tr>`).join('') || '<tr><td colspan="5" style="text-align:center;color:var(--muted);padding:12px">No salesperson logins created yet.</td></tr>'}
          </tbody>
        </table>
      </div>

<div style="border:1px solid var(--border);border-radius:6px;padding:14px;background:var(--bg-sub)">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
          <div>
            <b>Zoho POS Data Migration &amp; App Updates</b>
            <div style="font-size:12px;color:var(--muted)">Import Items, Customers &amp; Vendors CSV exported from Zoho POS, or check for new app updates.</div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="button" class="btn-green" onclick="openZohoMigrationModal()">Migrate from Zoho POS</button>
            <button type="button" class="btn-line" onclick="checkForAppUpdates(true)">Check for Updates</button>
          </div>
        </div>
      </div>

      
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
        <div class="fg"><label>Cashier Lock PIN (4-6 digits, optional)</label><input id="s-pin" type="password" maxlength="6" value="${esc(s.cashierPin||'')}"></div>
        <div class="fg"><label>Loyalty Earn % (1 pt = ₹1)</label><input id="s-loy" type="number" min="0" max="50" step="0.5" value="${s.loyaltyEarnPct||0}"></div>
        <div class="fg" style="justify-content:center"><label style="display:flex;align-items:center;gap:6px;cursor:pointer;margin-top:16px"><input id="s-neg" type="checkbox" ${s.allowNegativeStock?'checked':''}> Allow billing when stock is 0</label></div>
        <div class="fg s2"><label>Store Address</label><input id="s-a" value="${esc(s.address)}"></div>
        <div class="fg s2"><label>Receipt Footer</label><input id="s-ft" value="${esc(s.footer)}"></div>
        <div class="fg"><label>GSTIN Lookup API Provider</label><select id="s-gprov"><option value="gstportal" ${s.gstApiProvider==='gstportal'||!s.gstApiProvider?'selected':''}>Free Official GST Portal (CAPTCHA)</option><option value="gstinapi" ${s.gstApiProvider==='gstinapi'?'selected':''}>gstinapi.in</option><option value="appyflow" ${s.gstApiProvider==='appyflow'?'selected':''}>AppyFlow</option><option value="gstincheck" ${s.gstApiProvider==='gstincheck'?'selected':''}>GSTINCheck</option></select></div>
        <div class="fg"><label>GSTIN API Key (Stored locally on this PC only)</label><input id="s-gkey" type="password" value="${esc(getLocalGstApiKey())}"></div>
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
  setLocalGstApiKey(document.getElementById('s-gkey').value.trim());
  render([['settings', 'main']]);
  toast('Settings saved locally & queued for cloud sync', 'ok');
}

function clearLocalStoreOnly() {
  if (!confirm('Reset local cache on this PC? Cloud Firestore records remain intact.')) return;
  if (currentUser) { lastLocalBackupSnap = localStorage.getItem(localKey(currentUser.uid)); localStorage.removeItem(localKey(currentUser.uid)); }
  st = defaultState(); openFirstTimeSetup(); toast('Local cache cleared', 'warn');
}

function openModal(title, body, foot, wide = false) { modalOpen = true; document.getElementById('modal-t').textContent = title; document.getElementById('modal-b').innerHTML = body; document.getElementById('modal-f').innerHTML = foot; document.getElementById('modal-win').className = 'modal-win' + (wide ? ' wide' : ''); document.getElementById('modal-bg').classList.add('open'); }
function closeModal() { modalOpen = false; document.getElementById('modal-bg').classList.remove('open'); focusScan(); }

function openAccountModal() {
  openModal('Account & Cloud Sync', `<div><b>User:</b> ${esc((currentUser?.displayName || '') + ' (' + (currentUser?.email || '') + ')')}</div>
    <div style="background:var(--bg-sub);padding:8px;border:1px solid var(--border);border-radius:5px"><b>Store Link Code (For Salesperson PC):</b><br><code style="user-select:all;font-size:12px;color:var(--blue)">${esc(currentUser?.uid || '')}</code></div><div><b>Store:</b> ${esc(st.store.name || 'Not configured')}</div><div><b>Sync Status:</b> ${esc(syncLabel)}</div>`, `<button class="btn-blue" onclick="flushDirtyToCloud();closeModal()">Force Cloud Sync</button><button class="btn-red" onclick="closeModal();signOutApp()">Sign Out</button><button class="btn-line" onclick="closeModal()">Close</button>`);
}

function openCashMove(type) { openModal(type, `<div class="fg"><label>Amount (₹)</label><input id="cmv" type="number" min="0.01" step="0.01"></div><div class="fg"><label>Reason</label><input id="cmr" value="${type}"></div>`, `<button class="btn-line" onclick="closeModal()">Cancel</button><button class="btn-blue" onclick="const a=parseFloat(document.getElementById('cmv').value)||0;if(a>0){const s=openSession();if('${type}'==='Cash In')s.cashIn+=a;else s.cashOut+=a;s.activities.unshift({time:new Date().toLocaleTimeString(),type:'${type}',reason:document.getElementById('cmr').value,amount:a});closeModal();render([['sessions',s.id]]);}">Save</button>`); }
function openCloseSession(sid) { const s = st.sessions.find(x => x.id === sid), ss = sessionStats(s); openModal(`Close ${sid}`, `<div class="s-row"><span>Expected Drawer Cash</span><b>${fmt(ss.exp)}</b></div><div class="fg"><label>Counted Cash (₹)</label><input id="csc" type="number" step="0.01" value="${ss.exp}"></div>`, `<button class="btn-line" onclick="closeModal()">Cancel</button><button class="btn-red" onclick="const x=st.sessions.find(y=>y.id==='${sid}');x.countedClosing=parseFloat(document.getElementById('csc').value)||0;x.status='Closed';x.closedAt=todayStr();closeModal();render([['sessions','${sid}']])">Close Session</button>`); }
function openStartSessionModal() { openModal('Start Register Session', `<div class="fg"><label>Opening Cash Float (₹)</label><input id="osv" type="number" min="0" value="0"></div>`, `<button class="btn-line" onclick="closeModal()">Cancel</button><button class="btn-blue" onclick="const v=Math.max(0,parseFloat(document.getElementById('osv').value)||0),id=genDocId('SES-');st.sessions.unshift({id,cashier:st.store.cashier,register:st.store.register,status:'Open',openedAt:todayStr(),closedAt:'-',prevClosure:0,openingCounted:v,cashIn:0,cashOut:0,cashRefunds:0,countedClosing:0,denominations:{},activities:[{time:new Date().toLocaleTimeString(),type:'Opening',reason:'Float',amount:v}]});st.selectedSessionId=id;closeModal();render([['sessions',id]])">Start Session</button>`); }
function openShortcuts() { openModal('Shortcuts', `<div><b>Alt+1</b> Cash • <b>Alt+2</b> Card • <b>Alt+3</b> UPI • <b>Alt+4</b> Full Credit • <b>F6</b> Clear • <b>F7</b> Hold • <b>F9</b> Customer • <b>F10</b> Scan • <b>F12</b> Split • <b>Alt+N</b> New Tab</div>`, `<button class="btn-blue" onclick="closeModal()">Close</button>`); }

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

function openAddSalespersonModal() {
  openModal('Create Salesperson Login (Secured)', `
    <div class="fg-2">
      <div class="fg"><label>Salesperson Name *</label><input id="sp-new-name" placeholder="e.g. Rahul Das"></div>
      <div class="fg"><label>Login ID / Username *</label><input id="sp-new-user" placeholder="e.g. sales1"></div>
      <div class="fg s2"><label>Password (min 6 characters) *</label><input id="sp-new-pass" type="password" placeholder="At least 6 characters"></div>
    </div>
  `, `<button type="button" class="btn-line" onclick="closeModal()">Cancel</button><button type="button" class="btn-blue" onclick="saveNewSalesperson()">Create Secured Login</button>`);
}

async function saveNewSalesperson() {
  const name = document.getElementById('sp-new-name')?.value.trim();
  const username = document.getElementById('sp-new-user')?.value.trim();
  const password = document.getElementById('sp-new-pass')?.value || '';
  if (!name || !username || !password) return toast('Name, Login ID, and Password are required', 'err');
  if (password.length < 6) return toast('Password must be at least 6 characters for Firebase security', 'err');
  st.salespersons = st.salespersons || [];
  if (st.salespersons.some(x => String(x.username).toLowerCase() === username.toLowerCase())) {
    return toast('Login ID already exists', 'err');
  }
  try {
    toast('Creating secured Firebase Auth login...', 'ok');
    const staffRec = await window.fbBridge.createStaffAccount(currentUser?.uid, { name, username, password });
    st.salespersons.push({
      id: staffRec.staffUid,
      staffUid: staffRec.staffUid,
      name: staffRec.name,
      username: staffRec.username,
      email: staffRec.email,
      active: true
    });
    closeModal();
    render();
    toast('Secured salesperson login created', 'ok');
  } catch (err) {
    toast('Failed to create login: ' + (err?.message || err), 'err');
  }
}

async function toggleSalespersonActive(idx) {
  const sp = st.salespersons?.[idx];
  if (!sp) return;
  const nextActive = sp.active === false ? true : false;
  sp.active = nextActive;
  try {
    if (sp.staffUid && window.fbBridge?.setStaffActive) {
      await window.fbBridge.setStaffActive(currentUser?.uid, sp.staffUid, nextActive);
    }
    render();
    toast(nextActive ? 'Salesperson enabled' : 'Salesperson disabled on server', 'ok');
  } catch (err) {
    toast('Update failed: ' + (err?.message || err), 'err');
  }
}

async function removeSalesperson(idx) {
  const sp = st.salespersons?.[idx];
  if (!sp) return;
  if (!confirm('Remove this salesperson login? They will immediately lose Firestore access.')) return;
  try {
    if (sp.staffUid && window.fbBridge?.deleteStaffAccount) {
      await window.fbBridge.deleteStaffAccount(currentUser?.uid, sp.staffUid);
    }
    st.salespersons.splice(idx, 1);
    render();
    toast('Salesperson removed', 'ok');
  } catch (err) {
    toast('Delete failed: ' + (err?.message || err), 'err');
  }
}
