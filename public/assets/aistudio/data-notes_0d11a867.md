# learners.csv: fictional practice data

120 invented learners on a practice course run by Sample Academy A. No real learners or institutions are described.

| Column | Meaning |
|---|---|
| LearnerID | Practice label L001 to L120 |
| VideosWatched | Lesson videos opened (0 to 20) |
| QuizzesTried | Practice quizzes attempted (0 to 10) |
| ForumPosts | Posts in the course forum |
| DaysActive | Days with any activity in the first month |
| Group | North or South: two made-up study centres; South has fewer records |
| Completed | yes or no |

Group is kept out of the model features. Use it only to compare accuracy between the two groups.

Local option without Colab: install Python 3, run `python -m pip install pandas scipy scikit-learn matplotlib notebook`, then start `jupyter notebook` in this folder.
