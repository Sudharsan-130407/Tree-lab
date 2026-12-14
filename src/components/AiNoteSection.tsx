import React, { useState } from 'react';
import { Check, CheckCircle2, Circle, Copy, Download, RefreshCw } from 'lucide-react';
import { GroupEvaluation, GroupName } from '../ml/decisionTree';
import { ResponsibleAiNote } from '../ml/notebookExporter';

interface AiNoteSectionProps {
  note: ResponsibleAiNote;
  onChangeNote: (next: ResponsibleAiNote) => void;
  chosenDepth: number;
  overfitStartDepth: number | null;
  groupResults: Record<GroupName, GroupEvaluation>;
  includeGridSearch: boolean;
  onDownloadNotebook: () => void;
  onDownloadMarkdown: () => void;
  onCopyMarkdown: () => Promise<boolean>;
  onResetNote: () => void;
}

const NOTE_FIELDS: Array<{
  key: keyof ResponsibleAiNote;
  label: string;
  hint: string;
  rows: number;
}> = [
  {
    key: 'intendedUse',
    label: 'Intended use',
    hint: 'Who would see the prediction, and what helpful action would follow?',
    rows: 3,
  },
  {
    key: 'notIntendedFor',
    label: 'Not intended for',
    hint: 'One decision this model must never make on its own.',
    rows: 2,
  },
  {
    key: 'dataLimits',
    label: 'Data and its limits',
    hint: 'How many rows, how many in each group, and what the columns leave out.',
    rows: 3,
  },
  {
    key: 'resultsByGroup',
    label: 'Results by group',
    hint: 'Test accuracy for North and for South, with the number of test rows behind each figure.',
    rows: 2,
  },
  {
    key: 'possibleHarm',
    label: 'Possible harm',
    hint: 'Who could be treated unfairly if the model is wrong, and how?',
    rows: 3,
  },
  {
    key: 'humanCheck',
    label: 'Human check',
    hint: 'What a person reviews before anything happens to a learner.',
    rows: 3,
  },
  {
    key: 'reflection',
    label: 'Decision & reflection (own words)',
    hint: 'Explain why you chose your max_depth and one takeaway from testing dummy/boundary cases.',
    rows: 3,
  },
];

export const AiNoteSection: React.FC<AiNoteSectionProps> = ({
  note,
  onChangeNote,
  chosenDepth,
  overfitStartDepth,
  groupResults,
  includeGridSearch,
  onDownloadNotebook,
  onDownloadMarkdown,
  onCopyMarkdown,
  onResetNote,
}) => {
  const [copied, setCopied] = useState(false);

  const north = groupResults.North;
  const south = groupResults.South;

  const syncGroupMetrics = () => {
    const syncedText = `At chosen max_depth=${chosenDepth}, Group North test accuracy is ${(
      north.accuracy * 100
    ).toFixed(1)}% (${north.correctCount}/${north.totalTestRows} test rows), while Group South test accuracy is ${(
      south.accuracy * 100
    ).toFixed(1)}% (${south.correctCount}/${south.totalTestRows} test rows). Because Group South only has ${south.totalTestRows} held-out test records, a single misclassification shifts its score by ${(100 / Math.max(1, south.totalTestRows)).toFixed(1)} percentage points.`;
    onChangeNote({ ...note, resultsByGroup: syncedText });
  };

  const handleCopy = async () => {
    const ok = await onCopyMarkdown();
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const checks = [
    {
      label: 'Depth 1–8 table & accuracy plot computed',
      done: true,
    },
    {
      label: `Overfitting depth named (d ≥ ${overfitStartDepth ?? chosenDepth + 1})`,
      done: overfitStartDepth !== null,
    },
    {
      label: `Confusion matrix & North/South accuracy at d = ${chosenDepth}`,
      done: north.totalTestRows > 0 && south.totalTestRows > 0,
    },
    {
      label: 'Responsible-AI note covers intended use, harm, data limit & human check',
      done:
        note.intendedUse.trim().length > 20 &&
        note.possibleHarm.trim().length > 20 &&
        note.dataLimits.trim().length > 20 &&
        note.humanCheck.trim().length > 20,
    },
    {
      label: 'Optional stretch: 5-fold GridSearchCV comparison',
      done: includeGridSearch,
      optional: true,
    },
  ];

  return (
    <section id="ai-note" className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
            Responsible-AI Note &amp; Deliverable Export
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Author your Responsible-AI note from the template and export a complete Google Colab notebook (.ipynb) containing all tables, plots, and written analysis.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={syncGroupMetrics}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sync Live Metrics</span>
          </button>
          <button
            type="button"
            onClick={onResetNote}
            className="px-3 py-2 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Reset Draft
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Structured Note Form */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          {NOTE_FIELDS.map((field) => (
            <div key={field.key} className="space-y-1.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <label
                  htmlFor={`note-${field.key}`}
                  className="text-sm font-semibold text-slate-900"
                >
                  {field.label}
                </label>
                <span className="text-xs text-slate-500">{field.hint}</span>
              </div>
              <textarea
                id={`note-${field.key}`}
                rows={field.rows}
                value={note[field.key]}
                onChange={(e) =>
                  onChangeNote({
                    ...note,
                    [field.key]: e.target.value,
                  })
                }
                className="w-full px-3.5 py-2.5 text-sm text-slate-800 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-sky-600 transition-colors duration-150 leading-relaxed"
              />
            </div>
          ))}

          <div className="space-y-1.5 pt-2 border-t border-slate-200">
            <label
              htmlFor="note-companionLink"
              className="text-xs font-semibold text-slate-700 block"
            >
              Companion Google Drive / Colab Link (optional)
            </label>
            <input
              id="note-companionLink"
              type="url"
              placeholder="https://colab.research.google.com/drive/..."
              value={note.companionLink}
              onChange={(e) =>
                onChangeNote({
                  ...note,
                  companionLink: e.target.value,
                })
              }
              className="w-full px-3.5 py-2 text-xs font-mono text-slate-800 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-sky-600 transition-colors duration-150"
            />
          </div>
        </div>

        {/* Pass Checklist & Export Panel */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h3 className="text-base font-semibold text-slate-900">
              Pass Checklist
            </h3>
            <ul className="space-y-3">
              {checks.map((item) => (
                <li key={item.label} className="flex items-start gap-2.5 text-xs">
                  {item.done ? (
                    <CheckCircle2
                      className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  ) : (
                    <Circle
                      className="w-4 h-4 text-slate-300 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  )}
                  <span className={item.done ? 'text-slate-800' : 'text-slate-500'}>
                    {item.label}
                    {item.optional ? ' (optional)' : ''}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <h3 className="text-base font-semibold text-slate-900">
              Export Deliverables
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Upload the downloaded <span className="font-mono">.ipynb</span> directly to Google Colab, run all cells, and share a view-only link.
            </p>

            <div className="pt-2 space-y-2.5">
              <button
                type="button"
                onClick={onDownloadNotebook}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors duration-150 cursor-pointer"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>Download Colab Notebook (.ipynb)</span>
              </button>

              <button
                type="button"
                onClick={onDownloadMarkdown}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors duration-150 cursor-pointer"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>Download AI Note (.md)</span>
              </button>

              <button
                type="button"
                onClick={handleCopy}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors duration-150 cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                    <span>Copied Note to Clipboard</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" aria-hidden="true" />
                    <span>Copy Note Markdown</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
