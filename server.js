#!/usr/bin/env node
/**
 * Zero-dependency local HTTP server for tools/shader-preview (Cocos Creator 2.4.x).
 * Serves the web app, auto-scans workspace .effect / .mtl / image assets,
 * provides atomic .bak disk save, Windows-safe file watching, and built-in MCP.
 *
 * Usage:
 *   node tools/shader-preview/server.js [--port 4178] [--no-open]
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const compiler = require('./cocos24-compiler');
const { createMcpModule } = require('./mcp-module');

const TOOL_DIR = __dirname;
const WORKSPACE_ROOT = path.resolve(TOOL_DIR, '..', '..');

const args = process.argv.slice(2);
const noOpen = args.includes('--no-open');
let requestedPort = parseInt(process.env.PORT || '4178', 10) || 4178;
const portFlagIdx = args.indexOf('--port');
if (portFlagIdx >= 0 && args[portFlagIdx + 1]) {
  requestedPort = parseInt(args[portFlagIdx + 1], 10) || requestedPort;
}
let activePort = requestedPort;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.effect': 'text/plain; charset=utf-8',
  '.mtl': 'application/json; charset=utf-8',
  '.inc': 'text/plain; charset=utf-8',
  '.chunk': 'text/plain; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

const IMAGE_EXTS = new Set(['.png', '.webp', '.jpg', '.jpeg']);
const CHUNK_EXTS = new Set(['.inc', '.chunk']);
const SCAN_ROOTS = ['assets', 'temp'];

function toPosix(p) {
  return String(p || '').replace(/\\/g, '/');
}

function getStem(name) {
  const ext = path.extname(name);
  return ext ? name.slice(0, -ext.length) : name;
}

function isInsideDir(targetPath, rootDir) {
  const rel = path.relative(rootDir, targetPath);
  return !!(rel && !rel.startsWith('..') && !path.isAbsolute(rel));
}

function readMetaUuid(filePath) {
  try {
    const metaPath = filePath + '.meta';
    if (!fs.existsSync(metaPath)) return null;
    const raw = fs.readFileSync(metaPath, 'utf8');
    const m = raw.match(/"uuid"\s*:\s*"([^"]+)"/);
    return m ? m[1] : null;
  } catch (_) {
    return null;
  }
}

/**
 * Fast zero-dependency image header dimension reader (PNG / JPEG / WebP).
 */
function readImageDimensionsQuick(filePath, ext) {
  let fd;
  try {
    fd = fs.openSync(filePath, 'r');
    const buf = Buffer.alloc(4096);
    const n = fs.readSync(fd, buf, 0, buf.length, 0);
    fs.closeSync(fd);
    fd = null;

    if (ext === '.png' && n >= 24 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
      return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
    }
    if ((ext === '.jpg' || ext === '.jpeg') && n >= 4 && buf[0] === 0xff && buf[1] === 0xd8) {
      let off = 2;
      while (off + 9 < n) {
        if (buf[off] !== 0xff) break;
        const marker = buf[off + 1];
        if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
          return { width: buf.readUInt16BE(off + 7), height: buf.readUInt16BE(off + 5) };
        }
        const len = buf.readUInt16BE(off + 2);
        if (len < 2) break;
        off += 2 + len;
      }
    }
    if (ext === '.webp' && n >= 30 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
      const chunk = buf.toString('ascii', 12, 16);
      if (chunk === 'VP8X' && n >= 30) {
        const w = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
        const h = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
        return { width: w, height: h };
      }
      if (chunk === 'VP8 ' && n >= 30) {
        return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
      }
      if (chunk === 'VP8L' && n >= 25) {
        const bits = buf.readUInt32LE(21);
        return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
      }
    }
  } catch (_) {
    if (fd !== null && fd !== undefined) {
      try { fs.closeSync(fd); } catch (_2) {}
    }
  }
  return { width: 0, height: 0 };
}

/**
 * Scan workspace for custom .inc / .chunk shader includes.
 */
