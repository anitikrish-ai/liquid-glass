// WebGL2 Fallback Renderer for Liquid Glass Engine

import type { GlassMaterialConfig, GlassPresetName } from '../types.ts';
import { MATERIAL_PRESETS } from '../materials.ts';

const VS_SOURCE = `#version 300 es
in vec2 a_position;
out vec2 v_uv;

void main() {
    v_uv = (a_position + 1.0) * 0.5;
    v_uv.y = 1.0 - v_uv.y;
    gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

export class WebGL2GlassRenderer {
  private gl: WebGL2RenderingContext;
  private program: WebGLProgram;
  private quadVao: WebGLVertexArrayObject;
  private backdropTex: WebGLTexture;
  private blurredTex: WebGLTexture;
  private uniforms: Record<string, WebGLUniformLocation> = {};

  constructor(canvas: HTMLCanvasElement, fragmentShaderSource: string) {
    const gl = canvas.getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: true,
    });
    if (!gl) {
      throw new Error('WebGL2 is not supported in this browser.');
    }
    this.gl = gl;

    // Compile shaders
    const vs = this.compileShader(gl.VERTEX_SHADER, VS_SOURCE);
    const fs = this.compileShader(gl.FRAGMENT_SHADER, fragmentShaderSource);

    const program = gl.createProgram()!;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(`WebGL2 program link error: ${gl.getProgramInfoLog(program)}`);
    }
    this.program = program;

    // Cache uniform locations
    const uniformNames = [
      'u_backdrop', 'u_blurredBackdrop', 'u_refractiveIndex', 'u_dispersion',
      'u_roughness', 'u_thickness', 'u_elementSize', 'u_cornerRadius',
      'u_bevelWidth', 'u_curvaturePower', 'u_specularPower', 'u_specularIntensity',
      'u_fresnelF0', 'u_rimIllumination', 'u_tintColor', 'u_rimColor',
      'u_pointer', 'u_flags'
    ];
    for (const name of uniformNames) {
      const loc = gl.getUniformLocation(program, name);
      if (loc) this.uniforms[name] = loc;
    }

    // Full screen quad VAO
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);

    const posBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const posAttr = gl.getAttribLocation(program, 'a_position');
    gl.enableVertexAttribArray(posAttr);
    gl.vertexAttribPointer(posAttr, 2, gl.FLOAT, false, 0, 0);

    this.quadVao = vao;

    // Textures
    this.backdropTex = gl.createTexture()!;
    this.blurredTex = gl.createTexture()!;
    this.initDefaultTextures();

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  }

  private compileShader(type: number, src: string): WebGLShader {
    const gl = this.gl;
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const info = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error(`Shader compile failure: ${info}`);
    }
    return shader;
  }

  private initDefaultTextures() {
    const gl = this.gl;
    const dummy = new Uint8Array([240, 245, 255, 255]);

    gl.bindTexture(gl.TEXTURE_2D, this.backdropTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, dummy);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    gl.bindTexture(gl.TEXTURE_2D, this.blurredTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, dummy);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  }

  public updateBackdrop(source: HTMLImageElement | HTMLCanvasElement | ImageData) {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.backdropTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);

    gl.bindTexture(gl.TEXTURE_2D, this.blurredTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
  }

  public renderElement(
    bounds: { x: number; y: number; width: number; height: number },
    canvasHeight: number,
    preset: GlassPresetName,
    overrides?: GlassMaterialConfig,
    pointer?: { x: number; y: number; pressure: number; waveEnergy: number },
    flags?: { time: number; darkMode: boolean; highContrast: boolean; reducedMotion: boolean }
  ) {
    const gl = this.gl;
    const mat = { ...MATERIAL_PRESETS[preset], ...overrides };

    const yBottom = Math.max(0, canvasHeight - bounds.y - bounds.height);
    gl.enable(gl.SCISSOR_TEST);
    gl.viewport(bounds.x, yBottom, bounds.width, bounds.height);
    gl.scissor(bounds.x, yBottom, bounds.width, bounds.height);

    gl.useProgram(this.program);
    gl.bindVertexArray(this.quadVao);

    // Bind textures
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.backdropTex);
    if (this.uniforms['u_backdrop']) gl.uniform1i(this.uniforms['u_backdrop'], 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.blurredTex);
    if (this.uniforms['u_blurredBackdrop']) gl.uniform1i(this.uniforms['u_blurredBackdrop'], 1);

    // Upload uniforms
    if (this.uniforms['u_refractiveIndex']) gl.uniform1f(this.uniforms['u_refractiveIndex'], mat.refractiveIndex ?? 1.52);
    if (this.uniforms['u_dispersion']) gl.uniform1f(this.uniforms['u_dispersion'], mat.dispersion ?? 0.018);
    if (this.uniforms['u_roughness']) gl.uniform1f(this.uniforms['u_roughness'], mat.roughness ?? 0.12);
    if (this.uniforms['u_thickness']) gl.uniform1f(this.uniforms['u_thickness'], mat.thickness ?? 20.0);

    if (this.uniforms['u_elementSize']) gl.uniform2f(this.uniforms['u_elementSize'], bounds.width, bounds.height);
    if (this.uniforms['u_cornerRadius']) gl.uniform1f(this.uniforms['u_cornerRadius'], mat.cornerRadius ?? 24.0);
    if (this.uniforms['u_bevelWidth']) gl.uniform1f(this.uniforms['u_bevelWidth'], mat.bevelWidth ?? 14.0);
    if (this.uniforms['u_curvaturePower']) gl.uniform1f(this.uniforms['u_curvaturePower'], mat.curvaturePower ?? 4.0);

    if (this.uniforms['u_specularPower']) gl.uniform1f(this.uniforms['u_specularPower'], mat.specularPower ?? 48.0);
    if (this.uniforms['u_specularIntensity']) gl.uniform1f(this.uniforms['u_specularIntensity'], mat.specularIntensity ?? 1.25);
    if (this.uniforms['u_fresnelF0']) gl.uniform1f(this.uniforms['u_fresnelF0'], mat.fresnelF0 ?? 0.042);
    if (this.uniforms['u_rimIllumination']) gl.uniform1f(this.uniforms['u_rimIllumination'], mat.rimIllumination ?? 1.35);

    const tint = mat.tintColor ?? { r: 1, g: 1, b: 1, a: 0.08 };
    if (this.uniforms['u_tintColor']) gl.uniform4f(this.uniforms['u_tintColor'], tint.r, tint.g, tint.b, tint.a);

    const rim = mat.rimColor ?? { r: 1, g: 1, b: 1, a: 0.85 };
    if (this.uniforms['u_rimColor']) gl.uniform4f(this.uniforms['u_rimColor'], rim.r, rim.g, rim.b, rim.a);

    const p = pointer ?? { x: width * 0.5, y: height * 0.5, pressure: 0, waveEnergy: 0 };
    if (this.uniforms['u_pointer']) gl.uniform4f(this.uniforms['u_pointer'], p.x, p.y, p.pressure, p.waveEnergy);

    const f = flags ?? { time: 0, darkMode: false, highContrast: false, reducedMotion: false };
    if (this.uniforms['u_flags']) {
      gl.uniform4f(
        this.uniforms['u_flags'],
        f.time,
        f.darkMode ? 1 : 0,
        f.highContrast ? 1 : 0,
        f.reducedMotion ? 1 : 0
      );
    }

    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }
}
