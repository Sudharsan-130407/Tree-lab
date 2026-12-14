import React from 'react';
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import {
  ConfusionMatrix,
  CvDepthResult,
  DepthEvaluation,
  GroupEvaluation,
  GroupName,
} from '../ml/decisionTree';

interface FairnessSectionProps {
  chosenDepth: number;
  onSelectDepth: (depth: number) => void;
  evaluation: DepthEvaluation;
  overallConfusionMatrix: ConfusionMatrix;
  groupResults: Record<GroupName, GroupEvaluation>;
  includeGridSearch: boolean;
  onToggleGridSearch: () => void;
  cvResults: CvDepthResult[];
  bestCvDepth: number;
}

export const FairnessSection: React.FC<FairnessSectionProps> = ({
  chosenDepth,
  onSelectDepth,
  evaluation,
  overallConfusionMatrix,
  groupResults,
  includeGridSearch,
  onToggleGridSearch,
  cvResults,
  bestCvDepth,
}) => {
  const north = groupResults.North;
  const south = groupResults.South;
  const disparity = Math.abs(north.accuracy - south.accuracy);

  return (
    <section id="group-fairness" className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
            Confusion Matrix &amp; Group Accuracy (North vs South)
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Group is excluded from training features and evaluated separately on the held-out test split.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-slate-600">Chosen depth:</span>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => onSelectDepth(d)}
                className={`px-2.5 py-1 text-xs font-mono tabular-nums rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                  chosenDepth === d
                    ? 'bg-white text-slate-900 font-semibold shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {d}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Confusion Matrix */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-4">
              <h3 className="text-base font-semibold text-slate-900">
                Test Confusion Matrix (max_depth = {chosenDepth})
              </h3>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                n = {overallConfusionMatrix.total} test rows
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div />
              <div className="py-1.5 font-medium text-slate-600">Pred: no</div>
              <div className="py-1.5 font-medium text-slate-600">Pred: yes</div>

              <div className="flex items-center justify-end pr-2 font-medium text-slate-600">
                Actual: no
              </div>
              <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200">
                <div className="text-2xl font-semibold font-mono tabular-nums text-emerald-900">
                  {overallConfusionMatrix.tn}
                </div>
                <div className="text-[11px] font-medium text-emerald-700 mt-0.5">
                  True Negative
                </div>
              </div>
              <div className="p-4 rounded-lg bg-amber-50 border border-amber-200">
                <div className="text-2xl font-semibold font-mono tabular-nums text-amber-900">
                  {overallConfusionMatrix.fp}
                </div>
                <div className="text-[11px] font-medium text-amber-700 mt-0.5">
                  False Positive
                </div>
              </div>

              <div className="flex items-center justify-end pr-2 font-medium text-slate-600">
                Actual: yes
              </div>
              <div className="p-4 rounded-lg bg-rose-50 border border-rose-200">
                <div className="text-2xl font-semibold font-mono tabular-nums text-rose-900">
                  {overallConfusionMatrix.fn}
                </div>
                <div className="text-[11px] font-medium text-rose-700 mt-0.5">
                  False Negative
                </div>
              </div>
              <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200">
                <div className="text-2xl font-semibold font-mono tabular-nums text-emerald-900">
                  {overallConfusionMatrix.tp}
                </div>
                <div className="text-[11px] font-medium text-emerald-700 mt-0.5">
                  True Positive
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 pt-4 mt-5 border-t border-slate-200 text-xs">
            <div>
              <div className="text-slate-500">Test Accuracy</div>
              <div className="text-base font-semibold font-mono tabular-nums text-slate-900 mt-0.5">
                {(evaluation.testAccuracy * 100).toFixed(1)}%
              </div>
            </div>
            <div>
              <div className="text-slate-500">Precision (yes)</div>
              <div className="text-base font-semibold font-mono tabular-nums text-slate-900 mt-0.5">
                {(overallConfusionMatrix.precision * 100).toFixed(1)}%
              </div>
            </div>
            <div>
              <div className="text-slate-500">Recall (yes)</div>
              <div className="text-base font-semibold font-mono tabular-nums text-slate-900 mt-0.5">
                {(overallConfusionMatrix.recall * 100).toFixed(1)}%
              </div>
            </div>
          </div>
        </div>

        {/* Group North vs South Comparison */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-4 mb-5">
              <h3 className="text-base font-semibold text-slate-900">
                Separate Test Accuracy by Study Centre
              </h3>
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                  disparity > 0.15 ? 'text-amber-700' : 'text-emerald-700'
                }`}
              >
                {disparity > 0.15 ? (
                  <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>Gap: {(disparity * 100).toFixed(1)} percentage points</span>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {[north, south].map((grp) => (
                <div
                  key={grp.group}
                  className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-3"
                >
                  <div className="flex items-baseline justify-between">
                    <span className="text-sm font-semibold text-slate-900">
                      Group {grp.group}
                    </span>
                    <span className="text-xs font-mono tabular-nums text-slate-500">
                      {grp.correctCount}/{grp.totalTestRows} test rows
                    </span>
                  </div>

                  <div className="text-3xl font-semibold font-mono tabular-nums text-slate-900">
                    {(grp.accuracy * 100).toFixed(1)}%
                  </div>

                  <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-200 ${
                        grp.group === 'North' ? 'bg-sky-600' : 'bg-emerald-600'
                      }`}
                      style={{ width: `${Math.round(grp.accuracy * 100)}%` }}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200 text-[11px] font-mono tabular-nums text-slate-600">
                    <span>FP (false alarm): {grp.confusionMatrix.fp}</span>
                    <span>FN (missed): {grp.confusionMatrix.fn}</span>
                    <span>Actual yes: {grp.actualYesCount}</span>
                    <span>Actual no: {grp.actualNoCount}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-200 flex items-start gap-2.5 text-xs text-slate-600 leading-relaxed">
            <Info className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" aria-hidden="true" />
            <p>
              Group South represents only 30 of the 120 learners ({south.totalTestRows} rows in this test split).
              With so few test rows, each single prediction changes South&apos;s accuracy by{' '}
              <span className="font-mono tabular-nums font-medium text-slate-900">
                {south.totalTestRows > 0 ? (100 / south.totalTestRows).toFixed(1) : '0.0'}%
              </span>
              , so apparent parity or disparity must be reported alongside sample counts.
            </p>
          </div>
        </div>
      </div>

      {/* Optional Stretch: 5-Fold GridSearchCV Comparison */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Optional Stretch: 5-Fold Cross-Validation (GridSearchCV)
            </h3>
            <p className="text-xs text-slate-600 mt-1">
              Compare your chosen holdout depth (<span className="font-mono">d = {chosenDepth}</span>) with 5-fold stratified CV on the training split (<span className="font-mono">best CV d = {bestCvDepth}</span>).
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleGridSearch}
            className={`px-4 py-2 text-xs font-medium rounded-lg border transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
              includeGridSearch
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            {includeGridSearch ? 'Hide 5-Fold CV Overlay' : 'Show 5-Fold CV Comparison'}
          </button>
        </div>

        {includeGridSearch && (
          <div className="mt-5 pt-5 border-t border-slate-200 space-y-4">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-mono tabular-nums border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-4 font-medium">max_depth</th>
                    <th className="py-2 pr-4 font-medium">5-Fold CV Mean</th>
                    <th className="py-2 pr-4 font-medium">Std Dev (±)</th>
                    <th className="py-2 font-medium">Fold Accuracies</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {cvResults.map((cv) => {
                    const isBestCv = cv.depth === bestCvDepth;
                    return (
                      <tr
                        key={cv.depth}
                        className={isBestCv ? 'bg-violet-50/60 font-medium text-slate-900' : 'text-slate-700'}
                      >
                        <td className="py-2 pr-4">
                          d = {cv.depth} {isBestCv ? '(CV Best)' : ''}
                        </td>
                        <td className="py-2 pr-4">{(cv.meanAccuracy * 100).toFixed(1)}%</td>
                        <td className="py-2 pr-4">±{(cv.stdAccuracy * 100).toFixed(1)}%</td>
                        <td className="py-2 text-slate-500">
                          [{cv.foldAccuracies.map((a) => `${(a * 100).toFixed(0)}%`).join(', ')}]
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              {bestCvDepth === chosenDepth
                ? `Both the holdout split and 5-fold CV agree on max_depth=${chosenDepth}, showing stable generalization across folds.`
                : `5-fold CV selects max_depth=${bestCvDepth} while the single holdout split peaks at max_depth=${chosenDepth}. Because the training set has only ${evaluation.trainTotal} rows (around ${Math.round(evaluation.trainTotal / 5)} per fold), averaging across 5 folds favors slightly shallower trees that resist variance on small samples.`}
            </p>
          </div>
        )}
      </div>
    </section>
  );
};
