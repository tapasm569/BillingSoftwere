const { app, BrowserWindow, ipcMain, shell, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const http = require('http');
const crypto = require('crypto');

const GOOGLE_CLIENT_ID = "__GOOGLE_CLIENT_ID__";
const GOOGLE_CLIENT_SECRET = "__GOOGLE_CLIENT_SECRET__";

const APP_PORT = 48120;
const OAUTH_PORT = 48123;
const REDIRECT_URI = `http://127.0.0.1:${OAUTH_PORT}/callback`;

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

let mainWindow = null;
let appServer = null;
let activeOAuthServer = null;

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

function startLocalAppServer() {
  const MIME = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml" };
  return new Promise((resolve) => {
    appServer = http.createServer((req, res) => {
      const cleanPath = decodeURIComponent((req.url || "/").split("?")[0]);
      const rel = cleanPath === "/" ? "index.html" : cleanPath.replace(/^\/+/, "");
      const filePath = path.join(__dirname, rel);
      if (!filePath.startsWith(__dirname)) { res.writeHead(403); res.end(); return; }
      fs.readFile(filePath, (err, content) => {
        if (err) { res.writeHead(404, { "Content-Type": "text/plain" }); res.end("Not found"); return; }
        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
        res.end(content);
      });
    });
    appServer.on("error", () => {
      appServer.listen(0, "127.0.0.1", () => resolve(appServer.address().port));
    });
    appServer.listen(APP_PORT, "127.0.0.1", () => resolve(APP_PORT));
  });
}

async function createWindow() {
  const port = await startLocalAppServer();
  mainWindow = new BrowserWindow({
    width: 1366,
    height: 820,
    minWidth: 1024,
    minHeight: 680,
    title: 'Retail POS',
    backgroundColor: '#222c54',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  Menu.setApplicationMenu(null);
  mainWindow.maximize();
  mainWindow.loadURL(`http://localhost:${port}`);

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://localhost') || url.startsWith('http://127.0.0.1')) {
      return { action: 'allow' };
    }
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => { mainWindow = null; });
}

ipcMain.handle('google-signin', () => {
  if (!GOOGLE_CLIENT_ID || GOOGLE_CLIENT_ID.startsWith("__") || !GOOGLE_CLIENT_SECRET || GOOGLE_CLIENT_SECRET.startsWith("__")) {
    return Promise.reject(
      new Error('Google Desktop OAuth secrets were not configured during build. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in GitHub Repository Secrets and rebuild.')
    );
  }
  if (activeOAuthServer) {
    try { activeOAuthServer.close(); } catch (_) {}
    activeOAuthServer = null;
  }

  return new Promise((resolve, reject) => {
    const verifier = crypto.randomBytes(32).toString('base64url');
    const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
    const stateToken = crypto.randomBytes(16).toString('hex');

    const timeout = setTimeout(() => {
      if (activeOAuthServer) { try { activeOAuthServer.close(); } catch (_) {} activeOAuthServer = null; }
      reject(new Error('Google Sign-In timed out.'));
    }, 180000);

    const server = http.createServer(async (req, res) => {
      try {
        const reqUrl = new URL(req.url, REDIRECT_URI);
        if (reqUrl.pathname !== '/callback') { res.writeHead(404); res.end(); return; }

        const code = reqUrl.searchParams.get('code');
        const returnedState = reqUrl.searchParams.get('state');
        const errorParam = reqUrl.searchParams.get('error');

        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end('<div style="font-family:Segoe UI,sans-serif;text-align:center;margin-top:60px"><h2 style="color:#16a34a">Sign-In Complete</h2><p>Close this tab and return to <b>BillingSoftwere POS</b>.</p></div>');

        clearTimeout(timeout);
        server.close();
        activeOAuthServer = null;

        if (mainWindow) {
          if (mainWindow.isMinimized()) mainWindow.restore();
          mainWindow.focus();
        }
        if (errorParam || !code) return reject(new Error(errorParam || 'Sign-in cancelled'));
        if (returnedState !== stateToken) return reject(new Error('OAuth state mismatch'));

        const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            code, client_id: GOOGLE_CLIENT_ID, client_secret: GOOGLE_CLIENT_SECRET,
            redirect_uri: REDIRECT_URI, grant_type: 'authorization_code', code_verifier: verifier
          })
        });
        const tokens = await tokenRes.json();
        if (!tokens.id_token) return reject(new Error(tokens.error_description || 'Token exchange failed'));
        resolve({ idToken: tokens.id_token });
      } catch (err) {
        clearTimeout(timeout);
        try { server.close(); } catch (_) {}
        activeOAuthServer = null;
        reject(err);
      }
    });

    activeOAuthServer = server;
    server.on('error', (err) => { clearTimeout(timeout); reject(new Error('OAuth port busy: ' + err.message)); });
    server.listen(OAUTH_PORT, '127.0.0.1', () => {
      const authUrl = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({
        client_id: GOOGLE_CLIENT_ID, redirect_uri: REDIRECT_URI, response_type: 'code',
        scope: 'openid email profile', prompt: 'select_account',
        state: stateToken, code_challenge: challenge, code_challenge_method: 'S256'
      });
      shell.openExternal(authUrl);
    });
  });
});

