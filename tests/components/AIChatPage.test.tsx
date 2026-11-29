import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AIChatPage } from '../../src/pages/AIChatPage';
import {
  AiChatClientError,
  sendAiChatMessage,
} from '../../src/services/aiChatClient';
import {
  AI_ACTIVE_WORKSPACE_STORAGE_KEY,
  AI_CONVERSATIONS_STORAGE_KEY,
  createAiChatMessage,
  createAiConversation,
  loadAiActiveWorkspace,
  loadAiConversationStore,
  saveAiConversationStore,
} from '../../src/services/aiConversationStorage';

vi.mock('../../src/services/aiChatClient', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../src/services/aiChatClient')>();
  return {
    ...original,
    sendAiChatMessage: vi.fn(),
  };
});

const sendMessageMock = vi.mocked(sendAiChatMessage);

beforeEach(() => {
  window.localStorage.removeItem(AI_ACTIVE_WORKSPACE_STORAGE_KEY);
  window.localStorage.removeItem(AI_CONVERSATIONS_STORAGE_KEY);
});

afterEach(() => {
  cleanup();
  sendMessageMock.mockReset();
  window.localStorage.removeItem(AI_ACTIVE_WORKSPACE_STORAGE_KEY);
  window.localStorage.removeItem(AI_CONVERSATIONS_STORAGE_KEY);
});

function seedConversation(title: string, userMessage: string, assistantReply: string) {
  const conversation = createAiConversation(title);
  conversation.messages = [
    createAiChatMessage('user', userMessage),
    createAiChatMessage('assistant', assistantReply),
  ];
  return conversation;
}

