import { cppLanguage } from '@codemirror/lang-cpp';
import type { SyntaxNode, Tree } from '@lezer/common';

export type CodeStructureRule =
  | 'for'
  | 'while'
  | 'nested-loops'
  | 'function'
  | 'call'
  | 'return'
  | 'array'
  | 'array-access'
  | 'if'
  | 'else'
  | 'variable-outside-loop'
  | 'cin-in-loop'
  | 'srand'
  | 'secret-outside-loop'
  | 'try'
  | 'catch'
  | 'throw'
  | 'reference-parameter'
  | 'pointer-declaration'
  | 'address-of'
  | 'pointer-dereference'
  | 'null-pointer-check'
  | 'return-outside-loop'
  | 'function-calls-function';

export interface CodeStructureCondition {
  type: 'code_structure';
  rule: CodeStructureRule;
  /**
   * Existing rules: a function/call/array/variable name. New rules: a
   * parameter name (reference-parameter), pointer/operand name (pointer rules),
   * or callee name (function-calls-function).
   */
  name?: string;
  /** Minimum number of matching AST constructs; defaults to one. */
  minimum?: number;
  beforeMain?: boolean;
  parameters?: number;
  returnsValue?: boolean;
  /** Require a loop ancestor (true) or forbid one (false) for the new scoped rules. */
  insideLoop?: boolean;
  /** Require the enclosing function to be main (true) or not main (false). */
  inMain?: boolean;
  /** Enclosing function for scoped rules, caller for function-calls-function. */
  functionName?: string;
  /** Explicit callee option for function-calls-function; `name` is its alias. */
  calleeName?: string;
}

const LOOP_NODES = new Set(['ForStatement', 'WhileStatement', 'DoStatement']);

function children(node: SyntaxNode): SyntaxNode[] {
  const result: SyntaxNode[] = [];
  for (let child = node.firstChild; child; child = child.nextSibling) result.push(child);
  return result;
}

function descendants(node: SyntaxNode): SyntaxNode[] {
  const result: SyntaxNode[] = [];
  const pending: SyntaxNode[] = [node];
  while (pending.length) {
    const current = pending.pop()!;
    result.push(current);
    const directChildren = children(current);
    for (let index = directChildren.length - 1; index >= 0; index -= 1) {
      pending.push(directChildren[index]);
    }
  }
  return result;
}

function source(node: SyntaxNode, code: string): string {
  return code.slice(node.from, node.to);
}

function directChild(node: SyntaxNode, name: string): SyntaxNode | undefined {
  for (let child = node.firstChild; child; child = child.nextSibling) {
    if (child.name === name) return child;
  }
  return undefined;
}

function hasLoopAncestor(node: SyntaxNode, requireComplete = false): boolean {
  for (let parent = node.parent; parent; parent = parent.parent) {
    // A lambda has its own execution scope: an outer loop is not its loop.
    if (parent.name === 'LambdaExpression') return false;
    if (LOOP_NODES.has(parent.name) && (!requireComplete || isCompleteLoop(parent))) return true;
  }
  return false;
}

/**
 * Lezer intentionally recovers a bare `for(` as a ForStatement. A real loop
 * requirement needs its header delimiters and a body, while an unclosed `{`
 * in an otherwise complete body remains acceptable during editing.
 */
function isCompleteLoop(node: SyntaxNode): boolean {
  if (node.name === 'ForStatement') {
    const open = directChild(node, '(');
    const close = directChild(node, ')');
    if (!open || !close) return false;
    return children(node).some((child) => child.from >= close.to
      && (child.name.endsWith('Statement') || child.name === ';'));
  }
  if (node.name === 'WhileStatement') {
    const condition = directChild(node, 'ConditionClause');
    const close = condition ? directChild(condition, ')') : undefined;
    if (!condition || !close) return false;
    return children(node).some((child) => child.from >= condition.to
      && (child.name.endsWith('Statement') || child.name === ';'));
  }
  return LOOP_NODES.has(node.name);
}

function minimum(condition: CodeStructureCondition): number {
  const requested = condition.minimum ?? 1;
  return Number.isFinite(requested) ? Math.max(1, Math.floor(requested)) : Number.POSITIVE_INFINITY;
}

function terminalIdentifier(node: SyntaxNode | undefined, code: string): string | undefined {
  if (!node) return undefined;
  if (node.name === 'Identifier' || node.name === 'FieldIdentifier' || node.name === 'TypeIdentifier') {
    return source(node, code);
  }
  const identifiers = descendants(node).filter((child) =>
    child.name === 'Identifier' || child.name === 'FieldIdentifier');
  const last = identifiers[identifiers.length - 1];
  return last ? source(last, code) : undefined;
}

