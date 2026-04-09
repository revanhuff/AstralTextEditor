// C++ IntelliSense via clangd (Language Server Protocol)
// Loaded dynamically from editor.js after Monaco is ready.

const CPP_EXTS = new Set(['cpp', 'cc', 'cxx', 'c', 'h', 'hpp', 'hxx']);

let lspReady = false;
let lspRequestId = 1;
const pending        = new Map(); // id -> { resolve, reject }
const openDocs       = new Map(); // filePath -> version number
const changeTimers   = new Map(); // filePath -> debounce timer id
const pendingChanges = new Map(); // filePath -> content not yet sent to clangd
const inflight       = new Map(); // cacheKey -> Promise<items[]>  (dedup requests)

function isCpp(filePath) {
    return CPP_EXTS.has(filePath.split('.').pop().toLowerCase());
}

function langId(filePath) {
    return filePath.split('.').pop().toLowerCase() === 'c' ? 'c' : 'cpp';
}

// Build a file:/// URI from an absolute path
function fileUri(filePath) {
    return 'file://' + filePath.replace(/\\/g, '/');
}

// ── JSON-RPC transport ────────────────────────────────────────────────────────

function sendRequest(method, params) {
    return new Promise((resolve, reject) => {
        const id = lspRequestId++;
        pending.set(id, { resolve, reject });
        window.lsp.send({ jsonrpc: '2.0', id, method, params });
    });
}

function sendNotification(method, params) {
    window.lsp.send({ jsonrpc: '2.0', method, params });
}

// ── Message dispatch ─────────────────────────────────────────────────────────

function handleServerMessage(msg) {
    // Response to one of our requests
    if (msg.id != null && pending.has(msg.id)) {
        const { resolve, reject } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) reject(msg.error);
        else resolve(msg.result ?? null);
        return;
    }
    // Push notification from server
    if (msg.method === 'textDocument/publishDiagnostics') {
        applyDiagnostics(msg.params);
    }
}

// ── Diagnostics ───────────────────────────────────────────────────────────────

