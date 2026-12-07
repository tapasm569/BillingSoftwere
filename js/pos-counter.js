let acMatches = [];
let acIdx = 0;

function goPos() { st.shell = 'pos'; render(); focusScan(); }
function goOffice(page) {
  if (isSalespersonMode()) {
    st.shell = 'pos';
    if (typeof render === 'function') render();
    return toast('Sales-only mode: Back Office & admin options are restricted', 'warn');
  }
  st.shell = 'office';
  st.officePage = page;
  render();
}
function goPosSessions() {
  if (isSalespersonMode()) {
    st.shell = 'pos';
    if (typeof render === 'function') render();
    return toast('Sales-only mode: session management is restricted', 'warn');
  }
  st.shell = 'pos';
  let tab = st.posTabs.find(t => t.type === 'sessions');
  if (!tab) { tab = { id: 'pt-ses', type: 'sessions', title: 'Sessions' }; st.posTabs.push(tab); }
  st.activePosTabId = tab.id;
  render();
}
function addPosTab() {
  st.shell = 'pos';
  const n = st.posTabs.filter(t => t.type === 'invoice').length + 1;
  const id = 'pt-' + Date.now();
  st.posTabs.push(blankInvoiceTab(id, n === 1 ? 'Sales Invoice' : `Sales Invoice ${n}`));
  st.activePosTabId = id;
  render(); focusScan();
}
function switchPosTab(id) { st.activePosTabId = id; render(); focusScan(); }
function closePosTab(id) {
  if (st.posTabs.length <= 1) return;
  const i = st.posTabs.findIndex(t => t.id === id);
  st.posTabs.splice(i, 1);
  if (st.activePosTabId === id) st.activePosTabId = st.posTabs[Math.max(0, i - 1)].id;
  render();
}

function getPriceListObj(id) {
  return (st.priceLists || []).find(p => p.id === id) || { id: 'pl-std', name: 'Standard Retail', mode: 'markup', pct: 0 };
}

function applyPriceRule(base, priceListId) {
  const pl = getPriceListObj(priceListId);
  const pct = Number(pl.pct) || 0;
  if (!pct) return +Number(base).toFixed(2);
  const mult = pl.mode === 'discount' ? (1 - pct / 100) : (1 + pct / 100);
  return +Math.max(0, Number(base) * mult).toFixed(2);
}

function calcCart(tab) {
  const cust = getCust(tab.customerId);
  const custStNorm = normState(cust.state);
  const storeStNorm = normState(st.store.state);
  const interState = Boolean(custStNorm && storeStNorm && custStNorm !== storeStNorm);

  let qtySum = 0, subTotal = 0, itemDiscSum = 0, taxSum = 0;
  const lines = tab.items.map(l => {
    const qty = Math.max(0.001, Number(l.qty) || 1);
    const rate = Math.max(0, Number(l.rate) || 0);
    const discPct = Math.min(100, Math.max(0, Number(l.discPct) || 0));
    const gross = qty * rate;
    const discAmt = +(gross * (discPct / 100)).toFixed(2);
    const net = +(gross - discAmt).toFixed(2);
    const rateTax = Math.max(0, Number(l.taxRate) || 0);
    let taxable, lineTax;
    if (tab.taxInclusive) {
      taxable = net / (1 + rateTax / 100);
      lineTax = net - taxable;
    } else {
      taxable = net;
      lineTax = taxable * (rateTax / 100);
    }
    qtySum += qty; subTotal += taxable; itemDiscSum += discAmt; taxSum += lineTax;
    return { discAmt, amt: net, taxable: +taxable.toFixed(2), lineTax: +lineTax.toFixed(2) };
  });

  const billDiscPct = Math.min(100, Math.max(0, Number(tab.billDiscPct) || 0));
  const billDisc = +(subTotal * (billDiscPct / 100)).toFixed(2);
  const factor = subTotal > 0 ? Math.max(0, (subTotal - billDisc) / subTotal) : 1;
  const finalSub = +(subTotal * factor).toFixed(2);
  const finalTax = +(taxSum * factor).toFixed(2);
  const cgst = interState ? 0 : +(finalTax / 2).toFixed(2);
  const sgst = interState ? 0 : +(finalTax / 2).toFixed(2);
  const igst = interState ? finalTax : 0;

  const grossBeforeDed = finalSub + finalTax;
  const creditUsed = Math.min(grossBeforeDed, Math.max(0, Number(tab.useCredits) || 0));
  const loyaltyUsed = Math.min(grossBeforeDed - creditUsed, Math.max(0, Number(tab.redeemPoints) || 0));
  const raw = Math.max(0, grossBeforeDed - creditUsed - loyaltyUsed);
  const roundOff = tab.autoRound ? +(Math.round(raw) - raw).toFixed(2) : 0;
  const total = +(raw + roundOff).toFixed(2);

  return {
    itemCount: tab.items.length, qtySum: +qtySum.toFixed(2),
    subTotal: finalSub, itemDiscSum: +itemDiscSum.toFixed(2), billDisc,
    taxSum: finalTax, cgst, sgst, igst, interState,
    creditUsed: +creditUsed.toFixed(2), loyaltyUsed: +loyaltyUsed.toFixed(2),
    roundOff, total, lines
  };
}

function render(dirtyHints = []) {
  document.body.classList.toggle('sp-mode', typeof isSalespersonMode === 'function' && isSalespersonMode());
  const root = document.getElementById('root');
  if (st.shell === 'pos') renderPosShell(root);
  else renderOfficeShell(root);
  save(dirtyHints);
}

function renderPosShell(root) {
  const spMode = isSalespersonMode();
  const tab = activePosTab();
  const totalDueCount = st.invoices.filter(i => i.status !== 'Void' && (i.balanceDue || 0) > 0).length;
  root.innerHTML = `
    <header class="pos-topbar">
      <div class="pos-brand" onclick="toggleLauncher(event)" title="Open All Modules">
        <div class="pos-logo">Retail<br>POS</div>
        <div class="pos-brand-txt"><small>Retail</small><span>POS</span></div>
      </div>
      <div class="pos-tabs">
        ${st.posTabs.map(tb => `<div class="pos-tab ${tb.id === st.activePosTabId ? 'active' : ''}" onclick="switchPosTab('${tb.id}')"><span>${tb.type==='invoice'?'+ ':''}${esc(tb.title)}</span>${st.posTabs.length>1?`<button class="pos-tab-x" onclick="event.stopPropagation();closePosTab('${tb.id}')">&times;</button>`:''}</div>`).join('')}
        <button class="pos-round-btn" onclick="addPosTab()" title="New Sales Invoice [Alt+N]">+</button>
        <button class="pos-round-btn" onclick="toggleLauncher(event)" title="All Modules"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="6 9 12 15 18 9"/></svg></button>
      </div>
      <div class="pos-right-tools">
        <button id="sync-chip-el" class="sync-chip ${syncState==='ok'?'':syncState}" onclick="openAccountModal()"><span class="dot"></span><span>${esc(syncLabel)}</span></button>
        ${!spMode ? `<button class="pos-pill-switch" onclick="goOffice('duetracker')">Due Tracker${totalDueCount ? ` (${totalDueCount})` : ''}</button>` : ''}
        ${!spMode ? `<button class="pos-pill-switch" onclick="goOffice('items')">Back Office</button>` : ''}
        <button class="ico-btn" onclick="goPosSessions()" title="Sessions"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/></svg></button>
        ${!spMode ? `<button class="ico-btn" onclick="goOffice('settings')" title="Preferences"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg></button>` : ''}
        ${!spMode ? `<div class="avatar" onclick="openAccountModal()" title="${esc(currentUser?.email || '')}">${avatarHtml()}</div>` : ''}
      </div>
    </header>
    <div id="pos-body" class="pos-body"></div>
  `;
  const body = document.getElementById('pos-body');
  if (tab.type === 'sessions') renderSessionsBody(body);
  else renderInvoiceBody(body, tab);
}

