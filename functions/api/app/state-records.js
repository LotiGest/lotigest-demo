// Keep the numeric slots and 32 KiB fragments used by existing databases.
const orderKey = name => '$order:' + name;
const fragmentSize = 32768;

function appendValue(rows, name, slot, value) {
  const raw = JSON.stringify(value);
  for (let start = 0; start < raw.length; start += fragmentSize) {
    rows.push({key: JSON.stringify([name, slot, start / fragmentSize]), payload: raw.slice(start, start + fragmentSize)});
  }
}

function bySlot(rows) {
  const collections = new Map();
  for (const {key, payload} of rows) {
    if (key === '$shape') continue;
    const [name, slot, part] = JSON.parse(key);
    if (!collections.has(name)) collections.set(name, new Map());
    const slots = collections.get(name);
    if (!slots.has(slot)) slots.set(slot, []);
    slots.get(slot)[part] = payload;
  }
  return collections;
}

function valueAt(slots, slot) {
  return JSON.parse(slots.get(slot).join(''));
}

function idsOf(values) {
  const ids = values.map(value => value?.id);
  return ids.every(id => typeof id === 'string' && id.length) && new Set(ids).size === ids.length ? ids : null;
}

// Reuse the slot for each surviving ID. New rows and survivors outside the
// shortened array fill vacant slots; the separate map records display order.
function physicalOrder(values, previous) {
  if (!previous?.has(0) || !values.length) return null;
  const ids = idsOf(values);
  if (!ids) return null;
  const oldIds = idsOf(Array.from({length: previous.size}, (_, i) => valueAt(previous, i)));
  if (!oldIds) return null;
  const lookup = new Map(oldIds.map((id, i) => [id, i]));
  const free = new Set(values.keys());
  const slots = ids.map(id => {
    const slot = lookup.get(id);
    return free.delete(slot) ? slot : undefined;
  });
  const remaining = free.values();
  return slots.map(slot => slot ?? remaining.next().value);
}

export function encode(state, previousRows = [], retainSlots = false) {
  const rows = [], shape = {};
  const previous = retainSlots ? bySlot(previousRows) : new Map();
  for (const [name, value] of Object.entries(state)) {
    shape[name] = Array.isArray(value) ? value.length : -1;
    if (!Array.isArray(value)) {
      appendValue(rows, name, -1, value);
      continue;
    }
    const order = physicalOrder(value, previous.get(name));
    value.forEach((item, i) => appendValue(rows, name, order ? order[i] : i, item));
    if (order?.some((slot, i) => slot !== i)) appendValue(rows, orderKey(name), -1, order);
  }
  rows.push({key: '$shape', payload: JSON.stringify(shape)});
  return rows;
}

function unpack(shape, rows) {
  const collections = bySlot(rows), state = {};
  for (const [name, length] of Object.entries(shape)) {
    const slots = collections.get(name);
    if (length < 0) {
      state[name] = valueAt(slots, -1);
      continue;
    }
    const metadata = collections.get(orderKey(name));
    const order = metadata ? valueAt(metadata, -1) : null;
    if (metadata && (!Array.isArray(order) || order.length !== length || new Set(order).size !== length ||
        order.some(slot => !Number.isSafeInteger(slot) || slot < 0 || slot >= length))) {
      throw new Error('El orden guardado no coincide con la colección.');
    }
    state[name] = Array.from({length}, (_, i) => valueAt(slots, order ? order[i] : i));
  }
  return state;
}

export function decode(rows) {
  if (!rows.length) return null;
  return unpack(JSON.parse(rows.find(row => row.key === '$shape').payload), rows);
}

export function recordRange(name, slot) {
  // The comma after the JSON field is the last byte of the common key prefix.
  const prefix = JSON.stringify(slot === undefined ? [name] : [name, slot]).slice(0, -1);
  return [prefix + ',', prefix + '-'];
}

export async function readCollections(db, names, {revision = false} = {}) {
  const wanted = names.flatMap(name => [name, orderKey(name)]);
  const ranges = wanted.map(() => '(key >= ? AND key < ?)').join(' OR ');
  const select = db.prepare("SELECT key,payload FROM app_records WHERE key = '$shape' OR " + ranges)
    .bind(...wanted.flatMap(name => recordRange(name)));
  const batch = revision ? [db.prepare('SELECT revision FROM app_meta WHERE id=1'), select] : [select];
  const results = await db.batch(batch);
  const rows = results.at(-1).results;
  const shapeRow = rows.find(row => row.key === '$shape');
  const shape = shapeRow && JSON.parse(shapeRow.payload);
  return {
    state: shape ? unpack(Object.fromEntries(names.filter(name => Object.hasOwn(shape, name)).map(name => [name, shape[name]])), rows) : null,
    revision: revision ? results[0].results[0].revision : undefined
  };
}
