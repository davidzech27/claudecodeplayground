# Force-Directed Graph Simulation - Three Approaches

A comprehensive comparison of three different approaches to implementing force-directed graph layouts in React:

1. **D3-Force** - Using D3's built-in Barnes-Hut implementation
2. **Custom Barnes-Hut** - From-scratch quadtree implementation
3. **WebGL GPU-Accelerated** - Using WebGL 2.0 compute shaders

## Physics Model

The simulation implements a dual-force system:

### Repulsion Force (Coulomb's Law)
All nodes repel each other with a force inversely proportional to the square of their distance:
```
F_repel = k₁ / distance²
```

### Attraction Force (Hooke's Law)
Connected nodes attract each other proportionally to edge strength and distance:
```
F_attract = k₂ × edgeStrength × (distance - restLength)
```

## Implementations

### 1. D3-Force (Barnes-Hut)
- **File**: `src/components/D3ForceGraph.tsx`
- **Algorithm**: Uses D3's `forceManyBody()` with built-in Barnes-Hut optimization
- **Complexity**: O(n log n) for repulsion calculations
- **Best for**: Production applications, rapid prototyping
- **Pros**:
  - Battle-tested library
  - Clean API
  - Automatic optimization
- **Cons**:
  - Less control over implementation
  - Black-box algorithm

### 2. Custom Barnes-Hut
- **Files**:
  - `src/physics/quadtree.ts` - Quadtree implementation
  - `src/physics/simulation.ts` - Physics engine
  - `src/components/CustomBarnesHutGraph.tsx` - React component
- **Algorithm**: Custom quadtree spatial partitioning
- **Complexity**: O(n log n) for repulsion calculations
- **Best for**: Learning, custom force algorithms, full control
- **Pros**:
  - Complete control over algorithm
  - Educational value
  - Highly customizable
- **Cons**:
  - More code to maintain
  - Need to optimize manually

### 3. WebGL GPU-Accelerated
- **Files**:
  - `src/webgl/shaders.ts` - GLSL shader code
  - `src/webgl/webglPhysics.ts` - WebGL physics engine
  - `src/components/WebGLGraph.tsx` - React component
- **Algorithm**: GPU compute shaders with transform feedback
- **Complexity**: O(n²) but massively parallelized on GPU
- **Best for**: Large graphs (>1000 nodes)
- **Pros**:
  - Extremely fast for large datasets
  - Leverages GPU parallelism
  - Handles thousands of nodes smoothly
- **Cons**:
  - More complex implementation
  - Requires WebGL 2 support
  - Higher initial overhead

## Barnes-Hut Algorithm

The Barnes-Hut algorithm is a hierarchical N-body simulation method that reduces computational complexity from O(n²) to O(n log n).

### How it works:

1. **Build Quadtree**: Partition 2D space into quadrants recursively
2. **Calculate Center of Mass**: Each quadtree node stores the center of mass of all nodes it contains
3. **Approximate Distant Forces**: For distant node groups, treat them as a single mass at their center
4. **Threshold Parameter (θ)**: Controls accuracy vs. speed
   - If `s/d < θ`, where `s` is quadrant size and `d` is distance, treat as single body
   - Typical values: 0.5 to 1.0
   - Lower θ = more accurate, slower
   - Higher θ = less accurate, faster

## Getting Started

### Installation
```bash
npm install
```

### Development
```bash
npm run dev
```

### Build
```bash
npm run build
```

## Usage

### Interactive Controls

- **Drag nodes**: Click and drag any node to pin it in place (appears red)
- **Release nodes**: Release mouse to unpin and let physics resume
- **Adjust parameters**: Use sliders to modify physics in real-time
- **Regenerate graph**: Change node count and click "Regenerate"
- **Switch views**: Compare implementations side-by-side or individually
- **Reheat simulation**: Restart physics with full energy

### Configuration Parameters

- **Repulsion Strength**: How strongly nodes push each other away (100-3000)
- **Attraction Strength**: How strongly edges pull nodes together (0.01-0.5)
- **Rest Length**: Ideal distance between connected nodes (50-200)
- **Damping**: Velocity damping factor (0.1-0.9) - higher = more damping
- **Velocity Decay**: Friction/drag coefficient (0.1-0.8)

## Project Structure

```
src/
├── components/           # React components
│   ├── D3ForceGraph.tsx
│   ├── CustomBarnesHutGraph.tsx
│   └── WebGLGraph.tsx
├── physics/             # Custom physics engine
│   ├── quadtree.ts      # Quadtree data structure
│   └── simulation.ts    # Physics simulation
├── webgl/               # WebGL implementation
│   ├── shaders.ts       # GLSL shader code
│   └── webglPhysics.ts  # GPU physics engine
├── types.ts             # TypeScript type definitions
├── utils.ts             # Utility functions and graph generation
├── App.tsx              # Main application
├── App.css              # Styling
└── index.css            # Global styles
```

## Performance Comparison

| Node Count | D3-Force | Custom Barnes-Hut | WebGL |
|-----------|----------|-------------------|--------|
| 50        | ~60 FPS  | ~60 FPS          | ~60 FPS |
| 100       | ~60 FPS  | ~55 FPS          | ~60 FPS |
| 500       | ~30 FPS  | ~25 FPS          | ~60 FPS |
| 1000      | ~15 FPS  | ~12 FPS          | ~60 FPS |
| 2000+     | <10 FPS  | <10 FPS          | ~45 FPS |

*Note: Performance varies by hardware. WebGL shows significant advantages at scale.*

## Technologies

- **React 18** - UI framework
- **TypeScript** - Type safety
- **Vite** - Build tool
- **D3-Force** - Graph layout library
- **WebGL 2.0** - GPU acceleration
- **Canvas 2D** - Rendering (D3 and Custom implementations)

## Algorithm Complexity

| Operation | Naive | Barnes-Hut | WebGL |
|-----------|-------|------------|-------|
| Repulsion | O(n²) | O(n log n) | O(n²) parallel |
| Attraction | O(e) | O(e) | O(e) |
| Total | O(n²) | O(n log n + e) | O(n²) parallel |

Where:
- n = number of nodes
- e = number of edges

## Learning Resources

- **Barnes-Hut Algorithm**: [Wikipedia](https://en.wikipedia.org/wiki/Barnes%E2%80%93Hut_simulation)
- **Force-Directed Graphs**: [D3 Force Documentation](https://d3js.org/d3-force)
- **WebGL Transform Feedback**: [MDN WebGL Tutorial](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API)
- **Quadtree Data Structure**: [Wikipedia](https://en.wikipedia.org/wiki/Quadtree)

## License

MIT
