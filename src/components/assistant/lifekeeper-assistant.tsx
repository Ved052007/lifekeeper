'use client';

import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import type { Route } from 'next';
import { useAuth } from '@clerk/nextjs';
import { useQueryClient } from '@tanstack/react-query';
import { DASHBOARD_OVERVIEW_QUERY_KEY } from '@/lib/queries/dashboard-overview';
import { RECORDS_SUMMARY_QUERY_KEY } from '@/lib/queries/records-summary';
import {
  Sparkles,
  CreditCard,
  Calendar,
  FileText,
  Zap,
  Plus,
  Trash2,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  History,
  Send,
  RefreshCw,
  Layers,
  Laptop,
  Check,
  X,
  AlertCircle,
  MessageSquare,
} from 'lucide-react';
import type {
  AssistantMessage,
  RecordCitation,
  DocumentCitation,
  PendingConfirmation,
} from '@/lib/ai/assistant/types';

interface ConversationItem {
  id: string;
  title: string;
  updatedAt: string;
}

interface LifekeeperAssistantProps {
  initialDocumentId?: string | null;
  initialPrompt?: string | null;
  organizationId?: string | null;
}

const SUGGESTED_PROMPTS = [
  {
    icon: Laptop,
    label: 'When does my laptop warranty expire?',
    category: 'Warranties',
  },
  {
    icon: CreditCard,
    label: 'How much do I spend on subscriptions each month?',
    category: 'Finance',
  },
  {
    icon: Calendar,
    label: 'Which bills are due next week?',
    category: 'Bills',
  },
  {
    icon: FileText,
    label: 'Summarize my insurance policy.',
    category: 'Documents',
  },
  {
    icon: Zap,
    label: 'Find my latest electricity bill.',
    category: 'Utilities',
  },
  {
    icon: AlertCircle,
    label: 'Which subscriptions may be duplicates?',
    category: 'Audit',
  },
];

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const tokenRegex = /(\*\*[^*]+\*\*|\[[^\]]+\]\(\/[^)\s]+\))/g;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={`b_${keyIdx++}`} className="font-semibold">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('[')) {
      const linkMatch = token.match(/^\[([^\]]+)\]\((\/[^)\s]+)\)$/);
      if (linkMatch) {
        parts.push(
          <Link
            key={`l_${keyIdx++}`}
            href={linkMatch[2] as Route}
            className="underline decoration-forest/40 hover:text-forest font-medium"
          >
            {linkMatch[1]}
          </Link>
        );
      } else {
        parts.push(token);
      }
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

