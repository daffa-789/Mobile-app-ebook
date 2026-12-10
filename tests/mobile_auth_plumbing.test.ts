import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { register } from 'node:module';
import vm from 'node:vm';
import ts from 'typescript';

// Register ESM loader for react-native mocks
register('./helpers/rn_loader.ts', import.meta.url);

const ROOT_DIR = process.cwd();

test('Mobile Auth Plumbing & Invariants Suite', async (t) => {
  const clientPath = path.join(ROOT_DIR, 'mobile-app', 'src', 'api', 'client.ts');
  const authContextPath = path.join(ROOT_DIR, 'mobile-app', 'src', 'context', 'AuthContext.tsx');
  const verificationScreenPath = path.join(
    ROOT_DIR,
    'mobile-app',
    'src',
    'screens',
    'VerificationScreen.tsx',
  );
  const appJsonPath = path.join(ROOT_DIR, 'app.json');
  const serverRoutesPath = path.join(ROOT_DIR, 'server', 'routes', 'auth_routes.ts');

  await t.test('1. mobile-app/src/api/client.ts exports SESSION_FREE_ENDPOINTS', async () => {
    const { SESSION_FREE_ENDPOINTS, isSessionFreeEndpoint } = await import(
      `../mobile-app/src/api/client.ts?t=${Date.now()}`
    );

    assert.ok(Array.isArray(SESSION_FREE_ENDPOINTS), 'SESSION_FREE_ENDPOINTS must be an array');
    assert.ok(SESSION_FREE_ENDPOINTS.includes('/api/auth/login'), 'Must include /api/auth/login');
    assert.ok(
      SESSION_FREE_ENDPOINTS.includes('/api/auth/verify-registration'),
      'Must include verify-registration',
    );
    assert.ok(
      SESSION_FREE_ENDPOINTS.includes('/api/auth/google/mobile-start'),
      'Must include google/mobile-start',
    );
    assert.ok(SESSION_FREE_ENDPOINTS.includes('/api/auth/exchange'), 'Must include exchange');

    assert.strictEqual(isSessionFreeEndpoint('/api/auth/login'), true);
    assert.strictEqual(isSessionFreeEndpoint('/api/auth/verify-registration'), true);
    assert.strictEqual(isSessionFreeEndpoint('/api/auth/me'), false);
    assert.strictEqual(isSessionFreeEndpoint('/api/subscriptions/my'), false);
  });

  await t.test('2. mobile-app/src/api/client.ts getAuthHeaders', async () => {
    const { getAuthHeaders } =     await import(`../mobile-app/src/api/client.ts?t=${Date.now()}`);

    const headersWithToken = await getAuthHeaders('test-jwt-token');
    assert.strictEqual(headersWithToken.Authorization, 'Bearer test-jwt-token');
    assert.strictEqual(headersWithToken['Content-Type'], 'application/json');

    const headersWithout = await getAuthHeaders(null);
    assert.strictEqual(headersWithout.Authorization, undefined);
  });

  await t.test('3. app.json defines scheme "mobileappebook"', () => {
    const appConfig = JSON.parse(fs.readFileSync(appJsonPath, 'utf8'));
    assert.strictEqual(
      appConfig.expo?.scheme,
      'mobileappebook',
      'app.json expo.scheme must be mobileappebook',
    );
  });

  await t.test('4. server/routes/auth_routes.js defines /google/mobile-start', () => {
    const routesContent = fs.readFileSync(serverRoutesPath, 'utf8');
    assert.ok(
      routesContent.includes('/google/mobile-start'),
      'server auth_routes must register /google/mobile-start',
    );
  });

  await t.test('5. VerificationScreen.tsx exists and exports VerificationScreen', () => {
    assert.ok(fs.existsSync(verificationScreenPath), 'VerificationScreen.tsx must exist on disk');
    const content = fs.readFileSync(verificationScreenPath, 'utf8');
    assert.ok(
      content.includes('export const VerificationScreen'),
      'Must export VerificationScreen',
    );
  });

  await t.test('Google menukar kode sekali pakai dan tidak menggantung di browser', async () => {
    const source = fs.readFileSync(authContextPath, 'utf8');
    const start = source.indexOf('const startGoogleMobile =');
    const end = source.indexOf('const exchangeGoogleCode =', start);
    assert.ok(start >= 0 && end > start);
    const appConfig = JSON.parse(fs.readFileSync(appJsonPath, 'utf8'));
    const redirectUrl = `${appConfig.expo.scheme}://auth/`;
    const googleUrl = 'https://accounts.google.com/o/oauth2/v2/auth';
    const scenarios = [
      {
        browserResult: { type: 'success', url: `${redirectUrl}success?code=test-code` },
        exchange: { success: true, user: { id: 'u1' } },
        success: true,
        error: undefined,
        exchangedCodes: ['test-code'],
        user: { id: 'u1' },
      },
      {
        browserResult: { type: 'cancel' },
        exchange: null,
        success: false,
        error: 'Login Google dibatalkan.',
        exchangedCodes: [],
        cancelled: true,
      },
      {
        /* AppState kembali aktif tanpa deep link: bukan kegagalan yang boleh
         * menampilkan galat "dibatalkan" secara menyesatkan. */
        browserResult: { type: 'dismiss' },
        exchange: null,
        success: false,
        error: 'Login Google dibatalkan.',
        exchangedCodes: [],
        cancelled: true,
      },
      {
        browserResult: { type: 'success', url: `${redirectUrl}failure?message=Akses%20ditolak` },
        exchange: null,
        success: false,
        error: 'Akses ditolak',
        exchangedCodes: [],
      },
      {
        /* Custom Tab tidak pernah ditutup (batasan Android): timeout wajib
         * melepaskan UI, tanpa galat karena deep link bisa saja sudah masuk. */
        browserResult: new Promise(() => {}),
        fakeTimeout: true,
        exchange: null,
        success: false,
        error: undefined,
        exchangedCodes: [],
        cancelled: true,
        timedOut: true,
      },
    ];

    for (const scenario of scenarios) {
      const calls: unknown[][] = [];
      const exchangedCodes: string[] = [];
      const context = {
        Linking: {},
        setTimeout: (fn: () => void, ms: number) => {
          if (scenario.fakeTimeout) {
            assert.ok(ms > 0, 'timeout sesi Google harus berbatas waktu');
            fn();
            return 1;
          }
          return setTimeout(fn, ms);
        },
        clearTimeout: (id: ReturnType<typeof setTimeout>) => {
          if (!scenario.fakeTimeout) clearTimeout(id);
        },
        apiRequest: async (url: string, options: { method: string }) => {
          assert.equal(url, '/api/auth/google/mobile-start');
          assert.equal(options.method, 'POST');
          return { url: googleUrl };
        },
        WebBrowser: {
          openAuthSessionAsync: async (...args: string[]) => {
            calls.push(args);
            return scenario.browserResult;
          },
        },
        /* Ref & helper yang dipakai `startGoogleMobile` setelah hardening.
         * Konteks VM sengaja tetap eksplisit supaya tes mengunci dependensi
         * fungsi ini terhadap modul lain. */
        browserSessionRef: { current: null },
        safeDecodeUriComponent: (value: string, fallback = '') => {
          try {
            return decodeURIComponent(String(value));
          } catch {
            return String(value) || fallback;
          }
        },
        exchangeGoogleCode: async (code: string) => {
          exchangedCodes.push(code);
          return scenario.exchange;
        },
      };
      const executable = ts.transpile(source.slice(start, end), {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.CommonJS,
      });
      const result = await vm.runInNewContext(
        `${executable} startGoogleMobile()`,
        context,
      );
      assert.deepEqual(calls, [[googleUrl, redirectUrl]]);
      assert.deepEqual(exchangedCodes, scenario.exchangedCodes);
      assert.equal(result.success, scenario.success);
      assert.equal(result.error, scenario.error);
      if (scenario.cancelled) assert.equal(result.cancelled, true);
      if (scenario.timedOut) assert.equal(result.timedOut, true);
      if (scenario.user) assert.deepEqual(result.user, scenario.user);
    }
  });

  await t.test('exchangeGoogleCode stabil dan menolak penukaran kode ganda', () => {
    const src = fs.readFileSync(authContextPath, 'utf8');
    assert.ok(src.includes('handledGoogleCodesRef'), 'dedup kode sekali pakai tersedia');
    assert.ok(
      src.includes('const exchangeGoogleCode = useCallback('),
      'identitas fungsi distabilkan untuk effect deep-link App.js',
    );
    assert.ok(src.includes('alreadyHandled'), 'kode yang sama tidak ditukar dua kali');
  });

  await t.test('Versi yang ditampilkan sama dengan versi APK', async () => {
    const appConfig = JSON.parse(fs.readFileSync(appJsonPath, 'utf8'));
    const { APP_VERSION } = await import('../mobile-app/src/config/constants.ts');
    assert.equal(APP_VERSION, appConfig.expo.version);
  });

  await t.test('6. AuthContext.tsx implements OTP and Google session methods', () => {
    const authContent = fs.readFileSync(authContextPath, 'utf8');
    assert.ok(
      authContent.includes('verifyRegistration'),
      'AuthContext must implement verifyRegistration',
    );
    assert.ok(
      authContent.includes('resendVerification'),
      'AuthContext must implement resendVerification',
    );
    assert.ok(
      authContent.includes('requestPasswordReset'),
      'AuthContext must implement requestPasswordReset',
    );
    assert.ok(authContent.includes('resetPassword'), 'AuthContext must implement resetPassword');
    assert.ok(
      authContent.includes('startGoogleMobile'),
      'AuthContext must implement startGoogleMobile',
    );
    assert.ok(
      authContent.includes('exchangeGoogleCode'),
      'AuthContext must implement exchangeGoogleCode',
    );
    assert.ok(authContent.includes('refreshSession'), 'AuthContext must implement refreshSession');
    assert.ok(
      authContent.includes('setUnauthorizedHandler'),
      'AuthContext must register setUnauthorizedHandler',
    );
  });
});
