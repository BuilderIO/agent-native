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
          From the root of your repository, choose an unused branch name and a
          new folder beside the current one. Here both are called{" "}
          <code>quick-fix</code>.
        </p>
        <p>
          <code>-b</code> creates the branch. <code>../quick-fix</code> is the
          folder. <code>HEAD</code> starts it at your current commit. Staged
          changes, edits and untracked files stay in the original folder.
        </p>
        <p>
          A fix based on <code>HEAD</code> includes commits on your current
          branch. For an independent fix, run <code>git fetch</code> first and
          replace <code>HEAD</code> with your intended remote branch, such as{" "}
          <code>origin/release</code> if that’s your base.
        </p>
        <TaskCode name="init" />
        <p>Look for both paths in the list.</p>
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
          The first line should start with <code>## quick-fix</code>. There
          should be no changed files below it. Open <code>../quick-fix</code> in
          a separate editor window. Use that window’s terminal to set up
          dependencies and run your usual tests after editing.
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
          <code>quick-fix</code> should still appear in the branch list.
        </p>
      </TaskStep>
      <TaskStep
        title="If Git refuses to remove the folder"
        src={media + "/B01-failure-recovery"}
        caption="In a separate slug-kit example, an untracked draft prevents removal until it’s saved on its branch."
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
          Follow step 1 from here. Use the names in the commands throughout,
          even where the videos show different names.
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
