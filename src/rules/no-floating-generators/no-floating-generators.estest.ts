import { throws } from "node:assert"
import path from "node:path"
import { describe, it, test } from "node:test"

import * as parser from "@typescript-eslint/parser"
import { Linter, RuleTester } from "eslint"

import { noFloatingGenerators } from "./no-floating-generators.js"
import plugin from "../../index.js"

// Ensure the runner prints the name of each case, and runs the ones after a
// failure. RuleTester looks for a global `describe` and `it`, which node:test
// does not set
RuleTester.describe = describe
RuleTester.it = it

const ruleTester = new RuleTester({
  languageOptions: {
    parser,
    parserOptions: {
      projectService: { allowDefaultProject: ["*.ts"] },
      tsconfigRootDir: import.meta.dirname,
    },
  },
})

/** Put the code in a TypeScript file that imports the two generators */
const toTestCase = (name: string, code: string) => ({
  name,
  code: `import { importTodos, listTodos } from "../../_test-utils/import-todos.ts"\n${code}`,
  filename: path.join(import.meta.dirname, "file.ts"),
})

ruleTester.run("no-floating-generators", noFloatingGenerators, {
  valid: [
    toTestCase(
      "given [a loop over the generator] should [pass]",
      "for await (const title of importTodos([])) console.log(title)"
    ),
    toTestCase(
      "given [a function that loops over the generator] should [pass]",
      "await Array.fromAsync(importTodos([]))"
    ),
    toTestCase(
      "given [a generator in a new variable] should [pass]",
      "const titles = importTodos([])"
    ),
    toTestCase(
      "given [a generator assigned to a variable] should [pass]",
      "let titles; titles = importTodos([])"
    ),
    toTestCase(
      "given [an assignment after a condition] should [pass]",
      "let titles; Math.random() > 0.5 && (titles = importTodos([]))"
    ),
    toTestCase(
      "given [a variable with a generator before a condition] should [pass, it is not a call]",
      "const titles = importTodos([])\ntitles && (await titles.next())"
    ),
    toTestCase(
      "given [a call of next] should [pass, it runs the generator]",
      "listTodos().next()"
    ),
    toTestCase(
      "given [void before the call] should [pass]",
      "void importTodos([])"
    ),
    toTestCase(
      "given [a class of the app named Generator] should [pass]",
      "class Generator { run(): this { return this } }\nnew Generator().run()"
    ),
  ],
  invalid: [
    {
      ...toTestCase(
        "given [a call of an async generator] should [report the call]",
        "importTodos([])"
      ),
      errors: [{ messageId: "floating", line: 2, column: 1 }],
    },
    {
      ...toTestCase(
        "given [a call of a generator] should [report the call]",
        "listTodos()"
      ),
      errors: [{ messageId: "floating", line: 2, column: 1 }],
    },
    {
      ...toTestCase(
        "given [await before the call] should [report it, await runs no generator]",
        "await importTodos([])"
      ),
      errors: [{ messageId: "floating", line: 2, column: 1 }],
    },
    {
      ...toTestCase(
        "given [an optional call] should [report it]",
        "importTodos?.([])"
      ),
      errors: [{ messageId: "floating", line: 2, column: 1 }],
    },
    {
      ...toTestCase(
        "given [a call after a condition] should [report the call, not the condition]",
        "Math.random() > 0.5 && importTodos([])"
      ),
      errors: [{ messageId: "floating", line: 2, column: 24 }],
    },
    {
      ...toTestCase(
        "given [a call used as the condition] should [report it]",
        "listTodos() && console.log()"
      ),
      errors: [{ messageId: "floating", line: 2, column: 1 }],
    },
    {
      ...toTestCase(
        "given [a call in each branch of a condition] should [report both]",
        "Math.random() > 0.5 ? importTodos([]) : listTodos()"
      ),
      errors: [
        { messageId: "floating", line: 2, column: 23 },
        { messageId: "floating", line: 2, column: 41 },
      ],
    },
    {
      ...toTestCase(
        "given [a call before a comma] should [report it]",
        "importTodos([]), console.log()"
      ),
      errors: [{ messageId: "floating", line: 2, column: 1 }],
    },
    {
      ...toTestCase(
        "given [a call that can return undefined] should [report it]",
        "const find = () => (Math.random() > 0.5 ? listTodos() : undefined)\nfind()"
      ),
      errors: [{ messageId: "floating", line: 3, column: 1 }],
    },
    {
      ...toTestCase(
        "given [map of a generator] should [report it, map runs no generator]",
        "listTodos().map(String)"
      ),
      errors: [{ messageId: "floating", line: 2, column: 1 }],
    },
  ],
})

describe("rules/no-floating-generators :: noFloatingGenerators :: invalid", () => {
  test("given [a parser without type information] should [throw, and name the option that adds it]", () => {
    for (const languageOptions of [{}, { parser }])
      throws(
        () =>
          new Linter().verify("importTodos()", {
            languageOptions,
            plugins: { "@asd14": plugin },
            rules: { "@asd14/no-floating-generators": "error" },
          }),
        /@asd14\/no-floating-generators: expected type information.*projectService/
      )
  })
})
