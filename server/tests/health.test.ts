import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import { createApp, getHealthStatus } from "../src/app.js";

function invokeApp(app: ReturnType<typeof createApp>, method: string, url: string) {
  return new Promise<{ statusCode: number; body: Record<string, unknown> }>((resolve) => {
    const socket = new Socket();
    const req = new IncomingMessage(socket);
    req.method = method;
    req.url = url;
    req.headers = { host: "localhost" };

    const res = new ServerResponse(req);
    const chunks: Buffer[] = [];
    const origWrite = res.write.bind(res);
    const origEnd = res.end.bind(res);

    res.write = ((chunk: unknown, ...args: unknown[]) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      return (origWrite as (...a: unknown[]) => boolean)(chunk, ...args);
    }) as typeof res.write;

    res.end = ((chunk?: unknown, ...args: unknown[]) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      const result = (origEnd as (...a: unknown[]) => ServerResponse)(chunk, ...args);
      socket.destroy();
      resolve({
        statusCode: res.statusCode,
        body: JSON.parse(Buffer.concat(chunks).toString("utf8")) as Record<string, unknown>,
      });
      return result;
    }) as typeof res.end;

    app(req, res);
  });
}

describe("health service", () => {
  it("returns ok health status payload with database status", () => {
    const status = getHealthStatus();
    assert.equal(status.status, "ok");
    assert.equal(status.service, "shopsmart-api");
    assert.equal(status.phase, 10);
    assert.equal(status.catalogSource, "memory");
    assert.equal(status.cacheBackend, "lru-memory");
    assert.equal(typeof status.database.connected, "boolean");
    assert.equal(typeof status.database.mode, "string");
    assert.equal(typeof status.timestamp, "string");
  });

  it("handles GET /api/health via Express app", async () => {
    const app = createApp();
    const { statusCode, body } = await invokeApp(app, "GET", "/api/health");

    assert.equal(statusCode, 200);
    assert.equal(body.status, "ok");
    assert.equal(body.service, "shopsmart-api");
    assert.equal(body.phase, 10);
    assert.equal(body.catalogSource, "memory");
    assert.equal(body.cacheBackend, "lru-memory");
    assert.ok(typeof body.database === "object" && body.database !== null);
  });

  it("handles GET /api/db/status via Express app", async () => {
    const app = createApp();
    const { statusCode, body } = await invokeApp(app, "GET", "/api/db/status");

    assert.equal(statusCode, 200);
    assert.equal(typeof body.connected, "boolean");
    assert.equal(typeof body.readyState, "number");
  });
});
