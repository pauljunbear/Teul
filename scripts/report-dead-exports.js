const fs = require('fs');
const path = require('path');
const ts = require('typescript');

const ROOT = path.resolve(__dirname, '..');
const isTest = file =>
  /(?:^|[\\/])__tests__[\\/]|\.(?:test|fixture)\.[cm]?[jt]sx?$/.test(file);
const isOwned = (root, file) =>
  [
    path.join(root, 'src') + path.sep,
    path.join(root, 'web', 'src') + path.sep,
    path.join(root, 'services', 'guideline-intake', 'src') + path.sep,
  ].some(prefix => file.startsWith(prefix)) &&
  !file.endsWith('.d.ts') &&
  !isTest(file);

function readConfig(root, relative) {
  const file = path.join(root, relative);
  const config = ts.readConfigFile(file, ts.sys.readFile);
  if (config.error)
    throw new Error(ts.flattenDiagnosticMessageText(config.error.messageText, '\n'));
  const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, path.dirname(file));
  return { options: parsed.options, baseDir: path.dirname(file) };
}

function defaultSurfaces(root) {
  const webpackConfig = require(path.join(root, 'webpack.config.js'));
  const plugin = readConfig(root, 'tsconfig.json');
  const studio = readConfig(root, 'web/tsconfig.app.json');
  const intake = readConfig(root, 'services/guideline-intake/tsconfig.json');
  return [
    ...[false, true].map(candidate => {
      const config = webpackConfig({ genericColorBuilder: candidate }, { mode: 'production' });
      return {
        name: candidate ? 'plugin-candidate' : 'plugin-production',
        entries: Object.values(config.entry).map(file => path.resolve(root, file)),
        options: plugin.options,
        baseDir: plugin.baseDir,
        aliases: config.resolve.alias,
      };
    }),
    {
      name: 'studio',
      entries: [path.join(root, 'web/src/main.tsx')],
      options: studio.options,
      baseDir: studio.baseDir,
      aliases: {},
    },
    {
      name: 'guideline-intake',
      entries: [
        path.join(root, 'services/guideline-intake/src/start.ts'),
        path.join(root, 'services/guideline-intake/src/operatorCli.ts'),
        path.join(root, 'services/guideline-intake/src/openaiInterpretation.ts'),
        path.join(root, 'services/guideline-intake/src/websiteCapture.ts'),
      ],
      options: intake.options,
      baseDir: intake.baseDir,
      aliases: {},
    },
  ];
}

function exportedIdentifiers(source) {
  const entries = [];
  for (const node of source.statements) {
    if (ts.isExportDeclaration(node) && node.exportClause && ts.isNamedExports(node.exportClause)) {
      for (const item of node.exportClause.elements) {
        entries.push({ identifier: item.name, isDefault: false });
      }
    } else if (node.modifiers?.some(modifier => modifier.kind === ts.SyntaxKind.ExportKeyword)) {
      const isDefault = node.modifiers.some(
        modifier => modifier.kind === ts.SyntaxKind.DefaultKeyword
      );
      if (node.name && ts.isIdentifier(node.name)) {
        entries.push({ identifier: node.name, isDefault });
      }
      if (ts.isVariableStatement(node)) {
        for (const declaration of node.declarationList.declarations) {
          if (ts.isIdentifier(declaration.name)) {
            entries.push({ identifier: declaration.name, isDefault });
          }
        }
      }
    }
  }
  return entries;
}

function dynamicImportUsesDefault(callNode) {
  let current = callNode.parent;
  while (current) {
    if (ts.isPropertyAccessExpression(current) && current.name.text === 'default') return true;
    if (ts.isCallExpression(current)) {
      const callee = current.expression;
      if (
        (ts.isIdentifier(callee) && callee.text === 'lazy') ||
        (ts.isPropertyAccessExpression(callee) && callee.name.text === 'lazy')
      ) {
        return true;
      }
    }
    if (
      ts.isVariableDeclaration(current) &&
      ts.isObjectBindingPattern(current.name) &&
      current.name.elements.some(
        el =>
          (el.propertyName && ts.isIdentifier(el.propertyName) && el.propertyName.text === 'default') ||
          (!el.propertyName && ts.isIdentifier(el.name) && el.name.text === 'default')
      )
    ) {
      return true;
    }
    if (ts.isBlock(current) || ts.isStatement(current)) break;
    current = current.parent;
  }
  return false;
}

