# Coding client comparison

## Interfaces

The illustrations come from the projects’ own READMEs. They show different tasks and providers. The commands, costs and test results inside the images belong to those examples. Our separate [command-line controls](../controls/README.md) used a local scripted response.

- [OpenCode 2.6.6 terminal](https://github.com/anomalyco/opencode/blob/v2.6.6/services/site/public/v1/docs/assets/lander/screenshot.png) · [MIT license](opencode-license.txt)
- [T3 Code 0.1.17 desktop and phone](https://github.com/pingdotgg/t3code/blob/v0.1.17/.github/readme/hero.webp) · [MIT license](t3-license.txt)

## Hacker News comments

[The 80 item IDs](comments.json) cover 40 selected comments per client. Open each at `https://news.ycombinator.com/item?id=ITEM_ID`. An AI reviewer read the public originals and classified each comment for firsthand experience with the client. It reread 60 without seeing their initial labels. This was one reviewer, with no independent human adjudication.

Only positive, mixed and negative entries count. Context gives background without a clear judgment. Hold means uncertain use or attribution. Exclude covers other subjects, including discussion of model providers and subscription prices. The counts omit GitHub issues. Each sample had 40 different visible authors. Some comments also appear in Store guides, so the totals cannot be added to those samples.

OpenCode retained 19 comments (10 positive, 2 mixed, 7 negative). T3 Code retained 26 (20 positive, 3 mixed, 3 negative). These small, selected samples cover different workflows and versions. They do not estimate user satisfaction or establish current defects.

## Feature sources

- OpenCode [command line](https://opencode.ai/docs/cli/), [providers](https://opencode.ai/docs/providers/) and [permission rules](https://opencode.ai/docs/permissions/). The 2.6.6 release's `opencode run --help` lists `--worktree` to start a session in a new Git worktree.
- T3 Code [agent support](https://github.com/pingdotgg/t3code/blob/v0.1.17/README.md), [OpenCode setup](https://github.com/pingdotgg/t3code/blob/v0.1.17/docs/user/providers-opencode.md), [permissions per thread](https://github.com/pingdotgg/t3code/blob/v0.1.17/docs/user/permission-modes.md) and [phone access](https://github.com/pingdotgg/t3code/blob/v0.1.17/docs/user/remote-access.md). In 0.1.17, `t3 thread start --help` lists `--worktree` to start from a branch, tag or commit.

The controls used a private project per run. We documented the separate worktree options from command help without exercising them in those trials.
