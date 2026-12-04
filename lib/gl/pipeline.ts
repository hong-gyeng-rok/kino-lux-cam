import { toUniforms, type RecipeUniforms } from "../recipe";
import { outputSize, savePreset, type SaveResolutionId } from "../resolution";
import { measureStamp, placeStamp, renderStamp } from "../stamp";
import { aspectRatio, type AspectId, type Lut3D, type Recipe } from "../types";
import { FRAG_SRC, VERT_SRC } from "./shaders";

export type PipelineSource = {
  element: HTMLVideoElement | HTMLCanvasElement | HTMLImageElement | ImageBitmap;
  width: number;
  height: number;
  dynamic: boolean;
  revision: number;
};

export type DrawParams = {
  source: PipelineSource | null;
  aspect: AspectId;
  zoom: number;
  mirror: boolean;
  bypass: boolean;
  recipe: Recipe;
  lut: Lut3D;
  stampOn: boolean;
  stampText: string;
  stampSize: number;
  time: number;
  saveResolution: SaveResolutionId;
  /** Compact-digicam treatment. Preview draws leave this at 0. */
  digicam?: number;
};

export class FilmPipeline {
  readonly canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext;
  private program: WebGLProgram;
  private vao: WebGLVertexArrayObject;
  private imageTex: WebGLTexture;
  private lutTex: WebGLTexture;
  private stampTex: WebGLTexture;
  private uniforms: Record<string, WebGLUniformLocation | null>;
  private lutRef: Lut3D | null = null;
  private stampKey = "";
  private imageKey = "";

