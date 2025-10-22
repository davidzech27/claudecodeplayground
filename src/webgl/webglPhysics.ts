import type { Node, Edge, SimulationConfig } from '../types';
import {
  forceComputeVertexShader,
  forceComputeFragmentShader,
} from './shaders';

export class WebGLPhysics {
  private gl: WebGL2RenderingContext;
  private nodes: Node[];
  // @ts-expect-error - Reserved for future attraction force implementation
  private _edges: Edge[];
  private config: SimulationConfig;
  private width: number;
  private height: number;

  // WebGL resources
  private computeProgram: WebGLProgram | null = null;
  private positionBuffer: WebGLBuffer | null = null;
  private velocityBuffer: WebGLBuffer | null = null;
  private massBuffer: WebGLBuffer | null = null;
  private positionTexture: WebGLTexture | null = null;
  private transformFeedback: WebGLTransformFeedback | null = null;
  private vao: WebGLVertexArrayObject | null = null;

  // Double buffering for transform feedback
  private outputPositionBuffer: WebGLBuffer | null = null;
  private outputVelocityBuffer: WebGLBuffer | null = null;

  public lastPhysicsTime: number = 0;
  private alpha: number = 1;

  constructor(
    gl: WebGL2RenderingContext,
    nodes: Node[],
    edges: Edge[],
    config: SimulationConfig,
    width: number,
    height: number
  ) {
    this.gl = gl;
    this.nodes = nodes;
    this._edges = edges;
    this.config = config;
    this.width = width;
    this.height = height;
    this.alpha = config.alpha;

    this.initialize();
  }

  private initialize(): void {
    // Create compute shader program
    this.computeProgram = this.createProgram(
      forceComputeVertexShader,
      forceComputeFragmentShader,
      ['v_velocity', 'v_position']
    );

    if (!this.computeProgram) {
      throw new Error('Failed to create compute program');
    }

    // Create buffers
    this.createBuffers();
  }

  private createShader(type: number, source: string): WebGLShader | null {
    const gl = this.gl;
    const shader = gl.createShader(type);
    if (!shader) return null;

    gl.shaderSource(shader, source);
    gl.compileShader(shader);

    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error('Shader compile error:', gl.getShaderInfoLog(shader));
      gl.deleteShader(shader);
      return null;
    }

