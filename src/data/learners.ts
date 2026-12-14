import { LearnerRecord } from '../ml/decisionTree';

export const STARTER_LEARNERS_CSV = `LearnerID,VideosWatched,QuizzesTried,ForumPosts,DaysActive,Group,Completed
L001,6,3,12,15,North,no
L002,6,9,2,23,North,yes
L003,10,10,7,21,North,yes
L004,20,1,7,12,South,yes
L005,9,2,11,23,North,no
L006,19,8,2,5,North,yes
L007,6,1,3,25,North,no
L008,13,1,9,9,South,no
L009,11,7,14,3,North,yes
L010,7,3,1,30,North,no
L011,5,5,9,4,North,no
L012,15,7,13,23,South,yes
L013,20,1,14,21,North,yes
L014,12,8,12,15,North,no
L015,7,7,14,11,North,no
L016,18,0,7,3,South,yes
L017,9,6,9,9,North,no
L018,4,2,11,8,North,no
L019,2,0,2,5,North,no
L020,13,6,10,9,South,yes
L021,12,2,14,7,North,no
L022,16,3,12,4,North,no
L023,12,10,12,4,North,yes
L024,12,6,10,19,South,yes
L025,5,3,13,30,North,yes
L026,6,0,0,25,North,no
L027,19,8,2,7,North,yes
L028,4,0,2,10,South,no
L029,8,3,0,30,North,no
L030,16,9,3,12,North,yes
L031,16,4,0,24,North,no
L032,16,10,0,2,South,yes
L033,4,0,0,19,North,no
L034,5,6,3,23,North,yes
L035,10,7,10,17,North,yes
L036,19,1,5,22,South,yes
L037,0,8,11,27,North,yes
L038,5,2,3,28,North,no
L039,6,3,8,1,North,no
L040,7,6,1,8,South,no
L041,17,6,14,30,North,yes
L042,15,9,15,25,North,yes
L043,19,0,1,1,North,no
L044,8,8,2,19,South,yes
L045,0,7,3,11,North,no
L046,16,7,3,6,North,yes
L047,15,8,2,25,North,yes
L048,17,1,1,22,South,yes
L049,3,0,3,1,North,no
L050,7,6,2,17,North,no
L051,0,10,2,22,North,no
L052,5,5,12,19,South,no
L053,1,4,13,1,North,no
L054,14,0,4,28,North,no
L055,2,0,15,17,North,no
L056,11,4,5,3,South,no
L057,2,0,3,29,North,no
L058,2,1,8,10,North,no
L059,2,7,13,24,North,yes
L060,1,10,9,2,South,no
L061,8,10,5,16,North,yes
L062,6,9,6,26,North,yes
L063,12,9,6,25,North,yes
L064,3,3,0,8,South,no
L065,11,2,6,15,North,no
L066,18,8,9,30,North,yes
L067,16,3,9,6,North,yes
L068,4,0,7,21,South,no
L069,19,2,6,8,North,yes
L070,19,1,11,10,North,yes
L071,18,9,6,26,North,yes
L072,4,9,4,30,South,yes
L073,20,0,9,26,North,yes
L074,15,8,7,13,North,yes
L075,20,0,15,29,North,yes
L076,2,9,15,19,South,yes
L077,15,4,6,4,North,yes
L078,0,4,6,26,North,yes
L079,1,3,14,10,North,no
L080,18,9,15,1,South,yes
L081,15,7,15,23,North,yes
L082,11,1,2,28,North,yes
L083,0,0,12,19,North,no
L084,0,0,7,10,South,no
L085,11,1,12,19,North,no
L086,17,2,6,17,North,no
L087,9,9,13,2,North,yes
L088,18,8,6,4,South,yes
L089,10,7,3,25,North,yes
L090,9,4,8,24,North,yes
L091,2,0,2,16,North,no
L092,4,0,6,13,South,no
L093,16,0,13,20,North,yes
L094,15,8,5,13,North,yes
L095,11,8,2,12,North,yes
L096,8,6,11,14,South,yes
L097,14,4,4,3,North,yes
L098,20,3,4,23,North,yes
L099,15,8,6,13,North,yes
L100,10,1,14,12,South,yes
L101,16,5,6,14,North,yes
L102,12,7,9,9,North,yes
L103,4,4,5,19,North,no
L104,7,0,5,20,South,no
L105,12,3,3,6,North,no
L106,11,5,6,27,North,yes
L107,9,9,2,7,North,no
L108,17,9,3,28,South,yes
L109,6,0,2,13,North,no
L110,16,8,7,1,North,yes
L111,4,3,2,19,North,no
L112,19,8,1,15,South,yes
L113,0,4,5,22,North,no
L114,10,9,15,16,North,yes
L115,7,5,11,24,North,no
L116,3,9,7,26,South,yes
L117,4,8,3,27,North,no
L118,16,8,0,21,North,yes
L119,12,2,12,6,North,yes
L120,17,2,15,5,South,yes`;

export function parseLearnersCsv(csvText: string): LearnerRecord[] {
  const lines = csvText
    .trim()
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    throw new Error('CSV must contain a header row and at least one learner record.');
  }

  const headers = lines[0].split(',').map((h) => h.trim());
  const expected = [
    'LearnerID',
    'VideosWatched',
    'QuizzesTried',
    'ForumPosts',
    'DaysActive',
    'Group',
    'Completed',
  ];

  for (const req of expected) {
    if (!headers.includes(req)) {
      throw new Error(`Missing required column: ${req}`);
    }
  }

  const idx = Object.fromEntries(expected.map((col) => [col, headers.indexOf(col)]));
  const records: LearnerRecord[] = [];

  for (let i = 1; i < lines.length; i++) {
    const parts = lines[i].split(',').map((p) => p.trim());
    if (parts.length < headers.length) continue;

    const groupVal = parts[idx.Group];
    const completedVal = parts[idx.Completed].toLowerCase();

    if (groupVal !== 'North' && groupVal !== 'South') {
      throw new Error(`Invalid Group "${groupVal}" on row ${i + 1}. Expected North or South.`);
    }
    if (completedVal !== 'yes' && completedVal !== 'no') {
      throw new Error(`Invalid Completed "${completedVal}" on row ${i + 1}. Expected yes or no.`);
    }

    records.push({
      LearnerID: parts[idx.LearnerID],
      VideosWatched: Number(parts[idx.VideosWatched]),
      QuizzesTried: Number(parts[idx.QuizzesTried]),
      ForumPosts: Number(parts[idx.ForumPosts]),
      DaysActive: Number(parts[idx.DaysActive]),
      Group: groupVal,
      Completed: completedVal as 'yes' | 'no',
    });
  }

  return records;
}

export const DEFAULT_LEARNERS: LearnerRecord[] = parseLearnersCsv(STARTER_LEARNERS_CSV);
