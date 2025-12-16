import React from 'react';
import type { ConversationTurn } from '../types';

interface ConversationViewProps {
  conversation: ConversationTurn[];
}

const MarkdownRenderer: React.FC<{ text: string; className?: string }> = ({ text, className }) => {
    const formatText = (inputText: string) => {
        // Simple parser for **bold** text and newlines.
        return inputText
            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>') // Bold text
            .replace(/\n/g, '<br />'); // Newlines
    };

    const html = { __html: formatText(text) };
    
    // Using a div allows block elements like <br> to be rendered correctly.
    return <div className={className} dangerouslySetInnerHTML={html} />;
};


export const ConversationView: React.FC<ConversationViewProps> = ({ conversation }) => {
  return (
    <div className="space-y-4">
      {conversation.length === 0 && (
        <div className="flex items-start gap-3 justify-start">
            <div className="w-8 h-8 rounded-full bg-[#591270] text-white flex-shrink-0 flex items-center justify-center font-bold text-sm">
              AI
            </div>
            <div className={`max-w-md p-3 rounded-xl bg-white text-[#591270] rounded-bl-none`}>
              <p className="text-base">Hi, ik ben Tina van Morgen Academy. Met welk project kan ik je helpen? Vertel me erover.</p>
            </div>
        </div>
      )}
      {conversation.map((turn, index) => (
        <div key={index} className={`flex items-start gap-3 ${turn.role === 'user' ? 'justify-end' : 'justify-start'}`}>
          {turn.role === 'assistant' && (
            <div className="w-8 h-8 rounded-full bg-[#591270] text-white flex-shrink-0 flex items-center justify-center font-bold text-sm">
              AI
            </div>
          )}
          <div className={`max-w-md p-3 rounded-xl ${turn.role === 'user' ? 'bg-[#591270] text-white rounded-br-none' : 'bg-white text-[#591270] rounded-bl-none'}`}>
            {turn.role === 'assistant' ? (
                <MarkdownRenderer text={turn.text} className="text-base" />
            ) : (
                <p className="text-base">{turn.text}</p>
            )}
          </div>
          {turn.role === 'user' && (
            <div className="w-8 h-8 rounded-full bg-[#D8FE56] text-[#591270] flex-shrink-0 flex items-center justify-center font-bold text-sm">
              U
            </div>
          )}
        </div>
      ))}
    </div>
  );
};