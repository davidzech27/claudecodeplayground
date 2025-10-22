import React, { useEffect, useRef, useState } from 'react';
import { Node, Edge, SimulationConfig, SimulationStats } from '../types';
import { PhysicsSimulation } from '../physics/simulation';

interface CustomBarnesHutGraphProps {
  nodes: Node[];
  edges: Edge[];
  config: SimulationConfig;
  width: number;
  height: number;
  onStatsUpdate?: (stats: SimulationStats) => void;
}

export const CustomBarnesHutGraph: React.FC<CustomBarnesHutGraphProps> = ({
  nodes: initialNodes,
  edges: initialEdges,
  config,
  width,
  height,
  onStatsUpdate,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const simulationRef = useRef<PhysicsSimulation | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const nodesRef = useRef<Node[]>([]);
  const edgesRef = useRef<Edge[]>([]);
  const draggedNodeRef = useRef<Node | null>(null);
  const [stats, setStats] = useState<SimulationStats>({
    fps: 0,
    nodeCount: 0,
    edgeCount: 0,
    physicsTime: 0,
    renderTime: 0,
  });

  // Initialize simulation
  useEffect(() => {
    // Clone nodes and edges
    nodesRef.current = initialNodes.map(n => ({ ...n }));
    edgesRef.current = initialEdges.map(e => ({ ...e }));

    // Create physics simulation
    const simulation = new PhysicsSimulation(
      nodesRef.current,
      edgesRef.current,
      config,
      width,
      height
    );

    simulationRef.current = simulation;

    // Start animation loop
    let lastTime = performance.now();
    let frameCount = 0;
    let lastFpsUpdate = lastTime;

    const animate = () => {
      const currentTime = performance.now();
      const deltaTime = currentTime - lastTime;
      lastTime = currentTime;

      // Run physics simulation
      simulation.tick();

      // Render
      const renderStart = performance.now();
      render();
      const renderEnd = performance.now();

      // Calculate FPS
      frameCount++;
      if (currentTime - lastFpsUpdate > 1000) {
        const newStats = {
          fps: Math.round(frameCount / ((currentTime - lastFpsUpdate) / 1000)),
          nodeCount: nodesRef.current.length,
          edgeCount: edgesRef.current.length,
          physicsTime: simulation.lastPhysicsTime,
          renderTime: renderEnd - renderStart,
        };
        setStats(newStats);
        onStatsUpdate?.(newStats);
        frameCount = 0;
        lastFpsUpdate = currentTime;
      }

      // Continue animation if simulation is active or if a node is being dragged
      if (simulation.isActive() || draggedNodeRef.current) {
        animationFrameRef.current = requestAnimationFrame(animate);
      }
    };

    animationFrameRef.current = requestAnimationFrame(animate);

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [initialNodes, initialEdges, width, height]);

  // Update simulation config
  useEffect(() => {
    if (simulationRef.current) {
      simulationRef.current.updateConfig(config);

      // Restart animation if not running
      if (!animationFrameRef.current && !simulationRef.current.isActive()) {
        simulationRef.current.reheat(config.alpha);

        let lastTime = performance.now();
        let frameCount = 0;
        let lastFpsUpdate = lastTime;

        const animate = () => {
          const currentTime = performance.now();
          lastTime = currentTime;

          simulationRef.current!.tick();

          const renderStart = performance.now();
          render();
          const renderEnd = performance.now();

          frameCount++;
          if (currentTime - lastFpsUpdate > 1000) {
            const newStats = {
              fps: Math.round(frameCount / ((currentTime - lastFpsUpdate) / 1000)),
              nodeCount: nodesRef.current.length,
              edgeCount: edgesRef.current.length,
              physicsTime: simulationRef.current!.lastPhysicsTime,
              renderTime: renderEnd - renderStart,
            };
            setStats(newStats);
            onStatsUpdate?.(newStats);
            frameCount = 0;
            lastFpsUpdate = currentTime;
          }

          if (simulationRef.current!.isActive() || draggedNodeRef.current) {
            animationFrameRef.current = requestAnimationFrame(animate);
          }
        };

        animationFrameRef.current = requestAnimationFrame(animate);
      }
    }
  }, [config]);

  // Rendering function
  const render = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear canvas
    ctx.clearRect(0, 0, width, height);

    // Draw edges
    ctx.strokeStyle = '#999';
    edgesRef.current.forEach((edge) => {
      const source = edge.source as Node;
      const target = edge.target as Node;

      ctx.globalAlpha = 0.3 + edge.strength * 0.7;
      ctx.lineWidth = edge.strength * 2;

      ctx.beginPath();
      ctx.moveTo(source.x, source.y);
      ctx.lineTo(target.x, target.y);
      ctx.stroke();
    });

    ctx.globalAlpha = 1;

    // Draw nodes
    nodesRef.current.forEach((node) => {
      ctx.beginPath();
      ctx.arc(node.x, node.y, node.radius || 8, 0, 2 * Math.PI);
      ctx.fillStyle = node.fx != null ? '#ff6b6b' : '#4ecdc4';
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.stroke();
    });
  };

  // Mouse event handlers for dragging
  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // Find node under cursor
    const node = nodesRef.current.find(
      (n) => Math.hypot(n.x - x, n.y - y) < (n.radius || 8)
    );

    if (node) {
      draggedNodeRef.current = node;
      node.fx = node.x;
      node.fy = node.y;

      // Reheat simulation
      if (simulationRef.current) {
        simulationRef.current.reheat(0.3);

        // Restart animation if not running
        if (!animationFrameRef.current) {
          let lastTime = performance.now();
          let frameCount = 0;
          let lastFpsUpdate = lastTime;

          const animate = () => {
            const currentTime = performance.now();
            lastTime = currentTime;

            simulationRef.current!.tick();

            const renderStart = performance.now();
            render();
            const renderEnd = performance.now();

            frameCount++;
            if (currentTime - lastFpsUpdate > 1000) {
              const newStats = {
                fps: Math.round(frameCount / ((currentTime - lastFpsUpdate) / 1000)),
                nodeCount: nodesRef.current.length,
                edgeCount: edgesRef.current.length,
                physicsTime: simulationRef.current!.lastPhysicsTime,
                renderTime: renderEnd - renderStart,
              };
              setStats(newStats);
              onStatsUpdate?.(newStats);
              frameCount = 0;
              lastFpsUpdate = currentTime;
            }

            if (simulationRef.current!.isActive() || draggedNodeRef.current) {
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
  };

  const handleMouseUp = () => {
    if (draggedNodeRef.current) {
      draggedNodeRef.current.fx = null;
      draggedNodeRef.current.fy = null;
      draggedNodeRef.current = null;

      if (simulationRef.current) {
        simulationRef.current.reheat(0.1);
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
        <div><strong>Custom Barnes-Hut</strong></div>
        <div>Nodes: {stats.nodeCount} | Edges: {stats.edgeCount}</div>
        <div>Physics: {stats.physicsTime.toFixed(2)}ms | Render: {stats.renderTime.toFixed(2)}ms</div>
        <div>FPS: {stats.fps}</div>
      </div>
    </div>
  );
};