function scanWorkspaceChunks() {
  const chunks = {};
  function walk(dir) {
    let entries;
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (_) { return; }
    for (const e of entries) {
      if (e.name.startsWith('.') || e.name === 'node_modules') continue;
      const full = path.join(dir, e.name);
      if (e.isDirectory()) {
        walk(full);
      } else if (e.isFile()) {
        const ext = path.extname(e.name).toLowerCase();
        if (CHUNK_EXTS.has(ext)) {
          try {
            const stem = getStem(e.name);
            chunks[stem] = fs.readFileSync(full, 'utf8');
            chunks[e.name] = chunks[stem];
          } catch (_) {}
        }
      }
    }
  }
  for (const sub of SCAN_ROOTS) {
    const abs = path.join(WORKSPACE_ROOT, sub);
    if (fs.existsSync(abs)) walk(abs);
  }
  return chunks;
}

/**
 * Auto-scan workspace for all Cocos .effect & .mtl files and resolve UUID links.
 */
function scanWorkspaceShaders() {
  const effectFiles = [];
  const mtlFiles = [];
  const customChunks = scanWorkspaceChunks();

  function walk(dir) {
    let entries;
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (_) { return; }
    for (const e of entries) {
      if (e.name.startsWith('.') || e.name === 'node_modules') continue;
      const full = path.join(dir, e.name);
      if (e.isDirectory()) {
        walk(full);
      } else if (e.isFile()) {
        const ext = path.extname(e.name).toLowerCase();
        if (ext === '.effect') effectFiles.push(full);
        else if (ext === '.mtl') mtlFiles.push(full);
      }
    }
  }

  for (const sub of SCAN_ROOTS) {
    const abs = path.join(WORKSPACE_ROOT, sub);
    if (fs.existsSync(abs)) walk(abs);
  }

  // Build effect index by UUID and by folder+stem
  const effectByUuid = new Map();
  const effectByStemDir = new Map();
  const effectByRel = new Map();
  const effects = [];

  for (const full of effectFiles) {
    const relPath = toPosix(path.relative(WORKSPACE_ROOT, full));
    const folder = toPosix(path.relative(WORKSPACE_ROOT, path.dirname(full)));
    const fileName = path.basename(full);
    const stem = getStem(fileName);
    const uuid = readMetaUuid(full);
    let summary = {
      version: '2.4.x',
      flavor: 'sprite',
      propertyCount: 0,
      defineCount: 0,
      usesCcTime: false,
      quadHint: null,
      samplers: [],
      headerComment: ''
    };
    try {
      const src = fs.readFileSync(full, 'utf8');
      const parsed = compiler.parseEffect(src, { customChunks });
      const pass0 = parsed.techniques[0] && parsed.techniques[0].passes[0];
      summary.version = parsed.version;
      summary.headerComment = (parsed.headerComments && parsed.headerComments[0]) || '';
      if (pass0) {
        summary.flavor = pass0.flavor;
        summary.propertyCount = pass0.properties.filter((p) => !p.isSampler).length;
        summary.defineCount = pass0.defines.length;
        summary.usesCcTime = !!pass0.usesCcTime;
        summary.quadHint = pass0.quadHint;
        summary.samplers = pass0.samplers;
      }
    } catch (_) {}

    const item = {
      id: 'effect:' + relPath,
      kind: 'effect',
      name: stem,
      fileName,
      folder,
      relPath,
      effectRelPath: relPath,
      effectUrl: '/workspace-file?path=' + encodeURIComponent(relPath),
      effectUuid: uuid,
      mtlRelPath: null,
      mtlUrl: null,
      mtlName: null,
      builtinEffectId: null,
      version: summary.version,
      flavor: summary.flavor,
      propertyCount: summary.propertyCount,
      defineCount: summary.defineCount,
      usesCcTime: summary.usesCcTime,
      quadHint: summary.quadHint,
      samplers: summary.samplers,
      headerComment: summary.headerComment,
      linkedMaterials: []
    };

    effects.push(item);
    effectByRel.set(relPath, item);
    if (uuid) effectByUuid.set(uuid, item);
    effectByStemDir.set((folder + '/' + stem).toLowerCase(), item);
  }

  // Build materials and link to matching .effect (UUID -> builtin UUID -> stem fallback)
  const items = [];
  const pairedEffectRels = new Set();

  for (const full of mtlFiles) {
    const relPath = toPosix(path.relative(WORKSPACE_ROOT, full));
    const folder = toPosix(path.relative(WORKSPACE_ROOT, path.dirname(full)));
    const fileName = path.basename(full);
    const stem = getStem(fileName);
    let parsedMtl = null;
    try {
      const raw = fs.readFileSync(full, 'utf8');
      parsedMtl = compiler.parseMaterial(raw);
    } catch (_) {
      continue;
    }

    let matchedEffect = null;
    let builtinEffect = null;
    if (parsedMtl.effectUuid && effectByUuid.has(parsedMtl.effectUuid)) {
      matchedEffect = effectByUuid.get(parsedMtl.effectUuid);
    } else if (parsedMtl.effectUuid && compiler.BUILTIN_UUID_MAP[parsedMtl.effectUuid]) {
      builtinEffect = compiler.BUILTIN_UUID_MAP[parsedMtl.effectUuid];
    } else if (effectByStemDir.has((folder + '/' + stem).toLowerCase())) {
      matchedEffect = effectByStemDir.get((folder + '/' + stem).toLowerCase());
    }

    if (matchedEffect) {
      pairedEffectRels.add(matchedEffect.relPath);
      matchedEffect.linkedMaterials.push(relPath);
    }

    const defineKeys = Object.keys(parsedMtl.defines || {}).filter((k) => parsedMtl.defines[k]);
    const propKeys = Object.keys(parsedMtl.props || {});

    items.push({
      id: 'mtl:' + relPath,
      kind: 'material',
      name: parsedMtl.name || stem,
      fileName,
      folder,
      relPath,
      mtlRelPath: relPath,
      mtlUrl: '/workspace-file?path=' + encodeURIComponent(relPath),
      mtlUuid: readMetaUuid(full),
      effectRelPath: matchedEffect ? matchedEffect.relPath : null,
      effectUrl: matchedEffect ? matchedEffect.effectUrl : null,
      effectName: matchedEffect ? matchedEffect.name : (builtinEffect ? builtinEffect.name : 'Unresolved'),
      effectUuid: parsedMtl.effectUuid,
      builtinEffectId: builtinEffect ? builtinEffect.id : null,
      version: matchedEffect ? matchedEffect.version : '2.4.x',
      flavor: matchedEffect ? matchedEffect.flavor : (builtinEffect && builtinEffect.name.includes('spine') ? 'spine' : 'sprite'),
      propertyCount: matchedEffect ? matchedEffect.propertyCount : propKeys.length,
      defineCount: matchedEffect ? matchedEffect.defineCount : defineKeys.length,
      activeDefines: defineKeys,
      usesCcTime: matchedEffect ? matchedEffect.usesCcTime : false,
      quadHint: matchedEffect ? matchedEffect.quadHint : null,
      samplers: matchedEffect ? matchedEffect.samplers : ['texture'],
      headerComment: matchedEffect ? matchedEffect.headerComment : ''
    });
  }

  // Also include standalone .effect items (and flag whether paired with .mtl)
  for (const eff of effects) {
    items.push({
      id: eff.id,
      kind: 'effect',
      name: eff.name,
      fileName: eff.fileName,
      folder: eff.folder,
      relPath: eff.relPath,
      effectRelPath: eff.relPath,
      effectUrl: eff.effectUrl,
      effectName: eff.name,
      effectUuid: eff.effectUuid,
      mtlRelPath: eff.linkedMaterials[0] || null,
      mtlUrl: eff.linkedMaterials[0] ? ('/workspace-file?path=' + encodeURIComponent(eff.linkedMaterials[0])) : null,
      builtinEffectId: null,
      paired: pairedEffectRels.has(eff.relPath),
      version: eff.version,
      flavor: eff.flavor,
      propertyCount: eff.propertyCount,
      defineCount: eff.defineCount,
      usesCcTime: eff.usesCcTime,
      quadHint: eff.quadHint,
      samplers: eff.samplers,
      headerComment: eff.headerComment
    });
  }

  items.sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === 'material' ? -1 : 1;
    return a.relPath.localeCompare(b.relPath);
  });

  return {
    root: WORKSPACE_ROOT,
    materialCount: items.filter((i) => i.kind === 'material').length,
    effectCount: effects.length,
    chunkCount: Object.keys(customChunks).length,
    items
  };
}

