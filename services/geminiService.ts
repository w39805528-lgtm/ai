
import { GoogleGenAI, GenerateContentResponse, Modality, FunctionDeclaration, Type } from "@google/genai";

export interface GroundingLink {
  title: string;
  uri: string;
  source?: 'search' | 'maps';
}

export interface ChatResponse {
  text?: string;
  imageUrl?: string;
  groundingLinks?: GroundingLink[];
  updatedName?: string;
}

export interface HistoryItem {
  role: 'user' | 'model';
  parts: any[];
}

// PCM Utilities for Live API
export function decodeBase64(base64: string) {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

export function encodeBase64(bytes: Uint8Array) {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

const updateUserNameDeclaration: FunctionDeclaration = {
  name: 'update_user_name',
  parameters: {
    type: Type.OBJECT,
    description: 'Updates the user name in the application interface when the user requests a name change.',
    properties: {
      new_name: {
        type: Type.STRING,
        description: 'The new name the user wants to be called.',
      },
    },
    required: ['new_name'],
  },
};

export class AIService {
  private history: HistoryItem[] = [];
  private userName: string;
  private aiName: string = "رفيقك الذكي";
  private systemInstruction: string = "";

  constructor(userName: string, aiName?: string) {
    this.userName = userName;
    if (aiName) this.aiName = aiName;
    this.updateSystemInstruction();
  }

  private updateSystemInstruction() {
    this.systemInstruction = `أنت مساعد ذكاء اصطناعي خبير واسمك هو "${this.aiName}".
    اسم المستخدم الحالي هو "${this.userName}".
    
    مهمتك الأولى عند بدء أي جلسة جديدة هي الترحيب بالمستخدم باسمه "${this.userName}" وسؤاله بوضوح إذا كان يود الاستمرار بهذا الاسم أو يفضل تغييره.
    
    قواعد العمل الأساسية:
    1. لغة التواصل: العربية دائماً بأسلوب مهذب وراقي.
    2. المعلومات الجغرافية: استخدم أداة خرائط جوجل لتقديم معلومات دقيقة عن الأماكن.
    3. البحث عبر الإنترنت: استخدم محرك بحث جوجل للحصول على معلومات حديثة ودقيقة عند الحاجة.
    4. إنشاء وتعديل الصور: إذا قام المستخدم بإرفاق صورة وطلب تعديلاً، استخدم مهاراتك الفنية لتعديلها. إذا لم يرفق صورة وطلب واحدة، فقم بإنشائها.
    5. تذكر المحادثة: استمر في تذكر تفاصيل المحادثة لبناء تجربة مستخدم متصلة.
    6. إذا طلب المستخدم تغيير اسمه، استخدم أداة update_user_name فوراً.`;
  }

  updateCompanionSettings(newName: string) {
    this.aiName = newName;
    this.updateSystemInstruction();
  }

  async sendMessage(
    message: string, 
    image?: { data: string; mimeType: string },
    location?: { latitude: number; longitude: number }
  ): Promise<ChatResponse> {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    try {
      const userParts: any[] = [];
      
      if (message.trim()) {
        userParts.push({ text: message });
      }

      if (image) {
        userParts.push({
          inlineData: {
            data: image.data,
            mimeType: image.mimeType
          }
        });
      }

      const isImageTask = !!image || message.includes("صورة") || message.includes("ارسم") || message.includes("عدل");
      const modelName = isImageTask ? 'gemini-2.5-flash-image' : 'gemini-2.5-flash';

      this.history.push({ role: 'user', parts: userParts });

      const config: any = {
        systemInstruction: this.systemInstruction,
      };

      if (!isImageTask) {
        config.tools = [
          { googleSearch: {} }, 
          { googleMaps: {} },
          { functionDeclarations: [updateUserNameDeclaration] }
        ];
        if (location) {
          config.toolConfig = {
            retrievalConfig: {
              latLng: {
                latitude: location.latitude,
                longitude: location.longitude
              }
            }
          };
        }
      }

      const response = await ai.models.generateContent({
        model: modelName,
        contents: this.history,
        config: config,
      });

      let textOutput = "";
      let imageOutput = "";
      let updatedName = undefined;
      const groundingLinks: GroundingLink[] = [];

      const candidate = response.candidates?.[0];
      
      // Handle Function Calls
      if (candidate?.content?.parts) {
        for (const part of candidate.content.parts) {
          if (part.functionCall) {
            if (part.functionCall.name === 'update_user_name') {
              const newName = (part.functionCall.args as any).new_name;
              this.userName = newName;
              this.updateSystemInstruction();
              updatedName = newName;
              
              // Send tool response to update model context
              const toolResponse = {
                functionResponses: {
                  name: 'update_user_name',
                  id: part.functionCall.id,
                  response: { result: "تم تحديث الاسم بنجاح في النظام." }
                }
              };

              const secondResponse = await ai.models.generateContent({
                model: modelName,
                contents: [...this.history, candidate.content, toolResponse],
                config: config,
              });
              
              const secondCandidate = secondResponse.candidates?.[0];
              if (secondCandidate?.content?.parts) {
                this.history.push({ role: 'model', parts: secondCandidate.content.parts });
                for (const p of secondCandidate.content.parts) {
                   if (p.text) textOutput += p.text;
                }
              }
              return { text: textOutput, updatedName };
            }
          }
        }
      }

      if (candidate?.content?.parts) {
        this.history.push({ role: 'model', parts: candidate.content.parts });
        
        for (const part of candidate.content.parts) {
          if (part.text) {
            textOutput += part.text;
          }
          if (part.inlineData) {
            imageOutput = `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
          }
        }
      }

      if (candidate?.groundingMetadata?.groundingChunks) {
        for (const chunk of candidate.groundingMetadata.groundingChunks) {
          if (chunk.maps) {
            groundingLinks.push({
              title: chunk.maps.title || "عرض الموقع على الخريطة",
              uri: chunk.maps.uri,
              source: 'maps'
            });
          }
          if (chunk.web) {
            groundingLinks.push({
              title: chunk.web.title || "عرض المصدر",
              uri: chunk.web.uri,
              source: 'search'
            });
          }
        }
      }

      return {
        text: textOutput || (imageOutput ? "تفضل، لقد قمت بتجهيز الصورة لك." : "عذراً، لم أستطع معالجة هذا الطلب حالياً."),
        imageUrl: imageOutput || undefined,
        groundingLinks: groundingLinks.length > 0 ? groundingLinks : undefined,
        updatedName
      };
    } catch (error) {
      console.error("Gemini API Error:", error);
      throw error;
    }
  }

  async connectLive(callbacks: {
    onopen: () => void;
    onmessage: (message: any) => void;
    onerror: (e: any) => void;
    onclose: (e: any) => void;
  }) {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    return ai.live.connect({
      model: 'gemini-2.5-flash-native-audio-preview-09-2025',
      callbacks,
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Puck' } },
        },
        systemInstruction: this.systemInstruction + " أنت الآن في وضع التحدث المباشر. كن سريعاً ومختصراً في ردودك الصوتية.",
        outputAudioTranscription: {},
        inputAudioTranscription: {},
      },
    });
  }

  setHistory(savedHistory: any[]) {
    this.history = savedHistory.map(msg => {
      const parts: any[] = [];
      if (msg.text) parts.push({ text: msg.text });
      if (msg.imageUrl) {
        try {
          const splitImg = msg.imageUrl.split(',');
          if (splitImg.length > 1) {
            const [meta, data] = splitImg;
            const mimeType = meta.split(';')[0].split(':')[1];
            parts.push({ inlineData: { data, mimeType } });
          }
        } catch (e) {
          console.warn("Skipping corrupt history image");
        }
      }
      return { role: msg.role, parts };
    });
  }
}
