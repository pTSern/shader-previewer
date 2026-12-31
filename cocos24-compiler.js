/**
 * Cocos24ShaderCompiler — Cocos Creator 2.4.x .effect & .mtl Parser, GLSL ES 1.00 Transpiler,
 * Built-in Chunks, Metadata Analyzer (Colors, Inline Comments, Auto-Time Hints) & .mtl Serializer.
 *
 * Works in both Browser (window.CocosShaderCompiler) and Node.js (module.exports).
 * Architected with versioned backend routing so Cocos 3.x can be plugged in later.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.CocosShaderCompiler = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ===========================================================================
  // Official Cocos Creator 2.4.5 Built-in Shader Chunks
  // ===========================================================================
  var BUILTIN_CHUNKS_24 = {
    'cc-global': [
      '#pragma builtin(global)',
      'uniform CCGlobal {',
      '  mat4 cc_matView;',
      '  mat4 cc_matViewInv;',
      '  mat4 cc_matProj;',
      '  mat4 cc_matProjInv;',
      '  mat4 cc_matViewProj;',
      '  mat4 cc_matViewProjInv;',
      '  vec4 cc_cameraPos;',
      '  vec4 cc_time;',
      '  mediump vec4 cc_screenSize;',
      '  mediump vec4 cc_screenScale;',
      '};'
    ].join('\n'),

    'cc-local': [
      '#pragma builtin(local)',
      'uniform CCLocal {',
      '  mat4 cc_matWorld;',
      '  mat4 cc_matWorldIT;',
      '};'
    ].join('\n'),

    'alpha-test': [
      '#if USE_ALPHA_TEST',
      '  uniform ALPHA_TEST {',
      '    float alphaThreshold;',
      '  };',
      '#endif',
      '',
      'void ALPHA_TEST (in vec4 color) {',
      '  #if USE_ALPHA_TEST',
      '    if (color.a < alphaThreshold) discard;',
      '  #endif',
      '}',
      '',
      'void ALPHA_TEST (in float alpha) {',
      '  #if USE_ALPHA_TEST',
      '    if (alpha < alphaThreshold) discard;',
      '  #endif',
      '}'
    ].join('\n'),

    'gamma': [
      '#define SRGBToLinear(gamma) ((gamma) * (gamma))',
      '#define LinearToSRGB(linear) sqrt(linear)'
    ].join('\n'),

    'common': [
      '#define PI 3.14159265359',
      '#define PI2 6.28318530718',
      '#define EPSILON 1e-6',
      '#define LOG2 1.442695',
      '#define saturate(a) clamp(a, 0.0, 1.0)'
    ].join('\n'),

    'output': [
      '#include <gamma>',
      'vec4 CCFragOutput (vec4 color) {',
      '  #if OUTPUT_TO_GAMMA',
      '    color.rgb = LinearToSRGB(color.rgb);',
      '  #endif',
      '  return color;',
      '}'
    ].join('\n'),

    'packing': [
      'vec4 packDepthToRGBA(float depth) {',
      '  vec4 ret = vec4(1.0, 255.0, 65025.0, 160581375.0) * depth;',
      '  ret = fract(ret);',
      '  ret -= ret.yzww * vec4(1.0 / 255.0, 1.0 / 255.0, 1.0 / 255.0, 0.0);',
      '  return ret;',
      '}',
      'float unpackRGBAToDepth(vec4 color) {',
      '  return dot(color, vec4(1.0, 1.0 / 255.0, 1.0 / 65025.0, 1.0 / 160581375.0));',
      '}'
    ].join('\n'),

    'unpack': [
      'vec3 unpackNormal(vec4 nmap) {',
      '  return nmap.xyz * 2.0 - 1.0;',
      '}',
      'vec3 unpackRGBE(vec4 rgbe) {',
      '  return rgbe.rgb * pow(2.0, rgbe.a * 255.0 - 128.0);',
      '}'
    ].join('\n'),

    'texture': [
      '#include <gamma>'
      // CCTexture & CCTextureRGB are expanded directly by the Cocos 2.4 macro expander
    ].join('\n'),

    'transform': [
      'vec4 quaternionFromAxisAngle(float angle, vec3 axis) {',
      '  angle /= 2.0;',
      '  float s = sin(angle);',
      '  return vec4(s * axis, cos(angle));',
      '}',
      'void rotateCorner(inout vec2 corner, float angle) {',
      '  float xOS = cos(angle) * corner.x - sin(angle) * corner.y;',
      '  float yOS = sin(angle) * corner.x + cos(angle) * corner.y;',
      '  corner.x = xOS;',
      '  corner.y = yOS;',
      '}'
    ].join('\n')
  };

  // ===========================================================================
  // Built-in Cocos Creator 2.4.5 Effects (UUID-matched & Always Available)
  // ===========================================================================
  var BUILTIN_EFFECTS_24 = [
    {
      id: 'builtin:builtin-2d-sprite',
      name: 'builtin-2d-sprite',
      uuid: '2874f8dd-416c-4440-81b7-555975426e93',
      category: 'builtin',
      source: [
        '// Cocos Creator 2.4.x Built-in 2D Sprite Effect',
        'CCEffect %{',
        '  techniques:',
        '  - passes:',
        '    - vert: vs',
        '      frag: fs',
        '      blendState:',
        '        targets:',
        '        - blend: true',
        '      rasterizerState:',
        '        cullMode: none',
        '      properties:',
        '        texture: { value: white }',
        '        alphaThreshold: { value: 0.5 }',
        '}%',
        '',
        'CCProgram vs %{',
        '  precision highp float;',
        '  #include <cc-global>',
        '  #include <cc-local>',
        '  in vec3 a_position;',
        '  in vec4 a_color;',
        '  out vec4 v_color;',
        '  #if USE_TEXTURE',
        '  in vec2 a_uv0;',
        '  out vec2 v_uv0;',
        '  #endif',
        '  void main () {',
        '    vec4 pos = vec4(a_position, 1.0);',
        '    #if CC_USE_MODEL',
        '    pos = cc_matViewProj * cc_matWorld * pos;',
        '    #else',
        '    pos = cc_matViewProj * pos;',
        '    #endif',
        '    #if USE_TEXTURE',
        '    v_uv0 = a_uv0;',
        '    #endif',
        '    v_color = a_color;',
        '    gl_Position = pos;',
        '  }',
        '}%',
        '',
        'CCProgram fs %{',
        '  precision highp float;',
        '  #include <alpha-test>',
        '  #include <texture>',
        '  in vec4 v_color;',
        '  #if USE_TEXTURE',
        '  in vec2 v_uv0;',
        '  uniform sampler2D texture;',
        '  #endif',
        '  void main () {',
        '    vec4 o = vec4(1, 1, 1, 1);',
        '    #if USE_TEXTURE',
        '      CCTexture(texture, v_uv0, o);',
        '    #endif',
        '    o *= v_color;',
        '    ALPHA_TEST(o);',
        '    gl_FragColor = o;',
        '  }',
        '}%'
      ].join('\n')
    },
    {
      id: 'builtin:builtin-2d-gray-sprite',
      name: 'builtin-2d-gray-sprite',
      uuid: '144c3297-af63-49e8-b8ef-1cfa29b3be28',
      category: 'builtin',
      source: [
        '// Cocos Creator 2.4.x Built-in 2D Gray Sprite Effect',
        'CCEffect %{',
        '  techniques:',
        '  - passes:',
        '    - vert: vs',
        '      frag: fs',
        '      blendState:',
        '        targets:',
        '        - blend: true',
        '      rasterizerState:',
        '        cullMode: none',
        '      properties:',
        '        texture: { value: white }',
        '        alphaThreshold: { value: 0.5 }',
        '}%',
        '',
        'CCProgram vs %{',
        '  precision highp float;',
        '  #include <cc-global>',
        '  #include <cc-local>',
        '  in vec3 a_position;',
        '  in vec4 a_color;',
        '  out vec4 v_color;',
        '  #if USE_TEXTURE',
        '  in vec2 a_uv0;',
        '  out vec2 v_uv0;',
        '  #endif',
        '  void main () {',
        '    vec4 pos = vec4(a_position, 1.0);',
        '    #if CC_USE_MODEL',
        '    pos = cc_matViewProj * cc_matWorld * pos;',
        '    #else',
        '    pos = cc_matViewProj * pos;',
        '    #endif',
        '    #if USE_TEXTURE',
        '    v_uv0 = a_uv0;',
        '    #endif',
        '    v_color = a_color;',
        '    gl_Position = pos;',
        '  }',
        '}%',
        '',
        'CCProgram fs %{',
        '  precision highp float;',
        '  #include <alpha-test>',
        '  #include <texture>',
        '  in vec4 v_color;',
        '  #if USE_TEXTURE',
        '  in vec2 v_uv0;',
        '  uniform sampler2D texture;',
        '  #endif',
        '  void main () {',
        '    vec4 o = vec4(1, 1, 1, 1);',
        '    #if USE_TEXTURE',
        '      CCTexture(texture, v_uv0, o);',
        '    #endif',
        '    o *= v_color;',
        '    ALPHA_TEST(o);',
        '    float gray = 0.2126 * o.r + 0.7152 * o.g + 0.0722 * o.b;',
        '    gl_FragColor = vec4(gray, gray, gray, o.a);',
        '  }',
        '}%'
      ].join('\n')
    },
    {
      id: 'builtin:builtin-2d-spine',
      name: 'builtin-2d-spine',
      uuid: '0e93aeaa-0b53-4e40-b8e0-6268b4e07bd7',
      category: 'builtin',
      source: [
        '// Cocos Creator 2.4.x Built-in 2D Spine Effect',
        'CCEffect %{',
        '  techniques:',
        '  - passes:',
        '    - vert: vs',
        '      frag: fs',
        '      blendState:',
        '        targets:',
        '        - blend: true',
        '      rasterizerState:',
        '        cullMode: none',
        '      properties:',
        '        texture: { value: white }',
        '        alphaThreshold: { value: 0.5 }',
        '}%',
        '',
        'CCProgram vs %{',
        '  precision highp float;',
        '  #include <cc-global>',
        '  #include <cc-local>',
        '  in vec3 a_position;',
        '  in vec4 a_color;',
        '  #if USE_TINT',
        '    in vec4 a_color0;',
        '  #endif',
        '  in vec2 a_uv0;',
        '  out vec2 v_uv0;',
        '  out vec4 v_light;',
        '  #if USE_TINT',
        '    out vec4 v_dark;',
        '  #endif',
        '  void main () {',
        '    mat4 mvp;',
        '    #if CC_USE_MODEL',
        '      mvp = cc_matViewProj * cc_matWorld;',
        '    #else',
        '      mvp = cc_matViewProj;',
        '    #endif',
        '    v_uv0 = a_uv0;',
        '    v_light = a_color;',
        '    #if USE_TINT',
        '      v_dark = a_color0;',
        '    #endif',
        '    gl_Position = mvp * vec4(a_position, 1.0);',
        '  }',
        '}%',
        '',
        'CCProgram fs %{',
        '  precision highp float;',
        '  uniform sampler2D texture;',
        '  in vec2 v_uv0;',
        '  in vec4 v_light;',
        '  #if USE_TINT',
        '    in vec4 v_dark;',
        '  #endif',
        '  #include <alpha-test>',
        '  #include <texture>',
        '  void main () {',
        '    vec4 texColor = vec4(1.0);',
        '    CCTexture(texture, v_uv0, texColor);',
        '    vec4 finalColor;',
        '    #if USE_TINT',
        '      finalColor.a = v_light.a * texColor.a;',
        '      finalColor.rgb = ((texColor.a - 1.0) * v_dark.a + 1.0 - texColor.rgb) * v_dark.rgb + texColor.rgb * v_light.rgb;',
        '    #else',
        '      finalColor = texColor * v_light;',
        '    #endif',
        '    ALPHA_TEST(finalColor);',
        '    gl_FragColor = finalColor;',
        '  }',
        '}%'
      ].join('\n')
    },
    {
      id: 'builtin:builtin-2d-label',
      name: 'builtin-2d-label',
      uuid: 'f18742d7-56d2-4eb5-ae49-2d9d710b37c8',
      category: 'builtin',
      source: [
        '// Cocos Creator 2.4.x Built-in 2D Label Effect',
        'CCEffect %{',
        '  techniques:',
        '  - passes:',
        '    - vert: vs',
        '      frag: fs',
        '      blendState:',
        '        targets:',
        '        - blend: true',
        '      rasterizerState:',
        '        cullMode: none',
        '      properties:',
        '        texture: { value: white }',
        '        alphaThreshold: { value: 0.5 }',
        '}%',
        '',
        'CCProgram vs %{',
        '  precision highp float;',
        '  #include <cc-global>',
        '  #include <cc-local>',
        '  in vec3 a_position;',
        '  in vec4 a_color;',
        '  out vec4 v_color;',
        '  #if USE_TEXTURE',
        '  in vec2 a_uv0;',
        '  out vec2 v_uv0;',
        '  #endif',
        '  void main () {',
        '    vec4 pos = vec4(a_position, 1.0);',
        '    #if CC_USE_MODEL',
        '    pos = cc_matViewProj * cc_matWorld * pos;',
        '    #else',
        '    pos = cc_matViewProj * pos;',
        '    #endif',
        '    #if USE_TEXTURE',
        '    v_uv0 = a_uv0;',
        '    #endif',
        '    v_color = a_color;',
        '    gl_Position = pos;',
        '  }',
        '}%',
        '',
        'CCProgram fs %{',
        '  precision highp float;',
        '  #include <alpha-test>',
        '  #include <texture>',
        '  in vec4 v_color;',
        '  #if USE_TEXTURE',
        '  in vec2 v_uv0;',
        '  uniform sampler2D texture;',
        '  #endif',
        '  void main () {',
        '    vec4 o = vec4(1, 1, 1, 1);',
        '    #if USE_TEXTURE',
        '      CCTexture(texture, v_uv0, o);',
        '    #endif',
        '    o *= v_color;',
        '    ALPHA_TEST(o);',
        '    gl_FragColor = o;',
        '  }',
        '}%'
      ].join('\n')
    }
  ];

  var BUILTIN_UUID_MAP = {};
  for (var bi = 0; bi < BUILTIN_EFFECTS_24.length; bi++) {
    BUILTIN_UUID_MAP[BUILTIN_EFFECTS_24[bi].uuid] = BUILTIN_EFFECTS_24[bi];
  }

  var BUILTIN_UNIFORM_NAMES = new Set([
    'cc_matView', 'cc_matViewInv', 'cc_matProj', 'cc_matProjInv',
    'cc_matViewProj', 'cc_matViewProjInv', 'cc_cameraPos', 'cc_time',
    'cc_screenSize', 'cc_screenScale', 'cc_matWorld', 'cc_matWorldIT'
  ]);

  var SYSTEM_DEFINES = new Set([
    'GL_ES', 'GL_FRAGMENT_PRECISION_HIGH', '__VERSION__', '__LINE__', '__FILE__'
  ]);

  // ===========================================================================
  // Version Detection (Cocos 2.4.x vs 3.x)
  // ===========================================================================
  function detectEffectVersion(source) {
    var text = String(source || '');
    if (/#include\s+<builtin\/uniforms\/|#include\s+<legacy\/|CC_SURFACES_|cc_spriteTexture|vec4\s+frag\s*\(\s*\)\s*\{|vec4\s+vert\s*\(\s*\)\s*\{/.test(text)) {
      return '3.x';
    }
    return '2.4.x';
  }

  // ===========================================================================
  // Zero-Dependency YAML Subset Parser for CCEffect %{ ... }%
  // Supports block maps, block sequences, flow maps { a: 1 }, flow arrays [1, 2],
  // booleans, numbers, quoted/unquoted strings, YAML # comments, and // comments.
  // ===========================================================================
  function stripYamlComment(line) {
    var inSingle = false;
    var inDouble = false;
    for (var i = 0; i < line.length; i++) {
      var ch = line[i];
      if (ch === "'" && !inDouble) { inSingle = !inSingle; continue; }
      if (ch === '"' && !inSingle) { inDouble = !inDouble; continue; }
      if (!inSingle && !inDouble) {
        if (ch === '#') {
          if (i === 0 || /\s/.test(line[i - 1])) return line.slice(0, i);
        }
        if (ch === '/' && line[i + 1] === '/') {
          return line.slice(0, i);
        }
      }
    }
    return line;
  }

  function parseScalar(raw) {
    var s = String(raw || '').trim();
    if (s === '' || s === 'null' || s === '~') return null;
    if (s === 'true' || s === 'True' || s === 'TRUE') return true;
    if (s === 'false' || s === 'False' || s === 'FALSE') return false;
    if ((s[0] === '"' && s[s.length - 1] === '"') || (s[0] === "'" && s[s.length - 1] === "'")) {
      return s.slice(1, -1);
    }
    if (/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(s)) {
      return parseFloat(s);
    }
    return s;
  }

  function splitFlowTopLevel(str, sep) {
    var parts = [];
    var cur = '';
    var depthBrace = 0;
    var depthBracket = 0;
    var inSingle = false;
    var inDouble = false;
    for (var i = 0; i < str.length; i++) {
      var ch = str[i];
      if (ch === "'" && !inDouble) { inSingle = !inSingle; cur += ch; continue; }
      if (ch === '"' && !inSingle) { inDouble = !inDouble; cur += ch; continue; }
      if (!inSingle && !inDouble) {
        if (ch === '{') depthBrace++;
        else if (ch === '}') depthBrace--;
        else if (ch === '[') depthBracket++;
        else if (ch === ']') depthBracket--;
        else if (ch === sep && depthBrace === 0 && depthBracket === 0) {
          parts.push(cur);
          cur = '';
          continue;
        }
      }
      cur += ch;
    }
    if (cur.trim() !== '') parts.push(cur);
    return parts;
  }

  function findFlowColon(str) {
    var depthBrace = 0;
    var depthBracket = 0;
    var inSingle = false;
    var inDouble = false;
    for (var i = 0; i < str.length; i++) {
      var ch = str[i];
      if (ch === "'" && !inDouble) { inSingle = !inSingle; continue; }
      if (ch === '"' && !inSingle) { inDouble = !inDouble; continue; }
      if (!inSingle && !inDouble) {
        if (ch === '{') depthBrace++;
        else if (ch === '}') depthBrace--;
        else if (ch === '[') depthBracket++;
        else if (ch === ']') depthBracket--;
        else if (ch === ':' && depthBrace === 0 && depthBracket === 0) {
          if (i + 1 === str.length || /\s/.test(str[i + 1]) || str[i + 1] === '{' || str[i + 1] === '[') {
            return i;
          }
        }
      }
    }
    return -1;
  }

  function parseFlowValue(raw) {
    var s = String(raw || '').trim();
    if (!s) return null;
    if (s[0] === '[' && s[s.length - 1] === ']') {
      var innerArr = s.slice(1, -1).trim();
      if (!innerArr) return [];
      return splitFlowTopLevel(innerArr, ',').map(parseFlowValue);
    }
    if (s[0] === '{' && s[s.length - 1] === '}') {
      var innerObj = s.slice(1, -1).trim();
      var obj = {};
      if (!innerObj) return obj;
      var entries = splitFlowTopLevel(innerObj, ',');
      for (var i = 0; i < entries.length; i++) {
        var entry = entries[i].trim();
        if (!entry) continue;
        var colon = findFlowColon(entry);
        if (colon >= 0) {
          var k = String(parseScalar(entry.slice(0, colon)));
          var v = parseFlowValue(entry.slice(colon + 1));
          obj[k] = v;
        }
      }
      return obj;
    }
    return parseScalar(s);
  }

  function parseYamlSubset(yamlText) {
    var rawLines = String(yamlText || '').replace(/\r\n/g, '\n').split('\n');
    var lines = [];
    for (var i = 0; i < rawLines.length; i++) {
      var cleaned = stripYamlComment(rawLines[i]).replace(/\s+$/, '');
      if (!cleaned.trim()) continue;
      var indent = 0;
      while (indent < cleaned.length && cleaned[indent] === ' ') indent++;
      // Tabs count as 2 spaces
      if (cleaned[indent] === '\t') {
        var tabs = cleaned.match(/^[ \t]+/)[0];
        indent = tabs.replace(/\t/g, '  ').length;
      }
      lines.push({ indent: indent, text: cleaned.trim(), lineNo: i + 1 });
    }

    var idx = 0;

    function parseBlock(minIndent) {
      if (idx >= lines.length) return null;
      var first = lines[idx];
      if (first.indent < minIndent) return null;

      // Sequence block
      if (/^-(?:\s+|$)/.test(first.text)) {
        var arr = [];
        var seqIndent = first.indent;
        while (idx < lines.length && lines[idx].indent === seqIndent && /^-(?:\s+|$)/.test(lines[idx].text)) {
          var itemLine = lines[idx];
          var rest = itemLine.text.slice(1).trim();
          idx++;
          if (!rest) {
            arr.push(parseBlock(seqIndent + 1));
          } else {
            var colon = findFlowColon(rest);
            if (colon >= 0 && rest[0] !== '{' && rest[0] !== '[') {
              // Inline map starting on `- key: val` line
              var obj = {};
              var key = String(parseScalar(rest.slice(0, colon)));
              var valStr = rest.slice(colon + 1).trim();
              var dashMatch = itemLine.text.match(/^-\s+/);
              var itemBaseIndent = seqIndent + (dashMatch ? dashMatch[0].length : 2);
              if (valStr) {
                obj[key] = parseFlowValue(valStr);
              } else if (idx < lines.length && lines[idx].indent === itemBaseIndent && /^-(?:\s+|$)/.test(lines[idx].text)) {
                obj[key] = parseBlock(itemBaseIndent);
              } else {
                obj[key] = parseBlock(itemBaseIndent + 1);
              }
              // Consume sibling keys indented under this sequence item
              while (idx < lines.length && lines[idx].indent >= itemBaseIndent) {
                var sub = lines[idx];
                if (/^-(?:\s+|$)/.test(sub.text) && sub.indent <= seqIndent) break;
                if (sub.indent > itemBaseIndent) { idx++; continue; }
                var subColon = findFlowColon(sub.text);
                if (subColon < 0) { idx++; continue; }
                var subKey = String(parseScalar(sub.text.slice(0, subColon)));
                var subValStr = sub.text.slice(subColon + 1).trim();
                var subIndent = sub.indent;
                idx++;
                if (subValStr) {
                  obj[subKey] = parseFlowValue(subValStr);
                } else if (idx < lines.length && lines[idx].indent === subIndent && /^-(?:\s+|$)/.test(lines[idx].text)) {
                  obj[subKey] = parseBlock(subIndent);
                } else {
                  obj[subKey] = parseBlock(subIndent + 1);
                }
              }
              arr.push(obj);
            } else {
              arr.push(parseFlowValue(rest));
            }
          }
        }
        return arr;
      }

      // Mapping block
      var map = {};
      var mapIndent = first.indent;
      while (idx < lines.length && lines[idx].indent === mapIndent) {
        var line = lines[idx];
        if (/^-(?:\s+|$)/.test(line.text)) break;
        var c = findFlowColon(line.text);
        if (c < 0) { idx++; continue; }
        var k = String(parseScalar(line.text.slice(0, c)));
        var vStr = line.text.slice(c + 1).trim();
        idx++;
        if (vStr) {
          map[k] = parseFlowValue(vStr);
        } else {
          // Next line may be a sequence at same indent (common in YAML: `targets:\n- blend: true`) or indented child
          if (idx < lines.length && lines[idx].indent === mapIndent && /^-(?:\s+|$)/.test(lines[idx].text)) {
            map[k] = parseBlock(mapIndent);
          } else {
            map[k] = parseBlock(mapIndent + 1);
          }
        }
      }
      return map;
    }

    return parseBlock(0) || {};
  }

  // ===========================================================================
  // Extract CCEffect %{ ... }% and CCProgram <name> %{ ... }% Blocks
  // ===========================================================================
  function extractBlocks(source) {
    var text = String(source || '').replace(/\r\n/g, '\n');
    var effectYaml = '';
    var effectStartLine = 1;
    var programs = {};

    var effectMatch = text.match(/CCEffect\s*%\{([\s\S]*?)\}%/);
    if (effectMatch) {
      effectYaml = effectMatch[1];
      effectStartLine = text.slice(0, effectMatch.index).split('\n').length;
    }

    var progRe = /CCProgram\s+([A-Za-z0-9_\-]+)\s*%\{([\s\S]*?)\}%/g;
    var m;
    while ((m = progRe.exec(text)) !== null) {
      var startLine = text.slice(0, m.index).split('\n').length;
      programs[m[1]] = {
        name: m[1],
        code: m[2],
        startLine: startLine
      };
    }

    return {
      effectYaml: effectYaml,
      effectStartLine: effectStartLine,
      programs: programs,
      headerComments: extractHeaderComments(text)
    };
  }

  function extractHeaderComments(text) {
    var lines = text.split('\n');
    var out = [];
    for (var i = 0; i < lines.length; i++) {
      var t = lines[i].trim();
      if (!t) {
        if (out.length > 0) break;
        continue;
      }
      if (t.startsWith('//')) {
        out.push(t.replace(/^\/\/\s?/, ''));
      } else {
        break;
      }
    }
    return out;
  }

  // ===========================================================================
  // Include Expansion & Cocos 2.4 Macro Unrolling
  // ===========================================================================
  function expandIncludes(code, customChunks, depth) {
    var d = depth || 0;
    if (d > 12) return code;
    return code.replace(/^[ \t]*#include\s+[<"]([^>"]+)[>"][ \t]*$/gm, function (match, name) {
      var key = String(name || '').trim().replace(/\.(inc|chunk)$/i, '');
      var chunk = (customChunks && (customChunks[key] || customChunks[name])) || BUILTIN_CHUNKS_24[key];
      if (!chunk) {
        return '// [shader-preview] Missing chunk: <' + name + '>';
      }
      return expandIncludes(chunk, customChunks, d + 1);
    });
  }

  function parseCallArgs(str, startParenIdx) {
    var depth = 0;
    var args = [];
    var cur = '';
    for (var i = startParenIdx; i < str.length; i++) {
      var ch = str[i];
      if (ch === '(') {
        if (depth > 0) cur += ch;
        depth++;
      } else if (ch === ')') {
        depth--;
        if (depth === 0) {
          args.push(cur.trim());
          return { args: args, endIdx: i };
        }
        cur += ch;
      } else if (ch === ',' && depth === 1) {
        args.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    return null;
  }

  function expandCCTextureMacros(code) {
    var out = code;
    var macroNames = ['CCTextureRGB', 'CCTexture'];
    for (var m = 0; m < macroNames.length; m++) {
      var macro = macroNames[m];
      var re = new RegExp('\\b' + macro + '\\s*\\(', 'g');
      var result = '';
      var lastIdx = 0;
      var match;
      while ((match = re.exec(out)) !== null) {
        // Ignore if inside a line comment
        var lineStart = out.lastIndexOf('\n', match.index) + 1;
        var linePrefix = out.slice(lineStart, match.index);
        if (/\/\//.test(linePrefix)) continue;

        var parenIdx = match.index + match[0].length - 1;
        var parsed = parseCallArgs(out, parenIdx);
        if (!parsed || parsed.args.length < 3) continue;

        var texArg = parsed.args[0];
        var uvArg = parsed.args[1];
        var colArg = parsed.args[2];
        var afterEnd = parsed.endIdx + 1;
        // Consume optional trailing semicolon
        var wsSemi = out.slice(afterEnd).match(/^\s*;/);
        if (wsSemi) afterEnd += wsSemi[0].length;

        var texIdent = texArg.replace(/[^A-Za-z0-9_]/g, '');
        var alphaMacro = 'CC_USE_ALPHA_ATLAS_' + texIdent;
        var rgbOnly = (macro === 'CCTextureRGB');

        var expansion = [
          '{',
          '  vec4 _cc_tex_tmp = texture2D(' + texArg + ', ' + uvArg + ');',
          '  #if ' + alphaMacro,
          '    _cc_tex_tmp.a *= texture2D(' + texArg + ', (' + uvArg + ') + vec2(0.0, 0.5)).r;',
          '  #endif',
          '  #if INPUT_IS_GAMMA',
          '    (' + colArg + ').rgb *= SRGBToLinear(_cc_tex_tmp.rgb);',
          rgbOnly ? '' : '    (' + colArg + ').a *= _cc_tex_tmp.a;',
          '  #else',
          rgbOnly ? '    (' + colArg + ').rgb *= _cc_tex_tmp.rgb;' : '    (' + colArg + ') *= _cc_tex_tmp;',
          '  #endif',
          '}'
        ].filter(Boolean).join('\n');

        result += out.slice(lastIdx, match.index) + expansion;
        lastIdx = afterEnd;
        re.lastIndex = afterEnd;
      }
      result += out.slice(lastIdx);
      out = result;
    }
    return out;
  }

  function unrollPragmaFor(code) {
    return code.replace(/#pragma\s+for\s+(\w+)\s+in\s+range\(\s*(\d+)\s*,\s*(\d+)\s*\)([\s\S]*?)#pragma\s+endFor/g, function (_, idxName, beginStr, endStr, body) {
      var b = parseInt(beginStr, 10);
      var e = parseInt(endStr, 10);
      if (isNaN(b) || isNaN(e)) return '';
      var out = '';
      var tokenRe = new RegExp('\\{' + idxName + '\\}', 'g');
      for (var i = b; i < e; i++) {
        out += body.replace(tokenRe, String(i));
      }
      return out;
    });
  }

  // ===========================================================================
  // Extract Uniform Metadata (Types, Blocks, Inline Comments, Component Hints)
  // ===========================================================================
  function parseComponentLabelsFromComment(comment, vecSize) {
    if (!comment) return null;
    var labels = new Array(vecSize);
    var axisNames = ['x', 'y', 'z', 'w'];
    var foundAny = false;

    // Match patterns like `x: elapsed, y: speed, z: intensity, w: seed` or `yzw: flash RGB`
    var parts = comment.split(/[,;|]/);
    for (var i = 0; i < parts.length; i++) {
      var part = parts[i].trim();
      var m = part.match(/^([xyzwrgba]{1,4})\s*[:=]\s*(.+)$/i);
      if (m) {
        var key = m[1].toLowerCase();
        var desc = m[2].trim();
        if (key.length === 1) {
          var idx = axisNames.indexOf(key);
          if (idx < 0) idx = 'rgba'.indexOf(key);
          if (idx >= 0 && idx < vecSize) {
            labels[idx] = desc;
            foundAny = true;
          }
        } else if (key === 'rgb' || key === 'xyz') {
          labels[0] = labels[0] || (desc + ' (R)');
          labels[1] = labels[1] || (desc + ' (G)');
          labels[2] = labels[2] || (desc + ' (B)');
          foundAny = true;
        } else if (key === 'yzw') {
          labels[1] = labels[1] || (desc + ' (R)');
          labels[2] = labels[2] || (desc + ' (G)');
          labels[3] = labels[3] || (desc + ' (B)');
          foundAny = true;
        } else if (key === 'xy') {
          labels[0] = labels[0] || (desc + ' X');
          labels[1] = labels[1] || (desc + ' Y');
          foundAny = true;
        } else if (key === 'zw') {
          labels[2] = labels[2] || (desc + ' Z');
          labels[3] = labels[3] || (desc + ' W');
          foundAny = true;
        }
      }
    }
    return foundAny ? labels : null;
  }

  function extractUniformMetadataAndFlattenUbos(code) {
    var uniforms = {};
    var samplers = [];

    function registerUniform(name, type, blockName, comment) {
      if (BUILTIN_UNIFORM_NAMES.has(name)) return;
      if (!uniforms[name]) {
        uniforms[name] = {
          name: name,
          type: type,
          block: blockName || null,
          comment: comment || ''
        };
      } else if (comment && !uniforms[name].comment) {
        uniforms[name].comment = comment;
      }
      if (type === 'sampler2D' || type === 'samplerCube') {
        if (samplers.indexOf(name) === -1) samplers.push(name);
      }
    }

    // 1. Strip #pragma builtin(...) and bare #pragma
    var work = code
      .replace(/^[ \t]*#pragma\s+builtin\([^)]*\)[ \t]*$/gm, '')
      .replace(/^[ \t]*#pragma[ \t]*$/gm, '');

    // 2. Flatten UBO blocks: `uniform BlockName { ... };`
    work = work.replace(/uniform\s+([A-Za-z_]\w*)\s*\{([\s\S]*?)\}\s*;/g, function (_, blockName, body) {
      var bodyLines = body.split('\n');
      var flattened = [];
      for (var i = 0; i < bodyLines.length; i++) {
        var rawLine = bodyLines[i];
        var trimmed = rawLine.trim();
        if (!trimmed) continue;
        if (trimmed.startsWith('//') || trimmed.startsWith('#')) {
          flattened.push(rawLine);
          continue;
        }
        var commentMatch = rawLine.match(/\/\/(.*)$/);
        var comment = commentMatch ? commentMatch[1].trim() : '';
        var declPart = rawLine.replace(/\/\/.*$/, '').trim();
        var m = declPart.match(/^(?:(lowp|mediump|highp)\s+)?(float|int|bool|vec2|vec3|vec4|ivec2|ivec3|ivec4|mat2|mat3|mat4)\s+([A-Za-z_]\w*)(?:\s*\[[^\]]+\])?\s*;$/);
        if (m) {
          var prec = m[1] ? (m[1] + ' ') : '';
          var type = m[2];
          var uName = m[3];
          registerUniform(uName, type, blockName, comment);
          flattened.push('uniform ' + prec + type + ' ' + uName + ';');
        } else if (declPart) {
          // Handle comma-separated declarations or fallback
          flattened.push(declPart.startsWith('uniform ') ? declPart : ('uniform ' + declPart));
        }
      }
      return flattened.join('\n');
    });

    // 3. Scan standalone uniforms (samplers or standalone scalars/vectors)
    var lines = work.split('\n');
    for (var j = 0; j < lines.length; j++) {
      var line = lines[j];
      var cm = line.match(/\/\/(.*)$/);
      var cmt = cm ? cm[1].trim() : '';
      var codeOnly = line.replace(/\/\/.*$/, '').trim();
      var um = codeOnly.match(/^uniform\s+(?:(lowp|mediump|highp)\s+)?(sampler2D|samplerCube|float|int|bool|vec2|vec3|vec4|ivec2|ivec3|ivec4|mat2|mat3|mat4)\s+([A-Za-z_]\w*)\s*;$/);
      if (um) {
        registerUniform(um[3], um[2], null, cmt);
      }
    }

    return {
      code: work,
      uniforms: uniforms,
      samplers: samplers
    };
  }

  // ===========================================================================
  // Extract #if / #ifdef / #ifndef Defines
  // ===========================================================================
  function extractDefines(code) {
    var defines = new Set();
    var lines = code.split('\n');
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].replace(/\/\/.*$/, '').trim();
      var m = line.match(/^#\s*(?:if|elif|ifdef|ifndef)\s+(.+)$/);
      if (!m) continue;
      var expr = m[1].replace(/\bdefined\s*\(/g, '(');
      var tokens = expr.match(/\b[A-Za-z_][A-Za-z0-9_]*\b/g) || [];
      for (var t = 0; t < tokens.length; t++) {
        var tok = tokens[t];
        if (SYSTEM_DEFINES.has(tok) || tok === 'defined') continue;
        // Skip pure uppercase hex/keywords? Keep valid macro identifiers
        defines.add(tok);
      }
    }
    return Array.from(defines);
  }

  // ===========================================================================
  // Transpile Cocos 2.4 GLSL-300-like Syntax -> WebGL 1 GLSL ES 1.00
  // Careful: ONLY rewrite top-level `in`/`out` (brace depth 0, paren depth 0)
  // so function parameter qualifiers like `void ALPHA_TEST(in vec4 color)` stay intact!
  // ===========================================================================
  function transpileToGlsl1(code, stage) {
    var lines = code.split('\n');
    var outLines = [];
    var braceDepth = 0;
    var parenDepth = 0;
    var inBlockComment = false;

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      var processed = line;

      // Only transform top-level storage qualifiers when outside functions & parens
      if (!inBlockComment && braceDepth === 0 && parenDepth === 0) {
        if (stage === 'vert') {
          processed = processed.replace(
            /^(\s*)(?:layout\s*\([^)]*\)\s*)?in(\s+(?:(?:lowp|mediump|highp)\s+)?(?:float|int|vec2|vec3|vec4|mat2|mat3|mat4)\s+[A-Za-z_]\w*)/,
            '$1attribute$2'
          );
          processed = processed.replace(
            /^(\s*)(?:(?:flat|smooth|noperspective)\s+)?out(\s+(?:(?:lowp|mediump|highp)\s+)?(?:float|int|vec2|vec3|vec4|mat2|mat3|mat4)\s+[A-Za-z_]\w*)/,
            '$1varying$2'
          );
        } else {
          processed = processed.replace(
            /^(\s*)(?:(?:flat|smooth|noperspective)\s+)?in(\s+(?:(?:lowp|mediump|highp)\s+)?(?:float|int|vec2|vec3|vec4|mat2|mat3|mat4)\s+[A-Za-z_]\w*)/,
            '$1varying$2'
          );
        }
      }

      // Rewrite `texture(` calls to `texture2D(` (skipping comments)
      var commentIdx = processed.indexOf('//');
      var codePart = commentIdx >= 0 ? processed.slice(0, commentIdx) : processed;
      var commentPart = commentIdx >= 0 ? processed.slice(commentIdx) : '';

      // Avoid rewriting `sampler2D texture;` or `.texture(`
      codePart = codePart.replace(/(^|[^A-Za-z0-9_.])texture\s*\(/g, '$1texture2D(');
      processed = codePart + commentPart;

      outLines.push(processed);

      // Track brace & paren depth outside comments
      for (var c = 0; c < codePart.length; c++) {
        if (!inBlockComment && codePart[c] === '/' && codePart[c + 1] === '*') {
          inBlockComment = true;
          c++;
          continue;
        }
        if (inBlockComment) {
          if (codePart[c] === '*' && codePart[c + 1] === '/') {
            inBlockComment = false;
            c++;
          }
          continue;
        }
        if (codePart[c] === '{') braceDepth++;
        else if (codePart[c] === '}') braceDepth = Math.max(0, braceDepth - 1);
        else if (codePart[c] === '(') parenDepth++;
        else if (codePart[c] === ')') parenDepth = Math.max(0, parenDepth - 1);
      }
    }

    var finalSrc = outLines.join('\n');
    // Ensure precision header exists in fragment shader
    if (stage === 'frag' && !/precision\s+(?:highp|mediump|lowp)\s+float\s*;/.test(finalSrc)) {
      finalSrc = 'precision highp float;\n' + finalSrc;
    }
    if (stage === 'vert' && !/precision\s+(?:highp|mediump|lowp)\s+float\s*;/.test(finalSrc)) {
      finalSrc = 'precision highp float;\n' + finalSrc;
    }
    return finalSrc;
  }

  // ===========================================================================
  // Smart Property & Hint Analyzer (Colors, Auto-Time, Quad Size, Shader Flavor)
  // ===========================================================================
  function isColorProperty(propName, type, yamlProp, comment) {
    if (type !== 'vec4' && type !== 'vec3') return false;
    if (yamlProp && yamlProp.editor && yamlProp.editor.type === 'color') return true;
    if (yamlProp && yamlProp.inspector && yamlProp.inspector.type === 'color') return true;
    if (/color|colour|tint|albedo|emissive|specular/i.test(propName)) return true;
    if (comment && /\b(?:rgb|rgba|color|tint)\b/i.test(comment) && !/\bx\s*:\s*intensity/i.test(comment)) return true;
    return false;
  }

  function detectAutoTimeHint(propName, type, componentLabels, comment, usesCcTime) {
    if (type === 'float') {
      if (/^u_?time$/i.test(propName) || /elapsed/i.test(propName)) {
        // For shaders like RainbowGlow that use cc_time unless uUseCustomTime > 0.5, don't fight cc_time
        return usesCcTime ? null : { component: -1, reason: 'float time uniform' };
      }
      return null;
    }
    if (type === 'vec4' || type === 'vec3' || type === 'vec2') {
      if (componentLabels) {
        for (var i = 0; i < componentLabels.length; i++) {
          var lbl = componentLabels[i] || '';
          if (/\b(?:elapsed|time)\b/i.test(lbl) && !/customTime|scale|speed|phase/i.test(lbl)) {
            return { component: i, reason: 'comment "' + lbl + '"' };
          }
        }
      }
      if (/^u_?timeParams$/i.test(propName)) {
        return { component: 0, reason: 'u_timeParams.x' };
      }
    }
    return null;
  }

  function detectQuadSizeHint(fsSource) {
    var wMatch = fsSource.match(/float\s+quadW\s*=\s*(\d+(?:\.\d+)?)/);
    var hMatch = fsSource.match(/float\s+quadH\s*=\s*(\d+(?:\.\d+)?)/);
    if (wMatch && hMatch) {
      return { width: Math.round(parseFloat(wMatch[1])), height: Math.round(parseFloat(hMatch[1])) };
    }
    return null;
  }

  function detectShaderFlavor(vsRaw, fsRaw, samplers, defines) {
    var isSpine = defines.indexOf('USE_TINT') !== -1 || /\ba_color0\b/.test(vsRaw) || /\bv_light\b/.test(fsRaw);
    if (isSpine) return 'spine';

    // Check if fragment shader actually samples `texture`
    var stripped = fsRaw.replace(/\/\/[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
    var samplesMainTex = /\b(?:CCTexture|CCTextureRGB|texture2D|texture)\s*\(\s*texture\b/.test(stripped);
    if (!samplesMainTex) return 'procedural';

    if (/\b(?:LabelOutline|RainbowGlow|glyph|letter\s+silhouettes|text\s+core)\b/i.test(fsRaw)) return 'label';
    return 'sprite';
  }

  function normalizePropertyDefault(type, yamlProp) {
    var raw = yamlProp && yamlProp.value !== undefined ? yamlProp.value : undefined;
    if (type === 'sampler2D' || type === 'samplerCube') {
      return typeof raw === 'string' ? raw : 'white';
    }
    if (type === 'float' || type === 'int' || type === 'bool') {
      if (Array.isArray(raw)) return Number(raw[0]) || 0;
      if (typeof raw === 'number') return raw;
      return 0;
    }
    var count = type === 'vec2' || type === 'ivec2' ? 2
      : type === 'vec3' || type === 'ivec3' ? 3
      : type === 'vec4' || type === 'ivec4' ? 4 : 4;
    if (Array.isArray(raw)) {
      var arr = [];
      for (var i = 0; i < count; i++) arr.push(raw[i] !== undefined ? Number(raw[i]) : (i === 3 ? 1 : 0));
      return arr;
    }
    if (typeof raw === 'number') {
      var arrNum = [];
      for (var j = 0; j < count; j++) arrNum.push(raw);
      return arrNum;
    }
    return count === 2 ? [0, 0] : count === 3 ? [0, 0, 0] : [0, 0, 0, 1];
  }

  // ===========================================================================
  // Parse Complete Cocos 2.4.x .effect File
  // ===========================================================================
  function parseEffect24(source, options) {
    var opts = options || {};
    var version = detectEffectVersion(source);
    var blocks = extractBlocks(source);
    var yaml = {};
    var yamlError = null;

    if (blocks.effectYaml.trim()) {
      try {
        yaml = parseYamlSubset(blocks.effectYaml);
      } catch (err) {
        yamlError = String(err && err.message ? err.message : err);
      }
    } else {
      yamlError = 'Missing CCEffect %{ ... }% block';
    }

    var rawTechniques = Array.isArray(yaml.techniques) ? yaml.techniques : [];
    var techniques = [];

    for (var ti = 0; ti < rawTechniques.length; ti++) {
      var rawTech = rawTechniques[ti] || {};
      var rawPasses = Array.isArray(rawTech.passes) ? rawTech.passes : [];
      var passes = [];

      for (var pi = 0; pi < rawPasses.length; pi++) {
        var rawPass = rawPasses[pi] || {};
        var vertName = String(rawPass.vert || 'vs').split(':')[0];
        var fragName = String(rawPass.frag || 'fs').split(':')[0];
        var vsProg = blocks.programs[vertName];
        var fsProg = blocks.programs[fragName];

        var vsRaw = vsProg ? vsProg.code : '';
        var fsRaw = fsProg ? fsProg.code : '';

        // Expand chunks, CCTexture, #pragma for
        var vsExpanded = unrollPragmaFor(expandCCTextureMacros(expandIncludes(vsRaw, opts.customChunks, 0)));
        var fsExpanded = unrollPragmaFor(expandCCTextureMacros(expandIncludes(fsRaw, opts.customChunks, 0)));

        var vsFlat = extractUniformMetadataAndFlattenUbos(vsExpanded);
        var fsFlat = extractUniformMetadataAndFlattenUbos(fsExpanded);

        var vsGlsl1 = transpileToGlsl1(vsFlat.code, 'vert');
        var fsGlsl1 = transpileToGlsl1(fsFlat.code, 'frag');

        // Merge defines across VS + FS
        var defSet = new Set();
        extractDefines(vsFlat.code).forEach(function (d) { defSet.add(d); });
        extractDefines(fsFlat.code).forEach(function (d) { defSet.add(d); });
        var definesList = Array.from(defSet);

        // Merge uniforms across VS + FS + YAML properties
        var allUniformMeta = {};
        Object.keys(vsFlat.uniforms).forEach(function (k) { allUniformMeta[k] = vsFlat.uniforms[k]; });
        Object.keys(fsFlat.uniforms).forEach(function (k) { allUniformMeta[k] = fsFlat.uniforms[k]; });

        var yamlProps = rawPass.properties || {};
        var propOrder = [];
        Object.keys(yamlProps).forEach(function (k) {
          if (propOrder.indexOf(k) === -1) propOrder.push(k);
        });
        Object.keys(allUniformMeta).forEach(function (k) {
          if (propOrder.indexOf(k) === -1) propOrder.push(k);
        });

        var usesCcTime = /\bcc_time\b/.test(fsRaw) || /\bcc_time\b/.test(vsRaw);
        var properties = [];
        var autoTimeBindings = {};

        for (var pk = 0; pk < propOrder.length; pk++) {
          var pName = propOrder[pk];
          var meta = allUniformMeta[pName];
          var yProp = yamlProps[pName];
          if (!meta && !yProp) continue;

          // Infer type when declared only in YAML
          var pType = meta ? meta.type : (
            yProp && typeof yProp.value === 'string' ? 'sampler2D'
            : Array.isArray(yProp && yProp.value) ? ('vec' + yProp.value.length)
            : 'float'
          );

          var vecSize = pType === 'vec2' ? 2 : pType === 'vec3' ? 3 : pType === 'vec4' ? 4 : 1;
          var comment = meta ? meta.comment : '';
          var compLabels = vecSize > 1 ? parseComponentLabelsFromComment(comment, vecSize) : null;
          var isColor = isColorProperty(pName, pType, yProp, comment);
          var defaultVal = normalizePropertyDefault(pType, yProp);
          var timeHint = detectAutoTimeHint(pName, pType, compLabels, comment, usesCcTime);
          if (timeHint) {
            autoTimeBindings[pName] = timeHint;
          }

          var range = (yProp && yProp.editor && Array.isArray(yProp.editor.range)) ? yProp.editor.range
            : (yProp && yProp.inspector && Array.isArray(yProp.inspector.range)) ? yProp.inspector.range
            : null;

          properties.push({
            name: pName,
            type: pType,
            block: meta ? meta.block : null,
            defaultValue: defaultVal,
            isColor: isColor,
            isSampler: pType === 'sampler2D' || pType === 'samplerCube',
            comment: comment,
            componentLabels: compLabels,
            tooltip: (yProp && yProp.editor && yProp.editor.tooltip) || comment || '',
            displayName: (yProp && yProp.editor && yProp.editor.displayName) || pName,
            range: range,
            inYaml: !!yProp,
            autoTimeHint: timeHint
          });
        }

        // Pipeline states
        var blendTarget = (rawPass.blendState && Array.isArray(rawPass.blendState.targets) && rawPass.blendState.targets[0]) || {};
        var blendState = {
          blend: !!blendTarget.blend,
          blendSrc: String(blendTarget.blendSrc || 'src_alpha').toLowerCase(),
          blendDst: String(blendTarget.blendDst || 'one_minus_src_alpha').toLowerCase(),
          blendEq: String(blendTarget.blendEq || 'add').toLowerCase(),
          blendSrcAlpha: String(blendTarget.blendSrcAlpha || blendTarget.blendSrc || 'src_alpha').toLowerCase(),
          blendDstAlpha: String(blendTarget.blendDstAlpha || blendTarget.blendDst || 'one_minus_src_alpha').toLowerCase(),
          blendAlphaEq: String(blendTarget.blendAlphaEq || blendTarget.blendEq || 'add').toLowerCase()
        };

        var rasterizerState = {
          cullMode: String((rawPass.rasterizerState && rawPass.rasterizerState.cullMode) || 'back').toLowerCase()
        };

        var depthStencilState = {
          depthTest: !!(rawPass.depthStencilState && rawPass.depthStencilState.depthTest),
          depthWrite: !!(rawPass.depthStencilState && rawPass.depthStencilState.depthWrite),
          depthFunc: String((rawPass.depthStencilState && rawPass.depthStencilState.depthFunc) || 'less').toLowerCase()
        };

        var flavor = detectShaderFlavor(vsRaw, fsRaw, fsFlat.samplers, definesList);
        var quadHint = detectQuadSizeHint(fsRaw);

        passes.push({
          index: pi,
          name: rawPass.name || ('pass-' + pi),
          vertName: vertName,
          fragName: fragName,
          missingPrograms: (!vsProg ? [vertName] : []).concat(!fsProg ? [fragName] : []),
          vsRaw: vsRaw,
          fsRaw: fsRaw,
          vsGlsl1: vsGlsl1,
          fsGlsl1: fsGlsl1,
          defines: definesList,
          properties: properties,
          samplers: fsFlat.samplers.slice(),
          blendState: blendState,
          rasterizerState: rasterizerState,
          depthStencilState: depthStencilState,
          usesCcTime: usesCcTime,
          autoTimeBindings: autoTimeBindings,
          flavor: flavor,
          quadHint: quadHint
        });
      }

      techniques.push({
        index: ti,
        name: rawTech.name || ('technique-' + ti),
        passes: passes
      });
    }

    return {
      version: version,
      engineTarget: '2.4.x',
      yamlError: yamlError,
      headerComments: blocks.headerComments,
      techniques: techniques,
      rawYaml: yaml,
      programs: blocks.programs
    };
  }

  // ===========================================================================
  // Build Final GLSL Sources with Active Defines Prepended
  // ===========================================================================
  function buildPassShaders(pass, activeDefines) {
    var defMap = activeDefines || {};
    var defLines = [];
    for (var i = 0; i < pass.defines.length; i++) {
      var dName = pass.defines[i];
      var val = defMap[dName];
      var num = typeof val === 'number' ? val : (val ? 1 : 0);
      defLines.push('#define ' + dName + ' ' + num);
    }
    var prefix = defLines.length > 0 ? (defLines.join('\n') + '\n') : '';
    return {
      defineLineCount: defLines.length,
      vert: prefix + pass.vsGlsl1,
      frag: prefix + pass.fsGlsl1
    };
  }

  // ===========================================================================
  // Parse & Serialize Cocos Creator 2.4.x .mtl JSON
  // ===========================================================================
  function decodeMaterialValue(val, propMeta) {
    if (val === null || val === undefined) return null;
    if (typeof val === 'number' || typeof val === 'boolean' || typeof val === 'string') {
      return val;
    }
    if (Array.isArray(val)) return val.slice();
    if (typeof val === 'object') {
      if (val.__type__ === 'cc.Vec2') return [Number(val.x) || 0, Number(val.y) || 0];
      if (val.__type__ === 'cc.Vec3') return [Number(val.x) || 0, Number(val.y) || 0, Number(val.z) || 0];
      if (val.__type__ === 'cc.Vec4') return [Number(val.x) || 0, Number(val.y) || 0, Number(val.z) || 0, Number(val.w) || 0];
      if (val.__type__ === 'cc.Color') {
        var r = Number(val.r) || 0;
        var g = Number(val.g) || 0;
        var b = Number(val.b) || 0;
        var a = val.a !== undefined ? Number(val.a) : 255;
        // Cocos 2.4 cc.Color stores 0..255 integers
        var scale = (r > 1 || g > 1 || b > 1 || a > 1) ? (1 / 255) : 1;
        return [r * scale, g * scale, b * scale, a * scale];
      }
      if (val.__uuid__) {
        return { __uuid__: val.__uuid__ };
      }
    }
    return propMeta ? propMeta.defaultValue : val;
  }

  function parseMaterial24(jsonOrString) {
    var obj = typeof jsonOrString === 'string' ? JSON.parse(jsonOrString) : jsonOrString;
    if (!obj || typeof obj !== 'object') {
      throw new Error('Invalid .mtl JSON');
    }
    var techIndex = typeof obj._techniqueIndex === 'number' ? obj._techniqueIndex : 0;
    var techData = (obj._techniqueData && (obj._techniqueData[String(techIndex)] || obj._techniqueData['0'])) || {};
    var defines = Object.assign({}, techData.defines || {});
    var rawProps = techData.props || {};
    var props = {};
    var propTypes = {};
    Object.keys(rawProps).forEach(function (k) {
      var raw = rawProps[k];
      if (raw && typeof raw === 'object' && raw.__type__) {
        propTypes[k] = raw.__type__;
      }
      props[k] = decodeMaterialValue(raw);
    });
    return {
      raw: obj,
      name: obj._name || '',
      effectUuid: (obj._effectAsset && obj._effectAsset.__uuid__) || null,
      techniqueIndex: techIndex,
      defines: defines,
      props: props,
      propTypes: propTypes
    };
  }

  function serializeMaterial24(baseMtlRaw, state) {
    var out = baseMtlRaw ? JSON.parse(JSON.stringify(baseMtlRaw)) : {
      __type__: 'cc.Material',
      _name: state.name || 'CustomMaterial',
      _objFlags: 0,
      _native: '',
      _effectAsset: state.effectUuid ? { __uuid__: state.effectUuid } : null,
      _techniqueIndex: state.techniqueIndex || 0,
      _techniqueData: {}
    };

    var techKey = String(state.techniqueIndex || 0);
    if (!out._techniqueData) out._techniqueData = {};
    var existingTech = out._techniqueData[techKey] || {};
    var existingProps = existingTech.props || {};

    // Serialize defines (preserve only true booleans or existing keys)
    var outDefines = {};
    var defs = state.defines || {};
    Object.keys(defs).forEach(function (k) {
      if (defs[k]) outDefines[k] = true;
      else if (existingTech.defines && Object.prototype.hasOwnProperty.call(existingTech.defines, k)) {
        outDefines[k] = false;
      }
    });

    // Serialize uniform props cleanly matching Cocos 2.4.5 schema
    var outProps = {};
    var propsMeta = state.properties || [];
    var values = state.values || {};

    for (var i = 0; i < propsMeta.length; i++) {
      var pm = propsMeta[i];
      if (pm.isSampler) continue; // Samplers are typically bound at runtime unless pre-existing UUID
      var val = values[pm.name];
      if (val === undefined || val === null) continue;

      var prev = existingProps[pm.name];
      if (pm.type === 'float' || pm.type === 'int') {
        outProps[pm.name] = Number(Number(val).toFixed(6));
      } else if (pm.type === 'vec2' && Array.isArray(val)) {
        outProps[pm.name] = { __type__: 'cc.Vec2', x: round6(val[0]), y: round6(val[1]) };
      } else if (pm.type === 'vec3' && Array.isArray(val)) {
        outProps[pm.name] = { __type__: 'cc.Vec3', x: round6(val[0]), y: round6(val[1]), z: round6(val[2]) };
      } else if (pm.type === 'vec4' && Array.isArray(val)) {
        if (prev && prev.__type__ === 'cc.Color') {
          outProps[pm.name] = {
            __type__: 'cc.Color',
            r: Math.round(clamp01(val[0]) * 255),
            g: Math.round(clamp01(val[1]) * 255),
            b: Math.round(clamp01(val[2]) * 255),
            a: Math.round(clamp01(val[3]) * 255)
          };
        } else {
          outProps[pm.name] = {
            __type__: 'cc.Vec4',
            x: round6(val[0]),
            y: round6(val[1]),
            z: round6(val[2]),
            w: round6(val[3])
          };
        }
      }
    }

    // Preserve any existing texture UUID entries in props
    Object.keys(existingProps).forEach(function (k) {
      if (existingProps[k] && existingProps[k].__uuid__ && !outProps[k]) {
        outProps[k] = existingProps[k];
      }
    });

    out._techniqueData[techKey] = {
      defines: outDefines,
      props: outProps
    };

    return JSON.stringify(out, null, 2) + '\n';
  }

  function round6(n) {
    return Math.round((Number(n) || 0) * 1e6) / 1e6;
  }

  function clamp01(n) {
    var v = Number(n) || 0;
    return v < 0 ? 0 : (v > 1 ? 1 : v);
  }

  // ===========================================================================
  // Backend Adapter Registry (2.4.x Active, 3.x Reserved for Future Expansion)
  // ===========================================================================
  var BACKENDS = {
    '2.4': {
      version: '2.4.x',
      label: 'Cocos Creator 2.4.x',
      parseEffect: parseEffect24,
      buildPassShaders: buildPassShaders,
      parseMaterial: parseMaterial24,
      serializeMaterial: serializeMaterial24,
      builtinEffects: BUILTIN_EFFECTS_24,
      builtinUuidMap: BUILTIN_UUID_MAP,
      builtinChunks: BUILTIN_CHUNKS_24
    }
  };

  return {
    BACKENDS: BACKENDS,
    BUILTIN_CHUNKS_24: BUILTIN_CHUNKS_24,
    BUILTIN_EFFECTS_24: BUILTIN_EFFECTS_24,
    BUILTIN_UUID_MAP: BUILTIN_UUID_MAP,
    detectEffectVersion: detectEffectVersion,
    parseYamlSubset: parseYamlSubset,
    parseEffect: parseEffect24,
    buildPassShaders: buildPassShaders,
    parseMaterial: parseMaterial24,
    serializeMaterial: serializeMaterial24
  };
}));
