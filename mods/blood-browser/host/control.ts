import { createConnection } from "node:net";
import { homedir } from "node:os";
import { join } from "node:path";
const [profile, op, target] = process.argv.slice(2);
if (
  !["guide", "chrome"].includes(profile) ||
  ![
    "inspect",
    "back",
    "forward",
    "next",
    "read",
    "home",
    "garden",
    "studio",
    "notes",
  ].includes(op) ||
  (op !== "inspect" && !target)
) {
  console.error(
    "Use guide or chrome, then inspect. Navigation requires the target from inspect.",
  );
  process.exit(2);
}
const socket = createConnection(
  join(
    homedir(),
    "Library/Application Support/Blood Local",
    profile,
    "control.sock",
  ),
  () => socket.write(JSON.stringify({ op, target })),
);
socket.setTimeout(4000, () => socket.destroy(new Error("Timed out")));
socket.on("error", () => {
  console.error(
    "Control unavailable. Check the intended edition and the local chat control grant.",
  );
  process.exitCode = 1;
});
socket.setEncoding("utf8");
let result = "";
socket.on("data", (part) => {
  result += part;
});
socket.on("end", () => {
  if (!result) {
    process.exitCode = 1;
    return;
  }
  const page = JSON.parse(result);
  if (page.error) process.exitCode = 1;
  console.log(JSON.stringify(page));
});
