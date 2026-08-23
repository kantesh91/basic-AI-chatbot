import { useState, useEffect, useRef } from 'react';
import { Sparkles, Lightbulb, Code2, BookOpen, PenLine } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { Conversation, Message, ChatMessage } from '@/lib/types';
import Sidebar from './Sidebar';
import MessageList, { type ChatMessageData } from './MessageList';
import MessageInput from './MessageInput';

const LOCAL_AI_URL = import.meta.env.VITE_LOCAL_AI_URL || 'http://127.0.0.1:3001';

const SUGGESTIONS = [
  { icon: Lightbulb, title: 'Brainstorm ideas', prompt: 'Give me 5 creative ideas for a weekend project' },
  { icon: Code2, title: 'Write code', prompt: 'Write a Python function to check if a number is prime' },
  { icon: BookOpen, title: 'Explain a concept', prompt: 'Explain how machine learning works in simple terms' },
  { icon: PenLine, title: 'Help me write', prompt: 'Help me write a professional email to schedule a meeting' },
];

export default function ChatScreen() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessageData[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [loadingConvs, setLoadingConvs] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Load conversations
  useEffect(() => {
    loadConversations();
  }, []);

  // Persist active conversation ID
  useEffect(() => {
    const saved = localStorage.getItem('activeConversationId');
    if (saved && conversations.some((c) => c.id === saved)) {
      setActiveId(saved);
    }
  }, [conversations]);

  useEffect(() => {
    if (activeId) {
      localStorage.setItem('activeConversationId', activeId);
    }
  }, [activeId]);

  const loadConversations = async () => {
    setLoadingConvs(true);
    const { data, error } = await supabase
      .from('conversations')
      .select('*')
      .order('updated_at', { ascending: false });

    if (error) {
      setError('Failed to load conversations');
      setLoadingConvs(false);
      return;
    }

    setConversations(data || []);
    setLoadingConvs(false);
  };

  // Load messages when active conversation changes
  useEffect(() => {
    if (!activeId) {
      setMessages([]);
      return;
    }
    loadMessages(activeId);
  }, [activeId]);

  const loadMessages = async (convId: string) => {
    setLoadingMsgs(true);
    const { data, error } = await supabase
      .from('messages')
      .select('*')
      .eq('conversation_id', convId)
      .order('created_at', { ascending: true });

    if (error) {
      setError('Failed to load messages');
      setLoadingMsgs(false);
      return;
    }

    setMessages(
      (data || []).map((m: Message) => ({
        id: m.id,
        role: m.role,
        content: m.content,
      }))
    );
    setLoadingMsgs(false);
  };

  const handleNewChat = () => {
    setActiveId(null);
    setMessages([]);
    setError(null);
    localStorage.removeItem('activeConversationId');
  };

  const handleSelectConversation = (id: string) => {
    setActiveId(id);
    setError(null);
  };

  const handleRename = async (id: string, title: string) => {
    const { error } = await supabase
      .from('conversations')
      .update({ title })
      .eq('id', id);

    if (error) {
      setError('Failed to rename conversation');
      return;
    }

    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, title } : c))
    );
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from('conversations').delete().eq('id', id);

    if (error) {
      setError('Failed to delete conversation');
      return;
    }

    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (activeId === id) {
      handleNewChat();
    }
  };

  const generateTitle = async (firstMessage: string): Promise<string> => {
    try {
      const response = await fetch(`${LOCAL_AI_URL}/api/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messages: [{ role: 'user', content: firstMessage }],
          generateTitle: true,
        }),
      });

      if (!response.ok) return 'New chat';
      const data = await response.json();
      return data.title || 'New chat';
    } catch {
      return 'New chat';
    }
  };

  const handleSend = async (text: string) => {
    if (isStreaming) return;
    setError(null);

    // Create conversation if none active
    let convId = activeId;
    let isNewConversation = false;

    if (!convId) {
      const { data: newConv, error: convError } = await supabase
        .from('conversations')
        .insert({ title: 'New chat' })
        .select()
        .single();

      if (convError || !newConv) {
        setError('Failed to create conversation');
        return;
      }

      convId = newConv.id;
      isNewConversation = true;
      setConversations((prev) => [newConv, ...prev]);
      setActiveId(convId);
    }

    // Add user message to DB
    const { data: userMsg, error: msgError } = await supabase
      .from('messages')
      .insert({
        conversation_id: convId,
        role: 'user',
        content: text,
      })
      .select()
      .single();

    if (msgError || !userMsg) {
      setError('Failed to save message');
      return;
    }

    // Add user message to UI
    const userChatMsg: ChatMessageData = {
      id: userMsg.id,
      role: 'user',
      content: text,
    };

    // Add placeholder assistant message
    const assistantId = `temp-${Date.now()}`;
    const assistantMsg: ChatMessageData = {
      id: assistantId,
      role: 'assistant',
      content: '',
      streaming: true,
    };

    setMessages((prev) => [...prev, userChatMsg, assistantMsg]);
    setIsStreaming(true);

    // Build message history for the local model
    const history: ChatMessage[] = [
      ...messages.map((m) => ({ role: m.role, content: m.content })),
      { role: 'user' as const, content: text },
    ];

    // Stream the response
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await fetch(`${LOCAL_AI_URL}/api/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ messages: history }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || `Request failed (${response.status})`);
      }

      const reader = response.body!.getReader();
      const decoder = new TextDecoder();
      let fullContent = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        fullContent += chunk;

        // Update the assistant message in place
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, content: fullContent } : m
          )
        );
      }

      // Mark streaming as done
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId ? { ...m, content: fullContent, streaming: false } : m
        )
      );

      // Save assistant message to DB
      const { error: saveError } = await supabase
        .from('messages')
        .insert({
          conversation_id: convId,
          role: 'assistant',
          content: fullContent,
        });

      if (saveError) {
        setError('Reply received but failed to save');
      }

      // Update conversation's updated_at
      await supabase
        .from('conversations')
        .update({ updated_at: new Date().toISOString() })
        .eq('id', convId);

      // Auto-generate title for new conversations
      if (isNewConversation) {
        const title = await generateTitle(text);
        await supabase.from('conversations').update({ title }).eq('id', convId);
        setConversations((prev) =>
          prev.map((c) => (c.id === convId ? { ...c, title } : c))
        );
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        // User stopped generation - save partial content
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, streaming: false } : m
          )
        );
        const currentContent = messages.find((m) => m.id === assistantId)?.content;
        if (currentContent) {
          await supabase.from('messages').insert({
            conversation_id: convId,
            role: 'assistant',
            content: currentContent,
          });
        }
      } else {
        setError(err instanceof Error ? err.message : 'Failed to get response');
        setMessages((prev) => prev.filter((m) => m.id !== assistantId));
      }
    } finally {
      setIsStreaming(false);
      abortRef.current = null;
      // Reload conversations to update order
      loadConversations();
    }
  };

  const handleStop = () => {
    abortRef.current?.abort();
  };

  const handleSuggestion = (prompt: string) => {
    handleSend(prompt);
  };

  return (
    <div className="flex h-screen bg-white overflow-hidden">
      <Sidebar
        conversations={conversations}
        activeId={activeId}
        onSelect={handleSelectConversation}
        onNew={handleNewChat}
        onRename={handleRename}
        onDelete={handleDelete}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
      />

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-3 border-b border-slate-200/80 bg-white/80 backdrop-blur-sm">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-slate-800">
              {conversations.find((c) => c.id === activeId)?.title || 'New Chat'}
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <div className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            <span>Local AI · llama3.2</span>
          </div>
        </div>

        {/* Messages or Empty State */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto">
          {loadingMsgs ? (
            <div className="flex items-center justify-center h-full">
              <div className="flex flex-col items-center gap-3 text-slate-400">
                <Sparkles className="w-8 h-8 animate-pulse" />
                <span className="text-sm">Loading messages...</span>
              </div>
            </div>
          ) : messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full px-4">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-slate-800 to-slate-600 flex items-center justify-center shadow-lg shadow-slate-300/40 mb-5">
                <Sparkles className="w-8 h-8 text-white" />
              </div>
              <h2 className="text-2xl font-bold text-slate-900 mb-1.5">How can I help you today?</h2>
              <p className="text-sm text-slate-500 mb-8">Ask me anything - I'm here to help.</p>

              {/* Suggestion Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-2xl w-full">
                {SUGGESTIONS.map((s, idx) => {
                  const Icon = s.icon;
                  return (
                    <button
                      key={idx}
                      onClick={() => handleSuggestion(s.prompt)}
                      disabled={isStreaming}
                      className="flex items-start gap-3 p-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 transition-all text-left disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
                    >
                      <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center flex-shrink-0">
                        <Icon className="w-4 h-4 text-slate-600" />
                      </div>
                      <div>
                        <div className="text-sm font-medium text-slate-800">{s.title}</div>
                        <div className="text-xs text-slate-500 mt-0.5 line-clamp-2">{s.prompt}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="max-w-3xl mx-auto py-4">
              <MessageList messages={messages} />
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Error Banner */}
        {error && (
          <div className="px-4 py-2.5 bg-red-50 border-t border-red-200/60 text-sm text-red-600 text-center">
            {error}
            <button onClick={() => setError(null)} className="ml-2 underline">Dismiss</button>
          </div>
        )}

        {/* Input */}
        <MessageInput
          onSend={handleSend}
          onStop={handleStop}
          isStreaming={isStreaming}
          disabled={loadingMsgs}
        />
      </div>
    </div>
  );
}
