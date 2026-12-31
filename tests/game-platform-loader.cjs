/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS loader for Node tests. */
// The repository already depends on TypeScript. Load the same pure modules in Node tests.
const fs = require("node:fs");
const ts = require("typescript");
require.extensions[".ts"] = (module, filename) => {
  const source = fs.readFileSync(filename, "utf8");
  const output = ts.transpileModule(source, { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true,
  }}).outputText;
  module._compile(output, filename);
};
