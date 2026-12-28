# `@asd14/no-floating-generators`

ESLint rule to report a call that returns a generator, when the code discards
the generator.

Calling a generator function runs none of its code. The code runs when you read
the generator, eg. with a loop. If you don't, the call looks like it does the
work, and does nothing:

```ts
async function* importTodos(titles: string[]) {
  for (const title of titles) yield await saveTodo(title)
}

importTodos(["Buy milk", "Call mom"])
// saves no todo, and throws no error
```

The rule reads the type of the call, so it also finds a generator that another
file or package exports. It needs `@typescript-eslint/parser` with type
information:

```js
// eslint.config.js
import asd14Plugin from "@asd14/eslint-plugin"
import * as parser from "@typescript-eslint/parser"

export default [
  {
    files: ["src/**/*.ts"],
    languageOptions: { parser, parserOptions: { projectService: true } },
    plugins: { "@asd14": asd14Plugin },
    rules: { "@asd14/no-floating-generators": "error" }
  }
]
```

> [!IMPORTANT]\
> Without type information the rule throws, and ESLint stops

## Examples

**Correct**

```ts
for await (const todo of importTodos(["Buy milk"])) console.log(todo.title)

const todos = await Array.fromAsync(importTodos(["Buy milk"]))

// The rule does not check if you loop over the variable later
const pendingTodos = importTodos(["Buy milk"])

// `void` says that you discard the generator on purpose
void importTodos(["Buy milk"])
```

**Incorrect**

```ts
importTodos(["Buy milk"])

// `await` runs no generator
await importTodos(["Buy milk"])

isReady && importTodos(["Buy milk"])

// `map` runs no generator either
listTodos().map(saveTodo)
```

## Limits

The rule misses a generator:

- in an array: `await Promise.all(titles.map(title => importTodos([title])))`
- that a callback returns: `titles.forEach(title => importTodos([title]))`
- of a function typed to return an iterable:
  `async function* importTodos(): AsyncIterable<Todo>`