function declaratorName(node: SyntaxNode, code: string): string | undefined {
  if (node.name === 'Identifier') return source(node, code);
  if (!node.name.endsWith('Declarator') || node.name === 'FunctionDeclarator') return undefined;
  for (let child = node.firstChild; child; child = child.nextSibling) {
    if (child.name === 'Identifier') return source(child, code);
    if (child.name.endsWith('Declarator')) {
      const nested = declaratorName(child, code);
      if (nested) return nested;
    }
  }
  return undefined;
}

function functionName(declarator: SyntaxNode, code: string): string | undefined {
  for (let child = declarator.firstChild; child; child = child.nextSibling) {
    if (child.name === 'ParameterList') break;
    if (child.name === 'Identifier') return source(child, code);
  }
  return terminalIdentifier(directChild(declarator, 'ScopedIdentifier'), code);
}

function parameterCount(declarator: SyntaxNode, code: string): number {
  const list = directChild(declarator, 'ParameterList');
  if (!list) return 0;
  return children(list).filter((child) => {
    if (child.name !== 'ParameterDeclaration' && child.name !== 'OptionalParameterDeclaration') return false;
    // A lone void parameter is the C++ spelling of an empty parameter list.
    const type = directChild(child, 'PrimitiveType');
    return !(type && source(type, code) === 'void' && !directChild(child, 'Identifier'));
  }).length;
}

function hasValuedReturn(body: SyntaxNode | undefined): boolean {
  if (!body) return false;
  const visit = (node: SyntaxNode): boolean => {
    // A lambda or nested function has its own return scope; it cannot satisfy
    // the return requirement of the function currently being inspected.
    if (node !== body && (node.name === 'LambdaExpression' || node.name === 'FunctionDefinition')) return false;
    if (node.name === 'ReturnStatement') {
      return children(node).some((child) => !['return', ';', '⚠', 'LineComment', 'BlockComment'].includes(child.name));
    }
    return children(node).some(visit);
  };
  return visit(body);
}

function declaresVoid(definition: SyntaxNode, declarator: SyntaxNode, code: string): boolean {
  for (let child = definition.firstChild; child && child !== declarator; child = child.nextSibling) {
    if (child.name === 'PrimitiveType' && source(child, code) === 'void') return true;
  }
  return false;
}

function callName(call: SyntaxNode, code: string): string | undefined {
  const callee = call.firstChild;
  if (!callee || callee.name === 'ArgumentList') return undefined;
  return terminalIdentifier(callee, code);
}

function isCinExtraction(node: SyntaxNode, code: string): boolean {
  if (node.name !== 'BinaryExpression') return false;
  const operator = children(node).find((child) => child.name === 'BitOp' && source(child, code) === '>>');
  return Boolean(operator && terminalIdentifier(node.firstChild ?? undefined, code) === 'cin');
}

function definitionName(definition: SyntaxNode, code: string): string | undefined {
  const declarator = directChild(definition, 'FunctionDeclarator');
  return declarator ? functionName(declarator, code) : undefined;
}

function enclosingFunction(node: SyntaxNode): SyntaxNode | undefined {
  for (let current: SyntaxNode | null = node; current; current = current.parent) {
    // A lambda has its own parameters/call/return scope; it is not the named
    // function that happens to contain its expression.
    if (current.name === 'LambdaExpression') return undefined;
    if (current.name === 'FunctionDefinition') return current;
  }
  return undefined;
}

function parameterOwnerFunction(parameter: SyntaxNode): SyntaxNode | undefined {
  const list = parameter.parent;
  const declarator = list?.name === 'ParameterList' ? list.parent : undefined;
  const definition = declarator?.name === 'FunctionDeclarator' ? declarator.parent : undefined;
  return definition?.name === 'FunctionDefinition' ? definition : undefined;
}

/** Shared location options for the exception, pointer, return, and call rules. */
function matchesScope(node: SyntaxNode, condition: CodeStructureCondition, code: string): boolean {
  const definition = enclosingFunction(node);
  const enclosingName = definition ? definitionName(definition, code) : undefined;
  if (condition.functionName !== undefined && enclosingName !== condition.functionName) return false;
  if (condition.inMain === true && enclosingName !== 'main') return false;
  if (condition.inMain === false && (!definition || enclosingName === 'main')) return false;
  if (condition.insideLoop !== undefined && hasLoopAncestor(node) !== condition.insideLoop) return false;
  return true;
}

function isCompleteCatch(node: SyntaxNode): boolean {
  return node.name === 'CatchClause'
    && Boolean(directChild(node, 'catch'))
    && Boolean(directChild(node, 'ParameterList'))
    && Boolean(directChild(node, 'CompoundStatement'))
    && !directChild(node, '⚠');
}

function isCompleteTry(node: SyntaxNode): boolean {
  return node.name === 'TryStatement'
    && Boolean(directChild(node, 'try'))
    && Boolean(directChild(node, 'CompoundStatement'))
    && children(node).some((child) => isCompleteCatch(child))
    && !directChild(node, '⚠');
}