/**
 * Auto-scan workspace for dynamic preview images (.png, .jpg, .jpeg, .webp).
 */
function scanWorkspaceImages() {
  const images = [];
  const folderCounts = new Map();

  function walk(dir) {
    let entries;
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (_) { return; }
    for (const e of entries) {
      if (e.name.startsWith('.') || e.name === 'node_modules') continue;
      const full = path.join(dir, e.name);
      if (e.isDirectory()) {
        walk(full);
      } else if (e.isFile()) {
        const ext = path.extname(e.name).toLowerCase();
        if (!IMAGE_EXTS.has(ext)) continue;
        let size = 0;
        try { size = fs.statSync(full).size; } catch (_) {}
        const dims = readImageDimensionsQuick(full, ext);
        const relPath = toPosix(path.relative(WORKSPACE_ROOT, full));
        const folder = toPosix(path.relative(WORKSPACE_ROOT, path.dirname(full)));
        const topGroup = folder.split('/').slice(0, 3).join('/');
        folderCounts.set(topGroup, (folderCounts.get(topGroup) || 0) + 1);

        images.push({
          name: getStem(e.name),
          fileName: e.name,
          ext,
          folder,
          topGroup,
          relPath,
          size,
          width: dims.width,
          height: dims.height,
          url: '/workspace-file?path=' + encodeURIComponent(relPath)
        });
      }
    }
  }

  for (const sub of SCAN_ROOTS) {
    const abs = path.join(WORKSPACE_ROOT, sub);
    if (fs.existsSync(abs)) walk(abs);
  }

  images.sort((a, b) => a.relPath.localeCompare(b.relPath));
  const folders = Array.from(folderCounts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return {
    root: WORKSPACE_ROOT,
    count: images.length,
    folders,
    items: images
  };
}

function sendFile(res, filePath, noStore) {
  const ext = path.extname(filePath).toLowerCase();
  const mime = MIME_TYPES[ext] || 'application/octet-stream';
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(err.code === 'ENOENT' ? 404 : 500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(err.code === 'ENOENT' ? 'Not found' : 'Internal server error');
      return;
    }
    res.writeHead(200, {
      'Content-Type': mime,
      'Cache-Control': noStore ? 'no-store, no-cache, must-revalidate' : 'no-cache'
    });
    res.end(data);
  });
}

