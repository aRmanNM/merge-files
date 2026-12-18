# Merge Files for AI

A small VS Code extension. Collect files and code snippets, then copy or save them as one text for AI chats.

## Why

If you use the free version of Claude, ChatGPT or a similar chat assistant, you often can't give it direct access to your project, and file uploads are limited. This extension lets you pick the files or code you want and merge them into one paste or one file, with a token estimate so you know if it fits.

## Install

1. Download the latest `.vsix` file from the [Releases page](https://github.com/armannm/merge-files/releases).
2. Install it in VS Code, either way:
   - Open the **Extensions** view, click the `...` menu at the top, choose **Install from VSIX...** and select the file.
   - Or run: `code --install-extension merge-files-<version>.vsix`
3. Reload VS Code if asked. A **Merge Files** icon appears in the Activity Bar.

## Features

The **Merge Files** panel has two sections. Their buttons are in each section's title bar (move the mouse over the title to see them).

### Basket

Hand-pick what you want to send.

- Right-click files or folders in the Explorer: **Add to Merge Basket**. Folders add every file inside (skipping `node_modules`, `.git`, `dist`, `build` and `out`).
- Select code in an editor and right-click: **Add Selection to Merge Basket**. Folded blocks are included in full.
- Review the list, and remove items with the ✕ on each row.
- Use the title bar buttons to **copy** the merged text to the clipboard, **save** it to a file, or **clear** the basket.
- Binary files and files over 200 KB are skipped.

### Whole Project

Merge everything in one click.

- Click **Save Whole Project to File** in the section's title bar and choose where to save.
- In a git project, only files **tracked by git** are included. Without git, all files are included except `.git` and `node_modules`.
- Binary files and symlinks are skipped, and so are the output file and `.mergeignore` itself.
- When it finishes it shows the number of files and a rough token estimate (characters ÷ 4).
- Your basket is not touched.

Tracked files are merged whatever their name or size, so make sure no secrets (such as `.env` files) are committed, or leave them out with `.mergeignore`.

#### Tip: .mergeignore

Add a `.mergeignore` file to your project root to leave files and folders out of the whole-project merge. It uses `.gitignore` syntax:

```
package-lock.json
docs/
*.svg
.env*
```

## Development

You need [Node.js](https://nodejs.org) and VS Code.

```bash
npm install        # install dependencies
npm run compile    # build into out/
npm run watch      # rebuild on every change
```

To try the extension, open the project in VS Code and press **F5**. A test window opens with the extension loaded.

To build a `.vsix` file for a release:

```bash
npx @vscode/vsce package
```

This creates `merge-files-<version>.vsix` in the project folder.

## License

MIT