function renderInvoiceBody(body, tab) {
  const spMode = isSalespersonMode();
  const c = calcCart(tab), cust = getCust(tab.customerId);
  const activeItems = st.items.filter(i => i.status !== 'Inactive');
  const plObj = getPriceListObj(tab.priceListId);

  const rows = tab.items.map((l, i) => {
    const lb = c.lines[i];
    return `<tr class="b-row" onclick="openEditLine(${i})"><td style="width:46px;color:var(--muted)">${i+1}</td><td><div class="b-name">${esc(l.name)}</div><div class="b-sku">SKU: ${esc(l.sku||'-')} | HSN: ${esc(l.hsn||'-')} | GST ${l.taxRate}%</div>${l.discPct>0?`<div class="b-disc">Disc. ${l.discPct}%</div>`:''}</td><td class="tr-r" style="width:95px">${fmt(l.rate)}</td><td class="tr-c" style="width:85px" onclick="event.stopPropagation()"><div class="q-wrap"><button class="q-btn" onclick="stepLineQty(${i},-1)">-</button><span>${l.qty}</span><button class="q-btn" onclick="stepLineQty(${i},1)">+</button></div></td><td class="tr-r" style="width:95px">${fmt(lb.discAmt)}</td><td class="tr-r" style="width:110px;font-weight:500">${fmt(lb.amt)}<button class="del-x" onclick="event.stopPropagation();removeLine(${i})">&times;</button></td></tr>`;
  }).join('');

  body.innerHTML = `
    <div class="pos-left">
      <div class="pos-scroll">
        <table class="bill-tbl">
          <thead><tr><th style="width:46px">S.NO.</th><th>NAME</th><th class="tr-r" style="width:95px">RATE (₹)</th><th class="tr-c" style="width:85px">QTY.</th><th class="tr-r" style="width:95px">DISC. (₹)</th><th class="tr-r" style="width:110px">AMOUNT (₹)</th></tr></thead>
          <tbody>${rows}<tr class="scan-row"><td class="scan-sno">${tab.items.length+1}</td><td colspan="5" class="scan-rel"><input id="scan-inp" class="scan-inp" autocomplete="off" placeholder="${activeItems.length?'Type item name, SKU or scan barcode [F10]':'No items in inventory yet — click + Quick Item below or open Back Office -> Items'}"><div id="ac-pop" class="ac-pop"></div></td></tr></tbody>
        </table>
      </div>
      <div class="pos-footer">
        <button class="pf-btn" onclick="clearActiveCart()"><svg viewBox="0 0 24 24"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg><span>Clear <span class="k-tag">[F6]</span></span></button>
        <button class="pf-btn" onclick="holdActiveCart()"><svg viewBox="0 0 24 24"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg><span>Hold <span class="k-tag">[F7]</span></span></button>
        <button class="pf-btn" onclick="openHoldModal()"><span>Recall ${st.heldCarts.length?`(${st.heldCarts.length})`:''}</span></button>
        <button class="pf-btn" onclick="openSOModal()"><span>Load SO</span></button>
        <button class="pf-btn" onclick="openPartialReturnModal()"><span>Return</span></button>
        <button class="pf-btn" onclick="openItemModal()"><span>+ Quick Item</span></button>
        <button class="pf-btn" onclick="lockRegister()"><span>Lock PIN</span></button>
      </div>
    </div>

    <aside class="pos-right">
      ${cust.id==='c0'
        ? `<div class="dock-row" onclick="openCustPicker()"><svg viewBox="0 0 24 24"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg><span>Walk-in Customer <span class="k-tag">[F9]</span></span></div>`
        : `<div class="dock-cust"><div style="display:flex;justify-content:space-between"><span class="a-blue" onclick="openCustPicker()">${esc(cust.name)}</span><button style="color:var(--muted)" onclick="clearTabCustomer()">&times;</button></div><div style="font-size:11px;color:var(--muted);margin-top:2px">Due: <b style="color:var(--red)">${fmt(cust.receivables)}</b> • Credits: <b style="color:var(--green)">${fmt(cust.credits)}</b> • Pts: <b>${cust.loyalty||0}</b></div></div>`}
      <div class="dock-row" onclick="openPriceListPicker()"><svg viewBox="0 0 24 24"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/></svg><span>Price List: <b style="color:var(--blue)">${esc(plObj.name)}</b> <span class="k-tag">[Alt+Shift+L]</span></span></div>
${!isSalespersonMode() ? `
      <div class="dock-row" onclick="openDeliveryPicker()"><svg viewBox="0 0 24 24"><rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/></svg><span>Delivery ${tab.deliveryMode?`<b style="color:var(--blue)">(${esc(tab.deliveryMode)})</b>`:''}<span class="k-tag">[Alt+Shift+D]</span></span></div>
      <div class="dock-row" onclick="openSalespersonPicker()"><svg viewBox="0 0 24 24"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg><span>Salesperson ${tab.salesperson?`<b>(${esc(tab.salesperson)})</b>`:''}<span class="k-tag">[Shift+F10]</span></span></div>
      ` : `
      <div class="dock-row" style="cursor:default"><svg viewBox="0 0 24 24"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg><span>Salesperson: <b>${esc(activeSalesperson?.name || '')}</b></span></div>
      `}

      <div class="sum-area">
        <div class="sum-title">
          <span>Sales Summary</span>
          <div style="display:flex;gap:8px;align-items:center">
            <label style="font-size:11px;font-weight:500;color:var(--muted);display:flex;align-items:center;gap:3px;cursor:pointer" title="Toggle Tax-Inclusive Pricing"><input type="checkbox" ${tab.taxInclusive?'checked':''} onchange="toggleTaxInclusive(this.checked)"> Tax Incl.</label>
            <button class="a-blue" style="font-size:11.5px" onclick="openBillDiscModal()">${tab.billDiscPct>0?tab.billDiscPct+'% Disc':'+ Disc'}</button>
          </div>
        </div>
        <div class="sum-line"><span>Taxable Sub Total</span><strong>${fmt(c.subTotal)}</strong></div>
        <div class="sum-sub">(Item discount: -${fmt(c.itemDiscSum)})</div>
        ${c.billDisc>0?`<div class="sum-line"><span>Bill Discount (${tab.billDiscPct}%)</span><strong style="color:var(--green)">-${fmt(c.billDisc)}</strong></div>`:''}
        <div class="sum-line" style="cursor:pointer" onclick="openTaxDetails()"><span>GST <span style="font-size:10.5px;color:var(--blue)">(${c.interState?'IGST':'CGST+SGST'})</span></span><strong>${fmt(c.taxSum)}</strong></div>
        ${cust.id!=='c0'&&(cust.credits>0||cust.loyalty>0)?`<div class="sum-line"><span>Credits / Points</span><button class="a-blue" style="font-size:11px" onclick="openRedeemModal()">Redeem (${fmt(c.creditUsed + c.loyaltyUsed)})</button></div>`:''}
        <div class="sum-line"><label style="display:flex;align-items:center;gap:5px;cursor:pointer"><input type="checkbox" ${tab.autoRound?'checked':''} onchange="toggleAutoRound(this.checked)"> Round Off</label><strong>${fmt(c.roundOff)}</strong></div>
        <div class="sum-tot"><div><span class="sum-tot-l">Total</span><span class="sum-tot-c">(${c.itemCount} items, ${c.qtySum} qty)</span></div><div class="sum-tot-v">${fmt(c.total)}</div></div>
      </div>

      <div class="pay-box">
        <button class="cash-btn" onclick="openPaymentModal('Cash')">Cash [Alt+1]</button>
        <div class="pay-3x2">
          <button class="pay-opt" onclick="openPaymentModal('Card')">Card [Alt+2]</button>
          <button class="pay-opt" onclick="openPaymentModal('UPI')">UPI [Alt+3]</button>
          <button class="pay-opt" onclick="openPartialDueModal()">Partial / Due</button>
          <button class="pay-opt" onclick="openPaymentModal('Credit Sale')">Full Credit</button>
          <button class="pay-opt" onclick="openPaymentModal('Paytm')">Paytm</button>
          <button class="pay-opt" onclick="openMorePayModal()">Split [F12]</button>
        </div>
      </div>
    </aside>`;
  bindScanBar();
}

