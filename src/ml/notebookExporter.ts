import {
  DepthEvaluation,
  GroupEvaluation,
  GroupName,
} from './decisionTree';
import { STARTER_LEARNERS_CSV } from '../data/learners';

export interface ResponsibleAiNote {
  intendedUse: string;
  notIntendedFor: string;
  dataLimits: string;
  resultsByGroup: string;
  possibleHarm: string;
  humanCheck: string;
  reflection: string;
  companionLink: string;
}

export interface NotebookExportConfig {
  chosenDepth: number;
  overfitDepth: number | null;
  testSize: number;
  randomState: number;
  stratify: boolean;
  includeGridSearch: boolean;
  evaluations: DepthEvaluation[];
  groupResults: Record<GroupName, GroupEvaluation>;
  note: ResponsibleAiNote;
}

function toLines(text: string): string[] {
  const lines = text.split('\n');
  return lines.map((line, i) => (i < lines.length - 1 ? `${line}\n` : line));
}

export function buildResponsibleAiMarkdown(
  note: ResponsibleAiNote,
  chosenDepth: number,
  groupResults: Record<GroupName, GroupEvaluation>,
): string {
  const north = groupResults.North;
  const south = groupResults.South;
  const groupSummaryLine = `Chosen max_depth=${chosenDepth}: Group North test accuracy ${(north.accuracy * 100).toFixed(1)}% (${north.correctCount}/${north.totalTestRows} rows); Group South test accuracy ${(south.accuracy * 100).toFixed(1)}% (${south.correctCount}/${south.totalTestRows} rows).`;

  return `# Responsible-AI Note: Course Completion Decision Tree

## Intended use
${note.intendedUse.trim()}

## Not intended for
${note.notIntendedFor.trim()}

## Data and its limits
${note.dataLimits.trim()}

## Results by group
${note.resultsByGroup.trim() || groupSummaryLine}

## Possible harm
${note.possibleHarm.trim()}

## Human check
${note.humanCheck.trim()}

## Decision & Reflection
${note.reflection.trim()}${note.companionLink.trim() ? `\n\nCompanion link: ${note.companionLink.trim()}` : ''}
`;
}

