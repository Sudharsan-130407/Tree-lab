export type GroupName = 'North' | 'South';
export type FeatureKey = 'VideosWatched' | 'QuizzesTried' | 'ForumPosts' | 'DaysActive';

export const FEATURE_KEYS: FeatureKey[] = [
  'VideosWatched',
  'QuizzesTried',
  'ForumPosts',
  'DaysActive',
];

export const FEATURE_LABELS: Record<FeatureKey, string> = {
  VideosWatched: 'Videos Watched',
  QuizzesTried: 'Quizzes Tried',
  ForumPosts: 'Forum Posts',
  DaysActive: 'Days Active',
};

export interface LearnerRecord {
  LearnerID: string;
  VideosWatched: number;
  QuizzesTried: number;
  ForumPosts: number;
  DaysActive: number;
  Group: GroupName;
  Completed: 'yes' | 'no';
}

export interface TreeLeaf {
  type: 'leaf';
  id: string;
  depth: number;
  samples: number;
  counts: [number, number]; // [no, yes]
  prediction: 0 | 1;
  gini: number;
}

export interface TreeSplit {
  type: 'split';
  id: string;
  depth: number;
  feature: FeatureKey;
  threshold: number;
  samples: number;
  counts: [number, number]; // [no, yes]
  prediction: 0 | 1;
  gini: number;
  left: TreeNode; // <= threshold
  right: TreeNode; // > threshold
}

export type TreeNode = TreeLeaf | TreeSplit;

export interface PathStep {
  nodeId: string;
  feature?: FeatureKey;
  threshold?: number;
  featureValue?: number;
  branch?: 'left' | 'right';
  samples: number;
  counts: [number, number];
  gini: number;
}

export interface PredictionTrace {
  prediction: 0 | 1;
  label: 'yes' | 'no';
  confidence: number;
  leaf: TreeLeaf;
  steps: PathStep[];
}

export interface ConfusionMatrix {
  tn: number;
  fp: number;
  fn: number;
  tp: number;
  total: number;
  accuracy: number;
  precision: number;
  recall: number;
  f1: number;
}

export interface DepthEvaluation {
  depth: number;
  trainAccuracy: number;
  testAccuracy: number;
  gap: number;
  trainCorrect: number;
  trainTotal: number;
  testCorrect: number;
  testTotal: number;
  leafCount: number;
  nodeCount: number;
  tree: TreeNode;
}

export interface GroupEvaluation {
  group: GroupName;
  totalTestRows: number;
  correctCount: number;
  accuracy: number;
  confusionMatrix: ConfusionMatrix;
  actualYesCount: number;
  actualNoCount: number;
}

