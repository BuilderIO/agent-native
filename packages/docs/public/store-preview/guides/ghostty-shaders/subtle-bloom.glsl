// Subtle Bloom for Ghostty — MIT License (Agent-Native)
// Adds a gentle thresholded halo around bright syntax tokens while keeping code crisp.

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = fragCoord / iResolution.xy;
    vec2 px = 1.0 / iResolution.xy;
    vec4 base = texture(iChannel0, uv);

    vec3 glow = vec3(0.0);
    float totalWeight = 0.0;
    const float PI = 3.14159265;
    for (int ring = 1; ring <= 3; ring++) {
        float radius = float(ring) * 2.8;
        float weight = (ring == 1) ? 1.0 : (ring == 2 ? 0.55 : 0.28);
        for (int i = 0; i < 6; i++) {
            float angle = float(i) * (PI / 3.0) + float(ring) * 0.48;
            vec2 offset = vec2(cos(angle), sin(angle)) * radius * px;
            vec3 s = texture(iChannel0, clamp(uv + offset, 0.0, 1.0)).rgb;
            float luma = dot(s, vec3(0.2126, 0.7152, 0.0722));
            float mask = smoothstep(0.26, 0.72, luma);
            glow += s * mask * weight;
            totalWeight += weight;
        }
    }
    glow /= totalWeight;

    float pulse = 0.86 + 0.14 * sin(iTime * 2.2);
    vec2 curCenter = vec2(iCurrentCursor.x + iCurrentCursor.z * 0.5,
                          iCurrentCursor.y - iCurrentCursor.w * 0.5);
    float curDist = length((fragCoord - curCenter) / iResolution.y);
    float curAura = exp(-curDist * 14.0) * 0.24;

    vec3 outColor = base.rgb + glow * 0.68 * pulse + iCurrentCursorColor.rgb * curAura;
    fragColor = vec4(clamp(outColor, 0.0, 1.0), base.a);
}
