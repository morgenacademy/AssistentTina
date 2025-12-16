import React, { useState, useRef, useCallback } from 'react';
import { Header } from './components/Header';
import { ConversationView } from './components/ConversationView';
import { ProjectPlanView } from './components/ProjectPlanView';
import { LiveSessionManager, streamTextResponse } from './services/geminiService';
import type { ProjectPlan, ConversationTurn } from './types';
import { tinaAvatarUrl } from './utils/avatar';

const SendIcon: React.FC<{className?: string}> = ({className}) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M3.478 2.405a.75.75 0 00-.926.94l2.432 7.905H13.5a.75.75 0 010 1.5H4.984l-2.432 7.905a.75.75 0 00.926.94 60.519 60.519 0 0018.445-8.986.75.75 0 000-1.218A60.517 60.517 0 003.478 2.405z" />
  </svg>
);

const MicrophoneIcon: React.FC<{className?: string}> = ({className}) => (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className={className}>
        <path d="M12 2a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Zm0 12.5a3.5 3.5 0 0 1-3.5-3.5h2a1.5 1.5 0 0 0 3 0h2a3.5 3.5 0 0 1-3.5 3.5Z" />
        <path d="M10.153 17.514C7.83 17.159 6 15.062 6 12.5H4c0 3.29 2.54 6 5.68 6.476v2.024h2.64v-2.024C15.46 18.5 18 15.79 18 12.5h-2c0 2.562-1.83 4.659-4.153 5.014Z" />
    </svg>
);

const StopIcon: React.FC<{className?: string}> = ({className}) => (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M4 4h16v16H4V4Z" />
    </svg>
);