describe('AIChatPage', () => {
  it('shows the empty state and keeps empty messages disabled', () => {
    render(<AIChatPage lang="en" />);

    expect(screen.getByRole('heading', { name: 'How can I help you today?' })).toBeInTheDocument();
    expect(screen.getByText('Ask anything about air quality.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Understand AQI' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'PM2.5 vs PM10' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Pollution precautions' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Air quality forecasts' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();
    expect(screen.getByText(/This chat has no live AQI data/)).toBeInTheDocument();
  });

  it('keeps the conversation scroller separate from the bottom composer', () => {
    render(<AIChatPage lang="en" />);

    const conversation = screen.getByTestId('ai-chat-conversation');
    const composer = screen.getByTestId('ai-chat-composer');

    expect(conversation).toHaveClass('min-h-0', 'flex-1', 'overflow-y-auto');
    expect(composer).toHaveClass('shrink-0');
    expect(conversation.parentElement?.lastElementChild).toBe(composer);
  });

  it('creates a fresh conversation from New Chat and retains the previous history', async () => {
    sendMessageMock.mockResolvedValue({ reply: 'First answer.' });
    render(<AIChatPage lang="en" />);

    fireEvent.change(screen.getByLabelText('Your question'), {
      target: { value: 'First conversation question' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(await screen.findByText('First answer.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'New chat' }));
    expect(screen.getByRole('heading', { name: 'How can I help you today?' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'First conversation question' })).toBeInTheDocument();

    sendMessageMock.mockResolvedValue({ reply: 'Second answer.' });
    fireEvent.change(screen.getByLabelText('Your question'), {
      target: { value: 'Second conversation question' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(await screen.findByText('Second answer.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'First conversation question' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Second conversation question' })).toBeInTheDocument();
  });

  it('restores a blank New Chat workspace after refresh without changing saved conversations', async () => {
    const savedConversation = seedConversation(
      'Saved conversation',
      'Previous saved question',
      'Previous saved answer',
    );
    saveAiConversationStore({
      schemaVersion: 1,
      conversations: [savedConversation],
      activeConversationId: savedConversation.id,
    });

    const firstRender = render(<AIChatPage lang="en" />);
    expect(await screen.findByText('Previous saved answer')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'New chat' }));
    expect(screen.getByRole('heading', { name: 'How can I help you today?' })).toBeInTheDocument();
    expect(loadAiActiveWorkspace()).toEqual({
      ok: true,
      value: { kind: 'new' },
    });
    firstRender.unmount();

    const refreshedRender = render(<AIChatPage lang="en" />);
    expect(
      await screen.findByRole('heading', { name: 'How can I help you today?' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Saved conversation' })).toBeInTheDocument();
    expect(screen.queryByText('Previous saved answer')).not.toBeInTheDocument();
    expect(sendMessageMock).not.toHaveBeenCalled();

    const stored = loadAiConversationStore();
    expect(stored.ok).toBe(true);
    if (stored.ok) {
      expect(stored.value.conversations).toEqual([savedConversation]);
    }

    fireEvent.click(screen.getByRole('button', { name: 'Saved conversation' }));
    expect(await screen.findByText('Previous saved answer')).toBeInTheDocument();
    expect(sendMessageMock).not.toHaveBeenCalled();
    refreshedRender.unmount();
  });

  it('shows saved conversations and switches between them without a Gemini request', async () => {
    const first = seedConversation('Earlier question', 'First saved message', 'First saved reply');
    const second = seedConversation('Current question', 'Second saved message', 'Second saved reply');
    expect(
      saveAiConversationStore({
        schemaVersion: 1,
        conversations: [first, second],
        activeConversationId: second.id,
      }).ok,
    ).toBe(true);

    render(<AIChatPage lang="en" />);
    expect(await screen.findByText('Second saved reply')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Earlier question' }));
    expect(await screen.findByText('First saved reply')).toBeInTheDocument();
    expect(screen.queryByText('Second saved reply')).not.toBeInTheDocument();
    expect(sendMessageMock).not.toHaveBeenCalled();
  });

  it('restores conversations after the page is remounted', async () => {
    sendMessageMock.mockResolvedValue({ reply: 'Persisted assistant response.' });
    const firstRender = render(<AIChatPage lang="en" />);
    fireEvent.change(screen.getByLabelText('Your question'), {
      target: { value: 'Persist this question' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(await screen.findByText('Persisted assistant response.')).toBeInTheDocument();

    firstRender.unmount();
    render(<AIChatPage lang="en" />);
    expect(await screen.findByText('Persist this question', { selector: 'p' })).toBeInTheDocument();
    expect(screen.getByText('Persisted assistant response.')).toBeInTheDocument();
    expect(sendMessageMock).toHaveBeenCalledTimes(1);
  });

  it('sends only the current message and selected language from a restored conversation', async () => {
    const conversation = seedConversation('Saved topic', 'Old prompt', 'Old response');
    saveAiConversationStore({
      schemaVersion: 1,
      conversations: [conversation],
      activeConversationId: conversation.id,
    });
    sendMessageMock.mockResolvedValue({ reply: 'New response.' });
    render(<AIChatPage lang="hi" />);

    fireEvent.change(screen.getByLabelText('आपका प्रश्न'), {
      target: { value: 'Only this prompt' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'भेजें' }));

    expect(await screen.findByText('New response.')).toBeInTheDocument();
    expect(sendMessageMock).toHaveBeenCalledWith({
      message: 'Only this prompt',
      language: 'hi',
    });
  });

  it('keeps the history collapsible and uses RTL-friendly layout in Urdu', () => {
    render(<AIChatPage lang="ur" />);

    const historyToggle = screen.getByRole('button', { name: 'تاریخ دکھائیں' });
    const history = document.getElementById('ai-chat-history');
    expect(historyToggle).toHaveAttribute('aria-expanded', 'false');
    expect(history).toHaveClass('w-full', 'sm:w-60', 'sm:border-e');

    fireEvent.click(historyToggle);
    expect(screen.getByRole('button', { name: 'تاریخ چھپائیں' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
  });

  it('submits a suggested question using the active language and displays the response', async () => {
    sendMessageMock.mockResolvedValue({ reply: 'PM2.5 is fine particulate matter.' });
    render(<AIChatPage lang="ta" />);

    fireEvent.click(screen.getByRole('button', { name: 'PM2.5 vs PM10' }));

    expect(await screen.findByText('PM2.5 is fine particulate matter.')).toBeInTheDocument();
    expect(sendMessageMock).toHaveBeenCalledWith({
      message: 'PM2.5 மற்றும் PM10 என்றால் என்ன?',
      language: 'ta',
    });
  });

  it('renders assistant responses as Markdown with headings, emphasis, lists and code', async () => {
    sendMessageMock.mockResolvedValue({
      reply: [
        '**PM2.5** is a pollutant.',
        'PM₂.₅ and PM₁₀ are reported in µg/m³.',
        '',
        '# Main heading',
        '## Section heading',
        '### What is PM2.5?',
        '#### Detail heading',
        '',
        '---',
        '',
        '*Italic text*',
        '',
        '- Fine particles',
        '- Coarse particles',
        '',
        '1. First item',
        '2. Second item',
        '',
        '`pm2_5`',
        '',
        '```ts',
        'const aqi = 42;',
        '```',
        '',
        '> A quoted precaution.',
        '',
        'First line  ',
        'Second line',
      ].join('\n'),
    });
    render(<AIChatPage lang="en" />);

    fireEvent.change(screen.getByLabelText('Your question'), {
      target: { value: 'Explain PM2.5' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));

    expect(await screen.findByText('PM2.5', { selector: 'strong' })).toBeInTheDocument();
    expect(document.querySelector('.ai-chat-markdown')).toHaveTextContent(
      'PM₂.₅ and PM₁₀ are reported in µg/m³.',
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Main heading' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Section heading' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'What is PM2.5?' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 4, name: 'Detail heading' })).toBeInTheDocument();
    expect(screen.getByText('Italic text').tagName).toBe('EM');
    expect(screen.getByText('Fine particles').closest('ul')).toBeInTheDocument();
    expect(screen.getByText('First item').closest('ol')).toBeInTheDocument();
    expect(screen.getByText('pm2_5').tagName).toBe('CODE');
    expect(document.querySelector('.ai-chat-markdown pre code')).toHaveTextContent(
      'const aqi = 42;',
    );
    expect(document.querySelector('.ai-chat-markdown blockquote')).toHaveTextContent(
      'A quoted precaution.',
    );
    expect(document.querySelector('.ai-chat-markdown hr')).toBeInTheDocument();
    expect(document.querySelector('.ai-chat-markdown br')).toBeInTheDocument();
  });

  it('renders only safe HTTP(S) Markdown links as external links', async () => {
    sendMessageMock.mockResolvedValue({
      reply:
        '[safe link](https://example.com/path) [script link](javascript:alert(1)) [email](mailto:hello@example.com)',
    });
    render(<AIChatPage lang="en" />);

    fireEvent.change(screen.getByLabelText('Your question'), {
      target: { value: 'Show links' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));

    const safeLink = await screen.findByRole('link', { name: 'safe link' });
    expect(safeLink).toHaveAttribute('href', 'https://example.com/path');
    expect(safeLink).toHaveAttribute('target', '_blank');
    expect(safeLink).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.queryByRole('link', { name: 'script link' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'email' })).not.toBeInTheDocument();
  });

  it('does not render raw HTML from an assistant response', async () => {
    sendMessageMock.mockResolvedValue({
      reply: '<img src="x" onerror="window.__chatInjected = true" />\n\n**Safe text**',
    });
    render(<AIChatPage lang="en" />);

    fireEvent.change(screen.getByLabelText('Your question'), {
      target: { value: 'Show markup' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));

    expect(await screen.findByText('Safe text')).toBeInTheDocument();
    expect(document.querySelector('.ai-chat-markdown img')).not.toBeInTheDocument();
    expect(window).not.toHaveProperty('__chatInjected');
  });

  it('keeps user messages as plain text instead of rendering Markdown', async () => {
    const userText = '**not bold** and <b>literal HTML</b>';
    sendMessageMock.mockResolvedValue({ reply: 'Acknowledged.' });
    render(<AIChatPage lang="en" />);

    fireEvent.change(screen.getByLabelText('Your question'), {
      target: { value: userText },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));

    const userLabel = await screen.findByText('You');
    const userBubble = userLabel.parentElement;
    expect(userBubble).toHaveTextContent(userText);
    expect(userBubble?.querySelector('strong, b')).toBeNull();
    expect(userBubble?.querySelector('.ai-chat-markdown')).toBeNull();
  });

  it('shows loading state while waiting for the assistant', async () => {
    let resolveRequest: ((value: { reply: string }) => void) | undefined;
    sendMessageMock.mockReturnValue(
      new Promise((resolve) => {
        resolveRequest = resolve;
      }),
    );
    render(<AIChatPage lang="en" />);

    fireEvent.change(screen.getByLabelText('Your question'), {
      target: { value: 'What is AQI?' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));

    expect(screen.getByRole('status')).toHaveTextContent('Thinking…');
    expect(screen.getByRole('button', { name: 'Thinking…' })).toBeDisabled();
    resolveRequest?.({ reply: 'AQI is an index.' });
    expect(await screen.findByText('AQI is an index.')).toBeInTheDocument();
  });

  it('shows a localized error and allows retrying without duplicating the user message', async () => {
    sendMessageMock
      .mockRejectedValueOnce(
        new AiChatClientError('provider_error'),
      )
      .mockResolvedValueOnce({ reply: 'A retry succeeded.' });
    render(<AIChatPage lang="en" />);

    fireEvent.change(screen.getByLabelText('Your question'), {
      target: { value: 'Explain a forecast.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The assistant could not respond right now. Please try again.',
    );
    expect(screen.queryByText('provider details must not appear')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText('A retry succeeded.')).toBeInTheDocument();
    expect(screen.getAllByText('Explain a forecast.', { selector: 'p' })).toHaveLength(1);
    expect(sendMessageMock).toHaveBeenCalledTimes(2);
  });

  it('does not submit whitespace-only text', async () => {
    render(<AIChatPage lang="en" />);

    fireEvent.change(screen.getByLabelText('Your question'), {
      target: { value: '   ' },
    });
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();
    expect(sendMessageMock).not.toHaveBeenCalled();
    await waitFor(() => expect(sendMessageMock).not.toHaveBeenCalled());
  });
});