function readJsonBody(req, maxBytes) {
  const limit = maxBytes || 16 * 1024 * 1024;
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > limit) {
        reject(new Error('Request body too large'));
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

const mcpModule = createMcpModule({
  workspaceRoot: WORKSPACE_ROOT,
  scanWorkspaceShaders,
  scanWorkspaceImages,
  scanWorkspaceChunks,
  compiler,
  getPort: () => activePort
});

async function handleRequest(req, res) {
  const parsedUrl = new URL(req.url, 'http://127.0.0.1');
  const pathname = parsedUrl.pathname;

  // Built-in MCP (/mcp, /sse, /messages), Discovery (/api/mcp/info), Live Bridge (/api/bridge/*)
  try {
    const handled = await mcpModule.handleHttpRequest(req, res, parsedUrl);
    if (handled) return;
  } catch (err) {
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: String(err && err.message ? err.message : err) }));
    }
    return;
  }

  if (pathname === '/api/workspace-shaders') {
    const data = scanWorkspaceShaders();
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(data));
    return;
  }

  if (pathname === '/api/workspace-images') {
    const data = scanWorkspaceImages();
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(data));
    return;
  }

  if (pathname === '/api/workspace-chunks') {
    const chunks = scanWorkspaceChunks();
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ chunks }));
    return;
  }

  if (pathname === '/api/save-asset' && req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      const relPath = toPosix(body.relPath || '');
      const content = typeof body.content === 'string' ? body.content : null;
      const originClientId = body.clientId || null;
      if (!relPath || content === null) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: 'Missing relPath or content' }));
        return;
      }
      const ext = path.extname(relPath).toLowerCase();
      if (ext !== '.effect' && ext !== '.mtl') {
        res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: 'Only .effect and .mtl files can be saved' }));
        return;
      }
      const absPath = path.resolve(WORKSPACE_ROOT, relPath);
      if (!isInsideDir(absPath, WORKSPACE_ROOT)) {
        res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: 'Path outside workspace' }));
        return;
      }
      if (ext === '.mtl') {
        JSON.parse(content); // Validate JSON before writing
      }
      const result = mcpModule.atomicWriteTextWithBackup(absPath, content, {
        source: 'ui-save-to-disk',
        originClientId
      });
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true, relPath, backupRelPath: result.backupRelPath }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: String(err && err.message ? err.message : err) }));
    }
    return;
  }

  if (pathname === '/workspace-file') {
    const rel = parsedUrl.searchParams.get('path') || '';
    const resolved = path.resolve(WORKSPACE_ROOT, rel);
    if (!isInsideDir(resolved, WORKSPACE_ROOT)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }
    sendFile(res, resolved, true);
    return;
  }

  // Static files inside tools/shader-preview
  let safeRel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  safeRel = decodeURIComponent(safeRel);
  const resolvedStatic = path.resolve(TOOL_DIR, safeRel);
  if (resolvedStatic !== TOOL_DIR && !isInsideDir(resolvedStatic, TOOL_DIR)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }
  sendFile(res, resolvedStatic, false);
}

