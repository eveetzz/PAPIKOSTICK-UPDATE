import test from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/app.js";

/**
 * Uji lapisan HTTP yang tidak memerlukan kredensial Firebase.
 * Endpoint terlindungi diuji sampai batas middleware autentikasi saja.
 */
const withServer = async (run) => {
  const app = createApp();
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    await run(base);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
};

test("GET /api/v1/health mengembalikan status ok", async () => {
  await withServer(async (base) => {
    const response = await fetch(`${base}/api/v1/health`);
    assert.equal(response.status, 200);
    assert.ok(response.headers.get("x-request-id"));
    const body = await response.json();
    assert.deepEqual(body, { success: true, data: { status: "ok" } });
  });
});

test("endpoint terlindungi menolak permintaan tanpa token", async () => {
  await withServer(async (base) => {
    const response = await fetch(`${base}/api/v1/auth/me`);
    assert.equal(response.status, 401);
    const body = await response.json();
    assert.equal(body.success, false);
    assert.equal(body.error.code, "UNAUTHENTICATED");
    assert.equal(typeof body.error.requestId, "string");
  });
});

test("token palsu ditolak sebelum menyentuh Firestore", async () => {
  await withServer(async (base) => {
    const response = await fetch(`${base}/api/v1/candidates`, {
      headers: { Authorization: "Bearer token-palsu" },
    });
    assert.equal(response.status, 401);
    const body = await response.json();
    assert.equal(body.error.code, "UNAUTHENTICATED");
  });
});

test("rute tidak dikenal mengembalikan 404 dengan format galat seragam", async () => {
  await withServer(async (base) => {
    const response = await fetch(`${base}/api/v1/tidak-ada`);
    assert.equal(response.status, 404);
    const body = await response.json();
    assert.equal(body.success, false);
    assert.equal(body.error.code, "NOT_FOUND");
  });
});

test("X-Request-Id dari klien dipakai ulang", async () => {
  await withServer(async (base) => {
    const response = await fetch(`${base}/api/v1/health`, {
      headers: { "X-Request-Id": "uji-request-id" },
    });
    assert.equal(response.headers.get("x-request-id"), "uji-request-id");
  });
});

test("origin di luar daftar CORS ditolak", async () => {
  await withServer(async (base) => {
    const response = await fetch(`${base}/api/v1/health`, {
      headers: { Origin: "http://evil.example.com" },
    });
    assert.notEqual(response.status, 200);
  });
});
