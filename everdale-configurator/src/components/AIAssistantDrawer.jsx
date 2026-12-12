import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowUpRight,
  CheckCircle2,
  Loader2,
  RotateCcw,
  Send,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';

import { getPdpTemplate } from '../config/pdpTemplates';

export default function AIAssistantDrawer({
  config,
  product = null,
  activeVariant = null,
  onClose,
  onApplyToolCalls,
  onShowToast,
}) {
  const productId = product?.id || config?.product || 'everdale-vanity';
  const isRoslin = productId === 'roslin-series';
  const templateSpec = getPdpTemplate(productId);
  const starterChips = templateSpec.aiStarterPrompts;
  const brandLabel = isRoslin ? 'St. Paul® Roslin AI Concierge' : 'Everdale AI Concierge';

  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      content: isRoslin
        ? 'Welcome to St. Paul® Roslin AI Concierge. Ask me to configure cabinet size (30″/36″/48″), finish, preview tops/mirrors, Day/Night lighting, or open doors & drawers live.'
        : 'Welcome to Everdale AI Concierge. Describe your bathroom layout, style, lighting mood, or target budget and I will configure the 3D showroom live.',
      badges: [],
    },
  ]);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const scrollRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isSending]);

  const sendPrompt = async (promptText) => {
    const trimmed = (promptText || '').trim();
    if (!trimmed || isSending) return;

    const userMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
    };

    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    setInput('');
    setIsSending(true);

    try {
      const apiMessages = nextMessages
        .filter((m) => m.id !== 'welcome')
        .map((m) => ({ role: m.role, content: m.content }));

      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: apiMessages,
          currentConfig: config,
        }),
      });

      if (!res.ok) {
        throw new Error(`Assistant request failed (${res.status})`);
      }

      const data = await res.json();
      const toolCalls = Array.isArray(data.toolCalls)
        ? data.toolCalls
        : Array.isArray(data.actions)
          ? data.actions
          : [];

      const appliedBadges = onApplyToolCalls
        ? onApplyToolCalls(toolCalls, data.suggestedConfig)
        : [];

      const replyText =
        data.reply ||
        data.message ||
        data.text ||
        'I updated your showroom configuration.';

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: replyText,
          badges: appliedBadges,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          content:
            'Unable to reach the AI Concierge service right now. Please make sure the API server is running on port 3001.',
          badges: [],
          isError: true,
        },
      ]);
      onShowToast?.('AI Concierge request failed');
    } finally {
      setIsSending(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendPrompt(input);
  };

  const handleResetChat = () => {
    setMessages([
      {
        id: 'welcome',
        role: 'assistant',
        content:
          'Chat cleared. Ask me to style finishes, adjust vanity size, switch Day/Night mood, or optimize within your budget.',
        badges: [],
      },
    ]);
  };

  return (
    <motion.div
      className="drawer-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.aside
        className="glass-drawer-panel"
        aria-label="AI Design Concierge"
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ type: 'spring', stiffness: 340, damping: 32 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="drawer-header-glass">
          <div>
            <div className="modal-title">
              <Sparkles size={17} color="#2a4035" />
              <span>AI Design Concierge</span>
            </div>
            <div className="drawer-subtitle">
              {brandLabel} · {activeVariant?.shortWidthLabel || `${config?.width}″`} Live 3D Styling
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              type="button"
              className="modal-close-btn"
              onClick={handleResetChat}
              title="Reset conversation"
              aria-label="Reset conversation"
            >
              <RotateCcw size={14} />
            </button>
            <button
              type="button"
              className="modal-close-btn"
              onClick={onClose}
              aria-label="Close AI Design Concierge"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div ref={scrollRef} className="ai-chat-scroll">
          {messages.length <= 1 && (
            <div className="ai-starter-card">
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 12,
                  fontWeight: 700,
                  color: 'var(--brand)',
                }}
              >
                <Wand2 size={14} />
                <span>Try a Design Prompt</span>
              </div>
              <div className="ai-chip-list">
                {starterChips.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    className="ai-suggestion-chip"
                    onClick={() => sendPrompt(chip)}
                  >
                    <span>{chip}</span>
                    <ArrowUpRight size={14} style={{ flexShrink: 0, opacity: 0.6 }} />
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg) => (
            <div key={msg.id} className={`ai-msg-row ${msg.role}`}>
              <div
                className={`ai-bubble ${msg.role}`}
                style={
                  msg.isError
                    ? { borderColor: 'rgba(180, 35, 24, 0.35)', color: '#912018' }
                    : undefined
                }
              >
                {msg.content}
              </div>

              {msg.badges && msg.badges.length > 0 && (
                <div className="ai-actions-badges" aria-label="Applied configuration updates">
                  {msg.badges.map((badge, idx) => (
                    <span key={`${msg.id}-b-${idx}`} className="ai-action-badge">
                      <CheckCircle2 size={11} />
                      <span>{badge}</span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}

          {isSending && (
            <div className="ai-msg-row assistant">
              <div className="ai-bubble assistant" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <Loader2 size={14} className="spin-icon" style={{ animation: 'spin 0.8s linear infinite' }} />
                <span>Styling your vanity &amp; showroom…</span>
              </div>
            </div>
          )}
        </div>

        <form className="ai-chat-input-bar" onSubmit={handleSubmit}>
          <input
            type="text"
            className="ai-chat-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask to style finishes, lighting, or budget…"
            aria-label="Prompt AI Design Concierge"
            disabled={isSending}
          />
          <button
            type="submit"
            className="ai-send-btn"
            disabled={isSending || !input.trim()}
            aria-label="Send message"
          >
            <Send size={15} />
          </button>
        </form>
      </motion.aside>
    </motion.div>
  );
}