const App: React.FC = () => {
  const [isSessionActive, setIsSessionActive] = useState(false);
  const [status, setStatus] = useState('Klik op de microfoon of type je bericht om te beginnen.');
  const [conversation, setConversation] = useState<ConversationTurn[]>([]);
  const [projectPlan, setProjectPlan] = useState<ProjectPlan | null>(null);
  const [textInput, setTextInput] = useState('');
  const [isGeneratingText, setIsGeneratingText] = useState(false);

  const liveSessionManager = useRef<LiveSessionManager | null>(null);

  const handleTranscriptionUpdate = useCallback((transcription: string, isFinal: boolean, role: 'user' | 'assistant') => {
    setConversation(prev => {
      const newConversation = [...prev];
      const lastTurn = newConversation.length > 0 ? newConversation[newConversation.length - 1] : null;

      if (lastTurn && lastTurn.role === role && !lastTurn.isFinal) {
        lastTurn.text = transcription;
        lastTurn.isFinal = isFinal;
      } else {
        newConversation.push({ role, text: transcription, isFinal });
      }
      return newConversation;
    });
  }, []);

  const handleProjectPlan = useCallback((plan: ProjectPlan) => {
    setProjectPlan(plan);
    // Automatic export removed. User will trigger it manually.
  }, []);

  const handleTextSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!textInput.trim() || isGeneratingText || isSessionActive) return;

    const userMessage: ConversationTurn = { role: 'user', text: textInput.trim(), isFinal: true };
    const conversationWithUserMessage = [...conversation, userMessage];
    
    setConversation(conversationWithUserMessage);
    setTextInput('');
    setIsGeneratingText(true);

    setConversation(prev => [...prev, { role: 'assistant', text: '', isFinal: false }]);

    try {
        const responseGenerator = streamTextResponse(conversationWithUserMessage);
        
        for await (const chunk of responseGenerator) {
            if (chunk.text) {
                setConversation(prev => {
                    const newConv = [...prev];
                    const last = newConv[newConv.length - 1];
                    if (last.role === 'assistant') {
                      last.text += chunk.text;
                    }
                    return newConv;
                });
            }
            if (chunk.plan) {
                handleProjectPlan(chunk.plan);
                setConversation(prev => {
                    const newConv = [...prev];
                    const lastTurn = newConv[newConv.length - 1];
                    if (lastTurn.role === 'assistant') {
                        lastTurn.text = "Oké, ik heb een projectplan voor je gemaakt! Je kunt het aan de rechterkant zien en exporteren wanneer je wilt.";
                    }
                    return newConv;
                });
            }
        }
    } catch (error) {
        console.error("Fout bij het genereren van tekstreactie:", error);
        setConversation(prev => {
            const newConv = [...prev];
            const last = newConv[newConv.length - 1];
            if (last.role === 'assistant') {
                last.text = "Sorry, er is iets misgegaan.";
            }
            return newConv;
        });
    } finally {
        setConversation(prev => {
            const newConv = [...prev];
            const last = newConv[newConv.length - 1];
            if (last.role === 'assistant') {
                last.isFinal = true;
            }
            return newConv;
        });
        setIsGeneratingText(false);
    }
};


  const toggleSession = async () => {
    if (isSessionActive) {
      liveSessionManager.current?.stopSession();
      liveSessionManager.current = null;
      setIsSessionActive(false);
      setStatus('Sessie beëindigd. Klik op de microfoon om opnieuw te beginnen.');
    } else {
      if(isGeneratingText) return; // Don't start session while text is generating
      try {
        setStatus('Toestemmingen worden gevraagd...');
        await navigator.mediaDevices.getUserMedia({ audio: true });

        liveSessionManager.current = new LiveSessionManager({
          onStatusUpdate: setStatus,
          onTranscriptionUpdate: handleTranscriptionUpdate,
          onProjectPlanReceived: handleProjectPlan,
          onSessionStopped: () => {
            setIsSessionActive(false);
            if (!isGeneratingText) {
                setStatus('Sessie beëindigd.');
            }
          }
        });

        setStatus('Verbinden met Gemini...');
        await liveSessionManager.current.startSession();
        setIsSessionActive(true);
        setStatus('Aan het luisteren...');
      } catch (error) {
        console.error("Sessie kon niet worden gestart:", error);
        setStatus('Fout: Sessie kon niet worden gestart. Controleer de toestemmingen en de console.');
      }
    }
  };

  const micButtonClasses = `
    w-20 h-20 rounded-full flex items-center justify-center flex-shrink-0
    transition-all duration-300 ease-in-out
    focus:outline-none focus:ring-4 focus:ring-opacity-50
    shadow-lg hover:shadow-xl disabled:bg-gray-400 disabled:cursor-not-allowed
    ${isSessionActive 
        ? 'bg-[#D8FE56] hover:bg-[#c7ea4e] focus:ring-[#c7ea4e] text-[#591270]' 
        : 'bg-[#591270] hover:bg-[#4a0f5c] focus:ring-[#4a0f5c] text-white'
    }
  `;

  return (
    <div className="min-h-screen flex flex-col font-['Montserrat']">
      <Header />
      <main className="flex-grow container mx-auto p-4 flex flex-col md:flex-row gap-8">
        <div className="flex-1 flex flex-col bg-white/70 backdrop-blur-md rounded-2xl shadow-lg p-6">
          <div className="flex-grow overflow-y-auto mb-4 pr-2">
            <ConversationView conversation={conversation} />
          </div>
          <div className="flex-shrink-0 flex flex-col items-center">
            <div className="text-center text-[#591270]/70 italic text-sm pb-2">{status}</div>
            <form onSubmit={handleTextSubmit} className="w-full flex gap-3 items-center pt-2">
                <input
                    type="text"
                    value={textInput}
                    onChange={(e) => setTextInput(e.target.value)}
                    placeholder="Typ je bericht..."
                    className="flex-grow p-3 rounded-xl border border-[#591270]/20 focus:outline-none focus:ring-2 focus:ring-[#591270]/50 bg-white/80 w-full text-base"
                    disabled={isGeneratingText || isSessionActive}
                    aria-label="Typ je bericht"
                />
                <button 
                    type="submit" 
                    disabled={isGeneratingText || isSessionActive || !textInput.trim()} 
                    className="bg-[#591270] text-white p-3 rounded-xl font-bold hover:bg-[#4a0f5c] transition-colors disabled:bg-[#9d8da3] disabled:cursor-not-allowed flex-shrink-0"
                    aria-label="Verstuur bericht"
                >
                    <SendIcon className="w-6 h-6" />
                </button>
            </form>
            <button 
                onClick={toggleSession} 
                disabled={isGeneratingText}
                className={`mt-4 ${micButtonClasses}`}
                aria-label={isSessionActive ? 'Sessie stoppen' : 'Sessie starten'}
            >
                {isSessionActive ? <StopIcon className="w-8 h-8"/> : <MicrophoneIcon className="w-8 h-8"/>}
            </button>
          </div>
        </div>
        <div className="w-full md:w-1/3">
          <ProjectPlanView plan={projectPlan} setStatus={setStatus} />
        </div>
      </main>
      <img 
        src={tinaAvatarUrl} 
        alt="Tina, de project assistent" 
        className="fixed bottom-0 right-4 w-80 h-auto pointer-events-none hidden md:block"
        aria-hidden="true"
      />
    </div>
  );
};

export default App;