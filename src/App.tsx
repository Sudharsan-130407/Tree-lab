import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  SlidersHorizontal,
  Table2,
  Upload,
} from 'lucide-react';
import { DEFAULT_LEARNERS, parseLearnersCsv } from './data/learners';
import {
  computeConfusionMatrix,
  detectOverfittingDepth,
  evaluateByGroup,
  evaluateDepthSweep,
  LearnerRecord,
  runGridSearchCV5Fold,
  trainTestSplit,
} from './ml/decisionTree';
import {
  buildColabNotebookJson,
  buildResponsibleAiMarkdown,
  ResponsibleAiNote,
} from './ml/notebookExporter';
import { OverfittingChart } from './components/OverfittingChart';
import { TreeVisualizer } from './components/TreeVisualizer';
import { FairnessSection } from './components/FairnessSection';
import { CaseTesterSection } from './components/CaseTesterSection';
import { AiNoteSection } from './components/AiNoteSection';

const STORAGE_KEY = 'treelab_ai_note_v1';

function buildDefaultNote(
  chosenDepth: number,
  northAcc: number,
  northN: number,
  southAcc: number,
  southN: number,
): ResponsibleAiNote {
  return {
    intendedUse:
      'Course instructors and student-success advisors would view weekly completion-risk flags to prioritize early, supportive check-ins. Learners flagged as at-risk would receive optional office-hour invitations or study-group reminders.',
    notIntendedFor:
      'This model must never automatically unenroll learners, withhold grades or certificates, or trigger punitive academic warnings without human review.',
    dataLimits:
      'The dataset contains 120 fictional learners (90 in Group North and 30 in Group South) across four behavioral counts: VideosWatched, QuizzesTried, ForumPosts, and DaysActive. It leaves out quiz scores, assignment quality, prior background, caring or work schedules, and offline study time.',
    resultsByGroup: `At max_depth=${chosenDepth}, Group North test accuracy is ${(
      northAcc * 100
    ).toFixed(1)}% (${northN} test rows) and Group South test accuracy is ${(
      southAcc * 100
    ).toFixed(1)}% (${southN} test rows). Group South has far fewer records (30/120 overall), so a single prediction swings its test score sharply.`,
    possibleHarm:
      'Learners who study offline, watch videos without clicking forum posts, or belong to the smaller Group South cohort could be misclassified as non-completers. If used punitively or with condescending outreach, false negatives could discourage capable learners.',
    humanCheck:
      'Before contacting or advising a learner, an instructor reviews recent quiz grades, assignment submissions, and any extenuating circumstances shared by the learner, using the model score only as a prompt for supportive outreach.',
    reflection: `I selected max_depth=${chosenDepth} because test accuracy peaks there before training accuracy climbs toward 100% while test accuracy stalls or drops from depth ${chosenDepth + 1} onward. Testing boundary dummy cases (such as 0 videos with 10 quizzes) showed how deeper trees memorize isolated training combinations.`,
    companionLink: '',
  };
}

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function App() {
  const [records, setRecords] = useState<LearnerRecord[]>(DEFAULT_LEARNERS);
  const [csvError, setCsvError] = useState<string | null>(null);
  const [showDataPreview, setShowDataPreview] = useState(false);

  const [testSize, setTestSize] = useState<number>(0.25);
  const [randomState, setRandomState] = useState<number>(0);
  const [stratify, setStratify] = useState<boolean>(true);
  const [includeGridSearch, setIncludeGridSearch] = useState<boolean>(false);

  const { train, test } = useMemo(
    () => trainTestSplit(records, testSize, randomState, stratify),
    [records, testSize, randomState, stratify],
  );

  const evaluations = useMemo(
    () => evaluateDepthSweep(train, test, randomState, 8),
    [train, test, randomState],
  );

  const { bestDepth, overfitStartDepth } = useMemo(
    () => detectOverfittingDepth(evaluations),
    [evaluations],
  );

  const [chosenDepth, setChosenDepth] = useState<number>(bestDepth);

  useEffect(() => {
    setChosenDepth(bestDepth);
  }, [bestDepth]);

  const activeEval =
    evaluations.find((e) => e.depth === chosenDepth) ?? evaluations[0];
  const overfitEval = evaluations[evaluations.length - 1];

  const overallConfusionMatrix = useMemo(
    () => computeConfusionMatrix(test, activeEval.tree),
    [test, activeEval.tree],
  );

  const groupResults = useMemo(
    () => evaluateByGroup(activeEval.tree, test),
    [activeEval.tree, test],
  );

  const cvOutput = useMemo(
    () => runGridSearchCV5Fold(train, randomState, 8),
    [train, randomState],
  );

  const [note, setNote] = useState<ResponsibleAiNote>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        return JSON.parse(saved) as ResponsibleAiNote;
      }
    } catch {
      // Fallback to default note
    }
    return buildDefaultNote(
      bestDepth,
      groupResults.North.accuracy,
      groupResults.North.totalTestRows,
      groupResults.South.accuracy,
      groupResults.South.totalTestRows,
    );
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(note));
    } catch {
      // Ignore storage quota errors
    }
  }, [note]);

  const handleUploadCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseLearnersCsv(text);
      if (parsed.length < 20) {
        setCsvError('Dataset needs at least 20 rows for train/test evaluation.');
        return;
      }
      setRecords(parsed);
      setCsvError(null);
    } catch (err) {
      setCsvError(err instanceof Error ? err.message : 'Unable to parse CSV file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleDownloadNotebook = () => {
    const json = buildColabNotebookJson({
      chosenDepth,
      overfitDepth: overfitStartDepth,
      testSize,
      randomState,
      stratify,
      includeGridSearch,
      evaluations,
      groupResults,
      note,
    });
    triggerDownload('overfitting-check.ipynb', json, 'application/x-ipynb+json');
  };

  const handleDownloadMarkdown = () => {
    const md = buildResponsibleAiMarkdown(note, chosenDepth, groupResults);
    triggerDownload('responsible-ai-note.md', md, 'text/markdown;charset=utf-8');
  };

  const handleCopyMarkdown = async (): Promise<boolean> => {
    try {
      const md = buildResponsibleAiMarkdown(note, chosenDepth, groupResults);
      await navigator.clipboard.writeText(md);
      return true;
    } catch {
      return false;
    }
  };

  const handleResetNote = () => {
    setNote(
      buildDefaultNote(
        chosenDepth,
        groupResults.North.accuracy,
        groupResults.North.totalTestRows,
        groupResults.South.accuracy,
        groupResults.South.totalTestRows,
      ),
    );
  };

  const northTotal = records.filter((r) => r.Group === 'North').length;
  const southTotal = records.filter((r) => r.Group === 'South').length;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-[1200px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#overfitting"
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            TreeLab
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a
              href="#overfitting"
              className="hover:text-slate-900 transition-colors duration-150 whitespace-nowrap shrink-0"
            >
              Overfitting Curve
            </a>
            <a
              href="#group-fairness"
              className="hover:text-slate-900 transition-colors duration-150 whitespace-nowrap shrink-0"
            >
              Group Fairness
            </a>
            <a
              href="#case-tester"
              className="hover:text-slate-900 transition-colors duration-150 whitespace-nowrap shrink-0"
            >
              Case Tester
            </a>
            <a
              href="#ai-note"
              className="hover:text-slate-900 transition-colors duration-150 whitespace-nowrap shrink-0"
            >
              AI Note
            </a>
          </nav>

          <button
            type="button"
            onClick={handleDownloadNotebook}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export Colab (.ipynb)</span>
          </button>
        </div>
      </header>

      <main className="max-w-[1200px] mx-auto px-6 py-10 space-y-14">
        {/* Hero Header & Key Metrics Strip */}
        <section id="overfitting" className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-2xl space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
                <span>{records.length} fictional learners</span>
                <span aria-hidden="true">·</span>
                <span>{northTotal} North / {southTotal} South</span>
                <span aria-hidden="true">·</span>
                <span>4 behavioral features</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">random_state={randomState}</span>
              </div>
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 text-balance">
                Decision Tree Overfitting &amp; Responsible-AI Workbench
              </h1>
              <p className="text-base text-slate-600 leading-relaxed">
                Train <span className="font-mono text-sm text-slate-800">DecisionTreeClassifier</span> across depths 1 to 8, pinpoint where test accuracy stalls while training accuracy climbs, audit Group North vs South accuracy, and export a ready-to-run Colab notebook.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowDataPreview((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Table2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{showDataPreview ? 'Hide Dataset' : 'Inspect learners.csv'}</span>
              </button>

              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer">
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Load Custom CSV</span>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleUploadCsv}
                  className="sr-only"
                />
              </label>

              {records !== DEFAULT_LEARNERS && (
                <button
                  type="button"
                  onClick={() => {
                    setRecords(DEFAULT_LEARNERS);
                    setCsvError(null);
                  }}
                  className="px-3 py-2 text-xs font-medium text-sky-700 bg-sky-50 border border-sky-200 rounded-lg hover:bg-sky-100 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Restore Starter CSV
                </button>
              )}
            </div>
          </div>

          {csvError && (
            <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
              {csvError}
            </div>
          )}

          {showDataPreview && (
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span className="font-semibold text-slate-900">
                  learners.csv Preview (showing first 12 of {records.length} rows)
                </span>
                <span className="font-mono">Group kept out of training features</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-mono tabular-nums border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-4 font-medium">LearnerID</th>
                      <th className="py-2 pr-4 font-medium">VideosWatched</th>
                      <th className="py-2 pr-4 font-medium">QuizzesTried</th>
                      <th className="py-2 pr-4 font-medium">ForumPosts</th>
                      <th className="py-2 pr-4 font-medium">DaysActive</th>
                      <th className="py-2 pr-4 font-medium">Group</th>
                      <th className="py-2 font-medium">Completed</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {records.slice(0, 12).map((row) => (
                      <tr key={row.LearnerID}>
                        <td className="py-1.5 pr-4">{row.LearnerID}</td>
                        <td className="py-1.5 pr-4">{row.VideosWatched}</td>
                        <td className="py-1.5 pr-4">{row.QuizzesTried}</td>
                        <td className="py-1.5 pr-4">{row.ForumPosts}</td>
                        <td className="py-1.5 pr-4">{row.DaysActive}</td>
                        <td className="py-1.5 pr-4">{row.Group}</td>
                        <td className="py-1.5 font-semibold">{row.Completed}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 4-Column KPI Summary Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="text-xs font-medium text-slate-500">Peak Test Accuracy</div>
              <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
                {(evaluations[bestDepth - 1].testAccuracy * 100).toFixed(1)}%
              </div>
              <div className="inline-flex items-center gap-1.5 text-xs text-emerald-700 font-medium mt-2">
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Achieved at max_depth = {bestDepth}</span>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="text-xs font-medium text-slate-500">Overfitting Onset</div>
              <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
                {overfitStartDepth !== null ? `Depth ${overfitStartDepth}+` : 'None'}
              </div>
              <div className="inline-flex items-center gap-1.5 text-xs text-amber-700 font-medium mt-2">
                <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  Train rises to {(overfitEval.trainAccuracy * 100).toFixed(0)}% while test stalls
                </span>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="text-xs font-medium text-slate-500">
                Active Depth (d = {chosenDepth})
              </div>
              <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
                {(activeEval.testAccuracy * 100).toFixed(1)}% test
              </div>
              <div className="text-xs font-mono tabular-nums text-slate-600 mt-2">
                Train {(activeEval.trainAccuracy * 100).toFixed(1)}% · Gap{' '}
                {(activeEval.gap * 100).toFixed(1)}pp
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="text-xs font-medium text-slate-500">Group Test Split</div>
              <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
                {(groupResults.North.accuracy * 100).toFixed(0)}% /{' '}
                {(groupResults.South.accuracy * 100).toFixed(0)}%
              </div>
              <div className="text-xs font-mono tabular-nums text-slate-600 mt-2">
                North (n={groupResults.North.totalTestRows}) · South (n=
                {groupResults.South.totalTestRows})
              </div>
            </div>
          </div>

          {/* Two-Zone Sandbox Layout: Left Stage (Chart + Table) & Right Control/Tree Deck */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Left Stage: Accuracy Plot + Depth Table */}
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900">
                      Accuracy vs Tree Depth (d = 1 to 8)
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {overfitStartDepth !== null
                        ? `Test accuracy stops improving after depth ${bestDepth} while training accuracy continues rising from depth ${overfitStartDepth} onward.`
                        : 'Adjust split controls or click any depth node to inspect.'}
                    </p>
                  </div>
                </div>

                <OverfittingChart
                  evaluations={evaluations}
                  chosenDepth={chosenDepth}
                  onSelectDepth={setChosenDepth}
                  overfitStartDepth={overfitStartDepth}
                  bestDepth={bestDepth}
                  showCvOverlay={includeGridSearch}
                  cvResults={cvOutput.results}
                />
              </div>

              {/* Depth 1-8 Table (Required Check 1) */}
              <div className="pt-4 border-t border-slate-200">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Depth Sweep Table (click row to inspect)
                  </h3>
                  <span className="text-xs font-mono tabular-nums text-slate-500">
                    {train.length} train / {test.length} test rows
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs font-mono tabular-nums border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 pr-3 font-medium">max_depth</th>
                        <th className="py-2 pr-3 font-medium">Train Acc</th>
                        <th className="py-2 pr-3 font-medium">Test Acc</th>
                        <th className="py-2 pr-3 font-medium">Gap</th>
                        <th className="py-2 pr-3 font-medium">Leaves</th>
                        <th className="py-2 font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {evaluations.map((ev) => {
                        const isSelected = ev.depth === chosenDepth;
                        const isOverfit =
                          overfitStartDepth !== null && ev.depth >= overfitStartDepth;
                        const isBest = ev.depth === bestDepth;

                        return (
                          <tr
                            key={ev.depth}
                            onClick={() => setChosenDepth(ev.depth)}
                            className={`cursor-pointer transition-colors duration-150 ${
                              isSelected
                                ? 'bg-sky-50 text-slate-900 font-semibold'
                                : 'text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <td className="py-2 pr-3">d = {ev.depth}</td>
                            <td className="py-2 pr-3">{(ev.trainAccuracy * 100).toFixed(1)}%</td>
                            <td className="py-2 pr-3">{(ev.testAccuracy * 100).toFixed(1)}%</td>
                            <td className="py-2 pr-3">
                              {ev.gap >= 0 ? '+' : ''}
                              {(ev.gap * 100).toFixed(1)}pp
                            </td>
                            <td className="py-2 pr-3">{ev.leafCount}</td>
                            <td className="py-2 font-sans font-medium">
                              {isBest ? (
                                <span className="text-emerald-700">● Peak Test</span>
                              ) : isOverfit ? (
                                <span className="text-amber-700">▲ Overfitting</span>
                              ) : (
                                <span className="text-slate-500">Underfit / Fitting</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Right Control & Tree Structure Deck */}
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-6">
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <SlidersHorizontal className="w-4 h-4 text-slate-600" aria-hidden="true" />
                    <h2 className="text-base font-semibold text-slate-900">
                      Model &amp; Split Controls
                    </h2>
                  </div>
                  <span className="text-xs font-mono tabular-nums font-semibold text-sky-700">
                    max_depth = {chosenDepth}
                  </span>
                </div>

                {/* Depth Slider */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="depth-slider" className="font-medium text-slate-700">
                      Tree Depth Parameter (max_depth)
                    </label>
                    <span className="font-mono tabular-nums text-slate-900 font-semibold">
                      {chosenDepth} levels ({activeEval.leafCount} leaves)
                    </span>
                  </div>
                  <input
                    id="depth-slider"
                    type="range"
                    min={1}
                    max={8}
                    step={1}
                    value={chosenDepth}
                    onChange={(e) => setChosenDepth(Number(e.target.value))}
                    className="w-full accent-sky-600 cursor-pointer"
                  />
                  <div className="flex justify-between text-[11px] font-mono tabular-nums text-slate-400">
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((d) => (
                      <span key={d}>{d}</span>
                    ))}
                  </div>
                </div>

                {/* Split Configuration */}
                <div className="grid grid-cols-3 gap-3 pt-2 border-t border-slate-200 text-xs">
                  <div className="space-y-1">
                    <label htmlFor="test-size" className="text-slate-500 block">
                      Test Split
                    </label>
                    <select
                      id="test-size"
                      value={testSize}
                      onChange={(e) => setTestSize(Number(e.target.value))}
                      className="w-full px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-md font-mono text-slate-800 cursor-pointer"
                    >
                      <option value={0.2}>20%</option>
                      <option value={0.25}>25%</option>
                      <option value={0.3}>30%</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="random-state" className="text-slate-500 block">
                      random_state
                    </label>
                    <select
                      id="random-state"
                      value={randomState}
                      onChange={(e) => setRandomState(Number(e.target.value))}
                      className="w-full px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-md font-mono text-slate-800 cursor-pointer"
                    >
                      <option value={0}>0</option>
                      <option value={1}>1</option>
                      <option value={42}>42</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <span className="text-slate-500 block">Stratify y</span>
                    <button
                      type="button"
                      onClick={() => setStratify((s) => !s)}
                      className={`w-full px-2 py-1.5 rounded-md border font-mono text-xs transition-colors duration-150 cursor-pointer ${
                        stratify
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      {stratify ? 'On (y)' : 'Off'}
                    </button>
                  </div>
                </div>

                {/* Learned Decision Tree Structure */}
                <div className="pt-3 border-t border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-slate-900">
                      Learned Tree Splits (d = {chosenDepth})
                    </h3>
                    <span className="text-[11px] font-mono tabular-nums text-slate-500">
                      {activeEval.nodeCount} nodes · {activeEval.leafCount} leaves
                    </span>
                  </div>
                  <TreeVisualizer tree={activeEval.tree} maxRenderDepth={4} />
                </div>
              </div>
            </div>
          </div>
        </section>

        <hr className="border-slate-200" />

        {/* Required Check 3 & Stretch */}
        <FairnessSection
          chosenDepth={chosenDepth}
          onSelectDepth={setChosenDepth}
          evaluation={activeEval}
          overallConfusionMatrix={overallConfusionMatrix}
          groupResults={groupResults}
          includeGridSearch={includeGridSearch}
          onToggleGridSearch={() => setIncludeGridSearch((v) => !v)}
          cvResults={cvOutput.results}
          bestCvDepth={cvOutput.bestCvDepth}
        />

        <hr className="border-slate-200" />

        {/* Dummy Case & Boundary Tester */}
        <CaseTesterSection
          chosenDepth={chosenDepth}
          chosenTree={activeEval.tree}
          overfitTree={overfitEval.tree}
        />

        <hr className="border-slate-200" />

        {/* Required Check 4: Responsible-AI Note & Export */}
        <AiNoteSection
          note={note}
          onChangeNote={setNote}
          chosenDepth={chosenDepth}
          overfitStartDepth={overfitStartDepth}
          groupResults={groupResults}
          includeGridSearch={includeGridSearch}
          onDownloadNotebook={handleDownloadNotebook}
          onDownloadMarkdown={handleDownloadMarkdown}
          onCopyMarkdown={handleCopyMarkdown}
          onResetNote={handleResetNote}
        />
      </main>

      <footer className="border-t border-slate-200 bg-white mt-14">
        <div className="max-w-[1200px] mx-auto px-6 py-6 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span>
            Synthetic practice dataset (learners.csv, CC0 1.0) · Fictional course-completion records only
          </span>
          <span>Deterministic CART Decision Tree &amp; Colab (.ipynb) Exporter</span>
        </div>
      </footer>
    </div>
  );
}
