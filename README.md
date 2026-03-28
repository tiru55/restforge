# RestForge

> **A powerful, offline-first REST API client** built with Electron — featuring a plugin ecosystem, VAPT security testing, response diffing, Git integration, an embedded terminal, and more.

![Platform](https://img.shields.io/badge/platform-Linux-blue)
![License](https://img.shields.io/badge/license-MIT-green)
![Version](https://img.shields.io/badge/version-1.0.0-brightgreen)
![Electron](https://img.shields.io/badge/electron-28-47848F)
![No Login](https://img.shields.io/badge/no%20login-required-success)
![Privacy](https://img.shields.io/badge/data%20collection-none-brightgreen)

---

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Installation](#installation)
- [Building from Source](#building-from-source)
- [Usage](#usage)
- [Plugins](#plugins)
- [Themes](#themes)
- [Keyboard Shortcuts](#keyboard-shortcuts)
- [Data & Persistence](#data--persistence)
- [Project Structure](#project-structure)
- [License](#license)

---

## Privacy & No Login

RestForge is **100% offline and private**:

- ✅ No account or login required — open and use immediately
- ✅ Zero data collection — no telemetry, no analytics, no crash reporting
- ✅ No network calls except the ones *you* make
- ✅ All your collections, environments, and history stay on your machine
- ✅ No vendor lock-in — export everything as plain JSON anytime

> **Platform:** Linux (x64) — Windows and macOS support coming soon.

---

## Overview

RestForge is a desktop API client that goes well beyond sending HTTP requests. It bundles a suite of developer and security-testing tools into a single native app — no cloud account needed, no telemetry, all data stored locally.

---

## Features

### Core Request Engine
- Send HTTP/HTTPS requests with full method support: `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `HEAD`, `OPTIONS`
- URL autocomplete with environment variable interpolation (`{{variableName}}`)
- Query params editor (synced live with the URL bar)
- Smart headers editor with autocomplete for common header names and values
- Request body types: raw (JSON, text, XML), form-data, URL-encoded
- Configurable request timeout (default 30s)
- Self-signed certificate support (ideal for local dev)
- Response size and timing display

### Authentication
- **No Auth**
- **Bearer Token**
- **Basic Auth** (username + password)
- **API Key** (header or query param)
- **AWS Signature v4** (with optional session token)
- **OAuth 2.0** flow helper (via Auth Helpers plugin)

### Multi-Tab Workflow
- Open multiple requests simultaneously in tabs
- Each tab tracks its own request state and response
- Tabs auto-name themselves from the URL
- `Ctrl/Cmd+N` opens a new tab instantly

### Collections & Environments
- Organise requests into nested collections
- Create multiple environments with variables
- Switch environments from the sidebar header
- Import collections from **Postman** (JSON) and **Bruno** (`.bru` folder)
- Export/import app data as a single JSON file

### Request History
- Automatically records every sent request
- Browse, search, and replay past requests from the sidebar

### Pre-Request Scripts
- JavaScript sandbox executed before each request
- Access the `pm` object: `pm.environment.set(key, value)` / `pm.environment.get(key)`

### cURL Integration
- Paste a cURL command anywhere in the app — it auto-opens in a new tab
- Supports `-X`, `-H`, `-d`, `--data`, `--json`, `-u`, `-F`, `-b`, `-G`, `--data-urlencode`, OAuth2 bearer, and more
- "Import from cURL" modal with syntax feedback
- "Copy as cURL" button on any response

### Response Compare (Diff)
- Side-by-side diff viewer across two requests
- Token-level highlighting for added, removed, and changed lines
- Pick any two open tabs (or collection requests) as comparison slots
- Inline URL and param editing per slot without leaving the diff view

### Git Integration
- Connect any local repository folder
- View **git status**, **branch**, **commit log** (last 20), and **diff**
- Stage all changes and commit from within the app
- Branch switching and `git init` support
- Export any collection directly into a connected repo as a `.rf.json` file

### Embedded Terminal
- Full interactive shell (`bash` / `zsh` on macOS/Linux, `cmd.exe` on Windows)
- `xterm-256color` + truecolor support
- Multiple terminal sessions
- Toggle with `Ctrl/Cmd+`` ` or via the File menu

### Data Export / Import
- Export all app data (collections, environments, history, settings) to JSON
- Import Postman collection JSON files
- Import Bruno collection folders (recursive `.bru` file parsing)

---

## Installation

> **Currently available for Linux (x64) only.** Windows and macOS builds are planned.

### Pre-built Binaries

Download the latest release from the [Releases](https://github.com/tiru/restforge/releases) page:

| Format | Best for |
|---|---|
| `.AppImage` | Any distro — portable, no install needed |
| `.deb` | Debian, Ubuntu, Pop!_OS, Mint, etc. |

### AppImage (recommended — works on any distro)

```bash
chmod +x RestForge-*.AppImage
./RestForge-*.AppImage
```

### Debian / Ubuntu

```bash
sudo dpkg -i restforge_*.deb
```

---

## Building from Source

### Prerequisites

- [Node.js](https://nodejs.org/) 18+
- npm

### Steps

```bash
# 1. Clone the repository
git clone https://github.com/tiru/restforge.git
cd restforge

# 2. Install dependencies
npm install

# 3. Run in development mode
npm start

# 4. Build for Linux
npm run build:linux    # Produces AppImage + .deb in dist/
```

Built artifacts are placed in the `dist/` directory.

---

## Usage

### Sending a Request

1. Select an HTTP method from the dropdown.
2. Enter the URL — use `{{variableName}}` for environment variables.
3. Add headers, query params, and a body as needed.
4. Configure authentication under the **Auth** tab.
5. Click **Send** or press `Ctrl/Cmd+Enter`.

### Using Environments

1. Open the **Environments** panel from the sidebar.
2. Create an environment and add key-value pairs.
3. Select it from the environment selector in the sidebar header.
4. Reference variables in any URL, header, or body with `{{variableName}}`.

### Importing from Postman or Bruno

Go to **File → Import Collection…** to import a Postman v2 JSON file, or select a Bruno collection folder. Requests are mapped into RestForge collections automatically.

### Connecting to Git

Go to **File → Git Panel** (`Ctrl/Cmd+Shift+G`), click **Select Folder**, and point to a local git repo. You can then view status, diff, commit, and switch branches without leaving the app.

---

## Plugins

RestForge ships with a rich built-in plugin system. Plugins add extra tabs to the response panel. Install or uninstall them from **File → Plugin Manager**.

### Built-in (installable via Plugin Manager)

| Plugin | Category | Description |
|---|---|---|
| **GraphQL Tools** | Format | GraphQL query builder, schema introspection, and variable editor |
| **Auth Helpers** | Auth | JWT decoder/inspector, OAuth2 flow helper, API key generator |
| **Response Validators** | Testing | JSON Schema validation, status code assertions, regex body matchers |
| **Mock Server** | Dev | Spawn a local mock HTTP server from saved collection responses |
| **OpenAPI Import** | Import | Import Swagger/OpenAPI 2.x & 3.x specifications as collections |

### Always-on Response Tabs (Active After Installation)

These plugins appear as tabs in the response pane and activate automatically:

| Plugin Tab | Description |
|---|---|
| **JWT Debugger** | Decode and inspect JWT tokens found in the response |
| **Benchmarker** | Run repeated requests and measure latency distribution |
| **Env Sync** | View and sync response values directly into environment variables |
| **Schema Inspector** | Infer a JSON Schema from the response body |
| **Collection Runner** | Run all requests in a collection sequentially |
| **Smart History** | Searchable request history with replay |
| **Request Chainer** | Build multi-step request chains; pass values between steps with `{{varName}}` |
| **Request Timeline** | Waterfall view of request phases (DNS, connect, TTFB, download) |
| **Data Generator** | Generate and inject fake data (names, emails, UUIDs, dates, etc.) into the request body |
| **Docs Generator** | Auto-generate Markdown API documentation from the current request/response |
| **Auto Test Generator** | Generate test case stubs (JavaScript, Python, or curl) from a response |
| **API Dependency Viz** | Visualise dependencies between requests in the active collection |

### VAPT (Security Testing) Plugins

These tabs appear under the VAPT section of the response pane:

| Plugin Tab | Description |
|---|---|
| **⚡ Request Fuzzer** | Fuzz URL params or body fields with a custom payload list |
| **💉 SQL Injection Tester** | Replay the active request with a suite of SQLi payloads; flags suspicious responses |
| **🚦 Rate Limit Tester** | Send N concurrent requests and chart the rate-limit behaviour |

---

## Themes

RestForge includes 10 hand-crafted themes, selectable from **File → Preferences → Color Theme** (`Ctrl/Cmd+K, T`):

| Theme | Type |
|---|---|
| RestForge Green *(default)* | Light |
| VS Code Dark+ | Dark |
| One Dark Pro | Dark |
| Dracula | Dark |
| Tokyo Night | Dark |
| Monokai Pro | Dark |
| Solarized Dark | Dark |
| Nord | Dark |
| VS Code Light+ | Light |
| GitHub Light | Light |

The theme picker supports live preview — hover a card to preview before committing.

---

## Keyboard Shortcuts

| Action | Shortcut |
|---|---|
| New Request / Tab | `Ctrl/Cmd+N` |
| New Collection | `Ctrl/Cmd+Shift+N` |
| Send Request | `Ctrl/Cmd+Enter` |
| Save Request to Collection | `Ctrl/Cmd+S` |
| Open Theme Picker | `Ctrl/Cmd+K, T` |
| Open Keyboard Shortcuts | `Ctrl/Cmd+/` |
| Toggle Terminal | `Ctrl/Cmd+`` ` |
| Open Git Panel | `Ctrl/Cmd+Shift+G` |
| Close Modal / Picker | `Escape` |
| Font Size Up / Down | `Ctrl/Cmd++` / `Ctrl/Cmd+-` |

---

## Data & Persistence

All app data is stored locally in Electron's `userData` directory:

| OS | Path |
|---|---|
| Linux | `~/.config/restforge/restforge-data.json` |
| macOS | `~/Library/Application Support/restforge/restforge-data.json` |
| Windows | `%APPDATA%\restforge\restforge-data.json` |

The data file contains collections, environments, history, settings, git config, and the list of installed plugins. Use **File → Export Data** to back it up and **File → Import Collection…** to restore collections.

Installed plugin state is persisted in the same file — no separate plugin directory is used.

---

## Project Structure

```
restforge/
├── main.js          # Electron main process — IPC handlers, HTTP engine, Git, terminal, plugins
├── preload.js       # Context bridge — exposes electronAPI to the renderer
├── renderer.js      # All UI logic, plugin system, themes, VAPT tools
├── index.html       # App shell and all CSS
├── package.json     # Project metadata, build config, dependencies
├── build/
│   └── icons/       # App icons for all sizes
└── dist/            # Built binaries (generated, not committed)
```

### Key IPC Channels

| Channel | Direction | Purpose |
|---|---|---|
| `send-request` | Renderer → Main | Execute HTTP request via Node's `http`/`https` |
| `get-data` / `save-data` | Renderer ↔ Main | Load/persist app data JSON |
| `git-status`, `git-log`, `git-commit`, etc. | Renderer → Main | Git operations via `child_process` |
| `terminal-create`, `terminal-write`, `terminal-kill` | Renderer ↔ Main | Embedded shell management |
| `get-plugins`, `install-plugin`, `uninstall-plugin` | Renderer ↔ Main | Plugin registry |
| `import-collection-file` | Renderer → Main | Postman JSON import via dialog |
| `import-bruno-folder` | Renderer → Main | Bruno folder import via dialog |

---

## License

MIT — see [LICENSE](LICENSE) for details.
