// Cursor Ripple for Ghostty - MIT License (Agent-Native)
// Sends a crisp expanding ring pulse from the cursor whenever you jump across lines.

float easeOutCubic(float t) {
    float inv = 1.0 - clamp(t, 0.0, 1.0);
    return 1.0 - inv * inv * inv;
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = fragCoord / iResolution.xy;
    vec4 base = texture(iChannel0, uv);

    vec2 prevCenter = vec2(iPreviousCursor.x + iPreviousCursor.z * 0.5,
                           iPreviousCursor.y - iPreviousCursor.w * 0.5);
    vec2 currCenter = vec2(iCurrentCursor.x + iCurrentCursor.z * 0.5,
                           iCurrentCursor.y - iCurrentCursor.w * 0.5);

    float jumpDist = length(currCenter - prevCenter);
    float minJump = max(iCurrentCursor.w, 10.0) * 1.1;

    float dt = (iTime - iTimeCursorChange) / 0.36;
    if (jumpDist < minJump || dt < 0.0 || dt > 1.0) {
        fragColor = base;
        return;
    }

    float p = easeOutCubic(dt);
    float fade = (1.0 - dt) * (1.0 - dt);
    float dist = length((fragCoord - currCenter) / iResolution.y);

    float radius1 = mix(0.012, 0.135, p);
    float radius2 = mix(0.006, 0.088, p);
    float ring1 = exp(-abs(dist - radius1) * 115.0) * fade;
    float ring2 = exp(-abs(dist - radius2) * 140.0) * fade * 0.55;
    float core = exp(-dist * dist * 420.0) * fade * 0.22;

    vec3 accent = mix(vec3(0.54, 0.72, 1.0), iCurrentCursorColor.rgb, 0.45);
    vec3 col = base.rgb + accent * (ring1 * 0.72 + ring2 * 0.55 + core);

    fragColor = vec4(clamp(col, 0.0, 1.0), base.a);
}
