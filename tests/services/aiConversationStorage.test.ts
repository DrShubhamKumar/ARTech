import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  AI_ACTIVE_WORKSPACE_STORAGE_KEY,
  AI_CONVERSATIONS_STORAGE_KEY,
  createAiChatMessage,
  createAiConversation,
  createEmptyAiConversationStore,
  loadAiActiveWorkspace,
  loadAiConversationStore,
  saveAiActiveWorkspace,
  saveAiConversationStore,
} from '../../src/services/aiConversationStorage';
import type { AiConversationStore } from '../../src/types/aiChat';

const unrelatedStorageKey = 'artech:unrelated-setting';

afterEach(() => {
  window.localStorage.removeItem(AI_ACTIVE_WORKSPACE_STORAGE_KEY);
  window.localStorage.removeItem(AI_CONVERSATIONS_STORAGE_KEY);
  window.localStorage.removeItem(unrelatedStorageKey);
  vi.restoreAllMocks();
});

function createConversationStore(): AiConversationStore {
  const conversation = createAiConversation('Air quality question');
  conversation.messages.push(createAiChatMessage('user', 'What is PM2.5?'));
  return {
    schemaVersion: 1,
    conversations: [conversation],
    activeConversationId: conversation.id,
  };
}

describe('aiConversationStorage', () => {
  it('saves and restores conversations with stable IDs and timestamps', () => {
    const store = createConversationStore();
    const conversationId = store.conversations[0].id;
    const messageId = store.conversations[0].messages[0].id;

    expect(saveAiConversationStore(store).ok).toBe(true);
    const result = loadAiConversationStore();

    expect(result).toEqual({ ok: true, value: store });
    expect(result.ok && result.value.conversations[0].id).toBe(conversationId);
    expect(result.ok && result.value.conversations[0].messages[0].id).toBe(messageId);
    expect(Number.isNaN(Date.parse(store.conversations[0].createdAt))).toBe(false);
    expect(Number.isNaN(Date.parse(store.conversations[0].messages[0].timestamp))).toBe(false);
  });

  it('preserves active conversation selection when switching and saving', () => {
    const first = createConversationStore().conversations[0];
    const second = createConversationStore().conversations[0];
    const store: AiConversationStore = {
      schemaVersion: 1,
      conversations: [first, second],
      activeConversationId: second.id,
    };

    expect(saveAiConversationStore(store).ok).toBe(true);
    const result = loadAiConversationStore();

    expect(result.ok && result.value.activeConversationId).toBe(second.id);
  });

  it('persists a new-chat workspace separately without removing saved conversations', () => {
    const savedStore = createConversationStore();
    expect(
      saveAiConversationStore({
        ...savedStore,
        activeConversationId: null,
      }).ok,
    ).toBe(true);

    expect(saveAiActiveWorkspace({ kind: 'new' }).ok).toBe(true);

    expect(loadAiActiveWorkspace()).toEqual({
      ok: true,
      value: { kind: 'new' },
    });
    const conversations = loadAiConversationStore();
    expect(conversations.ok).toBe(true);
    if (conversations.ok) {
      expect(conversations.value.conversations).toEqual(savedStore.conversations);
      expect(conversations.value.activeConversationId).toBeNull();
    }
  });

  it('does not overwrite malformed JSON', () => {
    const invalidJson = '{';
    window.localStorage.setItem(AI_CONVERSATIONS_STORAGE_KEY, invalidJson);

    expect(loadAiConversationStore()).toEqual({ ok: false, error: 'invalid_json' });
    expect(window.localStorage.getItem(AI_CONVERSATIONS_STORAGE_KEY)).toBe(invalidJson);
  });

  it('rejects invalid conversation records without overwriting them', () => {
    const invalidStore = JSON.stringify({
      schemaVersion: 1,
      conversations: [{ id: 'bad', title: '', messages: [] }],
      activeConversationId: null,
    });
    window.localStorage.setItem(AI_CONVERSATIONS_STORAGE_KEY, invalidStore);

    expect(loadAiConversationStore()).toEqual({ ok: false, error: 'invalid_data' });
    expect(window.localStorage.getItem(AI_CONVERSATIONS_STORAGE_KEY)).toBe(invalidStore);
  });

  it('rejects unsupported schema versions without overwriting them', () => {
    const unsupportedStore = JSON.stringify({
      schemaVersion: 2,
      conversations: [],
      activeConversationId: null,
    });
    window.localStorage.setItem(AI_CONVERSATIONS_STORAGE_KEY, unsupportedStore);

    expect(loadAiConversationStore()).toEqual({
      ok: false,
      error: 'unsupported_version',
    });
    expect(window.localStorage.getItem(AI_CONVERSATIONS_STORAGE_KEY)).toBe(unsupportedStore);
  });

  it('reports unavailable localStorage', () => {
    expect(loadAiConversationStore(null)).toEqual({ ok: false, error: 'unavailable' });
    expect(saveAiConversationStore(createEmptyAiConversationStore(), null)).toEqual({
      ok: false,
      error: 'unavailable',
    });
  });

  it('reports quota/write failures', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    });

    expect(saveAiConversationStore(createConversationStore())).toEqual({
      ok: false,
      error: 'write_failed',
    });
  });

  it('does not persist empty conversations or remove unrelated app keys', () => {
    const emptyConversation = createAiConversation('New chat');
    const populatedStore = createConversationStore();
    window.localStorage.setItem(unrelatedStorageKey, 'preserve-me');

    expect(
      saveAiConversationStore({
        schemaVersion: 1,
        conversations: [emptyConversation, ...populatedStore.conversations],
        activeConversationId: emptyConversation.id,
      }).ok,
    ).toBe(true);

    const persisted = loadAiConversationStore();
    expect(persisted.ok && persisted.value.conversations).toHaveLength(1);
    expect(persisted.ok && persisted.value.activeConversationId).toBeNull();
    expect(window.localStorage.getItem(unrelatedStorageKey)).toBe('preserve-me');

    expect(
      saveAiConversationStore({
        schemaVersion: 1,
        conversations: [emptyConversation],
        activeConversationId: emptyConversation.id,
      }).ok,
    ).toBe(true);
    expect(window.localStorage.getItem(AI_CONVERSATIONS_STORAGE_KEY)).toBeNull();
    expect(window.localStorage.getItem(unrelatedStorageKey)).toBe('preserve-me');
  });
});
