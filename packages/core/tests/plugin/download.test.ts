import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, mock, test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';

import { ensureModel } from '../../plugin/src/download';
import * as log from '../../plugin/src/log';
import type { ModelEntry, ModelVariant } from '../../plugin/src/manifest';
import { MODEL_VARIANTS, resolveModel } from '../../plugin/src/manifest';

// The test runner reports over stdout, and output of our own can corrupt what it reads.
mock.method(log, 'line', () => undefined);
mock.method(log, 'warn', () => undefined);

const BODY = Buffer.alloc(200_000, 'pose');
const HALF = BODY.length / 2;

type Reply = (request: IncomingMessage, response: ServerResponse, count: number) => void;
const replies = new Map<string, Reply>();
const ranges = new Map<string, (string | undefined)[]>();

const server = createServer((request, response) => {
  const name = request.url?.slice(1) ?? '';
  const seen = ranges.get(name) ?? [];
  ranges.set(name, [...seen, request.headers.range]);
  (replies.get(name) ?? healthy)(request, response, seen.length + 1);
});

const healthy: Reply = (request, response) => {
  const start = Number(/^bytes=(\d+)-$/.exec(request.headers.range ?? '')?.[1] ?? 0);
  const headers = { 'content-length': BODY.length - start };
  if (start === 0) response.writeHead(200, headers);
  else {
    const range = `bytes ${start}-${BODY.length - 1}/${BODY.length}`;
    response.writeHead(206, { ...headers, 'content-range': range });
  }
  response.end(BODY.subarray(start));
};

const answer =
  (status: number): Reply =>
  (_, response) => {
    response.writeHead(status);
    response.end('no');
  };

const dropHalfWay: Reply = (_, response) => {
  response.writeHead(200, { 'content-length': BODY.length });
  response.write(BODY.subarray(0, HALF), () => setTimeout(() => response.destroy(), 50));
};

const caches: string[] = [];
function cache(variant: ModelVariant): { cacheDir: string; file: string; lock: string } {
  const cacheDir = mkdtempSync(join(tmpdir(), 'pose-cache-'));
  caches.push(cacheDir);
  const file = join(cacheDir, `pose_landmarker_${variant}.task`);
  return { cacheDir, file, lock: `${file}.lock` };
}

/** Tests run side by side, so each takes a variant of its own. */
function serve(variant: ModelVariant, reply: Reply): void {
  replies.set(variant, reply);
  ranges.set(variant, []);
}

before(async () => {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  const sha256 = createHash('sha256').update(BODY).digest('hex');
  for (const variant of MODEL_VARIANTS) {
    const entry: { -readonly [Key in keyof ModelEntry]: ModelEntry[Key] } = resolveModel(variant);
    Object.assign(entry, {
      url: `http://127.0.0.1:${port}/${variant}`,
      bytes: BODY.length,
      sha256,
    });
  }
});

after(() => {
  server.closeAllConnections();
  server.close();
  caches.forEach((dir) => rmSync(dir, { recursive: true, force: true }));
});

describe('a server in trouble', { concurrency: true }, () => {
  test('one 503 is retried', async () => {
    const { cacheDir, file } = cache('lite');
    serve('lite', (...call) => (call[2] === 1 ? answer(503) : healthy)(...call));
    assert.equal(await ensureModel('lite', { cacheDir }), file);
    assert.equal(ranges.get('lite')?.length, 2);
  });

  test('a dropped download resumes, and a 429 on the way keeps what it has', async () => {
    const { cacheDir, file } = cache('full');
    const script = [dropHalfWay, answer(429), healthy];
    serve('full', (...call) => (script[call[2] - 1] ?? healthy)(...call));
    assert.equal(await ensureModel('full', { cacheDir }), file);
    assert.deepEqual(ranges.get('full'), [undefined, `bytes=${HALF}-`, `bytes=${HALF}-`]);
    assert.deepEqual(readFileSync(file), BODY);
  });

  test('a 404 fails at once', async () => {
    const { cacheDir } = cache('heavy');
    serve('heavy', answer(404));
    await assert.rejects(ensureModel('heavy', { cacheDir }), /HTTP 404/);
    assert.equal(ranges.get('heavy')?.length, 1);
  });
});

test('a failure behind a proxy names the setting Node needs', async () => {
  const { cacheDir } = cache('lite');
  serve('lite', answer(404));
  const saved = { ...process.env };
  try {
    delete process.env['NODE_USE_ENV_PROXY'];
    process.env['HTTPS_PROXY'] = 'http://proxy.invalid:8080';
    await assert.rejects(ensureModel('lite', { cacheDir }), /NODE_USE_ENV_PROXY=1/);
    delete process.env['HTTPS_PROXY'];
    delete process.env['https_proxy'];
    await assert.rejects(
      ensureModel('lite', { cacheDir }),
      (error: Error) => !error.message.includes('PROXY'),
    );
  } finally {
    process.env = saved;
  }
});

test('a cache that cannot be written stops a download, not skipDownload', async () => {
  const { file } = cache('lite');
  writeFileSync(file, 'a file where the folder should be');
  const cacheDir = join(file, 'cache');
  assert.equal(await ensureModel('lite', { cacheDir, skipDownload: true }), null);
  await assert.rejects(ensureModel('lite', { cacheDir }), /--cache-dir/);
});

test('a lock is taken over only when its process is gone from this machine', async () => {
  const { cacheDir, file, lock } = cache('lite');
  let held = '';
  serve('lite', (...call) => {
    held ||= readFileSync(lock, 'utf8');
    healthy(...call);
  });
  await ensureModel('lite', { cacheDir });
  const scope = held.slice(held.indexOf('\n'));
  const gone = spawnSync(process.execPath, ['-e', '']).pid;

  for (const other of [`${process.pid}${scope}`, `${gone}\nanother-machine\n`, `${gone}\n`]) {
    rmSync(file);
    writeFileSync(lock, other);
    const waiting = ensureModel('lite', { cacheDir });
    await delay(400);
    assert.equal(existsSync(file), false, JSON.stringify(other));
    rmSync(lock);
    assert.equal(await waiting, file);
  }

  rmSync(file);
  writeFileSync(lock, `${gone}${scope}`);
  const started = Date.now();
  assert.equal(await ensureModel('lite', { cacheDir }), file);
  assert.ok(Date.now() - started < 5_000);
});
