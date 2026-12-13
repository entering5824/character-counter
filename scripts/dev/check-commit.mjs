const header = (process.argv[2] || process.env.PR_TITLE || "").split(/\r?\n/, 1)[0];
const conventional = /^(feat|fix|refactor|perf|test|build|ci|docs|style|chore|revert)(\([a-z0-9][a-z0-9./_-]*\))?!?: \S.*$/u;
if (!conventional.test(header)) {
  console.error("Expected <type>(optional-scope): description, e.g. refactor(api): separate HTTP routes");
  process.exitCode = 1;
}
