import { test } from "node:test";
import assert from "node:assert/strict";
import { activeActor, changeRoom, createRoom, projectRoom, joinRoom, getPlayer } from "../src/engine/room.mjs";
import { trackCatalog, musicMatch } from "../src/engine/music.mjs";
import { roles } from "../src/data/roles.mjs";
import { categories, words } from "../src/data/words.mjs";

const names = ["Ana", "Beto", "Caro", "Dani", "Eva", "Fer", "Gus"];
let tick = 10_000;
function play(room, action, actor = room.host) {
  return changeRoom(room, actor, { match: room.match?.id, step: room.match?.step, ...action }, tick++);
}
function local(game, amount) {
  return names.slice(0, amount).reduce((r, name) => play(r, { type: "add", name }), createRoom(game));
}
function online(game, amount) {
  return names.slice(1, amount).reduce((r, name) => joinRoom(r, name).room, createRoom(game, "room", "ABCDE", names[0]));
}
function reveal(r) {
  while (r.match.stage.endsWith("reveal")) r = play(r, { type: "ack" });
  return r;
}

test("El Impostor local pasa las tarjetas y registra el señalamiento y el intento oral", () => {
  let r = local("impostor", 4);
  r = play(r, { type: "start", values: { categories: [], custom: "chamoy|dulce\nmole|plato", rounds: 2, lastGuess: true } });
  const firstWord = r.match.word.word;
  const imp = r.match.impostors[0];
  const r0 = projectRoom(r);
  const seen = new Set();
  while (r.match.stage === "i-reveal") {
    const v = projectRoom(r);
    assert.ok(v.match.card);
    seen.add(v.match.handoff);
    if (v.match.handoff === imp) { assert.equal(v.match.card.word, null); assert.equal(v.match.card.isImpostor, true); }
    else assert.equal(v.match.card.word, firstWord);
    assert.equal(v.match.answer, null);
    r = play(r, { type: "ack" });
  }
  assert.equal(seen.size, 4);
  assert.notEqual(r.match.step, r0.match.step);
  r = play(r, { type: "advance" });
  const other = r.match.people.find(id => id !== imp);
  const outside = r.match.people.find(id => id !== imp && id !== other);
  assert.equal(projectRoom(r).match.handoff, null);
  assert.equal(projectRoom(r).match.pending, 0);
  assert.throws(() => play(r, { type: "vote", target: imp }), /señalamiento/);
  r = play(r, { type: "record-vote", leaders: [imp, other] });
  assert.equal(r.match.runoff, true);
  assert.deepEqual(projectRoom(r).match.suspects, [imp, other]);
  assert.throws(() => play(r, { type: "record-vote", leaders: [outside] }), /señalamientos/);
  r = play(r, { type: "record-vote", leaders: [imp] });
  assert.equal(r.match.stage, "i-guess");
  assert.equal(projectRoom(r).match.handoff, null);
  assert.equal(projectRoom(r).match.verificationWord, firstWord);
  assert.throws(() => play(r, { type: "record-guess", winner: other }), /acertó/);
  r = play(r, { type: "record-guess", winner: imp });
  assert.equal(r.match.result.winner, "impostors");
  assert.equal(r.match.scores[imp], 1);
  r = play(r, { type: "advance" });
  assert.notEqual(r.match.word.word, firstWord);
});

