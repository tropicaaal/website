precision highp float;

uniform vec2 u_resolution;
uniform float u_time;
uniform float u_scrollVH;
uniform float u_bottomShift;
uniform vec2 u_seed;
uniform float u_loadTime;
uniform float u_nodeColorOffset;
uniform vec2 u_moonPos;
uniform vec3 u_sunDir;
uniform vec3 u_circles[6];
uniform float u_circleStart[6];
uniform vec4 u_lines[2];

//
// MARK: settings
//
const float COLOR_STEPS = 13.0;         // 14 levels (0..13)
const float INV_COLOR_STEPS = 1.0 / 13.0;
const float PRINT_TEXTURE = 0.80;       // print grain strength
const float LIGHT_SCATTER = 0.15;       // light scatter strength

float hash11(float p) {
    p = fract(p * 0.1031);
    p *= p + 33.33;
    p *= p + p;
    return fract(p);
}

float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

vec2 hash22(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.xx + p3.yz) * p3.zy);
}

float valueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f *= f * (3.0 - 2.0 * f);
    float a = hash12(i);
    float b = hash12(i + vec2(1.0, 0.0));
    float c = hash12(i + vec2(0.0, 1.0));
    float d = hash12(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

// 2-octave fbm for warp offsets
float fbm2(vec2 p) {
    float v = 0.62 * valueNoise(p);
    p *= 2.06; v += 0.38 * valueNoise(p);
    return v;
}

// 3-octave fbm for clouds and ridges
float fbm3(vec2 p) {
    float v = 0.52 * valueNoise(p);
    p *= 2.06; v += 0.28 * valueNoise(p);
    p *= 2.06; v += 0.20 * valueNoise(p);
    return v;
}

float warpedFbm(vec2 p) {
    vec2 q = vec2(fbm2(p), fbm2(p + vec2(5.2, 1.3)));
    return fbm3(p + 1.75 * q);
}

float ign(vec2 p) {
    return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}

//
// MARK: starfield
//
vec3 starLayer(vec2 uv, float scale, float density, float seed, float maxSize) {
    vec2 suv = uv * scale;
    vec2 gv = fract(suv) - 0.5;
    vec2 id = floor(suv);

    vec2 rnd = hash22(id + seed + u_seed);
    if (rnd.x > density) return vec3(0.0);

    vec2 pos = (rnd - 0.5) * 0.72;
    float d = length(gv - pos);

    float sizeRnd = hash12(id + seed * 1.7 + u_seed.yx);
    float size = mix(0.007, maxSize, pow(sizeRnd, 3.8));
    if (d > size * 2.5) return vec3(0.0);

    float twinkle = 0.88 + 0.12 * sin(u_time * (0.7 + rnd.y * 1.4) + rnd.x * 6.2831);
    float appearDelay = hash12(id + seed * 2.3 + u_seed * 0.7) * 1.1;
    float appear = smoothstep(appearDelay, appearDelay + 0.65, u_loadTime);
    float star = (smoothstep(size, size * 0.15, d) + smoothstep(size * 2.5, 0.0, d) * 0.16) * appear;

    float tint = hash12(id + seed * 3.1 + u_seed * 1.37);
    vec3 starCol = vec3(0.86, 0.86, 0.84);
    if (tint < 0.22) starCol = vec3(0.58, 0.70, 0.92);
    else if (tint < 0.35) starCol = vec3(0.74, 0.62, 0.82);
    else if (tint > 0.78) starCol = vec3(0.92, 0.84, 0.64);

    return star * starCol * twinkle * mix(0.30, 0.95, rnd.y);
}

//
// MARK: astrolabe nodes
//
vec3 nodePalette(float idx) {
    int i = int(mod(idx, 7.0));
    if (i == 0) return vec3(0.68, 0.32, 0.20);
    if (i == 1) return vec3(0.66, 0.64, 0.44);
    if (i == 2) return vec3(0.24, 0.40, 0.60);
    if (i == 3) return vec3(0.64, 0.26, 0.38);
    if (i == 4) return vec3(0.28, 0.54, 0.50);
    if (i == 5) return vec3(0.48, 0.28, 0.50);
    return vec3(0.70, 0.68, 0.58);
}

void drawNode(vec2 uv, vec2 pt, float colorIdx, float px, float fade, float reveal, inout vec3 col) {
    if (reveal <= 0.001) return;
    vec2 diff = abs(uv - pt);
    if (diff.x > 0.015 || diff.y > 0.015) return;
    float d = length(diff);
    float scale = mix(0.30, 1.0, smoothstep(0.0, 0.75, reveal)) + sin(reveal * 3.14159) * 0.14;
    float radius = 0.0042 * scale;
    float dotMask = smoothstep(radius + px * 0.85, radius - px * 0.85, d);
    float popFlash = sin(reveal * 3.14159) * (1.0 - step(0.999, reveal)) * 0.18;
    float glow = smoothstep(radius * 2.6, 0.0, d) * (0.09 + popFlash);
    vec3 nCol = nodePalette(colorIdx + u_nodeColorOffset);
    col = mix(col, nCol, dotMask * 0.72 * fade * reveal);
    col += nCol * glow * fade * reveal;
}

float easeOutCubic(float t) {
    t = clamp(t, 0.0, 1.0);
    float inv = 1.0 - t;
    return 1.0 - inv * inv * inv;
}

float circleNodeBloom(vec2 pt, vec3 circ, float startAng, float prog, float rawProg) {
    if (prog <= 0.0) return 0.0;
    vec2 dp = pt - circ.xy;
    float ang = fract((atan(dp.y, dp.x) - startAng) * 0.15915494);
    float reach = prog + max(0.0, rawProg - 1.0);
    return smoothstep(0.0, 0.12, reach - ang);
}

float lineSpanParam(vec2 pt, vec4 ln) {
    vec2 p0 = ln.xy;
    vec2 dir = ln.zw;
    float halfW = 0.5 * u_resolution.x / u_resolution.y;
    float dxSafe = max(abs(dir.x), 0.001) * ((dir.x >= 0.0) ? 1.0 : -1.0);
    float sLeft  = (-halfW - p0.x) / dxSafe;
    float sRight = ( halfW - p0.x) / dxSafe;
    float sStart = min(sLeft, sRight) - 0.04;
    float sEnd   = max(sLeft, sRight) + 0.04;
    float s = dot(pt - p0, dir);
    return (s - sStart) / max(sEnd - sStart, 0.001);
}

float lineNodeBloom(vec2 pt, vec4 ln, float prog, float rawProg) {
    if (prog <= 0.0) return 0.0;
    float sn = lineSpanParam(pt, ln);
    float reach = prog + max(0.0, rawProg - 1.0);
    return smoothstep(0.0, 0.12, reach - sn);
}

//
// MARK: primitives
//
float sdSegment(vec2 p, vec2 a, vec2 b) {
    vec2 pa = p - a, ba = b - a;
    float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    return length(pa - ba * h);
}

float sdBox(vec2 p, vec2 b) {
    vec2 d = abs(p) - b;
    return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

//
// MARK: horizon ridges
//
float ridged1D(float x, float ySeed) {
    float n = valueNoise(vec2(x, ySeed));
    return 1.0 - abs(n * 2.0 - 1.0);
}

float farRidgeHeight(float x) {
    float s = u_seed.x * 0.13;
    float h = -1.39;
    h += exp(-pow((x + 0.58) * 1.55, 2.0)) * 0.145;
    h += exp(-pow((x - 0.52) * 1.40, 2.0)) * 0.088;
    h += exp(-pow((x - 0.04) * 2.20, 2.0)) * 0.052;
    // ridged noise for distant peaks
    h += (ridged1D(x * 2.8 + 4.1 + s, 2.3) - 0.5) * 0.055;
    h += (ridged1D(x * 6.4 - 1.7 + s * 1.3, 5.1) - 0.5) * 0.024;
    h += (valueNoise(vec2(x * 15.0 + s, 8.7)) - 0.5) * 0.010;
    return h;
}

float midRidgeHeight(float x) {
    float s = u_seed.x * 0.09 + u_seed.y * 0.07;
    float h = -1.425;
    h += exp(-pow((x + 0.22) * 1.75, 2.0)) * 0.072;
    h += exp(-pow((x - 0.72) * 1.45, 2.0)) * 0.092;
    h += exp(-pow((x + 0.82) * 1.80, 2.0)) * 0.068;
    h += (ridged1D(x * 3.6 + 2.3 + s, 4.2) - 0.5) * 0.036;
    h += (valueNoise(vec2(x * 9.5 + s, 3.4)) - 0.5) * 0.018;
    h += (valueNoise(vec2(x * 22.0 + s, 6.9)) - 0.5) * 0.008;
    return h;
}

float terrainHeight(float x) {
    float s = u_seed.y * 0.11;
    float h = -1.45;
    h += exp(-pow((x - 0.68) * 1.55, 2.0)) * 0.118;
    h += exp(-pow((x + 0.72) * 1.85, 2.0)) * 0.088;
    h += exp(-pow((x - 0.12) * 2.65, 2.0)) * 0.045;
    h += sin(x * 2.4 - 0.7) * 0.013;
    h += (ridged1D(x * 4.4 + s, 1.5) - 0.5) * 0.024;
    h += (valueNoise(vec2(x * 11.5 + s, 3.8)) - 0.5) * 0.014;
    h += (valueNoise(vec2(x * 28.0 + s, 9.2)) - 0.5) * 0.006;
    return h;
}

// clustered conifer treeline along a ridge
float treeLineMask(vec2 p, float baseH, float scale, float minH, float maxH, float seed, float px, bool clearStructures) {
    if (p.y > baseH + maxH + px * 2.0 || p.y < baseH - 0.008) return 0.0;
    float mask = 0.0;
    float gx = p.x * scale + seed * 3.17;
    float cell = floor(gx);

    for (int ox = -1; ox <= 1; ox++) {
        float cid = cell + float(ox);
        float cx = (cid + 0.5 - seed * 3.17) / scale;
        float r1 = hash11(cid * 17.31 + seed * 5.7);
        float r2 = hash11(cid * 41.13 + seed * 9.2);
        float r3 = hash11(cid * 73.97 + seed * 2.3);

        // group trees into groves with clearings
        float grove = smoothstep(0.30, 0.72, valueNoise(vec2(cx * 6.5 + seed, 1.9)));
        if (r1 > mix(0.28, 0.88, grove)) continue;

        // leave room around the equipment shacks
        if (clearStructures) {
            float dShack1 = abs(cx - 0.23);
            float dShack2 = abs(cx + 0.49);
            if (dShack1 < 0.036 || dShack2 < 0.030) continue;
        }

        float tx = cx + (r2 - 0.5) * (0.65 / scale);
        float th = mix(minH, maxH, r3 * r3 * 0.65 + r2 * 0.35);
        float tw = th * mix(0.24, 0.36, r1);
        float treeBase = terrainHeight(tx) - 0.003;
        if (clearStructures == false) treeBase = midRidgeHeight(tx) - 0.002;

        float dy = p.y - treeBase;
        if (dy < -0.002 || dy > th + px * 1.5) continue;

        float t = clamp(dy / th, 0.0, 1.0);
        // tiered pine silhouette
        float tiers = 0.72 + 0.28 * sin(t * 22.0 + r1 * 6.2831);
        float ragged = 0.80 + 0.40 * valueNoise(vec2(dy * 260.0 + cid, r2 * 19.0));
        float halfW = tw * pow(max(0.0, 1.0 - t), 0.78) * tiers * ragged;
        float dx = abs(p.x - tx);
        float tree = 1.0 - smoothstep(halfW - px * 0.55, halfW + px * 0.95, dx);
        mask = max(mask, tree);
    }
    return mask;
}

//
// MARK: moon
//
// returns vec2(albedo, height) for shading and terminator bump
vec2 lunarSurface(vec2 p) {
    // slight limb foreshortening
    vec2 mp = p * 1.15;

    // warp noise for maria edges
    float w1 = fbm3(mp * 2.1 + vec2(1.7, 3.2));
    float w2 = fbm3(mp * 2.3 + vec2(-2.9, 1.4));
    vec2 wp = mp + (vec2(w1, w2) - 0.5) * 0.28;

    // dark basalt maria basins
    float maria = 0.0;
    maria += exp(-dot((wp - vec2(-0.34,  0.14)) * vec2(1.7, 1.3), (wp - vec2(-0.34,  0.14)) * vec2(1.7, 1.3)) * 5.2) * 0.95;
    maria += exp(-dot((wp - vec2(-0.08,  0.34)) * vec2(1.6, 1.8), (wp - vec2(-0.08,  0.34)) * vec2(1.6, 1.8)) * 6.5) * 0.85;
    maria += exp(-dot((wp - vec2( 0.26,  0.18)) * vec2(1.5, 1.5), (wp - vec2( 0.26,  0.18)) * vec2(1.5, 1.5)) * 7.0) * 0.80;
    maria += exp(-dot((wp - vec2( 0.16, -0.06)) * vec2(1.8, 1.7), (wp - vec2( 0.16, -0.06)) * vec2(1.8, 1.7)) * 8.5) * 0.72;
    maria += exp(-dot((wp - vec2(-0.42, -0.18)) * vec2(1.9, 1.4), (wp - vec2(-0.42, -0.18)) * vec2(1.9, 1.4)) * 7.5) * 0.65;
    maria += exp(-dot((wp - vec2( 0.48,  0.04)) * vec2(2.2, 1.8), (wp - vec2( 0.48,  0.04)) * vec2(2.2, 1.8)) * 9.0) * 0.55;
    maria = smoothstep(0.28, 0.78, maria * (0.72 + 0.55 * w1));

    // highland and regolith detail
    float detail = fbm3(mp * 7.5 + vec2(4.1, -2.3));
    float fine = valueNoise(mp * 22.0 + vec2(1.3, 5.7));

    // craters at two scales
    float craterH = 0.0;
    float ejecta = 0.0;
    for (int layer = 0; layer < 2; layer++) {
        float scale = (layer == 0) ? 5.2 : 11.5;
        float seed = (layer == 0) ? 13.7 : 41.3;
        vec2 gp = mp * scale + vec2(seed, seed * 0.37);
        vec2 id = floor(gp);
        vec2 gv = fract(gp) - 0.5;

        for (int y = -1; y <= 1; y++) {
            for (int x = -1; x <= 1; x++) {
                vec2 offs = vec2(float(x), float(y));
                vec2 cid = id + offs;
                vec2 rnd = hash22(cid + seed);
                if (rnd.x > 0.55) continue;

                vec2 cp = offs + (rnd - 0.5) * 0.62;
                float d = length(gv - cp);
                float cr = mix(0.14, 0.36, rnd.y * rnd.y);
                float nd = d / cr;
                if (nd > 1.75) continue;

                // bowl, raised rim, and faint ejecta
                float bowl = -smoothstep(1.0, 0.15, nd) * 0.55;
                float rim = exp(-pow((nd - 1.0) * 4.5, 2.0)) * 0.42;
                float halo = exp(-pow((nd - 1.05) * 2.2, 2.0)) * step(1.0, nd) * 0.12;
                craterH += (bowl + rim) * ((layer == 0) ? 0.55 : 0.32);
                ejecta += halo * (1.0 - maria * 0.55) * ((layer == 0) ? 0.45 : 0.25);
            }
        }
    }

    // faint rayed crater (tycho-like)
    float tychoD = length(mp - vec2(-0.18, -0.58));
    float tychoAngle = atan(mp.y + 0.58, mp.x + 0.18);
    float r1 = sin(tychoAngle * 9.0 + 1.2) * 0.5 + 0.5;
    float r2 = sin(tychoAngle * 17.0 - 0.7) * 0.5 + 0.5;
    float rays = (r1 * r1 * r1 * r1) + (r2 * r2 * r2 * r2 * r2) * 0.6;
    float tychoGlow = exp(-tychoD * 3.8) * (0.35 + 0.45 * rays) * (1.0 - maria * 0.4);
    ejecta += tychoGlow * 0.35;

    // height: lower in maria, higher in highlands
    float height = (1.0 - maria) * 0.45 + detail * 0.30 + fine * 0.10 + craterH;
    // albedo: darker maria, brighter highlands
    float albedo = mix(0.84, 0.34, maria) + (detail - 0.5) * 0.22 + (fine - 0.5) * 0.08 + ejecta;
    albedo = clamp(albedo, 0.18, 1.05);

    return vec2(albedo, height);
}

vec4 renderMoon(vec2 wuv, vec2 moonPos, float moonR, float px) {
    vec2 m = (wuv - moonPos) / moonR;
    float dist = length(m);
    float edgeAA = max(px / moonR, 0.004);
    float disc = 1.0 - smoothstep(1.0 - edgeAA * 1.15, 1.0 + edgeAA * 0.65, dist);
    if (disc < 0.001) return vec4(0.0);

    float r2 = dot(m, m);
    float z = sqrt(max(0.0, 1.0 - r2));
    vec3 n = normalize(vec3(m.x, m.y, z));

    vec3 sunDir = normalize(u_sunDir); // bottom-left crescent
    vec3 viewDir = vec3(0.0, 0.0, 1.0);

    // finite-difference bump normal for terminator relief
    vec2 surf = lunarSurface(m);
    float albedo = surf.x;
    float hC = surf.y;
    float eps = 0.018;
    float hX = lunarSurface(m + vec2(eps, 0.0)).y;
    float hY = lunarSurface(m + vec2(0.0, eps)).y;
    vec3 bumpN = normalize(n + vec3((hC - hX) * 2.4, (hC - hY) * 2.4, 0.0));

    float ndotlRaw = dot(n, sunDir);
    float ndotl = max(dot(bumpN, sunDir), 0.0);
    float ndotv = max(dot(n, viewDir), 0.0);

    // soft terminator with bump relief
    float macroLit = smoothstep(-0.04, 0.14, ndotlRaw);
    // lommel-seeliger regolith shading
    float lommel = ndotl / (ndotl + ndotv * 0.36 + 0.11);
    float sunLit = mix(lommel * 1.35, macroLit, 0.18) * smoothstep(-0.07, 0.06, ndotlRaw);

    // warm highlands, cooler maria
    vec3 mariaCol = vec3(0.56, 0.60, 0.68);
    vec3 highlandCol = vec3(0.95, 0.94, 0.90);
    vec3 surfCol = mix(mariaCol, highlandCol, smoothstep(0.32, 0.85, albedo)) * mix(0.45, 1.12, albedo);

    // subtle sunlit limb glow
    float oneMinusV = max(0.0, 1.0 - ndotv);
    float rimGlow = (oneMinusV * oneMinusV) * smoothstep(-0.02, 0.28, ndotlRaw) * 0.22;

    // cool earthshine on the dark side
    float earthshineMask = 1.0 - smoothstep(-0.02, 0.22, ndotlRaw);
    float limbFade = smoothstep(0.0, 0.45, z);
    vec3 earthshineCol = vec3(0.11, 0.15, 0.23) * mix(0.42, 1.05, albedo) * (0.68 + 0.32 * limbFade);

    vec3 litCol = surfCol * (sunLit * 1.12 + rimGlow);
    vec3 moonCol = litCol + earthshineCol * earthshineMask;

    return vec4(moonCol, disc);
}

//
// MARK: radio tower
//
vec2 distantTower(vec2 p, float baseX, float baseY, float h, float baseW, float topW, float seed, float px) {
    vec2 lp = p - vec2(baseX, baseY);
    float guyMask = 0.0;

    if (lp.y > -0.02 && lp.y < h * 0.90 && abs(lp.x) < h * 0.95) {
        float g1 = sdSegment(lp, vec2(-mix(baseW, topW, 0.82), h * 0.82), vec2(-h * 0.55, -0.02));
        float g2 = sdSegment(lp, vec2( mix(baseW, topW, 0.82), h * 0.82), vec2( h * 0.55, -0.02));
        float dg = min(g1, g2);
        if (dg < px * 0.75) {
            float wireBreak = 0.40 + 0.60 * valueNoise(lp * 140.0 + seed);
            guyMask = (1.0 - smoothstep(0.0, px * 0.72, dg)) * 0.30 * wireBreak;
        }
    }

    if (lp.y < -0.02 || lp.y > h + 0.055 || abs(lp.x) > baseW * 2.6) {
        return vec2(0.0, guyMask);
    }

    float t = clamp(lp.y / h, 0.0, 1.0);
    float halfW = mix(baseW, topW, pow(t, 0.80));

    float dLegL = sdSegment(lp, vec2(-baseW, -0.01), vec2(-topW, h));
    float dLegR = sdSegment(lp, vec2( baseW, -0.01), vec2( topW, h));
    float dCore = sdSegment(lp, vec2(0.0, -0.01), vec2(0.0, h * 0.96));
    float d = min(min(dLegL, dLegR), dCore + px * 0.25);
    d = min(d, sdSegment(lp, vec2(0.0, h), vec2(0.0, h + 0.036)));

    if (lp.y >= 0.0 && lp.y <= h && abs(lp.x) <= halfW + px * 1.4) {
        float segs = 11.0;
        float fy = fract(pow(t, 0.88) * segs);
        float nx = lp.x / max(halfW, 0.0004);
        float diag1 = abs(nx - (fy * 2.0 - 1.0)) * halfW * 0.74;
        float diag2 = abs(nx + (fy * 2.0 - 1.0)) * halfW * 0.74;
        float horiz = abs(fy - 0.5) * (h / segs) * 0.96;
        d = min(d, min(min(diag1, diag2), horiz) + px * 0.25);
    }

    float platY = h * 0.60;
    float platW = mix(baseW, topW, 0.60) * 1.85;
    d = min(d, sdBox(lp - vec2(0.0, platY), vec2(platW, 0.0014)));

    float structMask = 0.0;
    if (d < px * 3.0) {
        float erode = (valueNoise(lp * 150.0 + seed * 7.3) - 0.5) * px * (0.75 + PRINT_TEXTURE * 0.8);
        structMask = 1.0 - smoothstep(px * 0.30, px * 1.15, d + erode);
    }
    return vec2(structMask, guyMask);
}

//
// MARK: collision beacon
//
vec3 collisionLight(vec2 p, vec2 pos, float pulse, float intensity, float flareScale, float cloudDensity, float mistPatch, vec2 worldPix, float seed) {
    vec2 d = p - pos;
    float maxR = 0.28 * max(flareScale, 0.55);
    if (abs(d.x) > maxR || abs(d.y) > maxR) return vec3(0.0);

    float dist = length(d);
    if (dist > maxR) return vec3(0.0);
    float radialFade = smoothstep(maxR, maxR * 0.18, dist);

    float core = exp(-dist * 340.0) * 1.45;

    float warpedDist = dist * (0.82 + 0.38 * mistPatch);
    float smoothInner = exp(-warpedDist * 62.0) * 0.55;
    float scatterMask = smoothstep(0.22, 0.82, cloudDensity * 0.65 + mistPatch * 0.55);
    float smoothHaze  = exp(-warpedDist * 14.5) * 0.28 * scatterMask * radialFade;

    vec2 scatterCell = floor(worldPix * 0.65);
    float rnd1 = hash12(scatterCell + vec2(seed * 31.7, 19.3));
    float rnd2 = hash12(scatterCell + vec2(73.1, seed * 47.9));
    float rndCol = hash12(scatterCell + vec2(11.3, 89.7));

    float invFlare = 1.0 / max(flareScale, 0.5);
    float prob = exp(-warpedDist * (26.0 * invFlare)) * (0.65 + 0.45 * pulse) * intensity * radialFade;
    float outerProb = exp(-warpedDist * (12.0 * invFlare)) * 0.14 * intensity * (0.6 + 0.4 * pulse) * radialFade * radialFade;

    float speckHit = min(step(rnd1, prob) + step(rnd2, outerProb) * 0.55, 1.0);

    float coreProx = exp(-dist * 48.0);
    vec3 speckCol = mix(vec3(0.95, 0.18, 0.18), vec3(1.0, 0.86, 0.74), coreProx * 0.85);
    if (rndCol < 0.25) speckCol = mix(speckCol, vec3(0.98, 0.58, 0.34), 0.55);
    else if (rndCol > 0.78) speckCol = mix(speckCol, vec3(1.0, 0.94, 0.90), 0.65);

    float speckBright = mix(0.45, 1.15, rndCol) * radialFade * (0.25 + 0.75 * exp(-dist * 16.0));
    vec3 scatterLight = speckCol * speckHit * speckBright;

    float horizFlare = exp(-abs(d.y) * 320.0) * exp(-abs(d.x) * (24.0 / flareScale));
    float vertFlare  = exp(-abs(d.x) * 320.0) * exp(-abs(d.y) * (24.0 / flareScale));
    float rawFlare = (horizFlare + vertFlare) * 0.42 * flareScale * radialFade;
    float dissolvedFlare = mix(rawFlare, step(rnd2 * 0.65, rawFlare) * 0.75 * radialFade, LIGHT_SCATTER * 0.75);

    vec3 coreCol = vec3(1.0, 0.86, 0.80);
    vec3 redCol  = vec3(0.96, 0.14, 0.18);
    vec3 hazeCol = vec3(0.66, 0.08, 0.14);

    vec3 smoothPart = (redCol * smoothInner + hazeCol * smoothHaze) * (1.0 - LIGHT_SCATTER * 0.78);
    return (coreCol * core + smoothPart + redCol * dissolvedFlare) * pulse * intensity + scatterLight * LIGHT_SCATTER;
}

void main() {
    vec2 pixCoord = floor(gl_FragCoord.xy);
    vec2 uv = (pixCoord - 0.5 * u_resolution) / u_resolution.y;
    float px = 1.0 / u_resolution.y;

    // 1:1 scroll-locked coordinates
    float camY = -u_scrollVH;
    vec2 wuv = vec2(uv.x, uv.y + camY);
    vec2 wuvLow = vec2(wuv.x, wuv.y + u_bottomShift);
    vec2 scrollPix = pixCoord + vec2(0.0, floor(camY * u_resolution.y));

    //
    // MARK: sky gradient
    //
    float lowerSkyMask = smoothstep(-0.45, -1.05, wuvLow.y);

    vec3 zenithCol = vec3(0.040, 0.039, 0.052);
    vec3 midSkyCol = vec3(0.068, 0.092, 0.175);
    vec3 duskCol   = vec3(0.145, 0.105, 0.155);

    vec3 col = mix(zenithCol, midSkyCol, smoothstep(-0.10, -1.05, wuvLow.y));
    float duskBand = exp(-pow((wuvLow.y + 1.38) * 3.1, 2.0));
    col = mix(col, duskCol, duskBand * 0.65);

    float cloudDensity = 0.0;
    float lowCloudMask = 0.0;
    float cirrusMask = 0.0;
    float moonOcc = 0.0;

    if (lowerSkyMask > 0.001) {
        vec2 domePos = vec2(-0.62, -1.46);
        float domeDist = length((wuvLow - domePos) * vec2(0.85, 2.4));
        col += vec3(0.55, 0.28, 0.22) * (exp(-domeDist * 3.2) * 0.22 * lowerSkyMask);

        vec2 moonPos = u_moonPos;
        float moonR = 0.036;
        float moonDist = length(wuvLow - moonPos);
        vec4 moonData = vec4(0.0);
        if (moonDist < moonR * 1.08) {
            moonData = renderMoon(wuvLow, moonPos, moonR, px);
            moonOcc = moonData.a;
        }
        // inner glow biased to sunlit limb, corona, and 22° halo
        vec2 toSunSide = normalize(u_sunDir.xy);
        float crescentBias = 0.72 + 0.42 * max(0.0, dot(normalize(wuvLow - moonPos + 1e-5), toSunSide));
        float innerGlow   = exp(-max(0.0, moonDist - moonR * 0.90) * 34.0) * 0.34 * crescentBias;
        float lunarCorona = exp(-moonDist * 8.8) * 0.24 + exp(-moonDist * 3.0) * 0.11;
        float lunarRing   = exp(-pow((moonDist - 0.135) * 26.0, 2.0)) * 0.065;

        vec2 cloudSeedShift = u_seed * 0.037;
        float highClouds = warpedFbm(wuvLow * vec2(1.4, 4.2) + vec2(2.3, 1.1) + cloudSeedShift);
        cirrusMask = smoothstep(0.42, 0.78, highClouds) * lowerSkyMask;

        vec2 lowCloudUV = wuvLow * vec2(2.6, 5.2) - vec2(4.1, 2.6) + cloudSeedShift * 0.8;
        float lowNoise = warpedFbm(lowCloudUV);
        float lowDetail = fbm3(wuvLow * vec2(7.0, 11.0) + vec2(1.2, 6.4));
        cloudDensity = lowNoise * 0.70 + lowDetail * 0.30;
        lowCloudMask = smoothstep(0.44, 0.74, cloudDensity) * smoothstep(-0.55, -1.15, wuvLow.y);

        float cloudOcclusion = clamp(lowCloudMask * 0.78 + cirrusMask * 0.32, 0.0, 0.88);
        // composite moon behind foreground clouds
        float moonVis = moonData.a * (1.0 - cloudOcclusion * 0.72) * lowerSkyMask;
        col = mix(col, moonData.rgb, moonVis);

        float moonProx = exp(-moonDist * 2.5);
        float silverLining = 0.0;
        if (lowCloudMask > 0.001) {
            vec2 toMoon = normalize(moonPos - wuvLow);
            float cloudEdgeSample = fbm3(lowCloudUV + toMoon * 0.09);
            silverLining = clamp(lowNoise - cloudEdgeSample, 0.0, 1.0) * 3.8;
        }

        // stippled moonlight scatter
        float moonMaxR = 0.24;
        vec3 moonScatter = vec3(0.0);
        if (moonDist < moonMaxR) {
            float edgeDist = max(0.0, moonDist - moonR * 0.88);
            float radialFade = smoothstep(moonMaxR, moonR * 0.90, moonDist);
            float mistW = 0.82 + 0.38 * cloudDensity;
            float warpedMoonD = edgeDist * mistW;

            vec2 mScatterCell = floor(scrollPix * 0.65);
            float mRnd1 = hash12(mScatterCell + vec2(197.3, 41.9));
            float mRnd2 = hash12(mScatterCell + vec2(83.7, 251.1));
            float mRndCol = hash12(mScatterCell + vec2(37.1, 149.3));

            float prob = exp(-warpedMoonD * 28.0) * 0.78 * crescentBias * radialFade;
            float outerProb = exp(-warpedMoonD * 11.5) * 0.16 * (0.65 + 0.55 * cloudDensity) * radialFade * radialFade;
            float speckHit = min(step(mRnd1, prob) + step(mRnd2, outerProb) * 0.55, 1.0);

            float prox = exp(-edgeDist * 42.0);
            vec3 speckCol = mix(vec3(0.38, 0.50, 0.74), vec3(0.88, 0.92, 0.98), prox * 0.80);
            if (mRndCol < 0.25) speckCol = mix(speckCol, vec3(0.46, 0.56, 0.80), 0.55);
            else if (mRndCol > 0.78) speckCol = mix(speckCol, vec3(0.95, 0.94, 0.90), 0.65);

            float speckBright = mix(0.42, 1.08, mRndCol) * radialFade * (0.28 + 0.72 * exp(-edgeDist * 14.0));
            moonScatter = speckCol * speckHit * speckBright * (1.0 - moonData.a * 0.88) * LIGHT_SCATTER;
        }

        float smoothScale = (1.0 - LIGHT_SCATTER * 0.78);
        col += vec3(0.70, 0.78, 0.90) * innerGlow * (1.0 - moonData.a * 0.85) * (1.0 - cloudOcclusion * 0.45) * smoothScale * lowerSkyMask;
        col += vec3(0.32, 0.44, 0.68) * (lunarCorona + lunarRing) * (0.65 + 0.45 * cloudDensity) * smoothScale * lowerSkyMask;
        col += moonScatter * lowerSkyMask;

        vec3 cirrusCol = mix(vec3(0.14, 0.16, 0.25), vec3(0.28, 0.34, 0.46), moonProx * 0.75);
        col = mix(col, cirrusCol, cirrusMask * 0.42);

        vec3 darkCloudCol = vec3(0.038, 0.042, 0.068);
        vec3 rimCol = vec3(0.36, 0.46, 0.64) * silverLining * (0.25 + 0.95 * moonProx);
        vec3 underGlow = vec3(0.24, 0.12, 0.16) * duskBand * (1.0 - lowCloudMask * 0.5) * 0.45;
        col = mix(col, darkCloudCol + rimCol + underGlow, lowCloudMask * 0.68);
    }

    //
    // MARK: starfield
    //
    float starBaseFade = smoothstep(-1.42, -0.35, wuvLow.y);
    float starCloudBreak = 1.0 - clamp(lowCloudMask * 0.88 + cirrusMask * 0.45, 0.0, 0.96);
    float starVis = starBaseFade * mix(1.0, starCloudBreak, lowerSkyMask) * (1.0 - moonOcc);
    if (starVis > 0.04) {
        vec3 stars = starLayer(wuv, 16.0, 0.52, 11.3, 0.042) * 0.90
                   + starLayer(wuv, 34.0, 0.65, 27.7, 0.032) * 0.65
                   + starLayer(wuv, 68.0, 0.72, 53.1, 0.026) * 0.42;
        col += stars * starVis;
    }

    //
    // MARK: astrolabe
    //
    float astrolabeFade = smoothstep(-0.92, -0.20, wuv.y) * smoothstep(-0.92, -0.38, wuvLow.y);
    if (astrolabeFade > 0.001) {
        float t = u_time * 0.02;
        const int NUM_CIRCLES = 6;
        vec3 circles[NUM_CIRCLES];
        float cStart[NUM_CIRCLES];
        float cProg[NUM_CIRCLES];
        float cRaw[NUM_CIRCLES];

        for (int i = 0; i < NUM_CIRCLES; i++) {
            circles[i] = u_circles[i];
            cStart[i] = u_circleStart[i];
            float delay = 0.12 + float(i) * 0.18;
            float dur = 1.25 + float(i) * 0.08;
            float raw = (u_loadTime - delay) / dur;
            cRaw[i] = max(0.0, raw);
            cProg[i] = easeOutCubic(raw);
        }
        // gentle drift on the first two rings
        circles[0].x += sin(t) * 0.015;
        circles[1].y += cos(t) * 0.015;

        const int NUM_LINES = 2;
        vec4 lines[NUM_LINES];
        float lProg[NUM_LINES];
        float lRaw[NUM_LINES];
        for (int i = 0; i < NUM_LINES; i++) {
            lines[i] = u_lines[i];
            float delay = 0.50 + float(i) * 0.28;
            float dur = 1.15;
            float raw = (u_loadTime - delay) / dur;
            lRaw[i] = max(0.0, raw);
            lProg[i] = easeOutCubic(raw);
        }

        vec3 lineCol = vec3(0.38, 0.42, 0.50);
        vec3 sparkCol = vec3(0.66, 0.72, 0.82);
        float lineAlpha = 0.25 * astrolabeFade;
        float lineEdge = px * 0.95;

        for (int i = 0; i < NUM_CIRCLES; i++) {
            float p = cProg[i];
            if (p <= 0.0) continue;
            vec2 dp = wuv - circles[i].xy;
            float d = abs(length(dp) - circles[i].z);
            if (d < px * 3.6) {
                float ang = fract((atan(dp.y, dp.x) - cStart[i]) * 0.15915494);
                float arcMask = (p >= 0.999) ? 1.0 : smoothstep(0.010, -0.003, ang - p);
                if (d < lineEdge) {
                    col = mix(col, lineCol, (1.0 - smoothstep(0.0, lineEdge, d)) * lineAlpha * arcMask);
                }
                // leading-edge glow while tracing
                if (p < 0.999) {
                    float tipFade = 1.0 - smoothstep(0.87, 1.0, p);
                    float tip = exp(-abs(ang - p) * 70.0) * step(ang, p + 0.012) * tipFade;
                    float tipGlow = (1.0 - smoothstep(0.0, px * 3.1, d)) * tip * 0.34 * astrolabeFade;
                    col += sparkCol * tipGlow;
                }
            }
        }

        for (int i = 0; i < NUM_LINES; i++) {
            float p = lProg[i];
            if (p <= 0.0) continue;
            vec2 p0 = lines[i].xy;
            vec2 dir = lines[i].zw;
            float d = abs(dot(wuv - p0, vec2(-dir.y, dir.x)));
            if (d < px * 3.6) {
                float sn = lineSpanParam(wuv, lines[i]);
                float segMask = (p >= 0.999) ? 1.0 : smoothstep(0.010, -0.003, sn - p);
                if (d < lineEdge) {
                    col = mix(col, lineCol, (1.0 - smoothstep(0.0, lineEdge, d)) * lineAlpha * segMask);
                }
                if (p < 0.999) {
                    float tipFade = 1.0 - smoothstep(0.87, 1.0, p);
                    float tip = exp(-abs(sn - p) * 66.0) * step(sn, p + 0.012) * tipFade;
                    float tipGlow = (1.0 - smoothstep(0.0, px * 3.1, d)) * tip * 0.34 * astrolabeFade;
                    col += sparkCol * tipGlow;
                }
            }
        }

        // nodes drawn via gl.points pass in SkyCanvas.astro
    }

    //
    // MARK: horizon scene
    //
    if (wuvLow.y < -0.78) {
        float ridgeMistNoise = fbm3(vec2(wuvLow.x * 3.2 + u_seed.x * 0.04, wuvLow.y * 7.5));

        // far mountain ridge
        if (wuvLow.y < -1.14) {
            float fH = farRidgeHeight(wuvLow.x);
            float farMask = 1.0 - smoothstep(fH - px * 1.4, fH + px * 1.4, wuvLow.y);
            if (farMask > 0.001) {
                vec3 farRidgeCol = mix(vec3(0.034, 0.036, 0.056), vec3(0.054, 0.056, 0.084), smoothstep(-1.46, -1.20, wuvLow.y));
                col = mix(col, farRidgeCol, farMask * 0.88);
            }
            // mist band in front of far ridge
            float farMist = exp(-pow((wuvLow.y + 1.33) * 10.5, 2.0)) * (0.35 + 0.65 * ridgeMistNoise);
            col = mix(col, vec3(0.092, 0.098, 0.145), farMist * 0.24 * lowerSkyMask);
        }

        // mid ridge with distant treeline
        if (wuvLow.y < -1.22) {
            float mH = midRidgeHeight(wuvLow.x);
            float midMask = 1.0 - smoothstep(mH - px * 1.2, mH + px * 1.2, wuvLow.y);
            float midTrees = treeLineMask(wuvLow, mH, 165.0, 0.006, 0.017, 17.3 + u_seed.x * 0.05, px, false);
            midMask = max(midMask, midTrees);
            if (midMask > 0.001) {
                vec3 midRidgeCol = mix(vec3(0.022, 0.023, 0.034), vec3(0.032, 0.034, 0.050), smoothstep(-1.48, -1.28, wuvLow.y));
                col = mix(col, midRidgeCol, midMask * 0.94);
            }
            // mist band between mid and foreground ridges
            float midMist = exp(-pow((wuvLow.y + 1.39) * 13.0, 2.0)) * (0.40 + 0.60 * ridgeMistNoise);
            col = mix(col, vec3(0.068, 0.074, 0.112), midMist * 0.20 * lowerSkyMask);
        }

        vec3 lightAccum = vec3(0.0);
        float towerAlpha = 0.0;
        float guyAlpha = 0.0;
        vec3 steelRedSpill = vec3(0.0);
        float mistPatch = fbm3(wuvLow * 14.0 + vec2(3.7, 1.9));

        for (int i = 0; i < 6; i++) {
            float tx = 0.0;
            float th = 0.22;
            float bw = 0.013;
            float tw = 0.002;
            float phase = 0.0;
            float flare = 0.70;
            float seed = float(i) + 1.0;

            if (i == 0) { tx = -0.74; th = 0.18; bw = 0.010; tw = 0.0016; phase = 0.0; flare = 0.60; }
            if (i == 1) { tx = -0.44; th = 0.25; bw = 0.014; tw = 0.0021; phase = 1.7; flare = 0.85; }
            if (i == 2) { tx = -0.14; th = 0.16; bw = 0.009; tw = 0.0015; phase = 3.1; flare = 0.55; }
            if (i == 3) { tx =  0.18; th = 0.29; bw = 0.016; tw = 0.0023; phase = 0.9; flare = 0.95; }
            if (i == 4) { tx =  0.46; th = 0.21; bw = 0.012; tw = 0.0019; phase = 4.2; flare = 0.75; }
            if (i == 5) { tx =  0.76; th = 0.17; bw = 0.010; tw = 0.0016; phase = 2.5; flare = 0.60; }

            if (abs(wuvLow.x - tx) > 0.30) continue;

            float ty = terrainHeight(tx) - 0.012;
            vec2 tm = distantTower(wuvLow, tx, ty, th, bw, tw, seed, px);
            towerAlpha = max(towerAlpha, tm.x);
            guyAlpha = max(guyAlpha, tm.y);

            // independent beacon pulse rates and seeded phases
            float topFreq = mix(0.85, 1.85, hash11(seed * 19.7 + u_seed.x * 0.13));
            float midFreqL = mix(0.55, 1.35, hash11(seed * 31.3 + u_seed.y * 0.11));
            float midFreqR = mix(0.55, 1.35, hash11(seed * 47.9 + u_seed.x * 0.17));
            float phaseTop = phase + hash11(seed * 13.1 + u_seed.y * 0.07) * 6.2831;
            float phaseMidL = hash11(seed * 53.7 + u_seed.x * 0.09) * 6.2831;
            float phaseMidR = hash11(seed * 71.3 + u_seed.y * 0.15) * 6.2831;

            float pulseTop = 0.50 + 0.50 * pow(0.5 + 0.5 * sin(u_time * topFreq + phaseTop), 3.2);
            float pulseMidL = 0.68 + 0.32 * sin(u_time * midFreqL + phaseMidL);
            float pulseMidR = 0.68 + 0.32 * sin(u_time * midFreqR + phaseMidR);

            vec2 topPos = vec2(tx, ty + th + 0.035);
            vec3 lTop = collisionLight(wuvLow, topPos, pulseTop, 0.92, flare, cloudDensity, mistPatch, scrollPix, seed);

            float midY = ty + th * 0.60 + 0.004;
            float platW = mix(bw, tw, 0.60) * 1.85;
            vec3 lMidL = collisionLight(wuvLow, vec2(tx - platW, midY), pulseMidL, 0.48, flare * 0.50, cloudDensity, mistPatch, scrollPix, seed + 10.0);
            vec3 lMidR = collisionLight(wuvLow, vec2(tx + platW, midY), pulseMidR, 0.48, flare * 0.50, cloudDensity, mistPatch, scrollPix, seed + 20.0);

            vec3 towerLights = lTop + lMidL + lMidR;
            steelRedSpill += towerLights * tm.x * 0.45;
            lightAccum += towerLights;
        }

        vec3 towerCol = vec3(0.020, 0.019, 0.026);
        col = mix(col, towerCol, guyAlpha);
        col = mix(col, towerCol + steelRedSpill, towerAlpha * 0.94);

        float groundMask = 0.0;
        if (wuvLow.y < -1.24) {
            float tH = terrainHeight(wuvLow.x);
            float ridgeSoft = (valueNoise(wuvLow * 95.0) - 0.5) * px * 1.2;
            groundMask = 1.0 - smoothstep(tH - px * 1.2, tH + px * 1.2, wuvLow.y + ridgeSoft);

            // foreground conifer treeline
            float fgTrees = treeLineMask(wuvLow, tH, 118.0, 0.009, 0.028, 3.7 + u_seed.y * 0.05, px, true);
            groundMask = max(groundMask, fgTrees);

            float structMask = 0.0;
            float shackGlow = 0.0;

            // equipment shack 1
            if (abs(wuvLow.x - 0.23) < 0.045) {
                float b1y = terrainHeight(0.23) - 0.004;
                float body = sdBox(wuvLow - vec2(0.23, b1y + 0.0075), vec2(0.020, 0.0095));
                float roofSlope = (wuvLow.x - 0.21) * 0.08; // sloped roof overhang
                float roof = sdBox(wuvLow - vec2(0.23, b1y + 0.0175 + roofSlope), vec2(0.0235, 0.0018));
                float vent = sdBox(wuvLow - vec2(0.240, b1y + 0.0225), vec2(0.0022, 0.0042)); // roof vent
                float cab  = sdBox(wuvLow - vec2(0.258, b1y + 0.0048), vec2(0.0065, 0.0062)); // utility cabinet
                float whip = sdSegment(wuvLow, vec2(0.217, b1y + 0.017), vec2(0.217, b1y + 0.032)); // whip antenna
                float dS1 = min(min(min(body, roof), min(vent, cab)), whip + px * 0.25);
                structMask = max(structMask, 1.0 - smoothstep(0.0, px * 1.05, dS1));

                float ledDist = length(wuvLow - vec2(0.222, b1y + 0.009)); // tiny amber status light
                shackGlow += exp(-ledDist * 380.0) * 0.45;
            }

            // equipment shack 2
            if (abs(wuvLow.x + 0.49) < 0.040) {
                float b2y = terrainHeight(-0.49) - 0.004;
                float body = sdBox(wuvLow - vec2(-0.49, b2y + 0.0055), vec2(0.014, 0.0075));
                float roofSlope = (wuvLow.x + 0.504) * -0.07;
                float roof = sdBox(wuvLow - vec2(-0.49, b2y + 0.0135 + roofSlope), vec2(0.017, 0.0015));
                float tank = sdBox(wuvLow - vec2(-0.511, b2y + 0.0038), vec2(0.005, 0.0048));
                float mast = sdSegment(wuvLow, vec2(-0.481, b2y + 0.013), vec2(-0.481, b2y + 0.025));
                float dS2 = min(min(body, roof), min(tank, mast + px * 0.25));
                structMask = max(structMask, 1.0 - smoothstep(0.0, px * 1.05, dS2));
            }

            // utility poles and twin sagging wires
            if (wuvLow.x > -0.35 && wuvLow.x < 0.03) {
                float pole1X = -0.30, pole2X = -0.02;
                float pole1Y = terrainHeight(pole1X), pole2Y = terrainHeight(pole2X);
                float dPole1 = min(sdSegment(wuvLow, vec2(pole1X, pole1Y - 0.01), vec2(pole1X, pole1Y + 0.044)),
                                   sdSegment(wuvLow, vec2(pole1X - 0.009, pole1Y + 0.037), vec2(pole1X + 0.009, pole1Y + 0.037)));
                dPole1 = min(dPole1, sdSegment(wuvLow, vec2(pole1X - 0.006, pole1Y + 0.031), vec2(pole1X + 0.006, pole1Y + 0.031)));
                dPole1 = min(dPole1, sdSegment(wuvLow, vec2(pole1X - 0.008, pole1Y + 0.037), vec2(pole1X - 0.008, pole1Y + 0.0405))); // insulator pins
                dPole1 = min(dPole1, sdSegment(wuvLow, vec2(pole1X + 0.008, pole1Y + 0.037), vec2(pole1X + 0.008, pole1Y + 0.0405)));

                float dPole2 = min(sdSegment(wuvLow, vec2(pole2X, pole2Y - 0.01), vec2(pole2X, pole2Y + 0.040)),
                                   sdSegment(wuvLow, vec2(pole2X - 0.008, pole2Y + 0.034), vec2(pole2X + 0.008, pole2Y + 0.034)));
                dPole2 = min(dPole2, sdSegment(wuvLow, vec2(pole2X - 0.0055, pole2Y + 0.0285), vec2(pole2X + 0.0055, pole2Y + 0.0285)));
                dPole2 = min(dPole2, sdSegment(wuvLow, vec2(pole2X - 0.007, pole2Y + 0.034), vec2(pole2X - 0.007, pole2Y + 0.0375)));
                dPole2 = min(dPole2, sdSegment(wuvLow, vec2(pole2X + 0.007, pole2Y + 0.034), vec2(pole2X + 0.007, pole2Y + 0.0375)));

                structMask = max(structMask, 1.0 - smoothstep(px * 0.22, px * 1.05, min(dPole1, dPole2)));

                if (wuvLow.x > pole1X && wuvLow.x < pole2X) {
                    float wt = (wuvLow.x - pole1X) * (1.0 / (pole2X - pole1X));
                    float sag = sin(wt * 3.14159);
                    float wireY1 = mix(pole1Y + 0.0395, pole2Y + 0.0365, wt) - sag * 0.014;
                    float wireY2 = mix(pole1Y + 0.0315, pole2Y + 0.0290, wt) - sag * 0.011;
                    float dWire = min(abs(wuvLow.y - wireY1), abs(wuvLow.y - wireY2));
                    if (dWire < px * 1.0) {
                        structMask = max(structMask, (1.0 - smoothstep(0.0, px * 0.90, dWire)) * 0.62);
                    }
                }
            }

            float fgSolid = max(groundMask, structMask);
            // faint moonlit rim along the ridge crest
            float crestRim = smoothstep(0.014, 0.0, abs(wuvLow.y - tH)) * (1.0 - fgTrees * 0.85) * 0.035;
            vec3 fgCol = vec3(0.013, 0.012, 0.018) + vec3(0.22, 0.28, 0.40) * crestRim;
            col = mix(col, fgCol, fgSolid);
            col += vec3(0.95, 0.56, 0.28) * shackGlow * fgSolid;
        }

        col += lightAccum * (1.0 - groundMask * 0.72);
    }

    //
    // MARK: paper grain
    //
    float lum = dot(col, vec3(0.299, 0.587, 0.114));

    float staticCoarse = (hash12(floor(scrollPix * 0.5) + vec2(11.7, 29.3)) - 0.5) * (0.065 * PRINT_TEXTURE);
    float staticFine   = (hash12(scrollPix + vec2(53.1, 89.7)) - 0.5) * (0.045 * PRINT_TEXTURE);
    // soften grain in near-black sky
    float shadowFade = smoothstep(0.02, 0.12, lum);
    col += (staticCoarse + staticFine) * mix(0.62, 1.0, shadowFade);

    vec2 vuv = uv * vec2(0.75, 0.95); // vignette
    col *= clamp(1.0 - dot(vuv, vuv) * 0.48, 0.48, 1.0);
    col = clamp(col, 0.0, 1.0);

    //
    // MARK: dithering
    //
    // blend partway in near-black areas to avoid gray blow-out
    vec3 quantized = floor(col * COLOR_STEPS + ign(scrollPix)) * INV_COLOR_STEPS;
    float ditherBlend = mix(0.45, 1.0, smoothstep(0.02, 0.11, dot(col, vec3(0.299, 0.587, 0.114))));
    col = mix(col, quantized, ditherBlend);

    gl_FragColor = vec4(col, 1.0);
}