  constructor(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: false,
      preserveDrawingBuffer: true,
      powerPreference: "high-performance",
    });
    if (!gl) throw new Error("이 브라우저는 WebGL2를 지원하지 않습니다.");
    this.canvas = canvas;
    this.gl = gl;
    this.program = linkProgram(gl, VERT_SRC, FRAG_SRC);
    this.uniforms = cacheUniforms(gl, this.program, [
      "uImage",
      "uLut",
      "uStamp",
      "uDomainMin",
      "uDomainMax",
      "uLutSize",
      "uLutStrength",
      "uExposure",
      "uHighlight",
      "uWarmth",
      "uContrast",
      "uMatte",
      "uSaturation",
      "uGrain",
      "uGrainSize",
      "uVignette",
      "uBypass",
      "uCrop",
      "uZoom",
      "uMirror",
      "uResolution",
      "uTime",
      "uStampEnabled",
      "uStampRect",
      "uHasImage",
      "uDigicam",
      "uShadows",
      "uHighlights",
      "uVibrance",
      "uTint",
      "uHalation",
      "uBloom",
      "uSplitShadow",
      "uSplitShadowAmt",
      "uSplitHighlight",
      "uSplitHighlightAmt",
    ]);
    this.vao = createQuad(gl);
    this.imageTex = createTexture2D(gl);
    this.lutTex = createTexture3D(gl);
    this.stampTex = createTexture2D(gl);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  }

  maxEdge() {
    const gl = this.gl;
    const viewport = gl.getParameter(gl.MAX_VIEWPORT_DIMS) as Int32Array;
    return Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE) as number, viewport[0] ?? 4096);
  }

  draw(params: DrawParams, size?: { width: number; height: number }) {
    const gl = this.gl;
    if (!size) this.fitDisplay();
    const width = size?.width ?? this.canvas.width;
    const height = size?.height ?? this.canvas.height;
    if (width < 2 || height < 2) return;

    gl.viewport(0, 0, width, height);
    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);

    const hasImage = Boolean(params.source && params.source.width > 1 && params.source.height > 1);
    if (hasImage && params.source) this.uploadImage(params.source);
    this.uploadLut(params.lut);
    const stamp = params.stampOn && !params.bypass && hasImage ? renderStamp(params.stampText) : null;
    if (stamp?.canvas) this.uploadStamp(stamp.canvas, stamp.key);

    const uniforms = toUniforms(params.recipe);
    const crop = hasImage && params.source
      ? coverCrop(params.source.width, params.source.height, aspectRatio(params.aspect))
      : [0, 0, 1, 1];
    const metrics = measureStamp(params.stampText || " ");
    const placed = placeStamp(width, height, params.stampSize, metrics);

    this.setCommon(uniforms, params, crop, placed, width, height, hasImage, hasImage && Boolean(stamp?.canvas));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  capture(params: DrawParams) {
    const previousWidth = this.canvas.width;
    const previousHeight = this.canvas.height;
    const preset = savePreset(params.saveResolution);
    const sourceLong = Math.max(params.source?.width ?? 2, params.source?.height ?? 2, 2);
    const { width, height } = outputSize(aspectRatio(params.aspect), preset, sourceLong, this.maxEdge());
    this.canvas.width = width;
    this.canvas.height = height;
    this.draw({ ...params, digicam: preset.digicam }, { width, height });
    const dataUrl = this.canvas.toDataURL("image/jpeg", preset.quality);
    this.canvas.width = previousWidth;
    this.canvas.height = previousHeight;
    this.imageKey = "";
    this.draw({ ...params, digicam: 0 });
    return { dataUrl, width, height };
  }

  dispose() {
    const gl = this.gl;
    gl.deleteTexture(this.imageTex);
    gl.deleteTexture(this.lutTex);
    gl.deleteTexture(this.stampTex);
    gl.deleteProgram(this.program);
    gl.deleteVertexArray(this.vao);
  }

  private fitDisplay() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(2, Math.round(this.canvas.clientWidth * dpr));
    const height = Math.max(2, Math.round(this.canvas.clientHeight * dpr));
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
      this.imageKey = "";
    }
  }

  private uploadImage(source: PipelineSource) {
    const gl = this.gl;
    const key = `${source.revision}:${source.width}x${source.height}`;
    if (!source.dynamic && key === this.imageKey) return;
    if (source.element instanceof HTMLVideoElement && source.element.readyState < 2) return;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.imageTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    try {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source.element);
    } catch {
      return;
    }
    if (!source.dynamic) this.imageKey = key;
  }

  private uploadLut(lut: Lut3D) {
    if (lut === this.lutRef) return;
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_3D, this.lutTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage3D(
      gl.TEXTURE_3D,
      0,
      gl.RGBA,
      lut.size,
      lut.size,
      lut.size,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      lut.data,
    );
    this.lutRef = lut;
  }

  private uploadStamp(canvas: HTMLCanvasElement, key: string) {
    if (key === this.stampKey) return;
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.stampTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    this.stampKey = key;
  }

  private setCommon(
    recipe: RecipeUniforms,
    params: DrawParams,
    crop: number[],
    stamp: { x: number; y: number; w: number; h: number },
    width: number,
    height: number,
    hasImage: boolean,
    stampReady: boolean,
  ) {
    const gl = this.gl;
    const u = this.uniforms;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.imageTex);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_3D, this.lutTex);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.stampTex);
    gl.uniform1i(u.uImage, 0);
    gl.uniform1i(u.uLut, 1);
    gl.uniform1i(u.uStamp, 2);
    gl.uniform3f(u.uDomainMin, params.lut.domainMin[0], params.lut.domainMin[1], params.lut.domainMin[2]);
    gl.uniform3f(u.uDomainMax, params.lut.domainMax[0], params.lut.domainMax[1], params.lut.domainMax[2]);
    gl.uniform1f(u.uLutSize, params.lut.size);
    gl.uniform1f(u.uLutStrength, recipe.lutStrength);
    gl.uniform1f(u.uExposure, recipe.exposure);
    gl.uniform1f(u.uHighlight, recipe.highlight);
    gl.uniform1f(u.uWarmth, recipe.warmth);
    gl.uniform1f(u.uContrast, recipe.contrast);
    gl.uniform1f(u.uMatte, recipe.matte);
    gl.uniform1f(u.uSaturation, recipe.saturation);
    gl.uniform1f(u.uGrain, recipe.grain);
    gl.uniform1f(u.uGrainSize, recipe.grainSize);
    gl.uniform1f(u.uVignette, recipe.vignette);
    gl.uniform1f(u.uBypass, params.bypass ? 1 : 0);
    gl.uniform4f(u.uCrop, crop[0], crop[1], crop[2], crop[3]);
    gl.uniform1f(u.uZoom, params.zoom);
    gl.uniform1f(u.uMirror, params.mirror ? 1 : 0);
    gl.uniform2f(u.uResolution, width, height);
    gl.uniform1f(u.uTime, params.time);
    gl.uniform1f(u.uStampEnabled, params.stampOn && stampReady ? 1 : 0);
    gl.uniform4f(u.uStampRect, stamp.x, stamp.y, stamp.w, stamp.h);
    gl.uniform1f(u.uHasImage, hasImage ? 1 : 0);
    gl.uniform1f(u.uDigicam, params.digicam ?? 0);
    gl.uniform1f(u.uShadows, recipe.shadows);
    gl.uniform1f(u.uHighlights, recipe.highlights);
    gl.uniform1f(u.uVibrance, recipe.vibrance);
    gl.uniform1f(u.uTint, recipe.tint);
    gl.uniform1f(u.uHalation, recipe.halation);
    gl.uniform1f(u.uBloom, recipe.bloom);
    gl.uniform3f(u.uSplitShadow, recipe.splitShadow[0], recipe.splitShadow[1], recipe.splitShadow[2]);
    gl.uniform1f(u.uSplitShadowAmt, recipe.splitShadowAmt);
    gl.uniform3f(u.uSplitHighlight, recipe.splitHighlight[0], recipe.splitHighlight[1], recipe.splitHighlight[2]);
    gl.uniform1f(u.uSplitHighlightAmt, recipe.splitHighlightAmt);
  }
}

