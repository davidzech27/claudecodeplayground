import type { Node } from '../types';

/**
 * Represents a rectangular region in 2D space
 */
export class Quad {
  x: number;
  y: number;
  width: number;
  height: number;

  constructor(x: number, y: number, width: number, height: number) {
    this.x = x;
    this.y = y;
    this.width = width;
    this.height = height;
  }

  contains(node: Node): boolean {
    return (
      node.x >= this.x &&
      node.x < this.x + this.width &&
      node.y >= this.y &&
      node.y < this.y + this.height
    );
  }
}

/**
 * A node in the Barnes-Hut quadtree
 */
export class QuadNode {
  // Center of mass
  centerX: number = 0;
  centerY: number = 0;
  totalMass: number = 0;

  // Children quadrants (NW, NE, SW, SE)
  nw: QuadNode | null = null;
  ne: QuadNode | null = null;
  sw: QuadNode | null = null;
  se: QuadNode | null = null;

  // If this is a leaf node, it contains one body
  body: Node | null = null;

  boundary: Quad;

  constructor(boundary: Quad) {
    this.boundary = boundary;
  }

  /**
   * Check if this is a leaf node (has no children)
   */
  isLeaf(): boolean {
    return this.nw === null;
  }

  /**
   * Insert a node into the quadtree
   */
  insert(node: Node): boolean {
    // Ignore nodes outside boundary
    if (!this.boundary.contains(node)) {
      return false;
    }

    // If this is a leaf node
    if (this.body === null && this.isLeaf()) {
      this.body = node;
      this.centerX = node.x;
      this.centerY = node.y;
      this.totalMass = node.mass || 1;
      return true;
    }

    // This node already has a body, need to subdivide
    if (this.isLeaf()) {
      this.subdivide();

      // Re-insert the existing body
      const existingBody = this.body;
      this.body = null;
      this.insertIntoChild(existingBody!);
    }

    // Insert new node into appropriate child
    this.insertIntoChild(node);

    // Update center of mass
    const nodeMass = node.mass || 1;
    this.centerX = (this.centerX * this.totalMass + node.x * nodeMass) / (this.totalMass + nodeMass);
    this.centerY = (this.centerY * this.totalMass + node.y * nodeMass) / (this.totalMass + nodeMass);
    this.totalMass += nodeMass;

    return true;
  }

  /**
   * Subdivide this node into 4 quadrants
   */
  private subdivide(): void {
    const x = this.boundary.x;
    const y = this.boundary.y;
    const w = this.boundary.width / 2;
    const h = this.boundary.height / 2;

    this.nw = new QuadNode(new Quad(x, y, w, h));
    this.ne = new QuadNode(new Quad(x + w, y, w, h));
    this.sw = new QuadNode(new Quad(x, y + h, w, h));
    this.se = new QuadNode(new Quad(x + w, y + h, w, h));
  }

  /**
   * Insert a node into the appropriate child quadrant
   */
  private insertIntoChild(node: Node): void {
    if (this.nw!.boundary.contains(node)) this.nw!.insert(node);
    else if (this.ne!.boundary.contains(node)) this.ne!.insert(node);
    else if (this.sw!.boundary.contains(node)) this.sw!.insert(node);
    else if (this.se!.boundary.contains(node)) this.se!.insert(node);
  }

  /**
   * Calculate repulsion force on a node using Barnes-Hut approximation
   * @param node The node to calculate force on
   * @param theta The Barnes-Hut threshold (typically 0.5-1.0)
   * @param strength The repulsion strength coefficient
   * @returns [forceX, forceY]
   */
  calculateForce(
    node: Node,
    theta: number = 0.5,
    strength: number = 1000
  ): [number, number] {
    if (this.totalMass === 0) {
      return [0, 0];
    }

    const dx = this.centerX - node.x;
    const dy = this.centerY - node.y;
    const distanceSquared = dx * dx + dy * dy;

    // Avoid self-interaction
    if (distanceSquared === 0) {
      return [0, 0];
    }

    const size = this.boundary.width;

    // Barnes-Hut criterion: if s/d < theta, treat as single body
    if (this.isLeaf() || size * size / distanceSquared < theta * theta) {
      // Calculate repulsive force (Coulomb's law)
      // F = k * q1 * q2 / r^2
      const distance = Math.sqrt(distanceSquared);
      const force = (strength * (node.mass || 1) * this.totalMass) / (distanceSquared + 1); // +1 to avoid infinity

      return [(dx / distance) * force, (dy / distance) * force];
    }

    // Otherwise, recursively calculate force from children
    let forceX = 0;
    let forceY = 0;

    if (this.nw) {
      const [fx, fy] = this.nw.calculateForce(node, theta, strength);
      forceX += fx;
      forceY += fy;
    }
    if (this.ne) {
      const [fx, fy] = this.ne.calculateForce(node, theta, strength);
      forceX += fx;
      forceY += fy;
    }
    if (this.sw) {
      const [fx, fy] = this.sw.calculateForce(node, theta, strength);
      forceX += fx;
      forceY += fy;
    }
    if (this.se) {
      const [fx, fy] = this.se.calculateForce(node, theta, strength);
      forceX += fx;
      forceY += fy;
    }

    return [forceX, forceY];
  }
}

/**
 * Barnes-Hut Quadtree for efficient force calculation
 */
export class Quadtree {
  public root: QuadNode;

  constructor(boundary: Quad) {
    this.root = new QuadNode(boundary);
  }

  /**
   * Insert a node into the quadtree
   */
  insert(node: Node): void {
    this.root.insert(node);
  }

  /**
   * Calculate the total repulsive force on a node from all other nodes
   */
  calculateForce(node: Node, theta: number = 0.5, strength: number = 1000): [number, number] {
    return this.root.calculateForce(node, theta, strength);
  }
}