function isLvalueReference(node: SyntaxNode, code: string): boolean {
  return node.name === 'ReferenceDeclarator' && !source(node, code).startsWith('&&');
}

/** Counts one outer PointerDeclarator per variable or parameter, not one per `*`. */
function isPointerVariableDeclarator(node: SyntaxNode): boolean {
  if (node.name !== 'PointerDeclarator') return false;
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (parent.name === 'PointerDeclarator' || parent.name === 'FunctionDeclarator') return false;
    if (parent.name === 'Declaration' || parent.name === 'ParameterDeclaration') return true;
  }
  return false;
}

function pointerOperator(node: SyntaxNode, code: string): '&' | '*' | undefined {
  if (node.name !== 'PointerExpression') return undefined;
  const operator = code[node.from];
  return operator === '&' || operator === '*' ? operator : undefined;
}

function pointerOperandName(node: SyntaxNode, code: string): string | undefined {
  let operand = node.firstChild ?? undefined;
  // Lezer places the assignment inside PointerExpression for `*p = value`.
  // Its left side is still the operand whose name the rule should inspect.
  while (operand?.name === 'AssignmentExpression') operand = operand.firstChild ?? undefined;
  if (!operand) return undefined;
  const subscript = descendants(operand).find((child) => child.name === 'SubscriptExpression');
  if (subscript?.firstChild) return terminalIdentifier(subscript.firstChild, code);
  return terminalIdentifier(operand, code);
}

function declarationName(node: SyntaxNode, code: string): string | undefined {
  if (node.name !== 'Declaration') return undefined;
  for (const child of descendants(node)) {
    if (child.name.endsWith('Declarator') && child.name !== 'FunctionDeclarator') {
      const name = declaratorName(child, code);
      if (name) return name;
    }
  }
  return undefined;
}

function nullComparisonOperand(node: SyntaxNode, code: string): SyntaxNode | undefined {
  if (node.name !== 'BinaryExpression') return undefined;
  const operator = directChild(node, 'CompareOp');
  if (!operator || (source(operator, code) !== '==' && source(operator, code) !== '!=')) return undefined;
  const operands = children(node).filter((child) =>
    child.name !== 'CompareOp' && child.name !== 'LineComment' && child.name !== 'BlockComment');
  if (operands.length !== 2) return undefined;
  const leftIsNull = operands[0].name === 'nullptr' || operands[0].name === 'NULL';
  const rightIsNull = operands[1].name === 'nullptr' || operands[1].name === 'NULL';
  if (leftIsNull === rightIsNull) return undefined;
  return leftIsNull ? operands[1] : operands[0];
}

/**
 * Evaluates C++ structure from Lezer's loss-tolerant syntax tree. Comments and
 * strings remain leaf nodes, so constructs written inside them are never counted.
 */
