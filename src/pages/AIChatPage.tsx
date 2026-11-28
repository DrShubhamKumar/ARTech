import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { AlertCircle, Bot, LoaderCircle, Send, Sparkles, UserRound } from 'lucide-react';
import ReactMarkdown, { type Components, type UrlTransform } from 'react-markdown';
import { useTranslation } from '../hooks/useTranslation';
import type { Language } from '../i18n/types';
import {
  AiChatClientError,
  sendAiChatMessage,
  type AiChatErrorCode,
} from '../services/aiChatClient';

type ChatMessage = {
  id: number;
  role: 'user' | 'assistant';
  text: string;
};

const SUGGESTION_QUESTION_ORDER = [1, 0, 3, 2] as const;

function getSafeHttpUrl(value: string | undefined): string | undefined {
  if (!value) return undefined;

  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:'
      ? url.href
      : undefined;
  } catch {
    return undefined;
  }
}

const transformMarkdownUrl: UrlTransform = (value) =>
  getSafeHttpUrl(value) ?? '';

const markdownComponents: Components = {
  a({ children, href, title }) {
    const safeHref = getSafeHttpUrl(href);
    if (!safeHref) return <>{children}</>;

    return (
      <a href={safeHref} title={title} target="_blank" rel="noopener noreferrer">
        {children}
      </a>
    );
  },
};

function getErrorMessage(error: unknown): AiChatErrorCode {
  return error instanceof AiChatClientError ? error.code : 'network_error';
}

