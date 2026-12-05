import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { API } from 'typescript/unstable/sync';
import {
  isExportDeclaration, isImportDeclaration, isImportEqualsDeclaration,
  isImportTypeNode, isModuleDeclaration,
} from 'typescript/unstable/ast';

const packageDir = fileURLToPath(new URL('..', import.meta.url));
const entry = join(packageDir, 'schema/index.d.ts');
const { compilerOptions } = JSON.parse(readFileSync(join(packageDir, 'tsconfig.json'), 'utf8'));

test('the schema entry compiles in isolation and only reaches pure declaration modules', () => {
  const directory = mkdtempSync(join(tmpdir(), 'alfred-ui-schema-'));
  const config = join(directory, 'tsconfig.json');
  writeFileSync(config, JSON.stringify({ compilerOptions, files: [entry] }));
  const api = new API();
  try {
    using snapshot = api.updateSnapshot({ openProjects: [config] });
    const project = snapshot.getProject(config);
    assert.ok(project, 'Schema-only compiler project');
    const { program } = project;
    for (const diagnostics of [
      program.getConfigFileParsingDiagnostics(), program.getProgramDiagnostics(),
      program.getGlobalDiagnostics(), program.getSyntacticDiagnostics(), program.getSemanticDiagnostics(),
    ]) assert.deepEqual(diagnostics, []);

    const loaded = new Set();
    for (const path of program.getSourceFileNames()) {
      const source = program.getSourceFile(path);
      assert.ok(source, path);
      if (program.isSourceFileDefaultLibrary(source)) continue;
      const file = relative(packageDir, path).split(sep).join('/');
      assert.match(file, /^(schema|internal)\/.+\.d\.ts$/, `Compiler resolved a forbidden module: ${path}`);
      loaded.add(resolve(path));
    }
    assert.ok(loaded.has(entry));
    for (const path of loaded) {
      const source = program.getSourceFile(path);
      assert.deepEqual(source.typeReferenceDirectives, [], path);
      assert.deepEqual(source.libReferenceDirectives, [], path);
      const localReference = (specifier, extension) => {
        assert.match(specifier, /^\.\.?\//, path);
        const file = resolve(dirname(path), specifier.replace(extension, '.d.ts'));
        assert.ok(loaded.has(file), `${path} → ${specifier}`);
      };
      for (const reference of source.referencedFiles) localReference(reference.fileName, /\.d\.ts$/);
      const visit = node => {
        if (isImportDeclaration(node) || isExportDeclaration(node)) {
          if (node.moduleSpecifier) {
            assert.ok(node.importClause?.isTypeOnly || node.isTypeOnly, path);
            localReference(node.moduleSpecifier.text, /\.js$/);
          }
        } else if (isImportTypeNode(node)) {
          assert.equal(node.isTypeOf, false, path);
          localReference(node.argument.literal.text, /\.js$/);
        } else {
          assert.ok(!isImportEqualsDeclaration(node) && !isModuleDeclaration(node), path);
        }
        node.forEachChild(visit);
      };
      source.forEachChild(visit);
    }
  } finally {
    api.close();
    rmSync(directory, { recursive: true, force: true });
  }
});
