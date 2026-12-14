import React, { useState } from 'react';
import { CvDepthResult, DepthEvaluation } from '../ml/decisionTree';

interface OverfittingChartProps {
  evaluations: DepthEvaluation[];
  chosenDepth: number;
  onSelectDepth: (depth: number) => void;
  overfitStartDepth: number | null;
  bestDepth: number;
  showCvOverlay: boolean;
  cvResults: CvDepthResult[];
}

export const OverfittingChart: React.FC<OverfittingChartProps> = ({
  evaluations,
  chosenDepth,
  onSelectDepth,
  overfitStartDepth,
  bestDepth,
  showCvOverlay,
  cvResults,
}) => {
  const [hoveredDepth, setHoveredDepth] = useState<number | null>(null);

  const width = 760;
  const height = 340;
  const pad = { top: 28, right: 28, bottom: 48, left: 56 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const minY = 0.5;
  const maxY = 1.02;

  const xForDepth = (d: number) => {
    const t = (d - 1) / Math.max(1, evaluations.length - 1);
    return pad.left + t * plotW;
  };

  const yForAcc = (acc: number) => {
    const clamped = Math.max(minY, Math.min(maxY, acc));
    const norm = (clamped - minY) / (maxY - minY);
    return pad.top + (1 - norm) * plotH;
  };

  const trainPath = evaluations
    .map((ev, idx) => `${idx === 0 ? 'M' : 'L'} ${xForDepth(ev.depth)} ${yForAcc(ev.trainAccuracy)}`)
    .join(' ');

  const testPath = evaluations
    .map((ev, idx) => `${idx === 0 ? 'M' : 'L'} ${xForDepth(ev.depth)} ${yForAcc(ev.testAccuracy)}`)
    .join(' ');

  const cvPath =
    showCvOverlay && cvResults.length === evaluations.length
      ? cvResults
          .map((cv, idx) => `${idx === 0 ? 'M' : 'L'} ${xForDepth(cv.depth)} ${yForAcc(cv.meanAccuracy)}`)
          .join(' ')
      : '';

  const yTicks = [0.5, 0.6, 0.7, 0.8, 0.9, 1.0];
  const activeDepth = hoveredDepth ?? chosenDepth;
  const activeEv = evaluations.find((e) => e.depth === activeDepth);
  const activeCv = cvResults.find((c) => c.depth === activeDepth);

  return (
    <div className="w-full">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-slate-200 mb-4">
        <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-slate-700">
          <span className="inline-flex items-center gap-2">
            <span className="w-4 h-0.5 bg-[#0284C7] inline-block" aria-hidden="true" />
            <span>Training Accuracy</span>
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="w-4 h-0.5 bg-[#059669] inline-block" aria-hidden="true" />
            <span>Test Accuracy</span>
          </span>
          {showCvOverlay && (
            <span className="inline-flex items-center gap-2">
              <span
                className="w-4 h-0.5 border-t-2 border-dashed border-violet-600 inline-block"
                aria-hidden="true"
              />
              <span>5-Fold CV Mean</span>
            </span>
          )}
        </div>
        {activeEv && (
          <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-slate-600">
            <span className="font-semibold text-slate-900">d = {activeEv.depth}</span>
            <span aria-hidden="true">·</span>
            <span>Train {(activeEv.trainAccuracy * 100).toFixed(1)}%</span>
            <span aria-hidden="true">·</span>
            <span>Test {(activeEv.testAccuracy * 100).toFixed(1)}%</span>
            {showCvOverlay && activeCv && (
              <>
                <span aria-hidden="true">·</span>
                <span>CV {(activeCv.meanAccuracy * 100).toFixed(1)}%</span>
              </>
            )}
          </div>
        )}
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto min-w-[560px] select-none"
          role="img"
          aria-label="Decision tree training and test accuracy across max_depth 1 to 8"
        >
          {/* Overfit shaded zone */}
          {overfitStartDepth !== null && (
            <rect
              x={xForDepth(overfitStartDepth) - 18}
              y={pad.top}
              width={Math.max(0, pad.left + plotW - (xForDepth(overfitStartDepth) - 18))}
              height={plotH}
              fill="#FEF3C7"
              fillOpacity={0.35}
            />
          )}

          {/* Horizontal gridlines */}
          {yTicks.map((tick) => {
            const y = yForAcc(tick);
            return (
              <g key={tick}>
                <line
                  x1={pad.left}
                  y1={y}
                  x2={pad.left + plotW}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeWidth={1}
                />
                <text
                  x={pad.left - 10}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-500 text-[11px] font-mono tabular-nums"
                >
                  {(tick * 100).toFixed(0)}%
                </text>
              </g>
            );
          })}

          {/* Vertical gridlines & depth ticks */}
          {evaluations.map((ev) => {
            const x = xForDepth(ev.depth);
            const isChosen = ev.depth === chosenDepth;
            return (
              <g key={ev.depth}>
                <line
                  x1={x}
                  y1={pad.top}
                  x2={x}
                  y2={pad.top + plotH}
                  stroke={isChosen ? '#0F172A' : '#F1F5F9'}
                  strokeWidth={isChosen ? 1.5 : 1}
                  strokeDasharray={isChosen ? '4 4' : undefined}
                />
                <text
                  x={x}
                  y={pad.top + plotH + 22}
                  textAnchor="middle"
                  className={`text-[12px] font-mono tabular-nums ${
                    isChosen ? 'fill-slate-900 font-semibold' : 'fill-slate-500'
                  }`}
                >
                  {ev.depth}
                </text>
              </g>
            );
          })}

          {/* Axis Labels */}
          <text
            x={pad.left + plotW / 2}
            y={height - 6}
            textAnchor="middle"
            className="fill-slate-600 text-[12px] font-medium"
          >
            max_depth (click any node to inspect)
          </text>
          <text
            x={16}
            y={pad.top + plotH / 2}
            textAnchor="middle"
            transform={`rotate(-90 16 ${pad.top + plotH / 2})`}
            className="fill-slate-600 text-[12px] font-medium"
          >
            Accuracy
          </text>

          {/* Overfit region label */}
          {overfitStartDepth !== null && (
            <text
              x={Math.min(pad.left + plotW - 6, xForDepth(overfitStartDepth) + 6)}
              y={pad.top + 16}
              textAnchor="start"
              className="fill-amber-800 text-[11px] font-semibold"
            >
              Overfitting onset (d ≥ {overfitStartDepth})
            </text>
          )}

          {/* Peak Test Accuracy callout */}
          <text
            x={xForDepth(bestDepth)}
            y={pad.top + 16}
            textAnchor="middle"
            className="fill-emerald-700 text-[11px] font-semibold"
          >
            Peak test (d={bestDepth})
          </text>

          {/* Paths */}
          <path
            d={trainPath}
            fill="none"
            stroke="#0284C7"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={testPath}
            fill="none"
            stroke="#059669"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {showCvOverlay && cvPath && (
            <path
              d={cvPath}
              fill="none"
              stroke="#7C3AED"
              strokeWidth={2}
              strokeDasharray="6 4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Interactive nodes */}
          {evaluations.map((ev) => {
            const cx = xForDepth(ev.depth);
            const cyTrain = yForAcc(ev.trainAccuracy);
            const cyTest = yForAcc(ev.testAccuracy);
            const isSelected = ev.depth === chosenDepth;
            const isHovered = ev.depth === hoveredDepth;

            return (
              <g
                key={ev.depth}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredDepth(ev.depth)}
                onMouseLeave={() => setHoveredDepth(null)}
                onClick={() => onSelectDepth(ev.depth)}
              >
                {/* Invisible hit column */}
                <rect
                  x={cx - 24}
                  y={pad.top}
                  width={48}
                  height={plotH + 30}
                  fill="transparent"
                />

                {/* Train point */}
                <circle
                  cx={cx}
                  cy={cyTrain}
                  r={isSelected || isHovered ? 6 : 4.5}
                  fill={isSelected ? '#0284C7' : '#FFFFFF'}
                  stroke="#0284C7"
                  strokeWidth={2.5}
                />

                {/* Test point (square for non-hue distinction) */}
                <rect
                  x={cx - (isSelected || isHovered ? 5.5 : 4)}
                  y={cyTest - (isSelected || isHovered ? 5.5 : 4)}
                  width={isSelected || isHovered ? 11 : 8}
                  height={isSelected || isHovered ? 11 : 8}
                  rx={1.5}
                  fill={isSelected ? '#059669' : '#FFFFFF'}
                  stroke="#059669"
                  strokeWidth={2.5}
                />

                {/* CV point */}
                {showCvOverlay &&
                  cvResults[ev.depth - 1] && (
                    <circle
                      cx={cx}
                      cy={yForAcc(cvResults[ev.depth - 1].meanAccuracy)}
                      r={3.5}
                      fill="#7C3AED"
                    />
                  )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};