function bindScanBar() {
  const inp = document.getElementById('scan-inp'), pop = document.getElementById('ac-pop');
  if (!inp || !pop) return;
  const activeItems = st.items.filter(i => i.status !== 'Inactive');
  inp.addEventListener('input', () => {
    const q = inp.value.trim().toLowerCase();
    if (!q) { pop.classList.remove('open'); acMatches = []; return; }
    acMatches = activeItems.filter(x =>
      x.name.toLowerCase().includes(q) ||
      (x.sku && x.sku.toLowerCase().includes(q)) ||
      (x.barcode && x.barcode.toLowerCase().includes(q))
    ).slice(0, 8);
    acIdx = 0; drawAcPop(pop);
  });
  inp.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' && acMatches.length) { e.preventDefault(); acIdx = (acIdx + 1) % acMatches.length; drawAcPop(pop); }
    else if (e.key === 'ArrowUp' && acMatches.length) { e.preventDefault(); acIdx = (acIdx - 1 + acMatches.length) % acMatches.length; drawAcPop(pop); }
    else if (e.key === 'Enter') {
      e.preventDefault(); const q = inp.value.trim();
      const exact = activeItems.find(x => (x.barcode && x.barcode === q) || (x.sku && x.sku.toLowerCase() === q.toLowerCase()));
      if (exact) { addCartItem(exact.id); return; }
      if (acMatches.length) { addCartItem(acMatches[acIdx].id); return; }
      if (q) toast(`Item "${q}" not found`, 'warn');
    } else if (e.key === 'Escape') pop.classList.remove('open');
  });
}
function drawAcPop(pop) {
  if (!acMatches.length) { pop.classList.remove('open'); return; }
  pop.innerHTML = acMatches.map((it, idx) => `<div class="ac-row ${idx===acIdx?'sel':''}" onmousedown="addCartItem('${it.id}')"><div><div style="font-weight:600">${esc(it.name)}</div><div style="font-size:11px;color:var(--muted)">SKU: ${esc(it.sku||'-')} • Stock: ${it.stock} ${esc(it.unit||'PCS')}</div></div><div style="font-weight:700;color:var(--blue)">${fmt(it.sellingRate)}</div></div>`).join('');
  pop.classList.add('open');
}

function focusScan() { if (!modalOpen && st.shell === 'pos' && activePosTab().type === 'invoice') setTimeout(() => document.getElementById('scan-inp')?.focus(), 20); }

function addCartItem(itemId, qty = 1) {
  const it = getItem(itemId); if (!it) return;
  let tab = activePosTab(); if (tab.type !== 'invoice') { addPosTab(); tab = activePosTab(); }
  const ex = tab.items.find(l => l.itemId === it.id);
  const currentQtyInCart = ex ? Number(ex.qty) : 0;
  const nextQty = +(currentQtyInCart + qty).toFixed(3);

  if (it.stock <= 0 || nextQty > it.stock) {
    if (!st.store.allowNegativeStock) {
      toast(`Out of stock: ${it.name} (Available: ${it.stock} ${it.unit||'PCS'})`, 'err');
      return;
    } else {
      toast(`Warning: ${it.name} stock will go negative (${(it.stock - nextQty).toFixed(2)})`, 'warn');
    }
  } else if ((it.stock - nextQty) <= it.reorder) {
    toast(`Low stock alert: ${it.name} (${(it.stock - nextQty).toFixed(2)} left)`, 'warn');
  }

  const rate = applyPriceRule(it.sellingRate, tab.priceListId);
  if (ex) ex.qty = nextQty;
  else tab.items.push({ itemId: it.id, name: it.name, sku: it.sku, hsn: it.hsn || '', unit: it.unit || 'PCS', taxRate: it.taxRate, qty: nextQty, rate, discPct: it.discPct || 0 });
  render(); focusScan();
}

function stepLineQty(idx, delta) {
  const tab = activePosTab();
  const line = tab.items[idx];
  const next = +(Number(line.qty) + delta).toFixed(3);
  if (next <= 0) { tab.items.splice(idx, 1); render(); return; }
  const it = getItem(line.itemId);
  if (delta > 0 && it && next > it.stock && !st.store.allowNegativeStock) {
    toast(`Only ${it.stock} ${it.unit||'PCS'} available in stock`, 'err');
    return;
  }
  line.qty = next;
  render();
}
function removeLine(idx) { activePosTab().items.splice(idx, 1); render(); focusScan(); }
function clearActiveCart() { const tab = activePosTab(); tab.items = []; tab.billDiscPct = 0; tab.redeemPoints = 0; tab.useCredits = 0; tab.notes = ''; toast('Cart cleared', 'warn'); render(); focusScan(); }
function clearTabCustomer() { const tab = activePosTab(); tab.customerId = 'c0'; tab.shipTo = ''; tab.redeemPoints = 0; tab.useCredits = 0; render(); }
function toggleAutoRound(chk) { activePosTab().autoRound = chk; render(); }
function toggleTaxInclusive(chk) { activePosTab().taxInclusive = chk; render(); }

function holdActiveCart() {
  const tab = activePosTab(); if (!tab.items.length) return toast('Cart empty', 'warn');
  st.heldCarts.unshift({ id: genDocId('HOLD-'), time: new Date().toLocaleTimeString(), customer: getCust(tab.customerId).name, total: calcCart(tab).total, snap: JSON.parse(JSON.stringify(tab)) });
  tab.items = []; tab.billDiscPct = 0; tab.redeemPoints = 0; tab.useCredits = 0;
  toast('Cart held', 'ok'); render(); focusScan();
}

