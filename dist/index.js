import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from 'react';
import CrazyGLWrapper, { useContent, useHeroAnimationFrame, useHeroReady } from '@crazygl/core';
import metadata from './metadata.json';
import './style.css';
/* ─────────────────────────────────────────────────────────────────────────
   Neon Tubes — multi-harmonic splines drawn as glowing glass tubes.

   Each tube is a parametric path over s ∈ [0..1] using two harmonics
   so paths cross each other rather than running as parallel lines.
   For each fragment we walk segments and find the closest point, then
   shade the result as:

     • core   — the inner argon/neon plasma, a tight hot Gaussian
     • halo   — the glass tube and immediate aura, wider Gaussian
     • bloom  — the room-fill light scattered well beyond the tube
     • caps   — bright end electrodes at s=0 and s=1
     • flicker — per-tube random brief brownouts so the tubes feel
                 electrical, not painted on

   Tubes are also assigned a depth z∈[-1..+1] which scales their
   apparent radius and brightness — back tubes recede; near tubes pop.
   ───────────────────────────────────────────────────────────────────────── */
const VERT = `#version 300 es
in vec2 a_position;
void main() { gl_Position = vec4(a_position, 0.0, 1.0); }`;
const FRAG = `#version 300 es
precision highp float;
out vec4 outColor;

uniform vec2  u_resolution;
uniform float u_time;
uniform vec2  u_input;
uniform float u_inputActive;

uniform vec3  u_bgTop;
uniform vec3  u_bgBot;
uniform vec3  u_a;
uniform vec3  u_b;
uniform vec3  u_c;
uniform float u_transparent;
uniform float u_count;
uniform float u_thickness;
uniform float u_bloom;
uniform float u_speed;

const float TAU = 6.28318530718;

float hash11(float x) {
	return fract(sin(x * 12.9898) * 43758.5453);
}

void main() {
	vec2 res = u_resolution;
	vec2 fragUV = (gl_FragCoord.xy - 0.5 * res) / min(res.x, res.y);
	float aspect = res.x / min(res.x, res.y);
	// Tubes need to extend past both visible edges so the user never
	// sees the end-cap bulb in the middle of the canvas. Scale the
	// span by aspect plus a small overshoot.
	float xRange = aspect * 0.55 + 0.30;

	float bgT = clamp(0.5 + fragUV.y, 0.0, 1.0);
	vec3 col = (u_transparent > 0.5)
		? vec3(0.0)
		: mix(u_bgBot, u_bgTop, smoothstep(0.0, 1.0, bgT));
	float alpha = (u_transparent > 0.5) ? 0.0 : 1.0;

	int n = int(u_count);
	// Iterate back-to-front so near tubes overdraw far tubes.
	for (int order = 0; order < 9; order++) {
		if (order >= n) break;
		// Reverse the iteration so the highest-i tube renders last.
		int i = n - 1 - order;
		float fi = float(i);

		// Per-tube depth z ∈ [-1..+1]: deterministic from index.
		float depth = -1.0 + 2.0 * hash11(fi * 1.7 + 3.0);
		// Depth scale: nearer tubes (negative) are 1.4×, far tubes 0.6×.
		float dScale = mix(1.4, 0.55, (depth + 1.0) * 0.5);
		float dDim   = mix(1.10, 0.35, (depth + 1.0) * 0.5);

		// Per-tube parameters — two harmonics so paths cross.
		float baseY = mix(-0.42, 0.42, fi / max(float(n - 1), 1.0))
		            + 0.08 * sin(fi * 2.13);
		float waves1 = 1.3 + fract(fi * 0.27) * 1.4;
		float waves2 = 0.6 + fract(fi * 0.59) * 0.9;
		float amp1 = 0.10 + 0.05 * fract(fi * 0.41);
		float amp2 = 0.05 + 0.04 * fract(fi * 0.83);
		float phase1 = fi * 1.31;
		float phase2 = fi * 0.79;
		float ti = u_time * u_speed * 0.6;

		// Walk segments along the tube and find the closest distance to
		// the fragment, plus the s-coordinate of the closest point.
		float bestD = 1e9;
		float bestS = 0.0;
		vec2 prev = vec2(0.0);
		const float segCount = 60.0;
		for (int k = 0; k <= 60; k++) {
			float s = float(k) / segCount;
			float x = mix(-xRange, xRange, s);
			float y = baseY
				+ amp1 * sin(s * waves1 * TAU + phase1 + ti * 0.9)
				+ amp2 * sin(s * waves2 * TAU + phase2 + ti * 1.4);
			vec2 cur = vec2(x, y);
			if (k > 0) {
				vec2 ba = cur - prev;
				vec2 pa = fragUV - prev;
				float t = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-8), 0.0, 1.0);
				vec2 closest = prev + ba * t;
				float d = length(fragUV - closest);
				if (d < bestD) { bestD = d; bestS = (float(k - 1) + t) / segCount; }
			}
			prev = cur;
		}

		// Tube radius scaled by depth. Core = bright plasma; halo =
		// glass+aura; bloom = far diffuse light.
		float tubeR  = 0.012 * u_thickness * dScale;
		float core   = exp(-pow(bestD / max(tubeR, 0.001), 2.0));
		float halo   = exp(-pow(bestD / (tubeR * 4.5), 2.0)) * 0.55;
		float bloom  = exp(-pow(bestD / (tubeR * 14.0), 2.0)) * 0.35;

		// End-cap electrodes — extra brightness near s∈{0,1}.
		float capMask = max(
			exp(-pow((bestS - 0.0) * 22.0, 2.0)),
			exp(-pow((bestS - 1.0) * 22.0, 2.0))
		);
		float cap = core * capMask * 1.2;

		// Per-tube flicker — brief brownouts at random times.
		float fSlot = floor(u_time * 6.0 + fi * 17.0);
		float fr = hash11(fSlot + fi);
		float brownout = step(0.94, fr) * (0.45 + 0.45 * fract(fr * 17.3));
		float flicker = 1.0 - brownout * 0.55;

		// Per-tube colour cycles A → B → C, with slight per-tube hue
		// shift so tubes don't all share exact same colour.
		float tIdx = fract(fi * 0.31);
		vec3 tint;
		if (tIdx < 0.5) tint = mix(u_a, u_b, tIdx * 2.0);
		else            tint = mix(u_b, u_c, (tIdx - 0.5) * 2.0);

		// Composite. Core is near-white at the centre (hot plasma);
		// halo + bloom carry the tube's hue. Painter's algorithm —
		// near tubes already drew last so they overdraw correctly.
		float coreBright = (core + cap) * 1.6 * dDim * flicker;
		float haloBright = halo * dDim * flicker;
		float bloomBright = bloom * dDim * flicker * u_bloom;
		col += tint * (haloBright + bloomBright);
		col += mix(tint, vec3(1.0), 0.55) * coreBright;
		alpha = max(alpha, coreBright * 0.95 + haloBright * 0.6);
	}

	// Vignette + grain.
	if (u_transparent < 0.5) {
		float vr = length(fragUV);
		col *= 1.0 - smoothstep(0.65, 1.45, vr) * 0.45;
		uvec2 g = uvec2(gl_FragCoord.xy) ^ uvec2(uint(u_time * 71.41));
		g = g * 1664525u + 1013904223u;
		g.x += g.y * 1664525u; g.y += g.x * 1664525u; g ^= (g >> 16u);
		col += (float(g.x & 0xFFu) / 255.0 - 0.5) * 0.012;
	}

	outColor = vec4(clamp(col, 0.0, 1.0), alpha);
}`;
function parseHex(hex) {
    const h = hex.replace('#', '');
    const f = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
    const n = parseInt(f, 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
function compile(gl, t, s) {
    const sh = gl.createShader(t);
    gl.shaderSource(sh, s);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.error('[neon-tubes]', gl.getShaderInfoLog(sh));
        throw new Error('compile');
    }
    return sh;
}
function NeonTubesHero(props) {
    const { size, input, reducedMotion, bgTop = '#0a0612', bgBottom = '#020108', tintA = '#ff6cd1', tintB = '#5cf2ff', tintC = '#a4ff60', count = 5, thickness = 1, bloom = 1, speed = 0.5, transparent = false, } = props;
    const content = useContent(props);
    useHeroReady(props);
    const canvasRef = React.useRef(null);
    const glRef = React.useRef(null);
    const programRef = React.useRef(null);
    const uRef = React.useRef({});
    React.useEffect(() => {
        const c = canvasRef.current;
        if (!c)
            return;
        const gl = c.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: false });
        if (!gl)
            return;
        glRef.current = gl;
        try {
            const p = gl.createProgram();
            gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, VERT));
            gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, FRAG));
            gl.linkProgram(p);
            if (!gl.getProgramParameter(p, gl.LINK_STATUS))
                throw new Error('link');
            programRef.current = p;
            const buf = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, buf);
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
            const loc = gl.getAttribLocation(p, 'a_position');
            gl.enableVertexAttribArray(loc);
            gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
            for (const n of ['u_resolution', 'u_time', 'u_input', 'u_inputActive', 'u_bgTop', 'u_bgBot', 'u_a', 'u_b', 'u_c', 'u_transparent', 'u_count', 'u_thickness', 'u_bloom', 'u_speed']) {
                uRef.current[n] = gl.getUniformLocation(p, n);
            }
            gl.useProgram(p);
        }
        catch { }
    }, []);
    React.useEffect(() => {
        const c = canvasRef.current, gl = glRef.current;
        if (!c || !gl)
            return;
        const dpr = Math.min(size.dpr, 2);
        const w = Math.max(1, Math.floor(size.width * dpr)), h = Math.max(1, Math.floor(size.height * dpr));
        if (c.width !== w)
            c.width = w;
        if (c.height !== h)
            c.height = h;
        gl.viewport(0, 0, w, h);
    }, [size.width, size.height, size.dpr]);
    const eff = reducedMotion ? 0 : speed;
    useHeroAnimationFrame(props.rootRef, ({ elapsed }) => {
        const gl = glRef.current, p = programRef.current, c = canvasRef.current;
        if (!gl || !p || !c)
            return;
        gl.useProgram(p);
        const u = uRef.current;
        const [tR, tG, tB] = parseHex(bgTop);
        const [bR, bG, bB] = parseHex(bgBottom);
        const [aR, aG, aB] = parseHex(tintA);
        const [b2R, b2G, b2B] = parseHex(tintB);
        const [cR, cG, cB] = parseHex(tintC);
        gl.uniform2f(u.u_resolution, c.width, c.height);
        gl.uniform1f(u.u_time, elapsed);
        gl.uniform2f(u.u_input, input.x, 1 - input.y);
        gl.uniform1f(u.u_inputActive, input.active ? 1 : 0);
        gl.uniform3f(u.u_bgTop, tR, tG, tB);
        gl.uniform3f(u.u_bgBot, bR, bG, bB);
        gl.uniform3f(u.u_a, aR, aG, aB);
        gl.uniform3f(u.u_b, b2R, b2G, b2B);
        gl.uniform3f(u.u_c, cR, cG, cB);
        gl.uniform1f(u.u_transparent, transparent ? 1 : 0);
        gl.uniform1f(u.u_count, count);
        gl.uniform1f(u.u_thickness, thickness);
        gl.uniform1f(u.u_bloom, bloom);
        gl.uniform1f(u.u_speed, eff);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
    });
    return (_jsxs(_Fragment, { children: [_jsx("crazygl-stage", { style: { background: transparent ? 'transparent' : bgBottom }, children: _jsx("canvas", { ref: canvasRef, className: "crazygl-neon-tubes-canvas", "aria-hidden": "true" }) }), _jsx("crazygl-content", { children: content.node })] }));
}
export default function NeonTubes(props) {
    return _jsx(CrazyGLWrapper, { hero: NeonTubesHero, metadata: metadata, ...props });
}
export { metadata };
