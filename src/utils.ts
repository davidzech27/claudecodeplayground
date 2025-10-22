import type { Node, Edge, SimulationConfig } from './types';

export const DEFAULT_CONFIG: SimulationConfig = {
  repulsionStrength: 1000,
  attractionStrength: 0.1,
  damping: 0.6,
  restLength: 100,
  alpha: 1,
  alphaDecay: 0.02,
  velocityDecay: 0.4,
};

/**
 * Generate random nodes
 */
export function generateNodes(count: number, width: number, height: number): Node[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `node-${i}`,
    x: Math.random() * width,
    y: Math.random() * height,
    vx: 0,
    vy: 0,
    radius: 8,
    mass: 1,
  }));
}

/**
 * Generate random edges with varying strengths
 */
export function generateEdges(nodes: Node[], edgeProbability: number = 0.05): Edge[] {
  const edges: Edge[] = [];

  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      if (Math.random() < edgeProbability) {
        edges.push({
          source: nodes[i].id,
          target: nodes[j].id,
          strength: 0.2 + Math.random() * 0.8, // Random strength 0.2-1.0
        });
      }
    }
  }

  return edges;
}

/**
 * Generate a graph with clusters
 */
export function generateClusteredGraph(
  clusterCount: number,
  nodesPerCluster: number,
  width: number,
  height: number
): { nodes: Node[]; edges: Edge[] } {
  const nodes: Node[] = [];
  const edges: Edge[] = [];

  for (let c = 0; c < clusterCount; c++) {
    const centerX = (width / (clusterCount + 1)) * (c + 1);
    const centerY = height / 2;

    // Create nodes in cluster
    const clusterNodes: Node[] = [];
    for (let i = 0; i < nodesPerCluster; i++) {
      const node: Node = {
        id: `node-${c}-${i}`,
        x: centerX + (Math.random() - 0.5) * 100,
        y: centerY + (Math.random() - 0.5) * 100,
        vx: 0,
        vy: 0,
        radius: 8,
        mass: 1,
      };
      nodes.push(node);
      clusterNodes.push(node);
    }

    // Connect nodes within cluster (high strength)
    for (let i = 0; i < clusterNodes.length; i++) {
      for (let j = i + 1; j < clusterNodes.length; j++) {
        if (Math.random() < 0.3) {
          edges.push({
            source: clusterNodes[i].id,
            target: clusterNodes[j].id,
            strength: 0.8 + Math.random() * 0.2,
          });
        }
      }
    }
  }

  // Add inter-cluster edges (lower strength)
  for (let i = 0; i < clusterCount - 1; i++) {
    const node1 = nodes[i * nodesPerCluster + Math.floor(Math.random() * nodesPerCluster)];
    const node2 = nodes[(i + 1) * nodesPerCluster + Math.floor(Math.random() * nodesPerCluster)];
    edges.push({
      source: node1.id,
      target: node2.id,
      strength: 0.2 + Math.random() * 0.3,
    });
  }

  return { nodes, edges };
}

/**
 * Calculate distance between two points
 */
export function distance(x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  return Math.sqrt(dx * dx + dy * dy);
}

/**
 * Calculate distance squared (faster, no sqrt)
 */
export function distanceSquared(x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  return dx * dx + dy * dy;
}

/**
 * Format number for display
 */
export function formatNumber(num: number, decimals: number = 2): string {
  return num.toFixed(decimals);
}
