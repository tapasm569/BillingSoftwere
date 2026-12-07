const { app, BrowserWindow, ipcMain, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const http = require('http');
const https = require('https');
const crypto = require('crypto');

const GOOGLE_CLIENT_ID = "__GOOGLE_CLIENT_ID__";
const GOOGLE_CLIENT_SECRET = "__GOOGLE_CLIENT_SECRET__";

const APP_PORT = 48120;
let mainWindow = null;
let appServer = null;
let activeOAuthServer = null;

const ALLOWED_STATIC = new Set([
  'index.html',
  'styles.css',
  'js/state.js',
  'js/firebase-sync.js',
  'js/pos-counter.js',
  'js/back-office.js',
  'js/gst-ca-report.js'
]);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8'
};

function isSalespersonBuild() {
  if (process.argv.includes('--salesperson-only')) return true;
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, 'package.json'), 'utf8'));
    return Boolean(pkg.salespersonOnly);
  } catch (_) {
    return false;
  }
}

function startLocalAppServer() {
  return new Promise((resolve) => {
    appServer = http.createServer((req, res) => {
      const cleanPath = decodeURIComponent((req.url || '/').split('?')[0]);
      const rel = cleanPath === '/' ? 'index.html' : cleanPath.replace(/^\/+/, '');
      if (!ALLOWED_STATIC.has(rel)) {
        res.writeHead(403, { 'Content-Type': 'text/plain' });
        res.end('Forbidden');
        return;
      }
      const rootDir = path.resolve(__dirname);
      const filePath = path.resolve(rootDir, rel);
      const relCheck = path.relative(rootDir, filePath);
      if (relCheck.startsWith('..') || path.isAbsolute(relCheck)) {
        res.writeHead(403, { 'Content-Type': 'text/plain' });
        res.end('Forbidden');
        return;
      }
      fs.readFile(filePath, (err, content) => {
        if (err) {
          res.writeHead(404, { 'Content-Type': 'text/plain' });
          res.end('Not found');
          return;
        }
        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
        res.end(content);
      });
    });

    appServer.on('error', () => {
      appServer.listen(0, '127.0.0.1', () => resolve(appServer.address().port));
    });
    appServer.listen(APP_PORT, '127.0.0.1', () => resolve(APP_PORT));
  });
}

async function createWindow() {
  const port = await startLocalAppServer();
  const spMode = isSalespersonBuild();
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 820,
    minWidth: 1024,
    minHeight: 680,
    title: spMode ? 'Retail POS — Salesperson' : 'Retail POS',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  mainWindow.loadURL(`http://127.0.0.1:${port}${spMode ? '/?app=salesperson' : ''}`);
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => {
  if (appServer) { try { appServer.close(); } catch (_) {} }
  if (process.platform !== 'darwin') app.quit();
});

ipcMain.handle('is-salesperson-app', () => isSalespersonBuild());

