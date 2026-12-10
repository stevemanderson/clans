// Runs every suite in tests/: each tests/*.test.ts is bundled with esbuild and run under Node (pure state only, no Phaser).
// A new suite is just a new file there, with nothing to register. Run it with `npm test`.
//
//   npm test                  every suite, quiet: failures and one summary line
//   npm test -- skill minion  only the suites whose file name contains one of these words
//   npm test -- --verbose     every suite's full output (-v)
//
// Exit code 0 when every suite passed, 1 when any failed or did not build. A suite fails by exiting non-zero.
import { build } from "esbuild";
import { spawnSync } from "node:child_process";
import { mkdirSync, readdirSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const testsDir = join(root, "tests");
const outDir = join(testsDir, ".build");

const args = process.argv.slice(2);
const verbose = args.includes("--verbose") || args.includes("-v");
const filters = args.filter((a) => !a.startsWith("-"));

const suites = readdirSync(testsDir)
  .filter((f) => f.endsWith(".test.ts"))
  .filter((f) => filters.length === 0 || filters.some((word) => f.includes(word)))
  .sort();

if (suites.length === 0) {
  console.error(`No suite in tests/ matches: ${filters.join(", ")}`);
  process.exit(1);
}

// A clean output folder, so a suite that was deleted or renamed cannot run from an old build.
rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });
try {
  await build({
    entryPoints: suites.map((f) => join(testsDir, f)),
    bundle: true,
    platform: "node",
    format: "esm",
    outdir: outDir,
    logLevel: "warning",
    // A suite that imports a CommonJS package such as ws needs require() in an ES module.
    banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
  });
} catch {
  // esbuild has already printed what it could not build.
  process.exit(1);
}

let checks = 0;
const failed = [];
for (const file of suites) {
  const run = spawnSync(process.execPath, [join(outDir, file.replace(/\.ts$/, ".js"))], { cwd: root, encoding: "utf8" });
  const output = `${run.stdout ?? ""}${run.stderr ?? ""}`;
  const lines = output.split("\n");
  checks += lines.filter((l) => l.startsWith("PASS ")).length;
  if (verbose) {
    process.stdout.write(output.endsWith("\n") ? output : `${output}\n`);
  }
  if (run.status !== 0) {
    failed.push(file);
    if (!verbose) {
      // The failing checks, or when none printed FAIL, the end of the output, so the cause is never hidden.
      const fails = lines.filter((l) => l.startsWith("FAIL "));
      console.log(`\n${file} failed:`);
      console.log((fails.length > 0 ? fails : lines.filter((l) => l.trim() !== "").slice(-12)).join("\n"));
    }
  }
}

if (failed.length > 0) {
  console.log(`\n${failed.length} of ${suites.length} suites failed: ${failed.join(", ")}`);
  process.exit(1);
}
console.log(`All ${suites.length} suites passed (${checks} checks)`);
