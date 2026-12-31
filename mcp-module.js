/**
 * Zero-dependency Live Sync Bridge, Windows-safe File Watcher, and Built-in MCP Server
 * for tools/shader-preview (sibling convention to tools/spine-preview).
 *
 * Exposes:
 *  - Streamable HTTP MCP: POST/GET/DELETE /mcp
 *  - Legacy SSE MCP:      GET /sse + POST /messages
 *  - Discovery info:      GET /api/mcp/info
 *  - Browser Bridge:      GET /api/bridge/events, POST /api/bridge/state, POST /api/bridge/focus, POST /api/bridge/reply
 */
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const SERVER_NAME = 'shader-preview';
const SERVER_VERSION = '1.0.0';
const SUPPORTED_PROTOCOLS = ['2025-03-26', '2024-11-05'];

function toPosix(p) {
  return String(p || '').replace(/\\/g, '/');
}

function isInsideDir(targetPath, rootDir) {
  const rel = path.relative(rootDir, targetPath);
  return !!(rel && !rel.startsWith('..') && !path.isAbsolute(rel));
}

function createMcpModule(opts) {
  const workspaceRoot = opts.workspaceRoot;
  const scanWorkspaceShaders = opts.scanWorkspaceShaders;
  const scanWorkspaceImages = opts.scanWorkspaceImages;
  const scanWorkspaceChunks = opts.scanWorkspaceChunks;
  const compiler = opts.compiler;
  const getPort = opts.getPort || (() => 4178);

  // Connected browser tabs
  const clients = new Map(); // clientId -> { clientId, windowIndex, res, state, focused, lastActiveAt, watchedFiles }
  const windowIndexMap = new Map(); // clientId -> #N
  let nextWindowIndex = 1;

  // Pending browser command RPCs
  const pendingCommands = new Map(); // requestId -> { resolve, reject, timer }

  // MCP sessions (Streamable HTTP + Legacy SSE)
  const mcpSessions = new Map(); // sessionId -> { id, res? }
  const legacySseSessions = new Map(); // sessionId -> { id, res }

  // Windows-safe parent-directory file watcher + stat-poll fallback
  const dirWatchers = new Map(); // dirAbs -> FSWatcher
  const watchedFiles = new Map(); // absPath -> { absPath, relPath, sig, debounceTimer }
  const selfWriteSuppress = new Map(); // absPath -> { expiresAt, source, originClientId }

  function getFileSig(absPath) {
    try {
      const st = fs.statSync(absPath);
      return `${st.mtimeMs}:${st.size}`;
    } catch (_) {
      return null;
    }
  }

  function sendSseEvent(res, eventName, dataObj) {
    try {
      res.write(`event: ${eventName}\ndata: ${JSON.stringify(dataObj)}\n\n`);
    } catch (_) {}
  }

  function broadcastToBrowsers(eventName, payload) {
    for (const c of clients.values()) {
      if (c.res) sendSseEvent(c.res, eventName, payload);
    }
  }

  function rebuildWatchers() {
    const neededFiles = new Map(); // absPath -> relPath
    for (const c of clients.values()) {
      const files = Array.isArray(c.watchedFiles) ? c.watchedFiles : [];
      for (const rel of files) {
        if (!rel) continue;
        const abs = path.resolve(workspaceRoot, rel);
        if (!isInsideDir(abs, workspaceRoot)) continue;
        neededFiles.set(abs, toPosix(path.relative(workspaceRoot, abs)));
      }
    }

    // Remove unneeded file entries
    for (const [abs, entry] of watchedFiles.entries()) {
      if (!neededFiles.has(abs)) {
        if (entry.debounceTimer) clearTimeout(entry.debounceTimer);
        watchedFiles.delete(abs);
      }
    }

    // Add new file entries
    for (const [abs, rel] of neededFiles.entries()) {
      if (!watchedFiles.has(abs)) {
        watchedFiles.set(abs, {
          absPath: abs,
          relPath: rel,
          sig: getFileSig(abs),
          debounceTimer: null
        });
      }
    }

    // Compute needed parent directories
    const neededDirs = new Set();
    for (const abs of watchedFiles.keys()) {
      neededDirs.add(path.dirname(abs));
    }

    for (const [dir, watcher] of dirWatchers.entries()) {
      if (!neededDirs.has(dir)) {
        try { watcher.close(); } catch (_) {}
        dirWatchers.delete(dir);
      }
    }

    for (const dir of neededDirs) {
      if (dirWatchers.has(dir)) continue;
      if (!fs.existsSync(dir)) continue;
      try {
        const w = fs.watch(dir, { persistent: false }, (_evt, filename) => {
          if (!filename) {
            pollWatchedFiles();
            return;
          }
          const abs = path.resolve(dir, filename.toString());
          const entry = watchedFiles.get(abs);
          if (entry) scheduleFileNotify(entry);
        });
        w.on('error', () => {});
        dirWatchers.set(dir, w);
      } catch (_) {}
    }
  }

  function scheduleFileNotify(entry) {
    if (entry.debounceTimer) clearTimeout(entry.debounceTimer);
    entry.debounceTimer = setTimeout(() => {
      entry.debounceTimer = null;
      const newSig = getFileSig(entry.absPath);
      if (!newSig || newSig === entry.sig) return;
      entry.sig = newSig;

      const sup = selfWriteSuppress.get(entry.absPath);
      let source = 'disk';
      let originClientId = null;
      if (sup && Date.now() < sup.expiresAt) {
        source = sup.source || 'self';
        originClientId = sup.originClientId || null;
      }

      const ext = path.extname(entry.relPath).toLowerCase();
      const kind = ext === '.effect' ? 'effect' : (ext === '.mtl' ? 'material' : 'image');
      broadcastToBrowsers('file-changed', {
        relPath: entry.relPath,
        kind,
        source,
        originClientId,
        mtimeMs: Date.now()
      });
    }, 180);
  }

  function pollWatchedFiles() {
    for (const entry of watchedFiles.values()) {
      const sig = getFileSig(entry.absPath);
      if (sig && sig !== entry.sig) {
        scheduleFileNotify(entry);
      }
    }
  }

  const pollTimer = setInterval(pollWatchedFiles, 1200);
  pollTimer.unref();

  const pingTimer = setInterval(() => {
    for (const c of clients.values()) {
      try { if (c.res) c.res.write(': ping\n\n'); } catch (_) {}
    }
    for (const s of legacySseSessions.values()) {
      try { if (s.res) s.res.write(': ping\n\n'); } catch (_) {}
    }
  }, 20000);
  pingTimer.unref();

  function atomicWriteTextWithBackup(absPath, content, meta) {
    const m = meta || {};
    let backupRelPath = null;
    if (fs.existsSync(absPath)) {
      const bakPath = absPath + '.bak';
      fs.copyFileSync(absPath, bakPath);
      backupRelPath = toPosix(path.relative(workspaceRoot, bakPath));
    }
    const tmpPath = `${absPath}.tmp.${process.pid}.${Date.now()}`;
    fs.writeFileSync(tmpPath, content, 'utf8');
    selfWriteSuppress.set(absPath, {
      expiresAt: Date.now() + 2500,
      source: m.source || 'mcp-apply',
      originClientId: m.originClientId || null
    });
    fs.renameSync(tmpPath, absPath);
    const entry = watchedFiles.get(absPath);
    if (entry) entry.sig = getFileSig(absPath);
    return { backupRelPath };
  }

  function resolveBrowserClient(selector) {
    const sel = selector || {};
    const list = Array.from(clients.values());
    if (list.length === 0) return null;

    if (sel.clientId) {
      const raw = String(sel.clientId).trim();
      const idxMatch = raw.match(/^#?(\d+)$/);
      if (idxMatch) {
        const idxNum = parseInt(idxMatch[1], 10);
        const byIdx = list.find((c) => c.windowIndex === idxNum);
        if (byIdx) return byIdx;
      }
      const exact = clients.get(raw);
      if (exact) return exact;
    }

    let pool = list;
    if (sel.path) {
      const needle = toPosix(sel.path).toLowerCase();
      const matched = pool.filter((c) => {
        const s = c.state || {};
        const ep = toPosix(s.effectRelPath || '').toLowerCase();
        const mp = toPosix(s.mtlRelPath || '').toLowerCase();
        return (ep && ep.includes(needle)) || (mp && mp.includes(needle));
      });
      if (matched.length > 0) pool = matched;
    }

    pool.sort((a, b) => {
      if (!!a.focused !== !!b.focused) return a.focused ? -1 : 1;
      return (b.lastActiveAt || 0) - (a.lastActiveAt || 0);
    });
    return pool[0] || null;
  }

  function sendBrowserCommand(client, action, payload, timeoutMs) {
    return new Promise((resolve, reject) => {
      if (!client || !client.res) {
        reject(new Error('No connected browser window. Open Shader Preview in a browser first.'));
        return;
      }
      const requestId = crypto.randomUUID();
      const timer = setTimeout(() => {
        pendingCommands.delete(requestId);
        reject(new Error(`Browser command "${action}" timed out`));
      }, timeoutMs || 12000);
      pendingCommands.set(requestId, { resolve, reject, timer });
      sendSseEvent(client.res, 'mcp-activity', { action, at: Date.now() });
      sendSseEvent(client.res, 'command', { requestId, action, payload: payload || {} });
    });
  }

  function readJsonBody(req) {
    return new Promise((resolve, reject) => {
      const chunks = [];
      let total = 0;
      req.on('data', (chunk) => {
        total += chunk.length;
        if (total > 32 * 1024 * 1024) {
          reject(new Error('Payload too large'));
          req.destroy();
          return;
        }
        chunks.push(chunk);
      });
      req.on('end', () => {
        try {
          const text = Buffer.concat(chunks).toString('utf8');
          resolve(text ? JSON.parse(text) : {});
        } catch (err) {
          reject(err);
        }
      });
      req.on('error', reject);
    });
  }

  function setCorsHeaders(res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Mcp-Session-Id, MCP-Protocol-Version, Accept');
    res.setHeader('Access-Control-Expose-Headers', 'Mcp-Session-Id');
  }

  // ===========================================================================
  // MCP Tool Definitions & Handlers
  // ===========================================================================
  const MCP_TOOLS = [
    {
      name: 'list_workspace_shaders',
      description: 'List all auto-scanned Cocos Creator 2.4.x .mtl materials and .effect shaders in the workspace.',
      inputSchema: {
        type: 'object',
        properties: {
          filter: { type: 'string', description: 'Optional substring filter on name or path' },
          kind: { type: 'string', enum: ['all', 'material', 'effect'], description: 'Filter by asset kind' }
        }
      }
    },
    {
      name: 'list_workspace_images',
      description: 'List auto-scanned project images (.png/.jpg/.webp) available for dynamic texture binding.',
      inputSchema: {
        type: 'object',
        properties: {
          filter: { type: 'string', description: 'Optional substring filter on filename or folder' },
          limit: { type: 'number', description: 'Max items to return (default 80)' }
        }
      }
    },
    {
      name: 'get_session_state',
      description: 'Return all connected Shader Preview browser windows, active shader/material, compile status, active uniforms/defines, and bound textures.',
      inputSchema: {
        type: 'object',
        properties: {
          clientId: { type: 'string', description: 'Optional window #N or clientId' }
        }
      }
    },
    {
      name: 'inspect_shader',
      description: 'Parse and inspect a Cocos 2.4.x .effect / .mtl from disk or active browser session (techniques, passes, blend states, properties, defines, transpiled GLSL1).',
      inputSchema: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Workspace-relative .effect or .mtl path (defaults to active browser shader)' },
          includeGlsl: { type: 'boolean', description: 'Include transpiled GLSL1 vert/frag strings' }
        }
      }
    },
    {
      name: 'control_viewer',
      description: 'Control the live Shader Preview browser window: load a shader/material, bind a dynamic workspace/builtin image, set uniforms/defines, control time/playback, switch view mode (preview/split/code), or trigger reload.',
      inputSchema: {
        type: 'object',
        properties: {
          clientId: { type: 'string' },
          loadShader: { type: 'string', description: 'Workspace-relative .mtl or .effect path or builtin id' },
          imagePath: { type: 'string', description: 'Workspace-relative image path to bind to texture (or samplerName)' },
          builtinTexture: { type: 'string', description: 'Built-in texture id: hero-emblem, flame-mask, text-label, uv-grid, rainbow-lut, noise, radial-glow, white, black' },
          samplerName: { type: 'string', description: 'Target sampler uniform name (default: texture)' },
          uniforms: { type: 'object', description: 'Map of uniformName -> number or [x,y,z,w]' },
          defines: { type: 'object', description: 'Map of DEFINE_NAME -> boolean' },
          time: { type: 'number', description: 'Set playback time in seconds' },
          playing: { type: 'boolean', description: 'Play or pause clock' },
          viewMode: { type: 'string', enum: ['preview', 'split', 'code'] },
          quadSize: { type: 'array', items: { type: 'number' }, description: '[width, height] override' },
          bg: { type: 'string', description: 'Background preset: checker, dark, gray, black, white, sky, green' }
        }
      }
    },
    {
      name: 'get_user_changes',
      description: 'Read current unsaved uniform/define/effect edits from the browser window.',
      inputSchema: {
        type: 'object',
        properties: {
          clientId: { type: 'string' }
        }
      }
    },
    {
      name: 'apply_user_changes',
      description: 'Save current browser material (.mtl) and/or effect (.effect) edits to disk atomically with .bak backup.',
      inputSchema: {
        type: 'object',
        properties: {
          clientId: { type: 'string' },
          target: { type: 'string', enum: ['both', 'material', 'effect'], description: 'What to save (default: both)' }
        }
      }
    },
    {
      name: 'capture_viewport',
      description: 'Capture the live rendered WebGL shader viewport as a PNG image (returned directly as MCP image content and optionally saved to workspace).',
      inputSchema: {
        type: 'object',
        properties: {
          clientId: { type: 'string' },
          savePath: { type: 'string', description: 'Optional workspace-relative PNG output path (e.g. temp/agent/shader_shot.png)' },
          time: { type: 'number', description: 'Optional time in seconds to step to before capturing' },
          bg: { type: 'string', description: 'Optional CSS background color (default transparent or active bg)' }
        }
      }
    }
  ];

  async function executeTool(name, args) {
    const a = args || {};

    if (name === 'list_workspace_shaders') {
      const scan = scanWorkspaceShaders();
      const filter = String(a.filter || '').toLowerCase();
      const kind = a.kind || 'all';
      const filtered = scan.items.filter((it) => {
        if (kind !== 'all' && it.kind !== kind) return false;
        if (!filter) return true;
        return it.name.toLowerCase().includes(filter) || it.relPath.toLowerCase().includes(filter) || (it.flavor || '').toLowerCase().includes(filter);
      });
      return {
        content: [{ type: 'text', text: JSON.stringify({ count: filtered.length, materialCount: scan.materialCount, effectCount: scan.effectCount, items: filtered }, null, 2) }]
      };
    }

    if (name === 'list_workspace_images') {
      const scan = scanWorkspaceImages();
      const filter = String(a.filter || '').toLowerCase();
      const limit = Math.max(1, Math.min(500, Number(a.limit) || 80));
      const filtered = scan.items.filter((it) => !filter || it.relPath.toLowerCase().includes(filter));
      return {
        content: [{ type: 'text', text: JSON.stringify({ total: filtered.length, returned: Math.min(filtered.length, limit), items: filtered.slice(0, limit) }, null, 2) }]
      };
    }

    if (name === 'get_session_state') {
      const windows = Array.from(clients.values()).map((c) => ({
        clientId: c.clientId,
        windowTag: 'W#' + c.windowIndex,
        focused: !!c.focused,
        lastActiveAt: c.lastActiveAt,
        state: c.state || null
      }));
      return {
        content: [{ type: 'text', text: JSON.stringify({ connectedWindows: windows.length, windows }, null, 2) }]
      };
    }

    if (name === 'inspect_shader') {
      let targetRel = a.path ? toPosix(a.path) : null;
      if (!targetRel) {
        const client = resolveBrowserClient(a);
        if (client && client.state) {
          targetRel = client.state.effectRelPath || client.state.mtlRelPath;
        }
      }
      if (!targetRel) {
        return { isError: true, content: [{ type: 'text', text: 'No shader path specified and no active browser session.' }] };
      }
      const abs = path.resolve(workspaceRoot, targetRel);
      if (!isInsideDir(abs, workspaceRoot) || !fs.existsSync(abs)) {
        return { isError: true, content: [{ type: 'text', text: 'Shader file not found: ' + targetRel }] };
      }

      let effectRel = targetRel;
      let mtlData = null;
      if (targetRel.toLowerCase().endsWith('.mtl')) {
        mtlData = compiler.parseMaterial(fs.readFileSync(abs, 'utf8'));
        const scan = scanWorkspaceShaders();
        const foundMtl = scan.items.find((it) => it.kind === 'material' && it.relPath === targetRel);
        effectRel = foundMtl && foundMtl.effectRelPath ? foundMtl.effectRelPath : null;
      }

      let parsedEffect = null;
      if (effectRel) {
        const effAbs = path.resolve(workspaceRoot, effectRel);
        if (isInsideDir(effAbs, workspaceRoot) && fs.existsSync(effAbs)) {
          parsedEffect = compiler.parseEffect(fs.readFileSync(effAbs, 'utf8'), { customChunks: scanWorkspaceChunks() });
        }
      }

      const summary = {
        path: targetRel,
        effectRelPath: effectRel,
        material: mtlData ? { name: mtlData.name, effectUuid: mtlData.effectUuid, defines: mtlData.defines, props: mtlData.props } : null,
        effect: parsedEffect ? {
          version: parsedEffect.version,
          yamlError: parsedEffect.yamlError,
          headerComments: parsedEffect.headerComments,
          techniques: parsedEffect.techniques.map((t) => ({
            name: t.name,
            passes: t.passes.map((p) => ({
              name: p.name,
              flavor: p.flavor,
              usesCcTime: p.usesCcTime,
              quadHint: p.quadHint,
              defines: p.defines,
              samplers: p.samplers,
              blendState: p.blendState,
              rasterizerState: p.rasterizerState,
              properties: p.properties,
              vsGlsl1: a.includeGlsl ? p.vsGlsl1 : undefined,
              fsGlsl1: a.includeGlsl ? p.fsGlsl1 : undefined
            }))
          }))
        } : null
      };
      return { content: [{ type: 'text', text: JSON.stringify(summary, null, 2) }] };
    }

    if (name === 'control_viewer') {
      const client = resolveBrowserClient(a);
      const reply = await sendBrowserCommand(client, 'control_viewer', a);
      return { content: [{ type: 'text', text: JSON.stringify(reply, null, 2) }] };
    }

    if (name === 'get_user_changes') {
      const client = resolveBrowserClient(a);
      const reply = await sendBrowserCommand(client, 'get_user_changes', a);
      return { content: [{ type: 'text', text: JSON.stringify(reply, null, 2) }] };
    }

    if (name === 'apply_user_changes') {
      const client = resolveBrowserClient(a);
      const reply = await sendBrowserCommand(client, 'get_user_changes', { includePayload: true });
      const target = a.target || 'both';
      const saved = [];
      if ((target === 'both' || target === 'material') && reply.mtlRelPath && reply.mtlDirty && reply.serializedMtl) {
        const abs = path.resolve(workspaceRoot, reply.mtlRelPath);
        if (isInsideDir(abs, workspaceRoot)) {
          const r = atomicWriteTextWithBackup(abs, reply.serializedMtl, { source: 'mcp-apply', originClientId: client.clientId });
          saved.push({ relPath: reply.mtlRelPath, backupRelPath: r.backupRelPath });
        }
      }
      if ((target === 'both' || target === 'effect') && reply.effectRelPath && reply.effectDirty && reply.effectSource) {
        const abs = path.resolve(workspaceRoot, reply.effectRelPath);
        if (isInsideDir(abs, workspaceRoot)) {
          const r = atomicWriteTextWithBackup(abs, reply.effectSource, { source: 'mcp-apply', originClientId: client.clientId });
          saved.push({ relPath: reply.effectRelPath, backupRelPath: r.backupRelPath });
        }
      }
      if (saved.length > 0) {
        await sendBrowserCommand(client, 'mark_saved', { saved });
      }
      return { content: [{ type: 'text', text: JSON.stringify({ saved, count: saved.length }, null, 2) }] };
    }

    if (name === 'capture_viewport') {
      const client = resolveBrowserClient(a);
      const reply = await sendBrowserCommand(client, 'capture_viewport', { time: a.time, bg: a.bg }, 15000);
      const dataUrl = reply && reply.dataUrl;
      if (!dataUrl || !dataUrl.startsWith('data:image/png;base64,')) {
        return { isError: true, content: [{ type: 'text', text: 'Failed to capture PNG from browser viewport.' }] };
      }
      const base64 = dataUrl.slice('data:image/png;base64,'.length);
      let savedRel = null;
      if (a.savePath) {
        const absOut = path.resolve(workspaceRoot, a.savePath);
        if (isInsideDir(absOut, workspaceRoot)) {
          fs.mkdirSync(path.dirname(absOut), { recursive: true });
          fs.writeFileSync(absOut, Buffer.from(base64, 'base64'));
          savedRel = toPosix(path.relative(workspaceRoot, absOut));
        }
      }
      return {
        content: [
          { type: 'text', text: JSON.stringify({ width: reply.width, height: reply.height, savedPath: savedRel, shader: reply.shader }) },
          { type: 'image', data: base64, mimeType: 'image/png' }
        ]
      };
    }

    return { isError: true, content: [{ type: 'text', text: 'Unknown tool: ' + name }] };
  }

  async function handleJsonRpc(msg) {
    if (!msg || typeof msg !== 'object') {
      return { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request' } };
    }
    const { id, method, params } = msg;
    if (method === 'notifications/initialized' || method === 'notifications/cancelled') {
      return null;
    }
    if (method === 'initialize') {
      const reqVer = (params && params.protocolVersion) || SUPPORTED_PROTOCOLS[0];
      const protocolVersion = SUPPORTED_PROTOCOLS.includes(reqVer) ? reqVer : SUPPORTED_PROTOCOLS[0];
      return {
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion,
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: SERVER_NAME, version: SERVER_VERSION }
        }
      };
    }
    if (method === 'ping') {
      return { jsonrpc: '2.0', id, result: {} };
    }
    if (method === 'tools/list') {
      return { jsonrpc: '2.0', id, result: { tools: MCP_TOOLS } };
    }
    if (method === 'tools/call') {
      try {
        const result = await executeTool(params && params.name, params && params.arguments);
        return { jsonrpc: '2.0', id, result };
      } catch (err) {
        return {
          jsonrpc: '2.0',
          id,
          result: { isError: true, content: [{ type: 'text', text: String(err && err.message ? err.message : err) }] }
        };
      }
    }
    return { jsonrpc: '2.0', id, error: { code: -32601, message: 'Method not found: ' + method } };
  }

  async function handleHttpRequest(req, res, parsedUrl) {
    const pathname = parsedUrl.pathname;

    if (req.method === 'OPTIONS' && (pathname === '/mcp' || pathname === '/sse' || pathname === '/messages' || pathname.startsWith('/api/'))) {
      setCorsHeaders(res);
      res.writeHead(204);
      res.end();
      return true;
    }

    // Discovery info for topbar Live·MCP modal
    if (pathname === '/api/mcp/info' && req.method === 'GET') {
      setCorsHeaders(res);
      const port = getPort();
      const base = `http://127.0.0.1:${port}`;
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({
        name: SERVER_NAME,
        version: SERVER_VERSION,
        port,
        endpoints: {
          webUi: base + '/',
          mcpHttp: base + '/mcp',
          mcpSse: base + '/sse'
        },
        connectedWindows: clients.size,
        watchedFiles: watchedFiles.size,
        tools: MCP_TOOLS.map((t) => t.name)
      }));
      return true;
    }

    // Browser Live Bridge SSE
    if (pathname === '/api/bridge/events' && req.method === 'GET') {
      setCorsHeaders(res);
      const clientId = parsedUrl.searchParams.get('clientId') || ('tab-' + crypto.randomBytes(4).toString('hex'));
      if (!windowIndexMap.has(clientId)) {
        windowIndexMap.set(clientId, nextWindowIndex++);
      }
      const winIdx = windowIndexMap.get(clientId);

      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-store, no-cache',
        Connection: 'keep-alive'
      });

      const entry = {
        clientId,
        windowIndex: winIdx,
        res,
        state: null,
        focused: true,
        lastActiveAt: Date.now(),
        watchedFiles: []
      };
      clients.set(clientId, entry);

      sendSseEvent(res, 'connected', {
        clientId,
        windowIndex: winIdx,
        windowTag: 'W#' + winIdx,
        port: getPort()
      });

      req.on('close', () => {
        const cur = clients.get(clientId);
        if (cur && cur.res === res) {
          clients.delete(clientId);
          rebuildWatchers();
        }
      });
      return true;
    }

    if (pathname === '/api/bridge/state' && req.method === 'POST') {
      setCorsHeaders(res);
      const body = await readJsonBody(req);
      const c = clients.get(body.clientId);
      if (c) {
        c.state = body.state || null;
        c.focused = body.focused !== undefined ? !!body.focused : c.focused;
        c.lastActiveAt = Date.now();
        if (Array.isArray(body.watchedFiles)) {
          c.watchedFiles = body.watchedFiles;
          rebuildWatchers();
        }
      }
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true }));
      return true;
    }

    if (pathname === '/api/bridge/focus' && req.method === 'POST') {
      setCorsHeaders(res);
      const body = await readJsonBody(req);
      const c = clients.get(body.clientId);
      if (c) {
        c.focused = !!body.focused;
        c.lastActiveAt = Date.now();
      }
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true }));
      return true;
    }

    if (pathname === '/api/bridge/reply' && req.method === 'POST') {
      setCorsHeaders(res);
      const body = await readJsonBody(req);
      const pending = pendingCommands.get(body.requestId);
      if (pending) {
        clearTimeout(pending.timer);
        pendingCommands.delete(body.requestId);
        if (body.error) pending.reject(new Error(body.error));
        else pending.resolve(body.result);
      }
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true }));
      return true;
    }

    // Streamable HTTP MCP endpoint
    if (pathname === '/mcp') {
      setCorsHeaders(res);
      if (req.method === 'DELETE') {
        const sid = req.headers['mcp-session-id'];
        if (sid) mcpSessions.delete(sid);
        res.writeHead(204);
        res.end();
        return true;
      }
      if (req.method === 'GET') {
        res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache' });
        res.write(': ready\n\n');
        return true;
      }
      if (req.method === 'POST') {
        const body = await readJsonBody(req);
        let sid = req.headers['mcp-session-id'];
        if (!sid) {
          sid = crypto.randomUUID();
          mcpSessions.set(sid, { id: sid });
        }
        res.setHeader('Mcp-Session-Id', sid);
        const reply = await handleJsonRpc(body);
        if (reply === null) {
          res.writeHead(202);
          res.end();
          return true;
        }
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify(reply));
        return true;
      }
    }

    // Legacy SSE MCP endpoints
    if (pathname === '/sse' && req.method === 'GET') {
      setCorsHeaders(res);
      const sid = crypto.randomUUID();
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive'
      });
      legacySseSessions.set(sid, { id: sid, res });
      res.write(`event: endpoint\ndata: /messages?sessionId=${sid}\n\n`);
      req.on('close', () => legacySseSessions.delete(sid));
      return true;
    }

    if (pathname === '/messages' && req.method === 'POST') {
      setCorsHeaders(res);
      const sid = parsedUrl.searchParams.get('sessionId');
      const session = legacySseSessions.get(sid);
      const body = await readJsonBody(req);
      const reply = await handleJsonRpc(body);
      if (session && reply) {
        session.res.write(`event: message\ndata: ${JSON.stringify(reply)}\n\n`);
      }
      res.writeHead(202);
      res.end();
      return true;
    }

    return false;
  }

  function close() {
    clearInterval(pollTimer);
    clearInterval(pingTimer);
    for (const w of dirWatchers.values()) {
      try { w.close(); } catch (_) {}
    }
    dirWatchers.clear();
    for (const p of pendingCommands.values()) {
      clearTimeout(p.timer);
      p.reject(new Error('Server closed'));
    }
    pendingCommands.clear();
    for (const c of clients.values()) {
      try { if (c.res) c.res.end(); } catch (_) {}
    }
    clients.clear();
  }

  return {
    handleHttpRequest,
    atomicWriteTextWithBackup,
    close
  };
}

module.exports = { createMcpModule };