test("las vistas de sala descartan votos ajenos, tokens y secretos", () => {
  let r = online("impostor", 4);
  const [owner, guest] = r.players;
  r = play(r, { type: "contribute", value: "secreto para probar|categoría" }, guest.id);
  r = play(r, { type: "start", values: { categories: [], custom: "pan|alimento", rounds: 1, hint: "none" } });
  for (const p of r.players) {
    assert.equal(getPlayer(r, p.token).id, p.id);
    const view = projectRoom(r, p.id);
    const outsider = p.id !== owner.id;
    assert.equal(view.match.impostors, null);
    assert.equal(view.match.answer, null);
    assert.ok(!JSON.stringify(view).includes(p.token));
    if (outsider) assert.ok(!Object.hasOwn(view.settings, "custom"));
    if (view.match.card.isImpostor) assert.equal(view.match.card.hint, null);
    assert.throws(() => play(r, { type: "advance" }, p.id));
  }
  assert.throws(() => changeRoom(r, guest.id, { type: "ack", match: r.match.id, step: r.match.step + 1 }), /ronda avanzó/);
  assert.throws(() => joinRoom(r, "Mar"), /ya empezó/);
  for (const p of r.players) r = play(r, { type: "ack" }, p.id);
  r = play(r, { type: "advance" });
  const imp = r.match.impostors[0];
  assert.throws(() => play(r, { type: "record-vote", leaders: [imp] }), /Elige a otra persona/);
  for (const p of r.players) r = play(r, { type: "vote", target: p.id === imp ? "-" : imp }, p.id);
  assert.equal(r.match.stage, "i-guess");
  assert.equal(projectRoom(r, owner.id).match.verificationWord, null);
  r = play(r, { type: "guess", value: r.match.word.word }, imp);
  assert.equal(r.match.result.winner, "impostors");
});

test("Luna de Lobos permite investigar una vez y conserva la privacidad", () => {
  let r = reveal(play(local("wolf", 5), { type: "start" }));
  const seer = Object.keys(r.match.roles).find(id => r.match.roles[id] === "seer");
  const wolf = Object.keys(r.match.roles).find(id => r.match.roles[id] === "wolf");
  r = play(r, { type: "advance" });
  while (activeActor(r) !== seer) r = play(r, { type: "night", target: "-" });
  const v = projectRoom(r);
  assert.equal(v.match.card.role.id, "seer");
  r = play(r, { type: "inspect", target: wolf });
  assert.match(projectRoom(r).match.nightFinding, /parece lobo/);
  assert.throws(() => play(r, { type: "inspect", target: wolf }), /una investigación/);
  while (r.match.stage === "w-night") r = play(r, { type: "night", target: "-" });
  assert.equal(r.match.alive.length, 5);
  assert.equal(projectRoom(r).match.roster, null);
  r = play(r, { type: "advance" });
  while (r.match.stage === "w-vote") r = play(r, { type: "vote", target: activeActor(r) === wolf ? "-" : wolf });
  assert.equal(projectRoom(r).match.winner, "La aldea gana");
});

test("Luna de Lobos moderado excluye al narrador en sala y protege el reparto", () => {
  let r = online("wolf", 6);
  r = play(r, { type: "start", values: { moderator: true, roles: ["vampire", "mason", "mason", "witch"] } });
  assert.equal(r.match.people.length, 5);
  assert.equal(Object.values(r.match.roles).filter(id => id === "mason").length, 2);
  assert.ok(!Object.hasOwn(r.match.roles, r.host));
  for (const p of r.players.slice(1)) r = play(r, { type: "ack" }, p.id);
  r = play(r, { type: "advance" });
  assert.ok(projectRoom(r, r.host).match.roster);
  assert.equal(projectRoom(r, r.players[1].id).match.roster, null);
  r = play(r, { type: "notes", value: "Hay una poción" });
  assert.equal(projectRoom(r, r.host).match.notes, "Hay una poción");
  r = play(r, { type: "moderate", targets: [r.players[1].id] });
  assert.equal(r.match.alive.length, 4);
});

