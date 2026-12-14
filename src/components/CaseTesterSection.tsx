import React, { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, AlertCircle, RotateCcw } from 'lucide-react';
import {
  FEATURE_LABELS,
  FeatureKey,
  predictSingle,
  TreeNode,
} from '../ml/decisionTree';

interface CaseTesterSectionProps {
  chosenDepth: number;
  chosenTree: TreeNode;
  overfitTree: TreeNode;
}

interface DummyCase {
  VideosWatched: number;
  QuizzesTried: number;
  ForumPosts: number;
  DaysActive: number;
}

const PRESETS: Array<{ id: string; label: string; kind: string; values: DummyCase }> = [
  {
    id: 'ordinary',
    label: 'Ordinary Learner',
    kind: 'Typical engaged profile',
    values: { VideosWatched: 14, QuizzesTried: 7, ForumPosts: 6, DaysActive: 18 },
  },
  {
    id: 'boundary_no_videos',
    label: 'Zero Videos / Max Quizzes',
    kind: 'Boundary case',
    values: { VideosWatched: 0, QuizzesTried: 10, ForumPosts: 0, DaysActive: 2 },
  },
  {
    id: 'boundary_videos_only',
    label: 'Max Videos / Zero Quizzes',
    kind: 'Boundary case',
    values: { VideosWatched: 20, QuizzesTried: 0, ForumPosts: 1, DaysActive: 3 },
  },
  {
    id: 'at_risk',
    label: 'Low Early Activity',
    kind: 'Support outreach case',
    values: { VideosWatched: 3, QuizzesTried: 1, ForumPosts: 1, DaysActive: 5 },
  },
];

const SLIDER_META: Array<{
  key: FeatureKey;
  min: number;
  max: number;
  unit: string;
}> = [
  { key: 'VideosWatched', min: 0, max: 20, unit: 'videos' },
  { key: 'QuizzesTried', min: 0, max: 10, unit: 'quizzes' },
  { key: 'ForumPosts', min: 0, max: 20, unit: 'posts' },
  { key: 'DaysActive', min: 0, max: 30, unit: 'days' },
];

export const CaseTesterSection: React.FC<CaseTesterSectionProps> = ({
  chosenDepth,
  chosenTree,
  overfitTree,
}) => {
  const [sample, setSample] = useState<DummyCase>(PRESETS[0].values);
  const [activePreset, setActivePreset] = useState<string>('ordinary');

  const chosenTrace = useMemo(() => predictSingle(chosenTree, sample), [chosenTree, sample]);
  const overfitTrace = useMemo(() => predictSingle(overfitTree, sample), [overfitTree, sample]);
  const treesDisagree = chosenTrace.prediction !== overfitTrace.prediction;

  const applyPreset = (presetId: string) => {
    const found = PRESETS.find((p) => p.id === presetId);
    if (found) {
      setSample(found.values);
      setActivePreset(found.id);
    }
  };

  return (
    <section id="case-tester" className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
            Dummy Case &amp; Boundary Path Tester
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Test an ordinary learner and boundary inputs to inspect the decision path and compare your chosen depth against an overfit tree (depth 8).
          </p>
        </div>

        <button
          type="button"
          onClick={() => applyPreset('ordinary')}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Reset Case</span>
        </button>
      </div>

      {/* Preset selector buttons */}
      <div className="flex flex-wrap items-center gap-2">
        {PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => applyPreset(preset.id)}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
              activePreset === preset.id
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {preset.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Input Sliders */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <h3 className="text-base font-semibold text-slate-900">
            Synthetic Learner Inputs
          </h3>

          <div className="space-y-4">
            {SLIDER_META.map((meta) => {
              const value = sample[meta.key];
              return (
                <div key={meta.key} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor={`slider-${meta.key}`}
                      className="font-medium text-slate-700"
                    >
                      {FEATURE_LABELS[meta.key]}
                    </label>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {value} {meta.unit}
                    </span>
                  </div>
                  <input
                    id={`slider-${meta.key}`}
                    type="range"
                    min={meta.min}
                    max={meta.max}
                    value={value}
                    onChange={(e) => {
                      setActivePreset('custom');
                      setSample((prev) => ({
                        ...prev,
                        [meta.key]: Number(e.target.value),
                      }));
                    }}
                    className="w-full accent-sky-600 cursor-pointer"
                  />
                  <div className="flex justify-between text-[11px] font-mono tabular-nums text-slate-400">
                    <span>{meta.min}</span>
                    <span>{Math.round(meta.max / 2)}</span>
                    <span>{meta.max}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Decision Trace & Overfit Comparison */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
              <div>
                <div className="text-xs font-medium text-slate-500">
                  Prediction at Chosen Depth (d = {chosenDepth})
                </div>
                <div className="flex items-center gap-2 mt-1">
                  {chosenTrace.prediction === 1 ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" aria-hidden="true" />
                  ) : (
                    <AlertCircle className="w-5 h-5 text-rose-600" aria-hidden="true" />
                  )}
                  <span className="text-xl font-semibold text-slate-900">
                    Completed: {chosenTrace.label}
                  </span>
                </div>
              </div>

              <div className="text-right font-mono tabular-nums text-xs text-slate-600">
                <div>Leaf confidence: {(chosenTrace.confidence * 100).toFixed(0)}%</div>
                <div className="text-slate-500">
                  Leaf support: {chosenTrace.leaf.samples} train rows [{chosenTrace.leaf.counts[0]} no, {chosenTrace.leaf.counts[1]} yes]
                </div>
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-slate-700 mb-2.5">
                Rule Path Evaluated (d = {chosenDepth})
              </div>
              <ol className="space-y-2">
                {chosenTrace.steps.map((step, idx) => {
                  const isLeaf = !step.feature;
                  if (isLeaf) {
                    return (
                      <li
                        key={step.nodeId}
                        className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                      >
                        <span className="font-medium text-slate-900">
                          Leaf reached → Predict &ldquo;{chosenTrace.label}&rdquo;
                        </span>
                        <span className="font-mono tabular-nums text-slate-500">
                          gini {step.gini.toFixed(2)} · n={step.samples}
                        </span>
                      </li>
                    );
                  }
                  return (
                    <li
                      key={step.nodeId}
                      className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs"
                    >
                      <div className="flex items-center gap-2 font-mono text-slate-800">
                        <span className="text-slate-400 tabular-nums">{idx + 1}.</span>
                        <span>
                          {FEATURE_LABELS[step.feature!]} ({step.featureValue}) ≤ {step.threshold}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                        <span className="font-semibold text-sky-700">
                          {step.branch === 'left' ? 'True (left)' : 'False (right)'}
                        </span>
                      </div>
                      <span className="font-mono tabular-nums text-slate-500 shrink-0">
                        n={step.samples}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>

          <div
            className={`p-3.5 rounded-lg border text-xs flex items-center justify-between gap-3 ${
              treesDisagree
                ? 'bg-amber-50 border-amber-200 text-amber-900'
                : 'bg-slate-50 border-slate-200 text-slate-700'
            }`}
          >
            <div>
              <span className="font-semibold">
                Overfit Comparison (d = 8): Predicted &ldquo;{overfitTrace.label}&rdquo;
              </span>{' '}
              <span className="font-mono tabular-nums text-[11px]">
                (leaf n={overfitTrace.leaf.samples}, {(overfitTrace.confidence * 100).toFixed(0)}% purity)
              </span>
            </div>
            <span className="font-medium shrink-0">
              {treesDisagree ? '▲ Prediction flips under overfitting' : '● Agrees with chosen depth'}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};