export function buildColabNotebookJson(config: NotebookExportConfig): string {
  const {
    chosenDepth,
    overfitDepth,
    testSize,
    randomState,
    stratify,
    includeGridSearch,
    groupResults,
    note,
  } = config;

  const stratifyExpr = stratify ? 'y' : 'None';

  const cells: Array<{
    cell_type: 'markdown' | 'code';
    metadata: Record<string, unknown>;
    source: string[];
    outputs?: unknown[];
    execution_count?: number | null;
  }> = [
    {
      cell_type: 'markdown',
      metadata: {},
      source: toLines(
        `# Milestone 5: Check Overfitting & Write a Responsible-AI Note\n\n` +
          `Fictional course-completion dataset (\`learners.csv\`, 120 learners across Group North and Group South). ` +
          `\`Group\` is excluded from model features and reserved strictly for post-hoc fairness evaluation.\n\n` +
          `- **Selected split**: \`test_size=${testSize}\`, \`random_state=${randomState}\`, \`stratify=${stratify ? 'y' : 'None'}\`\n` +
          `- **Chosen depth**: \`max_depth=${chosenDepth}\`${overfitDepth ? ` (overfitting observed from depth ${overfitDepth})` : ''}`,
      ),
    },
    {
      cell_type: 'code',
      metadata: {},
      execution_count: null,
      outputs: [],
      source: toLines(
        `import io\nimport pandas as pd\nimport matplotlib.pyplot as plt\n` +
          `from sklearn.model_selection import train_test_split${includeGridSearch ? ', GridSearchCV' : ''}\n` +
          `from sklearn.tree import DecisionTreeClassifier\n` +
          `from sklearn.metrics import accuracy_score, confusion_matrix, ConfusionMatrixDisplay\n\n` +
          `CSV_DATA = """${STARTER_LEARNERS_CSV.trim()}"""\n\n` +
          `df = pd.read_csv(io.StringIO(CSV_DATA))\n` +
          `features = ["VideosWatched", "QuizzesTried", "ForumPosts", "DaysActive"]\n` +
          `X = df[features]\n` +
          `y = (df["Completed"] == "yes").astype(int)\n\n` +
          `X_train, X_test, y_train, y_test, g_train, g_test = train_test_split(\n` +
          `    X, y, df["Group"], test_size=${testSize}, random_state=${randomState}, stratify=${stratifyExpr}\n` +
          `)\n` +
          `print(f"Total rows: {len(df)} | Train: {len(X_train)} | Test: {len(X_test)}")\n` +
          `print("Test rows by group:", g_test.value_counts().to_dict())`,
      ),
    },
    {
      cell_type: 'markdown',
      metadata: {},
      source: toLines(
        `## Required Check 1 & 2: Depth Sweep (d = 1 to 8) & Overfitting Curve\n\n` +
          `Train \`DecisionTreeClassifier(max_depth=d, random_state=0)\` for \`d = 1..8\`, table training and test accuracy, and plot both lines against depth.`,
      ),
    },
    {
      cell_type: 'code',
      metadata: {},
      execution_count: null,
      outputs: [],
      source: toLines(
        `rows = []\n` +
          `for d in range(1, 9):\n` +
          `    clf = DecisionTreeClassifier(max_depth=d, random_state=${randomState})\n` +
          `    clf.fit(X_train, y_train)\n` +
          `    train_acc = accuracy_score(y_train, clf.predict(X_train))\n` +
          `    test_acc = accuracy_score(y_test, clf.predict(X_test))\n` +
          `    rows.append({\n` +
          `        "max_depth": d,\n` +
          `        "train_accuracy": round(train_acc, 4),\n` +
          `        "test_accuracy": round(test_acc, 4),\n` +
          `        "gap": round(train_acc - test_acc, 4),\n` +
          `    })\n\n` +
          `results_df = pd.DataFrame(rows)\n` +
          `display(results_df)\n\n` +
          `plt.figure(figsize=(8, 4.5))\n` +
          `plt.plot(results_df["max_depth"], results_df["train_accuracy"], marker="o", label="Train accuracy", color="#0284C7", linewidth=2)\n` +
          `plt.plot(results_df["max_depth"], results_df["test_accuracy"], marker="s", label="Test accuracy", color="#059669", linewidth=2)\n` +
          `plt.axvline(${chosenDepth}, linestyle="--", color="#D97706", label="Chosen depth (${chosenDepth})")\n` +
          `plt.xlabel("max_depth")\n` +
          `plt.ylabel("Accuracy")\n` +
          `plt.title("Decision Tree Overfitting Check (learners.csv)")\n` +
          `plt.xticks(range(1, 9))\n` +
          `plt.ylim(0.5, 1.03)\n` +
          `plt.grid(alpha=0.25)\n` +
          `plt.legend()\n` +
          `plt.tight_layout()\n` +
          `plt.show()`,
      ),
    },
    {
      cell_type: 'markdown',
      metadata: {},
      source: toLines(
        `## Required Check 3: Chosen Depth (d = ${chosenDepth}), Confusion Matrix & Group Accuracy\n\n` +
          `Evaluate test confusion matrix and report test accuracy separately for Group North and Group South.`,
      ),
    },
    {
      cell_type: 'code',
      metadata: {},
      execution_count: null,
      outputs: [],
      source: toLines(
        `chosen_clf = DecisionTreeClassifier(max_depth=${chosenDepth}, random_state=${randomState})\n` +
          `chosen_clf.fit(X_train, y_train)\n` +
          `y_pred = chosen_clf.predict(X_test)\n\n` +
          `cm = confusion_matrix(y_test, y_pred)\n` +
          `print("Overall Test Confusion Matrix (rows=actual [no, yes], cols=pred [no, yes]):")\n` +
          `print(cm)\n\n` +
          `disp = ConfusionMatrixDisplay(confusion_matrix=cm, display_labels=["no", "yes"])\n` +
          `disp.plot(cmap="Blues")\n` +
          `plt.title(f"Test Confusion Matrix (max_depth=${chosenDepth})")\n` +
          `plt.show()\n\n` +
          `for grp in ["North", "South"]:\n` +
          `    mask = (g_test == grp).values\n` +
          `    grp_acc = accuracy_score(y_test[mask], y_pred[mask])\n` +
          `    print(f"Group {grp}: accuracy={grp_acc:.4f} (n={mask.sum()} test rows)")`,
      ),
    },
    {
      cell_type: 'code',
      metadata: {},
      execution_count: null,
      outputs: [],
      source: toLines(
        `# Dummy data checks: ordinary learner vs boundary case\n` +
          `dummy_cases = pd.DataFrame([\n` +
          `    {"VideosWatched": 14, "QuizzesTried": 7, "ForumPosts": 6, "DaysActive": 18},  # Ordinary engaged learner\n` +
          `    {"VideosWatched": 0, "QuizzesTried": 10, "ForumPosts": 0, "DaysActive": 2},   # Boundary: zero videos, max quizzes\n` +
          `])\n` +
          `dummy_preds = chosen_clf.predict(dummy_cases)\n` +
          `for i, pred in enumerate(dummy_preds):\n` +
          `    label = "yes" if pred == 1 else "no"\n` +
          `    print(f"Dummy case {i+1}: {dummy_cases.iloc[i].to_dict()} -> predicted Completed={label}")`,
      ),
    },
  ];

  if (includeGridSearch) {
    cells.push({
      cell_type: 'code',
      metadata: {},
      execution_count: null,
      outputs: [],
      source: toLines(
        `# Optional Stretch: Compare with 5-fold GridSearchCV over max_depth\n` +
          `grid = GridSearchCV(\n` +
          `    DecisionTreeClassifier(random_state=${randomState}),\n` +
          `    param_grid={"max_depth": list(range(1, 9))},\n` +
          `    cv=5,\n` +
          `    scoring="accuracy",\n` +
          `)\n` +
          `grid.fit(X_train, y_train)\n` +
          `print("Best CV max_depth:", grid.best_params_["max_depth"])\n` +
          `print("Best 5-fold CV accuracy:", round(grid.best_score_, 4))`,
      ),
    });
  }

  cells.push({
    cell_type: 'markdown',
    metadata: {},
    source: toLines(buildResponsibleAiMarkdown(note, chosenDepth, groupResults)),
  });

  const notebook = {
    nbformat: 4,
    nbformat_minor: 5,
    metadata: {
      colab: {
        provenance: [],
      },
      kernelspec: {
        display_name: 'Python 3',
        name: 'python3',
      },
      language_info: {
        name: 'python',
      },
    },
    cells,
  };

  return JSON.stringify(notebook, null, 2);
}
