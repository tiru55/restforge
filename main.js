const { app, BrowserWindow, ipcMain, Menu, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const https = require('https');
const http = require('http');
const { exec, spawn } = require('child_process');
const { promisify } = require('util');
const execAsync = promisify(exec);

// ── Allow localhost connections in all Electron security contexts ──
// Without these, Electron 20+ can block http://localhost requests
// even through the IPC/Node path in certain configurations.
app.commandLine.appendSwitch('allow-insecure-localhost');
app.commandLine.appendSwitch('disable-features', 'BlockInsecurePrivateNetworkRequests,PrivateNetworkAccessSendPreflights');
app.commandLine.appendSwitch('ignore-certificate-errors');

const dataFile = path.join(app.getPath('userData'), 'restforge-data.json');

const defaultData = {
  collections: [],
  environments: [{ id: 'env_default', name: 'No Environment', variables: [] }],
  activeEnvironmentId: 'env_default',
  history: [],
  settings: { theme: 'restforge-green', fontSize: 13, timeout: 30000 },
  gitConfig: { repoPath: null, enabled: false },
  plugins: []
};

function loadData() {
  try {
    if (fs.existsSync(dataFile)) {
      return { ...defaultData, ...JSON.parse(fs.readFileSync(dataFile, 'utf8')) };
    }
  } catch (e) { console.error('Load error:', e); }
  return { ...defaultData };
}

function saveData(data) {
  try { fs.writeFileSync(dataFile, JSON.stringify(data, null, 2), 'utf8'); return true; }
  catch (e) { console.error('Save error:', e); return false; }
}

let appData = loadData();
let mainWindow;
let terminalShells = {};

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400, height: 900, minWidth: 900, minHeight: 600,
    backgroundColor: '#f8faf8',
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      allowRunningInsecureContent: true,   // allow http:// localhost mixed content
      webSecurity: false,                  // disable CORS/CSP blocking for local dev
    }
  });

  // Grant all permission requests (microphone, camera, etc. as needed, but critically: localhost)
  mainWindow.webContents.session.setPermissionRequestHandler((webContents, permission, callback) => {
    callback(true);
  });

  // Override any CSP headers that Electron might inject
  mainWindow.webContents.session.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [
          "default-src * 'unsafe-inline' 'unsafe-eval' data: blob:; connect-src *;"
        ]
      }
    });
  });

  mainWindow.loadFile(path.join(__dirname, 'index.html'));

  const template = [
    {
      label: 'File',
      submenu: [
        { label: 'New Request', accelerator: 'CmdOrCtrl+N', click: () => mainWindow.webContents.send('menu-action', 'new-request') },
        { label: 'New Collection', accelerator: 'CmdOrCtrl+Shift+N', click: () => mainWindow.webContents.send('menu-action', 'new-collection') },
        { type: 'separator' },
        {
          label: 'Preferences', submenu: [
            { label: 'Color Theme', accelerator: 'CmdOrCtrl+K CmdOrCtrl+T', click: () => mainWindow.webContents.send('menu-action', 'open-theme-picker') },
            { label: 'Keyboard Shortcuts', accelerator: 'CmdOrCtrl+/', click: () => mainWindow.webContents.send('menu-action', 'open-keybindings') }
          ]
        },
        { type: 'separator' },
        {
          label: 'Export Data', click: async () => {
            const { filePath } = await dialog.showSaveDialog(mainWindow, { defaultPath: 'restforge-export.json', filters: [{ name: 'JSON', extensions: ['json'] }] });
            if (filePath) { fs.writeFileSync(filePath, JSON.stringify(appData, null, 2)); mainWindow.webContents.send('show-toast', 'Exported!'); }
          }
        },
        {
          label: 'Import Collection…', click: () => {
            mainWindow.webContents.send('menu-action', 'open-import-collection');
          }
        },
        { type: 'separator' },
        { label: 'Terminal', accelerator: 'CmdOrCtrl+`', click: () => mainWindow.webContents.send('menu-action', 'toggle-terminal') },
        { label: 'Git Panel', accelerator: 'CmdOrCtrl+Shift+G', click: () => mainWindow.webContents.send('menu-action', 'open-git') },
        { label: 'Plugin Manager', click: () => mainWindow.webContents.send('menu-action', 'open-plugins') },
        { type: 'separator' },
        { role: 'quit' }
      ]
    },
    { label: 'Edit', submenu: [{ role: 'undo' }, { role: 'redo' }, { type: 'separator' }, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }] },
    { label: 'View', submenu: [{ role: 'reload' }, { role: 'forceReload' }, { type: 'separator' }, { role: 'toggleDevTools' }, { type: 'separator' }, { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { type: 'separator' }, { role: 'togglefullscreen' }] }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

ipcMain.handle('get-data', () => appData);
ipcMain.handle('save-data', (_, data) => { appData = data; return saveData(appData); });

// ─── HTTP Request handler ─────────────────────────────────────
ipcMain.handle('send-request', async (_, { method, url: rawUrl, headers, body, timeout = 30000 }) => {
  return new Promise((resolve) => {
    let parsedUrl;
    try { parsedUrl = new URL(rawUrl); } catch { return resolve({ error: `Invalid URL: ${rawUrl}` }); }

    const isHttps = parsedUrl.protocol === 'https:';
    const lib = isHttps ? https : http;

    // Port: use explicit port from URL, fall back to protocol default
    // Note: parsedUrl.port is a string — empty string means no explicit port
    const port = parsedUrl.port
      ? parseInt(parsedUrl.port, 10)
      : (isHttps ? 443 : 80);

    const options = {
      method: method.toUpperCase(),
      hostname: parsedUrl.hostname,
      port,
      path: parsedUrl.pathname + (parsedUrl.search || ''),
      headers: headers || {},
      rejectUnauthorized: false,  // allow self-signed certs on localhost
    };

    const startTime = Date.now();
    const req = lib.request(options, (res) => {
      const chunks = [];
      let streamedSize = 0;

      res.on('data', chunk => {
        chunks.push(chunk);
        streamedSize += chunk.length;
        if (streamedSize > 100000) {
          mainWindow?.webContents.send('response-progress', { received: streamedSize });
        }
      });

      res.on('end', () => {
        const elapsed = Date.now() - startTime;
        const rawBody = Buffer.concat(chunks);
        let responseBody = rawBody.toString('utf8');
        const ct = res.headers['content-type'] || '';
        if (ct.includes('application/json')) {
          try { responseBody = JSON.stringify(JSON.parse(responseBody), null, 2); } catch {}
        }
        resolve({
          status: res.statusCode,
          statusText: res.statusMessage,
          headers: res.headers,
          body: responseBody,
          size: rawBody.length,
          time: elapsed,
        });
      });
    });

    req.setTimeout(timeout, () => {
      req.destroy();
      resolve({ error: `Request timed out after ${timeout}ms` });
    });

    req.on('error', e => {
      let msg = e.message;
      if (e.code === 'ECONNREFUSED') {
        // e.message already contains the real IP (e.g. "connect ECONNREFUSED 127.0.0.1:3000")
        // Extract it so the message is accurate even when hostname resolves via DNS
        const ipMatch = e.message.match(/ECONNREFUSED (\S+)/);
        const target = ipMatch ? ipMatch[1] : `${parsedUrl.hostname}:${port}`;
        msg = `Connection refused at ${target} — is your server running? (${e.message})`;
      } else if (e.code === 'ENOTFOUND') {
        msg = `Host not found: ${parsedUrl.hostname} — check the URL`;
      } else if (e.code === 'ECONNRESET') {
        msg = `Connection reset by server (${e.message})`;
      } else if (e.code === 'ETIMEDOUT') {
        msg = `Connection timed out to ${parsedUrl.hostname}:${port}`;
      }
      resolve({ error: msg });
    });

    if (body && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method.toUpperCase())) {
      req.write(body);
    }
    req.end();
  });
});

