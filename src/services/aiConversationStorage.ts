import type {
  AiChatMessage,
  AiChatMessageRole,
  AiConversation,
  AiConversationStorageError,
  AiConversationStore,
} from '../types/aiChat';

export const AI_CONVERSATIONS_STORAGE_KEY = 'artech:ai-conversations';
export const AI_ACTIVE_WORKSPACE_STORAGE_KEY = 'artech:ai-active-workspace';
export const AI_CONVERSATION_SCHEMA_VERSION = 1 as const;

export type AiActiveWorkspace =
  | { kind: 'new' }
  | { kind: 'conversation'; conversationId: string };

export type AiConversationStorageResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: AiConversationStorageError };

const STORE_KEYS = new Set([
  'schemaVersion',
  'conversations',
  'activeConversationId',
]);
const CONVERSATION_KEYS = new Set([
  'id',
  'title',
  'createdAt',
  'updatedAt',
  'archivedAt',
  'pinnedAt',
  'messages',
]);
const MESSAGE_KEYS = new Set([
  'id',
  'role',
  'content',
  'timestamp',
  'feedback',
]);
const MAX_ID_LENGTH = 128;
const MAX_TITLE_LENGTH = 80;
const MAX_MESSAGE_LENGTH = 100_000;
const NEW_WORKSPACE_VALUE = 'new';
const CONVERSATION_WORKSPACE_PREFIX = 'conversation:';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasOnlyKeys(
  value: Record<string, unknown>,
  allowedKeys: ReadonlySet<string>,
): boolean {
  return Object.keys(value).every((key) => allowedKeys.has(key));
}

function isId(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= MAX_ID_LENGTH;
}

function isTimestamp(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) && new Date(parsed).toISOString() === value;
}

function isNullableTimestamp(value: unknown): value is string | null {
  return value === null || isTimestamp(value);
}

function isAiChatMessage(value: unknown): value is AiChatMessage {
  if (!isRecord(value) || !hasOnlyKeys(value, MESSAGE_KEYS)) return false;
  return (
    isId(value.id) &&
    (value.role === 'user' || value.role === 'assistant') &&
    typeof value.content === 'string' &&
    value.content.length <= MAX_MESSAGE_LENGTH &&
    isTimestamp(value.timestamp) &&
    (value.feedback === null ||
      value.feedback === 'like' ||
      value.feedback === 'dislike')
  );
}

function isAiConversation(value: unknown): value is AiConversation {
  if (!isRecord(value) || !hasOnlyKeys(value, CONVERSATION_KEYS)) return false;
  return (
    isId(value.id) &&
    typeof value.title === 'string' &&
    value.title.length > 0 &&
    value.title.length <= MAX_TITLE_LENGTH &&
    isTimestamp(value.createdAt) &&
    isTimestamp(value.updatedAt) &&
    isNullableTimestamp(value.archivedAt) &&
    isNullableTimestamp(value.pinnedAt) &&
    Array.isArray(value.messages) &&
    value.messages.every(isAiChatMessage)
  );
}

export function isAiConversationStore(
  value: unknown,
): value is AiConversationStore {
  if (
    !isRecord(value) ||
    !hasOnlyKeys(value, STORE_KEYS) ||
    value.schemaVersion !== AI_CONVERSATION_SCHEMA_VERSION ||
    !Array.isArray(value.conversations) ||
    !value.conversations.every(isAiConversation) ||
    !(value.activeConversationId === null || isId(value.activeConversationId))
  ) {
    return false;
  }

  const conversationIds = new Set<string>();
  const messageIds = new Set<string>();
  for (const conversation of value.conversations) {
    if (conversationIds.has(conversation.id)) return false;
    conversationIds.add(conversation.id);
    for (const message of conversation.messages) {
      if (messageIds.has(message.id)) return false;
      messageIds.add(message.id);
    }
  }

  return (
    value.activeConversationId === null ||
    conversationIds.has(value.activeConversationId)
  );
}

function createUniqueId(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }

  const bytes = new Uint8Array(16);
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function createAiConversation(
  title: string,
  now: Date = new Date(),
): AiConversation {
  const timestamp = now.toISOString();
  return {
    id: createUniqueId(),
    title: title.slice(0, MAX_TITLE_LENGTH),
    createdAt: timestamp,
    updatedAt: timestamp,
    archivedAt: null,
    pinnedAt: null,
    messages: [],
  };
}

