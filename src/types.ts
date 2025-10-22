export interface Node {
  id: string;
  x: number;
  y: number;
  vx?: number;
  vy?: number;
  fx?: number | null;  // Fixed position x (for dragging)
  fy?: number | null;  // Fixed position y (for dragging)
  radius?: number;
  mass?: number;
}

export interface Edge {
  source: string | Node;
  target: string | Node;
  strength: number;  // Edge weight/strength
}

export interface SimulationConfig {
  repulsionStrength: number;     // k1 for repulsion force
  attractionStrength: number;    // k2 for attraction force
  damping: number;               // Velocity damping (0-1)
  restLength: number;            // Ideal edge length
  alpha: number;                 // Simulation "heat" (0-1)
  alphaDecay: number;            // How quickly simulation cools
  velocityDecay: number;         // Velocity friction
}

export interface SimulationStats {
  fps: number;
  nodeCount: number;
  edgeCount: number;
  physicsTime: number;
  renderTime: number;
}
