import type { Node, Edge, SimulationConfig } from '../types';
import { Quadtree, Quad } from './quadtree';

export class PhysicsSimulation {
  private nodes: Node[];
  private edges: Edge[];
  private config: SimulationConfig;
  private alpha: number;
  private width: number;
  private height: number;

  // Performance tracking
  public lastPhysicsTime: number = 0;

  constructor(
    nodes: Node[],
    edges: Edge[],
    config: SimulationConfig,
    width: number,
    height: number
  ) {
    this.nodes = nodes;
    this.edges = edges;
    this.config = config;
    this.alpha = config.alpha;
    this.width = width;
    this.height = height;

    // Initialize velocities if not set
    this.nodes.forEach(node => {
      if (node.vx === undefined) node.vx = 0;
      if (node.vy === undefined) node.vy = 0;
    });

    // Resolve edge references
    this.resolveEdgeReferences();
  }

  /**
   * Convert edge string IDs to node references
   */
  private resolveEdgeReferences(): void {
    const nodeMap = new Map<string, Node>();
    this.nodes.forEach(node => nodeMap.set(node.id, node));

    this.edges.forEach(edge => {
      if (typeof edge.source === 'string') {
        edge.source = nodeMap.get(edge.source)!;
      }
      if (typeof edge.target === 'string') {
        edge.target = nodeMap.get(edge.target)!;
      }
    });
  }

  /**
   * Update simulation configuration
   */
  updateConfig(config: Partial<SimulationConfig>): void {
    this.config = { ...this.config, ...config };
    if (config.alpha !== undefined) {
      this.alpha = Math.max(this.alpha, config.alpha);
    }
  }

  /**
   * Perform one simulation step
   */
  tick(): void {
    const startTime = performance.now();

    // Decay alpha (cooling)
    this.alpha *= 1 - this.config.alphaDecay;

    // Build quadtree for repulsion force calculation
    const quadtree = new Quadtree(new Quad(0, 0, this.width, this.height));
    this.nodes.forEach(node => quadtree.insert(node));

    // Calculate forces for each node
    this.nodes.forEach(node => {
      // Skip fixed nodes
      if (node.fx !== null && node.fx !== undefined) return;

      let forceX = 0;
      let forceY = 0;

      // 1. Repulsion force (from quadtree using Barnes-Hut)
      const [repulseX, repulseY] = quadtree.calculateForce(
        node,
        0.5, // theta parameter for Barnes-Hut
        this.config.repulsionStrength
      );
      forceX -= repulseX; // Repulsion pushes away, so negative
      forceY -= repulseY;

      // Apply forces
      node.vx = (node.vx! + forceX * this.alpha) * this.config.damping;
      node.vy = (node.vy! + forceY * this.alpha) * this.config.damping;
    });

    // 2. Attraction force (from edges)
    this.edges.forEach(edge => {
      const source = edge.source as Node;
      const target = edge.target as Node;

      const dx = target.x - source.x;
      const dy = target.y - source.y;
      const distance = Math.sqrt(dx * dx + dy * dy);

      if (distance === 0) return;

      // Hooke's law: F = k * (distance - restLength)
      const force = this.config.attractionStrength * edge.strength * (distance - this.config.restLength);

      const fx = (dx / distance) * force * this.alpha;
      const fy = (dy / distance) * force * this.alpha;

      // Apply to both nodes (Newton's 3rd law)
      if (source.fx === null || source.fx === undefined) {
        source.vx! += fx;
        source.vy! += fy;
      }
      if (target.fx === null || target.fx === undefined) {
        target.vx! -= fx;
        target.vy! -= fy;
      }
    });

    // 3. Update positions based on velocities
    this.nodes.forEach(node => {
      // Skip fixed nodes
      if (node.fx !== null && node.fx !== undefined) {
        node.x = node.fx;
        node.y = node.fy!;
        node.vx = 0;
        node.vy = 0;
        return;
      }

      // Apply velocity decay
      node.vx! *= 1 - this.config.velocityDecay;
      node.vy! *= 1 - this.config.velocityDecay;

      // Update positions
      node.x += node.vx!;
      node.y += node.vy!;

      // Keep nodes in bounds with soft boundary
      const margin = 50;
      if (node.x < margin) {
        node.x = margin;
        node.vx! *= -0.5;
      } else if (node.x > this.width - margin) {
        node.x = this.width - margin;
        node.vx! *= -0.5;
      }
      if (node.y < margin) {
        node.y = margin;
        node.vy! *= -0.5;
      } else if (node.y > this.height - margin) {
        node.y = this.height - margin;
        node.vy! *= -0.5;
      }
    });

    this.lastPhysicsTime = performance.now() - startTime;
  }

  /**
   * Get current alpha value
   */
  getAlpha(): number {
    return this.alpha;
  }

  /**
   * Set alpha and restart simulation
   */
  reheat(alpha: number = 1): void {
    this.alpha = alpha;
  }

  /**
   * Check if simulation is still active
   */
  isActive(): boolean {
    return this.alpha > 0.01;
  }
}
