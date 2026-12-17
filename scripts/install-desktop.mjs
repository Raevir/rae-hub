// Pull, install, build the desktop app and run its new installer (Windows).
// `npm run desktop`
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const bundleDir = join(root, "src-tauri", "target", "release", "bundle");
const stampFile = join(root, "node_modules", ".install-stamp");

function run(command) {
  console.log(`\n> ${command}`);
  const result = spawnSync(command, { cwd: root, stdio: "inherit", shell: true });
  if (result.status !== 0) {
    console.error(`\nFailed: ${command}`);
    process.exit(result.status ?? 1);
  }
}

function output(command) {
  return spawnSync(command, { cwd: root, encoding: "utf8", shell: true }).stdout.trim();
}

if (process.platform !== "win32") {
  console.error("This script builds and installs the Windows .msi.");
  process.exit(1);
}

// 1. Pull the hub, then put each module on the commit the hub records.
const dirty = output("git status --porcelain --ignore-submodules=none");
if (dirty) {
  console.error("Uncommitted changes (hub or a module):\n" + dirty);
  process.exit(1);
}
run("git pull --ff-only");
run("git submodule update --init --recursive");
// Each module back on `main`, moved up to the commit the hub records ($sha1, set by foreach): the
// update leaves them without a branch, and their `main` behind. Only a fast-forward: a `main` with
// commits the hub doesn't have stops here.
run(`git submodule foreach --quiet "git switch -q main && git merge -q --ff-only $sha1"`);

// 2. npm install, only when a package.json or the lockfile changed since the last one.
function manifestHash() {
  const files = ["package.json", "package-lock.json"];
  for (const dir of ["packages", "modules"]) {
    for (const name of readdirSync(join(root, dir))) {
      const file = join(dir, name, "package.json");
      if (existsSync(join(root, file))) files.push(file);
    }
  }
  const hash = createHash("sha256");
  for (const file of files.sort()) hash.update(file).update(readFileSync(join(root, file)));
  return hash.digest("hex");
}

const before = manifestHash();
if (!existsSync(stampFile) || readFileSync(stampFile, "utf8") !== before) {
  run("npm install");
  writeFileSync(stampFile, manifestHash());
} else {
  console.log("\nDependencies unchanged, skipping npm install.");
}

// 3. Build the .msi.
const buildStart = Date.now();
run("npm run tauri build -- --bundles msi");

// 4. Delete the installers from earlier builds (msi and nsis), keep the new one.
const msiDir = join(bundleDir, "msi");
const fresh = readdirSync(msiDir)
  .filter((name) => name.endsWith(".msi"))
  .map((name) => ({ path: join(msiDir, name), time: statSync(join(msiDir, name)).mtimeMs }))
  .sort((a, b) => b.time - a.time)[0];
if (!fresh || fresh.time < buildStart) {
  console.error("\nNo new .msi found in " + msiDir);
  process.exit(1);
}
for (const kind of ["msi", "nsis"]) {
  const dir = join(bundleDir, kind);
  if (!existsSync(dir)) continue;
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (path !== fresh.path) {
      rmSync(path, { recursive: true, force: true });
      console.log(`Deleted ${path}`);
    }
  }
}

// 5. Run the installer.
console.log(`\nInstalling ${fresh.path}`);
run(`msiexec /i "${fresh.path}"`);
