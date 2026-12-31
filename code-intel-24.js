/**
 * Cocos24CodeIntel — Cocos Creator 2.4.x .effect / .mtl / GLSL Syntax Highlighter,
 * Context-Aware Autocomplete (YAML CCEffect + GLSL CCProgram + #include + Dynamic Document Symbols + Comment-Aware Member Hints),
 * and Live Cursor Symbol Signature Provider.
 *
 * Works in Browser (window.Cocos24CodeIntel) and Node.js (module.exports).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.Cocos24CodeIntel = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ===========================================================================
  // Cocos Creator 2.4.x Knowledge Database (YAML, Chunks, Macros, Built-ins, GLSL)
  // ===========================================================================
  var YAML_KEYS = [
    { label: 'techniques', kind: 'key', insert: 'techniques:\n  - passes:\n    - vert: vs\n      frag: fs\n', detail: 'CCEffect techniques list', doc: 'Root list of rendering techniques for this Cocos 2.4 effect.' },
    { label: 'passes', kind: 'key', insert: 'passes:\n    - vert: vs\n      frag: fs', detail: 'Technique render passes', doc: 'Ordered array of render passes in this technique.' },
    { label: 'vert', kind: 'key', insert: 'vert: vs', detail: 'Vertex shader program name', doc: 'References a CCProgram block name (e.g. vs) for the vertex stage.' },
    { label: 'frag', kind: 'key', insert: 'frag: fs', detail: 'Fragment shader program name', doc: 'References a CCProgram block name (e.g. fs) for the fragment stage.' },
    { label: 'name', kind: 'key', insert: 'name: ', detail: 'Optional technique/pass name', doc: 'Display name of the technique or pass.' },
    { label: 'stage', kind: 'key', insert: 'stage: transparent', detail: 'Render stage (opaque | transparent)', doc: 'Pipeline render stage.' },
    { label: 'blendState', kind: 'key', insert: 'blendState:\n        targets:\n        - blend: true', detail: 'Pipeline blend configuration', doc: 'Controls alpha/additive/multiply blending on render targets.' },
    { label: 'targets', kind: 'key', insert: 'targets:\n        - blend: true', detail: 'Blend target array', doc: 'Array of blend target configs (targets[0] is primary color attachment).' },
    { label: 'blend', kind: 'key', insert: 'blend: true', detail: 'boolean', doc: 'Enable or disable hardware blending.' },
    { label: 'blendSrc', kind: 'key', insert: 'blendSrc: src_alpha', detail: 'Source RGB blend factor', doc: 'Defaults to src_alpha in Cocos 2.4.' },
    { label: 'blendDst', kind: 'key', insert: 'blendDst: one_minus_src_alpha', detail: 'Dest RGB blend factor', doc: 'Defaults to one_minus_src_alpha (use one for additive).' },
    { label: 'blendEq', kind: 'key', insert: 'blendEq: add', detail: 'RGB blend equation', doc: 'add | sub | rev_sub' },
    { label: 'blendSrcAlpha', kind: 'key', insert: 'blendSrcAlpha: src_alpha', detail: 'Source Alpha blend factor', doc: 'Separate alpha source factor.' },
    { label: 'blendDstAlpha', kind: 'key', insert: 'blendDstAlpha: one_minus_src_alpha', detail: 'Dest Alpha blend factor', doc: 'Separate alpha destination factor.' },
    { label: 'blendAlphaEq', kind: 'key', insert: 'blendAlphaEq: add', detail: 'Alpha blend equation', doc: 'add | sub | rev_sub' },
    { label: 'rasterizerState', kind: 'key', insert: 'rasterizerState:\n        cullMode: none', detail: 'Rasterizer culling state', doc: 'Controls front/back face culling (2D sprites use cullMode: none).' },
    { label: 'cullMode', kind: 'key', insert: 'cullMode: none', detail: 'none | back | front', doc: 'Face culling mode. Cocos 2.4 2D sprites/Spine require none.' },
    { label: 'depthStencilState', kind: 'key', insert: 'depthStencilState:\n        depthTest: false\n        depthWrite: false', detail: 'Depth & stencil state', doc: 'Depth testing and depth write settings.' },
    { label: 'depthTest', kind: 'key', insert: 'depthTest: false', detail: 'boolean', doc: 'Enable depth buffer comparison.' },
    { label: 'depthWrite', kind: 'key', insert: 'depthWrite: false', detail: 'boolean', doc: 'Write fragment depth to depth buffer.' },
    { label: 'depthFunc', kind: 'key', insert: 'depthFunc: less', detail: 'Comparison function', doc: 'less | lequal | always | equal | greater | gequal | notequal | never' },
    { label: 'properties', kind: 'key', insert: 'properties:\n        texture: { value: white }\n        alphaThreshold: { value: 0.5 }', detail: 'Inspector material properties', doc: 'Maps uniform defaults and editor widgets for .mtl materials.' },
    { label: 'value', kind: 'key', insert: 'value: ', detail: 'Default uniform value', doc: 'Scalar, [x, y, z, w] array, or texture keyword (white, black, grey, normal).' },
    { label: 'editor', kind: 'key', insert: 'editor: { type: color }', detail: 'Inspector UI metadata', doc: 'Supports { type: color }, { range: [min, max, step] }, { tooltip: "..." }, { displayName: "..." }.' },
    { label: 'inspector', kind: 'key', insert: 'inspector: { type: color }', detail: 'Legacy inspector metadata', doc: 'Cocos 2.4 inspector metadata alias.' },
    { label: 'type', kind: 'key', insert: 'type: color', detail: 'Editor widget type', doc: 'Set to color for RGBA color picker widget.' },
    { label: 'range', kind: 'key', insert: 'range: [0.0, 1.0, 0.01]', detail: '[min, max, step]', doc: 'Slider bounds for float property.' },
    { label: 'tooltip', kind: 'key', insert: 'tooltip: ""', detail: 'Inspector tooltip string', doc: 'Hover description shown in Inspector.' },
    { label: 'displayName', kind: 'key', insert: 'displayName: ""', detail: 'Custom Inspector label', doc: 'Overrides raw uniform identifier in Inspector.' },
    { label: 'target', kind: 'key', insert: 'target: ', detail: 'Swizzle/component target', doc: 'Maps scalar property to a vec4 component (e.g. u_params.x).' },
    { label: 'parent', kind: 'key', insert: 'parent: ', detail: 'Conditional parent define', doc: 'Shows property only when parent define is enabled.' }
  ];

  var YAML_ENUM_VALUES = {
    blendSrc: ['src_alpha', 'one_minus_src_alpha', 'one', 'zero', 'src_color', 'one_minus_src_color', 'dst_color', 'one_minus_dst_color', 'dst_alpha', 'one_minus_dst_alpha', 'constant_color', 'one_minus_constant_color', 'constant_alpha', 'one_minus_constant_alpha', 'src_alpha_saturate'],
    blendDst: ['one_minus_src_alpha', 'one', 'zero', 'src_alpha', 'src_color', 'one_minus_src_color', 'dst_color', 'one_minus_dst_color', 'dst_alpha', 'one_minus_dst_alpha'],
    blendSrcAlpha: ['src_alpha', 'one', 'zero', 'one_minus_src_alpha', 'dst_alpha', 'one_minus_dst_alpha'],
    blendDstAlpha: ['one_minus_src_alpha', 'one', 'zero', 'src_alpha', 'dst_alpha', 'one_minus_dst_alpha'],
    blendEq: ['add', 'sub', 'rev_sub'],
    blendAlphaEq: ['add', 'sub', 'rev_sub'],
    cullMode: ['none', 'back', 'front'],
    depthFunc: ['less', 'lequal', 'always', 'equal', 'greater', 'gequal', 'notequal', 'never'],
    blend: ['true', 'false'],
    depthTest: ['false', 'true'],
    depthWrite: ['false', 'true'],
    type: ['color', 'slider'],
    value: ['white', 'black', 'grey', 'normal', '[1.0, 1.0, 1.0, 1.0]', '[0.0, 0.0, 0.0, 1.0]', '0.5', '1.0'],
    vert: ['vs'],
    frag: ['fs'],
    stage: ['transparent', 'opaque']
  };

  var COCOS_24_CHUNKS = [
    { label: 'cc-global', detail: 'CCGlobal built-in UBO', doc: 'Provides cc_matView, cc_matProj, cc_matViewProj, cc_cameraPos, cc_time (x:elapsed, y:dt, z:frames), cc_screenSize, cc_screenScale.' },
    { label: 'cc-local', detail: 'CCLocal model matrices', doc: 'Provides cc_matWorld and cc_matWorldIT (use inside #if CC_USE_MODEL).' },
    { label: 'alpha-test', detail: 'ALPHA_TEST() helper + alphaThreshold', doc: 'Declares uniform float alphaThreshold under #if USE_ALPHA_TEST and ALPHA_TEST(vec4|float) discard helpers.' },
    { label: 'texture', detail: 'CCTexture & CCTextureRGB macros', doc: 'Expands texture sampling with CC_USE_ALPHA_ATLAS_<tex> and INPUT_IS_GAMMA sRGB conversion.' },
    { label: 'gamma', detail: 'SRGBToLinear / LinearToSRGB', doc: 'Fast gamma conversion macros (pow 2.0 / sqrt).' },
    { label: 'common', detail: 'PI, PI2, EPSILON, LOG2, saturate()', doc: 'Common math constants and saturate(x) = clamp(x, 0.0, 1.0).' },
    { label: 'output', detail: 'CCFragOutput(vec4)', doc: 'Applies LinearToSRGB when OUTPUT_TO_GAMMA is enabled.' },
    { label: 'packing', detail: 'packDepthToRGBA / unpackRGBAToDepth', doc: 'Float depth packing helpers.' },
    { label: 'unpack', detail: 'unpackNormal / unpackRGBE', doc: 'Normal map and RGBE unpacking helpers.' },
    { label: 'transform', detail: 'Quaternion & rotation matrix helpers', doc: 'quaternionFromAxisAngle, quaternionFromEuler, matFromRTS, rotateCorner.' }
  ];

  var COCOS_24_DEFINES = [
    { label: 'USE_TEXTURE', kind: 'mac', detail: 'Enable Sprite UV & texture', doc: 'Standard Cocos 2.4 sprite macro; exposes a_uv0, v_uv0, and uniform sampler2D texture.' },
    { label: 'USE_ALPHA_TEST', kind: 'mac', detail: 'Enable alpha discard threshold', doc: 'Activates alphaThreshold check inside ALPHA_TEST(color).' },
    { label: 'USE_TINT', kind: 'mac', detail: 'Spine 2-color dark tint', doc: 'Enables Spine a_color0 / v_dark two-color tinting pipeline.' },
    { label: 'CC_USE_MODEL', kind: 'mac', detail: 'Apply cc_matWorld in VS', doc: 'When 1, vertex shader multiplies cc_matViewProj * cc_matWorld * pos; when 0, pre-transformed batch coords.' },
    { label: 'INPUT_IS_GAMMA', kind: 'mac', detail: 'Convert sRGB texture to linear', doc: 'Used inside CCTexture() to square sampled RGB.' },
    { label: 'OUTPUT_TO_GAMMA', kind: 'mac', detail: 'Convert linear output to sRGB', doc: 'Used inside CCFragOutput() to apply sqrt().' },
    { label: 'CC_USE_ALPHA_ATLAS_texture', kind: 'mac', detail: 'ETC1 split alpha atlas', doc: 'Samples alpha from UV + vec2(0.0, 0.5) inside CCTexture().' },
    { label: 'USE_BGRA', kind: 'mac', detail: 'Swizzle BGRA input', doc: 'Cocos 2.4 platform color order macro.' },
    { label: 'IS_GRAY', kind: 'mac', detail: 'Grayscale toggle macro', doc: 'Common sprite grayscale macro.' }
  ];

  var COCOS_24_BUILTINS = [
    { label: 'cc_time', kind: 'uni', detail: 'vec4 (CCGlobal)', doc: 'x: elapsed seconds, y: delta time (s), z: total frame count, w: reserved.' },
    { label: 'cc_matViewProj', kind: 'uni', detail: 'mat4 (CCGlobal)', doc: 'Combined camera View * Projection matrix.' },
    { label: 'cc_matViewProjInv', kind: 'uni', detail: 'mat4 (CCGlobal)', doc: 'Inverse View-Projection matrix.' },
    { label: 'cc_matView', kind: 'uni', detail: 'mat4 (CCGlobal)', doc: 'Camera View matrix.' },
    { label: 'cc_matProj', kind: 'uni', detail: 'mat4 (CCGlobal)', doc: 'Camera Projection matrix.' },
    { label: 'cc_matWorld', kind: 'uni', detail: 'mat4 (CCLocal)', doc: 'Node World model matrix (active when #if CC_USE_MODEL).' },
    { label: 'cc_matWorldIT', kind: 'uni', detail: 'mat4 (CCLocal)', doc: 'Inverse-transpose World matrix for normals.' },
    { label: 'cc_screenSize', kind: 'uni', detail: 'vec4 (CCGlobal)', doc: 'xy: viewport width/height px, zw: inverse (1/w, 1/h).' },
    { label: 'cc_screenScale', kind: 'uni', detail: 'vec4 (CCGlobal)', doc: 'xy: device pixel ratio, zw: inverse DPR.' },
    { label: 'cc_cameraPos', kind: 'uni', detail: 'vec4 (CCGlobal)', doc: 'xyz: camera world position.' },
    { label: 'a_position', kind: 'var', detail: 'in vec3 (Vertex Attribute)', doc: 'Vertex position in local/world pixel space.' },
    { label: 'a_uv0', kind: 'var', detail: 'in vec2 (Vertex Attribute)', doc: 'Primary UV coordinate. Cocos 2.4: (0,0) top-left -> (1,1) bottom-right.' },
    { label: 'a_color', kind: 'var', detail: 'in vec4 (Vertex Attribute)', doc: 'Node vertex tint / Spine light RGBA (0..1).' },
    { label: 'a_color0', kind: 'var', detail: 'in vec4 (Spine Attribute)', doc: 'Spine two-color dark tint RGBA (active under #if USE_TINT).' },
    { label: 'gl_Position', kind: 'var', detail: 'vec4 (VS Output)', doc: 'Clip-space vertex position output.' },
    { label: 'gl_FragColor', kind: 'var', detail: 'vec4 (FS Output)', doc: 'Final fragment RGBA color output (Cocos 2.4 GLSL1/3 compatible).' },
    { label: 'gl_FragCoord', kind: 'var', detail: 'vec4 (FS Built-in)', doc: 'Window-relative pixel coordinates (x, y, z, 1/w).' },
    { label: 'CCTexture', kind: 'fn', insert: 'CCTexture(texture, v_uv0, o);', detail: 'CCTexture(sampler, uv, inout color)', doc: 'Cocos 2.4 safe texture sample macro; multiplies sampled texel into color (init color = vec4(1.0) first!).' },
    { label: 'CCTextureRGB', kind: 'fn', insert: 'CCTextureRGB(texture, v_uv0, o);', detail: 'CCTextureRGB(sampler, uv, inout color)', doc: 'Multiplies only RGB channels from texture into color.' },
    { label: 'ALPHA_TEST', kind: 'fn', insert: 'ALPHA_TEST(o);', detail: 'ALPHA_TEST(vec4 | float)', doc: 'Discards fragment when alpha < alphaThreshold (requires #include <alpha-test> and USE_ALPHA_TEST).' },
    { label: 'SRGBToLinear', kind: 'fn', insert: 'SRGBToLinear(', detail: 'SRGBToLinear(vec3)', doc: 'Converts sRGB color to linear space (#include <gamma>).' },
    { label: 'LinearToSRGB', kind: 'fn', insert: 'LinearToSRGB(', detail: 'LinearToSRGB(vec3)', doc: 'Converts linear color to sRGB space (#include <gamma>).' },
    { label: 'CCFragOutput', kind: 'fn', insert: 'CCFragOutput(', detail: 'CCFragOutput(vec4)', doc: 'Final output helper (#include <output>).' },
    { label: 'saturate', kind: 'fn', insert: 'saturate(', detail: 'saturate(x)', doc: 'Clamps value to [0.0, 1.0] (#include <common>).' },
    { label: 'PI', kind: 'mac', detail: '3.14159265359 (#include <common>)', doc: 'Pi constant.' },
    { label: 'PI2', kind: 'mac', detail: '6.28318530718 (#include <common>)', doc: '2 * Pi constant.' }
  ];

  var GLSL_FUNCTIONS = [
    ['texture2D', 'vec4 texture2D(sampler2D sampler, vec2 coord)', 'Sample 2D texture in WebGL1 GLSL ES 1.00.'],
    ['texture', 'vec4 texture(sampler2D sampler, vec2 coord)', 'Cocos 2.4 GLSL3-style texture sample (auto-transpiled to texture2D in GLSL1).'],
    ['mix', 'genType mix(genType x, genType y, genType a)', 'Linear interpolation: x * (1 - a) + y * a.'],
    ['clamp', 'genType clamp(genType x, genType minVal, genType maxVal)', 'Constrain x to [minVal, maxVal].'],
    ['smoothstep', 'genType smoothstep(genType edge0, genType edge1, genType x)', 'Smooth Hermite interpolation between 0 and 1 across [edge0, edge1].'],
    ['step', 'genType step(genType edge, genType x)', 'Returns 0.0 if x < edge, else 1.0.'],
    ['sin', 'genType sin(genType angle)', 'Sine of angle in radians.'],
    ['cos', 'genType cos(genType angle)', 'Cosine of angle in radians.'],
    ['tan', 'genType tan(genType angle)', 'Tangent of angle in radians.'],
    ['asin', 'genType asin(genType x)', 'Arc sine in radians.'],
    ['acos', 'genType acos(genType x)', 'Arc cosine in radians.'],
    ['atan', 'genType atan(genType y, genType x)', 'Arc tangent of y/x (or atan(y_over_x)).'],
    ['radians', 'genType radians(genType degrees)', 'Convert degrees to radians.'],
    ['degrees', 'genType degrees(genType radians)', 'Convert radians to degrees.'],
    ['pow', 'genType pow(genType x, genType y)', 'Return x raised to power y (keep x > 0 in GLSL ES!).'],
    ['exp', 'genType exp(genType x)', 'Natural exponentiation e^x.'],
    ['exp2', 'genType exp2(genType x)', 'Base-2 exponentiation 2^x.'],
    ['log', 'genType log(genType x)', 'Natural logarithm ln(x).'],
    ['log2', 'genType log2(genType x)', 'Base-2 logarithm log2(x).'],
    ['sqrt', 'genType sqrt(genType x)', 'Square root of x.'],
    ['inversesqrt', 'genType inversesqrt(genType x)', '1.0 / sqrt(x).'],
    ['abs', 'genType abs(genType x)', 'Absolute value of x.'],
    ['sign', 'genType sign(genType x)', 'Returns -1.0, 0.0, or +1.0.'],
    ['floor', 'genType floor(genType x)', 'Nearest integer <= x.'],
    ['ceil', 'genType ceil(genType x)', 'Nearest integer >= x.'],
    ['fract', 'genType fract(genType x)', 'Fractional part x - floor(x).'],
    ['mod', 'genType mod(genType x, genType y)', 'Modulo x - y * floor(x / y).'],
    ['min', 'genType min(genType x, genType y)', 'Minimum of x and y.'],
    ['max', 'genType max(genType x, genType y)', 'Maximum of x and y.'],
    ['length', 'float length(genType x)', 'Euclidean length of vector x.'],
    ['distance', 'float distance(genType p0, genType p1)', 'Euclidean distance between p0 and p1.'],
    ['dot', 'float dot(genType x, genType y)', 'Dot product of two vectors.'],
    ['cross', 'vec3 cross(vec3 x, vec3 y)', 'Cross product of two vec3 vectors.'],
    ['normalize', 'genType normalize(genType x)', 'Unit vector in same direction as x.'],
    ['reflect', 'genType reflect(genType I, genType N)', 'Reflection vector of incident I about normal N.'],
    ['refract', 'genType refract(genType I, genType N, float eta)', 'Refraction vector.'],
    ['faceforward', 'genType faceforward(genType N, genType I, genType Nref)', 'Orient normal to point away from surface.'],
    ['lessThan', 'bvec lessThan(vec x, vec y)', 'Component-wise x < y.'],
    ['greaterThan', 'bvec greaterThan(vec x, vec y)', 'Component-wise x > y.'],
    ['equal', 'bvec equal(vec x, vec y)', 'Component-wise x == y.'],
    ['any', 'bool any(bvec x)', 'True if any component is true.'],
    ['all', 'bool all(bvec x)', 'True if all components are true.']
  ].map(function (row) {
    return { label: row[0], kind: 'fn', insert: row[0] + '(', detail: row[1], doc: row[2] };
  });

  var GLSL_TYPES = ['void', 'bool', 'int', 'float', 'vec2', 'vec3', 'vec4', 'ivec2', 'ivec3', 'ivec4', 'bvec2', 'bvec3', 'bvec4', 'mat2', 'mat3', 'mat4', 'sampler2D', 'samplerCube'];
  var GLSL_QUALIFIERS = ['uniform', 'in', 'out', 'inout', 'attribute', 'varying', 'const', 'precision', 'highp', 'mediump', 'lowp', 'struct'];
  var GLSL_KEYWORDS = ['if', 'else', 'for', 'while', 'do', 'return', 'discard', 'break', 'continue', 'true', 'false'];

  var GLSL_SNIPPETS = [
    {
      label: 'ubo',
      kind: 'snip',
      detail: 'Cocos 2.4 Uniform Block',
      insert: 'uniform CustomProps {\n  vec4 u_params; // x: speed, y: intensity, z: param3, w: param4\n};',
      doc: 'Insert a Cocos Creator 2.4 UBO uniform block (automatically flattened in GLSL1).'
    },
    {
      label: 'ccvs',
      kind: 'snip',
      detail: 'Standard Cocos 2.4 Sprite VS',
      insert: 'CCProgram vs %{\n  precision highp float;\n  #include <cc-global>\n  #include <cc-local>\n\n  in vec3 a_position;\n  in vec4 a_color;\n  out vec4 v_color;\n\n  #if USE_TEXTURE\n  in vec2 a_uv0;\n  out vec2 v_uv0;\n  #endif\n\n  void main () {\n    vec4 pos = vec4(a_position, 1.0);\n    #if CC_USE_MODEL\n    pos = cc_matViewProj * cc_matWorld * pos;\n    #else\n    pos = cc_matViewProj * pos;\n    #endif\n    #if USE_TEXTURE\n    v_uv0 = a_uv0;\n    #endif\n    v_color = a_color;\n    gl_Position = pos;\n  }\n}%',
      doc: 'Insert a complete Cocos Creator 2.4 2D Sprite vertex shader.'
    },
    {
      label: 'hsv2rgb',
      kind: 'snip',
      detail: 'GLSL HSV -> RGB helper',
      insert: 'vec3 hsv2rgb(vec3 c) {\n  vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);\n  vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);\n  return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);\n}',
      doc: 'Fast branchless HSV to RGB color conversion.'
    },
    {
      label: 'rgb2hsv',
      kind: 'snip',
      detail: 'GLSL RGB -> HSV helper',
      insert: 'vec3 rgb2hsv(vec3 c) {\n  vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);\n  vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));\n  vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));\n  float d = q.x - min(q.w, q.y);\n  float e = 1.0e-10;\n  return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + e)), d / (q.x + e), q.x);\n}',
      doc: 'Fast branchless RGB to HSV color conversion.'
    },
    {
      label: 'hash21',
      kind: 'snip',
      detail: '2D -> 1D hash helper',
      insert: 'float hash21(vec2 p) {\n  p = fract(p * vec2(127.1, 311.7));\n  p += dot(p, p + 34.53);\n  return fract(p.x * p.y);\n}',
      doc: 'Procedural 2D pseudo-random hash returning [0..1].'
    },
    {
      label: 'vnoise',
      kind: 'snip',
      detail: 'Smooth 2D Value Noise',
      insert: 'float vnoise(vec2 p) {\n  vec2 i = floor(p);\n  vec2 f = fract(p);\n  vec2 u = f * f * (3.0 - 2.0 * f);\n  return mix(\n    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),\n    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),\n    u.y\n  );\n}',
      doc: 'Smooth interpolated 2D value noise (requires hash21).'
    }
  ];

  // Fast lookup sets for highlighter
  var GLSL_TYPE_SET = new Set(GLSL_TYPES);
  var GLSL_QUAL_SET = new Set(GLSL_QUALIFIERS);
  var GLSL_KW_SET = new Set(GLSL_KEYWORDS);
  var GLSL_FN_SET = new Set(GLSL_FUNCTIONS.map(function (f) { return f.label; }));
  var COCOS_BUILTIN_SET = new Set(COCOS_24_BUILTINS.map(function (b) { return b.label; }));
  var COCOS_MACRO_SET = new Set(COCOS_24_DEFINES.map(function (d) { return d.label; }));
  var YAML_ENUM_SET = new Set();
  Object.keys(YAML_ENUM_VALUES).forEach(function (k) {
    YAML_ENUM_VALUES[k].forEach(function (v) {
      if (/^[a-z_]+$/i.test(v)) YAML_ENUM_SET.add(v);
    });
  });

  // Lookup map for hover docs
  var DOC_MAP = {};
  YAML_KEYS.forEach(function (x) { DOC_MAP[x.label] = x; });
  COCOS_24_CHUNKS.forEach(function (x) { DOC_MAP[x.label] = { label: x.label, kind: 'inc', detail: x.detail, doc: x.doc, chunk: x.label }; });
  COCOS_24_DEFINES.forEach(function (x) { DOC_MAP[x.label] = x; });
  COCOS_24_BUILTINS.forEach(function (x) { DOC_MAP[x.label] = x; });
  GLSL_FUNCTIONS.forEach(function (x) { DOC_MAP[x.label] = x; });

  var GLSL_TYPE_DOCS = {
    'void': 'Empty return type for functions that return no value.',
    'bool': 'Boolean scalar type (true or false).',
    'int': 'Signed integer scalar type.',
    'float': 'Single-precision floating-point scalar.',
    'vec2': '2-component floating-point vector (.xy / .rg / .st).',
    'vec3': '3-component floating-point vector (.xyz / .rgb / .stp).',
    'vec4': '4-component floating-point vector (.xyzw / .rgba / .stpq).',
    'ivec2': '2-component signed integer vector.',
    'ivec3': '3-component signed integer vector.',
    'ivec4': '4-component signed integer vector.',
    'bvec2': '2-component boolean vector.',
    'bvec3': '3-component boolean vector.',
    'bvec4': '4-component boolean vector.',
    'mat2': '2x2 floating-point column-major matrix.',
    'mat3': '3x3 floating-point column-major matrix.',
    'mat4': '4x4 floating-point column-major matrix.',
    'sampler2D': '2D texture sampler uniform bound to a texture slot.',
    'samplerCube': 'Cube-map texture sampler uniform.'
  };

  var GLSL_QUAL_DOCS = {
    'uniform': 'Read-only shader parameter shared across all vertices/fragments in a draw call (or Cocos 2.4 UBO block).',
    'in': 'Stage input (transpiled to `attribute` in WebGL1 vertex shader or `varying` in fragment shader; function input parameter qualifier).',
    'out': 'Stage output (transpiled to `varying` in WebGL1 vertex shader; function output parameter qualifier).',
    'inout': 'Function parameter passed both in and out (mutable reference, used by CCTexture).',
    'attribute': 'Per-vertex input attribute in GLSL ES 1.00 vertex shader.',
    'varying': 'Interpolated variable passed from vertex shader to fragment shader.',
    'const': 'Compile-time constant value.',
    'precision': 'Sets default floating-point/integer precision for the shader stage.',
    'highp': 'High precision qualifier (standard for positions, UVs, and time in Cocos 2.4).',
    'mediump': 'Medium precision qualifier (typically 16-bit float on mobile GPUs).',
    'lowp': 'Low precision qualifier (suitable for normalized 0..1 colors).',
    'struct': 'User-defined aggregate data type.'
  };

  var GLSL_KW_DOCS = {
    'if': 'Conditional branch statement.',
    'else': 'Alternative branch for `if`.',
    'for': 'Fixed-bound loop (WebGL1 requires compile-time constant loop bounds).',
    'while': 'Loop statement (restricted in WebGL1 GLSL ES 1.00).',
    'do': 'Post-tested loop statement.',
    'return': 'Return control (and optional value) from current function.',
    'discard': 'Fragment-only: immediately abandon fragment without writing color or depth.',
    'break': 'Exit innermost loop.',
    'continue': 'Skip to next iteration of innermost loop.',
    'true': 'Boolean true literal.',
    'false': 'Boolean false literal.',
    'CCEffect': 'Cocos Creator 2.4.x YAML configuration block declaring techniques, passes, render states, and Inspector properties.',
    'CCProgram': 'Cocos Creator 2.4.x shader program block (vertex `vs` or fragment `fs`) compiled to WebGL GLSL.'
  };

  // ===========================================================================
  // Readonly Virtual Library Chunk Sources (for `gd` -> Temp Readonly Buffer Tabs)
  // ===========================================================================
  var CHUNK_REFERENCE_SOURCES = {
    'cc-global': [
      '// =========================================================================',
      '// [Readonly Built-in Chunk] Cocos Creator 2.4.x <cc-global>',
      '// Global camera, viewport, and engine clock uniforms injected by Cocos 2.4.',
      '// =========================================================================',
      '',
      '#pragma builtin(global)',
      'uniform CCGlobal {',
      '  mat4 cc_matView;           // Camera View matrix',
      '  mat4 cc_matViewInv;        // Inverse View matrix',
      '  mat4 cc_matProj;           // Camera Projection matrix',
      '  mat4 cc_matProjInv;        // Inverse Projection matrix',
      '  mat4 cc_matViewProj;       // Combined View * Projection matrix',
      '  mat4 cc_matViewProjInv;    // Inverse View-Projection matrix',
      '  vec4 cc_cameraPos;         // xyz: world camera position, w: unused',
      '  vec4 cc_time;              // x: elapsed seconds, y: delta time (s), z: frame count, w: reserved',
      '  mediump vec4 cc_screenSize;  // xy: viewport width/height px, zw: inverse (1/w, 1/h)',
      '  mediump vec4 cc_screenScale; // xy: device pixel ratio, zw: inverse DPR',
      '};'
    ].join('\n'),

    'cc-local': [
      '// =========================================================================',
      '// [Readonly Built-in Chunk] Cocos Creator 2.4.x <cc-local>',
      '// Per-node world transform matrices (active when #if CC_USE_MODEL).',
      '// =========================================================================',
      '',
      '#pragma builtin(local)',
      'uniform CCLocal {',
      '  mat4 cc_matWorld;    // Node Local -> World matrix',
      '  mat4 cc_matWorldIT;  // Inverse-Transpose World matrix (for transforming normals)',
      '};'
    ].join('\n'),

    'alpha-test': [
      '// =========================================================================',
      '// [Readonly Built-in Chunk] Cocos Creator 2.4.x <alpha-test>',
      '// Alpha threshold discard helper enabled by #define USE_ALPHA_TEST 1.',
      '// =========================================================================',
      '',
      '#if USE_ALPHA_TEST',
      '  uniform ALPHA_TEST {',
      '    float alphaThreshold; // Fragments with alpha < alphaThreshold are discarded',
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

    'texture': [
      '// =========================================================================',
      '// [Readonly Built-in Chunk] Cocos Creator 2.4.x <texture>',
      '// Cocos 2.4 texture sampling macros supporting ETC1 split alpha atlases',
      '// (CC_USE_ALPHA_ATLAS_<tex>) and sRGB -> Linear gamma conversion.',
      '// =========================================================================',
      '',
      '#include <gamma>',
      '',
      '// Multiplies sampled RGBA from `tex` at `uv` into `color` (init color = vec4(1.0) first).',
      '#define CCTexture(tex, uv, color)                                              \\',
      '  {                                                                            \\',
      '    vec4 _cc_tex_tmp = texture2D(tex, uv);                                     \\',
      '    #if CC_USE_ALPHA_ATLAS_##tex                                               \\',
      '      _cc_tex_tmp.a *= texture2D(tex, (uv) + vec2(0.0, 0.5)).r;                \\',
      '    #endif                                                                     \\',
      '    #if INPUT_IS_GAMMA                                                         \\',
      '      (color).rgb *= SRGBToLinear(_cc_tex_tmp.rgb);                            \\',
      '      (color).a *= _cc_tex_tmp.a;                                              \\',
      '    #else                                                                      \\',
      '      (color) *= _cc_tex_tmp;                                                  \\',
      '    #endif                                                                     \\',
      '  }',
      '',
      '// Multiplies only sampled RGB channels from `tex` at `uv` into `color.rgb`.',
      '#define CCTextureRGB(tex, uv, color)                                           \\',
      '  {                                                                            \\',
      '    vec4 _cc_tex_tmp = texture2D(tex, uv);                                     \\',
      '    #if INPUT_IS_GAMMA                                                         \\',
      '      (color).rgb *= SRGBToLinear(_cc_tex_tmp.rgb);                            \\',
      '    #else                                                                      \\',
      '      (color).rgb *= _cc_tex_tmp.rgb;                                          \\',
      '    #endif                                                                     \\',
      '  }'
    ].join('\n'),

    'gamma': [
      '// =========================================================================',
      '// [Readonly Built-in Chunk] Cocos Creator 2.4.x <gamma>',
      '// Fast mobile-friendly sRGB <-> Linear gamma conversion approximations.',
      '// =========================================================================',
      '',
      '#define SRGBToLinear(gamma) ((gamma) * (gamma))',
      '#define LinearToSRGB(linear) sqrt(linear)'
    ].join('\n'),

    'common': [
      '// =========================================================================',
      '// [Readonly Built-in Chunk] Cocos Creator 2.4.x <common>',
      '// Common math constants and saturate() clamp helper.',
      '// =========================================================================',
      '',
      '#define PI 3.14159265359',
      '#define PI2 6.28318530718',
      '#define EPSILON 1e-6',
      '#define LOG2 1.442695',
      '#define saturate(a) clamp(a, 0.0, 1.0)'
    ].join('\n'),

    'output': [
      '// =========================================================================',
      '// [Readonly Built-in Chunk] Cocos Creator 2.4.x <output>',
      '// Final fragment output helper with optional Linear -> sRGB conversion.',
      '// =========================================================================',
      '',
      '#include <gamma>',
      '',
      'vec4 CCFragOutput (vec4 color) {',
      '  #if OUTPUT_TO_GAMMA',
      '    color.rgb = LinearToSRGB(color.rgb);',
      '  #endif',
      '  return color;',
      '}'
    ].join('\n'),

    'packing': [
      '// =========================================================================',
      '// [Readonly Built-in Chunk] Cocos Creator 2.4.x <packing>',
      '// Float depth packing and unpacking helpers for RGBA8 render targets.',
      '// =========================================================================',
      '',
      'vec4 packDepthToRGBA(float depth) {',
      '  vec4 ret = vec4(1.0, 255.0, 65025.0, 160581375.0) * depth;',
      '  ret = fract(ret);',
      '  ret -= ret.yzww * vec4(1.0 / 255.0, 1.0 / 255.0, 1.0 / 255.0, 0.0);',
      '  return ret;',
      '}',
      '',
      'float unpackRGBAToDepth(vec4 color) {',
      '  return dot(color, vec4(1.0, 1.0 / 255.0, 1.0 / 65025.0, 1.0 / 160581375.0));',
      '}'
    ].join('\n'),

    'unpack': [
      '// =========================================================================',
      '// [Readonly Built-in Chunk] Cocos Creator 2.4.x <unpack>',
      '// Tangent-space normal map and HDR RGBE decoding helpers.',
      '// =========================================================================',
      '',
      'vec3 unpackNormal(vec4 nmap) {',
      '  return nmap.xyz * 2.0 - 1.0;',
      '}',
      '',
      'vec3 unpackRGBE(vec4 rgbe) {',
      '  return rgbe.rgb * pow(2.0, rgbe.a * 255.0 - 128.0);',
      '}'
    ].join('\n'),

    'transform': [
      '// =========================================================================',
      '// [Readonly Built-in Chunk] Cocos Creator 2.4.x <transform>',
      '// Quaternion & 2D corner rotation helpers.',
      '// =========================================================================',
      '',
      'vec4 quaternionFromAxisAngle(float angle, vec3 axis) {',
      '  angle /= 2.0;',
      '  float s = sin(angle);',
      '  return vec4(s * axis, cos(angle));',
      '}',
      '',
      'void rotateCorner(inout vec2 corner, float angle) {',
      '  float xOS = cos(angle) * corner.x - sin(angle) * corner.y;',
      '  float yOS = sin(angle) * corner.x + cos(angle) * corner.y;',
      '  corner.x = xOS;',
      '  corner.y = yOS;',
      '}'
    ].join('\n')
  };

  var BUILTIN_SYMBOL_CHUNKS = {
    CCGlobal: 'cc-global',
    cc_matView: 'cc-global',
    cc_matViewInv: 'cc-global',
    cc_matProj: 'cc-global',
    cc_matProjInv: 'cc-global',
    cc_matViewProj: 'cc-global',
    cc_matViewProjInv: 'cc-global',
    cc_cameraPos: 'cc-global',
    cc_time: 'cc-global',
    cc_screenSize: 'cc-global',
    cc_screenScale: 'cc-global',
    CCLocal: 'cc-local',
    cc_matWorld: 'cc-local',
    cc_matWorldIT: 'cc-local',
    ALPHA_TEST: 'alpha-test',
    alphaThreshold: 'alpha-test',
    CCTexture: 'texture',
    CCTextureRGB: 'texture',
    SRGBToLinear: 'gamma',
    LinearToSRGB: 'gamma',
    PI: 'common',
    PI2: 'common',
    EPSILON: 'common',
    LOG2: 'common',
    saturate: 'common',
    CCFragOutput: 'output',
    packDepthToRGBA: 'packing',
    unpackRGBAToDepth: 'packing',
    unpackNormal: 'unpack',
    unpackRGBE: 'unpack',
    quaternionFromAxisAngle: 'transform',
    rotateCorner: 'transform'
  };

  function getChunkDefinitionSource(chunkName, customChunks) {
    var clean = String(chunkName || '').trim().replace(/^[<"]|[>"]$/g, '');
    if (!clean) return null;
    var stem = clean.replace(/\.(inc|chunk)$/i, '');
    if (customChunks) {
      var rawCustom = customChunks[clean] || customChunks[stem];
      if (typeof rawCustom === 'string') {
        return {
          chunkName: stem,
          title: '<' + clean + '>',
          isWorkspace: true,
          source: '// [Readonly Workspace Chunk] ' + clean + '\n\n' + rawCustom
        };
      }
    }
    if (CHUNK_REFERENCE_SOURCES[stem]) {
      return {
        chunkName: stem,
        title: '<' + stem + '>',
        isWorkspace: false,
        source: CHUNK_REFERENCE_SOURCES[stem]
      };
    }
    return null;
  }

  // ===========================================================================
  // HTML Escaping & Hybrid Block Range Detection
  // ===========================================================================
  function escHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  /**
   * Computes exact character spans for CCEffect %{ ... }% and CCProgram <name> %{ ... }%.
   */
  function analyzeEffectZones(text) {
    var src = String(text || '');
    var zones = [];
    var re = /(CCEffect|CCProgram\s+([A-Za-z0-9_\-]+))\s*%\{([\s\S]*?)\}%/g;
    var m;
    while ((m = re.exec(src)) !== null) {
      var openBraceIdx = src.indexOf('%{', m.index);
      var bodyStart = openBraceIdx + 2;
      var bodyEnd = m.index + m[0].length - 2;
      zones.push({
        type: m[1].startsWith('CCEffect') ? 'yaml' : 'glsl',
        programName: m[2] || 'CCEffect',
        headerStart: m.index,
        bodyStart: bodyStart,
        bodyEnd: bodyEnd,
        blockEnd: m.index + m[0].length
      });
    }
    return zones;
  }

  function getZoneAtOffset(zones, offset) {
    for (var i = 0; i < zones.length; i++) {
      var z = zones[i];
      if (offset >= z.bodyStart && offset <= z.bodyEnd) return z;
    }
    return { type: 'outer', programName: null };
  }

  // ===========================================================================
  // Syntax Highlighters (Returns Clean Semantic <span class="tok-*"> HTML)
  // ===========================================================================
  function highlightGlslChunk(code) {
    var out = '';
    var i = 0;
    var len = code.length;

    while (i < len) {
      var ch = code[i];

      // Line comment
      if (ch === '/' && code[i + 1] === '/') {
        var nl = code.indexOf('\n', i);
        if (nl < 0) nl = len;
        out += '<span class="tok-cmt">' + escHtml(code.slice(i, nl)) + '</span>';
        i = nl;
        continue;
      }

      // Block comment
      if (ch === '/' && code[i + 1] === '*') {
        var endC = code.indexOf('*/', i + 2);
        var stop = endC >= 0 ? endC + 2 : len;
        out += '<span class="tok-cmt">' + escHtml(code.slice(i, stop)) + '</span>';
        i = stop;
        continue;
      }

      // Preprocessor line (#include, #if, #define, #pragma, etc.)
      if (ch === '#') {
        var lineEnd = code.indexOf('\n', i);
        if (lineEnd < 0) lineEnd = len;
        var ppLine = code.slice(i, lineEnd);
        var incM = ppLine.match(/^(\s*#\s*include)(\s+)([<"][^>"]+[>"])(.*)$/);
        if (incM) {
          out += '<span class="tok-pp">' + escHtml(incM[1]) + '</span>' + escHtml(incM[2])
            + '<span class="tok-str">' + escHtml(incM[3]) + '</span>' + escHtml(incM[4]);
        } else {
          var dirM = ppLine.match(/^(\s*#\s*[A-Za-z_]\w*)(.*)$/);
          if (dirM) {
            out += '<span class="tok-pp">' + escHtml(dirM[1]) + '</span>' + highlightGlslExprInline(dirM[2]);
          } else {
            out += '<span class="tok-pp">' + escHtml(ppLine) + '</span>';
          }
        }
        i = lineEnd;
        continue;
      }

      // Number literal
      if ((ch >= '0' && ch <= '9') || (ch === '.' && code[i + 1] >= '0' && code[i + 1] <= '9')) {
        var numM = code.slice(i).match(/^(?:0x[0-9a-fA-F]+|\d+\.\d*(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?|\d+(?:[eE][+-]?\d+)?)[fFuU]?/);
        if (numM) {
          out += '<span class="tok-num">' + escHtml(numM[0]) + '</span>';
          i += numM[0].length;
          continue;
        }
      }

      // Identifier / keyword / type / builtin / function
      if ((ch >= 'A' && ch <= 'Z') || (ch >= 'a' && ch <= 'z') || ch === '_') {
        var idStart = i;
        i++;
        while (i < len && (/[A-Za-z0-9_]/.test(code[i]))) i++;
        var word = code.slice(idStart, i);

        // Look ahead for '(' to detect function calls
        var nextNonSpace = i;
        while (nextNonSpace < len && (code[nextNonSpace] === ' ' || code[nextNonSpace] === '\t')) nextNonSpace++;
        var isCall = code[nextNonSpace] === '(';

        if (GLSL_TYPE_SET.has(word)) {
          out += '<span class="tok-type">' + word + '</span>';
        } else if (GLSL_QUAL_SET.has(word)) {
          out += '<span class="tok-qual">' + word + '</span>';
        } else if (GLSL_KW_SET.has(word)) {
          out += '<span class="tok-kw">' + word + '</span>';
        } else if (COCOS_BUILTIN_SET.has(word)) {
          out += '<span class="tok-cc">' + word + '</span>';
        } else if (COCOS_MACRO_SET.has(word) || (/^[A-Z][A-Z0-9_]{2,}$/.test(word) && !isCall)) {
          out += '<span class="tok-mac">' + word + '</span>';
        } else if (GLSL_FN_SET.has(word) || isCall) {
          out += '<span class="tok-fn">' + word + '</span>';
        } else if (word.startsWith('u_') || word.startsWith('v_') || word.startsWith('a_')) {
          out += '<span class="tok-var">' + word + '</span>';
        } else {
          out += word;
        }
        continue;
      }

      // Operators / punctuation
      if ('{}()[];:,.+-*/=<>!&|?:'.indexOf(ch) >= 0) {
        out += '<span class="tok-punc">' + escHtml(ch) + '</span>';
        i++;
        continue;
      }

      out += escHtml(ch);
      i++;
    }
    return out;
  }

  function highlightGlslExprInline(text) {
    if (!text) return '';
    return text.replace(/(\/\/[^\n]*)|(\b[A-Za-z_]\w*\b)|(\b\d+(?:\.\d+)?\b)/g, function (m, cmt, id, num) {
      if (cmt) return '<span class="tok-cmt">' + escHtml(cmt) + '</span>';
      if (num) return '<span class="tok-num">' + escHtml(num) + '</span>';
      if (id) {
        if (COCOS_MACRO_SET.has(id) || /^[A-Z][A-Z0-9_]+$/.test(id)) return '<span class="tok-mac">' + escHtml(id) + '</span>';
        if (id === 'defined') return '<span class="tok-kw">' + escHtml(id) + '</span>';
        return escHtml(id);
      }
      return escHtml(m);
    });
  }

  function highlightYamlChunk(code) {
    var lines = code.split('\n');
    var out = [];
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      // Whole-line comment
      if (/^\s*(?:#|\/\/)/.test(line)) {
        out.push('<span class="tok-cmt">' + escHtml(line) + '</span>');
        continue;
      }
      // Split trailing comment
      var cmtIdx = -1;
      var inS = false, inD = false;
      for (var c = 0; c < line.length; c++) {
        if (line[c] === "'" && !inD) inS = !inS;
        else if (line[c] === '"' && !inS) inD = !inD;
        else if (!inS && !inD) {
          if (line[c] === '#' && (c === 0 || /\s/.test(line[c - 1]))) { cmtIdx = c; break; }
          if (line[c] === '/' && line[c + 1] === '/') { cmtIdx = c; break; }
        }
      }
      var mainPart = cmtIdx >= 0 ? line.slice(0, cmtIdx) : line;
      var cmtPart = cmtIdx >= 0 ? ('<span class="tok-cmt">' + escHtml(line.slice(cmtIdx)) + '</span>') : '';

      // Tokenize YAML key/value segments including inline { k: v, ... } and [1, 2]
      var rendered = mainPart.replace(
        /("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|([A-Za-z_][A-Za-z0-9_\-]*)(\s*:)|([+-]?(?:\d+\.\d*|\.\d+|\d+)(?:[eE][+-]?\d+)?)|(\b(?:true|false|null)\b)|(\b[a-z_][a-z0-9_]*\b)|([\[\]{},:\-])/g,
        function (m, str, key, colon, num, boolNull, ident, punc) {
          if (str) return '<span class="tok-str">' + escHtml(str) + '</span>';
          if (key) return '<span class="tok-key">' + escHtml(key) + '</span><span class="tok-punc">' + escHtml(colon) + '</span>';
          if (num) return '<span class="tok-num">' + escHtml(num) + '</span>';
          if (boolNull) return '<span class="tok-kw">' + escHtml(boolNull) + '</span>';
          if (ident) {
            if (YAML_ENUM_SET.has(ident)) return '<span class="tok-cc">' + escHtml(ident) + '</span>';
            return '<span class="tok-var">' + escHtml(ident) + '</span>';
          }
          if (punc) return '<span class="tok-punc">' + escHtml(punc) + '</span>';
          return escHtml(m);
        }
      );
      out.push(rendered + cmtPart);
    }
    return out.join('\n');
  }

  function highlightEffect(source) {
    var text = String(source || '');
    var zones = analyzeEffectZones(text);
    if (zones.length === 0) {
      return highlightGlslChunk(text);
    }

    var html = '';
    var cursor = 0;

    function highlightOuter(seg) {
      return seg.replace(
        /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|(\bCCEffect\b|\bCCProgram\b)|(%\{|\}%)|(\b[A-Za-z_]\w*\b)/g,
        function (m, cmt, kw, delim, ident) {
          if (cmt) return '<span class="tok-cmt">' + escHtml(cmt) + '</span>';
          if (kw) return '<span class="tok-block">' + escHtml(kw) + '</span>';
          if (delim) return '<span class="tok-delim">' + escHtml(delim) + '</span>';
          if (ident) return '<span class="tok-fn">' + escHtml(ident) + '</span>';
          return escHtml(m);
        }
      );
    }

    for (var i = 0; i < zones.length; i++) {
      var z = zones[i];
      if (z.bodyStart > cursor) {
        html += highlightOuter(text.slice(cursor, z.bodyStart));
      }
      var body = text.slice(z.bodyStart, z.bodyEnd);
      html += z.type === 'yaml' ? highlightYamlChunk(body) : highlightGlslChunk(body);
      cursor = z.bodyEnd;
    }

    if (cursor < text.length) {
      html += highlightOuter(text.slice(cursor));
    }
    return html;
  }

  function highlightJson(source) {
    var text = String(source || '');
    return text.replace(
      /("(?:[^"\\]|\\.)*")(\s*:)?|([+-]?(?:\d+\.\d*|\.\d+|\d+)(?:[eE][+-]?\d+)?)|(\b(?:true|false|null)\b)|([\[\]{},:])/g,
      function (m, str, colon, num, kw, punc) {
        if (str) {
          if (colon) {
            var isSpecial = /^"(__type__|__uuid__|_effectAsset|_techniqueData|defines|props)"$/.test(str);
            return '<span class="' + (isSpecial ? 'tok-block' : 'tok-key') + '">' + escHtml(str) + '</span><span class="tok-punc">' + escHtml(colon) + '</span>';
          }
          var isTypeVal = /^"cc\.(Material|Vec[234]|Color|Texture2D)"$/.test(str);
          return '<span class="' + (isTypeVal ? 'tok-type' : 'tok-str') + '">' + escHtml(str) + '</span>';
        }
        if (num) return '<span class="tok-num">' + escHtml(num) + '</span>';
        if (kw) return '<span class="tok-kw">' + escHtml(kw) + '</span>';
        if (punc) return '<span class="tok-punc">' + escHtml(punc) + '</span>';
        return escHtml(m);
      }
    );
  }

  function highlight(source, lang) {
    if (lang === 'json' || lang === 'mtl') return highlightJson(source);
    if (lang === 'glsl') return highlightGlslChunk(String(source || ''));
    return highlightEffect(source);
  }

  // ===========================================================================
  // Live Document Symbol Extractor (Uniforms, Comments, Varyings, Functions, Macros, Programs, YAML Props)
  // ===========================================================================
  function extractDocumentSymbols(source) {
    var text = String(source || '');
    var symbols = [];
    var definitions = []; // Complete list including duplicate names across VS/FS/YAML for accurate Go-to-Def
    var seen = new Set();
    var memberDocs = {}; // symbolName -> { x: 'elapsed', y: 'speed', ... }
    var zones = analyzeEffectZones(text);

    function addSym(label, kind, detail, doc, insert, meta) {
      if (!label) return;
      var entry = {
        label: label,
        kind: kind,
        detail: detail || '',
        doc: doc || '',
        insert: insert || label,
        line: meta && meta.line ? meta.line : 1,
        col: meta && meta.col ? meta.col : 1,
        startOffset: meta && meta.startOffset !== undefined ? meta.startOffset : 0,
        endOffset: meta && meta.endOffset !== undefined ? meta.endOffset : 0,
        programName: meta ? meta.programName : null,
        zoneType: meta ? meta.zoneType : 'glsl',
        signature: meta && meta.signature ? meta.signature : (detail || label),
        isDef: meta ? (meta.isDef !== false) : true
      };
      if (entry.isDef) definitions.push(entry);
      if (seen.has(kind + ':' + label)) return;
      seen.add(kind + ':' + label);
      symbols.push(entry);
    }

    var lines = text.split('\n');
    var lineOffset = 0;
    var inYamlProperties = false;
    var propsIndent = -1;

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      var curLineStart = lineOffset;
      lineOffset += line.length + 1;

      var zone = getZoneAtOffset(zones, curLineStart + Math.min(1, line.length));

      // Check CCProgram header outside or at block start
      var progM = line.match(/^\s*CCProgram\s+([A-Za-z_][A-Za-z0-9_\-]*)\s*%\{/);
      if (progM) {
        var pCol = line.indexOf(progM[1]);
        addSym(progM[1], 'block', 'CCProgram ' + progM[1], 'Cocos 2.4 shader program block on line ' + (i + 1), progM[1], {
          line: i + 1, col: pCol + 1, startOffset: curLineStart + pCol, endOffset: curLineStart + pCol + progM[1].length,
          programName: progM[1], zoneType: 'outer', signature: 'CCProgram ' + progM[1] + ' %{ ... }%'
        });
        continue;
      }

      // Inside CCEffect YAML block: extract properties keys
      if (zone.type === 'yaml') {
        var cleanYaml = line.replace(/(?:#|\/\/).*$/, '');
        var trimYaml = cleanYaml.trim();
        if (!trimYaml) continue;
        var yIndent = cleanYaml.match(/^[ \t]*/)[0].replace(/\t/g, '  ').length;
        if (/^properties\s*:\s*$/.test(trimYaml)) {
          inYamlProperties = true;
          propsIndent = yIndent;
          continue;
        }
        if (inYamlProperties) {
          if (yIndent <= propsIndent && !trimYaml.startsWith('-')) {
            inYamlProperties = false;
          } else {
            var ypM = cleanYaml.match(/^([ \t]*)([A-Za-z_][A-Za-z0-9_]*)\s*:\s*(.*)$/);
            if (ypM) {
              var ypName = ypM[2];
              var ypVal = (ypM[3] || '').trim();
              var ypCol = ypM[1].length;
              if (ypName !== 'value' && ypName !== 'editor' && ypName !== 'inspector' && ypName !== 'range' && ypName !== 'type' && ypName !== 'tooltip' && ypName !== 'displayName' && ypName !== 'target' && ypName !== 'parent') {
                addSym(ypName, 'prop', 'YAML property ' + (ypVal || ''), 'CCEffect property on line ' + (i + 1), ypName, {
                  line: i + 1, col: ypCol + 1, startOffset: curLineStart + ypCol, endOffset: curLineStart + ypCol + ypName.length,
                  programName: 'CCEffect', zoneType: 'yaml', signature: ypName + ': ' + (ypVal || '{ ... }')
                });
              }
            }
          }
        }
        continue;
      }

      var cm = line.match(/\/\/(.*)$/);
      var comment = cm ? cm[1].trim() : '';
      // Also capture preceding line comment if current line has none
      var prevDoc = '';
      if (!comment && i > 0) {
        var prevTrim = lines[i - 1].trim();
        if (prevTrim.startsWith('//')) prevDoc = prevTrim.replace(/^\/\/\s?/, '').trim();
      }
      var effDoc = comment || prevDoc;
      var code = line.replace(/\/\/.*$/, '').trim();
      if (!code) continue;

      // UBO Block declaration: `uniform CustomProps {`
      var uboM = code.match(/^uniform\s+([A-Za-z_]\w*)\s*\{/);
      if (uboM) {
        var uCol = line.indexOf(uboM[1]);
        addSym(uboM[1], 'type', 'UBO block (' + (zone.programName || 'glsl') + ')', effDoc || ('Uniform block on line ' + (i + 1)), uboM[1], {
          line: i + 1, col: uCol + 1, startOffset: curLineStart + uCol, endOffset: curLineStart + uCol + uboM[1].length,
          programName: zone.programName, zoneType: 'glsl', signature: 'uniform ' + uboM[1] + ' { ... }'
        });
        continue;
      }

      // Struct declaration: `struct Foo {`
      var structM = code.match(/^struct\s+([A-Za-z_]\w*)\s*\{?/);
      if (structM) {
        var sCol = line.indexOf(structM[1]);
        addSym(structM[1], 'type', 'struct ' + structM[1], effDoc || ('Struct on line ' + (i + 1)), structM[1], {
          line: i + 1, col: sCol + 1, startOffset: curLineStart + sCol, endOffset: curLineStart + sCol + structM[1].length,
          programName: zone.programName, zoneType: 'glsl', signature: 'struct ' + structM[1]
        });
        continue;
      }

      // Uniform or attribute or varying or UBO member or local variable declaration
      var decl = code.match(/^(?:(uniform|in|out|attribute|varying|const)\s+)?(?:(lowp|mediump|highp)\s+)?(float|int|bool|vec2|vec3|vec4|ivec2|ivec3|ivec4|mat2|mat3|mat4|sampler2D|samplerCube)\s+([A-Za-z_]\w*)(?:\s*\[[^\]]*\])?\s*(?:=|;|,)/);
      if (decl) {
        var qual = decl[1] || '';
        var prec = decl[2] || '';
        var typ = decl[3];
        var name = decl[4];
        var nameIdx = line.indexOf(name);
        var isUni = qual === 'uniform' || name.startsWith('u_') || (name.startsWith('u') && /[A-Z]/.test(name[1] || ''));
        var kind = isUni ? 'uni' : 'var';
        var sig = [qual, prec, typ, name].filter(Boolean).join(' ');
        addSym(name, kind, typ + (isUni ? ' (uniform)' : (qual ? (' (' + qual + ')') : ' (local)')), effDoc || ('Declared on line ' + (i + 1)), name, {
          line: i + 1, col: nameIdx + 1, startOffset: curLineStart + nameIdx, endOffset: curLineStart + nameIdx + name.length,
          programName: zone.programName, zoneType: 'glsl', signature: sig
        });
        if (comment && (typ === 'vec2' || typ === 'vec3' || typ === 'vec4')) {
          var parts = comment.split(/[,;|]/);
          var map = {};
          for (var p = 0; p < parts.length; p++) {
            var pm = parts[p].trim().match(/^([xyzwrgba]{1,4})\s*[:=]\s*(.+)$/i);
            if (pm) map[pm[1].toLowerCase()] = pm[2].trim();
          }
          if (Object.keys(map).length > 0) memberDocs[name] = map;
        }
        continue;
      }

      // Function declarations: `vec3 hsv2rgb(vec3 c) {`
      var fnM = code.match(/^(void|float|int|bool|vec2|vec3|vec4|mat2|mat3|mat4)\s+([A-Za-z_]\w*)\s*\(([^)]*)\)\s*\{?$/);
      if (fnM) {
        var fCol = line.indexOf(fnM[2]);
        var fSig = fnM[1] + ' ' + fnM[2] + '(' + fnM[3].trim() + ')';
        if (fnM[2] !== 'main') {
          addSym(fnM[2], 'fn', fSig, effDoc || ('Function on line ' + (i + 1)), fnM[2] + '(', {
            line: i + 1, col: fCol + 1, startOffset: curLineStart + fCol, endOffset: curLineStart + fCol + fnM[2].length,
            programName: zone.programName, zoneType: 'glsl', signature: fSig
          });
        }
        continue;
      }

      // #define MACRO definition
      var macroDefM = code.match(/^#\s*define\s+([A-Za-z_]\w*)(?:\(([^)]*)\))?(?:\s+(.+))?$/);
      if (macroDefM) {
        var mCol = line.indexOf(macroDefM[1]);
        var mSig = '#define ' + macroDefM[1] + (macroDefM[2] !== undefined ? ('(' + macroDefM[2] + ')') : '') + (macroDefM[3] ? (' ' + macroDefM[3]) : '');
        addSym(macroDefM[1], 'mac', mSig, effDoc || ('Macro defined on line ' + (i + 1)), macroDefM[1], {
          line: i + 1, col: mCol + 1, startOffset: curLineStart + mCol, endOffset: curLineStart + mCol + macroDefM[1].length,
          programName: zone.programName, zoneType: 'glsl', signature: mSig, isDef: true
        });
        continue;
      }

      // Macros referenced in #if / #ifdef / #ifndef / #elif (for autocomplete, not Go-to-Def)
      var defRefM = code.match(/^#\s*(?:if|ifdef|ifndef|elif)\s+([A-Za-z_]\w*)/);
      if (defRefM && defRefM[1] !== 'defined') {
        var mrCol = line.indexOf(defRefM[1]);
        addSym(defRefM[1], 'mac', 'macro (document)', 'Referenced on line ' + (i + 1), defRefM[1], {
          line: i + 1, col: mrCol + 1, startOffset: curLineStart + mrCol, endOffset: curLineStart + mrCol + defRefM[1].length,
          programName: zone.programName, zoneType: 'glsl', signature: '#if ' + defRefM[1], isDef: false
        });
      }
    }

    return { symbols: symbols, definitions: definitions, memberDocs: memberDocs };
  }

  // ===========================================================================
  // Context-Aware Autocomplete Provider
  // ===========================================================================
  function filterAndRank(candidates, prefix) {
    var p = String(prefix || '').toLowerCase();
    var out = [];
    var seen = new Set();
    for (var i = 0; i < candidates.length; i++) {
      var item = candidates[i];
      if (!item || !item.label) continue;
      if (seen.has(item.label)) continue;
      var low = item.label.toLowerCase();
      var score = 0;
      if (!p) {
        score = 10;
      } else if (low === p) {
        score = 100;
      } else if (low.startsWith(p)) {
        score = 80 - (low.length - p.length) * 0.1;
      } else {
        var idx = low.indexOf(p);
        if (idx >= 0) score = 50 - idx * 0.5;
        else continue;
      }
      seen.add(item.label);
      out.push({ item: item, score: score + (item.priority || 0) });
    }
    out.sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      return a.item.label.localeCompare(b.item.label);
    });
    return out.slice(0, 28).map(function (x) { return x.item; });
  }

  function getCompletions(source, cursorOffset, lang, extra) {
    var text = String(source || '');
    var ex = extra || {};
    var pos = Math.max(0, Math.min(text.length, cursorOffset || 0));
    var lineStart = text.lastIndexOf('\n', pos - 1) + 1;
    var lineBefore = text.slice(lineStart, pos);

    // .mtl JSON completions
    if (lang === 'json' || lang === 'mtl') {
      var wordM = lineBefore.match(/([A-Za-z0-9_.\-]*)$/);
      var prefix = wordM ? wordM[1] : '';
      var jsonItems = [
        { label: '__type__', kind: 'key', detail: 'Cocos asset type', doc: '"cc.Material", "cc.Vec4", "cc.Color"' },
        { label: '_effectAsset', kind: 'key', detail: '{ "__uuid__": "..." }', doc: 'UUID reference to linked .effect asset.' },
        { label: '_techniqueIndex', kind: 'key', detail: 'number (default 0)', doc: 'Active technique index.' },
        { label: '_techniqueData', kind: 'key', detail: 'Per-technique overrides', doc: 'Contains defines and props maps keyed by technique index ("0").' },
        { label: 'defines', kind: 'key', detail: 'Shader #if macro map', doc: 'Boolean map of enabled shader macros.' },
        { label: 'props', kind: 'key', detail: 'Uniform property overrides', doc: 'Map of uniform name -> number or cc.Vec4/cc.Color.' },
        { label: 'USE_TEXTURE', kind: 'mac', detail: 'boolean', doc: 'Enable sprite texture UV sampling.' },
        { label: 'USE_ALPHA_TEST', kind: 'mac', detail: 'boolean', doc: 'Enable alphaThreshold discard.' },
        { label: 'USE_TINT', kind: 'mac', detail: 'boolean', doc: 'Enable Spine two-color tint.' },
        { label: 'cc.Vec4', kind: 'type', detail: '{ "__type__": "cc.Vec4", "x": 0, "y": 0, "z": 0, "w": 1 }', doc: 'Cocos 2.4 Vec4 serialized struct.' },
        { label: 'cc.Color', kind: 'type', detail: '{ "__type__": "cc.Color", "r": 255, "g": 255, "b": 255, "a": 255 }', doc: 'Cocos 2.4 Color (0..255).' }
      ];
      if (Array.isArray(ex.effectProperties)) {
        ex.effectProperties.forEach(function (p) {
          jsonItems.push({ label: p.name, kind: 'uni', detail: p.type, doc: p.comment || 'Uniform from active .effect' });
        });
      }
      return {
        replaceStart: pos - prefix.length,
        replaceEnd: pos,
        prefix: prefix,
        scope: 'Material · JSON',
        items: filterAndRank(jsonItems, prefix)
      };
    }

    var zones = analyzeEffectZones(text);
    var zone = getZoneAtOffset(zones, pos);

    // 1. Outside CCEffect/CCProgram blocks
    if (zone.type === 'outer') {
      var oMatch = lineBefore.match(/([A-Za-z_]\w*)$/);
      var oPrefix = oMatch ? oMatch[1] : '';
      var outerItems = [
        { label: 'CCEffect', kind: 'snip', insert: 'CCEffect %{\n  techniques:\n  - passes:\n    - vert: vs\n      frag: fs\n      blendState:\n        targets:\n        - blend: true\n      rasterizerState:\n        cullMode: none\n      properties:\n        texture: { value: white }\n        alphaThreshold: { value: 0.5 }\n}%', detail: 'CCEffect YAML block', doc: 'Define techniques, passes, pipeline states, and inspector properties.' },
        { label: 'CCProgram vs', kind: 'snip', insert: GLSL_SNIPPETS[1].insert, detail: 'Vertex shader program', doc: 'Standard Cocos 2.4 2D Sprite vertex shader.' },
        { label: 'CCProgram fs', kind: 'snip', insert: 'CCProgram fs %{\n  precision highp float;\n  #include <alpha-test>\n  #include <texture>\n\n  in vec4 v_color;\n  #if USE_TEXTURE\n  in vec2 v_uv0;\n  uniform sampler2D texture;\n  #endif\n\n  void main () {\n    vec4 o = vec4(1.0);\n    #if USE_TEXTURE\n      CCTexture(texture, v_uv0, o);\n    #endif\n    o *= v_color;\n    ALPHA_TEST(o);\n    gl_FragColor = o;\n  }\n}%', detail: 'Fragment shader program', doc: 'Standard Cocos 2.4 2D Sprite fragment shader.' }
      ];
      return {
        replaceStart: pos - oPrefix.length,
        replaceEnd: pos,
        prefix: oPrefix,
        scope: 'Effect · Root',
        items: filterAndRank(outerItems, oPrefix)
      };
    }

    // 2. Inside CCEffect %{ ... }% YAML block
    if (zone.type === 'yaml') {
      // Check if completing value after `key: `
      var valM = lineBefore.match(/([A-Za-z_][A-Za-z0-9_\-]*)\s*:\s*([A-Za-z0-9_.\-\[\]]*)$/);
      if (valM) {
        var keyName = valM[1];
        var valPrefix = valM[2] || '';
        var enumVals = YAML_ENUM_VALUES[keyName];
        if (enumVals) {
          var enumItems = enumVals.map(function (v) {
            return { label: v, kind: 'val', detail: keyName + ' value', doc: 'Valid Cocos 2.4 ' + keyName + ' enum value.' };
          });
          return {
            replaceStart: pos - valPrefix.length,
            replaceEnd: pos,
            prefix: valPrefix,
            scope: 'CCEffect · ' + keyName,
            items: filterAndRank(enumItems, valPrefix)
          };
        }
      }

      var kMatch = lineBefore.match(/([A-Za-z_][A-Za-z0-9_\-]*)$/);
      var kPrefix = kMatch ? kMatch[1] : '';
      return {
        replaceStart: pos - kPrefix.length,
        replaceEnd: pos,
        prefix: kPrefix,
        scope: 'CCEffect · YAML',
        items: filterAndRank(YAML_KEYS, kPrefix)
      };
    }

    // 3. Inside CCProgram GLSL block
    var scopeLabel = 'CCProgram ' + (zone.programName || 'glsl') + ' · GLSL';

    // 3a. `#include <...` chunk completion
    var incMatch = lineBefore.match(/#\s*include\s*[<"]([^>"]*)$/);
    if (incMatch) {
      var incPrefix = incMatch[1] || '';
      var chunks = COCOS_24_CHUNKS.map(function (c) {
        return { label: c.label, kind: 'inc', detail: c.detail, doc: c.doc, insert: c.label };
      });
      if (ex.customChunks) {
        Object.keys(ex.customChunks).forEach(function (ck) {
          if (!/\.(inc|chunk)$/i.test(ck)) {
            chunks.push({ label: ck, kind: 'inc', detail: 'Workspace chunk', doc: 'Custom project chunk include.' });
          }
        });
      }
      return {
        replaceStart: pos - incPrefix.length,
        replaceEnd: pos,
        prefix: incPrefix,
        scope: 'CCProgram · #include',
        items: filterAndRank(chunks, incPrefix)
      };
    }

    // 3b. `#if ` / `#ifdef ` / `#elif ` macro completion
    var ppIfMatch = lineBefore.match(/#\s*(?:if|ifdef|ifndef|elif)\s+(?:.*?\s+)?([A-Za-z_]\w*)?$/);
    if (ppIfMatch && !/#\s*include/.test(lineBefore)) {
      var mPrefix = ppIfMatch[1] || '';
      var docSymsForMac = extractDocumentSymbols(text).symbols.filter(function (s) { return s.kind === 'mac'; });
      return {
        replaceStart: pos - mPrefix.length,
        replaceEnd: pos,
        prefix: mPrefix,
        scope: 'CCProgram · #define',
        items: filterAndRank(COCOS_24_DEFINES.concat(docSymsForMac), mPrefix)
      };
    }

    // 3c. Member / Swizzle completion after `ident.`
    var dotMatch = lineBefore.match(/([A-Za-z_]\w*)\.([xyzwrgba]*)$/i);
    if (dotMatch) {
      var baseIdent = dotMatch[1];
      var swPrefix = dotMatch[2] || '';
      var members = [];

      if (baseIdent === 'cc_time') {
        members = [
          { label: 'x', kind: 'var', priority: 40, detail: 'float · elapsed time (s)', doc: 'Global time since started in seconds.' },
          { label: 'y', kind: 'var', priority: 39, detail: 'float · delta time (s)', doc: 'Frame delta time in seconds.' },
          { label: 'z', kind: 'var', priority: 38, detail: 'float · total frames', doc: 'Total frames rendered since start.' },
          { label: 'w', kind: 'var', priority: 37, detail: 'float · reserved', doc: 'Reserved component.' }
        ];
      } else if (baseIdent === 'cc_screenSize' || baseIdent === 'cc_screenScale') {
        members = [
          { label: 'xy', kind: 'var', priority: 40, detail: 'vec2 · size/scale', doc: 'Width & height (or DPR).' },
          { label: 'zw', kind: 'var', priority: 39, detail: 'vec2 · inverse', doc: 'Inverse 1/width & 1/height.' },
          { label: 'x', kind: 'var', priority: 38, detail: 'float · width', doc: '' },
          { label: 'y', kind: 'var', priority: 37, detail: 'float · height', doc: '' }
        ];
      } else {
        var docInfo = extractDocumentSymbols(text);
        var customMap = docInfo.memberDocs[baseIdent];
        if (customMap) {
          var orderBoost = 40;
          Object.keys(customMap).forEach(function (k) {
            members.push({ label: k, kind: 'var', priority: orderBoost--, detail: customMap[k], doc: baseIdent + '.' + k + ' — ' + customMap[k] });
          });
        }
        ['x', 'y', 'z', 'w', 'xy', 'zw', 'xyz', 'rgb', 'rgba', 'r', 'g', 'b', 'a'].forEach(function (sw) {
          members.push({ label: sw, kind: 'var', priority: 0, detail: 'swizzle', doc: 'Vector component swizzle.' });
        });
      }

      return {
        replaceStart: pos - swPrefix.length,
        replaceEnd: pos,
        prefix: swPrefix,
        scope: scopeLabel + ' · ' + baseIdent + '.',
        items: filterAndRank(members, swPrefix)
      };
    }

    // 3d. General GLSL + Cocos 2.4 + Live Document Symbols + Snippets
    var gMatch = lineBefore.match(/([A-Za-z_]\w*)$/);
    var gPrefix = gMatch ? gMatch[1] : '';
    var extracted = extractDocumentSymbols(text);

    var pool = [];
    // Prioritize document symbols & Cocos built-ins first
    pool = pool.concat(extracted.symbols);
    pool = pool.concat(COCOS_24_BUILTINS);
    pool = pool.concat(GLSL_FUNCTIONS);
    pool = pool.concat(GLSL_SNIPPETS);
    GLSL_TYPES.forEach(function (t) { pool.push({ label: t, kind: 'type', detail: 'GLSL type', doc: 'Built-in GLSL scalar/vector/matrix/sampler type.' }); });
    GLSL_QUALIFIERS.forEach(function (q) { pool.push({ label: q, kind: 'kw', detail: 'GLSL qualifier', doc: 'Storage or precision qualifier.' }); });
    GLSL_KEYWORDS.forEach(function (k) { pool.push({ label: k, kind: 'kw', detail: 'GLSL keyword', doc: 'Control flow keyword.' }); });
    pool = pool.concat(COCOS_24_DEFINES);

    return {
      replaceStart: pos - gPrefix.length,
      replaceEnd: pos,
      prefix: gPrefix,
      scope: scopeLabel,
      items: filterAndRank(pool, gPrefix)
    };
  }

  // ===========================================================================
  // Live Cursor Symbol Hover, Rich `K` Docs, `gd` Go-to-Definition, & Rename Occurrences
  // ===========================================================================
  function getIdentifierAtOffset(source, cursorOffset, allowHyphen) {
    var text = String(source || '');
    var len = text.length;
    if (!len) return { word: '', start: 0, end: 0 };
    var pos = Math.max(0, Math.min(len, cursorOffset || 0));
    var re = allowHyphen ? /[A-Za-z0-9_\-]/ : /[A-Za-z0-9_]/;
    if (pos === len || !re.test(text[pos])) {
      if (pos > 0 && re.test(text[pos - 1])) pos--;
      else return { word: '', start: pos, end: pos };
    }
    var start = pos;
    var end = pos;
    while (start > 0 && re.test(text[start - 1])) start--;
    while (end < len && re.test(text[end])) end++;
    return { word: text.slice(start, end), start: start, end: end };
  }

  function detectIncludeOnLine(source, cursorOffset) {
    var text = String(source || '');
    var pos = Math.max(0, Math.min(text.length, cursorOffset || 0));
    var lineStart = text.lastIndexOf('\n', pos - 1) + 1;
    var lineEnd = text.indexOf('\n', pos);
    if (lineEnd < 0) lineEnd = text.length;
    var line = text.slice(lineStart, lineEnd);
    var m = line.match(/#\s*include\s*([<"])([^>"]+)[>"]/);
    if (!m) return null;
    var nameIdx = line.indexOf(m[2], line.indexOf(m[1]));
    return {
      chunkName: m[2].trim(),
      start: lineStart + nameIdx,
      end: lineStart + nameIdx + m[2].length
    };
  }

  function findSymbolLineInText(source, symName) {
    if (!source || !symName) return { line: 1, col: 1 };
    var lines = String(source).split('\n');
    var esc = symName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    var declRe = new RegExp('(?:^|\\s)(?:#\\s*define\\s+|uniform\\s+|(?:lowp|mediump|highp)\\s+|(?:void|float|int|bool|vec[234]|ivec[234]|mat[234]|sampler2D|samplerCube)\\s+)' + esc + '\\b');
    for (var i = 0; i < lines.length; i++) {
      var codeOnly = lines[i].replace(/\/\/.*$/, '');
      if (declRe.test(codeOnly)) {
        var c = codeOnly.indexOf(symName);
        return { line: i + 1, col: (c >= 0 ? c : 0) + 1 };
      }
    }
    var wordRe = new RegExp('\\b' + esc + '\\b');
    for (var j = 0; j < lines.length; j++) {
      var codeOnly2 = lines[j].replace(/\/\/.*$/, '');
      if (wordRe.test(codeOnly2)) {
        var c2 = codeOnly2.indexOf(symName);
        return { line: j + 1, col: (c2 >= 0 ? c2 : 0) + 1 };
      }
    }
    return { line: 1, col: 1 };
  }

  function getSymbolAtCursor(source, cursorOffset, lang) {
    var text = String(source || '');
    var pos = Math.max(0, Math.min(text.length, cursorOffset || 0));
    var zones = lang === 'effect' ? analyzeEffectZones(text) : [];
    var zone = lang === 'effect' ? getZoneAtOffset(zones, pos) : { type: lang };
    var scope = lang === 'json' || lang === 'mtl' ? 'Material · JSON'
      : lang === 'glsl' ? 'GLSL ES 1.00 · Review'
      : zone.type === 'yaml' ? 'CCEffect · YAML'
      : zone.type === 'glsl' ? ('CCProgram ' + zone.programName + ' · GLSL')
      : 'Effect · Root';

    var inc = detectIncludeOnLine(text, pos);
    if (inc && pos >= inc.start - 1 && pos <= inc.end + 1) {
      var cInfo = DOC_MAP[inc.chunkName] || { label: inc.chunkName, kind: 'inc', detail: 'Shader #include chunk', doc: 'Press gd to inspect readonly chunk buffer.' };
      return { scope: scope, word: inc.chunkName, info: cInfo };
    }

    var id = getIdentifierAtOffset(text, pos, zone.type === 'yaml' || lang === 'json' || lang === 'mtl');
    var word = id.word;

    var info = null;
    if (word) {
      if (DOC_MAP[word]) {
        info = DOC_MAP[word];
      } else if (lang === 'effect' || lang === 'glsl') {
        var docSyms = extractDocumentSymbols(text).symbols;
        for (var i = 0; i < docSyms.length; i++) {
          if (docSyms[i].label === word) { info = docSyms[i]; break; }
        }
      }
    }

    return { scope: scope, word: word, info: info };
  }

  function getHoverInfo(source, cursorOffset, lang, extra) {
    var text = String(source || '');
    var ex = extra || {};
    var pos = Math.max(0, Math.min(text.length, cursorOffset || 0));
    var zones = lang === 'effect' ? analyzeEffectZones(text) : [];
    var zone = lang === 'effect' ? getZoneAtOffset(zones, pos) : { type: lang };

    // 1. Cursor on `#include <chunk>` line
    var inc = detectIncludeOnLine(text, pos);
    if (inc) {
      var chunkDef = getChunkDefinitionSource(inc.chunkName, ex.customChunks);
      var knownMeta = DOC_MAP[inc.chunkName] || DOC_MAP[inc.chunkName.replace(/\.(inc|chunk)$/i, '')];
      var previewLines = chunkDef ? chunkDef.source.split('\n').filter(function (l) { return l.trim() && !l.trim().startsWith('//'); }).slice(0, 6).join('\n') : '';
      return {
        title: '<' + inc.chunkName + '>',
        kind: 'inc',
        signature: '#include <' + inc.chunkName + '>',
        doc: (knownMeta && knownMeta.doc) || (chunkDef && chunkDef.isWorkspace ? 'Custom workspace shader include chunk.' : 'Built-in Cocos Creator 2.4 shader include chunk.'),
        sourceTag: chunkDef ? (chunkDef.isWorkspace ? 'Workspace Chunk' : 'Cocos 2.4 Built-in Chunk') : 'External Chunk',
        codePreview: previewLines,
        canGoToDef: !!chunkDef,
        defHint: chunkDef ? ('gd -> open readonly <' + chunkDef.chunkName + '> tab') : '',
        range: { start: inc.start, end: inc.end }
      };
    }

    var allowHyphen = (zone.type === 'yaml');
    var id = getIdentifierAtOffset(text, pos, allowHyphen);
    if (!id.word) return null;
    var word = id.word;

    // 2. Member/swizzle under cursor: `parent.member`
    if (id.start > 1 && text[id.start - 1] === '.') {
      var parentId = getIdentifierAtOffset(text, id.start - 2, false);
      if (parentId.word) {
        var memberDesc = null;
        if (parentId.word === 'cc_time') {
          var tMap = { x: 'float · elapsed time since start (seconds)', y: 'float · delta frame time (seconds)', z: 'float · total rendered frame count', w: 'float · reserved' };
          memberDesc = tMap[word];
        } else if (parentId.word === 'cc_screenSize') {
          var sMap = { x: 'viewport width (px)', y: 'viewport height (px)', xy: 'vec2 viewport (width, height)', z: '1.0 / width', w: '1.0 / height', zw: 'vec2 inverse viewport size' };
          memberDesc = sMap[word];
        } else if (parentId.word === 'cc_screenScale') {
          var dMap = { x: 'device pixel ratio X', y: 'device pixel ratio Y', xy: 'vec2 device pixel ratio', zw: 'vec2 inverse DPR' };
          memberDesc = dMap[word];
        } else {
          var docM = extractDocumentSymbols(text).memberDocs[parentId.word];
          if (docM && docM[word.toLowerCase()]) memberDesc = docM[word.toLowerCase()];
        }
        if (memberDesc) {
          return {
            title: parentId.word + '.' + word,
            kind: 'var',
            signature: parentId.word + '.' + word,
            doc: memberDesc,
            sourceTag: BUILTIN_SYMBOL_CHUNKS[parentId.word] ? ('Cocos 2.4 <' + BUILTIN_SYMBOL_CHUNKS[parentId.word] + '>') : 'Vector Component',
            canGoToDef: !!BUILTIN_SYMBOL_CHUNKS[parentId.word],
            defHint: BUILTIN_SYMBOL_CHUNKS[parentId.word] ? ('gd -> <' + BUILTIN_SYMBOL_CHUNKS[parentId.word] + '>') : '',
            range: { start: id.start, end: id.end }
          };
        }
      }
    }

    // 3. Built-in chunk symbol (`cc_time`, `CCTexture`, `ALPHA_TEST`, etc.)
    var builtinChunk = BUILTIN_SYMBOL_CHUNKS[word];
    if (builtinChunk) {
      var bMeta = DOC_MAP[word] || { label: word, kind: 'uni', detail: 'Cocos 2.4 Built-in', doc: '' };
      var extraMembers = null;
      if (word === 'cc_time') {
        extraMembers = { x: 'elapsed seconds', y: 'delta time (s)', z: 'total frame count', w: 'reserved' };
      } else if (word === 'cc_screenSize') {
        extraMembers = { xy: 'viewport width/height (px)', zw: 'inverse (1/w, 1/h)' };
      }
      return {
        title: word,
        kind: bMeta.kind || 'uni',
        signature: bMeta.detail || word,
        doc: bMeta.doc || ('Declared in Cocos 2.4 built-in chunk <' + builtinChunk + '>.'),
        sourceTag: 'Cocos 2.4 <' + builtinChunk + '>',
        members: extraMembers,
        canGoToDef: true,
        defHint: 'gd -> open readonly <' + builtinChunk + '> tab',
        range: { start: id.start, end: id.end }
      };
    }

    // 4. Document-defined symbol (uniform, UBO, function, local var, macro, CCProgram, YAML property)
    if (lang === 'effect' || lang === 'glsl') {
      var extracted = extractDocumentSymbols(text);
      var matches = extracted.definitions.filter(function (d) { return d.label === word; });
      if (matches.length > 0) {
        // Prefer GLSL declaration in active program, merge YAML property metadata if available
        var glslDef = matches.find(function (d) { return d.zoneType === 'glsl' && d.programName === zone.programName; })
          || matches.find(function (d) { return d.zoneType === 'glsl'; })
          || matches[0];
        var yamlDef = matches.find(function (d) { return d.zoneType === 'yaml'; });
        var docParts = [];
        if (glslDef.doc) docParts.push(glslDef.doc);
        if (yamlDef && yamlDef !== glslDef) docParts.push('CCEffect: ' + yamlDef.signature + ' (line ' + yamlDef.line + ')');
        return {
          title: word,
          kind: glslDef.kind,
          signature: glslDef.signature || glslDef.detail,
          doc: docParts.join('\n'),
          sourceTag: (glslDef.programName ? ('CCProgram ' + glslDef.programName) : 'Current File') + ' · Line ' + glslDef.line,
          members: extracted.memberDocs[word] || null,
          canGoToDef: true,
          defHint: 'gd -> Line ' + glslDef.line,
          range: { start: id.start, end: id.end }
        };
      }
    }

    // 5. `.mtl` JSON -> linked `.effect` uniform / define
    if ((lang === 'json' || lang === 'mtl') && Array.isArray(ex.effectProperties)) {
      var effProp = ex.effectProperties.find(function (p) { return p.name === word; });
      if (effProp) {
        return {
          title: effProp.name,
          kind: effProp.isSampler ? 'var' : 'uni',
          signature: 'uniform ' + effProp.type + ' ' + effProp.name,
          doc: effProp.comment || effProp.tooltip || 'Material uniform declared in linked .effect shader.',
          sourceTag: 'Linked .effect Uniform',
          canGoToDef: !!ex.effectSource,
          defHint: ex.effectSource ? 'gd -> jump to .effect declaration' : '',
          range: { start: id.start, end: id.end }
        };
      }
    }

    // 6. Standard DOC_MAP (GLSL functions, Cocos built-ins, defines, YAML keys)
    if (DOC_MAP[word]) {
      var dm = DOC_MAP[word];
      return {
        title: dm.label,
        kind: dm.kind || 'fn',
        signature: dm.detail || dm.label,
        doc: dm.doc || '',
        sourceTag: zone.type === 'yaml' ? 'CCEffect YAML' : 'Cocos 2.4 / GLSL ES',
        canGoToDef: false,
        range: { start: id.start, end: id.end }
      };
    }

    // 7. GLSL Types / Qualifiers / Keywords / CCEffect / CCProgram
    if (GLSL_TYPE_DOCS[word]) {
      return { title: word, kind: 'type', signature: 'GLSL type · ' + word, doc: GLSL_TYPE_DOCS[word], sourceTag: 'GLSL ES 1.00', canGoToDef: false, range: { start: id.start, end: id.end } };
    }
    if (GLSL_QUAL_DOCS[word]) {
      return { title: word, kind: 'kw', signature: 'GLSL qualifier · ' + word, doc: GLSL_QUAL_DOCS[word], sourceTag: 'GLSL ES 1.00', canGoToDef: false, range: { start: id.start, end: id.end } };
    }
    if (GLSL_KW_DOCS[word]) {
      return { title: word, kind: 'kw', signature: word, doc: GLSL_KW_DOCS[word], sourceTag: 'Cocos 2.4 / GLSL', canGoToDef: false, range: { start: id.start, end: id.end } };
    }

    // 8. Check workspace custom chunks for symbol definition
    if (ex.customChunks) {
      var ckNames = Object.keys(ex.customChunks);
      for (var ci = 0; ci < ckNames.length; ci++) {
        var ckKey = ckNames[ci];
        if (/\.(inc|chunk)$/i.test(ckKey)) continue;
        var ckSrc = ex.customChunks[ckKey];
        var ckSyms = extractDocumentSymbols(ckSrc).definitions;
        var hit = ckSyms.find(function (s) { return s.label === word; });
        if (hit) {
          return {
            title: word,
            kind: hit.kind,
            signature: hit.signature || hit.detail,
            doc: hit.doc || ('Declared in workspace chunk <' + ckKey + '>.'),
            sourceTag: 'Workspace <' + ckKey + '>',
            canGoToDef: true,
            defHint: 'gd -> open readonly <' + ckKey + '> tab',
            range: { start: id.start, end: id.end }
          };
        }
      }
    }

    return null;
  }

  function findDefinition(source, cursorOffset, lang, extra) {
    var text = String(source || '');
    var ex = extra || {};
    var pos = Math.max(0, Math.min(text.length, cursorOffset || 0));
    var zones = lang === 'effect' ? analyzeEffectZones(text) : [];
    var zone = lang === 'effect' ? getZoneAtOffset(zones, pos) : { type: lang };

    // 1. `#include <chunk-name>` -> open readonly temp buffer tab
    var inc = detectIncludeOnLine(text, pos);
    if (inc) {
      var chunkDef = getChunkDefinitionSource(inc.chunkName, ex.customChunks);
      if (chunkDef) {
        return {
          type: 'chunk',
          chunkName: chunkDef.chunkName,
          title: chunkDef.title,
          source: chunkDef.source,
          isWorkspace: chunkDef.isWorkspace,
          line: 1,
          col: 1,
          symbol: chunkDef.chunkName
        };
      }
    }

    var id = getIdentifierAtOffset(text, pos, zone.type === 'yaml');
    if (!id.word) return null;
    var word = id.word;

    // If cursor is on member after dot (e.g. `cc_time.x`), resolve parent symbol instead!
    if (id.start > 1 && text[id.start - 1] === '.') {
      var parentId = getIdentifierAtOffset(text, id.start - 2, false);
      if (parentId.word) {
        word = parentId.word;
        id = parentId;
      }
    }

    // 2. Built-in Cocos 2.4 chunk symbol -> open readonly temp buffer tab at exact line!
    var chunkKey = BUILTIN_SYMBOL_CHUNKS[word];
    if (chunkKey) {
      var bDef = getChunkDefinitionSource(chunkKey, ex.customChunks);
      if (bDef) {
        var loc = findSymbolLineInText(bDef.source, word);
        return {
          type: 'chunk',
          chunkName: bDef.chunkName,
          title: bDef.title,
          source: bDef.source,
          isWorkspace: bDef.isWorkspace,
          line: loc.line,
          col: loc.col,
          symbol: word
        };
      }
    }

    // 3. `.mtl` JSON -> jump to linked `.effect` tab at symbol declaration
    if ((lang === 'json' || lang === 'mtl') && ex.effectSource) {
      var effDefs = extractDocumentSymbols(ex.effectSource).definitions;
      var effHit = effDefs.find(function (d) { return d.label === word && d.zoneType === 'glsl'; })
        || effDefs.find(function (d) { return d.label === word; });
      if (effHit) {
        return {
          type: 'effect',
          line: effHit.line,
          col: effHit.col,
          startOffset: effHit.startOffset,
          endOffset: effHit.endOffset,
          name: word,
          detail: effHit.signature
        };
      }
      // Fallback: find define in .effect
      var defLoc = findSymbolLineInText(ex.effectSource, word);
      if (new RegExp('\\b' + word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b').test(ex.effectSource)) {
        return { type: 'effect', line: defLoc.line, col: defLoc.col, name: word, detail: word };
      }
    }

    // 4. Local document definition (CCProgram, GLSL function/uniform/UBO/struct/var/macro, YAML property)
    if (lang === 'effect' || lang === 'glsl') {
      var defs = extractDocumentSymbols(text).definitions;
      var curLine = text.slice(0, pos).split('\n').length;

      // 4a. In CCEffect YAML: `vert: vs` / `frag: fs` -> jump to CCProgram block
      if (zone.type === 'yaml') {
        var progHit = defs.find(function (d) { return d.kind === 'block' && d.label === word; });
        if (progHit) {
          return { type: 'local', line: progHit.line, col: progHit.col, startOffset: progHit.startOffset, endOffset: progHit.endOffset, name: word, detail: progHit.signature };
        }
        // YAML property -> jump to GLSL uniform declaration
        var glslHitFromYaml = defs.find(function (d) { return d.zoneType === 'glsl' && d.label === word; });
        if (glslHitFromYaml) {
          return { type: 'local', line: glslHitFromYaml.line, col: glslHitFromYaml.col, startOffset: glslHitFromYaml.startOffset, endOffset: glslHitFromYaml.endOffset, name: word, detail: glslHitFromYaml.signature };
        }
      }

      // 4b. In GLSL: prioritize same CCProgram block definition (not on same line), then any GLSL block, then YAML property
      var sameProg = defs.filter(function (d) { return d.label === word && d.zoneType === 'glsl' && d.programName === zone.programName; });
      var otherProg = defs.filter(function (d) { return d.label === word && d.zoneType === 'glsl' && d.programName !== zone.programName; });
      var yamlProp = defs.filter(function (d) { return d.label === word && d.zoneType === 'yaml'; });

      var target = sameProg.find(function (d) { return d.line !== curLine; })
        || otherProg[0]
        || yamlProp[0]
        || sameProg[0];

      if (target) {
        return {
          type: 'local',
          line: target.line,
          col: target.col,
          startOffset: target.startOffset,
          endOffset: target.endOffset,
          name: word,
          detail: target.signature
        };
      }
    }

    // 5. Workspace custom chunks
    if (ex.customChunks) {
      var names = Object.keys(ex.customChunks);
      for (var i = 0; i < names.length; i++) {
        var ck = names[i];
        if (/\.(inc|chunk)$/i.test(ck)) continue;
        var cDef = getChunkDefinitionSource(ck, ex.customChunks);
        if (!cDef) continue;
        var cSyms = extractDocumentSymbols(cDef.source).definitions;
        var cHit = cSyms.find(function (s) { return s.label === word; });
        if (cHit) {
          return {
            type: 'chunk',
            chunkName: cDef.chunkName,
            title: cDef.title,
            source: cDef.source,
            isWorkspace: true,
            line: cHit.line,
            col: cHit.col,
            symbol: word
          };
        }
      }
    }

    return null;
  }

  /**
   * Finds all whole-word identifier occurrences in `source` for safe quick rename in file,
   * skipping line comments (`//`), block comments (`/* ... *\/`), and YAML `#` comments.
   */
  function findSymbolOccurrences(source, word, lang) {
    var text = String(source || '');
    var target = String(word || '');
    if (!target) return [];
    var zones = lang === 'effect' ? analyzeEffectZones(text) : [];
    var out = [];
    var len = text.length;
    var i = 0;
    var line = 1;
    var lineStart = 0;

    while (i < len) {
      var ch = text[i];
      if (ch === '\n') {
        line++;
        i++;
        lineStart = i;
        continue;
      }

      // Skip // line comments
      if (ch === '/' && text[i + 1] === '/') {
        var nl = text.indexOf('\n', i);
        i = nl < 0 ? len : nl;
        continue;
      }
      // Skip /* block comments */
      if (ch === '/' && text[i + 1] === '*') {
        var endC = text.indexOf('*/', i + 2);
        var stop = endC < 0 ? len : endC + 2;
        while (i < stop) {
          if (text[i] === '\n') { line++; lineStart = i + 1; }
          i++;
        }
        continue;
      }
      // Skip YAML # comments (only inside YAML zone)
      if (ch === '#' && lang === 'effect') {
        var z = getZoneAtOffset(zones, i);
        if (z.type === 'yaml' && (i === lineStart || /\s/.test(text[i - 1]))) {
          var ynl = text.indexOf('\n', i);
          i = ynl < 0 ? len : ynl;
          continue;
        }
      }

      if (/[A-Za-z_]/.test(ch)) {
        var start = i;
        i++;
        while (i < len && /[A-Za-z0-9_]/.test(text[i])) i++;
        var tok = text.slice(start, i);
        if (tok === target) {
          out.push({ start: start, end: i, line: line, col: start - lineStart + 1 });
        }
        continue;
      }

      i++;
    }
    return out;
  }

  return {
    highlight: highlight,
    highlightEffect: highlightEffect,
    highlightJson: highlightJson,
    highlightGlsl: highlightGlslChunk,
    getCompletions: getCompletions,
    getSymbolAtCursor: getSymbolAtCursor,
    getHoverInfo: getHoverInfo,
    findDefinition: findDefinition,
    findSymbolOccurrences: findSymbolOccurrences,
    getIdentifierAtOffset: getIdentifierAtOffset,
    getChunkDefinitionSource: getChunkDefinitionSource,
    extractDocumentSymbols: extractDocumentSymbols,
    analyzeEffectZones: analyzeEffectZones,
    BUILTIN_SYMBOL_CHUNKS: BUILTIN_SYMBOL_CHUNKS,
    CHUNK_REFERENCE_SOURCES: CHUNK_REFERENCE_SOURCES
  };
}));
