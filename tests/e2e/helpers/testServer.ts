/**
 * @file tests/e2e/helpers/testServer.ts
 * @description Ephemeral in-memory test server manager for E2E tests.
 * Launches the unified Express API app on OS-assigned port 0, provides
 * typed request abstractions and authentic tokens for Admin, Pro, and Regular roles.
 */

import http from 'http';
import { seedE2eDatabase } from '../fixtures/seedE2eDatabase.ts';

type TestRequestOptions = Omit<RequestInit, 'body'> & {
  token?: string;
  body?: RequestInit['body'] | Record<string, unknown> | Uint8Array<ArrayBufferLike>;
};

type TestResponse = {
  status: number;
  headers: Headers;
  data: any;
  ok: boolean;
};

process.env.E2E_TEST_MODE = '1';
/* `NODE_ENV` bertipe readonly di @types/node; server hanya membaca nilainya,
 * jadi ditulis lewat cast sempit alih-alih mematikan pemeriksaan tipe. */
(process.env as Record<string, string | undefined>).NODE_ENV = 'test';

await import('../../../server/env.ts');
const [{ createApiApp }, { createSessionToken }, { supabaseServer }] = await Promise.all([
  import('../../../server/app.ts'),
  import('../../../server/auth.ts'),
  import('../../../server/db.ts'),
]);

export const KNOWN_USERS = {
  admin: {
    id: 'e2e-admin-000000000000000000000000000001',
    email: 'e2e-admin@wahidiyah.test',
    name: 'E2E Admin',
    role: 'admin',
    isPro: false,
  },
  pro: {
    id: 'e2e-pro-000000000000000000000000000001',
    email: 'e2e-pro@wahidiyah.test',
    name: 'E2E Pro Reader',
    role: 'user',
    isPro: true,
  },
  regular: {
    id: 'e2e-user-000000000000000000000000000001',
    email: 'e2e-user@wahidiyah.test',
    name: 'E2E Regular Reader',
    role: 'user',
    isPro: false,
  },
};

/**
 * Boots the Express API application on an ephemeral port (port 0).
 * @returns {Promise<{ server: http.Server, baseUrl: string, port: number, close: Function, request: Function }>}
 */
export async function startTestServer() {
  await seedE2eDatabase(supabaseServer, KNOWN_USERS);

  const app = createApiApp();
  const server = http.createServer(app);

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });

  const address = server.address();
  const port = address && typeof address === 'object' ? address.port : 0;
  const baseUrl = `http://127.0.0.1:${port}`;

  /**
   * Helper to execute HTTP requests against the test server.
   * @param {string} endpoint - API path, e.g. '/api/books'
   * @param {RequestInit & { token?: string }} [options]
   */
  async function request(
    endpoint: string,
    options: TestRequestOptions = {},
  ): Promise<TestResponse> {
    const { token, headers = {}, body, ...rest } = options;
    const reqHeaders: Record<string, string> = Object.fromEntries(new Headers(headers).entries());

    if (token) {
      reqHeaders['Authorization'] = `Bearer ${token}`;
    }

    let reqBody: BodyInit | null | undefined;
    if (body instanceof Uint8Array) {
      const bytes = Uint8Array.from(body);
      reqBody = new Blob([bytes.buffer as ArrayBuffer]);
    } else if (body instanceof FormData) {
      reqBody = body;
    } else if (body !== null && typeof body === 'object') {
      reqHeaders['Content-Type'] = reqHeaders['Content-Type'] || 'application/json';
      reqBody = JSON.stringify(body);
    } else if (body === undefined) {
      reqBody = undefined;
    } else if (body === null) {
      reqBody = null;
    } else if (typeof body === 'string') {
      reqBody = body;
    } else {
      throw new TypeError('Test request body must be a supported fetch body or JSON value');
    }

    const res = await fetch(`${baseUrl}${endpoint}`, {
      redirect: options.redirect || 'manual',
      ...rest,
      headers: reqHeaders,
      body: reqBody,
    });

    let data: any = null;
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      try {
        data = await res.json();
      } catch {
        data = null;
      }
    } else {
      data = await res.text();
    }

    return {
      status: res.status,
      headers: res.headers,
      data,
      ok: res.ok,
    };
  }

  const close = () =>
    new Promise<void>((resolve) => {
      server.close(() => resolve());
    });

  return { server, baseUrl, port, close, request };
}

/**
 * Returns signed JWT tokens for testing different access levels.
 */
export function getTestTokens() {
  return {
    adminToken: createSessionToken(KNOWN_USERS.admin),
    proToken: createSessionToken(KNOWN_USERS.pro),
    regularToken: createSessionToken(KNOWN_USERS.regular),
    invalidToken: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.invalidPayload.invalidSignature',
  };
}
