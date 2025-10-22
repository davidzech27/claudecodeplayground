import React, { useState, useEffect } from 'react';
import type { Node, Edge, SimulationConfig } from './types';
import { DEFAULT_CONFIG, generateClusteredGraph } from './utils';
import { D3ForceGraph } from './components/D3ForceGraph';
import { CustomBarnesHutGraph } from './components/CustomBarnesHutGraph';
import { WebGLGraph } from './components/WebGLGraph';
import './App.css';

type GraphType = 'd3' | 'custom' | 'webgl' | 'all';

function App() {
  const [graphType, setGraphType] = useState<GraphType>('all');
  const [nodeCount, setNodeCount] = useState(50);
  const [config, setConfig] = useState<SimulationConfig>(DEFAULT_CONFIG);
  const [nodes, setNodes] = useState<Node[]>([]);
  const [edges, setEdges] = useState<Edge[]>([]);

  const width = graphType === 'all' ? 400 : 800;
  const height = graphType === 'all' ? 400 : 600;

  // Generate initial graph
  useEffect(() => {
    regenerateGraph();
  }, []);

  const regenerateGraph = () => {
    const clusters = Math.max(2, Math.floor(nodeCount / 15));
    const nodesPerCluster = Math.floor(nodeCount / clusters);
    const { nodes: newNodes, edges: newEdges } = generateClusteredGraph(
      clusters,
      nodesPerCluster,
      width,
      height
    );
    setNodes(newNodes);
    setEdges(newEdges);
  };

  const handleNodeCountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setNodeCount(parseInt(e.target.value));
  };

  const handleConfigChange = (key: keyof SimulationConfig, value: number) => {
    setConfig({ ...config, [key]: value });
  };

  return (
    <div className="app">
      <header className="header">
        <h1>Force-Directed Graph Simulation Comparison</h1>
        <p>Three implementations: D3-Force (Barnes-Hut), Custom Barnes-Hut, and WebGL GPU-Accelerated</p>
      </header>

      <div className="controls">
        <div className="control-section">
          <h3>View</h3>
          <div className="button-group">
            <button
              className={graphType === 'all' ? 'active' : ''}
              onClick={() => setGraphType('all')}
            >
              All Three
            </button>
            <button
              className={graphType === 'd3' ? 'active' : ''}
              onClick={() => setGraphType('d3')}
            >
              D3 Only
            </button>
            <button
              className={graphType === 'custom' ? 'active' : ''}
              onClick={() => setGraphType('custom')}
            >
              Custom Only
            </button>
            <button
              className={graphType === 'webgl' ? 'active' : ''}
              onClick={() => setGraphType('webgl')}
            >
              WebGL Only
            </button>
          </div>
        </div>

        <div className="control-section">
          <h3>Graph Generation</h3>
          <label>
            Node Count: {nodeCount}
            <input
              type="range"
              min="10"
              max="200"
              value={nodeCount}
              onChange={handleNodeCountChange}
            />
          </label>
          <button onClick={regenerateGraph}>Regenerate Graph</button>
        </div>

        <div className="control-section">
          <h3>Physics Parameters</h3>
          <label>
            Repulsion Strength: {config.repulsionStrength}
            <input
              type="range"
              min="100"
              max="3000"
              value={config.repulsionStrength}
              onChange={(e) => handleConfigChange('repulsionStrength', parseFloat(e.target.value))}
            />
          </label>
          <label>
            Attraction Strength: {config.attractionStrength.toFixed(2)}
            <input
              type="range"
              min="0.01"
              max="0.5"
              step="0.01"
              value={config.attractionStrength}
              onChange={(e) => handleConfigChange('attractionStrength', parseFloat(e.target.value))}
            />
          </label>
          <label>
            Rest Length: {config.restLength}
            <input
              type="range"
              min="50"
              max="200"
              value={config.restLength}
              onChange={(e) => handleConfigChange('restLength', parseFloat(e.target.value))}
            />
          </label>
          <label>
            Damping: {config.damping.toFixed(2)}
            <input
              type="range"
              min="0.1"
              max="0.9"
              step="0.05"
              value={config.damping}
              onChange={(e) => handleConfigChange('damping', parseFloat(e.target.value))}
            />
          </label>
          <label>
            Velocity Decay: {config.velocityDecay.toFixed(2)}
            <input
              type="range"
              min="0.1"
              max="0.8"
              step="0.05"
              value={config.velocityDecay}
              onChange={(e) => handleConfigChange('velocityDecay', parseFloat(e.target.value))}
            />
          </label>
          <button onClick={() => handleConfigChange('alpha', 1)}>
            Reheat Simulation
          </button>
        </div>
      </div>

      <div className={`graph-container ${graphType === 'all' ? 'grid' : 'single'}`}>
        {(graphType === 'all' || graphType === 'd3') && (
          <div className="graph-wrapper">
            <D3ForceGraph
              nodes={nodes}
              edges={edges}
              config={config}
              width={width}
              height={height}
            />
          </div>
        )}

        {(graphType === 'all' || graphType === 'custom') && (
          <div className="graph-wrapper">
            <CustomBarnesHutGraph
              nodes={nodes}
              edges={edges}
              config={config}
              width={width}
              height={height}
            />
          </div>
        )}

        {(graphType === 'all' || graphType === 'webgl') && (
          <div className="graph-wrapper">
            <WebGLGraph
              nodes={nodes}
              edges={edges}
              config={config}
              width={width}
              height={height}
            />
          </div>
        )}
      </div>

      <div className="info">
        <h3>Implementation Details</h3>
        <div className="info-grid">
          <div className="info-card">
            <h4>D3-Force (Barnes-Hut)</h4>
            <ul>
              <li><strong>Algorithm:</strong> Built-in Barnes-Hut approximation</li>
              <li><strong>Complexity:</strong> O(n log n) for repulsion</li>
              <li><strong>Pros:</strong> Battle-tested, easy to use, great API</li>
              <li><strong>Cons:</strong> Less control over implementation details</li>
              <li><strong>Best for:</strong> Production apps, rapid prototyping</li>
            </ul>
          </div>

          <div className="info-card">
            <h4>Custom Barnes-Hut</h4>
            <ul>
              <li><strong>Algorithm:</strong> Custom quadtree implementation</li>
              <li><strong>Complexity:</strong> O(n log n) for repulsion</li>
              <li><strong>Pros:</strong> Full control, educational, customizable</li>
              <li><strong>Cons:</strong> More code to maintain</li>
              <li><strong>Best for:</strong> Learning, custom force algorithms</li>
            </ul>
          </div>

          <div className="info-card">
            <h4>WebGL GPU-Accelerated</h4>
            <ul>
              <li><strong>Algorithm:</strong> GPU compute shaders</li>
              <li><strong>Complexity:</strong> O(n²) but highly parallelized</li>
              <li><strong>Pros:</strong> Extremely fast for large graphs (&gt;1000 nodes)</li>
              <li><strong>Cons:</strong> More complex, requires WebGL 2</li>
              <li><strong>Best for:</strong> Large-scale visualizations</li>
            </ul>
          </div>
        </div>
      </div>

      <div className="instructions">
        <h3>How to Use</h3>
        <ul>
          <li><strong>Drag nodes:</strong> Click and drag any node to pin it in place</li>
          <li><strong>Adjust parameters:</strong> Use the sliders to modify physics behavior in real-time</li>
          <li><strong>Regenerate:</strong> Change node count and regenerate to test with different graph sizes</li>
          <li><strong>Compare:</strong> Switch between views to see performance differences</li>
          <li><strong>Reheat:</strong> Click "Reheat Simulation" to restart the physics simulation</li>
        </ul>
      </div>
    </div>
  );
}

export default App;
