/**
 * @file tests/m2_challenger_mobile_timeout.test.ts
 * @description Adversarial empirical stress test for mobile-app/src/api/client.ts:
 *  - AbortController timeout on delayed server response
 *  - EXPO_PUBLIC_API_TIMEOUT_MS env variable propagation
 *  - Fast request success and timer cleanup
 *  - Non-JSON / 500 error envelope resilience
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { register } from 'node:module';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

type ApiError = Error & {
  timeout?: boolean;
  network?: boolean;
  status?: number;
  data?: unknown;
};

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

type AdversarialServer = {
  port: number;
  baseUrl: string;
  close: () => Promise<void>;
};

// Register our ESM loader to intercept react-native & storage imports
register('./helpers/rn_loader.ts', import.meta.url);

// Helper to create an adversarial mock HTTP server
function createAdversarialServer() {
  let port = 0;

  const app = http.createServer((req, res) => {
    const url = new URL(req.url || '/', `http://localhost:${port}`);

    if (url.pathname === '/api/fast') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          success: true,
          message: 'Fast OK',
          data: { id: 101, title: 'Kitab Terjemah' },
        }),
      );
      return;
    }

    if (url.pathname === '/api/slow') {
      // Intentionally hold connection open for 1500ms
      const timer = setTimeout(() => {
        if (!res.writableEnded) {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: true, message: 'Slow OK' }));
        }
      }, 1500);
      req.on('close', () => clearTimeout(timer));
      return;
    }

    if (url.pathname === '/api/hang') {
      // Hang indefinitely until client aborts
      return;
    }

    if (url.pathname === '/api/error-400') {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: false, message: 'Parameter tidak valid' }));
      return;
    }

    if (url.pathname === '/api/error-500-html') {
      res.writeHead(500, { 'Content-Type': 'text/html' });
      res.end('<html><body>Internal Server Error Crash</body></html>');
      return;
    }

    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: false, message: 'Endpoint not found' }));
  });

  return new Promise<AdversarialServer>((resolve) => {
    app.listen(0, '127.0.0.1', () => {
      const address = app.address();
      if (!address || typeof address === 'string') {
        throw new Error('Adversarial server did not bind to a TCP port');
      }
      port = address.port;
      resolve({
        port,
        baseUrl: `http://127.0.0.1:${port}/api`,
        close: () =>
          new Promise<void>((resolve) => {
            app.close(() => resolve());
          }),
      });
    });
  });
}

// Start adversarial server before loading client.js so EXPO_PUBLIC_API_URL can be set
const srv = await createAdversarialServer();
process.env.EXPO_PUBLIC_API_URL = srv.baseUrl;
const client = await import('../mobile-app/src/api/client.ts');

test('Mobile API Client Timeout & Resilience Suite', async (t) => {
  t.after(async () => {
    await srv.close();
  });

  await t.test('1. Normal fast request succeeds and parses envelope cleanly', async () => {
    const startTime = Date.now();
    const result = await client.apiRequest('/fast', {
      timeoutMs: 1000,
    });
    const duration = Date.now() - startTime;

    assert.ok(result, 'Must return response payload');
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.data.id, 101);
    assert.ok(duration < 500, `Fast request took ${duration}ms, expected < 500ms`);
  });

  await t.test(
    '2. Server delay beyond timeoutMs cleanly triggers AbortController and throws timeout error',
    async () => {
      const timeoutMs = 80;
      const startTime = Date.now();
      let caughtErr: ApiError | null = null;

      try {
        await client.apiRequest('/slow', {
          timeoutMs,
        });
      } catch (err) {
        if (err instanceof Error) caughtErr = err as ApiError;
      }
      const duration = Date.now() - startTime;

      if (!caughtErr) throw new Error('Must throw error when request exceeds timeoutMs');
      assert.strictEqual(caughtErr.timeout, true, 'Error must set .timeout = true');
      assert.strictEqual(caughtErr.network, true, 'Error must set .network = true');
      assert.ok(
        caughtErr.message.includes(`Request timeout setelah ${timeoutMs}ms`),
        `Error message must indicate timeout duration, got: "${caughtErr.message}"`,
      );
      /* Batas atas diambil dari perilaku server (merespons pada 1500ms), bukan
       * angka absolut yang bergantung beban mesin: bila abort tidak bekerja,
       * permintaan akan selesai di ~1500ms, bukan di bawah 1200ms. Batas bawah
       * menjaga agar timer tidak menyala terlalu dini. */
      assert.ok(
        duration >= timeoutMs * 0.75,
        `Abort terlalu dini: ${duration}ms untuk timeout ${timeoutMs}ms`,
      );
      assert.ok(
        duration < 1200,
        `Abort tidak efektif: ${duration}ms, seharusnya jauh di bawah 1500ms`,
      );
    },
  );

  await t.test(
    '3. Hanging server connection terminates quickly via timeout instead of blocking',
    async () => {
      const timeoutMs = 100;
      const startTime = Date.now();
      let caughtErr: ApiError | null = null;

      try {
        await client.apiRequest('/hang', {
          timeoutMs,
        });
      } catch (err) {
        if (err instanceof Error) caughtErr = err as ApiError;
      }
      const duration = Date.now() - startTime;

      if (!caughtErr) throw new Error('Hanging request must be terminated');
      assert.strictEqual(caughtErr.timeout, true);
      assert.strictEqual(caughtErr.network, true);
      /* Server tidak pernah membalas, jadi batas atas membuktikan koneksi
       * benar-benar diputus; angkanya longgar agar tidak gagal di mesin lambat. */
      assert.ok(
        duration >= timeoutMs * 0.75,
        `Abort terlalu dini: ${duration}ms untuk timeout ${timeoutMs}ms`,
      );
      assert.ok(
        duration < 2000,
        `Koneksi menggantung tidak diputus: ${duration}ms`,
      );
    },
  );

  await t.test(
    '4. Non-JSON 500 error response handled safely without JSON parse crash',
    async () => {
      let caughtErr: ApiError | null = null;
      try {
        await client.apiRequest('/error-500-html', {
          timeoutMs: 1000,
        });
      } catch (err) {
        if (err instanceof Error) caughtErr = err as ApiError;
      }

      if (!caughtErr) throw new Error('Must throw error on 500 HTTP status');
      assert.strictEqual(caughtErr.status, 500);
      assert.strictEqual(caughtErr.message, 'Request gagal (500)');
      assert.deepStrictEqual(caughtErr.data, {}, 'Non-JSON body safely caught to empty object');
    },
  );

  await t.test('5. Standard 400 error message parsed from JSON payload', async () => {
    let caughtErr: ApiError | null = null;
    try {
      await client.apiRequest('/error-400', {
        timeoutMs: 1000,
      });
    } catch (err) {
      if (err instanceof Error) caughtErr = err as ApiError;
    }

    if (!caughtErr) throw new Error('Must throw error on 400 HTTP status');
    assert.strictEqual(caughtErr.status, 400);
    assert.strictEqual(caughtErr.message, 'Parameter tidak valid');
  });
});