/* ==================== PARTIAL / DUE PAYMENT FLOW ==================== */
function openPartialDueModal() {
  if (!openSession()) { toast('Open a Register Session first', 'err'); goPosSessions(); return; }
  const tab = activePosTab(); if (!tab.items.length) return toast('Cart is empty', 'warn');
  const c = calcCart(tab), cust = getCust(tab.customerId);
  if (cust.id === 'c0') {
    toast('Select a Customer [F9] to track due balance later', 'warn');
    openCustPicker();
    return;
  }
  const defPaid = +(c.total * 0.6).toFixed(2);
  openModal(`Partial Payment & Due — ${cust.name}`, `
    <div class="s-row" style="font-size:15px;font-weight:700"><span>Total Bill Amount</span><span style="color:var(--blue)">${fmt(c.total)}</span></div>
    <div class="fg-2">
      <div class="fg"><label>Paid Now (₹)</label><input id="pd-paid" type="number" min="0" max="${c.total}" step="0.01" value="${defPaid}" oninput="updatePartialDueCalc(${c.total})"></div>
      <div class="fg"><label>Payment Mode for Paid Now</label><select id="pd-mode"><option>Cash</option><option>UPI</option><option>Card</option><option>Bank Transfer</option></select></div>
    </div>
    <div class="s-row" style="background:var(--bg-sub);padding:10px;border-radius:5px;font-weight:700"><span>Due Balance (Pay Later)</span><span id="pd-due" style="color:var(--red)">${fmt(+(c.total - defPaid).toFixed(2))}</span></div>
    <div class="fg"><label>Due Date / Note (Optional)</label><input id="pd-note" placeholder="e.g. Will pay balance in 7 days"></div>
  `, `<button class="btn-line" onclick="closeModal()">Cancel</button><button class="btn-blue" onclick="submitPartialDueSale(${c.total})">Save Bill &amp; Track Due</button>`);
  setTimeout(() => { const el = document.getElementById('pd-paid'); if (el) { el.focus(); el.select(); } }, 30);
}

function updatePartialDueCalc(total) {
  const paid = Math.max(0, parseFloat(document.getElementById('pd-paid')?.value) || 0);
  const due = +(total - paid).toFixed(2);
  const el = document.getElementById('pd-due');
  if (!el) return;
  if (due < 0) {
    el.style.color = 'var(--amber)';
    el.textContent = `Overpaid by ${fmt(Math.abs(due))}`;
  } else {
    el.style.color = 'var(--red)';
    el.textContent = fmt(due);
  }
}

function submitPartialDueSale(total) {
  const paidNow = parseFloat(document.getElementById('pd-paid')?.value);
  if (!Number.isFinite(paidNow) || paidNow < 0 || paidNow > total + 0.005) {
    return toast(`Paid Now must be between ₹0.00 and ${fmt(total)}`, 'err');
  }
  const actualPaid = +Math.min(total, paidNow).toFixed(2);
  const dueAmt = +(total - actualPaid).toFixed(2);
  const mode = document.getElementById('pd-mode').value;
  const note = document.getElementById('pd-note').value.trim();

  if (dueAmt <= 0.005) {
    finalizeSale([{ mode, amount: total, tendered: total, change: 0, ref: note || mode }], 'Paid');
    return;
  }

  const tab = activePosTab(), cust = getCust(tab.customerId), c = calcCart(tab);
  const id = genDocId(st.store.prefix || 'INV-');
  const dirtyHints = [];

  tab.items.forEach(l => {
    const it = getItem(l.itemId);
    if (it) {
      it.stock = +(it.stock - l.qty).toFixed(2);
      if (!st.store.allowNegativeStock && it.stock < 0) it.stock = 0;
      if (window.fbBridge?.adjustStockAtomic && currentUser?.uid) {
        window.fbBridge.adjustStockAtomic(currentUser.uid, it.id, -Number(l.qty));
      } else {
        dirtyHints.push(['items', it.id]);
      }
    }
  });

  cust.receivables = +(Number(cust.receivables || 0) + dueAmt).toFixed(2);
  if (st.store.loyaltyEarnPct > 0 && actualPaid > 0) {
    cust.loyalty = (cust.loyalty || 0) + Math.floor(actualPaid * (st.store.loyaltyEarnPct / 100));
  }
  dirtyHints.push(['customers', cust.id]);

  const payments = [];
  if (actualPaid > 0) payments.push({ mode, amount: actualPaid, tendered: actualPaid, change: 0, ref: note || 'Partial Paid' });
  payments.push({ mode: 'Due Balance', amount: dueAmt, ref: note || 'Pay Later' });

  st.invoices.unshift({
    id, sessionId: openSession().id, date: todayStr(), dateISO: todayISO(),
    customerId: cust.id, customerName: cust.name, customerGstin: cust.gstin || '',
    customerState: cust.state || st.store.state,
    salesperson: tab.salesperson || st.store.cashier,
    status: actualPaid > 0 ? 'Partially Paid' : 'Credit',
    paidAmount: actualPaid,
    balanceDue: dueAmt,
    dueNote: note,
    items: JSON.parse(JSON.stringify(tab.items)),
    summary: c,
    payments
  });
  dirtyHints.push(['invoices', id]);

  tab.items = []; tab.billDiscPct = 0; tab.redeemPoints = 0; tab.useCredits = 0; tab.customerId = 'c0';
  closeModal();
  render(dirtyHints);
  toast(`Saved ${id}: Paid ${fmt(actualPaid)}, Due ${fmt(dueAmt)}`, 'warn');
  openReceiptModal(id);
}

/* ==================== VALIDATED LINE EDIT, PAYMENTS, RETURNS & VOID ==================== */
function openEditLine(idx) {
  const l = activePosTab().items[idx];
  openModal('Edit Line Item', `
    <div class="fg-2">
      <div class="fg"><label>Quantity (> 0)</label><input id="el-q" type="number" min="0.001" step="any" value="${l.qty}"></div>
      <div class="fg"><label>Rate (₹)</label><input id="el-r" type="number" min="0" step="0.01" value="${l.rate}"></div>
      <div class="fg"><label>Discount % (0 - 100)</label><input id="el-d" type="number" min="0" max="100" step="0.1" value="${l.discPct}"></div>
      <div class="fg"><label>GST % (Custom allowed)</label><input id="el-t" type="number" min="0" max="100" step="0.1" value="${l.taxRate}"></div>
    </div>
  `, `<button class="btn-red" style="margin-right:auto" onclick="removeLine(${idx});closeModal()">Remove</button><button class="btn-line" onclick="closeModal()">Cancel</button><button class="btn-blue" onclick="saveEditLine(${idx})">Save</button>`);
}

