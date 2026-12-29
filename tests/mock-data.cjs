const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

// Execute the real service code with in-memory storage/transport, without a React Native runtime.
function loadService(file, dependencies) {
  const source = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } });
  const module = { exports: {} };
  new Function('require', 'exports', 'module', outputText)((name) => {
    if (!(name in dependencies)) throw new Error(`Unexpected test dependency: ${name}`);
    return dependencies[name];
  }, module.exports, module);
  return module.exports;
}

test('mock/demo library and draft writes are blocked; genuine papers remain', async () => {
  const mockData = loadService('src/services/mockData.ts', {});
  const values = new Map();
  const storage = loadService('src/services/storage.ts', {
    './mockData': mockData,
    '@react-native-async-storage/async-storage': {
      getItem: async (key) => values.get(key) || null,
      setItem: async (key, value) => values.set(key, value),
      removeItem: async (key) => values.delete(key),
    },
  });
  const real = { id: 'real', source: 'upload', questions: [{ subject: 'Mathematics', prompt: 'Real question' }] };
  const mock = { ...real, id: 'mock', questions: [{ subject: 'General', mockData: true }] };
  const legacy = { ...real, id: 'old-mock', questions: [{ subject: 'Mock Mathematics' }] };
  const demo = { ...real, id: 'demo', source: 'demo' };
  for (const test of [mock, legacy, demo]) await storage.saveTest(test);
  assert.equal(values.size, 0);
  await storage.saveTest(real);
  assert.deepEqual(await storage.loadSavedTests(), [real]);
  values.set('@paper2cbt/saved-tests', JSON.stringify([mock, legacy, demo, real]));
  assert.deepEqual(await storage.loadSavedTests(), [real], 'hide pre-fix contaminated library entries');
  for (const test of [mock, legacy, demo]) await storage.saveDraft({ testId: test.id, questions: test.questions });
  assert.equal(await storage.loadDraft(), null);
  values.set('@paper2cbt/draft', JSON.stringify({ testId: 'old', questions: legacy.questions }));
  assert.equal(await storage.loadDraft(), null, 'do not resume old mock drafts');
});

test('SSE and polling surface failed-job errors even when a result object exists', async () => {
  const originalFetch = global.fetch;
  const originalUrl = process.env.EXPO_PUBLIC_BACKEND_URL;
  let event = { type: 'complete', status: 'failed', message: 'Provider quota exhausted', result: { sections: [] } };
  process.env.EXPO_PUBLIC_BACKEND_URL = 'http://backend.invalid';
  try {
    const api = loadService('src/services/api.ts', {
      './mockData': loadService('src/services/mockData.ts', {}),
      'react-native': { Platform: { OS: 'web' } },
      'react-native-sse': class {
        addEventListener(type, callback) { if (type === 'message') queueMicrotask(() => callback({ data: JSON.stringify(event) })); }
        close() {}
      },
    });
    global.fetch = async () => Response.json({ jobId: 'job' });
    await assert.rejects(api.parseQuestionPages([]), /Provider quota exhausted/);
    global.fetch = async () => Response.json({ status: 'failed', error: 'Provider authentication failed', result: { sections: [] } });
    await assert.rejects(api.retryFailedPages('job', [1], false), /Provider authentication failed/);

    global.fetch = async () => Response.json({ jobId: 'job' });
    for (const result of [
      { mockParser: true, sections: [{ name: 'General', questions: [{ text: 'Explicit mock' }] }] },
      { sections: [{ name: 'Mock Mathematics', questions: [{ text: 'Legacy mock' }] }] },
    ]) {
      event = { type: 'complete', status: 'complete', result };
      const parsed = await api.parseQuestionPages([]);
      assert.equal(parsed.questions[0].mockData, true, 'mock provenance survives normalization for badges/storage');
    }
  } finally {
    global.fetch = originalFetch;
    if (originalUrl === undefined) delete process.env.EXPO_PUBLIC_BACKEND_URL;
    else process.env.EXPO_PUBLIC_BACKEND_URL = originalUrl;
  }
});
