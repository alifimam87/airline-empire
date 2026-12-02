// src/lib/server/authStore.ts
import fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { hashPassword, verifyPassword } from './session';

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash?: string;
  googleId?: string;
  googleEmail?: string;
  googleName?: string;
  avatarUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  hasPassword: boolean;
  googleLinked: boolean;
  googleEmail?: string;
  avatarUrl?: string;
  createdAt: string;
}

export interface CloudSaveBundle {
  activeState: unknown | null;
  slots: Record<string, { state: unknown; savedAt: string }>;
  updatedAt: string;
}

const DATA_DIR = process.env.VERCEL
  ? path.join('/tmp', 'airline-empire-data')
  : path.join(process.cwd(), '.data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const SAVES_DIR = path.join(DATA_DIR, 'saves');

function ensureDirs(): void {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(SAVES_DIR)) fs.mkdirSync(SAVES_DIR, { recursive: true });
}

function readUsers(): UserRecord[] {
  ensureDirs();
  if (!fs.existsSync(USERS_FILE)) return [];
  try {
    const raw = fs.readFileSync(USERS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeUsers(users: UserRecord[]): void {
  ensureDirs();
  fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2), 'utf8');
}

export function toPublicUser(user: UserRecord): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    hasPassword: Boolean(user.passwordHash),
    googleLinked: Boolean(user.googleId),
    googleEmail: user.googleEmail,
    avatarUrl: user.avatarUrl,
    createdAt: user.createdAt,
  };
}

export function findUserById(id: string): UserRecord | null {
  return readUsers().find((u) => u.id === id) ?? null;
}

export function findUserByEmail(email: string): UserRecord | null {
  const norm = email.trim().toLowerCase();
  return readUsers().find((u) => u.email.toLowerCase() === norm) ?? null;
}

export function findUserByGoogleId(googleId: string): UserRecord | null {
  return readUsers().find((u) => u.googleId === googleId) ?? null;
}

/** Register a new user with email and password. */
export function registerWithEmail(name: string, email: string, password: string): UserRecord {
  const users = readUsers();
  const normEmail = email.trim().toLowerCase();
  if (users.some((u) => u.email.toLowerCase() === normEmail)) {
    throw new Error('EMAIL_EXISTS');
  }
  const now = new Date().toISOString();
  const user: UserRecord = {
    id: uuidv4(),
    name: name.trim(),
    email: normEmail,
    passwordHash: hashPassword(password),
    createdAt: now,
    updatedAt: now,
  };
  users.push(user);
  writeUsers(users);
  return user;
}

/** Authenticate an existing user by email and password. */
export function authenticateWithEmail(email: string, password: string): { user?: UserRecord; error?: string } {
  const user = findUserByEmail(email);
  if (!user) return { error: 'INVALID_CREDENTIALS' };
  if (!user.passwordHash) return { error: 'GOOGLE_ONLY_ACCOUNT' };
  if (!verifyPassword(password, user.passwordHash)) return { error: 'INVALID_CREDENTIALS' };
  return { user };
}

/** Set or update password for an existing signed-in user (e.g. Google-created account). */
export function updateUserPassword(userId: string, newPassword: string): UserRecord | null {
  const users = readUsers();
  const idx = users.findIndex((u) => u.id === userId);
  if (idx === -1) return null;
  users[idx].passwordHash = hashPassword(newPassword);
  users[idx].updatedAt = new Date().toISOString();
  writeUsers(users);
  return users[idx];
}

/** Update or clear a user's profile avatar data URL. */
export function updateUserAvatar(userId: string, avatarUrl: string | null): UserRecord | null {
  const users = readUsers();
  const idx = users.findIndex((u) => u.id === userId);
  if (idx === -1) return null;
  const updated: UserRecord = { ...users[idx], updatedAt: new Date().toISOString() };
  if (avatarUrl) {
    updated.avatarUrl = avatarUrl;
  } else {
    delete updated.avatarUrl;
  }
  users[idx] = updated;
  writeUsers(users);
  return updated;
}