function saveEditLine(idx) {
  const q = parseFloat(document.getElementById('el-q').value);
  const r = parseFloat(document.getElementById('el-r').value);
  const d = parseFloat(document.getElementById('el-d').value);
  const t = parseFloat(document.getElementById('el-t').value);

  if (!Number.isFinite(q) || q <= 0) return toast('Quantity must be greater than 0', 'err');
  if (!Number.isFinite(r) || r < 0) return toast('Rate cannot be negative', 'err');
  if (!Number.isFinite(d) || d < 0 || d > 100) return toast('Discount % must be between 0 and 100', 'err');
  if (!Number.isFinite(t) || t < 0 || t > 100) return toast('GST % must be between 0 and 100', 'err');

  const line = activePosTab().items[idx];
  const it = getItem(line.itemId);
  if (it && q > it.stock && !st.store.allowNegativeStock) {
    return toast(`Insufficient stock (Available: ${it.stock})`, 'err');
  }
  line.qty = q; line.rate = r; line.discPct = d; line.taxRate = t;
  closeModal(); render();
}

function openPaymentModal(mode) {
  if (!openSession()) { toast('Open a Register Session first', 'err'); goPosSessions(); return; }
  const tab = activePosTab(); if (!tab.items.length) return toast('Cart is empty', 'warn');
  const c = calcCart(tab), cust = getCust(tab.customerId);
  if (mode === 'Credit Sale' && cust.id === 'c0') {
    toast('Select a Customer [F9] before making a Credit Sale', 'warn');
    openCustPicker(); return;
  }

  if (mode === 'Cash') {
    openModal('Cash Payment', `
      <div class="s-row" style="font-size:16px;font-weight:700"><span>Net Payable</span><span style="color:var(--blue)">${fmt(c.total)}</span></div>
      <div class="fg"><label>Cash Tendered by Customer (₹)</label><input id="cash-tend" type="number" step="0.01" value="${c.total}" oninput="updateCashChange(${c.total})"></div>
      <div class="s-row" style="font-size:15px;font-weight:700;background:var(--bg-sub);padding:10px;border-radius:5px"><span>Change Due to Return</span><span id="cash-chg" style="color:var(--green)">₹0.00</span></div>
    `, `<button class="btn-line" onclick="closeModal()">Cancel</button><button class="btn-blue" onclick="submitCashSale(${c.total})">Complete &amp; Print</button>`);
    setTimeout(() => { const el = document.getElementById('cash-tend'); if (el) { el.focus(); el.select(); } }, 30);
    return;
  }

  openModal(`${mode} Payment`, `
    <div class="s-row" style="font-size:16px;font-weight:700"><span>Net Payable</span><span style="color:var(--blue)">${fmt(c.total)}</span></div>
    <div class="fg"><label>${mode === 'Credit Sale' ? 'Due Note / Terms' : 'Transaction Reference / UTR'}</label><input id="pay-ref" placeholder="${mode === 'Credit Sale' ? 'e.g. Pay within 15 days' : 'Optional UTR / Ref #'}"></div>
  `, `<button class="btn-line" onclick="closeModal()">Cancel</button><button class="btn-blue" onclick="finalizeSale([{mode:'${mode}',amount:${c.total},tendered:${c.total},change:0,ref:document.getElementById('pay-ref').value||'${mode}'}],'${mode==='Credit Sale'?'Credit':'Paid'}')">Complete &amp; Print</button>`);
}

function updateCashChange(payable) {
  const tend = parseFloat(document.getElementById('cash-tend')?.value) || 0;
  const chg = +(tend - payable).toFixed(2);
  const el = document.getElementById('cash-chg');
  if (!el) return;
  if (chg < 0) {
    el.style.color = 'var(--red)';
    el.textContent = `Short by ${fmt(Math.abs(chg))}`;
  } else {
    el.style.color = 'var(--green)';
    el.textContent = fmt(chg);
  }
}

function submitCashSale(payable) {
  const tend = parseFloat(document.getElementById('cash-tend')?.value);
  if (!Number.isFinite(tend) || tend < payable - 0.005) {
    return toast(`Cash tendered (${fmt(tend || 0)}) is less than payable (${fmt(payable)})`, 'err');
  }
  const change = +(tend - payable).toFixed(2);
  finalizeSale([{ mode: 'Cash', amount: payable, tendered: +tend.toFixed(2), change, ref: change > 0 ? `Tendered ${fmt(tend)}, Change ${fmt(change)}` : 'Exact Cash' }], 'Paid');
}

function openMorePayModal() {
  if (!openSession()) { toast('Open a Register Session first', 'err'); goPosSessions(); return; }
  const tab = activePosTab(); if (!tab.items.length) return toast('Cart is empty', 'warn');
  const tot = calcCart(tab).total;
  const half = +(tot / 2).toFixed(2);
  openModal('Split Payment', `
    <div class="s-row" style="font-weight:700"><span>Invoice Total</span><span style="color:var(--blue)">${fmt(tot)}</span></div>
    <div class="fg-2">
      <div class="fg"><label>Cash Amount (₹)</label><input id="sp-cash" type="number" min="0" step="0.01" value="${half}" oninput="updateSplitCheck(${tot})"></div>
      <div class="fg"><label>UPI Amount (₹)</label><input id="sp-upi" type="number" min="0" step="0.01" value="${(tot - half).toFixed(2)}" oninput="updateSplitCheck(${tot})"></div>
      <div class="fg"><label>Card Amount (₹)</label><input id="sp-card" type="number" min="0" step="0.01" value="0" oninput="updateSplitCheck(${tot})"></div>
      <div class="fg"><label>UPI / Card Ref</label><input id="sp-ref" placeholder="Optional UTR"></div>
    </div>
    <div id="sp-status" class="s-row" style="background:var(--bg-sub);padding:8px 10px;border-radius:4px;font-weight:600"><span>Allocated: ${fmt(tot)}</span><span style="color:var(--green)">Exact Match</span></div>
  `, `<button class="btn-line" onclick="closeModal()">Cancel</button><button class="btn-blue" onclick="submitSplitSale(${tot})">Complete Split Sale</button>`);
}

function updateSplitCheck(tot) {
  const c1 = parseFloat(document.getElementById('sp-cash')?.value) || 0;
  const c2 = parseFloat(document.getElementById('sp-upi')?.value) || 0;
  const c3 = parseFloat(document.getElementById('sp-card')?.value) || 0;
  const sum = +(c1 + c2 + c3).toFixed(2);
  const diff = +(tot - sum).toFixed(2);
  const el = document.getElementById('sp-status');
  if (!el) return;
  if (Math.abs(diff) <= 0.01 && sum > 0) {
    el.innerHTML = `<span>Allocated: ${fmt(sum)}</span><span style="color:var(--green)">Exact Match</span>`;
  } else {
    el.innerHTML = `<span>Allocated: ${fmt(sum)}</span><span style="color:var(--red)">Difference: ${fmt(diff)}</span>`;
  }
}

