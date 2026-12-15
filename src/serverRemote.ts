import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { execFile } from 'child_process';
import { execGit } from './gitProcess';

const DEFAULT_REPO_HELPER = '/usr/local/sbin/server-git-repo';

function getServerConfig(): { host: string; gitRoot: string; adminTarget: string; repoHelperPath: string } {
    const config = vscode.workspace.getConfiguration('xVSGravityTools.server');
    const host = (config.get<string>('host') ?? '').trim();
    const gitRoot = ((config.get<string>('gitRoot') ?? '/srv/git').trim() || '/srv/git').replace(/\/+$/, '');
    const adminTarget = (config.get<string>('adminTarget') ?? '').trim();
    const repoHelperPath = (config.get<string>('repoHelperPath') ?? DEFAULT_REPO_HELPER).trim() || DEFAULT_REPO_HELPER;
    return { host, gitRoot, adminTarget, repoHelperPath };
}

async function promptOpenServerSettings(settingKey: string, label: string): Promise<void> {
    const choice = await vscode.window.showWarningMessage(
        `${label} is not configured. Set "${settingKey}" in VS Code Settings first.`,
        'Open Settings'
    );
    if (choice === 'Open Settings') {
        await vscode.commands.executeCommand('workbench.action.openSettings', settingKey);
    }
}

function runGit(cwd: string, args: string[]): Promise<string> {
    return execGit(args, { cwd, timeoutMs: 30000 }).then(stdout => stdout.trim());
}

async function resolveTarget(uri?: vscode.Uri): Promise<string | undefined> {
    let target = uri?.fsPath;

    if (!target) {
        const folders = vscode.workspace.workspaceFolders ?? [];
        if (folders.length === 1) {
            target = folders[0].uri.fsPath;
        } else if (folders.length > 1) {
            target = (await vscode.window.showWorkspaceFolderPick({
                placeHolder: 'Select the project to connect to Server'
            }))?.uri.fsPath;
        }
    }

    if (!target) return undefined;

    try {
        if (fs.existsSync(target) && !fs.statSync(target).isDirectory()) {
            target = path.dirname(target);
        }
    } catch {
        // Git will report a useful error if the selected path is unavailable.
    }

    try {
        return (await runGit(target, ['rev-parse', '--show-toplevel'])).trim();
    } catch {
        vscode.window.showErrorMessage('The selected folder is not inside a Git repository.');
        return undefined;
    }
}

