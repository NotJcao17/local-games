const get = "SELECT state, expires FROM rooms WHERE code = ?";
const create = "INSERT INTO rooms (code, version, state, expires) VALUES (?, ?, ?, ?) ON CONFLICT(code) DO NOTHING";
const update = "UPDATE rooms SET version = ?, state = ?, expires = ? WHERE code = ? AND version = ?";
const prune = "DELETE FROM rooms WHERE code IN (SELECT code FROM rooms WHERE expires <= ? LIMIT 100)";

const unpack = row => row ? { room: JSON.parse(row.state), expires: row.expires } : null;
const insertValues = (room, expires) => [room.code, room.version, JSON.stringify(room), expires];
const updateValues = (room, previous, expires) => [room.version, JSON.stringify(room), expires, room.code, previous];

export function d1Store(db) {
  return {
    ping: () => db.prepare("SELECT code FROM rooms LIMIT 1").first(),
    async get(code) { return unpack(await db.prepare(get).bind(code).first()); },
    async create(room, expires) { return (await db.prepare(create).bind(...insertValues(room, expires)).run()).meta.changes > 0; },
    async update(room, previous, expires) { return (await db.prepare(update).bind(...updateValues(room, previous, expires)).run()).meta.changes > 0; },
    prune: time => db.prepare(prune).bind(time).run(),
  };
}

export function sqliteStore(db) {
  const read = db.prepare(get);
  const add = db.prepare(create);
  const write = db.prepare(update);
  const purge = db.prepare(prune);
  return {
    ping: () => db.prepare("SELECT code FROM rooms LIMIT 1").get(),
    get: code => unpack(read.get(code)),
    create: (room, expires) => add.run(...insertValues(room, expires)).changes > 0,
    update: (room, previous, expires) => write.run(...updateValues(room, previous, expires)).changes > 0,
    prune: time => purge.run(time),
  };
}
