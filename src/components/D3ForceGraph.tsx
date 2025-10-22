import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3-force';
import { select } from 'd3-selection';
import { drag as d3Drag } from 'd3-drag';
import type { Node, Edge, SimulationConfig, SimulationStats } from '../types';

interface D3ForceGraphProps {
  nodes: Node[];
  edges: Edge[];
  config: SimulationConfig;
  width: number;
  height: number;
  onStatsUpdate?: (stats: SimulationStats) => void;
}

export const D3ForceGraph: React.FC<D3ForceGraphProps> = ({
  nodes: initialNodes,
  edges: initialEdges,
  config,
  width,
  height,
  onStatsUpdate,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const simulationRef = useRef<d3.Simulation<Node, Edge> | null>(null);
  const nodesRef = useRef<Node[]>([]);
  const edgesRef = useRef<Edge[]>([]);
  const [stats, setStats] = useState<SimulationStats>({
    fps: 0,
    nodeCount: 0,
    edgeCount: 0,
    physicsTime: 0,
    renderTime: 0,
  });

  // Initialize simulation
  useEffect(() => {
    // Clone nodes and edges to avoid mutation
    nodesRef.current = initialNodes.map(n => ({ ...n }));
    edgesRef.current = initialEdges.map(e => ({ ...e }));

    // Create D3 force simulation
    const simulation = d3
      .forceSimulation<Node>(nodesRef.current)
      .force(
        'charge',
        d3.forceManyBody<Node>()
          .strength(-config.repulsionStrength)
          .theta(0.9) // Barnes-Hut approximation threshold (lower = more accurate, slower)
      )
      .force(
        'link',
        d3.forceLink<Node, Edge>(edgesRef.current)
          .id((d: any) => d.id)
          .distance(config.restLength)
          .strength((d: any) => config.attractionStrength * d.strength)
      )
      .force('center', d3.forceCenter(width / 2, height / 2))
      .alphaDecay(config.alphaDecay)
      .velocityDecay(config.velocityDecay)
      .on('tick', () => {
        render();
      });

    simulationRef.current = simulation;

    return () => {
      simulation.stop();
    };
  }, [initialNodes, initialEdges, width, height]);

  // Update simulation config
  useEffect(() => {
    if (!simulationRef.current) return;

    const simulation = simulationRef.current;

    // Update forces
    simulation.force(
      'charge',
      d3.forceManyBody<Node>()
        .strength(-config.repulsionStrength)
        .theta(0.9)
    );

    const linkForce = simulation.force('link') as d3.ForceLink<Node, Edge>;
    if (linkForce) {
      linkForce
        .distance(config.restLength)
        .strength((d: any) => config.attractionStrength * d.strength);
    }

    simulation
      .alphaDecay(config.alphaDecay)
      .velocityDecay(config.velocityDecay)
      .alpha(Math.max(simulation.alpha(), config.alpha))
      .restart();
  }, [config]);

  // Rendering function
  const render = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const renderStart = performance.now();

    // Clear canvas
    ctx.clearRect(0, 0, width, height);

    // Draw edges
    ctx.strokeStyle = '#999';
    ctx.lineWidth = 1;
    edgesRef.current.forEach((edge) => {
      const source = edge.source as Node;
      const target = edge.target as Node;

      // Edge opacity based on strength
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

    const renderEnd = performance.now();

    // Update stats
    const newStats = {
      fps: Math.round(1000 / (renderEnd - renderStart)),
      nodeCount: nodesRef.current.length,
      edgeCount: edgesRef.current.length,
      physicsTime: 0, // D3 handles physics internally
      renderTime: renderEnd - renderStart,
    };
    setStats(newStats);
    onStatsUpdate?.(newStats);
  };

  // Setup canvas dragging
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !simulationRef.current) return;

    const simulation = simulationRef.current;

    const dragSubject = (event: any) => {
      const [x, y] = [event.x, event.y];
      const node = nodesRef.current.find(
        (n) => Math.hypot(n.x - x, n.y - y) < (n.radius || 8)
      );
      return node;
    };

    const dragStarted = (event: any) => {
      if (!event.active) simulation.alphaTarget(0.3).restart();
      event.subject.fx = event.subject.x;
      event.subject.fy = event.subject.y;
    };

    const dragged = (event: any) => {
      event.subject.fx = event.x;
      event.subject.fy = event.y;
    };

    const dragEnded = (event: any) => {
      if (!event.active) simulation.alphaTarget(0);
      event.subject.fx = null;
      event.subject.fy = null;
    };

    const drag = d3Drag()
      .subject(dragSubject)
      .on('start', dragStarted)
      .on('drag', dragged)
      .on('end', dragEnded);

    select(canvas).call(drag as any);
  }, []);

  return (
    <div>
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        style={{ border: '1px solid #ccc', cursor: 'grab' }}
      />
      <div style={{ marginTop: '10px', fontSize: '12px', fontFamily: 'monospace' }}>
        <div><strong>D3-Force (Barnes-Hut)</strong></div>
        <div>Nodes: {stats.nodeCount} | Edges: {stats.edgeCount}</div>
        <div>Render: {stats.renderTime.toFixed(2)}ms | FPS: {stats.fps}</div>
      </div>
    </div>
  );
};
