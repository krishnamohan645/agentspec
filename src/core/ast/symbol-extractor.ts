import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { ExportedSymbol, FileAstInfo, ParameterInfo, SymbolKind } from '../../types/index.js';

export function isCodeFile(filePath: string): boolean {
  const ext = path.extname(filePath).toLowerCase();
  return ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs'].includes(ext);
}

interface LocalSymbol {
  name: string;
  kind: SymbolKind;
  signature?: string;
  parameters?: ParameterInfo[];
  returnType?: string;
  documentation?: string;
  line: number;
}

export function parseFileSymbols(filePath: string): FileAstInfo | null {
  if (!isCodeFile(filePath)) {
    return null;
  }

  let fileContent: string;
  try {
    fileContent = fs.readFileSync(filePath, 'utf8');
  } catch {
    return null;
  }

  try {
    const scriptKind = getScriptKind(filePath);
    const sourceFile = ts.createSourceFile(
      filePath,
      fileContent,
      ts.ScriptTarget.Latest,
      true,
      scriptKind
    );

    const exports: ExportedSymbol[] = [];
    const imports: FileAstInfo['imports'] = [];
    const localDeclarations = new Map<string, LocalSymbol>();
    const loc = fileContent.split(/\r\n|\r|\n/).length;

    function hasExportModifier(node: ts.Node): boolean {
      return Boolean(
        ts.canHaveModifiers(node) &&
        ts.getModifiers(node)?.some(m => m.kind === ts.SyntaxKind.ExportKeyword)
      );
    }

    function hasDefaultModifier(node: ts.Node): boolean {
      return Boolean(
        ts.canHaveModifiers(node) &&
        ts.getModifiers(node)?.some(m => m.kind === ts.SyntaxKind.DefaultKeyword)
      );
    }

    function getDocComment(node: ts.Node): string | undefined {
      try {
        const ranges = ts.getLeadingCommentRanges(fileContent, node.getFullStart());
        if (ranges && ranges.length > 0) {
          const commentText = ranges
            .map(r => fileContent.substring(r.pos, r.end))
            .join('\n')
            .replace(/\/\*\*?|\*\/|\*/g, '')
            .trim();
          return commentText || undefined;
        }
      } catch {
        // ignore comment extraction error
      }
      return undefined;
    }

    function getLineNumber(node: ts.Node): number {
      try {
        const { line } = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile));
        return line + 1;
      } catch {
        return 1;
      }
    }

    function extractParameters(params: ts.NodeArray<ts.ParameterDeclaration>): ParameterInfo[] {
      return params.map(param => {
        try {
          const name = param.name.getText(sourceFile);
          const type = param.type ? param.type.getText(sourceFile) : 'any';
          const isOptional = Boolean(param.questionToken || param.initializer);
          const defaultValue = param.initializer ? param.initializer.getText(sourceFile) : undefined;
          return {
            name,
            type,
            isOptional,
            defaultValue,
          };
        } catch {
          return { name: 'param', type: 'any', isOptional: false };
        }
      });
    }

    function formatParamString(params: ts.NodeArray<ts.ParameterDeclaration>): string {
      return params.map(param => {
        try {
          const name = param.name.getText(sourceFile);
          const optional = param.questionToken ? '?' : '';
          const type = param.type ? `: ${param.type.getText(sourceFile)}` : '';
          const defaultVal = param.initializer ? ` = ${param.initializer.getText(sourceFile)}` : '';
          return `${name}${optional}${type}${defaultVal}`;
        } catch {
          return 'param';
        }
      }).join(', ');
    }

    // --- First Pass: Index Local Declarations ---
    function indexDeclarations(node: ts.Node) {
      try {
        // Function declaration
        if (ts.isFunctionDeclaration(node) && node.name) {
          const name = node.name.getText(sourceFile);
          const params = extractParameters(node.parameters);
          const paramStr = formatParamString(node.parameters);
          const returnTypeStr = node.type ? `: ${node.type.getText(sourceFile)}` : (filePath.endsWith('.ts') || filePath.endsWith('.tsx') ? ': void' : '');
          const signature = `function ${name}(${paramStr})${returnTypeStr}`;

          localDeclarations.set(name, {
            name,
            kind: 'function',
            signature,
            parameters: params,
            returnType: node.type ? node.type.getText(sourceFile) : undefined,
            documentation: getDocComment(node),
            line: getLineNumber(node),
          });
        }

        // Class declaration
        else if (ts.isClassDeclaration(node) && node.name) {
          const name = node.name.getText(sourceFile);
          localDeclarations.set(name, {
            name,
            kind: 'class',
            signature: `class ${name}`,
            documentation: getDocComment(node),
            line: getLineNumber(node),
          });
        }

        // Interface declaration
        else if (ts.isInterfaceDeclaration(node)) {
          const name = node.name.getText(sourceFile);
          localDeclarations.set(name, {
            name,
            kind: 'interface',
            signature: `interface ${name}`,
            documentation: getDocComment(node),
            line: getLineNumber(node),
          });
        }

        // Type Alias declaration
        else if (ts.isTypeAliasDeclaration(node)) {
          const name = node.name.getText(sourceFile);
          const typeText = node.type.getText(sourceFile);
          localDeclarations.set(name, {
            name,
            kind: 'type',
            signature: `type ${name} = ${typeText.length > 60 ? typeText.substring(0, 57) + '...' : typeText}`,
            documentation: getDocComment(node),
            line: getLineNumber(node),
          });
        }

        // Enum declaration
        else if (ts.isEnumDeclaration(node)) {
          const name = node.name.getText(sourceFile);
          const members = node.members.map(m => m.name.getText(sourceFile)).join(', ');
          localDeclarations.set(name, {
            name,
            kind: 'enum',
            signature: `enum ${name} { ${members} }`,
            documentation: getDocComment(node),
            line: getLineNumber(node),
          });
        }

        // Variable statement (const / let / var / arrow functions)
        else if (ts.isVariableStatement(node)) {
          for (const decl of node.declarationList.declarations) {
            const name = decl.name.getText(sourceFile);
            let kind: SymbolKind = 'variable';
            let signature = '';
            let params: ParameterInfo[] | undefined;
            let returnType: string | undefined;

            if (decl.initializer && (ts.isArrowFunction(decl.initializer) || ts.isFunctionExpression(decl.initializer))) {
              kind = 'function';
              params = extractParameters(decl.initializer.parameters);
              const paramStr = formatParamString(decl.initializer.parameters);
              const returnTypeStr = decl.initializer.type ? `: ${decl.initializer.type.getText(sourceFile)}` : '';
              signature = `const ${name} = (${paramStr})${returnTypeStr} => ...`;
            } else {
              const isConst = Boolean(node.declarationList.flags & ts.NodeFlags.Const);
              kind = isConst ? 'constant' : 'variable';
              const type = decl.type ? `: ${decl.type.getText(sourceFile)}` : '';
              signature = `${isConst ? 'const' : 'let'} ${name}${type}`;
            }

            localDeclarations.set(name, {
              name,
              kind,
              signature,
              parameters: params,
              returnType,
              documentation: getDocComment(node),
              line: getLineNumber(decl),
            });
          }
        }
      } catch {
        // ignore indexing error
      }
    }

    ts.forEachChild(sourceFile, indexDeclarations);

    const exportedNames = new Set<string>();

    function addExport(sym: ExportedSymbol) {
      const key = `${sym.name}:${sym.isDefault}`;
      if (!exportedNames.has(key)) {
        exportedNames.add(key);
        exports.push(sym);
      }
    }

    // --- Helper to resolve a symbol or expression to an ExportedSymbol ---
    function resolveExportFromExpression(
      exportName: string,
      expr: ts.Expression,
      isDefault: boolean,
      fallbackLine: number,
      parentNode?: ts.Node
    ) {
      const docComment = (parentNode ? getDocComment(parentNode) : undefined) || getDocComment(expr);

      // If RHS is an identifier (e.g. module.exports = myFunc, or { foo })
      if (ts.isIdentifier(expr)) {
        const idName = expr.getText(sourceFile);
        const local = localDeclarations.get(idName);
        if (local) {
          addExport({
            name: exportName,
            kind: local.kind,
            signature: local.signature,
            parameters: local.parameters,
            returnType: local.returnType,
            documentation: docComment || local.documentation,
            isDefault,
            line: local.line,
          });
          return;
        }
      }

      // If RHS is arrow function or function expression
      if (ts.isArrowFunction(expr) || ts.isFunctionExpression(expr)) {
        const params = extractParameters(expr.parameters);
        const paramStr = formatParamString(expr.parameters);
        const returnTypeStr = expr.type ? `: ${expr.type.getText(sourceFile)}` : '';
        const signature = `${isDefault ? 'default function' : `function ${exportName}`}(${paramStr})${returnTypeStr}`;

        addExport({
          name: exportName,
          kind: 'function',
          signature,
          parameters: params,
          returnType: expr.type ? expr.type.getText(sourceFile) : undefined,
          documentation: docComment,
          isDefault,
          line: getLineNumber(expr),
        });
        return;
      }

      // If RHS is Class Expression
      if (ts.isClassExpression(expr)) {
        const className = expr.name ? expr.name.getText(sourceFile) : exportName;
        addExport({
          name: exportName,
          kind: 'class',
          signature: `class ${className}`,
          documentation: docComment,
          isDefault,
          line: getLineNumber(expr),
        });
        return;
      }

      // If RHS is Object Literal
      if (ts.isObjectLiteralExpression(expr)) {
        const propKeys = expr.properties.map(p => {
          if (p.name) return p.name.getText(sourceFile);
          return '...';
        });
        const inner = propKeys.length > 0 ? (propKeys.length <= 5 ? propKeys.join(', ') : `${propKeys.slice(0, 5).join(', ')}, ...`) : '';
        const signature = isDefault ? `export default { ${inner} }` : `exports.${exportName} = { ${inner} }`;

        addExport({
          name: exportName,
          kind: 'variable',
          signature,
          documentation: docComment,
          isDefault,
          line: fallbackLine,
        });
        return;
      }

      // If RHS is Call Expression (e.g. defineConfig({ ... }) or createConfig(...))
      if (ts.isCallExpression(expr)) {
        const callerName = expr.expression.getText(sourceFile);
        let rawCall = expr.getText(sourceFile).replace(/\s+/g, ' ');
        if (rawCall.length > 80) {
          rawCall = `${callerName}({ ... })`;
        }
        const signature = isDefault ? `export default ${rawCall}` : `exports.${exportName} = ${rawCall}`;

        addExport({
          name: exportName,
          kind: 'variable',
          signature,
          documentation: docComment,
          isDefault,
          line: fallbackLine,
        });
        return;
      }

      // Default fallback for any other expression
      let exprText = expr.getText(sourceFile).replace(/\s+/g, ' ');
      if (exprText.length > 80) {
        exprText = exprText.substring(0, 77) + '...';
      }
      addExport({
        name: exportName,
        kind: 'variable',
        signature: isDefault ? `export default ${exprText}` : `exports.${exportName} = ${exprText}`,
        documentation: docComment,
        isDefault,
        line: fallbackLine,
      });
    }

    // --- Second Pass: Collect ESM & CommonJS Imports & Exports ---
    function visit(node: ts.Node) {
      try {
        // 1. ESM Imports
        if (ts.isImportDeclaration(node)) {
          const moduleSpecifier = (node.moduleSpecifier as ts.StringLiteral).text;
          const isTypeOnly = Boolean(node.importClause?.isTypeOnly);
          const namedImports: string[] = [];
          let defaultImport: string | undefined = undefined;
          let namespaceImport: string | undefined = undefined;

          if (node.importClause) {
            if (node.importClause.name) {
              defaultImport = node.importClause.name.getText(sourceFile);
            }
            if (node.importClause.namedBindings) {
              if (ts.isNamedImports(node.importClause.namedBindings)) {
                for (const el of node.importClause.namedBindings.elements) {
                  namedImports.push(el.name.getText(sourceFile));
                }
              } else if (ts.isNamespaceImport(node.importClause.namedBindings)) {
                namespaceImport = node.importClause.namedBindings.name.getText(sourceFile);
              }
            }
          }

          imports.push({
            moduleSpecifier,
            namedImports,
            defaultImport,
            namespaceImport,
            isTypeOnly,
          });
        }

        // 2. CommonJS require() calls: const x = require('...') or const { a, b } = require('...')
        if (ts.isVariableStatement(node)) {
          for (const decl of node.declarationList.declarations) {
            if (decl.initializer && ts.isCallExpression(decl.initializer)) {
              const callExpr = decl.initializer;
              if (
                ts.isIdentifier(callExpr.expression) &&
                callExpr.expression.text === 'require' &&
                callExpr.arguments.length > 0 &&
                ts.isStringLiteral(callExpr.arguments[0])
              ) {
                const moduleSpecifier = (callExpr.arguments[0] as ts.StringLiteral).text;
                const namedImports: string[] = [];
                let defaultImport: string | undefined = undefined;

                if (ts.isIdentifier(decl.name)) {
                  defaultImport = decl.name.getText(sourceFile);
                } else if (ts.isObjectBindingPattern(decl.name)) {
                  for (const el of decl.name.elements) {
                    namedImports.push(el.name.getText(sourceFile));
                  }
                }

                imports.push({
                  moduleSpecifier,
                  namedImports,
                  defaultImport,
                  isTypeOnly: false,
                });
              }
            }
          }
        }

        // 3. ESM Export Function Declaration
        if (ts.isFunctionDeclaration(node) && hasExportModifier(node)) {
          const name = node.name?.getText(sourceFile) || (hasDefaultModifier(node) ? 'default' : 'anonymous');
          const local = localDeclarations.get(name);
          if (local) {
            addExport({
              name,
              kind: 'function',
              signature: local.signature,
              isDefault: hasDefaultModifier(node),
              parameters: local.parameters,
              returnType: local.returnType,
              documentation: local.documentation,
              line: local.line,
            });
          }
        }

        // 4. ESM Export Class Declaration
        else if (ts.isClassDeclaration(node) && hasExportModifier(node)) {
          const name = node.name?.getText(sourceFile) || (hasDefaultModifier(node) ? 'default' : 'anonymous');
          const local = localDeclarations.get(name);
          addExport({
            name,
            kind: 'class',
            signature: local?.signature || `class ${name}`,
            isDefault: hasDefaultModifier(node),
            documentation: local?.documentation,
            line: local?.line || getLineNumber(node),
          });
        }

        // 5. ESM Export Interface Declaration
        else if (ts.isInterfaceDeclaration(node) && hasExportModifier(node)) {
          const name = node.name.getText(sourceFile);
          const local = localDeclarations.get(name);
          addExport({
            name,
            kind: 'interface',
            signature: local?.signature || `interface ${name}`,
            isDefault: hasDefaultModifier(node),
            documentation: local?.documentation,
            line: local?.line || getLineNumber(node),
          });
        }

        // 6. ESM Export Type Alias Declaration
        else if (ts.isTypeAliasDeclaration(node) && hasExportModifier(node)) {
          const name = node.name.getText(sourceFile);
          const local = localDeclarations.get(name);
          addExport({
            name,
            kind: 'type',
            signature: local?.signature || `type ${name}`,
            isDefault: hasDefaultModifier(node),
            documentation: local?.documentation,
            line: local?.line || getLineNumber(node),
          });
        }

        // 7. ESM Export Enum Declaration
        else if (ts.isEnumDeclaration(node) && hasExportModifier(node)) {
          const name = node.name.getText(sourceFile);
          const local = localDeclarations.get(name);
          addExport({
            name,
            kind: 'enum',
            signature: local?.signature || `enum ${name}`,
            isDefault: hasDefaultModifier(node),
            documentation: local?.documentation,
            line: local?.line || getLineNumber(node),
          });
        }

        // 8. ESM Export Variable Statement
        else if (ts.isVariableStatement(node) && hasExportModifier(node)) {
          for (const decl of node.declarationList.declarations) {
            const name = decl.name.getText(sourceFile);
            const local = localDeclarations.get(name);
            if (local) {
              addExport({
                name,
                kind: local.kind,
                signature: local.signature,
                parameters: local.parameters,
                returnType: local.returnType,
                isDefault: false,
                documentation: local.documentation,
                line: local.line,
              });
            }
          }
        }

        // 9. ESM Named Export Declaration: export { a, b as c }
        else if (ts.isExportDeclaration(node)) {
          if (node.exportClause && ts.isNamedExports(node.exportClause)) {
            for (const element of node.exportClause.elements) {
              const originalName = element.propertyName ? element.propertyName.getText(sourceFile) : element.name.getText(sourceFile);
              const exportedName = element.name.getText(sourceFile);
              const local = localDeclarations.get(originalName);

              if (local) {
                addExport({
                  name: exportedName,
                  kind: local.kind,
                  signature: local.signature,
                  parameters: local.parameters,
                  returnType: local.returnType,
                  documentation: local.documentation,
                  isDefault: exportedName === 'default',
                  line: getLineNumber(element),
                });
              } else {
                addExport({
                  name: exportedName,
                  kind: 'variable',
                  isDefault: exportedName === 'default',
                  line: getLineNumber(element),
                });
              }
            }
          }
        }

        // 10. ESM Export Default Assignment
        else if (ts.isExportAssignment(node)) {
          resolveExportFromExpression('default', node.expression, true, getLineNumber(node));
        }

        // 11. CommonJS: module.exports = ... or module.exports.foo = ... or exports.foo = ...
        else if (ts.isExpressionStatement(node) && ts.isBinaryExpression(node.expression)) {
          const binExpr = node.expression;
          if (binExpr.operatorToken.kind === ts.SyntaxKind.EqualsToken) {
            const lhs = binExpr.left;
            const rhs = binExpr.right;
            const line = getLineNumber(node);

            // Pattern A: module.exports = ...
            if (
              ts.isPropertyAccessExpression(lhs) &&
              ts.isIdentifier(lhs.expression) &&
              lhs.expression.text === 'module' &&
              lhs.name.text === 'exports'
            ) {
              // A1: module.exports = { a, b, c: () => {} }
              if (ts.isObjectLiteralExpression(rhs)) {
                for (const prop of rhs.properties) {
                  if (ts.isShorthandPropertyAssignment(prop)) {
                    const propName = prop.name.getText(sourceFile);
                    const local = localDeclarations.get(propName);
                    if (local) {
                      addExport({
                        name: propName,
                        kind: local.kind,
                        signature: local.signature,
                        parameters: local.parameters,
                        returnType: local.returnType,
                        documentation: local.documentation,
                        isDefault: false,
                        line: local.line,
                      });
                    } else {
                      addExport({
                        name: propName,
                        kind: 'variable',
                        isDefault: false,
                        line: getLineNumber(prop),
                      });
                    }
                  } else if (ts.isPropertyAssignment(prop)) {
                    const propName = prop.name.getText(sourceFile);
                    resolveExportFromExpression(propName, prop.initializer, false, getLineNumber(prop));
                  } else if (ts.isMethodDeclaration(prop)) {
                    const propName = prop.name.getText(sourceFile);
                    const params = extractParameters(prop.parameters);
                    const paramStr = formatParamString(prop.parameters);
                    const returnTypeStr = prop.type ? `: ${prop.type.getText(sourceFile)}` : '';
                    const signature = `function ${propName}(${paramStr})${returnTypeStr}`;

                    addExport({
                      name: propName,
                      kind: 'function',
                      signature,
                      parameters: params,
                      returnType: prop.type ? prop.type.getText(sourceFile) : undefined,
                      documentation: getDocComment(prop),
                      isDefault: false,
                      line: getLineNumber(prop),
                    });
                  }
                }
              }
              // A2: module.exports = SomeFunction / SomeClass / expression
              else {
                const targetName = ts.isIdentifier(rhs) ? rhs.getText(sourceFile) : 'default';
                resolveExportFromExpression(targetName, rhs, true, line, node);
              }
            }

            // Pattern B: module.exports.foo = ...
            else if (
              ts.isPropertyAccessExpression(lhs) &&
              ts.isPropertyAccessExpression(lhs.expression) &&
              ts.isIdentifier(lhs.expression.expression) &&
              lhs.expression.expression.text === 'module' &&
              lhs.expression.name.text === 'exports'
            ) {
              const exportName = lhs.name.text;
              resolveExportFromExpression(exportName, rhs, false, line, node);
            }

            // Pattern C: exports.foo = ...
            else if (
              ts.isPropertyAccessExpression(lhs) &&
              ts.isIdentifier(lhs.expression) &&
              lhs.expression.text === 'exports'
            ) {
              const exportName = lhs.name.text;
              resolveExportFromExpression(exportName, rhs, false, line, node);
            }
          }
        }
      } catch {
        // Continue visiting child nodes even if a single node parse fails
      }

      ts.forEachChild(node, visit);
    }

    visit(sourceFile);

    return {
      filePath,
      exports,
      imports,
      loc,
    };
  } catch {
    // If the entire file parsing failed, return safe fallback
    return {
      filePath,
      exports: [],
      imports: [],
      loc: fileContent.split(/\r\n|\r|\n/).length,
    };
  }
}

function getScriptKind(filePath: string): ts.ScriptKind {
  const ext = path.extname(filePath).toLowerCase();
  switch (ext) {
    case '.ts':
      return ts.ScriptKind.TS;
    case '.tsx':
      return ts.ScriptKind.TSX;
    case '.js':
    case '.mjs':
    case '.cjs':
      return ts.ScriptKind.JS;
    case '.jsx':
      return ts.ScriptKind.JSX;
    default:
      return ts.ScriptKind.Unknown;
  }
}
