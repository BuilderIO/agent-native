// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { useLoaderData } from "react-router";

import {
  TaskGuide,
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
      <TaskHero title={worktreeGuide.title}>
        Fix a bug on one branch while leaving unfinished work open on another.
        The two folders share Git history and have separate working files. Try
        it with{" "}
        <a href={media + "/practice.zip"} download>
          this small JavaScript project
        </a>
        , Git 2.28 or later and Node.js 20 or later.
      </TaskHero>
      <TaskStep
        title="1. Add a second worktree"
        src={media + "/B01-1"}
        caption="Look for two paths, one on main and one on fix/collapse-hyphens."
      >
        <p>
          Unzip the project into an empty folder. Open a Bash terminal there and
          run these commands in order. The script creates a local repository
          called <code>slug-kit</code>.
        </p>
        <TaskCode name="init" />
        <p>
          The new folder sits beside <code>slug-kit</code>. Both branches start
          at the same commit. Keep using this terminal so the relative paths
          below work.
        </p>
      </TaskStep>
      <TaskStep
        title="2. Edit the same file in both folders"
        src={media + "/B01-2"}
        caption="The main folder keeps its comment while all three tests pass in the fix folder."
      >
        <p>
          Leave a comment on <code>main</code>, check the modified file, then
          move to the fix folder.
        </p>
        <TaskCode name="edit" />
        <p>
          In your editor, open the sibling folder <code>slug-kit-fix</code>. In{" "}
          <code>test/slug.test.mjs</code>, change the last expected value from{" "}
          <code>guides--git-worktrees</code> to{" "}
          <code>guides-git-worktrees</code>. Rename the test “prefixedSlug joins
          prefix and title”. Save the test, then run <code>node --test</code> in
          the same terminal to see the two hyphens in the failing result.
        </p>
        <p>
          In <code>slug-kit-fix/src/slug.mjs</code>, change the double hyphen
          between the two variables in the final return statement to a single
          hyphen. Save the file.
        </p>
        <TaskCode name="test" />
      </TaskStep>
      <TaskStep
        title="3. Commit the fix and check the graph"
        src={media + "/B01-3"}
        caption="The new commit appears in the graph from the main folder."
      >
        <p>
          Commit just the two files in the fix folder. Return to the original
          folder and inspect both branches.
        </p>
        <TaskCode name="commit" />
        <p>
          Back in the original <code>slug-kit</code> folder, open{" "}
          <code>src/slug.mjs</code>. It still has the double hyphen and your
          unfinished comment. Seeing a commit in the graph doesn’t merge it into{" "}
          <code>main</code>.
        </p>
      </TaskStep>
      <TaskStep
        title="4. Remove the clean worktree"
        src={media + "/B01-4"}
        caption="The linked folder disappears. The fix branch remains."
      >
        <p>
          From <code>slug-kit</code>, remove the linked folder and check what
          remains.
        </p>
        <TaskCode name="remove" />
        <p>
          You should see one worktree, the fix branch in the branch list and a
          modified file on <code>main</code>.
        </p>
      </TaskStep>
      <TaskStep
        title="5. Recover from a refused removal"
        src={media + "/B01-failure-recovery"}
        caption="Git blocks removal until you save the untracked draft on its branch."
      >
        <p>
          Try a separate worktree with an untracked file. The final command in
          this block should fail.
        </p>
        <TaskCode name="refusal" />
        <p>
          Inspect the draft before continuing. If you see{" "}
          <code>?? draft.txt</code> and the expected text, save it on the
          practice branch.
        </p>
        <TaskCode name="inspect" />
        <p>
          Commit the draft, remove the clean folder and read the file back from
          the commit.
        </p>
        <TaskCode name="recover" />
      </TaskStep>
      <p>
        For a visual way to keep parallel changes separate, see how{" "}
        <a href="/apps/reviews/t3/#copies">T3 Code uses worktrees</a>.
      </p>
    </TaskGuide>
  );
}