function getSuggestedRepoName(repoRoot: string, originUrl?: string): string {
    if (originUrl) {
        const cleanUrl = originUrl.replace(/[?#].*$/, '').replace(/\/+$/, '');
        const leaf = cleanUrl.split(/[/:\\]/).pop() ?? '';
        if (leaf) return leaf.replace(/\.git$/i, '');
    }

    return path.basename(repoRoot).replace(/^\.+/, '').replace(/\s+/g, '-');
}

async function nextBackupRemoteName(repoRoot: string): Promise<string> {
    const remotes = (await runGit(repoRoot, ['remote'])).split(/\r?\n/).filter(Boolean);
    if (!remotes.includes('github')) return 'github';

    let suffix = 2;
    while (remotes.includes(`github-${suffix}`)) suffix++;
    return `github-${suffix}`;
}

export function activateServerRemote(context: vscode.ExtensionContext): void {
    const command = vscode.commands.registerCommand(
        'git-management.configureServerOrigin',
        async (uri?: vscode.Uri) => {
            const repoRoot = await resolveTarget(uri);
            if (!repoRoot) return;

            let currentOrigin: string | undefined;
            try {
                currentOrigin = await runGit(repoRoot, ['remote', 'get-url', 'origin']);
            } catch {
                currentOrigin = undefined;
            }

            const suggestedName = getSuggestedRepoName(repoRoot, currentOrigin);
            const repoName = await vscode.window.showInputBox({
                title: 'Connect project to Server',
                prompt: 'Enter the bare repository name on Server (the .git suffix is added automatically).',
                value: suggestedName,
                placeHolder: 'Example: Dev-Vault',
                validateInput: value => {
                    const trimmed = value.trim();
                    if (!trimmed) return 'Repository name cannot be empty.';
                    if (/[\\/\s]/.test(trimmed)) return 'Use the exact repository name without spaces or path separators.';
                    if (trimmed.endsWith('.git')) return 'Enter the name without the .git suffix.';
                    return undefined;
                }
            });
            if (repoName === undefined) return;

            const { host, gitRoot } = getServerConfig();
            if (!host) {
                await promptOpenServerSettings('xVSGravityTools.server.host', 'Server host');
                return;
            }

            const remoteUrl = `git@${host}:${gitRoot}/${repoName.trim()}.git`;

            if (currentOrigin === remoteUrl) {
                vscode.window.showInformationMessage(`Server is already configured as origin for ${path.basename(repoRoot)}.`);
                return;
            }

            let backupName: string | undefined;
            if (currentOrigin) {
                backupName = await nextBackupRemoteName(repoRoot);
                const choice = await vscode.window.showWarningMessage(
                    `This repository already has origin:\n${currentOrigin}\n\nReplace origin with Server? The existing remote will be preserved as "${backupName}". No commits will be pushed or pulled.`,
                    { modal: true },
                    'Preserve Existing & Set Server'
                );
                if (choice !== 'Preserve Existing & Set Server') return;
            }

            try {
                if (currentOrigin && backupName) {
                    await runGit(repoRoot, ['remote', 'rename', 'origin', backupName]);
                }

                try {
                    await runGit(repoRoot, ['remote', 'add', 'origin', remoteUrl]);
                } catch (error) {
                    if (currentOrigin && backupName) {
                        try {
                            await runGit(repoRoot, ['remote', 'rename', backupName, 'origin']);
                        } catch {
                            vscode.window.showErrorMessage(
                                `Could not configure Server, and automatic rollback failed. The previous origin is preserved as "${backupName}". Error: ${error instanceof Error ? error.message : String(error)}`
                            );
                            return;
                        }
                    }
                    throw error;
                }

                vscode.window.showInformationMessage(
                    `Server is now origin for ${path.basename(repoRoot)}. Existing remote: ${backupName ?? 'none'}. No files or commits were changed.`
                );
            } catch (error) {
                vscode.window.showErrorMessage(
                    `Could not configure Server origin: ${error instanceof Error ? error.message : String(error)}`
                );
            }
        }
    );

    context.subscriptions.push(command, vscode.commands.registerCommand('git-management.deleteServerRepository', deleteServerRepository));
}

function runServerAdmin(
    adminTarget: string,
    repoHelperPath: string,
    operation: '--list' | '--delete',
    repositoryName?: string
): Promise<string> {
    if (!/^\/[A-Za-z0-9._\/-]+$/.test(repoHelperPath) || repoHelperPath.includes('..')) {
        return Promise.reject(new Error('Invalid server repository helper path.'));
    }

    if (operation === '--delete' && (!repositoryName ||
        !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(repositoryName) ||
        repositoryName.includes('..') || repositoryName.endsWith('.'))) {
        return Promise.reject(new Error('Invalid Server repository name.'));
    }

    const remoteCommand = operation === '--list'
        ? `sudo -n ${repoHelperPath} --list`
        : `sudo -n ${repoHelperPath} --delete '${repositoryName}'`;

    return new Promise((resolve, reject) => {
        execFile(
            'ssh',
            [
                '-o', 'BatchMode=yes',
                '-o', 'ConnectTimeout=5',
                '-o', 'ServerAliveInterval=5',
                adminTarget,
                remoteCommand
            ],
            { windowsHide: true, timeout: 300000, maxBuffer: 1024 * 1024 },
            (error, stdout, stderr) => {
                if (error) {
                    const detail = (stderr || stdout || error.message).trim();
                    reject(new Error(detail || 'SSH command failed.'));
                    return;
                }
                resolve(stdout.trim());
            }
        );
    });
}

async function deleteServerRepository(): Promise<void> {
    const { adminTarget, gitRoot, repoHelperPath } = getServerConfig();
    if (!adminTarget) {
        await promptOpenServerSettings('xVSGravityTools.server.adminTarget', 'Server admin SSH target');
        return;
    }

    let output: string;
    try {
        output = await runServerAdmin(adminTarget, repoHelperPath, '--list');
    } catch (error) {
        const detail = error instanceof Error ? error.message : String(error);
        vscode.window.showErrorMessage(
            `Could not list repositories on Server. Verify SSH access for ${adminTarget} and install the Server Git repository manager. ${detail}`
        );
        return;
    }

    const repositories = output
        .split(/\r?\n/)
        .map(name => name.trim())
        .filter(name =>
            /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(name) &&
            !name.includes('..') &&
            !name.endsWith('.')
        );

    if (repositories.length === 0) {
        vscode.window.showInformationMessage('No bare Git repositories were found on Server.');
        return;
    }

    const selected = await vscode.window.showQuickPick(
        repositories.map(name => ({
            label: name,
            description: `${gitRoot}/${name}.git`,
            detail: 'Server bare repository'
        })),
        {
            title: 'Delete Repository from Server',
            placeHolder: 'Select the server-side repository to permanently delete',
            matchOnDescription: true,
            ignoreFocusOut: true
        }
    );
    if (!selected) return;

    const repositoryPath = `${gitRoot}/${selected.label}.git`;
    const confirmation = await vscode.window.showWarningMessage(
        `Permanently delete this repository from Server?\n\n${repositoryPath}\n\nThis removes the bare server repository only. Your local working copy and GitHub/other remotes will not be changed. This cannot be undone.`,
        { modal: true },
        'Permanently Delete from Server'
    );
    if (confirmation !== 'Permanently Delete from Server') return;

    try {
        const result = await runServerAdmin(adminTarget, repoHelperPath, '--delete', selected.label);
        vscode.window.showInformationMessage(
            `Deleted Server repository "${selected.label}". Local files and other remotes were not changed.`
        );
        if (result && !result.includes(`DELETED ${selected.label}`)) {
            console.log(`[xVSGravityTools] Server repository deletion response: ${result}`);
        }
    } catch (error) {
        const detail = error instanceof Error ? error.message : String(error);
        vscode.window.showErrorMessage(
            `Could not delete Server repository "${selected.label}": ${detail}`
        );
    }
}
