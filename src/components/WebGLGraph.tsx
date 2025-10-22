import React, { useEffect, useRef, useState } from 'react';
import type { Node, Edge, SimulationConfig, SimulationStats } from '../types';
import { WebGLPhysics } from '../webgl/webglPhysics';
import {
  renderVertexShader,
  renderFragmentShader,
  edgeVertexShader,
  edgeFragmentShader,
} from '../webgl/shaders';

interface WebGLGraphProps {
  nodes: Node[];
  edges: Edge[];
  config: SimulationConfig;
  width: number;
  height: number;
  onStatsUpdate?: (stats: SimulationStats) => void;
}

export const WebGLGraph: React.FC<WebGLGraphProps> = ({
  nodes: initialNodes,
  edges: initialEdges,
  config,
  width,
  height,
  onStatsUpdate,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const physicsRef = useRef<WebGLPhysics | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const nodesRef = useRef<Node[]>([]);
  const edgesRef = useRef<Edge[]>([]);
  const draggedNodeRef = useRef<Node | null>(null);

  // WebGL rendering resources
  const glRef = useRef<WebGL2RenderingContext | null>(null);
  const nodeRenderProgramRef = useRef<WebGLProgram | null>(null);
  const edgeRenderProgramRef = useRef<WebGLProgram | null>(null);

  const [stats, setStats] = useState<SimulationStats>({
    fps: 0,
    nodeCount: 0,
    edgeCount: 0,
    physicsTime: 0,
    renderTime: 0,
  });

  // Initialize WebGL and physics
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext('webgl2');
    if (!gl) {
      console.error('WebGL 2 not supported');
      return;
    }

    glRef.current = gl;

    // Clone data
    nodesRef.current = initialNodes.map(n => ({ ...n }));
    edgesRef.current = initialEdges.map(e => ({ ...e }));

    // Resolve edge references
    const nodeMap = new Map<string, Node>();
    nodesRef.current.forEach(node => nodeMap.set(node.id, node));
    edgesRef.current.forEach(edge => {
      if (typeof edge.source === 'string') {
        edge.source = nodeMap.get(edge.source)!;
      }
      if (typeof edge.target === 'string') {
        edge.target = nodeMap.get(edge.target)!;
      }
    });

    // Create physics simulation
    const physics = new WebGLPhysics(
      gl,
      nodesRef.current,
      edgesRef.current,
      config,
      width,
      height
    );
    physicsRef.current = physics;

    // Create rendering programs
    nodeRenderProgramRef.current = createProgram(gl, renderVertexShader, renderFragmentShader);
    edgeRenderProgramRef.current = createProgram(gl, edgeVertexShader, edgeFragmentShader);

    // Set up WebGL state
    gl.viewport(0, 0, width, height);
    gl.clearColor(1, 1, 1, 1);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    // Start animation loop
    let lastTime = performance.now();
    let frameCount = 0;
    let lastFpsUpdate = lastTime;

    const animate = () => {
      const currentTime = performance.now();
      lastTime = currentTime;

      // Run physics
      physics.tick();

      // Render
      const renderStart = performance.now();
      render(gl);
      const renderEnd = performance.now();

      // Update stats
      frameCount++;
      if (currentTime - lastFpsUpdate > 1000) {
        const newStats = {
          fps: Math.round(frameCount / ((currentTime - lastFpsUpdate) / 1000)),
          nodeCount: nodesRef.current.length,
          edgeCount: edgesRef.current.length,
          physicsTime: physics.lastPhysicsTime,
          renderTime: renderEnd - renderStart,
        };
        setStats(newStats);
        onStatsUpdate?.(newStats);
        frameCount = 0;
        lastFpsUpdate = currentTime;
      }

      if (physics.isActive() || draggedNodeRef.current) {
        animationFrameRef.current = requestAnimationFrame(animate);
      }
    };

    animationFrameRef.current = requestAnimationFrame(animate);

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      physics.cleanup();
    };
  }, [initialNodes, initialEdges, width, height]);

  // Update config
  useEffect(() => {
    if (physicsRef.current) {
      physicsRef.current.updateConfig(config);

      if (!animationFrameRef.current && !physicsRef.current.isActive()) {
        physicsRef.current.reheat(config.alpha);

        const gl = glRef.current!;
        let lastTime = performance.now();
        let frameCount = 0;
        let lastFpsUpdate = lastTime;

        const animate = () => {
          const currentTime = performance.now();
          lastTime = currentTime;

          physicsRef.current!.tick();

          const renderStart = performance.now();
          render(gl);
          const renderEnd = performance.now();

          frameCount++;
          if (currentTime - lastFpsUpdate > 1000) {
            const newStats = {
              fps: Math.round(frameCount / ((currentTime - lastFpsUpdate) / 1000)),
              nodeCount: nodesRef.current.length,
              edgeCount: edgesRef.current.length,
              physicsTime: physicsRef.current!.lastPhysicsTime,
              renderTime: renderEnd - renderStart,
            };
            setStats(newStats);
            onStatsUpdate?.(newStats);
            frameCount = 0;
            lastFpsUpdate = currentTime;
          }

          if (physicsRef.current!.isActive() || draggedNodeRef.current) {
            animationFrameRef.current = requestAnimationFrame(animate);
          } else {
            animationFrameRef.current = null;
          }
        };

        animationFrameRef.current = requestAnimationFrame(animate);
      }
    }
  }, [config]);

  const createShader = (gl: WebGL2RenderingContext, type: number, source: string): WebGLShader | null => {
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
  };

  const createProgram = (gl: WebGL2RenderingContext, vertexSource: string, fragmentSource: string): WebGLProgram | null => {
    const vertexShader = createShader(gl, gl.VERTEX_SHADER, vertexSource);
    const fragmentShader = createShader(gl, gl.FRAGMENT_SHADER, fragmentSource);

    if (!vertexShader || !fragmentShader) return null;

    const program = gl.createProgram();
    if (!program) return null;

    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error('Program link error:', gl.getProgramInfoLog(program));
      gl.deleteProgram(program);
      return null;
    }

    return program;
  };

  const render = (gl: WebGL2RenderingContext) => {
    gl.clear(gl.COLOR_BUFFER_BIT);

    // Render edges
    renderEdges(gl);

    // Render nodes
    renderNodes(gl);
  };

  const renderEdges = (gl: WebGL2RenderingContext) => {
    const program = edgeRenderProgramRef.current;
    if (!program) return;

    gl.useProgram(program);

    // Create edge vertex data
    const edgeData: number[] = [];
    edgesRef.current.forEach(edge => {
      const source = edge.source as Node;
      const target = edge.target as Node;

      edgeData.push(source.x, source.y, edge.strength);
      edgeData.push(target.x, target.y, edge.strength);
    });

    const edgeBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, edgeBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(edgeData), gl.DYNAMIC_DRAW);

    const positionLoc = gl.getAttribLocation(program, 'a_position');
    const strengthLoc = gl.getAttribLocation(program, 'a_strength');

    gl.enableVertexAttribArray(positionLoc);
    gl.vertexAttribPointer(positionLoc, 2, gl.FLOAT, false, 12, 0);

    gl.enableVertexAttribArray(strengthLoc);
    gl.vertexAttribPointer(strengthLoc, 1, gl.FLOAT, false, 12, 8);

    const resolutionLoc = gl.getUniformLocation(program, 'u_resolution');
    gl.uniform2f(resolutionLoc, width, height);

    gl.drawArrays(gl.LINES, 0, edgesRef.current.length * 2);

    gl.deleteBuffer(edgeBuffer);
  };

  const renderNodes = (gl: WebGL2RenderingContext) => {
    const program = nodeRenderProgramRef.current;
    if (!program) return;

    gl.useProgram(program);

    // Create node vertex data
    const nodeData: number[] = [];
    nodesRef.current.forEach(node => {
      nodeData.push(
        node.x,
        node.y,
        node.radius || 8,
        node.fx != null ? 1 : 0
      );
    });

    const nodeBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, nodeBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(nodeData), gl.DYNAMIC_DRAW);

    const positionLoc = gl.getAttribLocation(program, 'a_position');
    const radiusLoc = gl.getAttribLocation(program, 'a_radius');
    const isFixedLoc = gl.getAttribLocation(program, 'a_isFixed');

    gl.enableVertexAttribArray(positionLoc);
    gl.vertexAttribPointer(positionLoc, 2, gl.FLOAT, false, 16, 0);

    gl.enableVertexAttribArray(radiusLoc);
    gl.vertexAttribPointer(radiusLoc, 1, gl.FLOAT, false, 16, 8);

    gl.enableVertexAttribArray(isFixedLoc);
    gl.vertexAttribPointer(isFixedLoc, 1, gl.FLOAT, false, 16, 12);

    const resolutionLoc = gl.getUniformLocation(program, 'u_resolution');
    gl.uniform2f(resolutionLoc, width, height);

    const nodeColorLoc = gl.getUniformLocation(program, 'u_nodeColor');
    gl.uniform3f(nodeColorLoc, 0.3, 0.8, 0.77); // #4ecdc4

    gl.drawArrays(gl.POINTS, 0, nodesRef.current.length);

    gl.deleteBuffer(nodeBuffer);
  };

  // Mouse handlers
  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const node = nodesRef.current.find(
      n => Math.hypot(n.x - x, n.y - y) < (n.radius || 8)
    );

    if (node) {
      draggedNodeRef.current = node;
      node.fx = node.x;
      node.fy = node.y;

      if (physicsRef.current) {
        physicsRef.current.reheat(0.3);

        if (!animationFrameRef.current) {
          const gl = glRef.current!;
          let frameCount = 0;
          let lastFpsUpdate = performance.now();

          const animate = () => {
            const currentTime = performance.now();
            physicsRef.current!.tick();
            const renderStart = performance.now();
            render(gl);
            const renderEnd = performance.now();

            frameCount++;
            if (currentTime - lastFpsUpdate > 1000) {
              setStats({
                fps: frameCount,
                nodeCount: nodesRef.current.length,
                edgeCount: edgesRef.current.length,
                physicsTime: physicsRef.current!.lastPhysicsTime,
                renderTime: renderEnd - renderStart,
              });
              frameCount = 0;
              lastFpsUpdate = currentTime;
            }

            if (physicsRef.current!.isActive() || draggedNodeRef.current) {
              animationFrameRef.current = requestAnimationFrame(animate);
            } else {
              animationFrameRef.current = null;
            }
          };

          animationFrameRef.current = requestAnimationFrame(animate);
        }
      }
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!draggedNodeRef.current) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    draggedNodeRef.current.fx = e.clientX - rect.left;
    draggedNodeRef.current.fy = e.clientY - rect.top;
    draggedNodeRef.current.x = draggedNodeRef.current.fx;
    draggedNodeRef.current.y = draggedNodeRef.current.fy;
  };

  const handleMouseUp = () => {
    if (draggedNodeRef.current) {
      draggedNodeRef.current.fx = null;
      draggedNodeRef.current.fy = null;
      draggedNodeRef.current = null;

      if (physicsRef.current) {
        physicsRef.current.reheat(0.1);
      }
    }
  };

  return (
    <div>
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        style={{ border: '1px solid #ccc', cursor: 'grab' }}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      />
      <div style={{ marginTop: '10px', fontSize: '12px', fontFamily: 'monospace' }}>
        <div><strong>WebGL (GPU-Accelerated)</strong></div>
        <div>Nodes: {stats.nodeCount} | Edges: {stats.edgeCount}</div>
        <div>Physics: {stats.physicsTime.toFixed(2)}ms | Render: {stats.renderTime.toFixed(2)}ms</div>
        <div>FPS: {stats.fps}</div>
      </div>
    </div>
  );
};
