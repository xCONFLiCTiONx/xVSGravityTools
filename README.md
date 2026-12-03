# xVSGravityTools

**xVSGravityTools is an all-in-one Visual Studio Code extension that unifies multi-repository Git management, local or AI-powered smart commit generation, script execution, live-reload Chrome debugging, and file/network utilities in one sidebar.**

Instead of installing and maintaining half a dozen overlapping VS Code extensions, xVSGravityTools puts repository discovery, `.gitignore` workflows, instant commit messages, one-click script running, and a live HTML Chrome debugger into a single cohesive toolkit.

---

## Why xVSGravityTools?

- **Juggling 6+ single-purpose VS Code extensions bloats your editor** — slowing down startup and scattering settings across unrelated menus.
- **Switching between dozens of local Git repos breaks flow** — hunting through File Explorer to open projects or check branches wastes minutes every hour.
- **Writing clean commit messages and managing `.gitignore` rules is repetitive** — especially when you want Conventional Commits without forcing a paid cloud AI subscription.
- **xVSGravityTools brings daily developer workflows under one roof** — combining fast local heuristics, optional self-hosted AI inference, and right-click file/script/browser tools in one extension.

---

## Key Features

- **Git Repo Manager & Command Center** — Recursively scans configured directories for Git repositories, groups them by parent folder with active branch and remote indicators, supports QuickPick (`Ctrl+Alt+R`), pinning favorites, hiding repos, creating folders, and opening integrated terminals.
- **Git Management & Smart `.gitignore` Toggle** — Initializes repos with an initial commit, downloads official GitHub `.gitignore` templates (with offline fallback), generates `LICENSE` / `README.md` starters, audits global Git config, and dynamically flips right-click actions between **Add to .gitignore & Untrack** and **Track and Remove from .gitignore**.
- **Smart Commit Generator (Local + Optional AI)** — Generates Conventional Commit, emoji, simple, or detailed messages from staged changes (`Ctrl+Alt+G`) using a fast built-in local heuristic engine — or connects to any OpenAI-compatible inference server (such as `http://xserver.local:11435/v1`) configured in the Command Center's Settings tab.
- **xScript Runner & HTML Chrome Debugger** — Runs `.ps1`, `.bat`/`.cmd`, `.py`, `.js`, `.sh`, `.exe`, and `.msi` files directly from the Explorer or editor, and serves local HTML projects over HTTP with automatic Server-Sent Events live-reload and Chrome remote debugging.
- **File, Network & Extension Update Utilities** — Adds right-click file hashing (MD5/SHA-1/SHA-256), file metadata, line sorting/deduplication, copy contents/path, Windows `PATH` management, DNS cache flush, IP/network diagnostics, and version-gated VS Code extension update management.

---

## How It Works

1. **Set Your Repository Search Directories** — Open the **Git Repositories** sidebar view and select one or more root folders to index all your local Git projects automatically.
2. **Manage Repos & Generate Commits** — Switch repos via `Ctrl+Alt+R`, toggle `.gitignore` tracking right from Explorer, and press `Ctrl+Alt+G` to generate structured commit messages locally or via your configured AI endpoint.
3. **Run Scripts & Debug HTML Live** — Right-click any script to execute it in the integrated terminal, or launch **Debug in Chrome (Live Server)** to serve and auto-reload HTML pages on every save.
4. **Customize Per-Tool Behavior** — Tune `gitRepoManager`, `gitManagement`, `htmlChromeDebugger`, and `smartCommit` preferences in VS Code Settings or the Command Center.

---

## Privacy & Security

- **Local-First Commit Generation** — Smart Commit works completely offline with zero API keys or external services required by default.
- **VS Code SecretStorage for API Keys** — Optional OpenAI-compatible inference API keys are stored securely in VS Code's built-in `SecretStorage`, never written to `settings.json` or source files.
- **Zero Telemetry or Tracking** — No analytics beacons, accounts, or background data collection; network calls occur only when you explicitly fetch `.gitignore` templates, run network diagnostics, or call your configured AI endpoint.
- **Open Source (GPL-3.0)** — Transparent TypeScript codebase packaged cleanly as a local `.vsix`.

---

## How It Compares

| Capability | Typical Extension Stack | xVSGravityTools |
|---|---|---|
| **Extension Footprint** | 5–7 separate extensions to install & configure | One unified Activity Bar toolkit |
| **Smart Commit Messages** | Requires paid cloud API keys | Built-in offline heuristics + optional local/custom AI |
| **`.gitignore` Workflow** | Manual file editing + `git rm --cached` | Context-aware right-click ignore/untrack & track toggle |
| **HTML Live Debugging** | Separate live-server + Chrome launch configs | Built-in SSE live-reload server + Chrome remote debug |

---

## Commands & Settings

Use the Command Palette (`Ctrl+Shift+P`) to access commands such as **Open Repository** (`Ctrl+Alt+R`), **Download .gitignore Template**, **Generate Commit Message** (`Ctrl+Alt+G`), **Generate Commit Message (Choose Style...)**, and **Debug in Chrome (Live Server)**.

Search VS Code Settings for `gitRepoManager`, `gitManagement`, `htmlChromeDebugger`, or `smartCommit` to configure individual tools, or toggle **xVSGravityTools: Manage Extension Updates** to run extension updates only when the VS Code version changes.

## Install from Source

Requirements: Node.js/npm, Git for Git features, and Visual Studio Code 1.80 or later. Google Chrome is needed for Chrome debugging and file preview.

```sh
npm install
npm run compile
```

To package an installable VSIX:

```sh
npx @vscode/vsce package --no-dependencies --allow-missing-repository
```

Install the generated `.vsix` using **Extensions: Install from VSIX...** in VS Code, or via CLI:

```sh
code --install-extension x-vsgravity-tools-1.0.0.vsix
```

For development, open this folder in VS Code, install dependencies, and press `F5` to launch an Extension Development Host.

## License

Licensed under the **GNU General Public License v3.0 (GPL-3.0)**. See [LICENSE](LICENSE) for details.
