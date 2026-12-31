/**
 * ShaderWebGLRenderer — High-Fidelity Cocos Creator 2.4.x WebGL1 Shader Preview Engine
 *
 * Matches Cocos 2.4.x 2D sprite & Spine rendering conventions:
 *  - UV orientation: (0, 0) top-left, (1, 1) bottom-right (`UNPACK_FLIP_Y_WEBGL = false`)
 *  - Attributes: a_position (vec3), a_uv0 (vec2), a_color (vec4 light), a_color0 (vec4 Spine dark tint)
 *  - Built-in uniforms: cc_matView, cc_matProj, cc_matViewProj, cc_matWorld, cc_time, cc_screenSize, cc_screenScale, cc_cameraPos
 *  - Multi-sampler support (`texture` + custom `sampler2D` uniforms like `uGradientTex`)
 *  - Interactive A/B Curtain Wipe (Original Texture vs Shaded) + Side-by-Side Dual Shader Comparison
 *  - Dynamic Test Texture Generators (Cartoon Hero, Flame Mask, Live Custom Text Label, UV Grid, Noise, Rainbow LUT, White, Radial Glow)
 */
(function (global) {
  'use strict';

  function mapBlendFactor(gl, name, fallback) {
    var k = String(name || '').toLowerCase();
    switch (k) {
      case 'zero': return gl.ZERO;
      case 'one': return gl.ONE;
      case 'src_color': return gl.SRC_COLOR;
      case 'one_minus_src_color': return gl.ONE_MINUS_SRC_COLOR;
      case 'dst_color': return gl.DST_COLOR;
      case 'one_minus_dst_color': return gl.ONE_MINUS_DST_COLOR;
      case 'src_alpha': return gl.SRC_ALPHA;
      case 'one_minus_src_alpha': return gl.ONE_MINUS_SRC_ALPHA;
      case 'dst_alpha': return gl.DST_ALPHA;
      case 'one_minus_dst_alpha': return gl.ONE_MINUS_DST_ALPHA;
      case 'src_alpha_saturate': return gl.SRC_ALPHA_SATURATE;
      default: return fallback;
    }
  }

  function mapBlendEq(gl, name) {
    var k = String(name || '').toLowerCase();
    if (k === 'sub' || k === 'subtract') return gl.FUNC_SUBTRACT;
    if (k === 'rev_sub' || k === 'reverse_subtract') return gl.FUNC_REVERSE_SUBTRACT;
    return gl.FUNC_ADD;
  }

  // Column-major 4x4 ortho projection matrix
  function makeOrtho(left, right, bottom, top, near, far) {
    var lr = 1 / (left - right);
    var bt = 1 / (bottom - top);
    var nf = 1 / (near - far);
    return new Float32Array([
      -2 * lr, 0, 0, 0,
      0, -2 * bt, 0, 0,
      0, 0, 2 * nf, 0,
      (left + right) * lr, (top + bottom) * bt, (far + near) * nf, 1
    ]);
  }

  function makeIdentity4() {
    return new Float32Array([
      1, 0, 0, 0,
      0, 1, 0, 0,
      0, 0, 1, 0,
      0, 0, 0, 1
    ]);
  }

  function makeModelMatrix(tx, ty, rotDeg, sx, sy) {
    var rad = (rotDeg || 0) * Math.PI / 180;
    var c = Math.cos(rad);
    var s = Math.sin(rad);
    return new Float32Array([
      c * sx, s * sx, 0, 0,
      -s * sy, c * sy, 0, 0,
      0, 0, 1, 0,
      tx || 0, ty || 0, 0, 1
    ]);
  }

  // ===========================================================================
  // Built-in Procedural & Reference Texture Canvas Generators
  // ===========================================================================
  function createBuiltinTextureCanvas(kind, opts) {
    var o = opts || {};
    var canvas = document.createElement('canvas');
    var ctx;

    if (kind === 'white') {
      canvas.width = 16; canvas.height = 16;
      ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, 16, 16);
      return canvas;
    }

    if (kind === 'black') {
      canvas.width = 16; canvas.height = 16;
      ctx = canvas.getContext('2d');
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, 16, 16);
      return canvas;
    }

    if (kind === 'rainbow-lut') {
      canvas.width = 256; canvas.height = 16;
      ctx = canvas.getContext('2d');
      var grad = ctx.createLinearGradient(0, 0, 256, 0);
      grad.addColorStop(0.00, '#ff2a54');
      grad.addColorStop(0.17, '#ff9f1c');
      grad.addColorStop(0.33, '#ffe93b');
      grad.addColorStop(0.50, '#2ce875');
      grad.addColorStop(0.67, '#1fd1ff');
      grad.addColorStop(0.83, '#7b4dff');
      grad.addColorStop(1.00, '#ff2a54');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 16);
      return canvas;
    }

    if (kind === 'uv-grid') {
      canvas.width = 512; canvas.height = 512;
      ctx = canvas.getContext('2d');
      var cells = 8;
      var step = 512 / cells;
      for (var y = 0; y < cells; y++) {
        for (var x = 0; x < cells; x++) {
          var hue = ((x / cells) * 260 + (y / cells) * 90) % 360;
          var light = (x + y) % 2 === 0 ? 34 : 24;
          ctx.fillStyle = 'hsl(' + hue + ', 58%, ' + light + '%)';
          ctx.fillRect(x * step, y * step, step, step);
          ctx.strokeStyle = 'rgba(255,255,255,0.22)';
          ctx.lineWidth = 1;
          ctx.strokeRect(x * step + 0.5, y * step + 0.5, step - 1, step - 1);
          ctx.fillStyle = 'rgba(255,255,255,0.75)';
          ctx.font = 'bold 12px monospace';
          ctx.fillText(x + ',' + y, x * step + 6, y * step + 18);
        }
      }
      // Corner UV markers (Cocos 2.4: (0,0) top-left, (1,1) bottom-right)
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 15px monospace';
      ctx.fillText('UV(0,0) TOP-L', 10, 42);
      ctx.fillText('UV(1,1) BOT-R', 376, 496);
      // Crosshair
      ctx.strokeStyle = '#ffdf4d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(256, 0); ctx.lineTo(256, 512);
      ctx.moveTo(0, 256); ctx.lineTo(512, 256);
      ctx.stroke();
      return canvas;
    }

    if (kind === 'noise') {
      canvas.width = 256; canvas.height = 256;
      ctx = canvas.getContext('2d');
      var img = ctx.createImageData(256, 256);
      var data = img.data;
      function h2(x, y) {
        var n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
        return n - Math.floor(n);
      }
      function vn(x, y) {
        var ix = Math.floor(x), iy = Math.floor(y);
        var fx = x - ix, fy = y - iy;
        var ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
        var a = h2(ix, iy), b = h2(ix + 1, iy), c = h2(ix, iy + 1), d = h2(ix + 1, iy + 1);
        return (a * (1 - ux) + b * ux) * (1 - uy) + (c * (1 - ux) + d * ux) * uy;
      }
      for (var py = 0; py < 256; py++) {
        for (var px = 0; px < 256; px++) {
          var u = px / 256, v = py / 256;
          var val = vn(u * 8, v * 8) * 0.55 + vn(u * 16 + 3.1, v * 16 + 7.2) * 0.30 + vn(u * 32 + 9.7, v * 32 + 2.3) * 0.15;
          var c = Math.max(0, Math.min(255, Math.round(val * 255)));
          var off = (py * 256 + px) * 4;
          data[off] = c; data[off + 1] = c; data[off + 2] = c; data[off + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
      return canvas;
    }

    if (kind === 'flame-mask') {
      canvas.width = 256; canvas.height = 256;
      ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, 256, 256);
      // Painted luminance-encoded rising flame plume (ideal for ApexFlameSprite)
      function drawFlameTongue(cx, baseY, topY, width, alpha, brightness) {
        var g = ctx.createLinearGradient(cx, baseY, cx, topY);
        var b1 = Math.round(255 * brightness);
        var b2 = Math.round(180 * brightness);
        var b3 = Math.round(90 * brightness);
        g.addColorStop(0.0, 'rgba(' + b1 + ',' + b1 + ',' + b1 + ',' + alpha + ')');
        g.addColorStop(0.45, 'rgba(' + b2 + ',' + b2 + ',' + b2 + ',' + (alpha * 0.92) + ')');
        g.addColorStop(0.82, 'rgba(' + b3 + ',' + b3 + ',' + b3 + ',' + (alpha * 0.65) + ')');
        g.addColorStop(1.0, 'rgba(30,30,30,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(cx - width, baseY);
        ctx.bezierCurveTo(cx - width * 1.15, baseY - (baseY - topY) * 0.42, cx - width * 0.25, topY + (baseY - topY) * 0.25, cx, topY);
        ctx.bezierCurveTo(cx + width * 0.35, topY + (baseY - topY) * 0.30, cx + width * 1.12, baseY - (baseY - topY) * 0.38, cx + width, baseY);
        ctx.closePath();
        ctx.fill();
      }
      drawFlameTongue(128, 240, 22, 74, 0.95, 0.72);
      drawFlameTongue(88, 236, 62, 42, 0.90, 0.80);
      drawFlameTongue(168, 236, 56, 44, 0.90, 0.80);
      drawFlameTongue(128, 236, 54, 48, 1.00, 1.00);
      drawFlameTongue(112, 234, 96, 26, 0.95, 1.00);
      drawFlameTongue(146, 234, 92, 26, 0.95, 1.00);
      return canvas;
    }

    if (kind === 'radial-glow') {
      canvas.width = 256; canvas.height = 256;
      ctx = canvas.getContext('2d');
      var rg = ctx.createRadialGradient(128, 128, 4, 128, 128, 120);
      rg.addColorStop(0.0, 'rgba(255,255,255,1)');
      rg.addColorStop(0.35, 'rgba(210,235,255,0.85)');
      rg.addColorStop(0.70, 'rgba(100,175,255,0.32)');
      rg.addColorStop(1.0, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, 256, 256);
      return canvas;
    }

    if (kind === 'text-label') {
      var text = o.text || 'HERO TOWER';
      var fontSize = Math.max(16, Math.min(120, Number(o.fontSize) || 56));
      var fill = o.fill || '#ffffff';
      var stroke = o.stroke || '#140c1f';
      var strokeWidth = o.strokeWidth !== undefined ? Number(o.strokeWidth) : 8;
      canvas.width = 512;
      canvas.height = 176;
      ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.font = '900 ' + fontSize + 'px "Segoe UI", Impact, Arial Black, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      if (strokeWidth > 0) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = strokeWidth;
        ctx.strokeText(text, canvas.width / 2, canvas.height / 2);
      }
      ctx.fillStyle = fill;
      ctx.fillText(text, canvas.width / 2, canvas.height / 2);
      return canvas;
    }

    // Default: 'hero-emblem' — Clean cartoon crystal/shield badge with transparent background & crisp dark ink outline
    canvas.width = 256; canvas.height = 256;
    ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 256, 256);

    // Shield silhouette
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(128, 28);
    ctx.lineTo(208, 58);
    ctx.quadraticCurveTo(212, 152, 128, 226);
    ctx.quadraticCurveTo(44, 152, 48, 58);
    ctx.closePath();

    var shieldGrad = ctx.createLinearGradient(48, 28, 208, 226);
    shieldGrad.addColorStop(0.0, '#4fd1ff');
    shieldGrad.addColorStop(0.45, '#3b6cff');
    shieldGrad.addColorStop(1.0, '#6b2cff');
    ctx.fillStyle = shieldGrad;
    ctx.fill();

    // Inner gold bevel
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#ffcb3c';
    ctx.stroke();

    // Outer cartoon ink outline
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#1b0e28';
    ctx.stroke();

    // Center crimson gem diamond
    ctx.beginPath();
    ctx.moveTo(128, 66);
    ctx.lineTo(172, 124);
    ctx.lineTo(128, 184);
    ctx.lineTo(84, 124);
    ctx.closePath();
    var gemGrad = ctx.createLinearGradient(84, 66, 172, 184);
    gemGrad.addColorStop(0.0, '#ffe47a');
    gemGrad.addColorStop(0.35, '#ff4d6d');
    gemGrad.addColorStop(1.0, '#9b114d');
    ctx.fillStyle = gemGrad;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#1b0e28';
    ctx.stroke();

    // Crisp white specular sparkle
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(114, 102, 10, 18, -0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return canvas;
  }

  // ===========================================================================
  // Main WebGL Shader Preview Renderer
  // ===========================================================================
  function ShaderWebGLRenderer(canvas) {
    this.canvas = canvas;
    this.gl = canvas.getContext('webgl', {
      alpha: true,
      antialias: true,
      premultipliedAlpha: false,
      preserveDrawingBuffer: true
    }) || canvas.getContext('experimental-webgl', {
      alpha: true,
      antialias: true,
      premultipliedAlpha: false,
      preserveDrawingBuffer: true
    });

    if (!this.gl) {
      throw new Error('WebGL is not supported in this browser.');
    }

    var gl = this.gl;
    this.program = null;
    this.passthroughProgram = null;
    this.activeUniformLocs = {};
    this.activeAttribLocs = {};

    // Quad geometry buffers
    this.posBuffer = gl.createBuffer();
    this.uvBuffer = gl.createBuffer();
    this.colorBuffer = gl.createBuffer();
    this.darkBuffer = gl.createBuffer();
    this.indexBuffer = gl.createBuffer();
    this.indexCount = 0;

    // Geometry config
    this.quadWidth = 256;
    this.quadHeight = 256;
    this.subdivisions = 1;
    this.uvRect = [0, 0, 1, 1];
    this.vertexColor = [1, 1, 1, 1];
    this.darkColor = [0, 0, 0, 1];
    this.modelTransform = { x: 0, y: 0, angle: 0, scaleX: 1, scaleY: 1 };

    // Camera state (in world pixels, origin at canvas center)
    this.camera = { x: 0, y: 0, zoom: 1.0 };

    // Textures map: samplerName -> { glTex, width, height, label, wrap, filter, premultiply, sourceType, canvas/img }
    this.textures = {};
    this.fallbackWhiteTex = null;
    this.backdropTex = null;
    this.backdropEnabled = false;
    this.backdropOpacity = 0.85;

    // Split A/B curtain wipe mode
    this.splitEnabled = false;
    this.splitRatio = 0.5; // 0..1 screen X

    // Render state overrides
    this.blendOverride = 'pass'; // 'pass' | 'alpha' | 'premult' | 'additive' | 'multiply' | 'none'
    this.cullOverride = 'pass';  // 'pass' | 'none' | 'back' | 'front'
    this.showQuadBounds = false;

    // Compile diagnostics
    this.lastCompile = { ok: false, errors: [], compileMs: 0, vertSrc: '', fragSrc: '' };

    this._initPassthroughProgram();
    this._initFallbackTextures();
    this.rebuildMesh();
  }

  ShaderWebGLRenderer.prototype._compileShader = function (type, src) {
    var gl = this.gl;
    var sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      var log = gl.getShaderInfoLog(sh) || 'Unknown shader compile error';
      gl.deleteShader(sh);
      return { shader: null, error: log };
    }
    return { shader: sh, error: null };
  };

  ShaderWebGLRenderer.prototype._initPassthroughProgram = function () {
    var gl = this.gl;
    var vs = [
      'precision highp float;',
      'attribute vec3 a_position;',
      'attribute vec2 a_uv0;',
      'attribute vec4 a_color;',
      'uniform mat4 cc_matViewProj;',
      'uniform mat4 cc_matWorld;',
      'varying vec2 v_uv0;',
      'varying vec4 v_color;',
      'void main() {',
      '  v_uv0 = a_uv0;',
      '  v_color = a_color;',
      '  gl_Position = cc_matViewProj * cc_matWorld * vec4(a_position, 1.0);',
      '}'
    ].join('\n');
    var fs = [
      'precision highp float;',
      'uniform sampler2D texture;',
      'uniform float u_opacity;',
      'varying vec2 v_uv0;',
      'varying vec4 v_color;',
      'void main() {',
      '  vec4 c = texture2D(texture, v_uv0) * v_color;',
      '  c.a *= u_opacity;',
      '  gl_FragColor = c;',
      '}'
    ].join('\n');

    var vr = this._compileShader(gl.VERTEX_SHADER, vs);
    var fr = this._compileShader(gl.FRAGMENT_SHADER, fs);
    if (!vr.shader || !fr.shader) return;
    var prog = gl.createProgram();
    gl.attachShader(prog, vr.shader);
    gl.attachShader(prog, fr.shader);
    gl.linkProgram(prog);
    gl.deleteShader(vr.shader);
    gl.deleteShader(fr.shader);
    if (gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      this.passthroughProgram = prog;
    }

    // Wireframe bounds program
    var bvs = [
      'precision highp float;',
      'attribute vec3 a_position;',
      'uniform mat4 cc_matViewProj;',
      'uniform mat4 cc_matWorld;',
      'void main() { gl_Position = cc_matViewProj * cc_matWorld * vec4(a_position, 1.0); }'
    ].join('\n');
    var bfs = [
      'precision highp float;',
      'uniform vec4 u_lineColor;',
      'void main() { gl_FragColor = u_lineColor; }'
    ].join('\n');
    var bvr = this._compileShader(gl.VERTEX_SHADER, bvs);
    var bfr = this._compileShader(gl.FRAGMENT_SHADER, bfs);
    if (bvr.shader && bfr.shader) {
      var bprog = gl.createProgram();
      gl.attachShader(bprog, bvr.shader);
      gl.attachShader(bprog, bfr.shader);
      gl.linkProgram(bprog);
      gl.deleteShader(bvr.shader);
      gl.deleteShader(bfr.shader);
      if (gl.getProgramParameter(bprog, gl.LINK_STATUS)) {
        this.boundsProgram = bprog;
        this.boundsBuffer = gl.createBuffer();
      }
    }
  };

  ShaderWebGLRenderer.prototype._initFallbackTextures = function () {
    var whiteCanvas = createBuiltinTextureCanvas('white');
    this.fallbackWhiteTex = this._uploadCanvasOrImage(whiteCanvas, { filter: 'linear', wrap: 'clamp' });
  };

  ShaderWebGLRenderer.prototype._uploadCanvasOrImage = function (source, opts) {
    var gl = this.gl;
    var o = opts || {};
    var tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    // Cocos Creator 2.4 uploads textures WITHOUT Y-flip (v=0 is top of image)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, !!o.flipY);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!o.premultiply);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);

    var w = source.naturalWidth || source.width || 16;
    var h = source.naturalHeight || source.height || 16;
    var isPot = (w & (w - 1)) === 0 && (h & (h - 1)) === 0;

    var filter = o.filter === 'nearest' ? gl.NEAREST : gl.LINEAR;
    var wrap = gl.CLAMP_TO_EDGE;
    if (isPot) {
      if (o.wrap === 'repeat') wrap = gl.REPEAT;
      else if (o.wrap === 'mirror') wrap = gl.MIRRORED_REPEAT;
    }

    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.bindTexture(gl.TEXTURE_2D, null);
    return { glTex: tex, width: w, height: h, isPot: isPot };
  };

  ShaderWebGLRenderer.prototype.setTexture = function (samplerName, imageOrCanvas, meta) {
    var gl = this.gl;
    var old = this.textures[samplerName];
    if (old && old.glTex) {
      gl.deleteTexture(old.glTex);
    }
    var m = meta || {};
    var uploaded = this._uploadCanvasOrImage(imageOrCanvas, {
      filter: m.filter || 'linear',
      wrap: m.wrap || 'clamp',
      flipY: !!m.flipY,
      premultiply: !!m.premultiply
    });
    this.textures[samplerName] = {
      glTex: uploaded.glTex,
      width: uploaded.width,
      height: uploaded.height,
      isPot: uploaded.isPot,
      source: imageOrCanvas,
      label: m.label || samplerName,
      url: m.url || '',
      builtinKind: m.builtinKind || null,
      filter: m.filter || 'linear',
      wrap: m.wrap || 'clamp',
      flipY: !!m.flipY,
      premultiply: !!m.premultiply
    };
    return this.textures[samplerName];
  };

  ShaderWebGLRenderer.prototype.updateTextureParams = function (samplerName, patch) {
    var entry = this.textures[samplerName];
    if (!entry || !entry.source) return null;
    var merged = Object.assign({}, entry, patch);
    return this.setTexture(samplerName, entry.source, merged);
  };

  ShaderWebGLRenderer.prototype.setBackdropImage = function (imageOrCanvas) {
    var gl = this.gl;
    if (this.backdropTex && this.backdropTex.glTex) {
      gl.deleteTexture(this.backdropTex.glTex);
    }
    if (!imageOrCanvas) {
      this.backdropTex = null;
      return;
    }
    this.backdropTex = this._uploadCanvasOrImage(imageOrCanvas, { filter: 'linear', wrap: 'clamp' });
  };

  ShaderWebGLRenderer.prototype.compileProgram = function (vertSrc, fragSrc, defineLineCount) {
    var t0 = performance.now();
    var gl = this.gl;
    var errors = [];

    var vr = this._compileShader(gl.VERTEX_SHADER, vertSrc);
    if (vr.error) {
      errors.push({ stage: 'vert', raw: vr.error, lines: parseGlslErrors(vr.error, defineLineCount || 0) });
    }
    var fr = this._compileShader(gl.FRAGMENT_SHADER, fragSrc);
    if (fr.error) {
      errors.push({ stage: 'frag', raw: fr.error, lines: parseGlslErrors(fr.error, defineLineCount || 0) });
    }

    if (errors.length > 0) {
      if (vr.shader) gl.deleteShader(vr.shader);
      if (fr.shader) gl.deleteShader(fr.shader);
      this.lastCompile = {
        ok: false,
        errors: errors,
        compileMs: Math.round((performance.now() - t0) * 10) / 10,
        vertSrc: vertSrc,
        fragSrc: fragSrc
      };
      return this.lastCompile;
    }

    var prog = gl.createProgram();
    gl.attachShader(prog, vr.shader);
    gl.attachShader(prog, fr.shader);
    gl.linkProgram(prog);
    gl.deleteShader(vr.shader);
    gl.deleteShader(fr.shader);

    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      var linkLog = gl.getProgramInfoLog(prog) || 'Program link failed';
      gl.deleteProgram(prog);
      errors.push({ stage: 'link', raw: linkLog, lines: [{ line: 0, message: linkLog }] });
      this.lastCompile = {
        ok: false,
        errors: errors,
        compileMs: Math.round((performance.now() - t0) * 10) / 10,
        vertSrc: vertSrc,
        fragSrc: fragSrc
      };
      return this.lastCompile;
    }

    if (this.program) {
      gl.deleteProgram(this.program);
    }
    this.program = prog;

    // Cache uniform & attribute locations
    this.activeUniformLocs = {};
    var uCount = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < uCount; i++) {
      var info = gl.getActiveUniform(prog, i);
      if (!info) continue;
      var cleanName = info.name.replace(/\[0\]$/, '');
      this.activeUniformLocs[cleanName] = {
        loc: gl.getUniformLocation(prog, info.name),
        type: info.type,
        size: info.size
      };
    }

    this.activeAttribLocs = {
      a_position: gl.getAttribLocation(prog, 'a_position'),
      a_uv0: gl.getAttribLocation(prog, 'a_uv0'),
      a_color: gl.getAttribLocation(prog, 'a_color'),
      a_color0: gl.getAttribLocation(prog, 'a_color0')
    };

    this.lastCompile = {
      ok: true,
      errors: [],
      compileMs: Math.round((performance.now() - t0) * 10) / 10,
      vertSrc: vertSrc,
      fragSrc: fragSrc,
      activeUniforms: Object.keys(this.activeUniformLocs)
    };
    return this.lastCompile;
  };

  function parseGlslErrors(log, defineOffset) {
    var out = [];
    var rawLines = String(log || '').split('\n');
    for (var i = 0; i < rawLines.length; i++) {
      var l = rawLines[i].trim();
      if (!l) continue;
      var m = l.match(/ERROR:\s*\d+:(\d+):\s*(.+)/i);
      if (m) {
        var glLine = parseInt(m[1], 10);
        out.push({
          line: Math.max(1, glLine - defineOffset),
          rawLine: glLine,
          message: m[2].trim()
        });
      } else {
        out.push({ line: 0, rawLine: 0, message: l });
      }
    }
    return out;
  }

  ShaderWebGLRenderer.prototype.setQuadSize = function (w, h) {
    this.quadWidth = Math.max(4, Math.min(4096, Math.round(Number(w) || 256)));
    this.quadHeight = Math.max(4, Math.min(4096, Math.round(Number(h) || 256)));
    this.rebuildMesh();
  };

  ShaderWebGLRenderer.prototype.setSubdivisions = function (n) {
    this.subdivisions = Math.max(1, Math.min(64, parseInt(n, 10) || 1));
    this.rebuildMesh();
  };

  ShaderWebGLRenderer.prototype.setUvRect = function (rect) {
    this.uvRect = [
      Number(rect[0]) || 0,
      Number(rect[1]) || 0,
      Math.max(0.0001, Number(rect[2]) || 1),
      Math.max(0.0001, Number(rect[3]) || 1)
    ];
    this.rebuildMesh();
  };

  ShaderWebGLRenderer.prototype.setVertexColors = function (lightRgba, darkRgba) {
    if (lightRgba) this.vertexColor = lightRgba.slice(0, 4);
    if (darkRgba) this.darkColor = darkRgba.slice(0, 4);
    this.rebuildMesh();
  };

  ShaderWebGLRenderer.prototype.rebuildMesh = function () {
    var gl = this.gl;
    var segs = this.subdivisions;
    var cols = segs + 1;
    var rows = segs + 1;
    var vertCount = cols * rows;

    var positions = new Float32Array(vertCount * 3);
    var uvs = new Float32Array(vertCount * 2);
    var colors = new Float32Array(vertCount * 4);
    var darks = new Float32Array(vertCount * 4);

    var hw = this.quadWidth * 0.5;
    var hh = this.quadHeight * 0.5;
    var u0 = this.uvRect[0], v0 = this.uvRect[1], uSpan = this.uvRect[2], vSpan = this.uvRect[3];

    var vi = 0;
    for (var y = 0; y < rows; y++) {
      var fy = y / segs; // 0 at TOP, 1 at BOTTOM (Cocos 2.4 UV convention!)
      var py = hh - fy * this.quadHeight; // +hh at top -> -hh at bottom
      var v = v0 + fy * vSpan;
      for (var x = 0; x < cols; x++) {
        var fx = x / segs;
        var px = -hw + fx * this.quadWidth;
        var u = u0 + fx * uSpan;

        positions[vi * 3] = px;
        positions[vi * 3 + 1] = py;
        positions[vi * 3 + 2] = 0;

        uvs[vi * 2] = u;
        uvs[vi * 2 + 1] = v;

        colors[vi * 4] = this.vertexColor[0];
        colors[vi * 4 + 1] = this.vertexColor[1];
        colors[vi * 4 + 2] = this.vertexColor[2];
        colors[vi * 4 + 3] = this.vertexColor[3];

        darks[vi * 4] = this.darkColor[0];
        darks[vi * 4 + 1] = this.darkColor[1];
        darks[vi * 4 + 2] = this.darkColor[2];
        darks[vi * 4 + 3] = this.darkColor[3];

        vi++;
      }
    }

    var indices = new Uint16Array(segs * segs * 6);
    var ii = 0;
    for (var ry = 0; ry < segs; ry++) {
      for (var rx = 0; rx < segs; rx++) {
        var a = ry * cols + rx;
        var b = a + 1;
        var c = (ry + 1) * cols + rx;
        var d = c + 1;
        // CCW winding in +Y-up space
        indices[ii++] = a; indices[ii++] = c; indices[ii++] = b;
        indices[ii++] = b; indices[ii++] = c; indices[ii++] = d;
      }
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, positions, gl.STATIC_DRAW);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.uvBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, uvs, gl.STATIC_DRAW);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.colorBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, colors, gl.STATIC_DRAW);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.darkBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, darks, gl.STATIC_DRAW);

    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);

    this.indexCount = indices.length;

    if (this.boundsBuffer) {
      var boxVerts = new Float32Array([
        -hw,  hh, 0,
         hw,  hh, 0,
         hw, -hh, 0,
        -hw, -hh, 0
      ]);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.boundsBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, boxVerts, gl.STATIC_DRAW);
    }
  };

  ShaderWebGLRenderer.prototype.resize = function () {
    var rect = this.canvas.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = Math.max(1, Math.round(rect.width * dpr));
    var h = Math.max(1, Math.round(rect.height * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    return { width: w, height: h, cssWidth: rect.width || 1, cssHeight: rect.height || 1, dpr: dpr };
  };

  ShaderWebGLRenderer.prototype.fitCamera = function (padding) {
    var pad = padding !== undefined ? padding : 0.78;
    var rect = this.canvas.getBoundingClientRect();
    var cw = Math.max(64, rect.width || 600);
    var ch = Math.max(64, rect.height || 500);
    var zx = (cw * pad) / Math.max(1, this.quadWidth);
    var zy = (ch * pad) / Math.max(1, this.quadHeight);
    this.camera.zoom = Math.max(0.1, Math.min(16, Math.min(zx, zy)));
    this.camera.x = 0;
    this.camera.y = 0;
  };

  ShaderWebGLRenderer.prototype._applyPipelineState = function (pass) {
    var gl = this.gl;
    var bs = (pass && pass.blendState) || { blend: true, blendSrc: 'src_alpha', blendDst: 'one_minus_src_alpha', blendEq: 'add' };
    var rs = (pass && pass.rasterizerState) || { cullMode: 'none' };
    var ds = (pass && pass.depthStencilState) || { depthTest: false, depthWrite: false };

    // Blend state
    if (this.blendOverride === 'none') {
      gl.disable(gl.BLEND);
    } else if (this.blendOverride === 'alpha') {
      gl.enable(gl.BLEND);
      gl.blendEquationSeparate(gl.FUNC_ADD, gl.FUNC_ADD);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    } else if (this.blendOverride === 'premult') {
      gl.enable(gl.BLEND);
      gl.blendEquationSeparate(gl.FUNC_ADD, gl.FUNC_ADD);
      gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    } else if (this.blendOverride === 'additive') {
      gl.enable(gl.BLEND);
      gl.blendEquationSeparate(gl.FUNC_ADD, gl.FUNC_ADD);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE);
    } else if (this.blendOverride === 'multiply') {
      gl.enable(gl.BLEND);
      gl.blendEquationSeparate(gl.FUNC_ADD, gl.FUNC_ADD);
      gl.blendFuncSeparate(gl.DST_COLOR, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    } else {
      if (bs.blend) {
        gl.enable(gl.BLEND);
        var src = mapBlendFactor(gl, bs.blendSrc, gl.SRC_ALPHA);
        var dst = mapBlendFactor(gl, bs.blendDst, gl.ONE_MINUS_SRC_ALPHA);
        var srcA = mapBlendFactor(gl, bs.blendSrcAlpha, gl.ONE);
        var dstA = mapBlendFactor(gl, bs.blendDstAlpha, gl.ONE_MINUS_SRC_ALPHA);
        var eq = mapBlendEq(gl, bs.blendEq);
        var eqA = mapBlendEq(gl, bs.blendAlphaEq);
        gl.blendEquationSeparate(eq, eqA);
        gl.blendFuncSeparate(src, dst, srcA, dstA);
      } else {
        gl.disable(gl.BLEND);
      }
    }

    // Cull mode
    var cull = this.cullOverride === 'pass' ? rs.cullMode : this.cullOverride;
    if (cull === 'back') {
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);
    } else if (cull === 'front') {
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.FRONT);
    } else {
      gl.disable(gl.CULL_FACE);
    }

    // Depth test
    if (ds.depthTest) {
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(!!ds.depthWrite);
    } else {
      gl.disable(gl.DEPTH_TEST);
    }
  };

  ShaderWebGLRenderer.prototype._bindVertexAttribs = function (locs) {
    var gl = this.gl;
    if (locs.a_position >= 0) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuffer);
      gl.enableVertexAttribArray(locs.a_position);
      gl.vertexAttribPointer(locs.a_position, 3, gl.FLOAT, false, 0, 0);
    }
    if (locs.a_uv0 >= 0) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.uvBuffer);
      gl.enableVertexAttribArray(locs.a_uv0);
      gl.vertexAttribPointer(locs.a_uv0, 2, gl.FLOAT, false, 0, 0);
    }
    if (locs.a_color >= 0) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.colorBuffer);
      gl.enableVertexAttribArray(locs.a_color);
      gl.vertexAttribPointer(locs.a_color, 4, gl.FLOAT, false, 0, 0);
    }
    if (locs.a_color0 >= 0) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.darkBuffer);
      gl.enableVertexAttribArray(locs.a_color0);
      gl.vertexAttribPointer(locs.a_color0, 4, gl.FLOAT, false, 0, 0);
    }
  };

  ShaderWebGLRenderer.prototype._unbindVertexAttribs = function (locs) {
    var gl = this.gl;
    if (locs.a_position >= 0) gl.disableVertexAttribArray(locs.a_position);
    if (locs.a_uv0 >= 0) gl.disableVertexAttribArray(locs.a_uv0);
    if (locs.a_color >= 0) gl.disableVertexAttribArray(locs.a_color);
    if (locs.a_color0 >= 0) gl.disableVertexAttribArray(locs.a_color0);
  };

  ShaderWebGLRenderer.prototype._drawPassthrough = function (texObj, vpMat, modelMat, opacity) {
    var gl = this.gl;
    if (!this.passthroughProgram || !texObj) return;
    gl.useProgram(this.passthroughProgram);
    gl.enable(gl.BLEND);
    gl.blendEquationSeparate(gl.FUNC_ADD, gl.FUNC_ADD);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.DEPTH_TEST);

    var locs = {
      a_position: gl.getAttribLocation(this.passthroughProgram, 'a_position'),
      a_uv0: gl.getAttribLocation(this.passthroughProgram, 'a_uv0'),
      a_color: gl.getAttribLocation(this.passthroughProgram, 'a_color'),
      a_color0: -1
    };
    this._bindVertexAttribs(locs);
    gl.uniformMatrix4fv(gl.getUniformLocation(this.passthroughProgram, 'cc_matViewProj'), false, vpMat);
    gl.uniformMatrix4fv(gl.getUniformLocation(this.passthroughProgram, 'cc_matWorld'), false, modelMat);
    gl.uniform1f(gl.getUniformLocation(this.passthroughProgram, 'u_opacity'), opacity !== undefined ? opacity : 1.0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texObj.glTex);
    gl.uniform1i(gl.getUniformLocation(this.passthroughProgram, 'texture'), 0);

    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indexBuffer);
    gl.drawElements(gl.TRIANGLES, this.indexCount, gl.UNSIGNED_SHORT, 0);
    this._unbindVertexAttribs(locs);
  };

  ShaderWebGLRenderer.prototype._drawQuadBounds = function (vpMat, modelMat) {
    var gl = this.gl;
    if (!this.boundsProgram || !this.boundsBuffer) return;
    gl.useProgram(this.boundsProgram);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    var posLoc = gl.getAttribLocation(this.boundsProgram, 'a_position');
    gl.bindBuffer(gl.ARRAY_BUFFER, this.boundsBuffer);
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 3, gl.FLOAT, false, 0, 0);
    gl.uniformMatrix4fv(gl.getUniformLocation(this.boundsProgram, 'cc_matViewProj'), false, vpMat);
    gl.uniformMatrix4fv(gl.getUniformLocation(this.boundsProgram, 'cc_matWorld'), false, modelMat);
    gl.uniform4f(gl.getUniformLocation(this.boundsProgram, 'u_lineColor'), 0.36, 0.55, 1.0, 0.85);
    gl.drawArrays(gl.LINE_LOOP, 0, 4);
    gl.disableVertexAttribArray(posLoc);
  };

  ShaderWebGLRenderer.prototype.render = function (frameState) {
    var gl = this.gl;
    var size = this.resize();
    var w = size.width;
    var h = size.height;
    var cssW = size.cssWidth;
    var cssH = size.cssHeight;
    var dpr = size.dpr;

    gl.viewport(0, 0, w, h);
    gl.disable(gl.SCISSOR_TEST);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    var zoom = Math.max(0.05, this.camera.zoom);
    var halfW = (cssW * 0.5) / zoom;
    var halfH = (cssH * 0.5) / zoom;
    var cx = this.camera.x;
    var cy = this.camera.y;

    var projMat = makeOrtho(cx - halfW, cx + halfW, cy - halfH, cy + halfH, -1000, 1000);
    var viewMat = makeIdentity4();
    var modelMat = makeModelMatrix(
      this.modelTransform.x,
      this.modelTransform.y,
      this.modelTransform.angle,
      this.modelTransform.scaleX,
      this.modelTransform.scaleY
    );

    // Optional reference backdrop image under transparent VFX
    if (this.backdropEnabled && this.backdropTex) {
      this._drawPassthrough(this.backdropTex, projMat, modelMat, this.backdropOpacity);
    }

    var splitX = Math.round(w * Math.max(0, Math.min(1, this.splitRatio)));

    // Split A/B mode: Left side shows RAW input texture
    if (this.splitEnabled && splitX > 0) {
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(0, 0, splitX, h);
      var mainTex = this.textures.texture || this.fallbackWhiteTex;
      this._drawPassthrough(mainTex, projMat, modelMat, 1.0);
      gl.disable(gl.SCISSOR_TEST);
    }

    // Active Shader Pass (Full viewport or right side of Split A/B)
    if (this.program) {
      if (this.splitEnabled) {
        var rightW = Math.max(0, w - splitX);
        if (rightW <= 0) {
          if (this.showQuadBounds) this._drawQuadBounds(projMat, modelMat);
          return;
        }
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(splitX, 0, rightW, h);
      }

      gl.useProgram(this.program);
      this._applyPipelineState(frameState.pass);
      this._bindVertexAttribs(this.activeAttribLocs);

      // Built-in Cocos 2.4 Uniforms
      var locs = this.activeUniformLocs;
      if (locs.cc_matView) gl.uniformMatrix4fv(locs.cc_matView.loc, false, viewMat);
      if (locs.cc_matViewInv) gl.uniformMatrix4fv(locs.cc_matViewInv.loc, false, viewMat);
      if (locs.cc_matProj) gl.uniformMatrix4fv(locs.cc_matProj.loc, false, projMat);
      if (locs.cc_matProjInv) gl.uniformMatrix4fv(locs.cc_matProjInv.loc, false, projMat);
      if (locs.cc_matViewProj) gl.uniformMatrix4fv(locs.cc_matViewProj.loc, false, projMat);
      if (locs.cc_matViewProjInv) gl.uniformMatrix4fv(locs.cc_matViewProjInv.loc, false, projMat);
      if (locs.cc_matWorld) gl.uniformMatrix4fv(locs.cc_matWorld.loc, false, modelMat);
      if (locs.cc_matWorldIT) gl.uniformMatrix4fv(locs.cc_matWorldIT.loc, false, modelMat);
      if (locs.cc_cameraPos) gl.uniform4f(locs.cc_cameraPos.loc, cx, cy, 1000, 1);
      if (locs.cc_time) gl.uniform4f(locs.cc_time.loc, frameState.time || 0, frameState.dt || 0.016, frameState.frameCount || 0, 0);
      if (locs.cc_screenSize) gl.uniform4f(locs.cc_screenSize.loc, w, h, 1 / w, 1 / h);
      if (locs.cc_screenScale) gl.uniform4f(locs.cc_screenScale.loc, dpr, dpr, 1 / dpr, 1 / dpr);

      // Custom Material Uniforms & Samplers
      var texUnit = 0;
      var values = frameState.values || {};
      var uNames = Object.keys(locs);
      for (var i = 0; i < uNames.length; i++) {
        var name = uNames[i];
        if (name.startsWith('cc_')) continue;
        var entry = locs[name];
        if (!entry || !entry.loc) continue;

        if (entry.type === gl.SAMPLER_2D) {
          var bound = this.textures[name] || this.fallbackWhiteTex;
          gl.activeTexture(gl.TEXTURE0 + texUnit);
          gl.bindTexture(gl.TEXTURE_2D, bound.glTex);
          gl.uniform1i(entry.loc, texUnit);
          texUnit++;
          continue;
        }

        var v = values[name];
        if (v === undefined || v === null) continue;

        switch (entry.type) {
          case gl.FLOAT:
            gl.uniform1f(entry.loc, Array.isArray(v) ? Number(v[0]) || 0 : Number(v) || 0);
            break;
          case gl.INT:
          case gl.BOOL:
            gl.uniform1i(entry.loc, Array.isArray(v) ? Math.round(Number(v[0]) || 0) : Math.round(Number(v) || 0));
            break;
          case gl.FLOAT_VEC2:
            gl.uniform2f(entry.loc, Number(v[0]) || 0, Number(v[1]) || 0);
            break;
          case gl.FLOAT_VEC3:
            gl.uniform3f(entry.loc, Number(v[0]) || 0, Number(v[1]) || 0, Number(v[2]) || 0);
            break;
          case gl.FLOAT_VEC4:
            gl.uniform4f(entry.loc, Number(v[0]) || 0, Number(v[1]) || 0, Number(v[2]) || 0, v[3] !== undefined ? Number(v[3]) : 1);
            break;
          case gl.INT_VEC2:
            gl.uniform2i(entry.loc, Math.round(v[0] || 0), Math.round(v[1] || 0));
            break;
          case gl.INT_VEC3:
            gl.uniform3i(entry.loc, Math.round(v[0] || 0), Math.round(v[1] || 0), Math.round(v[2] || 0));
            break;
          case gl.INT_VEC4:
            gl.uniform4i(entry.loc, Math.round(v[0] || 0), Math.round(v[1] || 0), Math.round(v[2] || 0), Math.round(v[3] || 0));
            break;
          default:
            break;
        }
      }

      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indexBuffer);
      gl.drawElements(gl.TRIANGLES, this.indexCount, gl.UNSIGNED_SHORT, 0);
      this._unbindVertexAttribs(this.activeAttribLocs);

      if (this.splitEnabled) {
        gl.disable(gl.SCISSOR_TEST);
      }
    }

    if (this.showQuadBounds) {
      this._drawQuadBounds(projMat, modelMat);
    }
  };

  ShaderWebGLRenderer.prototype.capturePngDataUrl = function (bgCssColor) {
    var out = document.createElement('canvas');
    out.width = this.canvas.width;
    out.height = this.canvas.height;
    var ctx = out.getContext('2d');
    if (bgCssColor && bgCssColor !== 'transparent') {
      ctx.fillStyle = bgCssColor;
      ctx.fillRect(0, 0, out.width, out.height);
    }
    ctx.drawImage(this.canvas, 0, 0);
    return out.toDataURL('image/png');
  };

  ShaderWebGLRenderer.prototype.dispose = function () {
    var gl = this.gl;
    if (this.program) gl.deleteProgram(this.program);
    if (this.passthroughProgram) gl.deleteProgram(this.passthroughProgram);
    if (this.boundsProgram) gl.deleteProgram(this.boundsProgram);
    Object.keys(this.textures).forEach(function (k) {
      if (this.textures[k] && this.textures[k].glTex) gl.deleteTexture(this.textures[k].glTex);
    }, this);
    if (this.fallbackWhiteTex && this.fallbackWhiteTex.glTex) gl.deleteTexture(this.fallbackWhiteTex.glTex);
    if (this.backdropTex && this.backdropTex.glTex) gl.deleteTexture(this.backdropTex.glTex);
  };

  global.ShaderWebGLRenderer = ShaderWebGLRenderer;
  global.ShaderBuiltinTextures = {
    createCanvas: createBuiltinTextureCanvas,
    PRESETS: [
      { id: 'hero-emblem', name: 'Hero Emblem', desc: 'Cartoon shield + gem + alpha' },
      { id: 'flame-mask', name: 'Flame Mask', desc: 'Luminance fire plume (Apex)' },
      { id: 'text-label', name: 'Dynamic Text', desc: 'Live custom Label canvas' },
      { id: 'uv-grid', name: 'UV Grid 8×8', desc: 'Cocos 2.4 UV orientation test' },
      { id: 'rainbow-lut', name: 'Rainbow LUT', desc: '1D gradient strip (uGradientTex)' },
      { id: 'noise', name: 'FBM Noise', desc: 'Tileable 256×256 value noise' },
      { id: 'radial-glow', name: 'Radial Glow', desc: 'Soft centered glow disc' },
      { id: 'white', name: 'Solid White', desc: '16×16 white (procedural VFX)' },
      { id: 'black', name: 'Solid Black', desc: '16×16 black mask' }
    ]
  };
}(typeof self !== 'undefined' ? self : this));
