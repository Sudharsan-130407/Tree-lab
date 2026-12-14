import React from 'react';
import { CheckCircle2, GitBranch, XCircle } from 'lucide-react';
import { FEATURE_LABELS, TreeNode } from '../ml/decisionTree';

interface TreeVisualizerProps {
  tree: TreeNode;
  highlightedNodeIds?: Set<string>;
  maxRenderDepth?: number;
}

interface BranchRowProps {
  node: TreeNode;
  edgeLabel?: string;
  highlightedNodeIds?: Set<string>;
  maxRenderDepth: number;
}

const BranchRow: React.FC<BranchRowProps> = ({
  node,
  edgeLabel,
  highlightedNodeIds,
  maxRenderDepth,
}) => {
  const isHighlighted = highlightedNodeIds?.has(node.id) ?? false;

  if (node.type === 'leaf') {
    const isYes = node.prediction === 1;
    return (
      <div
        className={`flex items-center justify-between gap-3 px-3 py-2 rounded-lg border text-xs transition-colors duration-150 ${
          isHighlighted
            ? 'bg-sky-50 border-sky-400 text-slate-900'
            : 'bg-slate-50 border-slate-200 text-slate-700'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          {edgeLabel && (
            <span className="font-mono text-[11px] text-slate-500 shrink-0">{edgeLabel}</span>
          )}
          <span className="inline-flex items-center gap-1.5 font-semibold shrink-0">
            {isYes ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
            ) : (
              <XCircle className="w-3.5 h-3.5 text-rose-600" aria-hidden="true" />
            )}
            <span>Predict: {isYes ? 'Completed (yes)' : 'Not completed (no)'}</span>
          </span>
        </div>
        <div className="flex items-center gap-2 font-mono tabular-nums text-[11px] text-slate-500 shrink-0">
          <span>n={node.samples}</span>
          <span aria-hidden="true">·</span>
          <span>
            [{node.counts[0]} no, {node.counts[1]} yes]
          </span>
          <span aria-hidden="true">·</span>
          <span>gini {node.gini.toFixed(2)}</span>
        </div>
      </div>
    );
  }

  const collapsed = node.depth >= maxRenderDepth;

  return (
    <div className="space-y-2">
      <div
        className={`flex items-center justify-between gap-3 px-3 py-2 rounded-lg border text-xs transition-colors duration-150 ${
          isHighlighted
            ? 'bg-sky-50 border-sky-400 text-slate-900'
            : 'bg-white border-slate-200 text-slate-800'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          {edgeLabel && (
            <span className="font-mono text-[11px] text-slate-500 shrink-0">{edgeLabel}</span>
          )}
          <GitBranch className="w-3.5 h-3.5 text-sky-600 shrink-0" aria-hidden="true" />
          <span className="font-mono font-medium truncate">
            {FEATURE_LABELS[node.feature]} ≤ {node.threshold}
          </span>
        </div>
        <div className="flex items-center gap-2 font-mono tabular-nums text-[11px] text-slate-500 shrink-0">
          <span>n={node.samples}</span>
          <span aria-hidden="true">·</span>
          <span>gini {node.gini.toFixed(2)}</span>
        </div>
      </div>

      {!collapsed && (
        <div className="pl-5 ml-2 border-l border-slate-200 space-y-2">
          <BranchRow
            node={node.left}
            edgeLabel={`≤ ${node.threshold} (True)`}
            highlightedNodeIds={highlightedNodeIds}
            maxRenderDepth={maxRenderDepth}
          />
          <BranchRow
            node={node.right}
            edgeLabel={`> ${node.threshold} (False)`}
            highlightedNodeIds={highlightedNodeIds}
            maxRenderDepth={maxRenderDepth}
          />
        </div>
      )}

      {collapsed && (
        <div className="pl-5 ml-2 border-l border-slate-200 text-[11px] text-slate-500 py-1">
          Deeper sub-splits hidden at preview limit (depth {node.depth + 1}+)
        </div>
      )}
    </div>
  );
};

export const TreeVisualizer: React.FC<TreeVisualizerProps> = ({
  tree,
  highlightedNodeIds,
  maxRenderDepth = 4,
}) => {
  return (
    <div className="max-h-[420px] overflow-y-auto pr-1">
      <BranchRow
        node={tree}
        highlightedNodeIds={highlightedNodeIds}
        maxRenderDepth={maxRenderDepth}
      />
    </div>
  );
};
