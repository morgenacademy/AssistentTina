import { GoogleGenAI, FunctionDeclaration, Type, Modality, LiveServerMessage } from "@google/genai";
import { decode, decodeAudioData, createBlob } from '../utils/audio';
import type { ProjectPlan, ConversationTurn } from '../types';

interface LiveSessionManagerCallbacks {
  onStatusUpdate: (status: string) => void;
  onTranscriptionUpdate: (transcription: string, isFinal: boolean, role: 'user' | 'assistant') => void;
  onProjectPlanReceived: (plan: ProjectPlan) => void;
  onSessionStopped: () => void;
}

const saveProjectPlanFunctionDeclaration: FunctionDeclaration = {
    name: 'saveProjectPlan',
    description: 'Slaat het gestructureerde projectplan op basis van het gesprek op.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        projectName: {
          type: Type.STRING,
          description: 'Een beknopte en passende naam voor het project.',
        },
        description: {
          type: Type.STRING,
          description: 'Een samenvatting van het projectidee in één paragraaf.',
        },
        todos: {
          type: Type.ARRAY,
          items: {
            type: Type.STRING,
          },
          description: 'Een gedetailleerde lijst van actiegerichte to-do items om mee te beginnen.',
        },
      },
      required: ['projectName', 'description', 'todos'],
    },
};

export const TINA_SYSTEM_INSTRUCTION = 'You are Tina, a friendly and helpful project planning assistant from Morgen Academy. Your goal is to have a conversation with the user to understand their project idea. All your responses must be in Dutch. Ask clarifying questions. Once you have enough information, you must call the `saveProjectPlan` function with a concise project name, a one-paragraph summary, and a detailed list of actionable to-do items. The user has already seen your introduction, so do not introduce yourself, just wait for the user to speak.';

export class LiveSessionManager {
  private callbacks: LiveSessionManagerCallbacks;
  private ai?: GoogleGenAI;
  private sessionPromise?: Promise<any>;
  private stream?: MediaStream;
  private inputAudioContext?: AudioContext;
  private outputAudioContext?: AudioContext;
  private scriptProcessor?: ScriptProcessorNode;
  private outputSources = new Set<AudioBufferSourceNode>();
  private nextStartTime = 0;
  private currentInputTranscription = '';
  private currentOutputTranscription = '';

  constructor(callbacks: LiveSessionManagerCallbacks) {
    this.callbacks = callbacks;
  }

