const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  // Core data
  getData: () => ipcRenderer.invoke('get-data'),
  saveData: (data) => ipcRenderer.invoke('save-data', data),
  sendRequest: (config) => ipcRenderer.invoke('send-request', config),

  // Menu events
  onMenuAction: (cb) => ipcRenderer.on('menu-action', (_, action) => cb(action)),
  onDataImported: (cb) => ipcRenderer.on('data-imported', (_, data) => cb(data)),
  onShowToast: (cb) => ipcRenderer.on('show-toast', (_, msg) => cb(msg)),
  onResponseProgress: (cb) => ipcRenderer.on('response-progress', (_, data) => cb(data)),

  // Git
  gitStatus: (repoPath) => ipcRenderer.invoke('git-status', repoPath),
  gitLog: (repoPath) => ipcRenderer.invoke('git-log', repoPath),
  gitDiff: (repoPath) => ipcRenderer.invoke('git-diff', repoPath),
  gitCommit: (repoPath, message) => ipcRenderer.invoke('git-commit', { repoPath, message }),
  gitInit: (repoPath) => ipcRenderer.invoke('git-init', repoPath),
  gitBranches: (repoPath) => ipcRenderer.invoke('git-branches', repoPath),
  gitCheckout: (repoPath, branch) => ipcRenderer.invoke('git-checkout', { repoPath, branch }),
  exportCollectionToGit: (repoPath, collectionId) => ipcRenderer.invoke('export-collection-to-git', { repoPath, collectionId }),

  // File dialogs
  selectFolder: () => ipcRenderer.invoke('select-folder'),
  importCollectionFile: () => ipcRenderer.invoke('import-collection-file'),
  importBrunoFolder: () => ipcRenderer.invoke('import-bruno-folder'),

  // Terminal
  terminalCreate: (id) => ipcRenderer.invoke('terminal-create', id),
  terminalWrite: (id, data) => ipcRenderer.invoke('terminal-write', { id, data }),
  terminalKill: (id) => ipcRenderer.invoke('terminal-kill', id),
  onTerminalData: (cb) => ipcRenderer.on('terminal-data', (_, d) => cb(d)),
  onTerminalExit: (cb) => ipcRenderer.on('terminal-exit', (_, d) => cb(d)),
  runRequestCli: (config) => ipcRenderer.invoke('run-request-cli', config),

  // Plugins
  getPlugins: () => ipcRenderer.invoke('get-plugins'),
  installPlugin: (id) => ipcRenderer.invoke('install-plugin', id),
  uninstallPlugin: (id) => ipcRenderer.invoke('uninstall-plugin', id),
});
