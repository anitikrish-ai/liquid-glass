#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 fragColor;

uniform sampler2D u_backdrop;
uniform sampler2D u_blurredBackdrop;

uniform float u_refractiveIndex;
uniform float u_dispersion;
uniform float u_roughness;
uniform float u_thickness;

uniform vec2  u_elementSize;
uniform float u_cornerRadius;
uniform float u_bevelWidth;
uniform float u_curvaturePower;

uniform float u_specularPower;
uniform float u_specularIntensity;
uniform float u_fresnelF0;
uniform float u_rimIllumination;

uniform vec4  u_tintColor;
uniform vec4  u_rimColor;
uniform vec4  u_pointer;
uniform vec4  u_flags;

float sdSquircle(vec2 p, vec2 halfSize, float r, float power) {
    vec2 q = abs(p) - halfSize + vec2(r);
    vec2 qPos = max(q, 0.0);
    float pSafe = max(power, 2.0);
    float norm = pow(pow(qPos.x, pSafe) + pow(qPos.y, pSafe), 1.0 / pSafe);
    return (norm - r) + min(max(q.x, q.y), 0.0);
}

float evaluateGlassHeight(vec2 p) {
    vec2 halfSize = u_elementSize * 0.5;
    float r = min(u_cornerRadius, min(halfSize.x, halfSize.y));
    float dist = sdSquircle(p, halfSize, r, u_curvaturePower);
    if (dist > 0.0) return 0.0;
    float edgeDist = -dist;
    float bevel = max(u_bevelWidth, 1.0);
    if (edgeDist >= bevel) return u_thickness;
    float t = clamp(edgeDist / bevel, 0.0, 1.0);
    float invT = 1.0 - t;
    return u_thickness * sqrt(max(0.0, 1.0 - invT * invT));
}

vec3 snellRefract(vec3 incident, vec3 normal, float eta) {
    float cosI = -dot(normal, incident);
    float sin2T = eta * eta * (1.0 - cosI * cosI);
    float tir = step(1.0, sin2T);
    float cosT = sqrt(max(0.0, 1.0 - sin2T));
    vec3 refracted = normalize(incident * eta + normal * (eta * cosI - cosT));
    vec3 reflected = reflect(incident, normal);
    return mix(refracted, reflected, tir);
}

void main() {
    vec2 halfSize = u_elementSize * 0.5;
    vec2 pCenter = (v_uv * u_elementSize) - halfSize;

    if (abs(pCenter.x) > halfSize.x + 1.5 || abs(pCenter.y) > halfSize.y + 1.5) {
        discard;
    }

    float r = min(u_cornerRadius, min(halfSize.x, halfSize.y));
    float dist = sdSquircle(pCenter, halfSize, r, u_curvaturePower);

    float edgeAA = 1.0 - smoothstep(-0.75, 0.75, dist);
    if (edgeAA <= 0.001) {
        discard;
    }

    float edgeDist = -dist;
    float bevel = max(u_bevelWidth, 1.0);

    vec3 normal = vec3(0.0, 0.0, 1.0);
    float hC = u_thickness;

    if (edgeDist < bevel) {
        float t = clamp(edgeDist / bevel, 0.0, 1.0);
        float invT = 1.0 - t;
        hC = u_thickness * sqrt(max(0.0, 1.0 - invT * invT));

        float eps = 0.5;
        float hR = evaluateGlassHeight(pCenter + vec2(eps, 0.0));
        float hU = evaluateGlassHeight(pCenter + vec2(0.0, eps));
        vec2 grad = vec2((hR - hC) / eps, (hU - hC) / eps);
        normal = normalize(vec3(-grad.x, -grad.y, 1.0));
    }

    vec3 viewDir = vec3(0.0, 0.0, 1.0);
    vec3 incident = -viewDir;

    float baseN = u_refractiveIndex;
    float disp = u_dispersion;
    float etaR = 1.0 / (baseN - disp * 0.8);
    float etaG = 1.0 / baseN;
    float etaB = 1.0 / (baseN + disp * 1.2);

    vec3 refractR = snellRefract(incident, normal, etaR);
    vec3 refractG = snellRefract(incident, normal, etaG);
    vec3 refractB = snellRefract(incident, normal, etaB);

    float depthFactor = (hC / max(u_elementSize.x, u_elementSize.y)) * 0.45;
    vec2 uvR = v_uv + refractR.xy * depthFactor;
    vec2 uvG = v_uv + refractG.xy * depthFactor;
    vec2 uvB = v_uv + refractB.xy * depthFactor;

    float sampleR = texture(u_backdrop, uvR).r;
    float sampleG = texture(u_backdrop, uvG).g;
    float sampleB = texture(u_backdrop, uvB).b;
    vec3 clearBackdrop = vec3(sampleR, sampleG, sampleB);

    vec3 blurredBackdrop = texture(u_blurredBackdrop, uvG).rgb;
    vec3 transmitted = mix(clearBackdrop, blurredBackdrop, u_roughness);

    float luma = dot(transmitted, vec3(0.299, 0.587, 0.114));
    if (luma < 0.05) {
        if (u_flags.y > 0.5) {
            transmitted = vec3(0.12, 0.14, 0.18);
        } else {
            transmitted = vec3(0.92, 0.95, 0.99);
        }
    }

    vec3 tinted = mix(transmitted, u_tintColor.rgb, u_tintColor.a);

    float cosTheta = max(0.0, dot(normal, viewDir));
    float x = 1.0 - cosTheta;
    float x2 = x * x;
    float fresnel = u_fresnelF0 + (1.0 - u_fresnelF0) * (x2 * x2 * x);

    vec3 lightPos = vec3((u_pointer.x - halfSize.x) / u_elementSize.x, (halfSize.y - u_pointer.y) / u_elementSize.y, 0.85);
    vec3 lightDir = normalize(lightPos - vec3(pCenter / u_elementSize, 0.0));
    vec3 halfVec = normalize(lightDir + viewDir);

    float nDotH = max(0.0, dot(normal, halfVec));
    float alpha = max(0.04, u_roughness * 0.5);
    float denom = nDotH * nDotH * (alpha * alpha - 1.0) + 1.0;
    float specular = (alpha * alpha / (3.14159265 * denom * denom + 1e-5)) * u_specularIntensity;

    float edgeProximity = smoothstep(bevel, 0.0, edgeDist);
    float rimFactor = (x2 * x) * edgeProximity * u_rimIllumination;
    vec3 rimGlow = u_rimColor.rgb * rimFactor;

    if (u_flags.z > 0.5) rimGlow *= 1.5;

    vec3 finalColor = mix(tinted, vec3(1.0), fresnel * 0.4) + vec3(specular) + rimGlow;
    if (u_flags.y > 0.5) finalColor = mix(finalColor, finalColor * 0.75, 0.3);

    float glassAlpha = u_tintColor.a * 1.5 + fresnel * 0.45 + rimFactor * 0.85;
    if (u_flags.y > 0.5) {
        glassAlpha = clamp(glassAlpha * 1.3, 0.25, 0.88);
    } else {
        glassAlpha = clamp(glassAlpha * 0.85, 0.15, 0.75);
    }

    fragColor = vec4(finalColor, edgeAA * glassAlpha);
}