function submitSplitSale(tot) {
  const c1 = parseFloat(document.getElementById('sp-cash')?.value) || 0;
  const c2 = parseFloat(document.getElementById('sp-upi')?.value) || 0;
  const c3 = parseFloat(document.getElementById('sp-card')?.value) || 0;
  const ref = document.getElementById('sp-ref')?.value.trim() || 'Split';
  if (c1 < 0 || c2 < 0 || c3 < 0) return toast('Split amounts cannot be negative', 'err');
  const sum = +(c1 + c2 + c3).toFixed(2);
  if (tot > 0 && sum <= 0) return toast('Enter a positive payment amount', 'err');
  if (Math.abs(sum - tot) > 0.01) return toast(`Split total (${fmt(sum)}) must equal invoice total (${fmt(tot)})`, 'err');

  const payments = [];
  if (c1 > 0) payments.push({ mode: 'Cash', amount: +c1.toFixed(2), tendered: +c1.toFixed(2), change: 0, ref: 'Split' });
  if (c2 > 0) payments.push({ mode: 'UPI', amount: +c2.toFixed(2), ref });
  if (c3 > 0) payments.push({ mode: 'Card', amount: +c3.toFixed(2), ref });
  finalizeSale(payments, 'Paid');
}

function finalizeSale(payments, status) {
  const tab = activePosTab(), cust = getCust(tab.customerId), c = calcCart(tab);
  const id = genDocId(st.store.prefix || 'INV-');
  const dirtyHints = [];

  tab.items.forEach(l => {
    const it = getItem(l.itemId);
    if (it) {
      it.stock = +(it.stock - l.qty).toFixed(2);
      if (!st.store.allowNegativeStock && it.stock < 0) it.stock = 0;
      if (window.fbBridge?.adjustStockAtomic && currentUser?.uid) {
        window.fbBridge.adjustStockAtomic(currentUser.uid, it.id, -Number(l.qty));
      } else {
        dirtyHints.push(['items', it.id]);
      }
    }
  });

  if (cust.id !== 'c0') {
    if (c.creditUsed > 0) cust.credits = Math.max(0, +(cust.credits - c.creditUsed).toFixed(2));
    if (c.loyaltyUsed > 0) cust.loyalty = Math.max(0, +(cust.loyalty - c.loyaltyUsed).toFixed(2));
    if (status === 'Credit') {
      cust.receivables = +(cust.receivables + c.total).toFixed(2);
    } else if (st.store.loyaltyEarnPct > 0) {
      cust.loyalty = (cust.loyalty || 0) + Math.floor(c.total * (st.store.loyaltyEarnPct / 100));
    }
    dirtyHints.push(['customers', cust.id]);
  }

  const paidAmt = status === 'Credit' ? 0 : c.total;
  const balanceDue = status === 'Credit' ? c.total : 0;

  st.invoices.unshift({
    id, sessionId: openSession().id, date: todayStr(), dateISO: todayISO(),
    customerId: cust.id, customerName: cust.name, customerGstin: cust.gstin || '',
    customerState: cust.state || st.store.state,
    salesperson: tab.salesperson || st.store.cashier,
    status, paidAmount: paidAmt, balanceDue,
    items: JSON.parse(JSON.stringify(tab.items)),
    summary: c, payments
  });
  dirtyHints.push(['invoices', id]);

  tab.items = []; tab.billDiscPct = 0; tab.redeemPoints = 0; tab.useCredits = 0; tab.customerId = 'c0';
  closeModal();
  render(dirtyHints);
  openReceiptModal(id);
}

function openPartialReturnModal(presetInvId = null) {
  const eligible = st.invoices.filter(i => i.status !== 'Void' && i.status !== 'Returned');
  if (!eligible.length) return toast('No eligible invoices to return', 'warn');
  const inv = presetInvId ? (eligible.find(i => i.id === presetInvId) || eligible[0]) : eligible[0];

  openModal('Sales Return (Partial or Full)', `
    <div class="fg"><label>Select Invoice</label><select onchange="openPartialReturnModal(this.value)">${eligible.map(i=>`<option value="${i.id}" ${i.id===inv.id?'selected':''}>${i.id} — ${esc(i.customerName)} (${fmt(i.summary.total)} • ${i.status})</option>`).join('')}</select></div>
    <table class="o-tbl" style="border:1px solid var(--border)">
      <thead><tr><th>Item</th><th class="tr-r">Sold</th><th class="tr-r">Already Ret.</th><th class="tr-r">Return Qty</th></tr></thead>
      <tbody>
        ${inv.items.map((l, idx) => {
          const prevRet = Number(l.returnedQty || 0);
          const rem = Math.max(0, +(l.qty - prevRet).toFixed(3));
          return `<tr><td>${esc(l.name)}</td><td class="tr-r">${l.qty}</td><td class="tr-r">${prevRet}</td><td class="tr-r"><input id="ret-q-${idx}" type="number" min="0" max="${rem}" step="any" value="${rem}" style="width:75px;text-align:right"></td></tr>`;
        }).join('')}
      </tbody>
    </table>
    <div class="fg"><label>Refund Settlement</label><select id="ret-mode"><option value="Cash">Cash Refund (Deducts from Register Drawer)</option><option value="Credit Note">Issue Store Credit Note</option></select></div>
  `, `<button class="btn-line" onclick="closeModal()">Cancel</button><button class="btn-red" onclick="processSalesReturn('${inv.id}')">Confirm Return</button>`, true);
}

function processSalesReturn(invId) {
  const inv = st.invoices.find(i => i.id === invId);
  if (!inv) return;
  const dirtyHints = [['invoices', inv.id]];
  const retLines = [];
  let refundAmt = 0;

  inv.items.forEach((l, idx) => {
    const prevRet = Number(l.returnedQty || 0);
    const maxRem = Math.max(0, +(l.qty - prevRet).toFixed(3));
    const rq = Math.min(maxRem, Math.max(0, parseFloat(document.getElementById(`ret-q-${idx}`)?.value) || 0));
    if (rq > 0) {
      l.returnedQty = +(prevRet + rq).toFixed(3);
      const it = getItem(l.itemId);
      if (it) {
        it.stock = +(it.stock + rq).toFixed(2);
        if (window.fbBridge?.adjustStockAtomic && currentUser?.uid) window.fbBridge.adjustStockAtomic(currentUser.uid, it.id, Number(rq));
        else dirtyHints.push(['items', it.id]);
      }
      const unitEff = (l.rate * (1 - (l.discPct || 0) / 100)) * (1 + (l.taxRate || 0) / 100);
      const lineRefund = +(rq * unitEff).toFixed(2);
      refundAmt += lineRefund;
      retLines.push({ itemId: l.itemId, name: l.name, qty: rq, amount: lineRefund });
    }
  });

  if (!retLines.length) return toast('Enter return quantity greater than 0', 'err');
  refundAmt = Math.min(inv.summary.total, +refundAmt.toFixed(2));
  const mode = document.getElementById('ret-mode').value;
  const allReturned = inv.items.every(l => (l.returnedQty || 0) >= l.qty - 0.001);
  inv.status = allReturned ? 'Returned' : 'Partially Returned';

  const cust = getCust(inv.customerId);
  if (inv.balanceDue > 0 && cust.id !== 'c0') {
    const dueReduce = Math.min(inv.balanceDue, refundAmt);
    inv.balanceDue = +(inv.balanceDue - dueReduce).toFixed(2);
    cust.receivables = Math.max(0, +(cust.receivables - dueReduce).toFixed(2));
    dirtyHints.push(['customers', cust.id]);
  }

  if (mode === 'Credit Note') {
    const cnId = genDocId('CN-');
    st.creditNotes.unshift({ id: cnId, date: todayStr(), customerId: cust.id, customer: cust.name, invoice: inv.id, amount: refundAmt, balance: refundAmt, status: 'Open' });
    if (cust.id !== 'c0') { cust.credits = +(cust.credits + refundAmt).toFixed(2); dirtyHints.push(['customers', cust.id]); }
    dirtyHints.push(['creditNotes', cnId]);
  } else if (openSession()) {
    const ses = openSession();
    ses.cashRefunds = +(ses.cashRefunds + refundAmt).toFixed(2);
    ses.activities.unshift({ time: new Date().toLocaleTimeString(), type: 'Cash Refund', reason: `Return for ${inv.id}`, amount: refundAmt });
    dirtyHints.push(['sessions', ses.id]);
  }

  const srId = genDocId('SR-');
  st.returns.unshift({ id: srId, invId: inv.id, date: todayStr(), dateISO: todayISO(), customer: inv.customerName, mode, amount: refundAmt, items: retLines });
  dirtyHints.push(['returns', srId]);

  closeModal();
  render(dirtyHints);
  toast(`Return ${srId} processed (${fmt(refundAmt)})`, 'ok');
}