/** Link a Google profile to an existing logged-in user. */
export function linkGoogleToUser(
  userId: string,
  profile: { googleId: string; email: string; name?: string; avatarUrl?: string }
): { user?: UserRecord; error?: string } {
  const users = readUsers();
  const conflict = users.find((u) => u.googleId === profile.googleId && u.id !== userId);
  if (conflict) {
    return { error: 'GOOGLE_ALREADY_LINKED' };
  }
  const idx = users.findIndex((u) => u.id === userId);
  if (idx === -1) return { error: 'USER_NOT_FOUND' };

  users[idx] = {
    ...users[idx],
    googleId: profile.googleId,
    googleEmail: profile.email.toLowerCase(),
    googleName: profile.name || users[idx].name,
    avatarUrl: profile.avatarUrl || users[idx].avatarUrl,
    updatedAt: new Date().toISOString(),
  };
  writeUsers(users);
  return { user: users[idx] };
}

/** Find or register a user during Google Sign-In. */
export function upsertUserFromGoogle(profile: {
  googleId: string;
  email: string;
  name: string;
  avatarUrl?: string;
}): UserRecord {
  const users = readUsers();
  const normEmail = profile.email.trim().toLowerCase();
  const now = new Date().toISOString();

  let idx = users.findIndex((u) => u.googleId === profile.googleId);
  if (idx === -1) {
    idx = users.findIndex((u) => u.email.toLowerCase() === normEmail);
  }

  if (idx !== -1) {
    users[idx] = {
      ...users[idx],
      googleId: profile.googleId,
      googleEmail: normEmail,
      googleName: profile.name,
      avatarUrl: profile.avatarUrl || users[idx].avatarUrl,
      updatedAt: now,
    };
    writeUsers(users);
    return users[idx];
  }

  const created: UserRecord = {
    id: uuidv4(),
    name: profile.name || normEmail.split('@')[0],
    email: normEmail,
    googleId: profile.googleId,
    googleEmail: normEmail,
    googleName: profile.name,
    avatarUrl: profile.avatarUrl,
    createdAt: now,
    updatedAt: now,
  };
  users.push(created);
  writeUsers(users);
  return created;
}

/** Unlink Google account from a user (requires password so the user isn't locked out). */
export function unlinkGoogleFromUser(userId: string): { user?: UserRecord; error?: string } {
  const users = readUsers();
  const idx = users.findIndex((u) => u.id === userId);
  if (idx === -1) return { error: 'USER_NOT_FOUND' };
  if (!users[idx].passwordHash) return { error: 'SET_PASSWORD_FIRST' };

  const updated: UserRecord = { ...users[idx], updatedAt: new Date().toISOString() };
  delete updated.googleId;
  delete updated.googleEmail;
  delete updated.googleName;
  users[idx] = updated;
  writeUsers(users);
  return { user: updated };
}

/** Read a user's cloud save bundle. */
export function readUserCloudSave(userId: string): CloudSaveBundle {
  ensureDirs();
  const filePath = path.join(SAVES_DIR, `${path.basename(userId)}.json`);
  if (!fs.existsSync(filePath)) {
    return { activeState: null, slots: {}, updatedAt: '' };
  }
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8')) as CloudSaveBundle;
  } catch {
    return { activeState: null, slots: {}, updatedAt: '' };
  }
}

/** Write active airline state or a numbered slot to a user's cloud save file. */
export function writeUserCloudSave(userId: string, state: unknown, slot?: number): CloudSaveBundle {
  const bundle = readUserCloudSave(userId);
  const now = new Date().toISOString();
  bundle.activeState = state;
  if (slot !== undefined && slot >= 1 && slot <= 5) {
    bundle.slots[String(slot)] = { state, savedAt: now };
  }
  bundle.updatedAt = now;
  const filePath = path.join(SAVES_DIR, `${path.basename(userId)}.json`);
  fs.writeFileSync(filePath, JSON.stringify(bundle), 'utf8');
  return bundle;
}
