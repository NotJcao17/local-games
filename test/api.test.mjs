import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { api } from "../server/api.mjs";
import { sqliteStore } from "../server/storage.mjs";

test("API de salas: creación, concurrencia, autorización, sincronización y reinicio", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../drizzle/0000_rooms.sql", import.meta.url), "utf8"));
  const store = sqliteStore(db);
  const request = (path, method = "GET", body, token) => api(new Request("http://localhost" + path, {
    method, body: body === undefined ? undefined : JSON.stringify(body),
    headers: token ? { authorization: "Bearer " + token } : {},
  }), store);
  assert.equal((await request("/api/health")).status, 200);
  const made = await request("/api/rooms", "POST", { game: "circle", name: "Ana" });
  assert.equal(made.status, 201);
  const owner = await made.json();
  const path = "/api/rooms/" + owner.state.code;
  const [guest1, guest2] = await Promise.all(["Beto", "Caro"].map(async name => (await request(path + "/join", "POST", { name })).json()));
  assert.equal((await request(path)).status, 403);
  const result = await request(path, "POST", { type: "start" }, guest1.token);
  assert.equal(result.status, 403);
  const started = await (await request(path, "POST", { type: "start" }, owner.token)).json();
  assert.equal(started.players.length, 3);
  assert.equal((await request(path + "?since=" + started.version, "GET", undefined, guest2.token)).status, 204);
  const viewer = await (await request(path, "GET", undefined, guest1.token)).json();
  assert.equal(viewer.match.id, started.match.id);
  assert.equal(viewer.match.secret, null);
  assert.equal((await request(path + "/join", "POST", { name: "Eva" })).status, 409);
  const reset = await (await request(path, "POST", { type: "reset", match: started.match.id }, owner.token)).json();
  assert.equal(reset.match, null);
  db.close();
});

test("la API hace cumplir el límite de bytes incluso sin Content-Length", async () => {
  const data = new TextEncoder().encode("x".repeat(20000));
  let reads = 0;
  let canceled = false;
  const body = new ReadableStream({
    pull(controller) { reads++; controller.enqueue(data); },
    cancel() { canceled = true; },
  });
  const response = await api(new Request("http://localhost/api/rooms/ABCDE/join", {
    method: "POST", body, duplex: "half",
  }), {}, { scheduleWrite() { assert.fail("El cuerpo rechazado no debe entrar a la cola de la sala."); } });
  assert.equal(response.status, 413);
  assert.ok(canceled);
  assert.ok(reads <= 4);
});