function openBrowser(targetUrl) {
  const cmd = process.platform === 'win32'
    ? `start "" "${targetUrl}"`
    : process.platform === 'darwin'
      ? `open "${targetUrl}"`
      : `xdg-open "${targetUrl}"`;
  exec(cmd, () => {});
}

function startServer(port, retriesLeft, options) {
  const opts = options || {};
  return new Promise((resolve, reject) => {
    const server = http.createServer(handleRequest);
    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE' && retriesLeft > 0) {
        startServer(port + 1, retriesLeft - 1, opts).then(resolve, reject);
        return;
      }
      if (opts.silent) {
        reject(err);
        return;
      }
      console.error('[shader-preview] Server error:', err.message);
      process.exit(1);
    });
    server.listen(port, '127.0.0.1', () => {
      const addr = server.address();
      activePort = typeof addr === 'object' && addr ? addr.port : port;
      const base = `http://127.0.0.1:${activePort}`;
      if (!opts.silent) {
        console.log(`[shader-preview] Web UI:           ${base}/`);
        console.log(`[shader-preview] MCP (HTTP):       ${base}/mcp`);
        console.log(`[shader-preview] MCP (Legacy SSE): ${base}/sse`);
        console.log(`[shader-preview] Workspace root:   ${WORKSPACE_ROOT}`);
        console.log('[shader-preview] Press Ctrl+C to stop.');
        if (!noOpen && !opts.noOpen) openBrowser(`${base}/`);
      }
      resolve({ server, port: activePort, mcpModule });
    });
  });
}

if (require.main === module) {
  startServer(requestedPort, 10).then(({ server }) => {
    const shutdown = () => {
      mcpModule.close();
      if (typeof server.closeAllConnections === 'function') server.closeAllConnections();
      server.close(() => process.exit(0));
      setTimeout(() => process.exit(0), 500).unref();
    };
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  });
} else {
  module.exports = {
    startServer,
    scanWorkspaceShaders,
    scanWorkspaceImages,
    scanWorkspaceChunks,
    mcpModule,
    WORKSPACE_ROOT
  };
}