export function AIChatPage({ lang }: { lang: Language }) {
  const t = useTranslation(lang);
  const labels = t.chat;
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorCode, setErrorCode] = useState<AiChatErrorCode | null>(null);
  const [failedMessage, setFailedMessage] = useState<string | null>(null);
  const nextMessageId = useRef(0);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'end' });
  }, [messages, loading]);

  const sendMessage = useCallback(
    async (rawMessage: string, addUserMessage = true) => {
      const message = rawMessage.trim();
      if (!message || loading) return;

      if (addUserMessage) {
        setMessages((current) => [
          ...current,
          { id: nextMessageId.current++, role: 'user', text: message },
        ]);
        setDraft('');
      }
      setLoading(true);
      setErrorCode(null);

      try {
        const result = await sendAiChatMessage({ message, language: lang });
        setMessages((current) => [
          ...current,
          { id: nextMessageId.current++, role: 'assistant', text: result.reply },
        ]);
        setFailedMessage(null);
      } catch (error) {
        setFailedMessage(message);
        setErrorCode(getErrorMessage(error));
      } finally {
        setLoading(false);
      }
    },
    [labels.errors, lang, loading],
  );

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendMessage(draft);
  }

  function handleInputKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      if (draft.trim() && !loading) void sendMessage(draft);
    }
  }

  const hasMessages = messages.length > 0;

  return (
    <section className="mx-auto flex h-full min-h-0 w-full max-w-6xl flex-col">
      <header className="chat-header flex shrink-0 items-center gap-3 border-b border-slate-800 px-4 py-2.5 sm:px-6">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
          <Sparkles className="h-4 w-4" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h1 className="text-sm font-semibold tracking-tight text-white">{labels.title}</h1>
          <p className="text-xs text-slate-400">{labels.subtitle}</p>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div
          aria-live="polite"
          aria-relevant="additions text"
          data-testid="ai-chat-conversation"
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6 sm:py-6"
        >
          <div className="mx-auto flex min-h-full w-full max-w-4xl flex-col">
            {!hasMessages ? (
              <div className="my-auto flex flex-col justify-center py-4 text-center">
                <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                  {labels.emptyTitle}
                </h2>
                <p className="mt-2 text-sm text-slate-400">{labels.emptyDescription}</p>
                <div className="mt-6">
                  <h3 className="sr-only">{labels.suggestedQuestionsTitle}</h3>
                  <div className="grid grid-cols-2 gap-2 sm:gap-3">
                    {labels.suggestionLabels.map((label, index) => (
                      <button
                        key={label}
                        type="button"
                        disabled={loading}
                        onClick={() =>
                          void sendMessage(labels.suggestions[SUGGESTION_QUESTION_ORDER[index]])
                        }
                        className="min-w-0 rounded-xl border border-slate-800 bg-slate-900/70 p-2.5 text-start text-xs font-medium text-slate-200 transition hover:border-emerald-500/40 hover:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-400 disabled:cursor-not-allowed disabled:opacity-60 sm:p-3 sm:text-sm"
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-6 py-2">
                {messages.map((message) => {
                  const isUser = message.role === 'user';
                  return (
                    <div
                      key={message.id}
                      className={`flex min-w-0 items-start gap-3 ${
                        isUser ? 'justify-end' : 'justify-start'
                      }`}
                    >
                      {!isUser && (
                        <div
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300"
                          aria-hidden="true"
                        >
                          <Bot className="h-4 w-4" />
                        </div>
                      )}
                      <div
                        className={`min-w-0 max-w-[85%] rounded-2xl px-4 py-3 ${
                          isUser
                            ? 'bg-slate-800/90 text-slate-100'
                            : 'text-slate-100'
                        }`}
                      >
                        <p className="mb-1 text-[11px] font-semibold text-slate-400">
                          {isUser ? labels.userName : labels.assistantName}
                        </p>
                        {isUser ? (
                          <p className="break-words whitespace-pre-wrap text-sm leading-6">
                            {message.text}
                          </p>
                        ) : (
                          <div className="ai-chat-markdown text-sm leading-6">
                            <ReactMarkdown
                              components={markdownComponents}
                              disallowedElements={['img']}
                              skipHtml
                              urlTransform={transformMarkdownUrl}
                            >
                              {message.text}
                            </ReactMarkdown>
                          </div>
                        )}
                      </div>
                      {isUser && (
                        <div
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 text-sky-300"
                          aria-hidden="true"
                        >
                          <UserRound className="h-4 w-4" />
                        </div>
                      )}
                    </div>
                  );
                })}

                {loading && (
                  <div role="status" className="flex items-center gap-3 text-sm text-slate-300">
                    <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
                      <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                    </div>
                    <span>{labels.sending}</span>
                  </div>
                )}

                {errorCode && (
                  <div
                    role="alert"
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-100"
                  >
                    <div className="flex items-start gap-2">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" aria-hidden="true" />
                      <div>
                        <p className="font-semibold">{labels.errorTitle}</p>
                        <p className="mt-1 text-rose-100/80">{labels.errors[errorCode]}</p>
                      </div>
                    </div>
                    {failedMessage && (
                      <button
                        type="button"
                        onClick={() => void sendMessage(failedMessage, false)}
                        disabled={loading}
                        className="rounded-lg border border-rose-300/40 px-3 py-1.5 text-xs font-semibold hover:bg-rose-500/15 focus:outline-none focus:ring-2 focus:ring-rose-300 disabled:opacity-60"
                      >
                        {labels.retry}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        </div>

        <div
          data-testid="ai-chat-composer"
          className="ai-chat-composer shrink-0 border-t border-slate-800 bg-slate-900/80 px-3 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:px-6 sm:py-4 sm:pb-[calc(1rem+env(safe-area-inset-bottom))]"
        >
          <div className="mx-auto max-w-4xl">
            <p className="mb-2 text-[11px] leading-4 text-slate-400">
              {labels.currentDataNotice}
            </p>
            <form
              onSubmit={handleSubmit}
              className="rounded-2xl border border-slate-700 bg-slate-950/70 p-2 shadow-sm transition focus-within:border-emerald-500/70 focus-within:ring-2 focus-within:ring-emerald-500/20"
            >
              <label htmlFor="ai-chat-message" className="sr-only">
                {labels.inputLabel}
              </label>
              <textarea
                id="ai-chat-message"
                value={draft}
                maxLength={1500}
                rows={2}
                placeholder={labels.placeholder}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={handleInputKeyDown}
                disabled={loading}
                className="ai-chat-input w-full resize-none bg-transparent px-2 py-1.5 text-sm leading-5 text-white placeholder-slate-500 focus:outline-none disabled:opacity-60"
              />
              <div className="flex items-center justify-between gap-2 px-1 pt-1">
                <span className="text-xs text-slate-500" aria-live="polite">
                  {labels.characterCount.replace('{count}', String(draft.length))}
                </span>
                <button
                  type="submit"
                  disabled={!draft.trim() || loading}
                  className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-emerald-400 px-3.5 py-2 text-sm font-semibold text-slate-950 transition hover:bg-emerald-300 focus:outline-none focus:ring-2 focus:ring-emerald-300 focus:ring-offset-2 focus:ring-offset-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  {loading ? labels.sending : labels.send}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
