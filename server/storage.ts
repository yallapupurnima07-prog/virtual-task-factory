import fs from 'fs';
import path from 'path';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const SESSIONS_FILE = path.resolve(DATA_DIR, 'sessions.json');

function ensureStorageReady() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(SESSIONS_FILE)) {
    fs.writeFileSync(SESSIONS_FILE, '[]', 'utf8');
  }
}

export interface StoredSessionRecord {
  id: string;
  createdAt: string;
  [key: string]: unknown;
}

export function readSessions(): StoredSessionRecord[] {
  try {
    ensureStorageReady();
    const raw = fs.readFileSync(SESSIONS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as StoredSessionRecord[];
  } catch {
    return [];
  }
}

export function writeSessions(sessions: StoredSessionRecord[]): void {
  ensureStorageReady();
  const capped = sessions.slice(0, 60);
  const tmpFile = path.resolve(DATA_DIR, `sessions.${Date.now()}.tmp.json`);
  if (!tmpFile.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid storage path.');
  }
  fs.writeFileSync(tmpFile, JSON.stringify(capped, null, 2), 'utf8');
  fs.renameSync(tmpFile, SESSIONS_FILE);
}

export function upsertSession(session: StoredSessionRecord): StoredSessionRecord[] {
  const existing = readSessions();
  const index = existing.findIndex((item) => item.id === session.id);
  let next: StoredSessionRecord[];
  if (index >= 0) {
    next = [...existing];
    next[index] = session;
  } else {
    next = [session, ...existing];
  }
  writeSessions(next);
  return next;
}

export function deleteSessionById(id: string): StoredSessionRecord[] {
  const existing = readSessions();
  const next = existing.filter((item) => item.id !== id);
  writeSessions(next);
  return next;
}

export function clearAllSessions(): void {
  writeSessions([]);
}