function voidInvoice(invId) {
  const inv = st.invoices.find(i => i.id === invId);
  if (!inv || inv.status === 'Void') return;
  if (!confirm(`Void invoice ${inv.id}? This restores stock and reverses balances.`)) return;
  const dirtyHints = [['invoices', inv.id]];

  inv.items.forEach(l => {
    const unreturned = Math.max(0, l.qty - (l.returnedQty || 0));
    const it = getItem(l.itemId);
    if (it && unreturned > 0) { it.stock = +(it.stock + unreturned).toFixed(2); dirtyHints.push(['items', it.id]); }
  });

  const cust = getCust(inv.customerId);
  if (inv.balanceDue > 0 && cust.id !== 'c0') {
    cust.receivables = Math.max(0, +(cust.receivables - inv.balanceDue).toFixed(2));
    dirtyHints.push(['customers', cust.id]);
  }
  inv.balanceDue = 0;
  inv.status = 'Void';
  closeModal();
  render(dirtyHints);
  toast(`Invoice ${inv.id} voided`, 'warn');
}

function openReceiptModal(invId) {
  const inv = st.invoices.find(i => i.id === invId); if (!inv) return;
  const s = inv.summary || {};
  const paper = st.store.receiptPaper || '80mm';
  const cls = paper === 'a4' ? 'receipt a4' : paper === '58mm' ? 'receipt p58' : 'receipt';
  const totalDisc = +((s.itemDiscSum || 0) + (s.billDisc || 0)).toFixed(2);

  openModal(`Tax Invoice — ${inv.id}`, `
    <div id="print-area" class="${cls}">
      <div style="text-align:center;font-weight:800;font-size:${paper==='a4'?'18px':'13px'}">${esc(st.store.name || 'Retail POS')}</div>
      ${st.store.address?`<div style="text-align:center;font-size:11px">${esc(st.store.address)}</div>`:''}
      ${st.store.phone?`<div style="text-align:center;font-size:11px">Ph: ${esc(st.store.phone)}</div>`:''}
      ${st.store.gstin?`<div style="text-align:center;font-size:11px;font-weight:700">GSTIN: ${esc(st.store.gstin)}</div>`:''}
      <div style="text-align:center;font-size:10.5px;margin-top:2px">TAX INVOICE (${paper.toUpperCase()})</div>
      <div class="r-hr"></div>
      <div class="r-row"><span><b>${inv.id}</b></span><span>${inv.date}</span></div>
      <div class="r-row"><span>Customer: ${esc(inv.customerName)}</span><span>Status: ${inv.status}</span></div>
      ${inv.customerGstin?`<div>Cust GSTIN: ${esc(inv.customerGstin)}</div>`:''}
      <div class="r-hr"></div>
      ${inv.items.map(l => {
        const net = l.qty * l.rate * (1 - (l.discPct || 0) / 100);
        return `<div style="margin-bottom:3px"><div class="r-row"><span>${esc(l.name)}</span><span>${fmt(net)}</span></div><div style="font-size:10.5px;color:#444">${l.qty} ${esc(l.unit||'PCS')} x ${fmt(l.rate)}${l.discPct>0?` (-${l.discPct}%)`:''} • GST ${l.taxRate}%</div></div>`;
      }).join('')}
      <div class="r-hr"></div>
      <div class="r-row"><span>Taxable Value</span><span>${fmt(s.subTotal)}</span></div>
      ${totalDisc > 0 ? `<div class="r-row"><span>Total Discount</span><span>-${fmt(totalDisc)}</span></div>` : ''}
      ${s.interState
        ? `<div class="r-row"><span>IGST</span><span>${fmt(s.igst)}</span></div>`
        : `<div class="r-row"><span>CGST</span><span>${fmt(s.cgst)}</span></div><div class="r-row"><span>SGST</span><span>${fmt(s.sgst)}</span></div>`}
      ${s.creditUsed > 0 ? `<div class="r-row"><span>Store Credit Applied</span><span>-${fmt(s.creditUsed)}</span></div>` : ''}
      ${s.loyaltyUsed > 0 ? `<div class="r-row"><span>Loyalty Points</span><span>-${fmt(s.loyaltyUsed)}</span></div>` : ''}
      <div class="r-row"><span>Round Off</span><span>${fmt(s.roundOff)}</span></div>
      <div class="r-hr"></div>
      <div class="r-row" style="font-weight:800;font-size:14px"><span>GRAND TOTAL</span><span>${fmt(s.total)}</span></div>
      <div class="r-hr"></div>
      ${(inv.payments || []).map(p => `<div class="r-row"><span>${esc(p.mode)}</span><span>${fmt(p.amount)}</span></div>${p.change > 0 ? `<div class="r-row" style="font-size:11px"><span>Tendered: ${fmt(p.tendered)}</span><span>Change: ${fmt(p.change)}</span></div>` : ''}`).join('')}
      ${(inv.balanceDue || 0) > 0 ? `<div class="r-row" style="font-weight:700;color:#b91c1c;margin-top:4px"><span>DUE BALANCE</span><span>${fmt(inv.balanceDue)}</span></div>` : ''}
      ${st.store.footer?`<div class="r-hr"></div><div style="text-align:center;font-size:11px">${esc(st.store.footer)}</div>`:''}
    </div>
  `, `<button class="btn-blue" onclick="printReceiptArea()">Print Invoice</button>${inv.status!=='Void'?`<button class="btn-red" onclick="voidInvoice('${inv.id}')">Void Invoice</button>`:''}<button class="btn-line" onclick="closeModal()">Done</button>`, paper === 'a4');
}

function printReceiptArea() {
  if (window.posAPI?.silentPrint) {
    window.posAPI.silentPrint().then(res => { if (!res?.ok) window.print(); });
  } else {
    window.print();
  }
}