function postForm(urlStr, paramsObj) {
  return new Promise((resolve, reject) => {
    const body = new URLSearchParams(paramsObj).toString();
    const u = new URL(urlStr);
    const req = https.request({
      hostname: u.hostname,
      path: u.pathname,
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Content-Length': Buffer.byteLength(body)
      }
    }, (res) => {
      let raw = '';
      res.on('data', (c) => (raw += c));
      res.on('end', () => {
        try {
          const json = JSON.parse(raw);
          if (res.statusCode >= 400 || json.error) {
            return reject(new Error(json.error_description || json.error || `HTTP ${res.statusCode}`));
          }
          resolve(json);
        } catch (e) {
          reject(e);
        }
      });
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

function getJson(urlStr, headers = {}) {
  return new Promise((resolve, reject) => {
    const u = new URL(urlStr);
    const req = https.request({
      hostname: u.hostname,
      path: u.pathname + u.search,
      method: 'GET',
      headers
    }, (res) => {
      let raw = '';
      res.on('data', (c) => (raw += c));
      res.on('end', () => {
        try {
          const json = JSON.parse(raw);
          if (res.statusCode >= 400) return reject(new Error(json.message || `HTTP ${res.statusCode}`));
          resolve(json);
        } catch (e) {
          reject(e);
        }
      });
    });
    req.on('error', reject);
    req.end();
  });
}

ipcMain.handle('google-signin', async () => {
  if (!GOOGLE_CLIENT_ID || GOOGLE_CLIENT_ID.startsWith('__') || !GOOGLE_CLIENT_SECRET || GOOGLE_CLIENT_SECRET.startsWith('__')) {
    throw new Error('Google Desktop OAuth secrets were not configured during build.');
  }
  if (activeOAuthServer) {
    try { activeOAuthServer.close(); } catch (_) {}
    activeOAuthServer = null;
  }

  return new Promise((resolve, reject) => {
    const state = crypto.randomBytes(16).toString('hex');
    const codeVerifier = crypto.randomBytes(32).toString('base64url');
    const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');

    const server = http.createServer(async (req, res) => {
      try {
        const u = new URL(req.url, 'http://127.0.0.1');
        if (u.pathname !== '/callback') { res.writeHead(404); res.end(); return; }
        const err = u.searchParams.get('error');
        const code = u.searchParams.get('code');
        const retState = u.searchParams.get('state');
        if (err || !code || retState !== state) {
          res.writeHead(400, { 'Content-Type': 'text/html' });
          res.end('<h3>Google Sign-In cancelled or invalid state. You may close this tab.</h3>');
          server.close();
          activeOAuthServer = null;
          return reject(new Error(err || 'OAuth callback error'));
        }

        const port = server.address().port;
        const redirectUri = `http://127.0.0.1:${port}/callback`;
        const tokens = await postForm('https://oauth2.googleapis.com/token', {
          client_id: GOOGLE_CLIENT_ID,
          client_secret: GOOGLE_CLIENT_SECRET,
          code,
          code_verifier: codeVerifier,
          grant_type: 'authorization_code',
          redirect_uri: redirectUri
        });

        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end('<html><body style="font-family:sans-serif;text-align:center;padding:40px"><h2>Sign-In Complete</h2><p>You can close this browser window and return to Retail POS.</p><script>window.close()</script></body></html>');
        server.close();
        activeOAuthServer = null;

        if (mainWindow) {
          if (mainWindow.isMinimized()) mainWindow.restore();
          mainWindow.focus();
        }
        resolve({ idToken: tokens.id_token, accessToken: tokens.access_token });
      } catch (e) {
        res.writeHead(500, { 'Content-Type': 'text/html' });
        res.end('<h3>Sign-In token exchange failed. You may close this tab and retry in Retail POS.</h3>');
        try { server.close(); } catch (_) {}
        activeOAuthServer = null;
        reject(e);
      }
    });

    activeOAuthServer = server;
    server.on('error', (err) => {
      activeOAuthServer = null;
      reject(err);
    });

    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port;
      const redirectUri = `http://127.0.0.1:${port}/callback`;
      const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
      authUrl.searchParams.set('client_id', GOOGLE_CLIENT_ID);
      authUrl.searchParams.set('redirect_uri', redirectUri);
      authUrl.searchParams.set('response_type', 'code');
      authUrl.searchParams.set('scope', 'openid email profile');
      authUrl.searchParams.set('code_challenge', codeChallenge);
      authUrl.searchParams.set('code_challenge_method', 'S256');
      authUrl.searchParams.set('state', state);
      authUrl.searchParams.set('prompt', 'select_account');
      shell.openExternal(authUrl.toString());
    });
  });
});

ipcMain.handle('lookup-gstin', async (_evt, { provider, apiKey, gstin }) => {
  const g = String(gstin || '').trim().toUpperCase();
  if (!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(g) && g !== '00AAAAA0000A1ZT') {
    throw new Error('Invalid GSTIN format');
  }
  const safeG = encodeURIComponent(g);
  if (provider === 'appyflow') {
    const json = await getJson(`https://appyflow.in/api/verifyGST?gstNo=${safeG}&key_secret=${encodeURIComponent(apiKey)}`);
    if (json.error) throw new Error(json.message || 'AppyFlow error');
    const info = json.taxpayerInfo || {}, a = info.pradr?.addr || {};
    return {
      tradeName: info.tradeNam || info.lgnm || '',
      legalName: info.lgnm || '',
      state: a.stcd || '',
      address: [a.bno, a.bnm, a.flno, a.st, a.loc, a.dst, a.stcd, a.pncd].filter(Boolean).join(', '),
      status: info.sts || 'Active'
    };
  }
  if (provider === 'gstincheck') {
    const json = await getJson(`https://sheet.gstincheck.co.in/check/${encodeURIComponent(apiKey)}/${safeG}`);
    if (!json.flag) throw new Error(json.message || 'GSTIN not found');
    const d = json.data || {};
    return {
      tradeName: d.tradeNam || d.lgnm || '',
      legalName: d.lgnm || '',
      state: d.pradr?.addr?.stcd || '',
      address: d.pradr?.adr || '',
      status: d.sts || 'Active'
    };
  }
  const json = await getJson(`https://www.gstinapi.in/v1/gstin/${safeG}`, { 'x-api-key': apiKey });
  const d = json.data || json;
  return {
    tradeName: d.trade_name || d.legal_name || '',
    legalName: d.legal_name || '',
    state: d.state || '',
    address: [d.address, d.pincode].filter(Boolean).join(', '),
    status: d.status || 'Active'
  };
});

ipcMain.handle('silent-print', async () => {
  if (!mainWindow) return { ok: false };
  return new Promise((resolve) => {
    mainWindow.webContents.print({ silent: false, printBackground: true }, (success, err) => {
      resolve({ ok: success, error: err });
    });
  });
});

ipcMain.handle('save-backup', async (_evt, jsonText) => {
  try {
    const dir = path.join(app.getPath('userData'), 'backups');
    await fs.promises.mkdir(dir, { recursive: true });
    const day = new Date().toISOString().slice(0, 10);
    await fs.promises.writeFile(path.join(dir, `retail-pos-${day}.json`), String(jsonText), 'utf8');
    // Keep only the latest 30 daily backups
    const files = (await fs.promises.readdir(dir))
      .filter(f => f.startsWith('retail-pos-') && f.endsWith('.json'))
      .sort()
      .reverse();
    for (const oldFile of files.slice(30)) {
      await fs.promises.unlink(path.join(dir, oldFile)).catch(() => {});
    }
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e.message };
  }
});

let gstPortalCookies = '';

function gstPortalRequest(method, urlPath, bodyObj = null) {
  return new Promise((resolve, reject) => {
    const bodyStr = bodyObj ? JSON.stringify(bodyObj) : null;
    const headers = {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      'Accept': bodyStr ? 'application/json, text/plain, */*' : 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
      'Referer': 'https://services.gst.gov.in/services/searchtp',
      'Origin': 'https://services.gst.gov.in'
    };
    if (gstPortalCookies) headers['Cookie'] = gstPortalCookies;
    if (bodyStr) {
      headers['Content-Type'] = 'application/json';
      headers['Content-Length'] = Buffer.byteLength(bodyStr);
    }

    const req = https.request({
      hostname: 'services.gst.gov.in',
      path: urlPath,
      method,
      headers,
      timeout: 15000
    }, (res) => {
      const setCookies = res.headers['set-cookie'];
      if (Array.isArray(setCookies) && setCookies.length) {
        gstPortalCookies = setCookies.map(c => c.split(';')[0]).join('; ');
      }
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, buffer: Buffer.concat(chunks) }));
    });
    req.on('timeout', () => { req.destroy(); reject(new Error('GST Portal timed out')); });
    req.on('error', reject);
    if (bodyStr) req.write(bodyStr);
    req.end();
  });
}

