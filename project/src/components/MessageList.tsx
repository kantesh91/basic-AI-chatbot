import { Sparkles, User, Copy, Check } from 'lucide-react';
import { useState } from 'react';
import MarkdownRenderer from './MarkdownRenderer';

export interface ChatMessageData {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  streaming?: boolean;
}

function MessageBubble({ message }: { message: ChatMessageData }) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === 'user';

  const handleCopy = () => {
    navigator.clipboard.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className={`flex gap-4 px-4 py-6 ${isUser ? '' : 'bg-violet-500/5'}`}>
      <div className="flex-shrink-0">
        {isUser ? (
          <div className="w-8 h-8 rounded-full bg-violet-500/20 flex items-center justify-center">
            <User className="w-4.5 h-4.5 text-violet-100" />
          </div>
        ) : (
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center shadow-sm">
            <Sparkles className="w-4.5 h-4.5 text-white" />
          </div>
        )}
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-sm font-semibold text-violet-50">
            {isUser ? 'You' : 'Nova AI'}
          </span>
          {!isUser && message.streaming && (
            <span className="flex gap-1 items-center">
              <span className="w-1.5 h-1.5 rounded-full bg-violet-300 animate-pulse" />
              <span className="text-xs text-violet-200/70">typing...</span>
            </span>
          )}
        </div>
        <div className={isUser ? 'text-sm text-violet-100 leading-relaxed whitespace-pre-wrap' : ''}>
          {isUser ? message.content : <MarkdownRenderer content={message.content} />}
        </div>

        {!isUser && !message.streaming && message.content && (
          <button
            onClick={handleCopy}
            className="mt-2 flex items-center gap-1.5 text-xs text-violet-200/70 hover:text-violet-100 transition-colors"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        )}
      </div>
    </div>
  );
}

export default function MessageList({ messages }: { messages: ChatMessageData[] }) {
  return (
    <div className="divide-y divide-violet-500/10">
      {messages.map((msg) => (
        <MessageBubble key={msg.id} message={msg} />
      ))}
    </div>
  );
}