ipcMain.handle('lookup-gstin', async (_event, { provider, apiKey, gstin }) => {
  const g = String(gstin || '').trim().toUpperCase();
  const stateFallback = GST_STATES[g.slice(0, 2)] || '';

  if (provider === 'gstinapi') {
    const res = await fetch(`https://www.gstinapi.in/v1/gstin/${g}`, { headers: { 'x-api-key': apiKey } });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'GSTIN lookup failed');
    const d = json.data || json;
    return {
      tradeName: d.trade_name || d.legal_name || '', legalName: d.legal_name || '',
      state: GST_STATES[d.state_code] || stateFallback,
      address: [d.address, d.pincode].filter(Boolean).join(', '),
      status: d.status || 'Active', taxpayerType: d.taxpayer_type || 'Regular'
    };
  }
  if (provider === 'appyflow') {
    const res = await fetch(`https://appyflow.in/api/verifyGST?gstNo=${g}&key_secret=${encodeURIComponent(apiKey)}`);
    const json = await res.json();
    if (json.error) throw new Error(json.message || 'AppyFlow error');
    const info = json.taxpayerInfo || {}, a = info.pradr?.addr || {};
    return {
      tradeName: info.tradeNam || info.lgnm || '', legalName: info.lgnm || '',
      state: a.stcd || stateFallback,
      address: [a.bno, a.bnm, a.flno, a.st, a.loc, a.dst, a.stcd, a.pncd].filter(Boolean).join(', '),
      status: info.sts || 'Active', taxpayerType: info.dty || 'Regular'
    };
  }
  const res = await fetch(`https://sheet.gstincheck.co.in/check/${encodeURIComponent(apiKey)}/${g}`);
  const json = await res.json();
  if (!json.flag) throw new Error(json.message || 'GSTIN not found');
  const d = json.data || {};
  return {
    tradeName: d.tradeNam || d.lgnm || '', legalName: d.lgnm || '',
    state: d.pradr?.addr?.stcd || stateFallback, address: d.pradr?.adr || '',
    status: d.sts || 'Active', taxpayerType: d.dty || 'Regular'
  };
});

ipcMain.handle('silent-print', async (_event, options) => {
  if (!mainWindow) return { ok: false };
  return new Promise((resolve) => {
    mainWindow.webContents.print({ silent: true, printBackground: true, ...options }, (ok, err) => resolve({ ok, error: err || null }));
  });
});

ipcMain.handle('save-backup', async (_event, jsonString) => {
  const dir = path.join(app.getPath('userData'), 'backups');
  fs.mkdirSync(dir, { recursive: true });
  const stamp = new Date().toISOString().slice(0, 10);
  const file = path.join(dir, `pos-backup-${stamp}.json`);
  fs.writeFileSync(file, jsonString, 'utf8');
  const files = fs.readdirSync(dir).filter(f => f.startsWith('pos-backup-')).sort();
  while (files.length > 14) fs.unlinkSync(path.join(dir, files.shift()));
  return { ok: true, path: file };
});

ipcMain.handle('get-app-info', () => ({ version: app.getVersion(), userData: app.getPath('userData') }));

app.whenReady().then(createWindow);
app.on('window-all-closed', () => {
  if (appServer) { try { appServer.close(); } catch (_) {} }
  if (activeOAuthServer) { try { activeOAuthServer.close(); } catch (_) {} }
  if (process.platform !== 'darwin') app.quit();
});