test('Mobile API Client Environment Variable Threshold Test in Subprocess', async (t) => {
  const subSrv = await createAdversarialServer();

  t.after(async () => {
    await subSrv.close();
  });

  await t.test(
    'EXPO_PUBLIC_API_TIMEOUT_MS env variable properly sets default timeout threshold',
    async () => {
      // Run an isolated node process with EXPO_PUBLIC_API_TIMEOUT_MS=120
      const scriptCode = `
      import { register } from 'node:module';
      register('./tests/helpers/rn_loader.ts', import.meta.url);
      const client = await import('./mobile-app/src/api/client.ts');

      const start = Date.now();
      try {
        // Do not pass timeoutMs in options — rely on environment threshold
        await client.apiRequest('/slow');
        console.log(JSON.stringify({ success: true }));
      } catch (err) {
        const elapsed = Date.now() - start;
        console.log(JSON.stringify({
          success: false,
          timeout: err.timeout,
          network: err.network,
          message: err.message,
          elapsed,
          configuredTimeout: client.API_TIMEOUT_MS,
        }));
      }
    `;

      const child = spawn(process.execPath, ['--input-type=module', '-e', scriptCode], {
        cwd: ROOT_DIR,
        env: {
          ...process.env,
          EXPO_PUBLIC_API_TIMEOUT_MS: '120',
          EXPO_PUBLIC_API_URL: subSrv.baseUrl,
        },
      });

      let stdout = '';
      let stderr = '';
      child.stdout.on('data', (d) => {
        stdout += d.toString();
      });
      child.stderr.on('data', (d) => {
        stderr += d.toString();
      });

      const exitCode = await new Promise<number | null>((resolve) =>
        child.on('close', resolve),
      );
      assert.strictEqual(exitCode, 0, `Subprocess failed with stderr: ${stderr}`);

      const outputLine = stdout.trim().split('\n').pop();
      if (!outputLine) throw new Error(`Subprocess returned no JSON output. ${stderr}`);
      const result = JSON.parse(outputLine) as {
        success: boolean;
        timeout?: boolean;
        network?: boolean;
        message: string;
        elapsed: number;
        configuredTimeout: number;
      };
      assert.strictEqual(result.success, false, 'Should fail due to timeout');
      assert.strictEqual(result.timeout, true, 'Error must have timeout=true');
      assert.strictEqual(result.network, true, 'Error must have network=true');
      assert.strictEqual(result.configuredTimeout, 120, 'Configured API_TIMEOUT_MS must equal 120');
      assert.ok(
        result.message.includes('120ms'),
        `Error message should state 120ms, got: "${result.message}"`,
      );
      assert.ok(
        result.elapsed >= 100 && result.elapsed <= 800,
        `Request elapsed in ${result.elapsed}ms, expected ~120ms`,
      );
    },
  );
});