// ─── Git operations ───────────────────────────────────────────
ipcMain.handle('git-status', async (_, repoPath) => {
  try {
    const { stdout } = await execAsync('git status --porcelain', { cwd: repoPath });
    const { stdout: branch } = await execAsync('git rev-parse --abbrev-ref HEAD', { cwd: repoPath });
    return { success: true, output: stdout, branch: branch.trim() };
  } catch (e) { return { success: false, error: e.message }; }
});

ipcMain.handle('git-log', async (_, repoPath) => {
  try {
    const { stdout } = await execAsync('git log --oneline -20 --pretty=format:"%H|%s|%an|%ar"', { cwd: repoPath });
    return { success: true, commits: stdout.split('\n').filter(Boolean).map(l => {
      const parts = l.split('|');
      return { hash: parts[0]?.substring(0, 7), fullHash: parts[0], msg: parts[1], author: parts[2], date: parts[3] };
    })};
  } catch (e) { return { success: false, error: e.message }; }
});

ipcMain.handle('git-diff', async (_, repoPath) => {
  try {
    const { stdout } = await execAsync('git diff HEAD', { cwd: repoPath });
    return { success: true, diff: stdout };
  } catch (e) { return { success: false, error: e.message }; }
});

ipcMain.handle('git-commit', async (_, { repoPath, message }) => {
  try {
    await execAsync('git add -A', { cwd: repoPath });
    const { stdout } = await execAsync(`git commit -m "${message.replace(/"/g, '\\"')}"`, { cwd: repoPath });
    return { success: true, output: stdout };
  } catch (e) { return { success: false, error: e.message }; }
});