export function createAiChatMessage(
  role: AiChatMessageRole,
  content: string,
  now: Date = new Date(),
): AiChatMessage {
  return {
    id: createUniqueId(),
    role,
    content,
    timestamp: now.toISOString(),
    feedback: null,
  };
}

export function createEmptyAiConversationStore(): AiConversationStore {
  return {
    schemaVersion: AI_CONVERSATION_SCHEMA_VERSION,
    conversations: [],
    activeConversationId: null,
  };
}

function getLocalStorage(storage?: Storage | null): Storage | undefined {
  if (storage !== undefined) return storage ?? undefined;
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}

export function loadAiActiveWorkspace(
  storage?: Storage | null,
): AiConversationStorageResult<AiActiveWorkspace | null> {
  const target = getLocalStorage(storage);
  if (!target) return { ok: false, error: 'unavailable' };

  let value: string | null;
  try {
    value = target.getItem(AI_ACTIVE_WORKSPACE_STORAGE_KEY);
  } catch {
    return { ok: false, error: 'read_failed' };
  }
  if (value === null) return { ok: true, value: null };
  if (value === NEW_WORKSPACE_VALUE) {
    return { ok: true, value: { kind: 'new' } };
  }
  if (value.startsWith(CONVERSATION_WORKSPACE_PREFIX)) {
    const conversationId = value.slice(CONVERSATION_WORKSPACE_PREFIX.length);
    if (isId(conversationId)) {
      return { ok: true, value: { kind: 'conversation', conversationId } };
    }
  }
  return { ok: false, error: 'invalid_data' };
}

export function saveAiActiveWorkspace(
  workspace: AiActiveWorkspace,
  storage?: Storage | null,
): AiConversationStorageResult<void> {
  const serialized =
    workspace.kind === 'new'
      ? NEW_WORKSPACE_VALUE
      : workspace.kind === 'conversation' && isId(workspace.conversationId)
        ? `${CONVERSATION_WORKSPACE_PREFIX}${workspace.conversationId}`
        : null;
  if (serialized === null) return { ok: false, error: 'invalid_data' };

  const target = getLocalStorage(storage);
  if (!target) return { ok: false, error: 'unavailable' };

  try {
    target.setItem(AI_ACTIVE_WORKSPACE_STORAGE_KEY, serialized);
  } catch {
    return { ok: false, error: 'write_failed' };
  }
  return { ok: true, value: undefined };
}

export function loadAiConversationStore(
  storage?: Storage | null,
): AiConversationStorageResult<AiConversationStore> {
  const target = getLocalStorage(storage);
  if (!target) return { ok: false, error: 'unavailable' };

  let serialized: string | null;
  try {
    serialized = target.getItem(AI_CONVERSATIONS_STORAGE_KEY);
  } catch {
    return { ok: false, error: 'read_failed' };
  }
  if (serialized === null) {
    return { ok: true, value: createEmptyAiConversationStore() };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(serialized);
  } catch {
    return { ok: false, error: 'invalid_json' };
  }
  if (isRecord(parsed) && parsed.schemaVersion !== AI_CONVERSATION_SCHEMA_VERSION) {
    return { ok: false, error: 'unsupported_version' };
  }
  if (!isAiConversationStore(parsed)) {
    return { ok: false, error: 'invalid_data' };
  }

  return { ok: true, value: parsed };
}

export function saveAiConversationStore(
  store: AiConversationStore,
  storage?: Storage | null,
): AiConversationStorageResult<void> {
  if (!isAiConversationStore(store)) {
    return { ok: false, error: 'invalid_data' };
  }
  const target = getLocalStorage(storage);
  if (!target) return { ok: false, error: 'unavailable' };

  const conversations = store.conversations.filter(
    (conversation) => conversation.messages.length > 0,
  );
  const activeConversationId =
    store.activeConversationId !== null &&
    conversations.some(
      (conversation) => conversation.id === store.activeConversationId,
    )
      ? store.activeConversationId
      : null;

  try {
    if (conversations.length === 0) {
      target.removeItem(AI_CONVERSATIONS_STORAGE_KEY);
    } else {
      const persistedStore: AiConversationStore = {
        schemaVersion: AI_CONVERSATION_SCHEMA_VERSION,
        conversations,
        activeConversationId,
      };
      target.setItem(
        AI_CONVERSATIONS_STORAGE_KEY,
        JSON.stringify(persistedStore),
      );
    }
  } catch {
    return { ok: false, error: 'write_failed' };
  }

  return { ok: true, value: undefined };
}
