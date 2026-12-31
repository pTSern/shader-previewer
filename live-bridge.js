/**
 * ShaderLiveBridge — Browser-side SSE Live Sync, Multi-Window State Reporter,
 * and Built-in MCP Command Executor for tools/shader-preview.
 */
(function (global) {
  'use strict';

  function createLiveBridge(hooks) {
    var h = hooks || {};
    var clientId = null;
    try {
      clientId = sessionStorage.getItem('shaderPreviewClientId');
      if (!clientId) {
        clientId = 'tab-' + Math.random().toString(36).slice(2, 8) + '-' + Date.now().toString(36);
        sessionStorage.setItem('shaderPreviewClientId', clientId);
      }
    } catch (_) {
      clientId = 'tab-' + Math.random().toString(36).slice(2, 8);
    }

    var es = null;
    var connected = false;
    var windowTag = 'W#1';
    var autoReload = true;
    var mcpInfo = null;
    var stateTimer = null;

    function getClientId() { return clientId; }
    function isConnected() { return connected; }
    function getAutoReload() { return autoReload; }
    function setAutoReload(v) { autoReload = !!v; }
    function getMcpInfo() { return mcpInfo; }

    function postJson(url, payload) {
      return fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload || {})
      }).catch(function () {});
    }

    function pushStateNow() {
      if (!connected || !h.getSessionState) return;
      var info = h.getSessionState();
      postJson('/api/bridge/state', {
        clientId: clientId,
        focused: document.hasFocus(),
        state: info.state,
        watchedFiles: info.watchedFiles || []
      });
    }

    function scheduleStatePush() {
      if (!connected) return;
      if (stateTimer) clearTimeout(stateTimer);
      stateTimer = setTimeout(function () {
        stateTimer = null;
        pushStateNow();
      }, 120);
    }

    async function handleCommand(cmd) {
      var requestId = cmd.requestId;
      var action = cmd.action;
      var payload = cmd.payload || {};
      try {
        var result = null;
        if (h.onCommand) {
          result = await h.onCommand(action, payload);
        } else {
          throw new Error('No command handler registered');
        }
        await postJson('/api/bridge/reply', { requestId: requestId, result: result });
      } catch (err) {
        await postJson('/api/bridge/reply', {
          requestId: requestId,
          error: String(err && err.message ? err.message : err)
        });
      }
    }

    async function start() {
      if (location.protocol === 'file:') return false;
      try {
        var resp = await fetch('/api/mcp/info', { cache: 'no-store' });
        if (!resp.ok) return false;
        mcpInfo = await resp.json();
      } catch (_) {
        return false;
      }

      if (h.onServerDetected) h.onServerDetected(mcpInfo);

      es = new EventSource('/api/bridge/events?clientId=' + encodeURIComponent(clientId));
      es.addEventListener('connected', function (evt) {
        connected = true;
        try {
          var data = JSON.parse(evt.data);
          windowTag = data.windowTag || windowTag;
        } catch (_) {}
        if (h.onConnectionChange) h.onConnectionChange(true, windowTag, mcpInfo);
        pushStateNow();
      });

      es.addEventListener('file-changed', function (evt) {
        try {
          var data = JSON.parse(evt.data);
          if (data.originClientId && data.originClientId === clientId) return;
          if (h.onDiskFileChanged) h.onDiskFileChanged(data, autoReload);
        } catch (_) {}
      });

      es.addEventListener('mcp-activity', function () {
        if (h.onMcpActivity) h.onMcpActivity();
      });

      es.addEventListener('command', function (evt) {
        try {
          var cmd = JSON.parse(evt.data);
          handleCommand(cmd);
        } catch (_) {}
      });

      es.onerror = function () {
        connected = false;
        if (h.onConnectionChange) h.onConnectionChange(false, windowTag, mcpInfo);
      };

      window.addEventListener('focus', function () {
        if (connected) postJson('/api/bridge/focus', { clientId: clientId, focused: true });
      });
      window.addEventListener('blur', function () {
        if (connected) postJson('/api/bridge/focus', { clientId: clientId, focused: false });
      });
      document.addEventListener('visibilitychange', function () {
        if (connected) postJson('/api/bridge/focus', { clientId: clientId, focused: !document.hidden });
      });

      return true;
    }

    return {
      start: start,
      getClientId: getClientId,
      isConnected: isConnected,
      getAutoReload: getAutoReload,
      setAutoReload: setAutoReload,
      getMcpInfo: getMcpInfo,
      scheduleStatePush: scheduleStatePush,
      pushStateNow: pushStateNow
    };
  }

  global.ShaderLiveBridge = { create: createLiveBridge };
}(typeof self !== 'undefined' ? self : this));
