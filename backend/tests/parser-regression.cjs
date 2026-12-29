const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { createHash } = require('node:crypto');
const sharp = require('sharp');

test('mock cache isolation, real errors, cache clearing and env precedence', async () => {
  // Copies use an isolated __dirname/cache and never touch the application's cache or .env.
  const root = await fs.mkdtemp(path.join(__dirname, '.parser-'));
  const runtime = path.join(root, 'runtime');
  const cache = path.join(root, '.cache');
  const originalFetch = global.fetch;
  const originalEnv = { ...process.env };
  let server;
  try {
    await fs.mkdir(runtime);
    await fs.mkdir(cache);
    for (const file of ['parser.js', 'schema.js', 'server.js']) {
      await fs.copyFile(path.join(__dirname, '../dist', file), path.join(runtime, file));
    }
    const { normalizeModelResponse } = require(path.join(runtime, 'schema.js'));
    const buffer = await sharp({ create: { width: 48, height: 48, channels: 3, background: '#444444' } }).png().toBuffer();
    const page = { page: 1, filename: 'paper.png', mimeType: 'image/png', bytes: buffer.length, buffer };
    const prepared = await sharp(buffer).resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer();
    const hash = createHash('sha256').update(prepared).digest('hex');
    const fixture = normalizeModelResponse({ sections: [{ name: 'Mock Mathematics', questions: [{ number: 1, text: 'What is 2 + 2?', options: ['3', '4', '5', '6'] }] }] }, [page]);
    const pageFile = path.join(cache, 'vision-pages.json');
    const legacy = JSON.stringify({ [hash]: { response: fixture, provider: 'mock', model: 'fixture', savedAt: new Date().toISOString() } });
    await fs.writeFile(pageFile, legacy);
    const { parsePages, clearParserCache } = require(path.join(runtime, 'parser.js'));

    const mock = await parsePages([page], undefined, { mock: true, providers: [] });
    assert.equal(mock.mockParser, true);
    assert.equal(mock.sections[0].name, 'Mock Mathematics');
    assert.equal(await fs.readFile(pageFile, 'utf8'), legacy, 'mock runs must not write cache');

    const provider = { name: 'test-provider', apiKey: 'not-a-real-key', baseUrl: 'https://provider.invalid', models: ['test-model'] };
    global.fetch = async () => new Response('Authentication rejected by test provider', { status: 401 });
    const failed = await parsePages([page], undefined, { mock: false, providers: [provider] });
    assert.equal(failed.sections.length, 0, 'legacy mock cache must not be returned in real mode');
    assert.match(failed.pageErrors[0].message, /HTTP 401.*Authentication rejected/);

    let calls = 0;
    global.fetch = async () => {
      calls += 1;
      return Response.json({ choices: [{ message: { content: JSON.stringify({ sections: [{ name: 'General', questions: [{ number: 7, text: 'Find the determinant of the given matrix.', options: ['0', '1', '2', '3'] }] }] }) } }] });
    };
    const real = await parsePages([page], undefined, { mock: false, providers: [provider] });
    assert.equal(real.mockParser, false);
    assert.equal(real.sections[0].questions[0].number, 7);
    const cached = await parsePages([page], undefined, { mock: false, providers: [provider] });
    assert.deepEqual(cached.sections, real.sections);
    assert.equal(calls, 1, 'real pages still use cache');
    const mockAfterReal = await parsePages([page], undefined, { mock: true, providers: [] });
    assert.equal(mockAfterReal.sections[0].name, 'Mock Mathematics', 'mock mode must not read real cache');
    await clearParserCache();
    assert.deepEqual(JSON.parse(await fs.readFile(pageFile, 'utf8')), {});
    assert.deepEqual(JSON.parse(await fs.readFile(path.join(cache, 'answer-key-pages.json'), 'utf8')), {});
    global.fetch = async () => Response.json({ choices: [{ message: { content: JSON.stringify(fixture) } }] });
    const fakeProviderResult = await parsePages([page], undefined, { mock: false, providers: [provider] });
    assert.equal(fakeProviderResult.sections.length, 0);
    assert.match(fakeProviderResult.pageErrors[0].message, /mock fixture data/);
    assert.deepEqual(JSON.parse(await fs.readFile(pageFile, 'utf8')), {});

    await fs.writeFile(path.join(root, '.env'), 'DEV_MOCK_PARSER=false\nAI_PROVIDERS=none\n');
    process.env.DEV_MOCK_PARSER = 'true';
    process.env.NODE_ENV = 'test';
    const { app } = require(path.join(runtime, 'server.js'));
    assert.equal(process.env.DEV_MOCK_PARSER, 'false', '.env wins over inherited mock=true');
    server = app.listen(0, '127.0.0.1');
    await new Promise((resolve) => server.on('listening', resolve));
    const url = `http://127.0.0.1:${server.address().port}`;
    assert.deepEqual(await (await originalFetch(`${url}/health`)).json(), { mockParser: false, providers: [], freeRequestsLeft: null });
    assert.equal((await originalFetch(`${url}/api/cache/clear`, { method: 'POST' })).status, 200);

    process.env.AI_PROVIDERS = 'gemini';
    process.env.OPENAI_API_KEY = provider.apiKey;
    process.env.OPENAI_BASE_URL = provider.baseUrl;
    process.env.OPENAI_MODEL = 'server-error-model';
    global.fetch = async () => new Response('Real provider test failure', { status: 401 });
    const form = new FormData();
    form.append('pages', new Blob([buffer], { type: 'image/png' }), 'paper.png');
    const created = await (await originalFetch(`${url}/api/parse`, { method: 'POST', body: form })).json();
    let job;
    do {
      job = await (await originalFetch(`${url}/api/parse/${created.jobId}`)).json();
    } while (!['complete', 'partial', 'failed'].includes(job.status));
    assert.equal(job.status, 'failed');
    assert.match(job.error, /Real provider test failure/);
    assert.equal(job.result.sections.length, 0);

    // Markdown-fenced JSON + LaTeX delimiter normalization + 0-question high-res retry recovery
    await clearParserCache();
    let retryCalls = 0;
    global.fetch = async () => {
      retryCalls += 1;
      if (retryCalls === 1) {
        return Response.json({ choices: [{ message: { content: '```json\n{"sections":[],"pageErrors":[]}\n```' } }] });
      }
      return Response.json({
        choices: [{
          message: {
            content: 'Here is the parsed output:\n```json\n{"sections":[{"name":"General","questions":[{"number":1,"text":"Find \\\\(\\\\frac{1}{2}\\\\) of 10.","options":["4","5","6","7"],"type":"single","confidence":0.95}]}],"pageErrors":[]}\n```'
          }
        }]
      });
    };
    const recovered = await parsePages([page], undefined, { mock: false, providers: [provider] });
    assert.equal(retryCalls, 2, '0-question pass must trigger high-res recovery retry');
    assert.equal(recovered.sections[0].questions[0].text, 'Find $\\frac{1}{2}$ of 10.');

    // OpenRouter upstream shared-pool 429 must skip only the rate-limited model, not the entire provider
    await clearParserCache();
    const orProvider = { name: 'openrouter', apiKey: 'not-a-real-key', baseUrl: 'https://openrouter.invalid/api/v1', models: ['rate-limited-model', 'backup-model'] };
    const requestedModels = [];
    global.fetch = async (_url, init) => {
      const body = JSON.parse(init.body);
      requestedModels.push(body.model);
      if (body.model === 'rate-limited-model') {
        return new Response(JSON.stringify({ error: { message: 'rate-limited-model is temporarily rate-limited upstream.', limit_source: 'upstream_provider_shared_pool' } }), { status: 429 });
      }
      return Response.json({ choices: [{ message: { content: JSON.stringify({ sections: [{ name: 'General', questions: [{ number: 1, text: 'Recovered from backup model', options: ['1', '2', '3', '4'], type: 'single', confidence: 0.9 }] }], pageErrors: [] }) } }] });
    };
    const fallbackRecovered = await parsePages([page], undefined, { mock: false, providers: [orProvider] });
    assert.deepEqual(requestedModels, ['rate-limited-model', 'backup-model']);
    assert.equal(fallbackRecovered.sections[0].questions[0].text, 'Recovered from backup model');
  } finally {
    global.fetch = originalFetch;
    process.env = originalEnv;
    if (server) await new Promise((resolve) => server.close(resolve));
    await fs.rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
});