export function evaluateCodeStructure(condition: CodeStructureCondition, code: string): boolean {
  if (condition?.type !== 'code_structure' || typeof code !== 'string') return false;

  let tree: Tree;
  try {
    tree = cppLanguage.parser.parse(code);
  } catch {
    return false;
  }

  const nodes = descendants(tree.topNode);
  const required = minimum(condition);
  if (!Number.isFinite(required)) return false;

  switch (condition.rule) {
    case 'for':
      return nodes.filter((node) => node.name === 'ForStatement' && isCompleteLoop(node)).length >= required;
    case 'while':
      return nodes.filter((node) => node.name === 'WhileStatement' && isCompleteLoop(node)).length >= required;
    case 'nested-loops':
      return nodes.filter((node) => LOOP_NODES.has(node.name) && isCompleteLoop(node) && hasLoopAncestor(node, true)).length >= required;
    case 'function': {
      const definitions = nodes.filter((node) => node.name === 'FunctionDefinition');
      const main = definitions.find((node) => {
        const declarator = directChild(node, 'FunctionDeclarator');
        return declarator && functionName(declarator, code) === 'main';
      });
      const matches = definitions.filter((definition) => {
        const declarator = directChild(definition, 'FunctionDeclarator');
        if (!declarator) return false;
        if (condition.name !== undefined && functionName(declarator, code) !== condition.name) return false;
        if (condition.beforeMain && (!main || definition.from >= main.from)) return false;
        if (condition.parameters !== undefined && parameterCount(declarator, code) !== condition.parameters) return false;
        if (condition.returnsValue !== undefined) {
          const returnsValue = !declaresVoid(definition, declarator, code)
            && hasValuedReturn(directChild(definition, 'CompoundStatement'));
          if (returnsValue !== condition.returnsValue) return false;
        }
        return true;
      });
      return matches.length >= required;
    }
    case 'call':
      return nodes.filter((node) => node.name === 'CallExpression'
        && (condition.name === undefined || callName(node, code) === condition.name)).length >= required;
    case 'return':
      return nodes.filter((node) => node.name === 'ReturnStatement').length >= required;
    case 'array':
      return nodes.filter((node) => node.name === 'ArrayDeclarator'
        && (condition.name === undefined || declaratorName(node, code) === condition.name)).length >= required;
    case 'array-access':
      return nodes.filter((node) => node.name === 'SubscriptExpression'
        && (condition.name === undefined || terminalIdentifier(node.firstChild ?? undefined, code) === condition.name)).length >= required;
    case 'if':
      return nodes.filter((node) => node.name === 'IfStatement').length >= required;
    case 'else':
      return nodes.filter((node) => node.name === 'IfStatement' && directChild(node, 'else')).length >= required;
    case 'variable-outside-loop': {
      const acceptedNames = condition.name === undefined ? new Set(['total', 'count']) : undefined;
      const declarations = nodes.filter((node) => {
        if (node.name !== 'Declaration' || hasLoopAncestor(node)) return false;
        return children(node).some((child) => {
          const name = declaratorName(child, code);
          return name !== undefined && (acceptedNames ? acceptedNames.has(name) : name === condition.name);
        });
      });
      return declarations.length >= required;
    }
    case 'cin-in-loop':
      return nodes.filter((node) => isCinExtraction(node, code) && hasLoopAncestor(node)).length >= required;
    case 'srand': {
      const calls = nodes.filter((node) => node.name === 'CallExpression');
      const seeds = calls.filter((node) => callName(node, code) === 'srand');
      const randoms = calls.filter((node) => callName(node, code) === 'rand');
      return seeds.length === 1
        && randoms.length > 0
        && !hasLoopAncestor(seeds[0])
        && seeds[0].from < randoms[0].from;
    }
    case 'secret-outside-loop': {
      const name = condition.name ?? 'secret';
      const declarations = nodes.filter((node) => declarationName(node, code) === name && !hasLoopAncestor(node));
      if (declarations.length < required) return false;
      return !nodes.some((node) => {
        if (!hasLoopAncestor(node)) return false;
        if (node.name === 'Declaration') return declarationName(node, code) === name;
        if (node.name !== 'AssignmentExpression') return false;
        return terminalIdentifier(node.firstChild ?? undefined, code) === name;
      });
    }
    case 'try':
      return nodes.filter((node) => isCompleteTry(node) && matchesScope(node, condition, code)).length >= required;
    case 'catch':
      return nodes.filter((node) => isCompleteCatch(node)
        && node.parent !== null
        && isCompleteTry(node.parent)
        && matchesScope(node, condition, code)).length >= required;
    case 'throw':
      return nodes.filter((node) => node.name === 'ThrowStatement'
        && directChild(node, 'throw')
        && !directChild(node, '⚠')
        && matchesScope(node, condition, code)).length >= required;
    case 'reference-parameter':
      return nodes.filter((node) => {
        if (node.name !== 'ParameterDeclaration' || !parameterOwnerFunction(node)) return false;
        if (!matchesScope(node, condition, code)) return false;
        const reference = descendants(node).find((child) => isLvalueReference(child, code));
        if (!reference) return false;
        return condition.name === undefined || declaratorName(reference, code) === condition.name;
      }).length >= required;
    case 'pointer-declaration':
      return nodes.filter((node) => isPointerVariableDeclarator(node)
        && (condition.name === undefined || declaratorName(node, code) === condition.name)
        && matchesScope(node, condition, code)).length >= required;
    case 'address-of':
    case 'pointer-dereference': {
      const operator = condition.rule === 'address-of' ? '&' : '*';
      return nodes.filter((node) => pointerOperator(node, code) === operator
        && pointerOperandName(node, code) !== undefined
        && (condition.name === undefined || pointerOperandName(node, code) === condition.name)
        && matchesScope(node, condition, code)).length >= required;
    }
    case 'null-pointer-check':
      return nodes.filter((node) => {
        const operand = nullComparisonOperand(node, code);
        const checkedName = operand ? terminalIdentifier(operand, code) : undefined;
        return checkedName !== undefined
          && (condition.name === undefined || checkedName === condition.name)
          && matchesScope(node, condition, code);
      }).length >= required;
    case 'return-outside-loop':
      return nodes.filter((node) => node.name === 'ReturnStatement'
        && !hasLoopAncestor(node)
        && matchesScope(node, condition, code)).length >= required;
    case 'function-calls-function': {
      const expectedCallee = condition.calleeName ?? condition.name;
      return nodes.filter((node) => node.name === 'CallExpression'
        && enclosingFunction(node)
        && (expectedCallee === undefined || callName(node, code) === expectedCallee)
        && matchesScope(node, condition, code)).length >= required;
    }
    default:
      return false;
  }
}