export interface CvDepthResult {
  depth: number;
  meanAccuracy: number;
  stdAccuracy: number;
  foldAccuracies: number[];
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithSeed<T>(items: T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function trainTestSplit(
  records: LearnerRecord[],
  testSize: number,
  randomState: number,
  stratify: boolean,
): { train: LearnerRecord[]; test: LearnerRecord[] } {
  const rng = mulberry32(randomState + 101);
  if (!stratify) {
    const shuffled = shuffleWithSeed(records, rng);
    const testCount = Math.max(1, Math.round(records.length * testSize));
    return {
      test: shuffled.slice(0, testCount),
      train: shuffled.slice(testCount),
    };
  }

  const positives = shuffleWithSeed(
    records.filter((r) => r.Completed === 'yes'),
    rng,
  );
  const negatives = shuffleWithSeed(
    records.filter((r) => r.Completed === 'no'),
    rng,
  );

  const posTestCount = Math.max(1, Math.round(positives.length * testSize));
  const negTestCount = Math.max(1, Math.round(negatives.length * testSize));

  const test = [...positives.slice(0, posTestCount), ...negatives.slice(0, negTestCount)];
  const train = [...positives.slice(posTestCount), ...negatives.slice(negTestCount)];

  return {
    train: shuffleWithSeed(train, rng),
    test: shuffleWithSeed(test, rng),
  };
}

function computeGini(noCount: number, yesCount: number): number {
  const total = noCount + yesCount;
  if (total === 0) return 0;
  const p0 = noCount / total;
  const p1 = yesCount / total;
  return 1 - (p0 * p0 + p1 * p1);
}

function countLabels(rows: LearnerRecord[]): [number, number] {
  let no = 0;
  let yes = 0;
  for (const r of rows) {
    if (r.Completed === 'yes') yes++;
    else no++;
  }
  return [no, yes];
}

export function trainDecisionTree(
  trainRows: LearnerRecord[],
  maxDepth: number,
  randomState: number,
): TreeNode {
  const rng = mulberry32(randomState + 7919);
  let nextId = 0;

  function buildNode(rows: LearnerRecord[], depth: number): TreeNode {
    const id = `n${nextId++}`;
    const counts = countLabels(rows);
    const samples = rows.length;
    const gini = computeGini(counts[0], counts[1]);
    const prediction: 0 | 1 = counts[1] >= counts[0] ? 1 : 0;

    if (depth >= maxDepth || gini === 0 || samples < 2) {
      return {
        type: 'leaf',
        id,
        depth,
        samples,
        counts,
        prediction,
        gini,
      };
    }

    let bestScore = -1;
    let bestCandidates: { feature: FeatureKey; threshold: number }[] = [];

    const featureOrder = shuffleWithSeed(FEATURE_KEYS, rng);
    for (const feature of featureOrder) {
      const values = Array.from(new Set(rows.map((r) => r[feature]))).sort((a, b) => a - b);
      if (values.length < 2) continue;

      for (let i = 0; i < values.length - 1; i++) {
        const threshold = Number(((values[i] + values[i + 1]) / 2).toFixed(4));
        let leftNo = 0;
        let leftYes = 0;
        let rightNo = 0;
        let rightYes = 0;

        for (const r of rows) {
          if (r[feature] <= threshold) {
            if (r.Completed === 'yes') leftYes++;
            else leftNo++;
          } else {
            if (r.Completed === 'yes') rightYes++;
            else rightNo++;
          }
        }

        const leftTotal = leftNo + leftYes;
        const rightTotal = rightNo + rightYes;
        if (leftTotal === 0 || rightTotal === 0) continue;

        const weightedGini =
          (leftTotal / samples) * computeGini(leftNo, leftYes) +
          (rightTotal / samples) * computeGini(rightNo, rightYes);
        const gain = gini - weightedGini;

        if (gain > bestScore + 1e-12) {
          bestScore = gain;
          bestCandidates = [{ feature, threshold }];
        } else if (Math.abs(gain - bestScore) <= 1e-12 && gain > 1e-12) {
          bestCandidates.push({ feature, threshold });
        }
      }
    }

    if (bestCandidates.length === 0 || bestScore <= 1e-12) {
      return {
        type: 'leaf',
        id,
        depth,
        samples,
        counts,
        prediction,
        gini,
      };
    }

    const chosen = bestCandidates[Math.floor(rng() * bestCandidates.length)];
    const leftRows = rows.filter((r) => r[chosen.feature] <= chosen.threshold);
    const rightRows = rows.filter((r) => r[chosen.feature] > chosen.threshold);

    if (leftRows.length === 0 || rightRows.length === 0) {
      return {
        type: 'leaf',
        id,
        depth,
        samples,
        counts,
        prediction,
        gini,
      };
    }

    return {
      type: 'split',
      id,
      depth,
      feature: chosen.feature,
      threshold: chosen.threshold,
      samples,
      counts,
      prediction,
      gini,
      left: buildNode(leftRows, depth + 1),
      right: buildNode(rightRows, depth + 1),
    };
  }

  return buildNode(trainRows, 0);
}

export function predictSingle(
  tree: TreeNode,
  sample: Pick<LearnerRecord, FeatureKey>,
): PredictionTrace {
  const steps: PathStep[] = [];
  let current: TreeNode = tree;

  while (current.type === 'split') {
    const val = sample[current.feature];
    const branch: 'left' | 'right' = val <= current.threshold ? 'left' : 'right';
    steps.push({
      nodeId: current.id,
      feature: current.feature,
      threshold: current.threshold,
      featureValue: val,
      branch,
      samples: current.samples,
      counts: current.counts,
      gini: current.gini,
    });
    current = branch === 'left' ? current.left : current.right;
  }

  steps.push({
    nodeId: current.id,
    samples: current.samples,
    counts: current.counts,
    gini: current.gini,
  });

  const majorityCount = current.prediction === 1 ? current.counts[1] : current.counts[0];
  const confidence = current.samples > 0 ? majorityCount / current.samples : 0.5;

  return {
    prediction: current.prediction,
    label: current.prediction === 1 ? 'yes' : 'no',
    confidence,
    leaf: current,
    steps,
  };
}

export function countTreeStats(node: TreeNode): { nodes: number; leaves: number } {
  if (node.type === 'leaf') {
    return { nodes: 1, leaves: 1 };
  }
  const l = countTreeStats(node.left);
  const r = countTreeStats(node.right);
  return {
    nodes: 1 + l.nodes + r.nodes,
    leaves: l.leaves + r.leaves,
  };
}

export function computeConfusionMatrix(
  rows: LearnerRecord[],
  tree: TreeNode,
): ConfusionMatrix {
  let tn = 0;
  let fp = 0;
  let fn = 0;
  let tp = 0;

  for (const row of rows) {
    const actual = row.Completed === 'yes' ? 1 : 0;
    const pred = predictSingle(tree, row).prediction;
    if (actual === 0 && pred === 0) tn++;
    else if (actual === 0 && pred === 1) fp++;
    else if (actual === 1 && pred === 0) fn++;
    else tp++;
  }

  const total = rows.length;
  const accuracy = total > 0 ? (tp + tn) / total : 0;
  const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
  const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;

  return { tn, fp, fn, tp, total, accuracy, precision, recall, f1 };
}

export function evaluateDepthSweep(
  trainRows: LearnerRecord[],
  testRows: LearnerRecord[],
  randomState: number,
  maxDepthLimit = 8,
): DepthEvaluation[] {
  const results: DepthEvaluation[] = [];

  for (let depth = 1; depth <= maxDepthLimit; depth++) {
    const tree = trainDecisionTree(trainRows, depth, randomState);
    const trainCm = computeConfusionMatrix(trainRows, tree);
    const testCm = computeConfusionMatrix(testRows, tree);
    const stats = countTreeStats(tree);

    results.push({
      depth,
      trainAccuracy: trainCm.accuracy,
      testAccuracy: testCm.accuracy,
      gap: trainCm.accuracy - testCm.accuracy,
      trainCorrect: trainCm.tp + trainCm.tn,
      trainTotal: trainCm.total,
      testCorrect: testCm.tp + testCm.tn,
      testTotal: testCm.total,
      leafCount: stats.leaves,
      nodeCount: stats.nodes,
      tree,
    });
  }

  return results;
}

export function detectOverfittingDepth(evaluations: DepthEvaluation[]): {
  bestDepth: number;
  overfitStartDepth: number | null;
} {
  if (evaluations.length === 0) {
    return { bestDepth: 3, overfitStartDepth: null };
  }

  // Find the earliest depth achieving maximum test accuracy
  let maxTestAcc = -1;
  let bestDepth = 1;
  for (const ev of evaluations) {
    if (ev.testAccuracy > maxTestAcc + 1e-9) {
      maxTestAcc = ev.testAccuracy;
      bestDepth = ev.depth;
    }
  }

  // Find first depth after bestDepth where training accuracy rises while test accuracy stops improving (plateaus or declines)
  let overfitStartDepth: number | null = null;
  for (let i = 1; i < evaluations.length; i++) {
    const prev = evaluations[i - 1];
    const curr = evaluations[i];
    if (
      curr.depth > bestDepth &&
      curr.trainAccuracy > prev.trainAccuracy - 1e-9 &&
      curr.testAccuracy <= maxTestAcc + 1e-9
    ) {
      overfitStartDepth = curr.depth;
      break;
    }
  }

  if (overfitStartDepth === null && bestDepth < evaluations.length) {
    overfitStartDepth = bestDepth + 1;
  }

  return { bestDepth, overfitStartDepth };
}

export function evaluateByGroup(
  tree: TreeNode,
  testRows: LearnerRecord[],
): Record<GroupName, GroupEvaluation> {
  const buildGroup = (group: GroupName): GroupEvaluation => {
    const groupRows = testRows.filter((r) => r.Group === group);
    const cm = computeConfusionMatrix(groupRows, tree);
    return {
      group,
      totalTestRows: groupRows.length,
      correctCount: cm.tp + cm.tn,
      accuracy: cm.accuracy,
      confusionMatrix: cm,
      actualYesCount: groupRows.filter((r) => r.Completed === 'yes').length,
      actualNoCount: groupRows.filter((r) => r.Completed === 'no').length,
    };
  };

  return {
    North: buildGroup('North'),
    South: buildGroup('South'),
  };
}

export function runGridSearchCV5Fold(
  trainRows: LearnerRecord[],
  randomState: number,
  maxDepthLimit = 8,
): { results: CvDepthResult[]; bestCvDepth: number } {
  const rng = mulberry32(randomState + 4099);
  const pos = shuffleWithSeed(
    trainRows.filter((r) => r.Completed === 'yes'),
    rng,
  );
  const neg = shuffleWithSeed(
    trainRows.filter((r) => r.Completed === 'no'),
    rng,
  );

  const folds: LearnerRecord[][] = [[], [], [], [], []];
  pos.forEach((row, idx) => folds[idx % 5].push(row));
  neg.forEach((row, idx) => folds[idx % 5].push(row));

  const results: CvDepthResult[] = [];
  let bestMean = -1;
  let bestCvDepth = 1;

  for (let depth = 1; depth <= maxDepthLimit; depth++) {
    const foldAccuracies: number[] = [];
    for (let f = 0; f < 5; f++) {
      const valFold = folds[f];
      const trFold = folds.filter((_, idx) => idx !== f).flat();
      const tree = trainDecisionTree(trFold, depth, randomState);
      const cm = computeConfusionMatrix(valFold, tree);
      foldAccuracies.push(cm.accuracy);
    }
    const meanAccuracy = foldAccuracies.reduce((a, b) => a + b, 0) / foldAccuracies.length;
    const variance =
      foldAccuracies.reduce((acc, v) => acc + (v - meanAccuracy) ** 2, 0) /
      foldAccuracies.length;
    const stdAccuracy = Math.sqrt(variance);

    if (meanAccuracy > bestMean + 1e-9) {
      bestMean = meanAccuracy;
      bestCvDepth = depth;
    }

    results.push({
      depth,
      meanAccuracy,
      stdAccuracy,
      foldAccuracies,
    });
  }

  return { results, bestCvDepth };
}