function applyDiagnostics({ uri, diagnostics, version }) {
    const filePath = uri.replace(/^file:\/\//, '');
    const currentVersion = openDocs.get(filePath);
    if (version != null && currentVersion != null && version < currentVersion) return;
    const SEV = [
        , // index 0 unused (LSP starts at 1)
        monaco.MarkerSeverity.Error,
        monaco.MarkerSeverity.Warning,
        monaco.MarkerSeverity.Info,
        monaco.MarkerSeverity.Hint,
    ];
    for (const model of monaco.editor.getModels()) {
        if (model.uri.toString() !== uri) continue;
        monaco.editor.setModelMarkers(model, 'clangd', diagnostics.map(d => ({
            severity: SEV[d.severity] ?? monaco.MarkerSeverity.Hint,
            message: d.message,
            source: d.source || 'clangd',
            startLineNumber: d.range.start.line + 1,
            startColumn: d.range.start.character + 1,
            endLineNumber: d.range.end.line + 1,
            endColumn: d.range.end.character + 1,
        })));
        break;
    }
}

// ── LSP lifecycle ─────────────────────────────────────────────────────────────

async function lspInit(rootPath) {
    if (lspReady || !rootPath) return;

    const ok = await window.lsp.start(rootPath);
    if (!ok) {
        console.warn('[LSP] clangd not found — C++ IntelliSense unavailable');
        return;
    }

    window.lsp.onMessage(handleServerMessage);

    const rootUri = fileUri(rootPath);
    await sendRequest('initialize', {
        processId: null,
        rootUri,
        capabilities: {
            textDocument: {
                synchronization: { dynamicRegistration: false },
                completion: {
                    completionItem: {
                        snippetSupport: false,
                        documentationFormat: ['plaintext'],
                    },
                },
                hover:          { contentFormat: ['markdown', 'plaintext'] },
                signatureHelp:  { signatureInformation: { documentationFormat: ['plaintext'] } },
                definition:     {},
                publishDiagnostics: { versionSupport: true },
            },
            workspace: {
                workspaceFolders: true,  // Let clangd know the full project scope
                symbol:           {},    // Enable cross-file symbol search
            },
        },
        workspaceFolders: [{ uri: rootUri, name: rootPath.split(/[\\/]/).pop() }],
    });

    sendNotification('initialized', {});
    lspReady = true;

    // Sync any files that were already open before LSP started
    if (window.openFiles) {
        for (const [filePath, fileData] of window.openFiles) {
            if (isCpp(filePath) && fileData.model) {
                lspDidOpen(filePath, fileData.model.getValue());
            }
        }
    }

    registerProviders();
}

// ── Document sync ─────────────────────────────────────────────────────────────

function lspDidOpen(filePath, content) {
    if (!lspReady || openDocs.has(filePath)) return;
    openDocs.set(filePath, 1);
    sendNotification('textDocument/didOpen', {
        textDocument: {
            uri: fileUri(filePath),
            languageId: langId(filePath),
            version: 1,
            text: content,
        },
    });
}

// Immediately flush any buffered change for filePath to clangd.
function flushChange(filePath) {
    if (!pendingChanges.has(filePath)) return;
    const content = pendingChanges.get(filePath);
    pendingChanges.delete(filePath);
    clearTimeout(changeTimers.get(filePath));
    changeTimers.delete(filePath);
    const version = (openDocs.get(filePath) ?? 0) + 1;
    openDocs.set(filePath, version);
    sendNotification('textDocument/didChange', {
        textDocument: { uri: fileUri(filePath), version },
        contentChanges: [{ text: content }],
    });
}

function lspDidChange(filePath, content) {
    if (!lspReady || !openDocs.has(filePath)) return;
    pendingChanges.set(filePath, content);
    clearTimeout(changeTimers.get(filePath));
    changeTimers.set(filePath, setTimeout(() => flushChange(filePath), 250));
}

function lspDidClose(filePath) {
    if (!lspReady || !openDocs.has(filePath)) return;
    clearTimeout(changeTimers.get(filePath));
    changeTimers.delete(filePath);
    pendingChanges.delete(filePath);
    openDocs.delete(filePath);
    sendNotification('textDocument/didClose', {
        textDocument: { uri: fileUri(filePath) },
    });
}

// ── Shared completion fetching ────────────────────────────────────────────────
// Both the popup provider and the inline provider call this. Identical
// (uri, line, col) requests are deduplicated so clangd only gets one RPC.

async function fetchCompletions(model, position) {
    if (!lspReady) return [];

    const key = `${model.uri}:${position.lineNumber}:${position.column}`;
    if (inflight.has(key)) return inflight.get(key);

    const promise = sendRequest('textDocument/completion', {
        textDocument: { uri: model.uri.toString() },
        position: lspPos(position),
    }).then(res => {
        inflight.delete(key);
        if (!res) return [];
        return Array.isArray(res) ? res : (res.items ?? []);
    }).catch(() => {
        inflight.delete(key);
        return [];
    });

    inflight.set(key, promise);
    return promise;
}

// ── Monaco provider registration ──────────────────────────────────────────────

function lspKindToMonaco(k) {
    const K = monaco.languages.CompletionItemKind;
    const MAP = {
        1: K.Text,       2: K.Method,     3: K.Function,  4: K.Constructor,
        5: K.Field,      6: K.Variable,   7: K.Class,     8: K.Interface,
        9: K.Module,    10: K.Property,  14: K.Keyword,  15: K.Snippet,
       17: K.File,      18: K.Reference, 21: K.Constant, 22: K.Struct,
       23: K.EnumMember,
    };
    return MAP[k] ?? K.Text;
}

function lspPos(monacoPos) {
    return { line: monacoPos.lineNumber - 1, character: monacoPos.column - 1 };
}

function docStr(doc) {
    if (!doc) return '';
    return typeof doc === 'string' ? doc : (doc.value ?? '');
}

function registerProviders() {
    for (const lang of ['cpp', 'c']) {

        // ── Popup completions ─────────────────────────────────────────────────
        monaco.languages.registerCompletionItemProvider(lang, {
            triggerCharacters: ['.', '>', ':', '"', '<', '/'],
            async provideCompletionItems(model, position) {
                try {
                    const items = await fetchCompletions(model, position);
                    return {
                        suggestions: items.map(item => ({
                            label:         item.label,
                            kind:          lspKindToMonaco(item.kind),
                            detail:        item.detail ?? '',
                            documentation: docStr(item.documentation),
                            insertText:    item.insertText ?? item.label,
                            range:         undefined,
                        })),
                    };
                } catch { return { suggestions: [] }; }
            },
        });

        // ── Inline ghost-text completions ─────────────────────────────────────
        // Shows the top clangd suggestion as greyed-out text à la VS Code.
        // Accepting with Tab inserts the full completion.
        monaco.languages.registerInlineCompletionsProvider(lang, {
            async provideInlineCompletions(model, position) {
                try {
                    const items = await fetchCompletions(model, position);
                    if (!items.length) return { items: [] };

                    const wordUntil  = model.getWordUntilPosition(position);
                    const typedWord  = wordUntil.word;
                    const insertText = items[0].insertText ?? items[0].label;

                    // Only show if the completion is a prefix-match of what's typed.
                    if (typedWord && !insertText.toLowerCase().startsWith(typedWord.toLowerCase())) {
                        return { items: [] };
                    }

                    // Don't show ghost text if it adds nothing new.
                    const suffix = insertText.slice(typedWord.length);
                    if (!suffix) return { items: [] };

                    // Range covers the partial word already typed; Tab replaces it.
                    const range = new monaco.Range(
                        position.lineNumber, wordUntil.startColumn || position.column,
                        position.lineNumber, position.column,
                    );

                    return { items: [{ insertText, range }] };
                } catch { return { items: [] }; }
            },
            freeInlineCompletions() {},
            disposeInlineCompletions() {},
        });

        // ── Hover ─────────────────────────────────────────────────────────────
        monaco.languages.registerHoverProvider(lang, {
            async provideHover(model, position) {
                if (!lspReady) return null;
                try {
                    const res = await sendRequest('textDocument/hover', {
                        textDocument: { uri: model.uri.toString() },
                        position: lspPos(position),
                    });
                    if (!res?.contents) return null;
                    let text = '';
                    if (Array.isArray(res.contents)) {
                        text = res.contents.map(c => typeof c === 'string' ? c : c.value).join('\n\n');
                    } else {
                        text = docStr(res.contents);
                    }
                    return { contents: [{ value: '```cpp\n' + text + '\n```' }] };
                } catch { return null; }
            },
        });

        // ── Go to Definition ──────────────────────────────────────────────────
        monaco.languages.registerDefinitionProvider(lang, {
            async provideDefinition(model, position) {
                if (!lspReady) return null;
                try {
                    const res = await sendRequest('textDocument/definition', {
                        textDocument: { uri: model.uri.toString() },
                        position: lspPos(position),
                    });
                    if (!res) return null;
                    return (Array.isArray(res) ? res : [res]).map(loc => ({
                        uri: monaco.Uri.parse(loc.uri),
                        range: {
                            startLineNumber: loc.range.start.line + 1,
                            startColumn:     loc.range.start.character + 1,
                            endLineNumber:   loc.range.end.line + 1,
                            endColumn:       loc.range.end.character + 1,
                        },
                    }));
                } catch { return null; }
            },
        });

        // ── Signature Help ────────────────────────────────────────────────────
        monaco.languages.registerSignatureHelpProvider(lang, {
            signatureHelpTriggerCharacters: ['(', ','],
            async provideSignatureHelp(model, position) {
                if (!lspReady) return null;
                try {
                    const res = await sendRequest('textDocument/signatureHelp', {
                        textDocument: { uri: model.uri.toString() },
                        position: lspPos(position),
                    });
                    if (!res?.signatures?.length) return null;
                    return {
                        value: {
                            signatures: res.signatures.map(s => ({
                                label:         s.label,
                                documentation: docStr(s.documentation),
                                parameters:    (s.parameters ?? []).map(p => ({
                                    label:         p.label,
                                    documentation: docStr(p.documentation),
                                })),
                            })),
                            activeSignature: res.activeSignature ?? 0,
                            activeParameter: res.activeParameter ?? 0,
                        },
                        dispose() {},
                    };
                } catch { return null; }
            },
        });
    }
}

// ── Exports ───────────────────────────────────────────────────────────────────
window.lspInit      = lspInit;
window.lspDidOpen   = lspDidOpen;
window.lspDidChange = lspDidChange;
window.lspDidClose  = lspDidClose;
