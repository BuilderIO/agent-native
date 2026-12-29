// Legible CRT for Ghostty — MIT License (Agent-Native)
// Subtle glass curvature, fine scanlines, and edge vignette tuned for daily code readability.

vec2 curveUV(vec2 uv) {
    vec2 c = uv * 2.0 - 1.0;
    vec2 offset = abs(c.yx) / vec2(7.0, 5.6);
    c = c + c * offset * offset;
    return c * 0.5 + 0.5;
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = curveUV(fragCoord / iResolution.xy);

    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
        fragColor = vec4(0.032, 0.035, 0.052, 1.0);
        return;
    }

    vec2 fromCenter = uv - 0.5;
    float edgeFactor = dot(fromCenter, fromCenter) * 2.4;
    vec2 ca = fromCenter * edgeFactor * 0.0028;

    float r = texture(iChannel0, clamp(uv + ca, 0.0, 1.0)).r;
    float g = texture(iChannel0, uv).g;
    float b = texture(iChannel0, clamp(uv - ca, 0.0, 1.0)).b;
    vec3 col = vec3(r, g, b);

    float scan = 0.915 + 0.085 * sin(uv.y * iResolution.y * 1.55);
    float roll = 0.985 + 0.015 * sin(iTime * 7.5 - uv.y * 14.0);
    col *= scan * roll;

    float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
    col += col * smoothstep(0.38, 0.82, luma) * 0.16;

    vec2 vigUV = uv * (1.0 - uv.yx);
    float vig = clamp(pow(vigUV.x * vigUV.y * 18.0, 0.16), 0.72, 1.0);
    col *= vig;

    fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