/** Collect target files whose default export is consumed via default import, React.lazy, or dynamic .default access. */
function collectDefaultAndDynamicTargets(sourceFiles, resolveSpecifier) {
  const targeted = new Set();
  function walkDynamic(node, fileName) {
    if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments.length >= 1 &&
      ts.isStringLiteral(node.arguments[0]) &&
      dynamicImportUsesDefault(node)
    ) {
      const resolved = resolveSpecifier(node.arguments[0].text, fileName);
      if (resolved) targeted.add(resolved);
    }
    ts.forEachChild(node, child => walkDynamic(child, fileName));
  }
  for (const source of sourceFiles) {
    for (const stmt of source.statements) {
      if (
        ts.isImportDeclaration(stmt) &&
        stmt.importClause?.name &&
        ts.isStringLiteral(stmt.moduleSpecifier)
      ) {
        const resolved = resolveSpecifier(stmt.moduleSpecifier.text, source.fileName);
        if (resolved) targeted.add(resolved);
      }
    }
    if (/\bimport\s*\(/.test(source.text)) {
      walkDynamic(source, source.fileName);
    }
  }
  return targeted;
}

/** Advisory reference analysis across actual entrypoints; not proof that a symbol is safe to delete. */
function reportDeadExports({
  root = ROOT,
  surfaces = defaultSurfaces(root),
  toolingFiles = [],
} = {}) {
  const findings = new Map();
  const reachable = new Set();
  const counts = [];
  const snapshotCache = new Map();
  for (const surface of surfaces) {
    for (const file of surface.entries)
      if (!fs.existsSync(file)) throw new Error(`Missing ${surface.name} entrypoint: ${file}`);

    const resolutionCache = ts.createModuleResolutionCache(
      surface.baseDir ?? root,
      fileName => fileName,
      surface.options
    );
    const resolveOne = (name, containingFile) => {
      const aliased = surface.aliases?.[`${name}$`] ?? surface.aliases?.[name];
      const rawSpecifier = typeof aliased === 'string' ? aliased : name;
      // Strip Vite resource queries such as ?worker&inline or ?url so real bundled
      // assets and web workers stay in the TypeScript entrypoint graph.
      const specifier = rawSpecifier.replace(/\?.*$/, '');
      const resolved = ts.resolveModuleName(
        specifier,
        containingFile,
        surface.options,
        ts.sys,
        resolutionCache
      ).resolvedModule;
      // Webpack aliases may name a .ts file even though the original import is
      // extensionless. This flag describes source syntax, not the alias target;
      // passing the target's flag makes TypeScript try to extract a nonexistent
      // extension from the original import and triggers an internal assertion.
      return resolved && specifier !== name
        ? { ...resolved, resolvedUsingTsExtension: /\.[cm]?tsx?$/.test(name) }
        : resolved;
    };

    const host = {
      getScriptFileNames: () => surface.entries,
      getScriptVersion: () => '0',
      getScriptSnapshot: file => {
        if (snapshotCache.has(file)) return snapshotCache.get(file);
        const text = ts.sys.readFile(file);
        const snapshot = text === undefined ? undefined : ts.ScriptSnapshot.fromString(text);
        snapshotCache.set(file, snapshot);
        return snapshot;
      },
      getCurrentDirectory: () => surface.baseDir ?? root,
      getCompilationSettings: () => surface.options,
      getDefaultLibFileName: options => ts.getDefaultLibFilePath(options),
      fileExists: ts.sys.fileExists,
      readFile: ts.sys.readFile,
      readDirectory: ts.sys.readDirectory,
      resolveModuleNames: (names, containingFile) =>
        names.map(name => resolveOne(name, containingFile)),
    };
    const service = ts.createLanguageService(host, ts.createDocumentRegistry());
    try {
      const files = service
        .getProgram()
        .getSourceFiles()
        .filter(file => isOwned(root, file.fileName));
      const defaultTargets = collectDefaultAndDynamicTargets(
        files,
        (specifier, containingFile) => resolveOne(specifier, containingFile)?.resolvedFileName
      );
      counts.push({ name: surface.name, files: files.length });
      for (const source of files) {
        reachable.add(source.fileName);
        for (const { identifier, isDefault } of exportedIdentifiers(source)) {
          const position = identifier.getStart(source);
          const key = `${source.fileName}:${position}`;
          const finding = findings.get(key) ?? {
            file: path.relative(root, source.fileName),
            line: source.getLineAndCharacterOfPosition(position).line + 1,
            name: identifier.text,
            referenced: false,
            surfaces: [],
          };
          finding.surfaces.push(surface.name);
          if (!finding.referenced && isDefault && defaultTargets.has(source.fileName)) {
            finding.referenced = true;
          }
          if (!finding.referenced) {
            const groups = service.findReferences(source.fileName, position) ?? [];
            // For `const spare = 1; export { spare }`, TypeScript sometimes marks
            // the declaration as a non-definition reference. Exclude the group's
            // declared symbol explicitly so exporting alone is not a consumer.
            const definitions = new Set(
              groups.map(group => `${group.definition.fileName}:${group.definition.textSpan.start}`)
            );
            finding.referenced = groups
              .flatMap(group => group.references)
              .some(
                reference =>
                  !reference.isDefinition &&
                  !isTest(reference.fileName) &&
                  !definitions.has(`${reference.fileName}:${reference.textSpan.start}`) &&
                  !(reference.fileName === source.fileName && reference.textSpan.start === position)
              );
          }
          findings.set(key, finding);
        }
      }
    } finally {
      service.dispose();
    }
  }
  const tooling = new Set(toolingFiles.map(file => path.resolve(root, file)));
  const sourceFiles = ['src', 'web/src', 'services/guideline-intake/src']
    .map(directory => path.join(root, directory))
    .filter(directory => fs.existsSync(directory))
    .flatMap(directory =>
      ts.sys.readDirectory(
        directory,
        ['.ts', '.tsx'],
        ['**/__tests__/**', '**/*.test.*', '**/*.fixture.*']
      )
    );
  return {
    surfaces: counts,
    exports: [...findings.values()].filter(item => !item.referenced),
    unreachedFiles: sourceFiles
      .filter(file => isOwned(root, file) && !reachable.has(file) && !tooling.has(file))
      .map(file => path.relative(root, file)),
  };
}

