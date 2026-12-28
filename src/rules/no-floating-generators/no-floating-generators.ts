import type { Rule } from "eslint"
import type { Expression } from "estree"
import type { Program, Type } from "typescript"

/** What `@typescript-eslint/parser` adds when it has type information */
type TypeServices = {
  program: Program
  getTypeAtLocation: (node: object) => Type
}

/**
 * Find the calls in a statement whose result the code discards. An assignment
 * keeps the result, and a variable is not a call.
 *
 * @example
 * // isReady && importTodos([])            => [importTodos([])]
 * // isReady && (todos = importTodos([]))  => []
 */
const findDiscardedCalls = (node: Expression): Expression[] => {
  switch (node.type) {
    case "CallExpression":
    case "AwaitExpression":
      return [node]
    case "ChainExpression":
      return findDiscardedCalls(node.expression)
    case "LogicalExpression":
      return [node.left, node.right].flatMap(findDiscardedCalls)
    case "ConditionalExpression":
      return [node.consequent, node.alternate].flatMap(findDiscardedCalls)
    case "SequenceExpression":
      return node.expressions.flatMap(findDiscardedCalls)
    default:
      return []
  }
}

/**
 * Check if a type is JavaScript's own `Generator` or `AsyncGenerator`, or the
 * `IteratorObject` that `map` of a generator returns, or a union with one. A
 * class of the app with one of these names is not.
 */
const isGenerator = (type: Type, program: Program): boolean => {
  if (type.isUnion())
    return type.types.some(member => isGenerator(member, program))

  const symbol = type.getSymbol()
  return (
    symbol !== undefined &&
    ["Generator", "AsyncGenerator", "IteratorObject"].includes(symbol.name) &&
    symbol.declarations?.some(declaration =>
      program.isSourceFileDefaultLibrary(declaration.getSourceFile())
    ) === true
  )
}

/**
 * Report a call that returns a generator, when the code discards the generator.
 * A generator runs only when the code reads it, so such a call does nothing.
 *
 * @example
 * importTodos(["Buy milk"])
 * // => error, saves no todo
 *
 * for await (const todo of importTodos(["Buy milk"])) console.log(todo)
 * // => no error
 */
const noFloatingGenerators: Rule.RuleModule = {
  meta: {
    type: "problem",
    docs: {
      description: "Disallow discarding the generator a call returns",
    },
    messages: {
      floating:
        "This generator never runs. Loop over it, eg. with `for…of` or `for await`",
    },
    schema: [],
  },
  create(context) {
    const { program, getTypeAtLocation } = context.sourceCode
      .parserServices as Partial<TypeServices>
    if (!program || !getTypeAtLocation) {
      throw new TypeError(
        "@asd14/no-floating-generators: expected type information, got none. Use @typescript-eslint/parser and set 'parserOptions.projectService' to true"
      )
    }

    return {
      ExpressionStatement: ({ expression }) => {
        for (const call of findDiscardedCalls(expression)) {
          if (isGenerator(getTypeAtLocation(call), program))
            context.report({ node: call, messageId: "floating" })
        }
      },
    }
  },
}

export { noFloatingGenerators }
