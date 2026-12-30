# Selecting text in a new task

December 21, 2026 · M4 Max · Todoist 9.37.0 (12392) and Super Productivity 20.3.2 for Mac. Each shortcut had six verified pairs in an open task form. This check excludes saving and syncing. We alternated which app went first after warmup and timed input through the second matching screen capture.

Enter “South trail starts at the gate.” without the quotation marks in the Inbox task form in Todoist and the Today task form in Super Productivity. From a left-to-right selection of “South”, press Command-Shift-Right to highlight the full title. Separately start with everything highlighted left to right. Press Shift-Left to exclude only the final period. Check the 300 × 24 point title area. A tooltip interrupted initial calibration. We moved the setup click inside the text in both editors and repeated the warmup before measuring. All measured pairs passed. Neither task was submitted.

The two signed desktop apps used the same input (SHA-256 `c88af799a4883631c0e9907ac2c6717c980df5572e1cbeb4f975f4877135d7ac`). Each action had one excluded warmup pair and six alternating measured pairs. We dropped both results in a pair if memory pressure left normal or paging or swap counters changed. Each app had its own reference images. We required a matching start, two consecutive matching target captures and a further match at least 280 ms later. Times include input, drawing and capture. These narrow checks carry no speed grade.

## Accepted observations in milliseconds

| Mac app            | Task                           | Paired rounds in order                         |
| ------------------ | ------------------------------ | ---------------------------------------------- |
| Todoist            | Select to the end of the title | 27.267, 27.849, 23.778, 28.742, 27.428, 26.200 |
| Todoist            | Leave out the final period     | 26.251, 28.126, 37.572, 38.935, 40.272, 32.456 |
| Super Productivity | Select to the end of the title | 29.418, 31.216, 31.447, 29.119, 30.767, 40.399 |
| Super Productivity | Leave out the final period     | 32.013, 29.234, 31.311, 26.130, 28.136, 37.425 |

The median gaps were under 5 ms. Neither app had a clear advantage. We tested selection feedback before saving a task.
