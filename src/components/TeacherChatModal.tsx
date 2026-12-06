import React, { useEffect, useRef, useState } from 'react';
import { X, Send, MessageCircle, Sparkles } from 'lucide-react';
import { ProblemItem, TeacherPersona } from '../types';
import { askTeacherChat } from '../api';

interface TeacherChatModalProps {
  problem: ProblemItem;
  studentAnswerRead?: string;
  redPenComment?: string;
  persona: TeacherPersona;
  onClose: () => void;
}

const PERSONA_LABELS: Record<TeacherPersona, string> = {
  gentle: '褒めて伸ばす優しい先生',
  cool: '簡潔で論理的なクール先生',
  passionate: '熱血応援タイプの先生',
};

export const TeacherChatModal: React.FC<TeacherChatModalProps> = ({
  problem,
  studentAnswerRead,
  redPenComment,
  persona,
  onClose,
}) => {
  const [messages, setMessages] = useState<{ role: 'user' | 'teacher'; text: string }[]>([
    {
      role: 'teacher',
      text: redPenComment
        ? `赤ペン箇所「${redPenComment}」について、どこがわからなかったか何でも聞いてね！`
        : `「${problem.unit}」の問題だね。つまずいたところを教えて！`,
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const quickQuestions = [
    'なぜこの答えになるの？',
    '途中式のどこで間違えた？',
    '覚え方のコツを教えて！',
  ];

  const handleSend = async (textToSend?: string) => {
    const q = (textToSend ?? input).trim();
    if (!q || loading) return;
    const nextHistory = [...messages, { role: 'user' as const, text: q }];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);
    try {
      const res = await askTeacherChat({
        problem,
        studentAnswerRead,
        redPenComment,
        question: q,
        history: nextHistory,
      });
      setMessages([...nextHistory, { role: 'teacher', text: res.reply }]);
    } catch {
      setMessages([
        ...nextHistory,
        { role: 'teacher', text: '通信エラーが起きました。もう一度送ってみてください。' },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="no-print fixed inset-0 z-[60] bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full max-h-[85vh] flex flex-col shadow-2xl border border-stone-200 overflow-hidden">
        <div className="bg-[#E63946] text-white px-5 py-3.5 flex items-center justify-between">
          <div>
            <div className="text-xs opacity-90 flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" />
              {PERSONA_LABELS[persona]}
            </div>
            <h3 className="font-bold text-base flex items-center gap-1.5">
              <MessageCircle className="w-4 h-4" />
              赤ペン先生に即質問
            </h3>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/20 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 問題の文脈カード */}
        <div className="bg-stone-50 border-b border-stone-200 px-5 py-3 text-xs space-y-1">
          <div className="font-bold text-stone-700">
            [{problem.subject}] {problem.unit}
          </div>
          <p className="text-stone-600 line-clamp-2">{problem.question}</p>
          {redPenComment && (
            <div className="font-handwriting text-[#E63946] font-semibold">
              赤ペン指摘：{redPenComment}
            </div>
          )}
        </div>

        {/* チャット履歴 */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-stone-50/40">
          {messages.map((m, i) => (
            <div
              key={i}
              className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-stone-800 text-white rounded-br-sm'
                    : 'bg-white border border-rose-200 text-stone-800 rounded-bl-sm shadow-xs'
                }`}
              >
                {m.text}
              </div>
            </div>
          ))}
          {loading && (
            <div className="text-xs text-stone-400 px-2">先生が回答を書いています...</div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* クイック質問＆入力欄 */}
        <div className="border-t border-stone-200 bg-white p-3 space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {quickQuestions.map((qq) => (
              <button
                key={qq}
                onClick={() => handleSend(qq)}
                className="text-[11px] px-2.5 py-1 rounded-full bg-rose-50 text-[#E63946] border border-rose-200 hover:bg-rose-100 font-semibold cursor-pointer"
              >
                {qq}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              maxLength={500}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="先生に質問を入力..."
              className="flex-1 rounded-xl border border-stone-300 px-3 py-2 text-sm focus:outline-none focus:border-[#E63946]"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="px-4 py-2 rounded-xl bg-[#E63946] text-white font-bold text-sm hover:bg-rose-700 disabled:opacity-40 cursor-pointer flex items-center gap-1"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
