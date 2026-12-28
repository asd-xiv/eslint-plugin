// Ensure TypeScript knows the type of `Array.fromAsync` in the code of a test.
// Without this, the call is an `any`
/// <reference lib="esnext.array" />

// Generator functions that the code of a test imports, so TypeScript reads
// their types from another file. No test runs them

async function* importTodos(titles: string[]) {
  for (const title of titles) yield await Promise.resolve(title)
}

function* listTodos() {
  yield "Buy milk"
}

export { importTodos, listTodos }