function renderMessageContent(text: string): React.ReactNode {
  const lines = text.split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  let listItems: React.ReactNode[] = [];
  let keyCounter = 0;

  const flushList = () => {
    if (listItems.length > 0) {
      blocks.push(
        <ul key={`ul_${keyCounter++}`} className="list-disc pl-5 space-y-1 my-1.5">
          {listItems}
        </ul>
      );
      listItems = [];
    }
  };

  for (const line of lines) {
    const bulletMatch = line.match(/^\s*[-*]\s+(.*)$/);
    const headingMatch = line.match(/^\s{0,3}#{1,4}\s+(.*)$/);
    if (bulletMatch) {
      listItems.push(
        <li key={`li_${keyCounter++}`}>{renderInlineMarkdown(bulletMatch[1])}</li>
      );
    } else if (headingMatch) {
      flushList();
      blocks.push(
        <div key={`h_${keyCounter++}`} className="font-semibold text-foreground mt-2 mb-1">
          {renderInlineMarkdown(headingMatch[1])}
        </div>
      );
    } else {
      flushList();
      if (line.trim() === '') {
        blocks.push(<div key={`sp_${keyCounter++}`} className="h-2" />);
      } else {
        blocks.push(
          <p key={`p_${keyCounter++}`} className="leading-relaxed">
            {renderInlineMarkdown(line)}
          </p>
        );
      }
    }
  }
  flushList();

  return <div className="space-y-1">{blocks}</div>;
}

export function LifekeeperAssistant({
  initialDocumentId: _initialDocumentId,
  initialPrompt,
  organizationId: _organizationId,
}: LifekeeperAssistantProps) {
  const { isLoaded, userId } = useAuth();
  const queryClient = useQueryClient();
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [currentConversationId, setCurrentConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [executingConfirmationId, setExecutingConfirmationId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const initialPromptSentRef = useRef(false);
  const lastPromptRef = useRef<string>('');

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  // Load conversation history on mount
  const refreshConversations = useCallback(async () => {
    if (!userId) return;
    try {
      const res = await fetch('/api/v1/conversations');
      if (res.ok) {
        const data = await res.json();
        if (data.conversations) {
          setConversations(data.conversations);
        }
      }
    } catch (e) {
      console.warn('Failed to load conversations:', e);
    }
  }, [userId]);

  useEffect(() => {
    if (!isLoaded || !userId) return;
    let active = true;
    const run = async () => {
      try {
        const res = await fetch('/api/v1/conversations');
        if (res.ok && active) {
          const data = await res.json();
          if (data.conversations && active) {
            setConversations(data.conversations);
          }
        }
      } catch (e) {
        console.warn('Failed to load conversations:', e);
      }
    };
    run();
    return () => {
      active = false;
    };
  }, [isLoaded, userId]);

  // Send message
  const handleSendMessage = useCallback(
    async (textToSend?: string) => {
      const text = (textToSend || inputValue).trim();
      if (!text || isLoading) return;

      lastPromptRef.current = text;
      setError(null);
      setInputValue('');

      const userMessage: AssistantMessage = {
        id: `usr_${Date.now()}`,
        role: 'user',
        content: text,
        createdAt: new Date().toISOString(),
      };

      const newMessages = [...messages, userMessage];
      setMessages(newMessages);
      setIsLoading(true);

      try {
        const response = await fetch('/api/v1/ai/assistant', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: newMessages.map(m => ({ role: m.role, content: m.content })),
            conversationId: currentConversationId || undefined,
          }),
        });

        if (!response.ok) {
          const errData = (await response.json().catch(() => ({}))) as { error?: string };
          throw new Error(errData.error || `Server responded with ${response.status}`);
        }

        const data = await response.json();
        if (data.success && data.message) {
          setMessages(prev => [...prev, data.message]);

          if (data.conversationId && !currentConversationId) {
            setCurrentConversationId(data.conversationId);
            refreshConversations();
          } else if (!currentConversationId) {
            try {
              const saveRes = await fetch('/api/v1/conversations', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  title: text.slice(0, 45) + (text.length > 45 ? '...' : ''),
                  messages: [...newMessages, data.message],
                }),
              });
              if (saveRes.ok) {
                const saveData = await saveRes.json();
                if (saveData.conversation?.id) {
                  setCurrentConversationId(saveData.conversation.id);
                  refreshConversations();
                }
              }
            } catch (saveErr) {
              console.warn('Auto-save conversation notice:', saveErr);
            }
          }
        }
      } catch (err: unknown) {
        console.error('Failed to send message:', err);
        const errMsg = err instanceof Error ? err.message : 'Failed to get answer from Life Assistant. Please retry.';
        setError(errMsg);
      } finally {
        setIsLoading(false);
      }
    },
    [inputValue, isLoading, messages, currentConversationId, refreshConversations]
  );

  // Handle initial prompt from query params
  useEffect(() => {
    if (initialPrompt && !initialPromptSentRef.current) {
      initialPromptSentRef.current = true;
      handleSendMessage(initialPrompt);
    }
  }, [initialPrompt, handleSendMessage]);

  // Load a specific conversation
  const loadConversation = async (id: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/conversations/${id}`);
      if (res.ok) {
        const data = await res.json();
        if (data.conversation && Array.isArray(data.conversation.messages)) {
          setMessages(
            data.conversation.messages.map((m: AssistantMessage, idx: number) => ({
              ...m,
              id: m.id || `hist_${id}_${idx}`,
            }))
          );
          setCurrentConversationId(id);
        }
      }
    } catch (e) {
      console.error('Failed to load conversation:', e);
      setError('Failed to load conversation');
    } finally {
      setIsLoading(false);
    }
  };

  // Start new conversation
  const startNewConversation = () => {
    setCurrentConversationId(null);
    setMessages([]);
    setError(null);
    if (inputRef.current) inputRef.current.focus();
  };

  // Delete conversation
  const deleteConversation = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const res = await fetch(`/api/v1/conversations/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setConversations(prev => prev.filter(c => c.id !== id));
        if (currentConversationId === id) {
          startNewConversation();
        }
      }
    } catch (err) {
      console.error('Failed to delete conversation:', err);
    }
  };

  // Confirm Tool Execution
  const handleConfirmTool = async (confirmation: PendingConfirmation, messageId: string) => {
    setExecutingConfirmationId(confirmation.id);
    setError(null);
    try {
      const res = await fetch('/api/v1/ai/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'confirm_tool',
          confirmationId: confirmation.id,
          toolName: confirmation.toolName,
          payload: confirmation.payload,
          conversationId: currentConversationId,
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok || !data) throw new Error(data?.error ?? 'Unable to confirm this action.');
      if (data.success && data.message) {
        setMessages(prev => {
          const updated = prev.map(m => m.id === messageId && m.pendingConfirmation
            ? { ...m, pendingConfirmation: { ...m.pendingConfirmation, status: 'confirmed' as const } } : m);
          return updated.some(m => m.id === data.message.id) ? updated : updated.concat(data.message);
        });
        void queryClient.invalidateQueries({ queryKey: DASHBOARD_OVERVIEW_QUERY_KEY });
        void queryClient.invalidateQueries({ queryKey: RECORDS_SUMMARY_QUERY_KEY });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Action execution failed';
      setError(msg);
    } finally {
      setExecutingConfirmationId(null);
    }
  };

  // Cancel Tool Execution
  const handleCancelTool = async (confirmationId: string, messageId: string) => {
    setExecutingConfirmationId(confirmationId);
    setError(null);
    try {
      const res = await fetch('/api/v1/ai/assistant', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'cancel_tool', confirmationId }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? 'Unable to cancel this action.');
      setMessages(prev => prev.map(m => m.id === messageId && m.pendingConfirmation
        ? { ...m, pendingConfirmation: { ...m.pendingConfirmation, status: 'cancelled' as const } } : m));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to cancel this action.');
    } finally {
      setExecutingConfirmationId(null);
    }
  };

  const history = (
    <>
      <div className="flex h-14 items-center border-b border-border px-4 text-sm font-semibold">Conversations</div>
        <div className="p-3">
          <button
            onClick={() => { startNewConversation(); setIsHistoryOpen(false); }}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-forest text-forest-foreground hover:bg-forest/90 transition-colors text-sm font-medium shadow-sm"
          >
            <Plus className="w-4 h-4" />
            New Conversation
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-2.5 py-2 space-y-1">
          {conversations.length === 0 ? (
            <div className="p-4 text-center text-xs text-muted-foreground">
              No previous conversations yet.
            </div>
          ) : (
            conversations.map(conv => {
              const isSelected = currentConversationId === conv.id;
              return (
                <div
                  key={conv.id}
                  className={`group flex items-center gap-1 rounded-lg transition-colors ${
                    isSelected
                      ? 'bg-sage/50 text-forest border border-forest/20'
                      : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground border border-transparent'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      loadConversation(conv.id);
                      setIsHistoryOpen(false);
                    }}
                    className="flex items-center gap-2 flex-1 min-w-0 px-2.5 py-2 text-left text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-forest/30 rounded-lg"
                  >
                    <MessageSquare
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isSelected ? 'text-forest' : 'text-muted-foreground/70 group-hover:text-foreground'
                      }`}
                    />
                    <span className={`truncate ${isSelected ? 'font-medium' : ''}`}>
                      {conv.title || 'Conversation'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={e => deleteConversation(conv.id, e)}
                    className="opacity-0 group-hover:opacity-100 focus:opacity-100 text-muted-foreground hover:text-red-500 p-1.5 mr-1 rounded-md transition-opacity"
                    title="Delete conversation"
                    aria-label="Delete conversation"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>
    </>
  );

  return (
    <div className="flex h-full w-full overflow-hidden bg-background">
      <aside aria-label="Conversation history" className="hidden w-52 shrink-0 flex-col border-r border-border bg-card xl:flex">
        {history}
      </aside>
      {/* Main Assistant Chat View */}
      <div className="flex-1 flex flex-col h-full min-w-0 overflow-hidden bg-muted/10">
        {/* Assistant Header */}
        <div className="h-14 border-b border-border bg-card px-4 sm:px-6 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <Sheet open={isHistoryOpen} onOpenChange={setIsHistoryOpen}>
              <SheetTrigger asChild>
                <button type="button" aria-label="Open conversation history" className="grid size-11 place-items-center rounded-md text-primary hover:bg-accent xl:hidden">
                  <History className="size-5" aria-hidden="true" />
                </button>
              </SheetTrigger>
              <SheetContent side="left" aria-describedby={undefined} className="flex w-[min(20rem,90vw)] flex-col gap-0 bg-card p-0">
                <SheetTitle className="sr-only">Conversation history</SheetTitle>
                {history}
              </SheetContent>
            </Sheet>
            <div className="w-8 h-8 rounded-lg bg-forest/10 border border-forest/20 flex items-center justify-center text-forest shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <h1 className="font-serif text-sm md:text-base font-normal text-foreground truncate">
              AI Assistant
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href={'/records' as Route}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors border border-border"
            >
              <Layers className="w-3.5 h-3.5" />
              Vault Records
            </Link>
            <button
              type="button"
              onClick={startNewConversation}
              className="xl:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium bg-forest text-forest-foreground hover:bg-forest/90 transition-colors shadow-sm"
              aria-label="New conversation"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New</span>
            </button>
          </div>
        </div>

        {/* Message Stream */}
        <div className="flex-1 overflow-y-auto px-4 py-5 md:px-6 md:py-6 space-y-6">
          {messages.length === 0 ? (
            /* Empty State: Welcome Hero & Suggested Questions */
            <div className="max-w-2xl mx-auto py-4 md:py-6 space-y-6">
              <div className="text-center space-y-3">
                <div className="inline-flex p-3 rounded-2xl bg-forest/10 text-forest border border-forest/20 mb-1">
                  <Sparkles className="w-7 h-7" />
                </div>
                <h2 className="font-serif text-2xl font-normal text-foreground">
                  How can Lifekeeper assist you today?
                </h2>
                <p className="text-sm text-muted-foreground max-w-md mx-auto">
                  Ask questions across your entire vault—including policies, warranties, utility bills,
                  subscriptions, receipts, and timeline reminders.
                </p>
              </div>

              {/* Suggested Questions Grid */}
              <div className="space-y-2">
                <div className="px-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Suggested Queries
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {SUGGESTED_PROMPTS.map((item, idx) => {
                    const IconComponent = item.icon;
                    return (
                      <button
                        type="button"
                        key={idx}
                        onClick={() => handleSendMessage(item.label)}
                        className="group flex items-start gap-3 p-3.5 rounded-xl border border-border bg-card hover:border-forest/40 hover:bg-sage/10 transition-all text-left shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-forest/30"
                      >
                        <div className="p-2 rounded-lg bg-muted group-hover:bg-forest/10 group-hover:text-forest text-muted-foreground transition-colors shrink-0">
                          <IconComponent className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-medium text-foreground group-hover:text-forest transition-colors line-clamp-2">
                            {item.label}
                          </div>
                          <div className="text-[10px] text-muted-foreground mt-0.5">
                            {item.category}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            /* Messages List */
            <div className="max-w-3xl mx-auto space-y-6">
              {messages.map((msg, msgIdx) => (
                <div
                  key={msg.id ? `${msg.id}-${msgIdx}` : `msg-${msgIdx}`}
                  className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  {/* Sender Label */}
                  <div className="flex items-center gap-1.5 mb-1 px-1 text-[11px] text-muted-foreground">
                    {msg.role === 'user' ? (
                      <span>You</span>
                    ) : (
                      <>
                        <Sparkles className="w-3 h-3 text-forest" />
                        <span className="font-medium text-foreground">Lifekeeper Assistant</span>
                      </>
                    )}
                  </div>

                  {/* Message Bubble */}
                  <div
                    className={`rounded-2xl p-4 max-w-2xl text-sm leading-relaxed shadow-sm ${
                      msg.role === 'user'
                        ? 'bg-forest text-white rounded-br-sm'
                        : 'bg-card border border-border text-foreground rounded-bl-sm space-y-3'
                    }`}
                  >
                    {/* Message Body */}
                    <div className="text-sm leading-relaxed">
                      {msg.role === 'assistant' ? (
                        renderMessageContent(msg.content)
                      ) : (
                        <div className="whitespace-pre-wrap">{msg.content}</div>
                      )}
                    </div>

                    {/* Tool Activity Indicators */}
                    {msg.toolActivities && msg.toolActivities.length > 0 && (
                      <div className="pt-2 border-t border-border/60 flex flex-wrap gap-1.5">
                        {msg.toolActivities.map((act, actIdx) => (
                          <div
                            key={act.id ? `${act.id}-${actIdx}` : `act-${actIdx}`}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] bg-muted/80 text-muted-foreground border border-border/50"
                          >
                            <CheckCircle2 className="w-3 h-3 text-forest" />
                            <span>{act.label}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Linked Records Cards */}
                    {msg.linkedRecords && msg.linkedRecords.length > 0 && (
                      <div className="pt-2 border-t border-border/60 space-y-1.5">
                        <div className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                          Linked Personal Records
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {msg.linkedRecords.map((rec, rIdx) => (
                            <Link
                              key={rIdx}
                              href={rec.url as Route}
                              className="flex items-center justify-between p-2 rounded-lg bg-muted/40 hover:bg-sage/20 border border-border hover:border-forest/30 transition-colors group"
                            >
                              <div className="min-w-0 pr-2">
                                <div className="text-xs font-medium text-foreground group-hover:text-forest truncate">
                                  {rec.title}
                                </div>
                                <div className="text-[10px] text-muted-foreground truncate">
                                  {rec.subtitle || rec.recordType}
                                </div>
                              </div>
                              <ExternalLink className="w-3.5 h-3.5 text-muted-foreground group-hover:text-forest shrink-0" />
                            </Link>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Source Citations */}
                    {msg.citations && msg.citations.length > 0 && (
                      <div className="pt-2 border-t border-border/60 space-y-1.5">
                        <div className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                          Source Citations
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {msg.citations.map((cite, cIdx) => {
                            const isDoc = cite.type === 'document';
                            return (
                              <Link
                                key={cIdx}
                                href={cite.url as Route}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs bg-sage/30 hover:bg-sage/50 text-forest border border-forest/20 transition-colors"
                              >
                                {isDoc ? <FileText className="w-3 h-3" /> : <Layers className="w-3 h-3" />}
                                <span className="font-medium truncate max-w-[200px]">
                                  {isDoc ? (cite as DocumentCitation).documentName : (cite as RecordCitation).title}
                                </span>
                                <ExternalLink className="w-2.5 h-2.5 opacity-60" />
                              </Link>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Interactive Action Confirmation Card */}
                    {msg.pendingConfirmation && (
                      <div
                        className={`mt-3 p-3.5 rounded-xl border ${
                          msg.pendingConfirmation.status === 'confirmed'
                            ? 'bg-sage/20 border-forest/30'
                            : msg.pendingConfirmation.status === 'cancelled'
                            ? 'bg-muted/30 border-border opacity-70'
                            : 'bg-amber-500/10 border-amber-500/30'
                        } space-y-2.5`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <AlertCircle
                              className={`w-4 h-4 ${
                                msg.pendingConfirmation.status === 'confirmed'
                                  ? 'text-forest'
                                  : msg.pendingConfirmation.status === 'cancelled'
                                  ? 'text-muted-foreground'
                                  : 'text-amber-600 dark:text-amber-400'
                              }`}
                            />
                            <span className="text-xs font-semibold text-foreground">
                              {msg.pendingConfirmation.title}
                            </span>
                          </div>
                          <span className="text-[10px] font-medium uppercase tracking-wider px-2 py-0.5 rounded-full bg-card border border-border">
                            {msg.pendingConfirmation.status}
                          </span>
                        </div>

                        <p className="text-xs text-muted-foreground">
                          {msg.pendingConfirmation.description}
                        </p>

                        {msg.pendingConfirmation.toolName === 'create_reminders_batch' &&
                          Array.isArray(msg.pendingConfirmation.payload?.reminders) && (
                            <ul className="max-h-40 overflow-y-auto space-y-1 rounded-md border border-border/70 bg-background/70 p-2 text-[11px] text-foreground">
                              {(msg.pendingConfirmation.payload.reminders as Array<{ title: string; dueDate: string; category: string }>).map(
                                (item, idx) => (
                                  <li key={`${item.title}-${idx}`} className="flex items-center justify-between gap-2">
                                    <span className="truncate font-medium">{item.title}</span>
                                    <span className="shrink-0 font-mono text-muted-foreground">{item.dueDate.slice(0, 10)}</span>
                                  </li>
                                )
                              )}
                            </ul>
                          )}

                        {msg.pendingConfirmation.status === 'pending' && !msg.pendingConfirmation.expiresAt && (
                          <p className="text-xs text-muted-foreground">Ask the assistant to review this action again.</p>
                        )}
                        {msg.pendingConfirmation.status === 'pending' && msg.pendingConfirmation.expiresAt && (
                          <div className="flex items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => handleConfirmTool(msg.pendingConfirmation!, msg.id)}
                              disabled={executingConfirmationId === msg.pendingConfirmation.id}
                              className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-forest text-forest-foreground hover:bg-forest/90 text-xs font-medium transition-colors shadow-sm disabled:opacity-50"
                            >
                              <Check className="w-3.5 h-3.5" />
                              {executingConfirmationId === msg.pendingConfirmation.id
                                ? 'Executing...'
                                : 'Confirm & Execute'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCancelTool(msg.pendingConfirmation!.id, msg.id)}
                              disabled={executingConfirmationId === msg.pendingConfirmation.id}
                              className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-card border border-border hover:bg-muted text-muted-foreground hover:text-foreground text-xs font-medium transition-colors"
                            >
                              <X className="w-3.5 h-3.5" />
                              Cancel
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {/* Loading State */}
              {isLoading && (
                <div className="flex items-start gap-2">
                  <div className="w-7 h-7 rounded-lg bg-forest/10 border border-forest/20 flex items-center justify-center text-forest mt-1">
                    <Sparkles className="w-3.5 h-3.5 animate-pulse" />
                  </div>
                  <div className="bg-card border border-border rounded-lg rounded-bl-sm p-4 text-xs text-muted-foreground space-y-2">
                    <div className="flex items-center gap-2">
                      <RefreshCw className="w-3.5 h-3.5 animate-spin text-forest" />
                      <span>Reviewing vault documents and records...</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Error State */}
              {error && (
                <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 text-xs flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>
                      {error.toLowerCase().includes('limit') || error.toLowerCase().includes('quota')
                        ? `${error}. Upgrade your Lifekeeper tier to unlock higher monthly allowances.`
                        : error}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {(error.toLowerCase().includes('limit') || error.toLowerCase().includes('quota')) && (
                      <a
                        href="/settings"
                        className="px-2.5 py-1 rounded-md bg-card border border-red-500/30 text-xs font-medium hover:bg-red-500/10 text-foreground"
                      >
                        Manage Quota
                      </a>
                    )}
                    <button
                      onClick={() => handleSendMessage(lastPromptRef.current)}
                      className="px-2.5 py-1 rounded-md bg-card border border-red-500/30 text-xs font-medium hover:bg-red-500/10"
                    >
                      Retry
                    </button>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Input Bar */}
        <div className="p-3 md:p-4 border-t border-border bg-card shrink-0">
          <div className="max-w-3xl mx-auto space-y-2">
            {/* Quick Follow-up Chips */}
            {messages.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs no-scrollbar">
                <span className="text-[11px] text-muted-foreground shrink-0">Quick ask:</span>
                <button
                  onClick={() => handleSendMessage('Which subscriptions may be duplicates?')}
                  className="px-2.5 py-1 rounded-full bg-muted/60 hover:bg-muted text-muted-foreground hover:text-foreground text-[11px] shrink-0 border border-border transition-colors"
                >
                  Duplicates check
                </button>
                <button
                  onClick={() => handleSendMessage('Which bills are due next week?')}
                  className="px-2.5 py-1 rounded-full bg-muted/60 hover:bg-muted text-muted-foreground hover:text-foreground text-[11px] shrink-0 border border-border transition-colors"
                >
                  Upcoming bills
                </button>
                <button
                  onClick={() => handleSendMessage('When does my laptop warranty expire?')}
                  className="px-2.5 py-1 rounded-full bg-muted/60 hover:bg-muted text-muted-foreground hover:text-foreground text-[11px] shrink-0 border border-border transition-colors"
                >
                  Laptop warranty
                </button>
              </div>
            )}

            {/* Input Form */}
            <form
              onSubmit={e => {
                e.preventDefault();
                handleSendMessage();
              }}
              className="flex items-center gap-2 bg-background border border-border focus-within:border-forest/60 focus-within:ring-2 focus-within:ring-forest/15 rounded-lg px-3.5 py-2 transition-colors"
            >
              <textarea aria-label="Message for the assistant"
                ref={inputRef}
                value={inputValue}
                onChange={e => setInputValue(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage();
                  }
                }}
                placeholder="Ask about policies, warranties, electricity bills, subscription spending..."
                rows={1}
                className="flex-1 bg-transparent border-0 outline-none focus:outline-none focus-visible:outline-none focus:ring-0 text-sm resize-none py-1 placeholder:text-muted-foreground max-h-32"
              />
              <button
                type="submit"
                disabled={!inputValue.trim() || isLoading}
                className="p-2 rounded-lg bg-forest text-forest-foreground hover:bg-forest/90 transition-colors disabled:opacity-40 disabled:cursor-not-allowed shrink-0 shadow-sm"
                title="Send query"
                aria-label="Send query"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>

            <div className="text-center text-xs text-muted-foreground">
              Press Enter to send · Shift+Enter for a new line
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
