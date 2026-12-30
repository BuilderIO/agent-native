// Phosphor Sweep for Ghostty — MIT License (Agent-Native)
// Warm phosphor glow with a quiet rolling refresh band across dark themes.

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = fragCoord / iResolution.xy;
    vec2 px = 1.0 / iResolution.xy;
    vec4 base = texture(iChannel0, uv);

    vec3 bloom = vec3(0.0);
    const float PI = 3.14159265;
    for (int i = 0; i < 8; i++) {
        float a = float(i) * (PI * 0.25);
        vec3 s = texture(iChannel0, clamp(uv + vec2(cos(a), sin(a)) * 2.6 * px, 0.0, 1.0)).rgb;
        float l = dot(s, vec3(0.2126, 0.7152, 0.0722));
        bloom += s * smoothstep(0.24, 0.72, l);
    }
    bloom *= 0.125;

    float sweepY = 1.0 - fract(iTime * 0.36);
    float band = exp(-abs(uv.y - sweepY) * 20.0);

    vec3 warm = vec3(1.0, 0.80, 0.48);
    float scan = 0.945 + 0.055 * sin(uv.y * iResolution.y * 1.4);

    vec3 col = base.rgb * scan;
    col += bloom * warm * 0.55;
    col += (base.rgb * 0.34 + warm * 0.055) * band;

    vec2 vigUV = uv * (1.0 - uv.yx);
    float vig = clamp(pow(vigUV.x * vigUV.y * 20.0, 0.13), 0.80, 1.0);
    col *= vig;

    fragColor = vec4(clamp(col, 0.0, 1.0), base.a);
}