    return shader;
  }

  private createProgram(
    vertexSource: string,
    fragmentSource: string,
    transformFeedbackVaryings?: string[]
  ): WebGLProgram | null {
    const gl = this.gl;

    const vertexShader = this.createShader(gl.VERTEX_SHADER, vertexSource);
    const fragmentShader = this.createShader(gl.FRAGMENT_SHADER, fragmentSource);

    if (!vertexShader || !fragmentShader) return null;

    const program = gl.createProgram();
    if (!program) return null;

    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);

    // Set up transform feedback varyings before linking
    if (transformFeedbackVaryings) {
      gl.transformFeedbackVaryings(
        program,
        transformFeedbackVaryings,
        gl.SEPARATE_ATTRIBS
      );
    }

    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error('Program link error:', gl.getProgramInfoLog(program));
      gl.deleteProgram(program);
      return null;
    }

    return program;
  }

  private createBuffers(): void {
    const gl = this.gl;

    // Extract node data
    const positions = new Float32Array(this.nodes.length * 2);
    const velocities = new Float32Array(this.nodes.length * 2);
    const masses = new Float32Array(this.nodes.length);

    this.nodes.forEach((node, i) => {
      positions[i * 2] = node.x;
      positions[i * 2 + 1] = node.y;
      velocities[i * 2] = node.vx || 0;
      velocities[i * 2 + 1] = node.vy || 0;
      masses[i] = node.mass || 1;
    });

    // Create input buffers
    this.positionBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.positionBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, positions, gl.DYNAMIC_DRAW);

    this.velocityBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.velocityBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, velocities, gl.DYNAMIC_DRAW);

    this.massBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.massBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, masses, gl.STATIC_DRAW);

    // Create output buffers for transform feedback
    this.outputVelocityBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.outputVelocityBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, velocities.byteLength, gl.DYNAMIC_DRAW);

    this.outputPositionBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.outputPositionBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, positions.byteLength, gl.DYNAMIC_DRAW);

    // Create position texture for reading in shader
    this.updatePositionTexture(positions);

    // Create VAO
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);

    // Set up vertex attributes
    const positionLoc = gl.getAttribLocation(this.computeProgram!, 'a_position');
    gl.bindBuffer(gl.ARRAY_BUFFER, this.positionBuffer);
    gl.enableVertexAttribArray(positionLoc);
    gl.vertexAttribPointer(positionLoc, 2, gl.FLOAT, false, 0, 0);

    const velocityLoc = gl.getAttribLocation(this.computeProgram!, 'a_velocity');
    gl.bindBuffer(gl.ARRAY_BUFFER, this.velocityBuffer);
    gl.enableVertexAttribArray(velocityLoc);
    gl.vertexAttribPointer(velocityLoc, 2, gl.FLOAT, false, 0, 0);

    const massLoc = gl.getAttribLocation(this.computeProgram!, 'a_mass');
    gl.bindBuffer(gl.ARRAY_BUFFER, this.massBuffer);
    gl.enableVertexAttribArray(massLoc);
    gl.vertexAttribPointer(massLoc, 1, gl.FLOAT, false, 0, 0);

    // Create transform feedback
    this.transformFeedback = gl.createTransformFeedback();
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, this.transformFeedback);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, this.outputVelocityBuffer);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 1, this.outputPositionBuffer);

    gl.bindVertexArray(null);
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
  }

  private updatePositionTexture(positions: Float32Array): void {
    const gl = this.gl;

    // Calculate texture size (power of 2 or as needed)
    const texSize = Math.ceil(Math.sqrt(this.nodes.length));

    // Create texture data
    const texData = new Float32Array(texSize * texSize * 4);
    for (let i = 0; i < this.nodes.length; i++) {
      texData[i * 4] = positions[i * 2];
      texData[i * 4 + 1] = positions[i * 2 + 1];
    }

    if (!this.positionTexture) {
      this.positionTexture = gl.createTexture();
    }

    gl.bindTexture(gl.TEXTURE_2D, this.positionTexture);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA32F,
      texSize,
      texSize,
      0,
      gl.RGBA,
      gl.FLOAT,
      texData
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  tick(): void {
    const startTime = performance.now();
    const gl = this.gl;

    if (!this.computeProgram || !this.vao || !this.transformFeedback) return;

    // Decay alpha
    this.alpha *= 1 - this.config.alphaDecay;

    gl.useProgram(this.computeProgram);
    gl.bindVertexArray(this.vao);

    // Set uniforms
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.positionTexture);
    gl.uniform1i(gl.getUniformLocation(this.computeProgram, 'u_positions'), 0);
    gl.uniform1i(gl.getUniformLocation(this.computeProgram, 'u_nodeCount'), this.nodes.length);
    gl.uniform1f(gl.getUniformLocation(this.computeProgram, 'u_repulsionStrength'), this.config.repulsionStrength);
    gl.uniform1f(gl.getUniformLocation(this.computeProgram, 'u_alpha'), this.alpha);
    gl.uniform1f(gl.getUniformLocation(this.computeProgram, 'u_damping'), this.config.damping);
    gl.uniform1f(gl.getUniformLocation(this.computeProgram, 'u_velocityDecay'), this.config.velocityDecay);
    gl.uniform2f(gl.getUniformLocation(this.computeProgram, 'u_bounds'), this.width, this.height);

    // Run transform feedback
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, this.transformFeedback);
    gl.enable(gl.RASTERIZER_DISCARD);
    gl.beginTransformFeedback(gl.POINTS);
    gl.drawArrays(gl.POINTS, 0, this.nodes.length);
    gl.endTransformFeedback();
    gl.disable(gl.RASTERIZER_DISCARD);

    // Swap buffers
    [this.velocityBuffer, this.outputVelocityBuffer] = [this.outputVelocityBuffer, this.velocityBuffer];
    [this.positionBuffer, this.outputPositionBuffer] = [this.outputPositionBuffer, this.positionBuffer];

    // Read back positions for edge rendering
    gl.bindBuffer(gl.ARRAY_BUFFER, this.positionBuffer);
    const positions = new Float32Array(this.nodes.length * 2);
    gl.getBufferSubData(gl.ARRAY_BUFFER, 0, positions);

    // Update node positions
    this.nodes.forEach((node, i) => {
      node.x = positions[i * 2];
      node.y = positions[i * 2 + 1];
    });

    // Update position texture for next iteration
    this.updatePositionTexture(positions);

    // Re-bind buffers to VAO for next frame
    gl.bindVertexArray(this.vao);
    const positionLoc = gl.getAttribLocation(this.computeProgram, 'a_position');
    gl.bindBuffer(gl.ARRAY_BUFFER, this.positionBuffer);
    gl.enableVertexAttribArray(positionLoc);
    gl.vertexAttribPointer(positionLoc, 2, gl.FLOAT, false, 0, 0);

    const velocityLoc = gl.getAttribLocation(this.computeProgram, 'a_velocity');
    gl.bindBuffer(gl.ARRAY_BUFFER, this.velocityBuffer);
    gl.enableVertexAttribArray(velocityLoc);
    gl.vertexAttribPointer(velocityLoc, 2, gl.FLOAT, false, 0, 0);

    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, this.transformFeedback);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, this.outputVelocityBuffer);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 1, this.outputPositionBuffer);

    gl.bindVertexArray(null);
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);

    this.lastPhysicsTime = performance.now() - startTime;
  }

  isActive(): boolean {
    return this.alpha > 0.01;
  }

  reheat(alpha: number = 1): void {
    this.alpha = alpha;
  }

  updateConfig(config: Partial<SimulationConfig>): void {
    this.config = { ...this.config, ...config };
    if (config.alpha !== undefined) {
      this.alpha = Math.max(this.alpha, config.alpha);
    }
  }

  cleanup(): void {
    const gl = this.gl;
    if (this.computeProgram) gl.deleteProgram(this.computeProgram);
    if (this.positionBuffer) gl.deleteBuffer(this.positionBuffer);
    if (this.velocityBuffer) gl.deleteBuffer(this.velocityBuffer);
    if (this.massBuffer) gl.deleteBuffer(this.massBuffer);
    if (this.outputPositionBuffer) gl.deleteBuffer(this.outputPositionBuffer);
    if (this.outputVelocityBuffer) gl.deleteBuffer(this.outputVelocityBuffer);
    if (this.positionTexture) gl.deleteTexture(this.positionTexture);
    if (this.transformFeedback) gl.deleteTransformFeedback(this.transformFeedback);
    if (this.vao) gl.deleteVertexArray(this.vao);
  }
}