function run() {
  // The shadcn generator uses this alias even when runtime components import cn directly,
  // and Webpack aliases colorSystemBuilderReleaseRuntime.ts away in both build channels.
  const components = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/components.json'), 'utf8'));
  const utility = components.aliases.utils.replace(/^@\//, 'web/src/') + '.ts';
  const report = reportDeadExports({
    toolingFiles: [utility, 'src/backend/colorSystemBuilderReleaseRuntime.ts'],
  });
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify(report, null, 2));
    return;
  }
  console.log('Dead-code review across production, candidate, Studio and intake entrypoints:');
  for (const surface of report.surfaces)
    console.log(`- ${surface.name}: ${surface.files} source files`);
  for (const item of report.exports) console.log(`- ${item.file}:${item.line} ${item.name}`);
  for (const file of report.unreachedFiles)
    console.log(`- ${file}: outside the declared TypeScript entry graphs`);
  console.log(
    `${report.exports.length} export(s), ${report.unreachedFiles.length} file(s) require consumer review. Build aliases and named re-exports are included; this is not deletion authority.`
  );
}

module.exports = { reportDeadExports, defaultSurfaces };
if (require.main === module) {
  try {
    run();
  } catch (error) {
    console.error(`Dead-code report failed: ${error.message}`);
    process.exitCode = 1;
  }
}