function coverCrop(srcW: number, srcH: number, dstAspect: number) {
  const srcAspect = srcW / Math.max(1, srcH);
  if (srcAspect > dstAspect) {
    const visible = dstAspect / srcAspect;
    const pad = (1 - visible) / 2;
    return [pad, 0, 1 - pad, 1];
  }
  const visible = srcAspect / dstAspect;
  const pad = (1 - visible) / 2;
  return [0, pad, 1, 1 - pad];
}

function linkProgram(gl: WebGL2RenderingContext, vert: string, frag: string) {
  const program = gl.createProgram();
  if (!program) throw new Error("셰이더 프로그램을 만들지 못했습니다.");
  const vs = compile(gl, gl.VERTEX_SHADER, vert);
  const fs = compile(gl, gl.FRAGMENT_SHADER, frag);
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(program) ?? "link failed";
    gl.deleteProgram(program);
    throw new Error(log);
  }
  return program;
}

function compile(gl: WebGL2RenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) throw new Error("셰이더를 만들지 못했습니다.");
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader) ?? "compile failed";
    gl.deleteShader(shader);
    throw new Error(log);
  }
  return shader;
}

function cacheUniforms(gl: WebGL2RenderingContext, program: WebGLProgram, names: string[]) {
  const uniforms: Record<string, WebGLUniformLocation | null> = {};
  for (const name of names) uniforms[name] = gl.getUniformLocation(program, name);
  return uniforms;
}

function createQuad(gl: WebGL2RenderingContext) {
  const vao = gl.createVertexArray();
  if (!vao) throw new Error("VAO를 만들지 못했습니다.");
  gl.bindVertexArray(vao);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);
  return vao;
}

function createTexture2D(gl: WebGL2RenderingContext) {
  const texture = gl.createTexture();
  if (!texture) throw new Error("텍스처를 만들지 못했습니다.");
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([12, 12, 12, 255]));
  return texture;
}

function createTexture3D(gl: WebGL2RenderingContext) {
  const texture = gl.createTexture();
  if (!texture) throw new Error("3D 텍스처를 만들지 못했습니다.");
  gl.bindTexture(gl.TEXTURE_3D, texture);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE);
  gl.texImage3D(
    gl.TEXTURE_3D,
    0,
    gl.RGBA,
    1,
    1,
    1,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    new Uint8Array([255, 255, 255, 255]),
  );
  return texture;
}
