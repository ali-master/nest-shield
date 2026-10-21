type Scalar = string | number | boolean | null | undefined;
const precedence: Record<string, number> = {
  "||": 1,
  "&&": 2,
  "==": 3,
  "!=": 3,
  "===": 3,
  "!==": 3,
  ">": 4,
  ">=": 4,
  "<": 4,
  "<=": 4,
  "+": 5,
  "-": 5,
  "*": 6,
  "/": 6,
  "%": 6,
};

/** Evaluates bounded scalar rules without executing JavaScript, calling functions, or reading prototypes. */
export function evaluateExpression(expression: string, context: Record<string, unknown>): Scalar {
  if (!expression.trim() || expression.length > 2048) throw new Error("Invalid expression length");
  const tokens: string[] = [];
  const lexer =
    /\s*("(?:[^"\\]|\\.)*"|'[^'\\]*'|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|[a-zA-Z_$][\w$]*(?:\.[a-zA-Z_$][\w$]*)*|===|!==|==|!=|>=|<=|&&|\|\||[()+*/%<>!-])/gy;
  let offset = 0;
  while (offset < expression.length && expression.slice(offset).trim()) {
    lexer.lastIndex = offset;
    const match = lexer.exec(expression);
    if (!match) throw new Error("Unsupported expression syntax");
    tokens.push(match[1]);
    offset = lexer.lastIndex;
    if (tokens.length > 512) throw new Error("Expression is too complex");
  }
  let position = 0;

  /** Reads only plain scalar fields supplied by the application, excluding accessors. */
  function value(token: string): Scalar {
    if (token.startsWith('"')) return JSON.parse(token);
    if (token.startsWith("'")) return token.slice(1, -1);
    if (/^\d/.test(token)) return Number(token);
    if (token === "true") return true;
    if (token === "false") return false;
    if (token === "null") return null;
    let current: unknown = context;
    for (const part of token.split(".")) {
      if (["__proto__", "prototype", "constructor"].includes(part))
        throw new Error("Forbidden field");
      if (!current || typeof current !== "object") throw new Error("Unknown rule field");
      const descriptor = Object.getOwnPropertyDescriptor(current, part);
      if (!descriptor) throw new Error("Unknown rule field");
      if (descriptor?.get || descriptor?.set) throw new Error("Accessors are not supported");
      current = descriptor?.value;
    }
    if (
      current !== null &&
      !["undefined", "string", "number", "boolean"].includes(typeof current)
    ) {
      throw new Error("Rules may only read scalar values");
    }
    return current as Scalar;
  }

  /** Applies only the documented arithmetic, comparison, and logical operators. */
  function apply(operator: string, left: Scalar, right: Scalar): Scalar {
    switch (operator) {
      case "||":
        return Boolean(left || right);
      case "&&":
        return Boolean(left && right);
      case "==":
      case "===":
        return left === right;
      case "!=":
      case "!==":
        return left !== right;
    }
    if (typeof left !== "number" || typeof right !== "number")
      throw new Error("Numeric operands required");
    switch (operator) {
      case ">":
        return left > right;
      case ">=":
        return left >= right;
      case "<":
        return left < right;
      case "<=":
        return left <= right;
      case "+":
        return left + right;
      case "-":
        return left - right;
      case "*":
        return left * right;
      case "/":
        return left / right;
      case "%":
        return left % right;
      default:
        throw new Error("Unknown operator");
    }
  }

  /** Preserves operator precedence while bounding nesting from user-defined rules. */
  function parse(minimum = 0, depth = 0): Scalar {
    if (depth > 32) throw new Error("Expression nesting is too deep");
    const token = tokens[position++];
    if (!token) throw new Error("Missing expression operand");
    let left: Scalar;
    if (token === "(") {
      left = parse(0, depth + 1);
      if (tokens[position++] !== ")") throw new Error("Unbalanced parentheses");
    } else if (["!", "-", "+"].includes(token)) {
      const operand = parse(7, depth + 1);
      if (token === "!") left = !operand;
      else {
        if (typeof operand !== "number") throw new Error("Numeric operand required");
        left = token === "-" ? -operand : operand;
      }
    } else {
      if (token === ")" || precedence[token]) throw new Error("Missing expression operand");
      left = value(token);
    }
    while (position < tokens.length && (precedence[tokens[position]] || 0) > minimum) {
      const operator = tokens[position++];
      left = apply(operator, left, parse(precedence[operator], depth + 1));
    }
    return left;
  }
  const result = parse();
  if (position !== tokens.length || (typeof result === "number" && !Number.isFinite(result))) {
    throw new Error("Invalid expression result");
  }
  return result;
}
