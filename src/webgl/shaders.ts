/**
 * Vertex shader for computing forces
 * This runs once per node and calculates repulsion from all other nodes
 */
export const forceComputeVertexShader = `#version 300 es
precision highp float;

// Input: current node position and velocity
in vec2 a_position;
in vec2 a_velocity;
in float a_mass;

// All node positions (as a texture)
uniform sampler2D u_positions;
uniform int u_nodeCount;
uniform float u_repulsionStrength;
uniform float u_alpha;
uniform float u_damping;
uniform float u_velocityDecay;
uniform vec2 u_bounds;

// Output: new velocity
out vec2 v_velocity;
out vec2 v_position;

// Get position of node at index
vec2 getNodePosition(int index) {
  int texWidth = textureSize(u_positions, 0).x;
  int x = index % texWidth;
  int y = index / texWidth;
  return texelFetch(u_positions, ivec2(x, y), 0).xy;
}

void main() {
  vec2 force = vec2(0.0, 0.0);

  // Calculate repulsion from all other nodes
  for (int i = 0; i < u_nodeCount; i++) {
    vec2 otherPos = getNodePosition(i);
    vec2 delta = a_position - otherPos;
    float distSq = dot(delta, delta);

    // Avoid self-interaction and division by zero
    if (distSq > 0.1) {
      float dist = sqrt(distSq);
      float repulsion = u_repulsionStrength * a_mass / (distSq + 1.0);
      force += (delta / dist) * repulsion;
    }
  }

  // Update velocity with force and damping
  vec2 newVelocity = (a_velocity + force * u_alpha) * u_damping;
  newVelocity *= (1.0 - u_velocityDecay);

  // Update position
  vec2 newPosition = a_position + newVelocity;

  // Soft boundaries
  float margin = 50.0;
  if (newPosition.x < margin) {
    newPosition.x = margin;
    newVelocity.x *= -0.5;
  } else if (newPosition.x > u_bounds.x - margin) {
    newPosition.x = u_bounds.x - margin;
    newVelocity.x *= -0.5;
  }
  if (newPosition.y < margin) {
    newPosition.y = margin;
    newVelocity.y *= -0.5;
  } else if (newPosition.y > u_bounds.y - margin) {
    newPosition.y = u_bounds.y - margin;
    newVelocity.y *= -0.5;
  }

  v_velocity = newVelocity;
  v_position = newPosition;

  // Required for transform feedback
  gl_Position = vec4(0.0, 0.0, 0.0, 1.0);
  gl_PointSize = 1.0;
}
`;

/**
 * Fragment shader (not used for computation, but required)
 */
export const forceComputeFragmentShader = `#version 300 es
precision highp float;
out vec4 fragColor;

void main() {
  fragColor = vec4(1.0);
}
`;

/**
 * Vertex shader for rendering nodes
 */
export const renderVertexShader = `#version 300 es
precision highp float;

in vec2 a_position;
in float a_radius;
in float a_isFixed;

uniform vec2 u_resolution;
uniform float u_pointSize;

void main() {
  // Convert from pixel coordinates to clip space
  vec2 clipSpace = (a_position / u_resolution) * 2.0 - 1.0;
  gl_Position = vec4(clipSpace * vec2(1, -1), 0.0, 1.0);
  gl_PointSize = a_radius * 2.0;
}
`;

/**
 * Fragment shader for rendering nodes
 */
export const renderFragmentShader = `#version 300 es
precision highp float;

in float v_isFixed;
out vec4 fragColor;

uniform vec3 u_nodeColor;
uniform vec3 u_fixedNodeColor;

void main() {
  // Draw circular nodes
  vec2 coord = gl_PointCoord - vec2(0.5);
  float dist = length(coord);

  if (dist > 0.5) {
    discard;
  }

  // Smooth edge
  float alpha = 1.0 - smoothstep(0.4, 0.5, dist);

  // White border
  if (dist > 0.35) {
    fragColor = vec4(1.0, 1.0, 1.0, alpha);
  } else {
    fragColor = vec4(u_nodeColor, alpha);
  }
}
`;

/**
 * Vertex shader for rendering edges
 */
export const edgeVertexShader = `#version 300 es
precision highp float;

in vec2 a_position;
in float a_strength;

uniform vec2 u_resolution;

out float v_strength;

void main() {
  vec2 clipSpace = (a_position / u_resolution) * 2.0 - 1.0;
  gl_Position = vec4(clipSpace * vec2(1, -1), 0.0, 1.0);
  v_strength = a_strength;
}
`;

/**
 * Fragment shader for rendering edges
 */
export const edgeFragmentShader = `#version 300 es
precision highp float;

in float v_strength;
out vec4 fragColor;

void main() {
  float alpha = 0.3 + v_strength * 0.7;
  fragColor = vec4(0.6, 0.6, 0.6, alpha);
}
`;
