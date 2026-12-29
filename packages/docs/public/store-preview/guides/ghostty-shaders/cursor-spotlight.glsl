// Cursor Spotlight for Ghostty — MIT License (Agent-Native)
// Softly illuminates the code around your moving cursor and dims unfocused panes.

float easeOutCubic(float t) {
    float inv = 1.0 - clamp(t, 0.0, 1.0);
    return 1.0 - inv * inv * inv;
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = fragCoord / iResolution.xy;
    vec4 base = texture(iChannel0, uv);

    float dt = clamp((iTime - iTimeCursorChange) / 0.24, 0.0, 1.0);
    float k = easeOutCubic(dt);

    vec2 prevCenter = vec2(iPreviousCursor.x + iPreviousCursor.z * 0.5,
                           iPreviousCursor.y - iPreviousCursor.w * 0.5);
    vec2 currCenter = vec2(iCurrentCursor.x + iCurrentCursor.z * 0.5,
                           iCurrentCursor.y - iCurrentCursor.w * 0.5);
    vec2 spot = mix(prevCenter, currCenter, k);

    vec2 diff = (fragCoord - spot) / iResolution.y;
    float dist = length(diff);

    float light = exp(-dist * dist * 13.0);
    float jumpPulse = (1.0 - k) * exp(-abs(dist - 0.032 - 0.075 * k) * 75.0);

    float edge = smoothstep(0.16, 0.80, dist);
    float focusDim = mix(0.82, 1.0, float(iFocus));

    vec3 tinted = base.rgb * mix(1.0, 0.84, edge) * focusDim;
    vec3 accent = mix(vec3(0.55, 0.70, 1.0), iCurrentCursorColor.rgb, 0.45);
    tinted += accent * (light * 0.13 + jumpPulse * 0.28);

    fragColor = vec4(clamp(tinted, 0.0, 1.0), base.a);
}