ipcMain.handle('git-init', async (_, repoPath) => {
  try {
    const { stdout } = await execAsync('git init', { cwd: repoPath });
    return { success: true, output: stdout };
  } catch (e) { return { success: false, error: e.message }; }
});

ipcMain.handle('git-branches', async (_, repoPath) => {
  try {
    const { stdout } = await execAsync('git branch -a 2>/dev/null || git branch', { cwd: repoPath, shell: true });
    return { success: true, branches: stdout.split('\n').map(b => b.trim().replace(/^\* /, '')).filter(Boolean) };
  } catch (e) { return { success: false, error: e.message }; }
});

ipcMain.handle('git-checkout', async (_, { repoPath, branch }) => {
  try {
    const { stdout } = await execAsync(`git checkout "${branch}"`, { cwd: repoPath });
    return { success: true, output: stdout };
  } catch (e) { return { success: false, error: e.message }; }
});

ipcMain.handle('select-folder', async () => {
  const { filePaths } = await dialog.showOpenDialog(mainWindow, { properties: ['openDirectory'] });
  return filePaths?.[0] || null;
});

ipcMain.handle('import-collection-file', async () => {
  const { filePaths } = await dialog.showOpenDialog(mainWindow, {
    title: 'Import Postman Collection (JSON)',
    filters: [{ name: 'JSON', extensions: ['json'] }],
    properties: ['openFile']
  });
  if (!filePaths || !filePaths[0]) return null;
  try {
    const raw = fs.readFileSync(filePaths[0], 'utf8');
    return { __type: 'postman', data: JSON.parse(raw) };
  } catch (e) {
    return { __error: e.message };
  }
});

ipcMain.handle('import-bruno-folder', async () => {
  const { filePaths } = await dialog.showOpenDialog(mainWindow, {
    title: 'Select Bruno Collection Folder',
    properties: ['openDirectory']
  });
  if (!filePaths || !filePaths[0]) return null;
  try {
    const folderPath = filePaths[0];
    const collectionName = require('path').basename(folderPath);

    // Read bruno.json for collection metadata if present
    let meta = {};
    const brunoJsonPath = require('path').join(folderPath, 'bruno.json');
    if (fs.existsSync(brunoJsonPath)) {
      try { meta = JSON.parse(fs.readFileSync(brunoJsonPath, 'utf8')); } catch {}
    }

    // Recursively find all .bru files
    function findBruFiles(dir) {
      let results = [];
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = require('path').join(dir, entry.name);
        if (entry.isDirectory()) results = results.concat(findBruFiles(full));
        else if (entry.name.endsWith('.bru')) results.push(full);
      }
      return results;
    }

    const bruFiles = findBruFiles(folderPath);
    const requests = bruFiles.map(fp => ({
      name: require('path').basename(fp, '.bru'),
      content: fs.readFileSync(fp, 'utf8')
    }));

    return {
      __type: 'bruno',
      collectionName: meta.name || collectionName,
      requests
    };
  } catch (e) {
    return { __error: e.message };
  }
});

ipcMain.handle('export-collection-to-git', async (_, { repoPath, collectionId }) => {
  try {
    const coll = appData.collections.find(c => c.id === collectionId);
    if (!coll) return { success: false, error: 'Collection not found' };
    const safeName = coll.name.replace(/[^a-z0-9]/gi, '_');
    const outPath = path.join(repoPath, `${safeName}.rf.json`);
    fs.writeFileSync(outPath, JSON.stringify(coll, null, 2), 'utf8');
    return { success: true, path: outPath };
  } catch (e) { return { success: false, error: e.message }; }
});