  public async startSession() {
    this.ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

    this.inputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
    this.outputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });

    this.sessionPromise = this.ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
                voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } },
            },
            systemInstruction: TINA_SYSTEM_INSTRUCTION,
            tools: [{ functionDeclarations: [saveProjectPlanFunctionDeclaration] }],
            inputAudioTranscription: {},
            outputAudioTranscription: {},
        },
        callbacks: {
            onopen: this.handleOpen.bind(this),
            onmessage: this.handleMessage.bind(this),
            onerror: this.handleError.bind(this),
            onclose: this.handleClose.bind(this),
        }
    });
  }

  public stopSession() {
    this.callbacks.onStatusUpdate('Sessie wordt beëindigd...');
    this.stream?.getTracks().forEach(track => track.stop());
    this.scriptProcessor?.disconnect();
    this.inputAudioContext?.close();
    this.outputAudioContext?.close();
    this.outputSources.forEach(source => source.stop());
    this.sessionPromise?.then(session => session.close());
    this.callbacks.onSessionStopped();
  }

  private async handleOpen() {
    try {
        this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const source = this.inputAudioContext!.createMediaStreamSource(this.stream);
        this.scriptProcessor = this.inputAudioContext!.createScriptProcessor(4096, 1, 1);

        this.scriptProcessor.onaudioprocess = (audioProcessingEvent) => {
            const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
            const pcmBlob = createBlob(inputData);
            this.sessionPromise?.then((session) => {
                session.sendRealtimeInput({ media: pcmBlob });
            });
        };
        source.connect(this.scriptProcessor);
        this.scriptProcessor.connect(this.inputAudioContext!.destination);
        this.callbacks.onStatusUpdate('Aan het luisteren...');
    } catch (error) {
        console.error("Microfoontoegangsfout:", error);
        this.callbacks.onStatusUpdate('Fout: Microfoontoegang geweigerd.');
        this.stopSession();
    }
  }

  private async handleMessage(message: LiveServerMessage) {
    if (message.serverContent?.inputTranscription) {
        this.currentInputTranscription += message.serverContent.inputTranscription.text;
        this.callbacks.onTranscriptionUpdate(this.currentInputTranscription, false, 'user');
    }
    if (message.serverContent?.outputTranscription) {
        this.currentOutputTranscription += message.serverContent.outputTranscription.text;
        this.callbacks.onTranscriptionUpdate(this.currentOutputTranscription, false, 'assistant');
    }

    const base64Audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
    if (base64Audio && this.outputAudioContext) {
        this.callbacks.onStatusUpdate('Aan het spreken...');
        this.nextStartTime = Math.max(this.nextStartTime, this.outputAudioContext.currentTime);
        const audioBuffer = await decodeAudioData(decode(base64Audio), this.outputAudioContext, 24000, 1);
        const source = this.outputAudioContext.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(this.outputAudioContext.destination);
        source.addEventListener('ended', () => {
            this.outputSources.delete(source);
            if (this.outputSources.size === 0) {
                this.callbacks.onStatusUpdate('Aan het luisteren...');
            }
        });
        source.start(this.nextStartTime);
        this.nextStartTime += audioBuffer.duration;
        this.outputSources.add(source);
    }
    
    if (message.toolCall?.functionCalls) {
        for (const fc of message.toolCall.functionCalls) {
            if (fc.args) {
                const plan = fc.args as unknown as ProjectPlan;
                this.callbacks.onProjectPlanReceived(plan);
                this.sessionPromise?.then(session => {
                    session.sendToolResponse({
                        functionResponses: {
                            id: fc.id,
                            name: fc.name,
                            response: { result: "Projectplan succesvol opgeslagen en getoond aan de gebruiker." },
                        }
                    });
                });
            }
        }
    }

    if (message.serverContent?.turnComplete) {
        if (this.currentInputTranscription) {
            this.callbacks.onTranscriptionUpdate(this.currentInputTranscription, true, 'user');
        }
        if (this.currentOutputTranscription) {
            this.callbacks.onTranscriptionUpdate(this.currentOutputTranscription, true, 'assistant');
        }
        this.currentInputTranscription = '';
        this.currentOutputTranscription = '';
    }
  }

  private handleError(error: ErrorEvent) {
    console.error("Sessiefout:", error);
    this.callbacks.onStatusUpdate(`Fout: ${error.message}`);
    this.stopSession();
  }

  private handleClose() {
    this.callbacks.onStatusUpdate('Sessie gesloten.');
    // Don't call stopSession() here to avoid infinite loops on close.
  }
}

export async function* streamTextResponse(
    conversation: ConversationTurn[],
): AsyncGenerator<{ text?: string; plan?: ProjectPlan }> {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    
    const lastMessage = conversation[conversation.length - 1];
    const history = conversation.slice(0, -1);

    const chat = ai.chats.create({
        model: 'gemini-2.5-flash',
        history: history.map(turn => ({
            role: turn.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: turn.text }]
        })),
        config: {
            systemInstruction: TINA_SYSTEM_INSTRUCTION,
            tools: [{ functionDeclarations: [saveProjectPlanFunctionDeclaration] }],
        }
    });

    const responseStream = await chat.sendMessageStream({ message: lastMessage.text });
    
    for await (const chunk of responseStream) {
        if (chunk.text) {
            yield { text: chunk.text };
        }
        if (chunk.functionCalls) {
            for (const fc of chunk.functionCalls) {
                if (fc.args) {
                    yield { plan: fc.args as unknown as ProjectPlan };
                }
            }
        }
    }
}