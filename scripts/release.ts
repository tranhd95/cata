// Make a release: `pnpm release 0.2.0`.
// It moves the [Unreleased] notes of CHANGELOG.md under a heading for the version, sets the version in
// the root package.json, commits "Release 0.2.0" and makes the annotated tag v0.2.0. It does not push:
// it prints the push commands. Plain Node, no packages, like web/server/serve.ts.

import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const top = fileURLToPath(new URL("..", import.meta.url));
const git = (...args: string[]): string => execFileSync("git", args, { cwd: top, encoding: "utf8" }).trim();

function fail(message: string): never {
	console.error(`Release stopped: ${message}`);
	process.exit(1);
}

// Semantic Versioning 2.0.0 (https://semver.org), also with a pre-release such as 0.2.0-rc.1.
const SEMVER =
	/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?$/;

const version = process.argv[2] ?? "";
if (!SEMVER.test(version)) {
	fail(`"${version}" is not a version. Give it as x.y.z, for example: pnpm release 0.2.0`);
}
const tag = `v${version}`;
if (git("status", "--porcelain") !== "") fail("the working tree has changes. Commit or stash them first.");
if (git("tag", "--list", tag) !== "") fail(`the tag ${tag} exists already.`);

// CHANGELOG.md: the notes under [Unreleased] go under "## [x.y.z] - date", and [Unreleased] stays, empty.
const changelogPath = join(top, "CHANGELOG.md");
const changelog = readFileSync(changelogPath, "utf8");
const nl = changelog.includes("\r\n") ? "\r\n" : "\n";
const lines = changelog.split(/\r?\n/);
const start = lines.findIndex((line) => /^## \[Unreleased\]\s*$/.test(line));
if (start < 0) fail('CHANGELOG.md has no "## [Unreleased]" section.');
const after = (test: (line: string) => boolean): number => {
	const found = lines.findIndex((line, i) => i > start && test(line));
	return found < 0 ? lines.length : found;
};
const end = Math.min(
	after((line) => line.startsWith("## ")),
	after((line) => /^\[[^\]]+\]: /.test(line)),
);
const notes = lines.slice(start + 1, end);
while (notes.length > 0 && notes[0]?.trim() === "") notes.shift();
while (notes.length > 0 && notes.at(-1)?.trim() === "") notes.pop();
if (notes.length === 0) fail("the [Unreleased] section of CHANGELOG.md is empty. Write the changes first.");

const now = new Date();
const date = [now.getFullYear(), now.getMonth() + 1, now.getDate()]
	.map((part) => String(part).padStart(2, "0"))
	.join("-");
const released = [...lines.slice(0, start + 1), "", `## [${version}] - ${date}`, "", ...notes, ""];
const rest = lines.slice(end);

// The links at the end: [Unreleased] compares from the new tag, and the new version gets its own link.
const link = rest.findIndex((line) => /^\[Unreleased\]: .+\/compare\/.+\.\.\.HEAD$/.test(line));
if (link >= 0) {
	const [, base, previous] = /^\[Unreleased\]: (.+)\/compare\/(.+)\.\.\.HEAD$/.exec(rest[link] ?? "") ?? [];
	rest.splice(
		link,
		1,
		`[Unreleased]: ${base}/compare/${tag}...HEAD`,
		`[${version}]: ${base}/compare/${previous}...${tag}`,
	);
}
writeFileSync(changelogPath, [...released, ...rest].join(nl));

// The root package.json has the version of the repository. The packages in it have no version.
const packagePath = join(top, "package.json");
const pkg = readFileSync(packagePath, "utf8");
if (!/"version":\s*"[^"]*"/.test(pkg)) fail('the root package.json has no "version" field.');
writeFileSync(packagePath, pkg.replace(/("version":\s*)"[^"]*"/, `$1"${version}"`));

git("add", "CHANGELOG.md", "package.json");
execFileSync("git", ["commit", "-m", `Release ${version}`], { cwd: top, stdio: "inherit" });
git("tag", "-a", tag, "-m", `Cata ${version}`);

console.log(`\nRelease ${version} is committed and tagged ${tag}. Nothing is pushed. To publish it:\n`);
console.log(`  git push && git push origin ${tag}\n`);