function openCustPicker() {
  openModal('Select Customer [F9]', `<div style="display:flex;flex-direction:column;gap:6px;max-height:290px;overflow-y:auto">${st.customers.map(c=>`<div style="padding:8px;border:1px solid var(--border);border-radius:4px;cursor:pointer;display:flex;justify-content:space-between" onclick="activePosTab().customerId='${c.id}';activePosTab().redeemPoints=0;activePosTab().useCredits=0;closeModal();render()"><div><b style="color:var(--blue)">${esc(c.name)}</b><div style="font-size:11px;color:var(--muted)">${esc(c.phone||'')} • Credits: ${fmt(c.credits)} • Pts: ${c.loyalty||0}</div></div><span>Due: ${fmtRs(c.receivables)}</span></div>`).join('')}</div>`, `<button class="btn-blue" onclick="openCustModal(null,true)">+ New Customer</button><button class="btn-line" onclick="closeModal()">Close</button>`);
}
function openPriceListPicker() { if (isSalespersonMode()) return toast("Restricted in Salesperson mode", "warn");
  openModal('Select Price List', (st.priceLists || []).map(p=>`<button class="btn-line" style="justify-content:space-between" onclick="applyPriceListToPos('${p.id}')"><span>${esc(p.name)}</span><span>${p.pct?`${p.mode==='discount'?'-':'+'}${p.pct}%`:'Base'}</span></button>`).join(''), `<button class="btn-line" onclick="closeModal()">Close</button>`);
}
function applyPriceListToPos(plId) {
  st.shell = 'pos'; const tab = activePosTab();
  if (tab.type === 'invoice') {
    tab.priceListId = plId;
    tab.items.forEach(l => { const it = getItem(l.itemId); if (it) l.rate = applyPriceRule(it.sellingRate, plId); });
  }
  closeModal(); render();
}
function openDeliveryPicker() { openModal('Delivery Options', `<select id="dp-m"><option>In-Store Pickup</option><option>Home Delivery</option></select>`, `<button class="btn-line" onclick="closeModal()">Cancel</button><button class="btn-blue" onclick="activePosTab().deliveryMode=document.getElementById('dp-m').value;closeModal();render()">Save</button>`); }
function openSalespersonPicker() { openModal('Salesperson', `<div class="fg"><label>Salesperson Name</label><input id="sp-n" value="${esc(activePosTab().salesperson || st.store.cashier)}"></div>`, `<button class="btn-line" onclick="closeModal()">Cancel</button><button class="btn-blue" onclick="activePosTab().salesperson=document.getElementById('sp-n').value.trim();closeModal();render()">Save</button>`); }
function openBillDiscModal() { if (isSalespersonMode()) return toast("Restricted in Salesperson mode", "warn");
  openModal('Bill Discount % (0 - 100)', `<input id="bd-p" type="number" min="0" max="100" step="0.1" value="${activePosTab().billDiscPct}">`, `<button class="btn-line" onclick="closeModal()">Cancel</button><button class="btn-blue" onclick="const v=parseFloat(document.getElementById('bd-p').value)||0;if(v<0||v>100)return toast('0 to 100% only','err');activePosTab().billDiscPct=v;closeModal();render()">Apply</button>`);
}
function openRedeemModal() {
  const tab = activePosTab(), cust = getCust(tab.customerId);
  openModal(`Redeem Credits & Loyalty — ${cust.name}`, `
    <div class="fg-2">
      <div class="fg"><label>Use Store Credits (Avail: ${fmt(cust.credits)})</label><input id="rd-cr" type="number" min="0" max="${cust.credits}" step="0.01" value="${tab.useCredits||0}"></div>
      <div class="fg"><label>Redeem Loyalty Pts (Avail: ${cust.loyalty||0} pts = ₹1/pt)</label><input id="rd-pt" type="number" min="0" max="${cust.loyalty||0}" step="1" value="${tab.redeemPoints||0}"></div>
    </div>
  `, `<button class="btn-line" onclick="closeModal()">Cancel</button><button class="btn-blue" onclick="const c=getCust(activePosTab().customerId);activePosTab().useCredits=Math.min(c.credits,Math.max(0,parseFloat(document.getElementById('rd-cr').value)||0));activePosTab().redeemPoints=Math.min(c.loyalty||0,Math.max(0,parseFloat(document.getElementById('rd-pt').value)||0));closeModal();render()">Apply</button>`);
}
function openTaxDetails() { const c = calcCart(activePosTab()); openModal('GST Split', `<div class="s-row"><span>Taxable Value</span><b>${fmt(c.subTotal)}</b></div>${c.interState?`<div class="s-row"><span>IGST</span><b>${fmt(c.igst)}</b></div>`:`<div class="s-row"><span>CGST</span><b>${fmt(c.cgst)}</b></div><div class="s-row"><span>SGST</span><b>${fmt(c.sgst)}</b></div>`}`, `<button class="btn-blue" onclick="closeModal()">Close</button>`); }
function openHoldModal() { if (isSalespersonMode()) return toast("Restricted in Salesperson mode", "warn"); openModal('Held Carts', st.heldCarts.length ? st.heldCarts.map((h,i)=>`<div style="display:flex;justify-content:space-between;padding:8px;border:1px solid var(--border);border-radius:4px"><span><b>${h.id}</b> — ${fmt(h.total)}</span><button class="btn-blue" onclick="const x=st.heldCarts.splice(${i},1)[0];st.shell='pos';Object.assign(activePosTab(),x.snap,{id:activePosTab().id,title:activePosTab().title});closeModal();render()">Recall</button></div>`).join('') : 'No held carts.', `<button class="btn-line" onclick="closeModal()">Close</button>`); }
function openSOModal() {
  const openSOs = st.salesOrders.filter(s => s.status !== 'Invoiced');
  openModal('Load Sales Order into POS', openSOs.length ? openSOs.map(s=>`<div style="display:flex;justify-content:space-between;padding:8px;border:1px solid var(--border);border-radius:4px"><span><b>${s.id}</b> — ${esc(getCust(s.customerId).name)}</span><button class="btn-blue" onclick="loadSOIntoPos('${s.id}')">Load</button></div>`).join('') : 'No open sales orders.', `<button class="btn-line" onclick="closeModal()">Close</button>`);
}
function loadSOIntoPos(soId) {
  const so = st.salesOrders.find(s => s.id === soId); if (!so) return;
  st.shell = 'pos'; if (activePosTab().type !== 'invoice') addPosTab();
  activePosTab().customerId = so.customerId;
  so.items.forEach(x => addCartItem(x.itemId, x.qty));
  so.status = 'Invoiced';
  closeModal(); render([['salesOrders', so.id]]);
}

function lockRegister() {
  if (!st.store.cashierPin) {
    toast('Set a 4-digit Cashier PIN in Preferences first', 'warn');
    goOffice('settings'); return;
  }
  document.getElementById('pin-unlock-inp').value = '';
  document.getElementById('pin-screen').classList.remove('hidden');
  setTimeout(() => document.getElementById('pin-unlock-inp')?.focus(), 30);
}
function unlockWithPin() {
  const v = document.getElementById('pin-unlock-inp').value.trim();
  if (v === String(st.store.cashierPin)) {
    document.getElementById('pin-screen').classList.add('hidden');
    focusScan();
  } else {
    toast('Incorrect PIN', 'err');
  }
}