ipcMain.handle('gst-portal-captcha', async () => {
  gstPortalCookies = '';
  const { status, buffer } = await gstPortalRequest('GET', '/services/captcha?rnd=' + Math.random());
  if (status !== 200 || !buffer.length) throw new Error('Could not load CAPTCHA from GST Portal');
  return { ok: true, image: 'data:image/png;base64,' + buffer.toString('base64') };
});

ipcMain.handle('gst-portal-lookup', async (_evt, { gstin, captcha }) => {
  const g = String(gstin || '').trim().toUpperCase();
  const cap = String(captcha || '').trim();
  if (!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(g)) {
    throw new Error('Invalid 15-digit GSTIN format');
  }
  if (!cap) throw new Error('Enter the CAPTCHA digits');

  const { status, buffer } = await gstPortalRequest('POST', '/services/api/search/taxpayerDetails', {
    gstin: g,
    captcha: cap
  });
  if (status >= 400) throw new Error('GST Portal returned HTTP ' + status);

  const json = JSON.parse(buffer.toString('utf8'));
  if (json.errorCode) {
    throw new Error(json.message || 'Invalid CAPTCHA or GSTIN not found (' + json.errorCode + ')');
  }

  const a = (json.pradr && json.pradr.addr) ? json.pradr.addr : {};
  const addrParts = [a.bno, a.bnm, a.flno, a.st, a.loc, a.dst, a.stcd, a.pncd].filter(Boolean);
  return {
    tradeName: json.tradeNam || json.lgnm || '',
    legalName: json.lgnm || '',
    state: a.stcd || '',
    address: addrParts.join(', '),
    status: json.sts || 'Active',
    taxpayerType: json.dty || 'Regular'
  };
});

