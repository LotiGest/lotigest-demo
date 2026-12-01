// Disposable compact copy, published atomically with the authoritative revision.
const buckets = 16;
const chunkBytes = 80 * 1024;
const encoder = new TextEncoder();
export const marker = (revision, mutation) => JSON.stringify([revision, mutation]);
export function missingReadCache(error) {
  return [error?.message, error?.cause?.message].some(message => /no such table: (?:main\.)?app_read_cache\b/i.test(message || ''));
}

function bucketOf(key) {
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = (Math.imul(hash, 31) + key.charCodeAt(i)) | 0;
  return (hash >>> 0) % buckets;
}

function compactRows(rows) {
  const groups = Array.from({length: buckets}, () => []);
  for (const row of rows) groups[bucketOf(row.key)].push(row);
  const chunks = new Map();
  for (const [bucket, group] of groups.entries()) {
    group.sort((a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
    let id = bucket + 1, entries = [], bytes = 2;
    const flush = () => {
      if (!entries.length) return;
      chunks.set(id, '[' + entries.join(',') + ']');
      id += buckets;
      entries = [];
      bytes = 2;
    };
    for (const {key, payload} of group) {
      const entry = JSON.stringify([key, payload]);
      const size = encoder.encode(entry).byteLength + 1;
      if (bytes + size > chunkBytes) flush();
      entries.push(entry);
      bytes += size;
    }
    flush();
  }
  return chunks;
}

export async function snapshot(db) {
  let chunks = null;
  try {
    const [meta, cached] = await db.batch([
      db.prepare('SELECT revision,mutation, (SELECT payload FROM app_read_cache WHERE id=-1) AS ready,' +
        ' (SELECT payload FROM app_read_cache WHERE id=0) AS stamp FROM app_meta WHERE id=1'),
      db.prepare('SELECT id,payload FROM app_read_cache WHERE id>0')
    ]);
    const {revision, mutation, ready, stamp} = meta.results[0];
    if (ready === '1') {
      chunks = new Map(cached.results.map(row => [row.id, row.payload]));
      if (stamp === marker(revision, mutation) && chunks.size) {
        const rows = cached.results.flatMap(row => JSON.parse(row.payload).map(([key, payload]) => ({key, payload})));
        return {revision, rows, chunks, stamp};
      }
    }
  } catch (error) {
    if (!missingReadCache(error)) throw error;
  }
  const [meta, records] = await db.batch([
    db.prepare('SELECT revision FROM app_meta WHERE id=1'),
    db.prepare('SELECT key,payload FROM app_records ORDER BY key')
  ]);
  return {revision: meta.results[0].revision, rows: records.results, chunks, rebuild: true};
}

export function cacheStatements(db, oldChunks, rows, revision, mutation, guard, rebuild) {
  if (!oldChunks) return [];
  const next = compactRows(rows), statements = [];
  const removed = [...oldChunks.keys()].filter(id => !next.has(id));
  if (rebuild) {
    statements.push(db.prepare('DELETE FROM app_read_cache WHERE id>0 AND ' + guard).bind(revision, mutation));
  } else if (removed.length) {
    statements.push(db.prepare('DELETE FROM app_read_cache WHERE id IN (SELECT value FROM json_each(?)) AND ' + guard)
      .bind(JSON.stringify(removed), revision, mutation));
  }
  let pack = [], bytes = 0;
  function flush() {
    if (!pack.length) return;
    statements.push(db.prepare('INSERT INTO app_read_cache(id,payload) SELECT json_extract(value,\'$[0]\'),json_extract(value,\'$[1]\') FROM json_each(?) WHERE ' +
      guard + ' ON CONFLICT(id) DO UPDATE SET payload=excluded.payload')
      .bind('[' + pack.join(',') + ']', revision, mutation));
    pack = [];
    bytes = 0;
  }
  for (const [id, payload] of next) {
    if (!rebuild && oldChunks.get(id) === payload) continue;
    const entry = JSON.stringify([id, payload]), size = encoder.encode(entry).byteLength + 1;
    if (bytes + size > 400 * 1024) flush();
    pack.push(entry);
    bytes += size;
  }
  flush();
  statements.push(db.prepare('INSERT INTO app_read_cache(id,payload) SELECT 0,? WHERE ' + guard +
    ' ON CONFLICT(id) DO UPDATE SET payload=excluded.payload').bind(marker(revision, mutation), revision, mutation));
  return statements;
}
