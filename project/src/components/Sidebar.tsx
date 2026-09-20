import { useState, useRef, useEffect } from 'react';
import {
  Plus,
  MessageSquare,
  Trash2,
  Pencil,
  Check,
  X,
  Sparkles,
  LogOut,
  PanelLeftClose,
  PanelLeft,
} from 'lucide-react';
import type { Conversation } from '@/lib/types';
import { useAuth } from '@/context/AuthContext';

interface SidebarProps {
  conversations: Conversation[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onNew: () => void;
  onRename: (id: string, title: string) => void;
  onDelete: (id: string) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export default function Sidebar({
  conversations,
  activeId,
  onSelect,
  onNew,
  onRename,
  onDelete,
  collapsed,
  onToggleCollapse,
}: SidebarProps) {
  const { user, signOut } = useAuth();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const editInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editingId && editInputRef.current) {
      editInputRef.current.focus();
      editInputRef.current.select();
    }
  }, [editingId]);

  const startEdit = (conv: Conversation) => {
    setEditingId(conv.id);
    setEditTitle(conv.title);
    setMenuOpenId(null);
  };

  const confirmEdit = () => {
    if (editingId && editTitle.trim()) {
      onRename(editingId, editTitle.trim());
    }
    setEditingId(null);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditTitle('');
  };

  if (collapsed) {
    return (
      <div className="w-14 flex-shrink-0 bg-slate-900/80 border-r border-violet-500/20 flex flex-col items-center py-4 gap-3">
        <button
          onClick={onToggleCollapse}
          className="w-10 h-10 flex items-center justify-center rounded-xl text-violet-200 hover:bg-violet-500/10 transition-colors"
          title="Open sidebar"
        >
          <PanelLeft className="w-5 h-5" />
        </button>
        <button
          onClick={onNew}
          className="w-10 h-10 flex items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-indigo-500 text-white hover:from-violet-500 hover:to-indigo-400 transition-colors"
          title="New chat"
        >
          <Plus className="w-5 h-5" />
        </button>
      </div>
    );
  }

  return (
    <div className="w-72 flex-shrink-0 bg-slate-900/80 border-r border-violet-500/20 flex flex-col h-full">
      <div className="p-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 px-1">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center">
            <Sparkles className="w-4 h-4 text-white" />
          </div>
          <span className="font-semibold text-violet-50 text-sm">Nova AI</span>
        </div>
        <button
          onClick={onToggleCollapse}
          className="w-8 h-8 flex items-center justify-center rounded-lg text-violet-200 hover:bg-violet-500/10 transition-colors"
          title="Collapse sidebar"
        >
          <PanelLeftClose className="w-5 h-5" />
        </button>
      </div>

      <div className="px-3 pb-2">
        <button
          onClick={onNew}
          className="w-full flex items-center gap-2 px-3 py-2.5 text-sm font-medium text-violet-50 bg-slate-800/80 border border-violet-500/20 rounded-xl hover:bg-slate-800 hover:border-violet-400/40 transition-all shadow-sm"
        >
          <Plus className="w-4 h-4" />
          New Chat
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-2 py-2 space-y-0.5">
        {conversations.length === 0 ? (
          <div className="text-center text-xs text-violet-200/65 mt-8 px-4">
            No conversations yet.
            <br />
            Start a new chat to begin.
          </div>
        ) : (
          conversations.map((conv) => (
            <div
              key={conv.id}
              className={`group relative flex items-center gap-2 px-3 py-2.5 rounded-lg cursor-pointer transition-colors ${
                activeId === conv.id
                  ? 'bg-violet-500/15 text-violet-50'
                  : 'text-violet-100/80 hover:bg-slate-800/80'
              }`}
              onClick={() => editingId !== conv.id && onSelect(conv.id)}
            >
              <MessageSquare className="w-4 h-4 flex-shrink-0 opacity-70" />

              {editingId === conv.id ? (
                <div className="flex-1 flex items-center gap-1">
                  <input
                    ref={editInputRef}
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') confirmEdit();
                      if (e.key === 'Escape') cancelEdit();
                    }}
                    onClick={(e) => e.stopPropagation()}
                    className="flex-1 min-w-0 text-sm bg-slate-950 border border-violet-500/30 rounded px-1.5 py-0.5 text-violet-50 focus:outline-none focus:ring-1 focus:ring-violet-400"
                  />
                  <button
                    onClick={(e) => { e.stopPropagation(); confirmEdit(); }}
                    className="text-violet-200 hover:text-white"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={(e) => { e.stopPropagation(); cancelEdit(); }}
                    className="text-violet-300 hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <>
                  <span className="flex-1 text-sm truncate">{conv.title}</span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setMenuOpenId(menuOpenId === conv.id ? null : conv.id);
                    }}
                    className="opacity-0 group-hover:opacity-100 text-violet-300 hover:text-white transition-all p-0.5"
                    title="Options"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  {menuOpenId === conv.id && (
                    <div className="absolute right-0 top-full mt-1 z-20 bg-slate-900 border border-violet-500/20 rounded-lg shadow-lg py-1 min-w-[120px]">
                      <button
                        onClick={(e) => { e.stopPropagation(); startEdit(conv); }}
                        className="w-full flex items-center gap-2 px-3 py-2 text-sm text-violet-100 hover:bg-slate-800"
                      >
                        <Pencil className="w-3.5 h-3.5" /> Rename
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setMenuOpenId(null);
                          onDelete(conv.id);
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-300 hover:bg-red-500/10"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Delete
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          ))
        )}
      </div>

      <div className="border-t border-violet-500/20 p-3">
        <div className="flex items-center gap-3 px-2">
          <div className="w-8 h-8 rounded-full bg-violet-500/20 flex items-center justify-center text-xs font-semibold text-violet-100 flex-shrink-0">
            {user?.email?.[0]?.toUpperCase() ?? 'U'}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-xs font-medium text-violet-100 truncate">{user?.email}</div>
          </div>
          <button
            onClick={signOut}
            className="w-8 h-8 flex items-center justify-center rounded-lg text-violet-200 hover:bg-violet-500/10 transition-colors flex-shrink-0"
            title="Sign out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
