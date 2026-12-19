import React, { useMemo } from 'react';

const STATUS_COLORS = {
  healthy: '#10b981',
  degraded: '#f59e0b',
  down: '#ef4444',
};

/**
 * Interactive SVG Dependency Graph.
 * Computes topological columns from outgoing dependency edges so caller -> callee flows left-to-right.
 */
export function ServiceGraph({ nodes, edges, selectedId, impact, onSelectNode }) {
  const layout = useMemo(() => {
    if (!nodes || nodes.length === 0) {
      return { positioned: [], width: 720, height: 340 };
    }

    const outMap = new Map(nodes.map((n) => [String(n._id), []]));
    for (const e of edges || []) {
      const from = String(e.from);
      const to = String(e.to);
      if (outMap.has(from) && outMap.has(to)) {
        outMap.get(from).push(to);
      }
    }

    // Compute longest path depth (leaf dependencies sit on the right, gateways on the left)
    const memo = new Map();
    const getDepth = (id, stack = new Set()) => {
      if (memo.has(id)) return memo.get(id);
      if (stack.has(id)) return 0;
      stack.add(id);
      const deps = outMap.get(id) || [];
      let maxChild = -1;
      for (const d of deps) {
        maxChild = Math.max(maxChild, getDepth(d, stack));
      }
      stack.delete(id);
      const depth = maxChild + 1;
      memo.set(id, depth);
      return depth;
    };

    const maxDepth = Math.max(0, ...nodes.map((n) => getDepth(String(n._id))));
    const buckets = new Map();

    for (const n of nodes) {
      const d = getDepth(String(n._id));
      // Flip so callers (higher depth) appear on left, leaf dependencies (depth 0) on right
      const col = maxDepth - d;
      if (!buckets.has(col)) buckets.set(col, []);
      buckets.get(col).push(n);
    }

    const colWidth = 220;
    const rowHeight = 96;
    const padX = 30;
    const padY = 34;

    const maxRows = Math.max(1, ...[...buckets.values()].map((arr) => arr.length));
    const width = Math.max(680, (maxDepth + 1) * colWidth + padX * 2);
    const height = Math.max(330, maxRows * rowHeight + padY * 2);

    const positioned = [];
    for (const [col, colNodes] of buckets.entries()) {
      const totalColHeight = colNodes.length * rowHeight;
      const startY = (height - totalColHeight) / 2 + rowHeight / 2;

      colNodes.forEach((node, idx) => {
        positioned.push({
          ...node,
          id: String(node._id),
          x: padX + col * colWidth + 90,
          y: startY + idx * rowHeight,
        });
      });
    }

    return { positioned, width, height };
  }, [nodes, edges]);

  const posMap = useMemo(
    () => new Map(layout.positioned.map((n) => [n.id, n])),
    [layout.positioned]
  );

  const upstreamSet = useMemo(
    () => new Set((impact?.upstream || []).map((u) => String(u._id))),
    [impact]
  );
  const downstreamSet = useMemo(
    () => new Set((impact?.downstream || []).map((d) => String(d._id))),
    [impact]
  );

  if (!nodes || nodes.length === 0) {
    return (
      <div className="empty-state">
        No services registered yet. Click <strong>Load Demo Ecosystem</strong> or add a service to inspect the dependency graph.
      </div>
    );
  }

  return (
    <div>
      <div className="graph-wrapper">
        <svg
          width={layout.width}
          height={layout.height}
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          role="img"
          aria-label="Service Dependency Graph"
        >
          <defs>
            <marker
              id="arrow-default"
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#475569" />
            </marker>
            <marker
              id="arrow-upstream"
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#f59e0b" />
            </marker>
            <marker
              id="arrow-downstream"
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#22d3ee" />
            </marker>
          </defs>

          {(edges || []).map((edge, idx) => {
            const fromNode = posMap.get(String(edge.from));
            const toNode = posMap.get(String(edge.to));
            if (!fromNode || !toNode) return null;

            const x1 = fromNode.x + 82;
            const y1 = fromNode.y;
            const x2 = toNode.x - 84;
            const y2 = toNode.y;
            const midX = (x1 + x2) / 2;

            let stroke = '#334155';
            let strokeWidth = 1.6;
            let marker = 'url(#arrow-default)';

            if (selectedId) {
              const isUpEdge =
                (upstreamSet.has(fromNode.id) || fromNode.id === selectedId) &&
                (toNode.id === selectedId || upstreamSet.has(toNode.id)) &&
                fromNode.id !== selectedId;
              const isDownEdge =
                (fromNode.id === selectedId || downstreamSet.has(fromNode.id)) &&
                (downstreamSet.has(toNode.id) || toNode.id === selectedId) &&
                toNode.id !== selectedId;

              if (isUpEdge) {
                stroke = '#f59e0b';
                strokeWidth = 2.2;
                marker = 'url(#arrow-upstream)';
              } else if (isDownEdge) {
                stroke = '#22d3ee';
                strokeWidth = 2.2;
                marker = 'url(#arrow-downstream)';
              } else {
                stroke = '#1e293b';
              }
            }

            return (
              <path
                key={`${edge.from}-${edge.to}-${idx}`}
                d={`M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`}
                fill="none"
                stroke={stroke}
                strokeWidth={strokeWidth}
                markerEnd={marker}
              />
            );
          })}

          {layout.positioned.map((node) => {
            const isSelected = node.id === selectedId;
            const isUpstream = upstreamSet.has(node.id);
            const isDownstream = downstreamSet.has(node.id);
            const statusColor = STATUS_COLORS[node.status] || '#94a3b8';

            let borderStroke = '#334155';
            if (isSelected) borderStroke = '#6366f1';
            else if (isUpstream) borderStroke = '#f59e0b';
            else if (isDownstream) borderStroke = '#22d3ee';

            return (
              <g
                key={node.id}
                transform={`translate(${node.x - 82}, ${node.y - 28})`}
                onClick={() => onSelectNode(node.id)}
                style={{ cursor: 'pointer' }}
              >
                <rect
                  width="164"
                  height="56"
                  rx="10"
                  fill={isSelected ? '#1e293b' : '#111827'}
                  stroke={borderStroke}
                  strokeWidth={isSelected || isUpstream || isDownstream ? 2.2 : 1.2}
                />
                <circle cx="15" cy="20" r="4.5" fill={statusColor} />
                <text
                  x="26"
                  y="24"
                  fill="#f1f5f9"
                  fontSize="12"
                  fontWeight="600"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {node.name.length > 17 ? `${node.name.slice(0, 16)}…` : node.name}
                </text>
                <text x="14" y="42" fill="#94a3b8" fontSize="10.5" fontFamily="Inter, sans-serif">
                  {node.domain} · {node.avgLatencyMs}ms
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="graph-legend">
        <span><span className="legend-dot" style={{ background: '#6366f1' }} />Selected Service</span>
        <span><span className="legend-dot" style={{ background: '#f59e0b' }} />Upstream Callers (Impacted)</span>
        <span><span className="legend-dot" style={{ background: '#22d3ee' }} />Downstream Dependencies</span>
        <span><span className="legend-dot" style={{ background: '#10b981' }} />Healthy</span>
        <span><span className="legend-dot" style={{ background: '#ef4444' }} />Down</span>
      </div>
    </div>
  );
}
