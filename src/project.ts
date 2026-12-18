import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import { execFile } from 'child_process';
import ignore from 'ignore';

// Only used when the project has no git
const NO_GIT_SKIP = new Set(['.git', 'node_modules']);

// Is there a .git here or in any parent folder?
function hasGit(dir: string): boolean {
  if (fs.existsSync(path.join(dir, '.git'))) return true;
  const parent = path.dirname(dir);
  return parent !== dir && hasGit(parent);
}

// Tracked files, relative to the folder
function gitFiles(cwd: string): Promise<string[]> {
  return new Promise((resolve, reject) => {
    execFile('git', ['ls-files', '-z'], { cwd, maxBuffer: 50 * 1024 * 1024 }, (err, stdout) => {
      if (err) reject(err);
      else resolve([...new Set(stdout.split('\0').filter(Boolean))]);
    });
  });
}

async function allFiles(root: vscode.Uri, dir = ''): Promise<string[]> {
  const out: string[] = [];
  const entries = await vscode.workspace.fs.readDirectory(vscode.Uri.joinPath(root, dir));
  for (const [name, type] of entries) {
    if (NO_GIT_SKIP.has(name)) continue;
    const rel = dir ? `${dir}/${name}` : name;
    if (type === vscode.FileType.Directory) out.push(...(await allFiles(root, rel)));
    else if (type === vscode.FileType.File) out.push(rel);
  }
  return out;
}

async function readMergeIgnore(root: vscode.Uri) {
  const rules = ignore();
  try {
    const bytes = await vscode.workspace.fs.readFile(vscode.Uri.joinPath(root, '.mergeignore'));
    rules.add(Buffer.from(bytes).toString('utf8'));
  } catch (e) {
    // a missing file is fine, but never carry on if it exists and can't be read
    if (!(e instanceof vscode.FileSystemError && e.code === 'FileNotFound')) throw e;
  }
  return rules;
}

async function saveProject() {
  const folders = vscode.workspace.workspaceFolders;
  if (!folders) {
    vscode.window.showWarningMessage('Open a folder first.');
    return;
  }
  const folder = folders.length === 1 ? folders[0] : await vscode.window.showWorkspaceFolderPick();
  if (!folder) return;
  const root = folder.uri;

  const target = await vscode.window.showSaveDialog({
    defaultUri: vscode.Uri.joinPath(root, 'merged.txt'),
  });
  if (!target) return;

  let files: string[];
  try {
    files = await gitFiles(root.fsPath);
  } catch (e) {
    // don't fall back to "all files" in a git project: that could leak secrets
    if (hasGit(root.fsPath)) {
      vscode.window.showErrorMessage(`Could not list git files: ${(e as Error).message}`);
      return;
    }
    files = await allFiles(root);
  }

  const rules = await readMergeIgnore(root);
  const parts: string[] = [];
  let binary = 0;
  let unreadable = 0;

  for (const rel of files.sort()) {
    if (path.posix.basename(rel) === '.mergeignore' || rules.ignores(rel)) continue;
    const uri = vscode.Uri.joinPath(root, rel);
    if (path.relative(uri.fsPath, target.fsPath) === '') continue; // the output file
    try {
      const stat = await vscode.workspace.fs.stat(uri);
      // skips submodules and symlinks (a link could point outside the project)
      if (stat.type !== vscode.FileType.File) continue;
      const bytes = await vscode.workspace.fs.readFile(uri);
      if (bytes.includes(0)) {
        binary++;
        continue;
      }
      parts.push(`=== ${rel} ===\n${Buffer.from(bytes).toString('utf8')}\n`);
    } catch {
      unreadable++; // e.g. tracked but deleted from disk
    }
  }

  if (parts.length === 0) {
    vscode.window.showWarningMessage('Nothing to merge.');
    return;
  }
  const text = parts.join('\n');
  await vscode.workspace.fs.writeFile(target, Buffer.from(text, 'utf8'));

  const tokens = Math.round(text.length / 4).toLocaleString();
  vscode.window.showInformationMessage(
    `Saved: ${parts.length} files, ~${tokens} tokens` +
      (binary ? `, skipped ${binary} binary` : '') +
      (unreadable ? `, ${unreadable} unreadable` : '')
  );
}

export function registerSaveProject() {
  // This section has no rows, so VS Code shows its tip instead
  const empty: vscode.TreeDataProvider<never> = {
    getChildren: () => [],
    getTreeItem: (item) => item,
  };
  const view = vscode.window.registerTreeDataProvider('mergeFiles.project', empty);
  const command = vscode.commands.registerCommand('mergeFiles.saveProject', async () => {
    try {
      await saveProject();
    } catch (e) {
      vscode.window.showErrorMessage(`Merge failed: ${(e as Error).message}`);
    }
  });
  return vscode.Disposable.from(command, view);
}