// ─── Embedded Terminal ────────────────────────────────────────
ipcMain.handle('terminal-create', async (_, id) => {
  try {
    const shell = process.platform === 'win32' ? 'cmd.exe' : (process.env.SHELL || '/bin/bash');
    const proc = spawn(shell, [], {
      env: { ...process.env, TERM: 'xterm-256color', COLORTERM: 'truecolor' },
      cwd: app.getPath('home')
    });
    terminalShells[id] = proc;

    proc.stdout.on('data', data => {
      mainWindow?.webContents.send('terminal-data', { id, data: data.toString() });
    });
    proc.stderr.on('data', data => {
      mainWindow?.webContents.send('terminal-data', { id, data: data.toString() });
    });
    proc.on('exit', () => {
      mainWindow?.webContents.send('terminal-exit', { id });
      delete terminalShells[id];
    });
    return { success: true };
  } catch (e) { return { success: false, error: e.message }; }
});

ipcMain.handle('terminal-write', async (_, { id, data }) => {
  const proc = terminalShells[id];
  if (proc?.stdin?.writable) { proc.stdin.write(data); return { success: true }; }
  return { success: false };
});

ipcMain.handle('terminal-kill', async (_, id) => {
  const proc = terminalShells[id];
  if (proc) { proc.kill(); delete terminalShells[id]; }
  return { success: true };
});

// Run request via CLI (generates curl equivalent)
ipcMain.handle('run-request-cli', async (_, { method, url, headers = {}, body }) => {
  let curlParts = [`curl -s -w "\\n---STATUS:%{http_code}---" -X ${method}`];
  for (const [k, v] of Object.entries(headers)) {
    curlParts.push(`-H "${k}: ${v.replace(/"/g, '\\"')}"`);
  }
  if (body) curlParts.push(`-d '${body.replace(/'/g, "'\\''")}'`);
  curlParts.push(`"${url}"`);
  const curlCmd = curlParts.join(' \\\n  ');

  try {
    const { stdout, stderr } = await execAsync(curlParts.join(' '), { timeout: 30000, maxBuffer: 10 * 1024 * 1024 });
    return { success: true, output: stdout, curlCmd, error: stderr };
  } catch (e) { return { success: false, error: e.message, curlCmd }; }
});

// ─── Plugin system ────────────────────────────────────────────
const pluginsDir = path.join(app.getPath('userData'), 'plugins');
if (!fs.existsSync(pluginsDir)) fs.mkdirSync(pluginsDir, { recursive: true });

const BUILTIN_PLUGINS = {
  'graphql-tools': {
    id: 'graphql-tools', name: 'GraphQL Tools', version: '1.0.0',
    description: 'GraphQL query builder, schema introspection, and variable editor',
    category: 'format', icon: 'Braces', enabled: false
  },
  'auth-helpers': {
    id: 'auth-helpers', name: 'Auth Helpers', version: '1.0.0',
    description: 'JWT decoder/inspector, OAuth2 flow helper, and API key generator',
    category: 'auth', icon: 'ShieldCheck', enabled: false
  },
  'custom-validators': {
    id: 'custom-validators', name: 'Response Validators', version: '1.0.0',
    description: 'JSON Schema validation, status code assertions, and regex body matchers',
    category: 'testing', icon: 'CheckSquare', enabled: false
  },
  'mock-server': {
    id: 'mock-server', name: 'Mock Server', version: '1.0.0',
    description: 'Spawn a local mock HTTP server from saved collection responses',
    category: 'dev', icon: 'Server', enabled: false
  },
  'openapi-import': {
    id: 'openapi-import', name: 'OpenAPI Import', version: '1.0.0',
    description: 'Import Swagger/OpenAPI 2.x & 3.x specifications as collections',
    category: 'import', icon: 'FileJson', enabled: false
  }
};

ipcMain.handle('get-plugins', async () => {
  const installed = appData.plugins || [];
  return Object.values(BUILTIN_PLUGINS).map(p => ({
    ...p,
    installed: installed.includes(p.id),
    enabled: installed.includes(p.id)
  }));
});

ipcMain.handle('install-plugin', async (_, pluginId) => {
  const plugin = BUILTIN_PLUGINS[pluginId];
  if (!plugin) return { success: false, error: 'Unknown plugin' };
  if (!appData.plugins) appData.plugins = [];
  if (!appData.plugins.includes(pluginId)) appData.plugins.push(pluginId);
  saveData(appData);
  return { success: true, plugin: { ...plugin, installed: true, enabled: true } };
});

ipcMain.handle('uninstall-plugin', async (_, pluginId) => {
  if (appData.plugins) appData.plugins = appData.plugins.filter(p => p !== pluginId);
  saveData(appData);
  return { success: true };
});

app.whenReady().then(createWindow);
app.on('window-all-closed', () => {
  Object.values(terminalShells).forEach(p => { try { p.kill(); } catch {} });
  if (process.platform !== 'darwin') app.quit();
});
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
