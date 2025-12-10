import { GoogleGenAI, LiveServerMessage, Modality } from "@google/genai";

// Audio configuration constants
const INPUT_SAMPLE_RATE = 16000;
const OUTPUT_SAMPLE_RATE = 24000;
const FRAME_RATE = 1; // Frames per second sent to Gemini (keep low for bandwidth/performance in demo)
const JPEG_QUALITY = 0.6;

// Helper to convert float32 audio data to int16 PCM
function float32ToInt16(float32Array: Float32Array): Int16Array {
  const int16Array = new Int16Array(float32Array.length);
  for (let i = 0; i < float32Array.length; i++) {
    const s = Math.max(-1, Math.min(1, float32Array[i]));
    int16Array[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
  }
  return int16Array;
}

// Helper to encode Uint8Array to Base64
function base64Encode(bytes: Uint8Array): string {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

// Helper to decode Base64 to Uint8Array
function base64Decode(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

// Helper to decode PCM audio data to AudioBuffer
async function decodeAudioData(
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

// Blob to Base64 helper
function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64 = (reader.result as string).split(',')[1];
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export class GeminiLiveService {
  private ai: GoogleGenAI;
  private inputAudioContext: AudioContext | null = null;
  private outputAudioContext: AudioContext | null = null;
  private inputSource: MediaStreamAudioSourceNode | null = null;
  private processor: ScriptProcessorNode | null = null;
  private nextStartTime = 0;
  private isConnected = false;
  private videoIntervalId: number | null = null;
  
  // Callbacks
  public onLog: (role: 'user' | 'assistant' | 'system', text: string) => void = () => {};
  public onAudioActivity: (level: number) => void = () => {};

  constructor() {
    this.ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  }

  async connect(videoElement: HTMLVideoElement) {
    if (this.isConnected) return;

    try {
      this.onLog('system', 'Initializing audio contexts...');
      // Fix: Cast window to any to access webkitAudioContext which might not be in standard Window interface
      this.inputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: INPUT_SAMPLE_RATE });
      // Fix: Cast window to any to access webkitAudioContext which might not be in standard Window interface
      this.outputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: OUTPUT_SAMPLE_RATE });

      this.onLog('system', 'Requesting microphone access...');
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      
      this.onLog('system', 'Connecting to Gemini Live API...');
      
      const config = {
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        systemInstruction: `You are GeminiEyes, an advanced visual assistant for visually impaired users. 
        Your goal is to be their eyes and provide safety, navigation, and description.
        
        CRITICAL RULES:
        1. BE CONCISE. Do not ramble. Speak naturally but efficiently.
        2. SAFETY FIRST. Immediately warn of moving vehicles, edges, or obstacles.
        3. DIRECTIONAL. Use relative directions: "to your left", "directly ahead", "at 2 o'clock".
        4. CONTEXT. The user is holding the camera. "Forward" is where the camera points.
        5. If asked "What's around me?", provide a structured summary: Key hazards -> Major objects -> General vibe.
        6. Keep a supportive, calm, and professional tone.`,
      };

      const sessionPromise = this.ai.live.connect({
        model: config.model,
        config: {
          responseModalities: [Modality.AUDIO],
          systemInstruction: config.systemInstruction,
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } },
          },
        },
        callbacks: {
          onopen: () => {
            this.isConnected = true;
            this.onLog('system', 'Connected to GeminiEyes Network.');
            this.startAudioInput(stream, sessionPromise);
            this.startVideoInput(videoElement, sessionPromise);
          },
          onmessage: async (message: LiveServerMessage) => {
            // Handle Audio Output
            const base64Audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
            if (base64Audio && this.outputAudioContext) {
              try {
                // Visualize "thinking/speaking" activity loosely based on data arrival
                this.onAudioActivity(0.8); 
                
                this.nextStartTime = Math.max(this.outputAudioContext.currentTime, this.nextStartTime);
                
                const audioBytes = base64Decode(base64Audio);
                const audioBuffer = await decodeAudioData(audioBytes, this.outputAudioContext, OUTPUT_SAMPLE_RATE, 1);
                
                const source = this.outputAudioContext.createBufferSource();
                source.buffer = audioBuffer;
                source.connect(this.outputAudioContext.destination);
                source.start(this.nextStartTime);
                
                this.nextStartTime += audioBuffer.duration;
              } catch (e) {
                console.error("Error decoding audio response", e);
              }
            }

            // Handle Text/Transcript (if available via turnComplete or other signals, currently mocked for demo purposes by log)
             if (message.serverContent?.turnComplete) {
                 this.onLog('system', 'Response complete.');
                 this.onAudioActivity(0);
             }
          },
          onclose: () => {
            this.onLog('system', 'Connection closed.');
            this.disconnect();
          },
          onerror: (e) => {
            this.onLog('system', `Error: ${JSON.stringify(e)}`);
            this.disconnect();
          }
        }
      });
      
    } catch (error) {
      this.onLog('system', `Failed to connect: ${error}`);
      this.disconnect();
      throw error;
    }
  }

  private startAudioInput(stream: MediaStream, sessionPromise: Promise<any>) {
    if (!this.inputAudioContext) return;

    this.inputSource = this.inputAudioContext.createMediaStreamSource(stream);
    this.processor = this.inputAudioContext.createScriptProcessor(4096, 1, 1);

    this.processor.onaudioprocess = (e) => {
      if (!this.isConnected) return;
      
      const inputData = e.inputBuffer.getChannelData(0);
      
      // Calculate volume for visualization
      let sum = 0;
      for(let i=0; i<inputData.length; i++) sum += inputData[i] * inputData[i];
      const rms = Math.sqrt(sum / inputData.length);
      this.onAudioActivity(rms * 5); // Scale up a bit

      const int16Data = float32ToInt16(inputData);
      const uint8Data = new Uint8Array(int16Data.buffer);
      const base64Data = base64Encode(uint8Data);

      sessionPromise.then((session) => {
        session.sendRealtimeInput({
          media: {
            mimeType: 'audio/pcm;rate=16000',
            data: base64Data
          }
        });
      });
    };

    this.inputSource.connect(this.processor);
    this.processor.connect(this.inputAudioContext.destination);
  }

  private startVideoInput(videoEl: HTMLVideoElement, sessionPromise: Promise<any>) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    
    // Send frames periodically
    this.videoIntervalId = window.setInterval(async () => {
      if (!this.isConnected || !ctx || videoEl.paused || videoEl.ended) return;

      canvas.width = videoEl.videoWidth * 0.5; // Downscale for bandwidth
      canvas.height = videoEl.videoHeight * 0.5;
      
      ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
      
      canvas.toBlob(async (blob) => {
        if (blob) {
          const base64Data = await blobToBase64(blob);
          sessionPromise.then((session) => {
            session.sendRealtimeInput({
              media: {
                mimeType: 'image/jpeg',
                data: base64Data
              }
            });
          });
        }
      }, 'image/jpeg', JPEG_QUALITY);

    }, 1000 / FRAME_RATE);
  }

  disconnect() {
    this.isConnected = false;
    
    if (this.videoIntervalId) {
      clearInterval(this.videoIntervalId);
      this.videoIntervalId = null;
    }

    if (this.processor) {
      this.processor.disconnect();
      this.processor = null;
    }
    if (this.inputSource) {
      this.inputSource.disconnect();
      this.inputSource = null;
    }
    if (this.inputAudioContext) {
      this.inputAudioContext.close();
      this.inputAudioContext = null;
    }
    if (this.outputAudioContext) {
      this.outputAudioContext.close();
      this.outputAudioContext = null;
    }
  }
}

export const geminiLiveService = new GeminiLiveService();