// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { useLoaderData } from "react-router";

import {
  TaskGuide,
  FurtherReading,
  TaskHero,
  TaskStep,
  TaskCode,
} from "../components/store-site/task-guide";
import { worktreeGuide } from "../components/store-site/task-pages";
export { storePageLoader as loader } from "../components/store-site/store-site-flag";
export const meta = () => [
  { title: worktreeGuide.title + " | Agent-Native" },
  { name: "description", content: worktreeGuide.description },
];
const media = "/store-preview/guides/git-worktrees";
export default function Page() {
  if (!useLoaderData()) return <h1>404</h1>;
  return (
    <TaskGuide>
      <TaskHero app="terminal" title={worktreeGuide.title}>
        Fix a bug on one branch while leaving unfinished work open on another.
        The two folders share Git history and have separate working files.
      </TaskHero>
      <TaskStep
        title="1. Add a worktree beside your project"
        src={media + "/B01-1"}
        caption="In slug-kit, the second folder is slug-kit-fix and the branch is fix/collapse-hyphens."
      >
        <p>
          Run these commands at your repository root. The practice project uses{" "}
          <code>main</code>. In your own repo, choose an unused branch name and
          folder and replace <code>main</code> with your base branch.
        </p>
        <p>
          Use <code>HEAD</code> to include all commits on your current branch,
          or run <code>git fetch</code> first and use a remote branch such as{" "}
          <code>origin/release</code> for an independent fix.
        </p>
        <TaskCode name="init" />
        <p>
          Look for both paths in the list. <code>-b</code> creates{" "}
          <code>fix/collapse-hyphens</code> in a second folder,{" "}
          <code>../slug-kit-fix</code>. Use your chosen names throughout. Staged
          changes, edits and untracked files stay in the original folder.
        </p>
      </TaskStep>
      <TaskStep
        title="2. Work in the new folder"
        src={media + "/B01-2"}
        caption="In slug-kit, a comment stays on main while the tests run in the other folder."
      >
        <p>
          Keep the original terminal at the project root. Check the other folder
          without changing directories.
        </p>
        <TaskCode name="inspect" />
        <p>
          The first line should start with <code>## fix/collapse-hyphens</code>.
          There should be no changed files below it. Open{" "}
          <code>../slug-kit-fix</code> in a separate editor window. Use that
          window’s terminal to set up dependencies and run your usual tests
          after editing.
        </p>
      </TaskStep>
      <TaskStep
        title="3. Commit on the fix branch"
        src={media + "/B01-3"}
        caption="The slug-kit history shows the fix commit from both folders."
      >
        <p>
          In the new folder, review the diff, stage the files you want and
          commit normally. From the original terminal, check that the latest
          commit on the branch is yours.
        </p>
        <TaskCode name="commit" />
        <p>
          The commit is visible in both folders. Your original branch and
          unfinished changes stay as they were.
        </p>
      </TaskStep>
      <TaskStep
        title="4. Remove the folder and keep the branch"
        src={media + "/B01-4"}
        caption="In slug-kit, removing slug-kit-fix leaves fix/collapse-hyphens in the branch list."
      >
        <p>
          From the original terminal, check what’s still in the other folder.
        </p>
        <TaskCode name="check" />
        <p>
          Save any work before removing the folder. Check lines marked{" "}
          <code>!!</code> carefully. Git can delete ignored files, including
          local settings, even when ordinary status looks clean. Copy anything
          you need elsewhere first.
        </p>
        <p>
          Once the worktree is clean and you’re done with its files, close its
          editor and run:
        </p>
        <TaskCode name="remove" />
        <p>
          The path should disappear from the worktree list and{" "}
          <code>fix/collapse-hyphens</code> should still appear in the branch
          list.
        </p>
      </TaskStep>
      <TaskStep
        title="If Git refuses to remove the folder"
        src={media + "/B01-failure-recovery"}
        caption="In a separate worktree, Git keeps slug-kit-wip until draft.txt is committed on wip/note."
      >
        <p>
          Leave the worktree in place. Look for modified files or{" "}
          <code>??</code> beside untracked files. Commit the changes you want on
          that branch or move the files somewhere safe. Check again before
          retrying removal.
        </p>
      </TaskStep>
      <section className="space-y-4 py-6">
        <h2 className="text-2xl font-semibold">Optional practice project</h2>
        <p>
          To try this outside your repository, unzip{" "}
          <a href={media + "/practice.zip"} download>
            slug-kit
          </a>{" "}
          in an empty folder. With Git 2.28 or later, run these commands in Bash
          there. The sample’s JavaScript tests use Node.js 20 or later.
        </p>
        <TaskCode name="practice" />
        <p>
          Follow step 1 from here. The sample starts on <code>main</code>, so
          you can use the commands as written.
        </p>
      </section>
      <FurtherReading
        links={[
          ["Git worktree commands", "https://git-scm.com/docs/git-worktree"],
          ["How T3 Code uses worktrees", "/apps/reviews/t3/#copies"],
        ]}
      />
    </TaskGuide>
  );
}