test("Círculo oculta la posición, conserva la vuelta circular y permite cerrar con el reloj", () => {
  let r = online("circle", 3);
  r = play(r, { type: "start", values: { seeds: "Pan, Luna, Montaña", lives: 2, goal: 3, seconds: 30 } });
  const giver = r.match.giver;
  r = play(r, { type: "ack" }, giver);
  const secret = projectRoom(r, giver).match.secret;
  const others = r.match.people.filter(id => id !== giver);
  assert.ok(secret.number >= 1 && secret.number <= 99);
  assert.equal(projectRoom(r, others[0]).match.secret, null);
  assert.throws(() => play(r, { type: "clue", value: "dos pistas" }, giver), /una sola palabra/);
  r = play(r, { type: "clue", value: "cumbre" }, giver);
  const right = r.match.ring.findIndex(w => w.word === secret.left);
  for (const p of others) r = play(r, { type: "place", gap: right }, p);
  assert.equal(r.match.count, 1);
  assert.ok(r.match.ring.some(w => w.word === "cumbre"));
  r = play(r, { type: "advance" });
  assert.notEqual(r.match.giver, giver);
  r = play(r, { type: "ack" }, r.match.giver);
  assert.throws(() => play(r, { type: "close" }), /queda tiempo/);
  r = changeRoom(r, r.host, { type: "close", step: r.match.step, match: r.match.id }, r.match.deadline + 1);
  assert.equal(r.match.lives, 1);
});

test("Pista Oculta en sala suma por separado y acepta ajustes sin repetir canción", () => {
  let r = online("music", 2);
  r = play(r, { type: "start", values: { musicMode: "choice", rounds: 3, playlist: "mix" } });
  const track = r.match.track;
  const [, title, artist] = trackCatalog.get(track);
  r = play(r, { type: "advance" });
  const [first, second] = r.match.people;
  const keyTitle = r.match.choices.titles.find(t => musicMatch(t, title));
  assert.ok(keyTitle);
  const keyArtist = r.match.choices.artists.find(t => musicMatch(t, artist));
  assert.ok(keyArtist);
  assert.equal(projectRoom(r, r.host).match.djTrack, null);
  assert.throws(() => play(r, { type: "award-track", player: first }), /Envía tu respuesta/);
  r = play(r, { type: "song", title: keyTitle, artist: keyArtist }, first);
  r = play(r, { type: "song", title: "", artist: "" }, second);
  assert.equal(r.match.scores[first], 2);
  assert.equal(r.match.scores[second], 0);
  r = play(r, { type: "adjust", player: second, field: "artist" });
  assert.equal(r.match.scores[second], 1);
  r = play(r, { type: "advance" });
  assert.notEqual(r.match.track, track);
  assert.ok(musicMatch("Beyonce", "Beyoncé"));
  assert.ok(musicMatch("La Camisa Negra", "La Camisa Negra (Remastered)"));
});

test("Pista Oculta local permite al DJ cambiar el fragmento y adjudicar un solo punto", () => {
  let r = play(local("music", 2), { type: "start", values: { oralAnswer: "title" } });
  const [first, second] = r.match.people;
  const original = r.match.track;
  const view = projectRoom(r).match;
  assert.equal(view.stage, "m-answer");
  assert.equal(view.handoff, null);
  assert.equal(view.pending, 0);
  assert.equal(view.choices, null);
  assert.equal(view.djTrack.title, trackCatalog.get(original)[1]);
  assert.throws(() => play(r, { type: "song", title: view.djTrack.title, artist: "" }), /El DJ registra/);
  r = play(r, { type: "skip-track" });
  assert.equal(r.match.round, 1);
  assert.notEqual(r.match.track, original);
  r = play(r, { type: "award-track", player: first });
  assert.equal(r.match.stage, "m-result");
  assert.equal(r.match.scores[first], 1);
  r = play(r, { type: "award-track", player: first });
  assert.equal(r.match.scores[first], 1);
  r = play(r, { type: "award-track", player: second });
  assert.deepEqual([r.match.scores[first], r.match.scores[second]], [0, 1]);
  r = play(r, { type: "advance" });
  assert.equal(r.match.round, 2);
  r = play(r, { type: "award-track", player: null });
  assert.deepEqual([r.match.scores[first], r.match.scores[second]], [0, 1]);
  assert.equal(r.match.result.awardedTo, null);
});

test("los catálogos contienen variedad y fichas originales identificadas", () => {
  assert.ok(Object.keys(categories).length >= 10 && words.length >= 400);
  assert.ok(trackCatalog.size >= 200);
  assert.ok(Object.keys(roles).length >= 35);
});
