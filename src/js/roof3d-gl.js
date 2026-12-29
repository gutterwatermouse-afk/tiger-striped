  // files/js/roof3d-gl.js
  /* On-device WebGL2 renderer for the 3D Roof Studio: procedural sky with soft clouds,
     sun shadow map with 3x3 PCF, procedural shingles / standing seam / tile / slate /
     cedar / siding / brick / stucco / glass, lawn, trees, and a 360-degree orbit camera.
     No three.js, no map tiles, no API, nothing leaves the device. */
  var r3dCam = { yaw: 0.68, pitch: 0.39, dist: 92, tx: 0, ty: 5, tz: 0, auto: false, dirty: true };
  var r3dNeedFit = true;
  var r3dNeedAngles = true;
  var R3_MOOD_HEX = {
    day: { zenith: "#2a69ad", horizon: "#c6dff0", fog: "#c8dce9", sun: "#fff2d8", sunDir: [-0.55, 0.92, 0.42], sunInt: 1.28, ambSky: "#9eb8d9", ambGround: "#6b6c59", ambInt: 0.64, shadow: 0.58, exposure: 1.04, windowsLit: 0.0, glow: "#fff7cf", cloud: 0.9 },
    golden: { zenith: "#36598f", horizon: "#ffc188", fog: "#efbd96", sun: "#ffb36a", sunDir: [-0.9, 0.4, 0.5], sunInt: 1.46, ambSky: "#c8a0ad", ambGround: "#705c48", ambInt: 0.52, shadow: 0.64, exposure: 1.03, windowsLit: 0.35, glow: "#ffd18c", cloud: 0.8 },
    dusk: { zenith: "#16244c", horizon: "#e0836a", fog: "#8d6882", sun: "#ff9870", sunDir: [-0.95, 0.26, 0.32], sunInt: 0.96, ambSky: "#7573b0", ambGround: "#503f4f", ambInt: 0.42, shadow: 0.55, exposure: 1.06, windowsLit: 0.9, glow: "#ffb07a", cloud: 0.55 },
    night: { zenith: "#030a17", horizon: "#14284a", fog: "#0d1c33", sun: "#a9c4ff", sunDir: [0.45, 0.78, -0.42], sunInt: 0.66, ambSky: "#304c84", ambGround: "#1a202b", ambInt: 0.35, shadow: 0.42, exposure: 1.08, windowsLit: 1.0, glow: "#cfe0ff", cloud: 0.32 }
  };
  var r3dV3 = {
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    norm: (a) => {
      const l = Math.hypot(a[0], a[1], a[2]) || 1;
      return [a[0] / l, a[1] / l, a[2] / l];
    }
  };
  var r3dM4 = {
    mul: (a, b) => {
      const o = new Float32Array(16);
      for (let c = 0; c < 4; c += 1) {
        for (let r = 0; r < 4; r += 1) {
          o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
        }
      }
      return o;
    },
    perspective: (fovy, aspect, near, far) => {
      const f = 1 / Math.tan(fovy / 2);
      const o = new Float32Array(16);
      o[0] = f / Math.max(0.2, aspect);
      o[5] = f;
      o[10] = (far + near) / (near - far);
      o[11] = -1;
      o[14] = (2 * far * near) / (near - far);
      return o;
    },
    ortho: (l, r, b, t, n, f) => {
      const o = new Float32Array(16);
      o[0] = 2 / (r - l);
      o[5] = 2 / (t - b);
      o[10] = -2 / (f - n);
      o[12] = -(r + l) / (r - l);
      o[13] = -(t + b) / (t - b);
      o[14] = -(f + n) / (f - n);
      o[15] = 1;
      return o;
    },
    lookAt: (eye, center, up) => {
      const z = r3dV3.norm(r3dV3.sub(eye, center));
      const x = r3dV3.norm(r3dV3.cross(up, z));
      const y = r3dV3.cross(z, x);
      const o = new Float32Array(16);
      o[0] = x[0]; o[1] = y[0]; o[2] = z[0];
      o[4] = x[1]; o[5] = y[1]; o[6] = z[1];
      o[8] = x[2]; o[9] = y[2]; o[10] = z[2];
      o[12] = -(x[0] * eye[0] + x[1] * eye[1] + x[2] * eye[2]);
      o[13] = -(y[0] * eye[0] + y[1] * eye[1] + y[2] * eye[2]);
      o[14] = -(z[0] * eye[0] + z[1] * eye[1] + z[2] * eye[2]);
      o[15] = 1;
      return o;
    }
  };
  var r3dLin3 = (hex) => r3HexRgb(hex).map((v) => Math.pow(v, 2.2));

  var R3D_SKY_VS = `#version 300 es
  precision highp float;
  layout(location=0) in vec2 aPos;
  out vec2 vNdc;
  void main(){ vNdc = aPos; gl_Position = vec4(aPos, 0.999, 1.0); }`;
  var R3D_SKY_FS = `#version 300 es
  precision highp float;
  in vec2 vNdc;
  out vec4 outColor;
  uniform vec3 uZenith, uHorizon, uFog, uSunDir, uGlow;
  uniform vec3 uFwd, uRight, uUp;
  uniform float uTanHalf, uAspect, uCloud, uTime, uSunPow;
  float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
  float vnoise(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f*f*(3.0-2.0*f); float a=hash12(i), b=hash12(i+vec2(1.0,0.0)), c=hash12(i+vec2(0.0,1.0)), d=hash12(i+vec2(1.0,1.0)); return mix(mix(a,b,f.x), mix(c,d,f.x), f.y); }
  float fbm(vec2 p){ float s=0.0; float a=0.5; for(int i=0;i<5;i++){ s += a*vnoise(p); p = p*2.03 + vec2(17.1, 9.3); a *= 0.5; } return s; }
  void main(){
    vec3 ray = normalize(uFwd + uRight * (vNdc.x * uAspect * uTanHalf) + uUp * (vNdc.y * uTanHalf));
    float h = max(ray.y, 0.0);
    float t = pow(1.0 - h, 2.2);
    vec3 col = mix(uZenith, uHorizon, t);
    col = mix(col, uFog, exp(-h * 11.0) * 0.55);
    float sd = max(dot(ray, uSunDir), 0.0);
    float disc = smoothstep(0.99955, 0.9998, sd);
    col += uGlow * (disc * 2.2 * uSunPow + pow(sd, 90.0) * 0.28 * uSunPow + pow(sd, 8.0) * 0.07 * uSunPow);
    vec2 cuv = ray.xz / (ray.y + 0.2) * 1.25 + vec2(uTime * 0.004, 0.0);
    float cl = fbm(cuv * 1.45 + 2.0);
    float cover = smoothstep(0.5, 0.8, cl) * smoothstep(0.015, 0.2, ray.y) * uCloud;
    vec3 cloudCol = mix(uHorizon * 0.8 + uZenith * 0.22, vec3(0.92, 0.94, 0.98), 0.45) + uGlow * pow(sd, 5.0) * 0.28 * uSunPow;
    col = mix(col, cloudCol, cover * 0.6);
    if (ray.y < -0.015) col = uFog * 0.82;
    outColor = vec4(pow(max(col, 0.0), vec3(1.0 / 2.2)), 1.0);
  }`;
  var R3D_SHADOW_VS = `#version 300 es
  precision highp float;
  layout(location=0) in vec3 aPos;
  uniform mat4 uLightVP;
  void main(){ gl_Position = uLightVP * vec4(aPos, 1.0); }`;
  var R3D_SHADOW_FS = `#version 300 es
  precision highp float;
  void main(){}`;
  var R3D_MAIN_VS = `#version 300 es
  precision highp float;
  layout(location=0) in vec3 aPos;
  layout(location=1) in vec3 aNormal;
  layout(location=2) in vec2 aUV;
  layout(location=3) in vec3 aColor;
  layout(location=4) in vec2 aMat;
  uniform mat4 uVP, uLightVP;
  out vec3 vWorld; out vec3 vNormal; out vec2 vUV; out vec3 vColor; out vec2 vMat; out vec4 vLightPos;
  void main(){
    vWorld = aPos;
    vNormal = aNormal;
    vUV = aUV;
    vColor = aColor;
    vMat = aMat;
    vLightPos = uLightVP * vec4(aPos + aNormal * 0.09, 1.0);
    gl_Position = uVP * vec4(aPos, 1.0);
  }`;
  var R3D_MAIN_FS = `#version 300 es
  precision highp float;
  precision highp sampler2D;
  in vec3 vWorld; in vec3 vNormal; in vec2 vUV; in vec3 vColor; in vec2 vMat; in vec4 vLightPos;
  uniform vec3 uCamPos, uSunDir, uSunColor, uAmbSky, uAmbGround, uFogColor, uSkyTop, uSkyHorizon;
  uniform float uSunInt, uAmbInt, uExposure, uShadowStrength, uWindowsLit, uHasShadow, uShadowTexel;
  uniform sampler2D uShadowMap;
  out vec4 outColor;
  float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
  float hash11(float p){ p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
  float vnoise(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f*f*(3.0-2.0*f); float a=hash12(i), b=hash12(i+vec2(1.0,0.0)), c=hash12(i+vec2(0.0,1.0)), d=hash12(i+vec2(1.0,1.0)); return mix(mix(a,b,f.x), mix(c,d,f.x), f.y); }
  float shadowFactor(vec3 n, vec3 L){
    if (uHasShadow < 0.5) return 1.0;
    vec3 pc = vLightPos.xyz / vLightPos.w * 0.5 + 0.5;
    if (pc.x < 0.0 || pc.x > 1.0 || pc.y < 0.0 || pc.y > 1.0 || pc.z > 1.0) return 1.0;
    float bias = 0.0014 + 0.0022 * (1.0 - max(dot(n, L), 0.0));
    float sh = 0.0;
    for (int x = -1; x <= 1; x++) {
      for (int y = -1; y <= 1; y++) {
        float d = texture(uShadowMap, pc.xy + vec2(float(x), float(y)) * uShadowTexel).r;
        sh += (pc.z - bias > d) ? 1.0 : 0.0;
      }
    }
    return 1.0 - (sh / 9.0) * uShadowStrength;
  }
  void main(){
    int id = int(vMat.x + 0.5);
    float param = vMat.y;
    vec2 uv = vUV;
    vec3 albedo = vColor;
    if (id == 0) {
      float rowH = 0.62; float tabW = 1.15;
      float v = uv.y / rowH; float row = floor(v); float fv = fract(v);
      float u = uv.x / tabW + mod(row, 2.0) * 0.5; float ci = floor(u); float fu = fract(u);
      float edge = smoothstep(0.0, 0.11, fv) * smoothstep(0.0, 0.06, fu) * smoothstep(0.0, 0.06, 1.0 - fu);
      float tone = 0.87 + 0.24 * hash12(vec2(ci, row));
      float grain = 0.93 + 0.15 * hash12(floor(uv * vec2(13.0, 13.0)));
      albedo *= tone * grain * mix(0.64, 1.0, edge);
      albedo *= 1.0 + 0.07 * smoothstep(0.78, 1.0, fv);
    } else if (id == 1) {
      float su = uv.x / 1.5;
      float fs = min(fract(su), 1.0 - fract(su));
      float seam = smoothstep(0.0, 0.055, fs);
      albedo *= mix(0.55, 1.0, seam);
      albedo *= 0.93 + 0.09 * sin(uv.y * 0.55 + su * 2.4);
    } else if (id == 2) {
      float v = uv.y / 0.85; float row = floor(v); float fv = fract(v);
      float u = uv.x / 0.82 + mod(row, 2.0) * 0.5; float ci = floor(u); float fu = fract(u);
      float curve = sin(fu * 3.14159265);
      float tone = 0.86 + 0.24 * hash12(vec2(ci, row));
      albedo *= tone * mix(0.64, 1.1, smoothstep(0.0, 0.32, curve));
      albedo *= mix(0.52, 1.0, smoothstep(0.0, 0.18, fv));
    } else if (id == 3) {
      float v = uv.y / 0.8; float row = floor(v); float fv = fract(v);
      float u = uv.x / 1.3 + mod(row, 2.0) * 0.5; float ci = floor(u); float fu = fract(u);
      float tone = 0.84 + 0.27 * hash12(vec2(ci, row));
      float edge = smoothstep(0.0, 0.085, fv) * smoothstep(0.0, 0.04, fu) * smoothstep(0.0, 0.04, 1.0 - fu);
      albedo *= tone * mix(0.6, 1.0, edge);
    } else if (id == 4) {
      float v = uv.y / 0.95; float row = floor(v); float fv = fract(v);
      float u = uv.x / 0.8 + mod(row, 2.0) * 0.53; float ci = floor(u); float fu = fract(u);
      float split = hash12(vec2(ci, row));
      float tone = 0.78 + 0.32 * split;
      float grain = 0.86 + 0.25 * vnoise(vec2(fu * 7.0 + split * 30.0, uv.y * 2.2));
      float edge = smoothstep(0.0, 0.13, fv) * smoothstep(0.0, 0.065, fu) * smoothstep(0.0, 0.065, 1.0 - fu);
      albedo *= tone * grain * mix(0.54, 1.0, edge);
    } else if (id == 5) {
      float v = uv.y / 0.58; float row = floor(v); float fv = fract(v);
      float shade = mix(0.72, 1.04, smoothstep(0.0, 0.55, fv));
      if (fv < 0.07) shade *= 0.7;
      float tone = 0.94 + 0.12 * hash11(row * 3.7 + floor(uv.x * 0.25));
      albedo *= shade * tone;
    } else if (id == 6) {
      float v = uv.y / 0.27; float row = floor(v); float fv = fract(v);
      float u = uv.x / 0.82 + mod(row, 2.0) * 0.5; float ci = floor(u); float fu = fract(u);
      float mortar = smoothstep(0.0, 0.085, fv) * smoothstep(0.0, 0.05, fu) * smoothstep(0.0, 0.05, 1.0 - fu) * smoothstep(0.0, 0.085, 1.0 - fv);
      float tone = 0.82 + 0.3 * hash12(vec2(ci, row));
      vec3 mortarCol = mix(albedo, vec3(0.62, 0.6, 0.55), 0.55);
      albedo = mix(mortarCol, albedo * tone, mortar);
    } else if (id == 7) {
      float n = vnoise(uv * 3.2) * 0.5 + vnoise(uv * 13.0) * 0.3 + hash12(floor(uv * 45.0)) * 0.2;
      albedo *= 0.86 + 0.25 * n;
    } else if (id == 19) {
      float u = uv.x / 1.55; float fu = fract(u); float bat = min(fu, 1.0 - fu);
      float seam = smoothstep(0.0, 0.085, bat);
      float tone = 0.9 + 0.17 * hash12(vec2(floor(u), 5.0));
      albedo *= tone * mix(0.62, 1.0, seam);
      albedo *= 0.93 + 0.11 * vnoise(vec2(uv.x * 4.0, uv.y * 0.7));
    } else if (id == 8) {
      albedo = mix(vec3(0.02, 0.055, 0.09), vec3(0.08, 0.16, 0.23), 0.35 + 0.25 * vnoise(uv * 1.7));
    } else if (id == 10) {
      float n = vnoise(uv * 0.09) * 0.55 + vnoise(uv * 0.35) * 0.3 + hash12(floor(uv * 4.0)) * 0.15;
      albedo *= 0.72 + 0.55 * n;
      albedo = mix(albedo, albedo * vec3(0.85, 1.0, 0.82), vnoise(uv * 0.23 + 4.0));
      albedo *= 1.0 + 0.035 * sin(uv.x * 0.32);
    } else if (id == 11) {
      float n = vnoise(uv * 4.0) * 0.6 + hash12(floor(uv * 22.0)) * 0.4;
      albedo *= 0.84 + 0.27 * n;
      vec2 g = abs(fract(uv / 4.5 + 0.5) - 0.5);
      float joint = smoothstep(0.475, 0.5, max(g.x, g.y));
      albedo *= 1.0 - 0.28 * joint;
    } else if (id == 13) {
      float u = uv.x / 0.55; float fu = fract(u);
      float panel = smoothstep(0.0, 0.08, fu) * smoothstep(0.0, 0.08, 1.0 - fu);
      albedo *= 0.82 + 0.2 * panel;
      albedo *= 0.93 + 0.13 * vnoise(vec2(uv.x * 3.0, uv.y * 0.8));
    } else if (id == 14) {
      albedo *= 0.86 + 0.24 * hash12(floor(uv * vec2(6.0, 2.0)));
    } else if (id == 15) {
      float n = vnoise(uv * vec2(9.0, 0.8));
      albedo *= 0.86 + 0.22 * n;
    } else if (id == 17) {
      float n = vnoise(uv * 2.2) * 0.55 + vnoise(uv * 7.0) * 0.3 + hash12(floor(uv * 9.0)) * 0.15;
      albedo = mix(albedo * 0.55, albedo * 1.28 + vec3(0.015, 0.03, 0.0), smoothstep(0.25, 0.85, n));
    } else if (id == 18) {
      float n = vnoise(vec2(uv.x * 5.0, uv.y * 0.9));
      albedo *= 0.72 + 0.45 * n;
    } else if (id == 20) {
      /* stone veneer: staggered blocks with deep mortar joints */
      float v = uv.y / 0.62;
      float row = floor(v);
      float fv = fract(v);
      float bw = 0.95 + 0.4 * hash11(row * 2.7 + 1.3);
      float u = uv.x / bw + hash11(row * 5.1 + 2.2) * 3.0;
      float ci = floor(u);
      float fu = fract(u);
      float joint = smoothstep(0.0, 0.09, fv) * smoothstep(0.0, 0.09, 1.0 - fv) * smoothstep(0.0, 0.055, fu) * smoothstep(0.0, 0.055, 1.0 - fu);
      float tone = 0.78 + 0.38 * hash12(vec2(ci, row));
      float grain = 0.82 + 0.34 * (vnoise(uv * 5.5) * 0.6 + vnoise(uv * 21.0) * 0.4);
      vec3 stone = albedo * tone * grain;
      vec3 mortarCol = mix(albedo, vec3(0.56, 0.55, 0.52), 0.62);
      albedo = mix(mortarCol, stone, joint);
    } else if (id == 21) {
      /* cedar siding: horizontal boards with warm grain and shadow gaps */
      float v = uv.y / 0.46;
      float row = floor(v);
      float fv = fract(v);
      float tone = 0.82 + 0.3 * hash12(vec2(floor(uv.x / 2.6), row));
      float grain = 0.86 + 0.24 * vnoise(vec2(uv.x * 1.6, uv.y * 9.0 + row * 3.1));
      float gap = smoothstep(0.0, 0.1, fv) * smoothstep(0.0, 0.06, 1.0 - fv);
      albedo *= tone * grain * mix(0.58, 1.0, gap);
    } else if (id == 22) {
      /* gutters, flues and ridge vents: painted metal */
      float n = vnoise(uv * vec2(1.4, 7.0));
      albedo *= 0.9 + 0.16 * n;
    }
    vec3 N = normalize(vNormal);
    vec3 L = normalize(uSunDir);
    vec3 V = normalize(uCamPos - vWorld);
    float ndl = max(dot(N, L), 0.0);
    float sh = shadowFactor(N, L);
    vec3 amb = mix(uAmbGround, uAmbSky, 0.5 + 0.5 * N.y) * uAmbInt;
    vec3 col = albedo * (amb + uSunColor * uSunInt * ndl * sh);
    float gloss = 0.06; float specPow = 16.0;
    if (id == 0) { gloss = 0.045; specPow = 8.0; }
    else if (id == 1) { gloss = 0.55; specPow = 64.0; }
    else if (id == 2) { gloss = 0.12; specPow = 22.0; }
    else if (id == 3) { gloss = 0.22; specPow = 36.0; }
    else if (id == 4) { gloss = 0.035; specPow = 8.0; }
    else if (id == 8) { gloss = 0.95; specPow = 140.0; }
    else if (id == 13) { gloss = 0.35; specPow = 40.0; }
    else if (id == 14) { gloss = 0.24; specPow = 26.0; }
    else if (id == 15) { gloss = 0.72; specPow = 70.0; }
    else if (id == 17) { gloss = 0.02; specPow = 6.0; }
    else if (id == 20) { gloss = 0.04; specPow = 8.0; }
    else if (id == 21) { gloss = 0.05; specPow = 10.0; }
    else if (id == 22) { gloss = 0.5; specPow = 56.0; }
    vec3 H = normalize(L + V);
    float spec = pow(max(dot(N, H), 0.0), specPow) * gloss * (0.35 + 0.65 * sh);
    col += uSunColor * spec * uSunInt;
    if (id == 8) {
      float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);
      vec3 R = reflect(-V, N);
      float skyT = clamp(R.y * 0.5 + 0.5, 0.0, 1.0);
      vec3 refl = mix(uSkyHorizon, uSkyTop, skyT) * (0.55 + 0.45 * uSunInt);
      col = mix(col, refl, 0.3 + 0.45 * fres);
      if (param > 0.5) {
        float g = clamp((uv.y - 2.4) / 4.4, 0.0, 1.0);
        float grad = 0.55 + 0.45 * smoothstep(0.0, 1.0, 1.0 - g);
        vec3 warm = mix(vec3(1.25, 0.55, 0.14), vec3(1.5, 1.05, 0.5), 1.0 - g);
        warm *= grad * (1.0 + 0.22 * sin(uv.x * 2.1 + uv.y * 1.3));
        col = mix(col, warm, uWindowsLit * 0.9);
      }
    }
    if (id == 1 || id == 15) {
      float fres2 = pow(1.0 - max(dot(N, V), 0.0), 4.0);
      col += mix(uSkyHorizon, uSkyTop, 0.6) * fres2 * 0.28;
    }
    if (id == 17) {
      float wrap = max(dot(N, L) * 0.6 + 0.4, 0.0);
      col += albedo * uSunColor * uSunInt * wrap * 0.24 * sh;
    }
    float dist = length(uCamPos - vWorld);
    float fog = 1.0 - exp(-pow(max(dist - 62.0, 0.0) * 0.0058, 2.0));
    col = mix(col, uFogColor, clamp(fog, 0.0, 0.72));
    col *= uExposure;
    col = col / (1.0 + col * 0.1);
    outColor = vec4(pow(max(col, 0.0), vec3(1.0 / 2.2)), 1.0);
  }`;

  var r3dCompile = (gl, type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh) || "shader compile failed";
      gl.deleteShader(sh);
      throw new Error(log);
    }
    return sh;
  };
  var r3dProgram = (gl, vsSrc, fsSrc) => {
    const vs = r3dCompile(gl, gl.VERTEX_SHADER, vsSrc);
    const fs = r3dCompile(gl, gl.FRAGMENT_SHADER, fsSrc);
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) || "program link failed");
    return prog;
  };
  var r3dUniforms = (gl, prog, names) => {
    const out = {};
    names.forEach((n) => { out[n] = gl.getUniformLocation(prog, n); });
    return out;
  };

  var r3dFitDistance = (model, aspect) => {
    const b = model.bbox;
    const spanX = (b.maxX - b.minX) + 14;
    const spanZ = (b.maxZ - b.minZ) + 14;
    const fov = 36 * Math.PI / 180;
    const tanHalf = Math.tan(fov / 2);
    const height = Math.max(14, model.peakY + 5);
    const distV = (height * 0.62) / tanHalf;
    const distH = (spanX * 0.5) / (tanHalf * Math.max(0.45, aspect));
    const distH2 = (spanZ * 0.5) / (tanHalf * 0.82);
    return r3Clamp(Math.max(distV, distH, distH2) * 1.02 + 6, 32, 230);
  };
  var r3dCreateEngine = (canvas) => {
    let gl = null;
    try {
      gl = canvas.getContext("webgl2", { antialias: true, alpha: false, preserveDrawingBuffer: true, powerPreference: "high-performance" });
    } catch (err) {
      gl = null;
    }
    if (!gl) return null;
    let skyProg;
    let shadowProg;
    let mainProg;
    try {
      skyProg = r3dProgram(gl, R3D_SKY_VS, R3D_SKY_FS);
      shadowProg = r3dProgram(gl, R3D_SHADOW_VS, R3D_SHADOW_FS);
      mainProg = r3dProgram(gl, R3D_MAIN_VS, R3D_MAIN_FS);
    } catch (err) {
      console.error("3D Roof Studio shader error", err);
      return null;
    }
    const skyU = r3dUniforms(gl, skyProg, ["uZenith", "uHorizon", "uFog", "uSunDir", "uGlow", "uFwd", "uRight", "uUp", "uTanHalf", "uAspect", "uCloud", "uTime", "uSunPow"]);
    const shadowU = r3dUniforms(gl, shadowProg, ["uLightVP"]);
    const mainU = r3dUniforms(gl, mainProg, ["uVP", "uLightVP", "uCamPos", "uSunDir", "uSunColor", "uAmbSky", "uAmbGround", "uFogColor", "uSkyTop", "uSkyHorizon", "uSunInt", "uAmbInt", "uExposure", "uShadowStrength", "uWindowsLit", "uHasShadow", "uShadowTexel", "uShadowMap"]);

    /* full-screen sky triangle */
    const skyVao = gl.createVertexArray();
    gl.bindVertexArray(skyVao);
    const skyVbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, skyVbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    /* model mesh buffers and two VAOs (main + depth-only shadow) */
    const meshVbo = gl.createBuffer();
    const mainVao = gl.createVertexArray();
    gl.bindVertexArray(mainVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, meshVbo);
    const stride = 13 * 4;
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 12);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, stride, 24);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 3, gl.FLOAT, false, stride, 32);
    gl.enableVertexAttribArray(4);
    gl.vertexAttribPointer(4, 2, gl.FLOAT, false, stride, 44);
    gl.bindVertexArray(null);
    const shadowVao = gl.createVertexArray();
    gl.bindVertexArray(shadowVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, meshVbo);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
    gl.bindVertexArray(null);

    /* shadow map */
    const shadowSize = 2048;
    const shadowTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, shadowTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, shadowSize, shadowSize, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const shadowFbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowTex, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    const shadowOk = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, null);

    const engine = {
      canvas, gl, model: null, mesh: null, count: 0, shadowOk,
      setModel(model) {
        this.model = model;
        this.mesh = r3BuildMesh(model);
        this.count = this.mesh.count;
        gl.bindBuffer(gl.ARRAY_BUFFER, meshVbo);
        gl.bufferData(gl.ARRAY_BUFFER, this.mesh.data, gl.STATIC_DRAW);
        r3dCam.dirty = true;
      },
      resize() {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const rect = canvas.getBoundingClientRect();
        const w = Math.max(2, Math.round(rect.width * dpr));
        const h = Math.max(2, Math.round(rect.height * dpr));
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
      },
      fit(angles = false, aspectOverride = 0) {
        if (!this.model) return;
        const rect = canvas.getBoundingClientRect();
        const aspect = aspectOverride || (rect.width / Math.max(1, rect.height));
        r3dCam.tx = 0;
        r3dCam.tz = 0;
        r3dCam.ty = Math.max(3.5, this.model.peakY * 0.4);
        r3dCam.dist = r3dFitDistance(this.model, aspect);
        if (angles) {
          r3dCam.yaw = 0.68;
          r3dCam.pitch = 0.39;
        }
        r3dCam.dirty = true;
      },
      dispose() {
        try {
          const ext = gl.getExtension("WEBGL_lose_context");
          if (ext) ext.loseContext();
        } catch (err) {}
      },
      draw() {
        if (!this.model || !this.count) return;
        this.resize();
        const W = canvas.width;
        const H = canvas.height;
        const aspect = W / Math.max(1, H);
        const d = this.model.design;
        const mood = R3_MOOD_HEX[d.mood] || R3_MOOD_HEX.day;
        const cfg = {
          zenith: r3dLin3(mood.zenith), horizon: r3dLin3(mood.horizon), fog: r3dLin3(mood.fog),
          sun: r3dLin3(mood.sun), glow: r3dLin3(mood.glow), ambSky: r3dLin3(mood.ambSky), ambGround: r3dLin3(mood.ambGround)
        };
        const sunDir = r3dV3.norm(mood.sunDir);
        const cp = Math.cos(r3dCam.pitch);
        const eye = [
          r3dCam.tx + r3dCam.dist * Math.sin(r3dCam.yaw) * cp,
          r3dCam.ty + r3dCam.dist * Math.sin(r3dCam.pitch),
          r3dCam.tz + r3dCam.dist * Math.cos(r3dCam.yaw) * cp
        ];
        const target = [r3dCam.tx, r3dCam.ty, r3dCam.tz];
        const worldUp = [0, 1, 0];
        const fwd = r3dV3.norm(r3dV3.sub(target, eye));
        const right = r3dV3.norm(r3dV3.cross(fwd, worldUp));
        const up = r3dV3.cross(right, fwd);
        const near = 0.6;
        const far = 520;
        const proj = r3dM4.perspective(36 * Math.PI / 180, aspect, near, far);
        const view = r3dM4.lookAt(eye, target, worldUp);
        const vp = r3dM4.mul(proj, view);

        /* shadow camera fitted around the house and its trees */
        let lightVP = null;
        if (shadowOk) {
          const b = this.model.bbox;
          const half = Math.max(b.maxX - b.minX, b.maxZ - b.minZ, 24) * 0.5 + 17;
          const lightCenter = [0, Math.max(3, this.model.peakY * 0.34), 0];
          const lightDist = half * 3 + 28;
          const lightEye = [lightCenter[0] + sunDir[0] * lightDist, lightCenter[1] + sunDir[1] * lightDist, lightCenter[2] + sunDir[2] * lightDist];
          const lightView = r3dM4.lookAt(lightEye, lightCenter, [0, 1, 0]);
          const lightProj = r3dM4.ortho(-half, half, -half, half, 1, lightDist * 2.4 + 10);
          lightVP = r3dM4.mul(lightProj, lightView);
          /* depth pass */
          gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFbo);
          gl.viewport(0, 0, shadowSize, shadowSize);
          gl.enable(gl.DEPTH_TEST);
          gl.depthFunc(gl.LEQUAL);
          gl.depthMask(true);
          gl.clearDepth(1);
          gl.clear(gl.DEPTH_BUFFER_BIT);
          gl.colorMask(false, false, false, false);
          gl.useProgram(shadowProg);
          gl.uniformMatrix4fv(shadowU.uLightVP, false, lightVP);
          gl.bindVertexArray(shadowVao);
          gl.enable(gl.POLYGON_OFFSET_FILL);
          gl.polygonOffset(1.6, 2.0);
          gl.drawArrays(gl.TRIANGLES, 0, this.count);
          gl.disable(gl.POLYGON_OFFSET_FILL);
          gl.colorMask(true, true, true, true);
          gl.bindVertexArray(null);
          gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        }

        gl.viewport(0, 0, W, H);
        gl.disable(gl.CULL_FACE);
        gl.disable(gl.BLEND);
        gl.depthMask(true);
        gl.clearDepth(1);
        gl.clear(gl.DEPTH_BUFFER_BIT);

        /* sky */
        gl.disable(gl.DEPTH_TEST);
        gl.depthMask(false);
        gl.useProgram(skyProg);
        gl.uniform3fv(skyU.uZenith, cfg.zenith);
        gl.uniform3fv(skyU.uHorizon, cfg.horizon);
        gl.uniform3fv(skyU.uFog, cfg.fog);
        gl.uniform3fv(skyU.uSunDir, sunDir);
        gl.uniform3fv(skyU.uGlow, cfg.glow);
        gl.uniform3fv(skyU.uFwd, fwd);
        gl.uniform3fv(skyU.uRight, right);
        gl.uniform3fv(skyU.uUp, up);
        gl.uniform1f(skyU.uTanHalf, Math.tan(36 * Math.PI / 360));
        gl.uniform1f(skyU.uAspect, aspect);
        gl.uniform1f(skyU.uCloud, mood.cloud);
        gl.uniform1f(skyU.uTime, performance.now() / 1000);
        gl.uniform1f(skyU.uSunPow, d.mood === "night" ? 0.5 : 1.0);
        gl.bindVertexArray(skyVao);
        gl.drawArrays(gl.TRIANGLES, 0, 3);

        /* scene */
        gl.enable(gl.DEPTH_TEST);
        gl.depthFunc(gl.LEQUAL);
        gl.depthMask(true);
        gl.useProgram(mainProg);
        gl.uniformMatrix4fv(mainU.uVP, false, vp);
        if (lightVP) gl.uniformMatrix4fv(mainU.uLightVP, false, lightVP);
        gl.uniform3fv(mainU.uCamPos, eye);
        gl.uniform3fv(mainU.uSunDir, sunDir);
        gl.uniform3fv(mainU.uSunColor, cfg.sun);
        gl.uniform3fv(mainU.uAmbSky, cfg.ambSky);
        gl.uniform3fv(mainU.uAmbGround, cfg.ambGround);
        gl.uniform3fv(mainU.uFogColor, cfg.fog);
        gl.uniform3fv(mainU.uSkyTop, cfg.zenith);
        gl.uniform3fv(mainU.uSkyHorizon, cfg.horizon);
        gl.uniform1f(mainU.uSunInt, mood.sunInt);
        gl.uniform1f(mainU.uAmbInt, mood.ambInt);
        gl.uniform1f(mainU.uExposure, mood.exposure);
        gl.uniform1f(mainU.uShadowStrength, mood.shadow);
        gl.uniform1f(mainU.uWindowsLit, mood.windowsLit);
        gl.uniform1f(mainU.uHasShadow, shadowOk ? 1 : 0);
        gl.uniform1f(mainU.uShadowTexel, 1 / shadowSize);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, shadowTex);
        gl.uniform1i(mainU.uShadowMap, 0);
        gl.bindVertexArray(mainVao);
        gl.drawArrays(gl.TRIANGLES, 0, this.count);
        gl.bindVertexArray(null);
      }
    };
    return engine;
  };