function compareSemver(a, b) {
  const pa = String(a || '').replace(/^v/i, '').split('.').map(n => parseInt(n, 10) || 0);
  const pb = String(b || '').replace(/^v/i, '').split('.').map(n => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

function downloadFileWithRedirects(urlStr, destPath, redirectsLeft = 5) {
  return new Promise((resolve, reject) => {
    if (redirectsLeft < 0) return reject(new Error('Too many redirects'));
    const u = new URL(urlStr);
    const req = https.request({
      hostname: u.hostname,
      path: u.pathname + u.search,
      method: 'GET',
      headers: { 'User-Agent': 'Retail-POS-Updater' },
      timeout: 30000
    }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        return resolve(downloadFileWithRedirects(res.headers.location, destPath, redirectsLeft - 1));
      }
      if (res.statusCode >= 400) {
        res.resume();
        return reject(new Error('Download failed with HTTP ' + res.statusCode));
      }
      const file = fs.createWriteStream(destPath);
      res.pipe(file);
      file.on('finish', () => file.close(() => resolve(destPath)));
      file.on('error', (err) => {
        try { fs.unlinkSync(destPath); } catch (_) {}
        reject(err);
      });
    });
    req.on('timeout', () => { req.destroy(); reject(new Error('Download timed out')); });
    req.on('error', reject);
    req.end();
  });
}

ipcMain.handle('get-app-version', () => app.getVersion());

ipcMain.handle('check-app-update', async () => {
  const currentVersion = app.getVersion();
  const spMode = isSalespersonBuild();
  const rel = await getJson('https://api.github.com/repos/tapasm569/BillingSoftwere/releases/latest', {
    'User-Agent': 'Retail-POS-Updater',
    'Accept': 'application/vnd.github+json'
  });
  const latestVersion = String(rel.tag_name || '').replace(/^v/i, '');
  const updateAvailable = compareSemver(latestVersion, currentVersion) > 0;
  const assets = Array.isArray(rel.assets) ? rel.assets : [];

  const matchedAsset = assets.find(a => {
    const n = String(a.name || '').toLowerCase();
    if (!n.endsWith('.exe')) return false;
    return spMode
      ? (n.includes('salesperson') && n.includes('setup'))
      : (!n.includes('salesperson') && n.includes('setup'));
  }) || assets.find(a => {
    const n = String(a.name || '').toLowerCase();
    if (!n.endsWith('.exe')) return false;
    return spMode ? n.includes('salesperson') : !n.includes('salesperson');
  });

  return {
    currentVersion,
    latestVersion,
    updateAvailable,
    releaseNotes: String(rel.body || '').slice(0, 600),
    releaseUrl: rel.html_url || 'https://github.com/tapasm569/BillingSoftwere/releases',
    downloadUrl: matchedAsset ? matchedAsset.browser_download_url : '',
    fileName: matchedAsset ? matchedAsset.name : ''
  };
});

ipcMain.handle('download-app-update', async (_evt, { downloadUrl, fileName }) => {
  if (!downloadUrl || !/^https:\/\/(github\.com|objects\.githubusercontent\.com)\//i.test(downloadUrl)) {
    throw new Error('Invalid update download URL');
  }
  const safeName = path.basename(fileName || 'Retail-POS-Update.exe').replace(/[^a-zA-Z0-9._-]/g, '_');
  const destPath = path.join(app.getPath('downloads'), safeName);
  await downloadFileWithRedirects(downloadUrl, destPath);
  const openErr = await shell.openPath(destPath);
  if (openErr) throw new Error('Downloaded to Downloads folder, but could not auto-launch: ' + openErr);
  return { ok: true, destPath };
});

ipcMain.handle('open-external-url', async (_evt, urlStr) => {
  if (/^https:\/\//i.test(String(urlStr || ''))) {
    await shell.openExternal(urlStr);
    return { ok: true };
  }
  return { ok: false };
});

ipcMain.handle('export-gst-ca-bundle', async (_evt, { folderName, files }) => {
  try {
    const safeFolder = String(folderName || 'GST-CA-Report').replace(/[^a-zA-Z0-9._-]/g, '_');
    const dir = path.join(app.getPath('downloads'), safeFolder);
    await fs.promises.mkdir(dir, { recursive: true });
    let count = 0;
    for (const f of (Array.isArray(files) ? files : [])) {
      const safeName = path.basename(String(f.name || 'report.csv')).replace(/[^a-zA-Z0-9._-]/g, '_');
      await fs.promises.writeFile(path.join(dir, safeName), '\uFEFF' + String(f.content || ''), 'utf8');
      count++;
    }
    await shell.openPath(dir);
    return { ok: true, dir, count };
  } catch (e) {
    return { ok: false, error: e.message };
  }
});
