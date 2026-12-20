import { writeFile } from "node:fs/promises";

const commit = process.env.CF_PAGES_COMMIT_SHA ?? process.env.GITHUB_SHA ?? "local";

const output = process.argv[2] ?? "dist";
if (!["dist", "dist-preview"].includes(output)) throw new Error("Unexpected build directory");
await writeFile(`${output}/.build-metadata.json`, `${JSON.stringify({ commit })}\n`);
