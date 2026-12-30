// Aurora Drift for Ghostty - MIT License (Agent-Native)
// Drifts a soft aurora glow across dark terminal backgrounds while keeping code crisp.

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = fragCoord / iResolution.xy;
    vec4 base = texture(iChannel0, uv);

    float luma = dot(base.rgb, vec3(0.2126, 0.7152, 0.0722));
    float bgMask = 1.0 - smoothstep(0.19, 0.34, luma);

    float t = iTime * 0.65;
    float w1 = sin(uv.x * 3.8 + t + sin(uv.y * 2.4 - t * 0.7)) * 0.5 + 0.5;
    float w2 = cos(uv.x * 2.7 - t * 0.85 + uv.y * 3.4 + sin(uv.x * 2.1 + t * 0.5)) * 0.5 + 0.5;
    float ribbon = smoothstep(0.18, 0.92, w1 * 0.62 + w2 * 0.38);

    float curtain = smoothstep(0.05, 0.95, 1.0 - abs(uv.y - (0.35 + 0.28 * sin(uv.x * 2.2 + t * 0.6))));
    float glow = ribbon * (0.45 + 0.55 * curtain);

    vec3 teal = vec3(0.14, 0.58, 0.62);
    vec3 indigo = vec3(0.34, 0.24, 0.76);
    vec3 magenta = vec3(0.62, 0.24, 0.58);
    vec3 aurora = mix(teal, indigo, w2);
    aurora = mix(aurora, magenta, smoothstep(0.45, 0.92, w1 * w2));

    vec3 col = base.rgb + aurora * glow * bgMask * 0.26;
    fragColor = vec4(clamp(col, 0.0, 1.0), base.a);
}
