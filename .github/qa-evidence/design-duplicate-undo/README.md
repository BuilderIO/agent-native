# Design Duplicate and Undo browser evidence

The experiments used production Chromium on the synthetic 48-screen board. Heap values are editor-renderer JavaScript memory after forced garbage collection. Every completed arm returned to the 48-screen overview after each round.

| Workload                                               |  Round 1 |  Round 8 |   Growth | Result        |
| ------------------------------------------------------ | -------: | -------: | -------: | ------------- |
| Repeated selection                                     | 297.3 MB | 302.1 MB |   4.8 MB | 8 of 8 rounds |
| Duplicate and Undo                                     | 315.2 MB | 434.6 MB | 119.4 MB | 8 of 8 rounds |
| Duplicate and Undo with retired layer cache release    | 307.1 MB | 397.6 MB |  90.4 MB | 8 of 8 rounds |
| Retired layer cache release and early preview revision | 303.5 MB | 393.8 MB |  90.2 MB | 8 of 8 rounds |

The isolated Duplicate and Undo arm kept seven editor documents throughout, with the same DOM node count from round two onward. Releasing deleted sources removed one cached layer document per round. The additional early preview revision showed a similar growth rate in this workload. [Selection and Duplicate control](https://github.com/BuilderIO/agent-native/actions/runs/46659793125) · [Retired source candidate](https://github.com/BuilderIO/agent-native/actions/runs/46665271515) · [Preview revision combination](https://github.com/BuilderIO/agent-native/actions/runs/46668922714)

## Preview prewarming

Both arms ran on one Chromium runner using one build, normalized prewarming first. Using the authored copy directly removed 150.7 ms of median speculative normalization. Median shortcut-to-card time was 931 ms with authored prewarming and 880 ms with normalized prewarming. Final editor heap was 396.9 MB and 401.3 MB respectively. Heap growth from round two through eight was 77.3 MB and 76.4 MB. This fixed-order pair showed no end-to-end latency or sustained memory gain. Server normalization stayed enabled in both arms. [Same-runner experiment](https://github.com/BuilderIO/agent-native/actions/runs/46669960434/job/142722169490)

## Cache release after the session

After eight Duplicate and Undo rounds with retired layer cache release, a diagnostic cleared named cache groups in sequence in the same browser isolate. Preview caches released about 5.3 MB, layer parse and projection caches released 40.8 MB, and inactive queries released 6.8 MB. The mutation cache step changed measured heap by less than 0.1 MB. These are changes from clearing each group in order, with the editor still open. The selection control stopped during runner dependency installation, leaving no matched baseline for attributing these figures to Duplicate and Undo. [Duplicate release measurements](https://github.com/BuilderIO/agent-native/actions/runs/46673812106/job/142736032584) · [Selection control setup failure](https://github.com/BuilderIO/agent-native/actions/runs/46673812106/job/142736031980)

The source-mapped allocation comparison identified 85.3 MB of surviving samples allocated by Code Layer parsing and projection in the Duplicate and Undo arm. Preview-markup insertion and action response handling each contributed about 12 MB in samples. Allocation locations and the cache-release measurements answer different questions. The remaining active-editor heap growth is unresolved. [Allocation comparison](https://github.com/BuilderIO/agent-native/actions/runs/46665877546)

The preview revision and retired layer cache changes were reviewed as separate product PRs. [Preview revision](https://github.com/BuilderIO/agent-native/pull/10146) · [Undo cache release](https://github.com/BuilderIO/agent-native/pull/10271)
