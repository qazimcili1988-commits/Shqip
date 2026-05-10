import { GoogleGenAI, Modality } from "@google/genai";
import { useAppStore } from "../store/useAppStore";

let ai: GoogleGenAI | null = null;
let globalAudioContext: AudioContext | null = null;
let currentSource: AudioBufferSourceNode | null = null;
let lastRequestId = 0;

export function stop(): void {
  if (currentSource) {
    try {
      currentSource.stop();
    } catch (e) {
      // Ignored
    }
    currentSource = null;
  }
  if (typeof window !== 'undefined' && window.speechSynthesis) {
    try {
      window.speechSynthesis.cancel();
    } catch (e) {
      // Ignored
    }
  }
}

function getAudioContext() {
  if (!globalAudioContext) {
    globalAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
  }
  return globalAudioContext;
}

function getAI() {
  // Gemini API disabled globally under "No gemini api" requirement
  return null;
}

import { db } from "../lib/db";

export async function speak(text: string, lang: 'en' | 'sq' = 'en', wordId?: string, type: 'word' | 'example' = 'word'): Promise<void> {
  const requestId = ++lastRequestId;
  stop();

  // Resume Web Audio AudioContext synchronously at user interaction click event start to unlock audio output on modern browsers
  try {
    const audioContextSync = getAudioContext();
    if (audioContextSync && audioContextSync.state === 'suspended') {
      audioContextSync.resume().catch(() => {});
    }
  } catch (e) {
    // Ignored
  }

  // 1. Try to play from IndexedDB cache if available
  if (wordId) {
    const word = await db.words.get(wordId);
    if (requestId !== lastRequestId) return;
    
    let blob: Blob | undefined;
    if (lang === 'sq') {
      blob = type === 'word' ? word?.audio_blob : word?.audio_example_sq_blob;
    } else {
      blob = type === 'word' ? word?.audio_en_blob : word?.audio_example_blob;
    }
    
    if (blob) {
      const audioContext = getAudioContext();
      if (audioContext.state === 'suspended') await audioContext.resume();
      if (requestId !== lastRequestId) return;
      
      try {
        const arrayBuffer = await blob.arrayBuffer();
        if (requestId !== lastRequestId) return;
        const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
        if (requestId !== lastRequestId) return;
        
        return await new Promise<void>((resolve) => {
          if (requestId !== lastRequestId) {
            resolve();
            return;
          }
          const source = audioContext.createBufferSource();
          source.buffer = audioBuffer;
          source.connect(audioContext.destination);
          currentSource = source;
          source.onended = () => {
            if (currentSource === source) {
              currentSource = null;
            }
            resolve();
          };
          source.start(0);
        });
      } catch (decodeError) {
        console.warn("Failed to decode cached audio data, clearing corrupt cache:", decodeError);
        // Clear the corrupted cache field so it can be re-synthesized next time
        const fieldToClear = lang === 'sq' 
          ? (type === 'word' ? 'audio_blob' : 'audio_example_sq_blob') 
          : (type === 'word' ? 'audio_en_blob' : 'audio_example_blob');
        await db.words.update(wordId, { [fieldToClear]: undefined });
        // Let it fall through to static asset or generator fallbacks
      }
    }
  }

  // 2. Fallback to playing from static assets if they exist
  if (wordId) {
    const word = await db.words.get(wordId);
    if (requestId !== lastRequestId) return;
    
    if (word) {
      let staticPath: string | undefined;
      let dbField: 'audio_blob' | 'audio_example_sq_blob' | 'audio_en_blob' | 'audio_example_blob' | undefined;
      
      if (lang === 'sq') {
        if (type === 'word') {
          staticPath = word.audio;
          dbField = 'audio_blob';
        }
      } else {
        if (type === 'example') {
          staticPath = word.audio_example;
          dbField = 'audio_example_blob';
        }
      }
      
      if (staticPath) {
        try {
          const url = staticPath.startsWith('/') ? staticPath : '/' + staticPath;
          const headResponse = await fetch(url, { method: 'HEAD' });
          if (headResponse.status === 200 && requestId === lastRequestId) {
            const fileResponse = await fetch(url);
            const arrayBuffer = await fileResponse.arrayBuffer();
            if (requestId !== lastRequestId) return;
            
            const audioContext = getAudioContext();
            if (audioContext.state === 'suspended') await audioContext.resume();
            if (requestId !== lastRequestId) return;
            
            try {
              const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
              if (requestId !== lastRequestId) return;
              
              const blob = new Blob([arrayBuffer], { type: 'audio/wav' });
              
              // Save to database cache only after successful decode validation
              await db.words.update(wordId, { [dbField!]: blob });
              
              return await new Promise<void>((resolve) => {
                if (requestId !== lastRequestId) {
                  resolve();
                  return;
                }
                const source = audioContext.createBufferSource();
                source.buffer = audioBuffer;
                source.connect(audioContext.destination);
                currentSource = source;
                source.onended = () => {
                  if (currentSource === source) {
                    currentSource = null;
                  }
                  resolve();
                };
                source.start(0);
              });
            } catch (decodeErr) {
              console.warn("Failed to decode static audio file, fallback to synthesis:", decodeErr);
            }
          }
        } catch (fetchErr) {
          console.warn("Could not load static audio asset:", fetchErr);
        }
      }
    }
  }

  // 3. Create or resume context for Gemini/Native
  const audioContext = getAudioContext();
  if (audioContext.state === 'suspended') {
    await audioContext.resume();
  }
  if (requestId !== lastRequestId) return;

  const preferOffline = useAppStore.getState().preferOffline;
  const aiClient = preferOffline ? null : getAI();
  
  if (aiClient) {
    try {
      const response = await aiClient.models.generateContent({
        model: "gemini-3.1-flash-tts-preview",
        contents: [{ parts: [{ text: `Say clearly in ${lang === 'en' ? 'American English' : 'Albanian'}: ${text}` }] }],
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: lang === 'en' ? 'Puck' : 'Kore' },
            },
          },
        },
      });

      if (requestId !== lastRequestId) return;

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (base64Audio) {
        const audioBuffer = base64ToArrayBuffer(base64Audio);
        if (requestId !== lastRequestId) return;
        
        // Gemini TTS returns raw Linear16 PCM at 24kHz
        const roundedLength = Math.floor(audioBuffer.byteLength / 2) * 2;
        const int16Data = new Int16Array(audioBuffer.slice(0, roundedLength));
        
        const buffer = audioContext.createBuffer(1, int16Data.length, 24000);
        const channelData = buffer.getChannelData(0);
        
        for (let i = 0; i < int16Data.length; i++) {
          channelData[i] = int16Data[i] / 32768.0;
        }

        // 4. Cache the generated audio for next time
        if (wordId) {
          // Convert PCM to WAV blob for storage
          const wavBuffer = createWavFile(int16Data, 24000);
          const blob = new Blob([wavBuffer], { type: 'audio/wav' });
          if (lang === 'sq') {
            if (type === 'word') {
              await db.words.update(wordId, { audio_blob: blob });
            } else {
              await db.words.update(wordId, { audio_example_sq_blob: blob });
            }
          } else {
            if (type === 'word') {
              await db.words.update(wordId, { audio_en_blob: blob });
            } else {
              await db.words.update(wordId, { audio_example_blob: blob });
            }
          }
        }

        if (requestId !== lastRequestId) return;

        return new Promise((resolve) => {
          if (requestId !== lastRequestId) {
            resolve();
            return;
          }
          const source = audioContext.createBufferSource();
          source.buffer = buffer;
          source.connect(audioContext.destination);
          currentSource = source;
          source.onended = () => {
            if (currentSource === source) {
              currentSource = null;
            }
            resolve();
          };
          source.start(0);
        });
      }
    } catch (error) {
      console.warn("Gemini TTS Limit or Error - Falling back to Native Web Speech Synthesis:", error);
      
      // Dispatch custom event to notify UI gracefully about the TTS offline fallback
      if (typeof window !== 'undefined') {
        const errorString = error ? JSON.stringify(error) : '';
        const isQuota = errorString.includes('RESOURCE_EXHAUSTED') || 
                        errorString.includes('429') || 
                        errorString.includes('quota') ||
                        errorString.includes('limit');
        
        window.dispatchEvent(new CustomEvent('tts-fallback-triggered', {
          detail: {
            reason: isQuota ? 'quota_exceeded' : 'generic_error',
            lang
          }
        }));
      }
    }
  }

  // Native Fallback
  if (requestId !== lastRequestId) return;
  return speakNative(text, lang, requestId);
}

function createWavFile(pcmData: Int16Array, sampleRate: number): ArrayBuffer {
  const buffer = new ArrayBuffer(44 + pcmData.length * 2);
  const view = new DataView(buffer);

  // RIFF chunk descriptor
  writeString(view, 0, 'RIFF');
  view.setUint32(4, 36 + pcmData.length * 2, true);
  writeString(view, 8, 'WAVE');

  // fmt sub-chunk
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);

  // data sub-chunk
  writeString(view, 36, 'data');
  view.setUint32(40, pcmData.length * 2, true);

  // write PCM samples
  for (let i = 0; i < pcmData.length; i++) {
    view.setInt16(44 + i * 2, pcmData[i], true);
  }

  return buffer;
}

function writeString(view: DataView, offset: number, string: string) {
  for (let i = 0; i < string.length; i++) {
    view.setUint8(offset + i, string.charCodeAt(i));
  }
}

function base64ToArrayBuffer(base64: string) {
  const binaryString = window.atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes.buffer;
}

function speakNative(text: string, lang: 'en' | 'sq', requestId: number): Promise<void> {
  return new Promise((resolve) => {
    if (requestId !== lastRequestId) {
      resolve();
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang === 'en' ? 'en-US' : 'sq-AL';
    
    const voices = window.speechSynthesis.getVoices();
    if (lang === 'en') {
      const enVoice = voices.find(v => v.lang.includes('en'));
      if (enVoice) utterance.voice = enVoice;
    } else {
      const sqVoice = voices.find(v => v.lang.includes('sq'));
      if (sqVoice) utterance.voice = sqVoice;
    }
    
    utterance.onend = () => {
      resolve();
    };
    utterance.onerror = () => {
      resolve();
    };
    
    window.speechSynthesis.speak(utterance);
  });
}

/**
 * Silently synthesizes and caches audio to IndexedDB without playing it aloud.
 * Useful for building or restoring a localized, fully offline .wav audio database.
 */
export async function cacheAudioOnly(
  text: string, 
  lang: 'en' | 'sq', 
  wordId: string, 
  type: 'word' | 'example' = 'word'
): Promise<boolean> {
  const word = await db.words.get(wordId);
  if (!word) return false;

  let existingBlob: Blob | undefined;
  let dbField: 'audio_blob' | 'audio_example_sq_blob' | 'audio_en_blob' | 'audio_example_blob';
  
  if (lang === 'sq') {
    if (type === 'word') {
      existingBlob = word.audio_blob;
      dbField = 'audio_blob';
    } else {
      existingBlob = word.audio_example_sq_blob;
      dbField = 'audio_example_sq_blob';
    }
  } else {
    if (type === 'word') {
      existingBlob = word.audio_en_blob;
      dbField = 'audio_en_blob';
    } else {
      existingBlob = word.audio_example_blob;
      dbField = 'audio_example_blob';
    }
  }

  // Already cached in IndexedDB
  if (existingBlob) {
    return true;
  }

  // Check if static file can be imported instead of API download
  let staticPath: string | undefined;
  if (lang === 'sq' && type === 'word') {
    staticPath = word.audio;
  } else if (lang === 'en' && type === 'example') {
    staticPath = word.audio_example;
  }

  if (staticPath) {
    try {
      const url = staticPath.startsWith('/') ? staticPath : '/' + staticPath;
      const headResponse = await fetch(url, { method: 'HEAD' });
      if (headResponse.status === 200) {
        const fileResponse = await fetch(url);
        const arrayBuffer = await fileResponse.arrayBuffer();
        const blob = new Blob([arrayBuffer], { type: 'audio/wav' });
        await db.words.update(wordId, { [dbField]: blob });
        return true;
      }
    } catch (_) {
      // Ignore static fetch errors, fall back to generator API
    }
  }

  // Query Gemini API to synthesize high-fidelity Linear16 PCM data
  const aiClient = getAI();
  if (!aiClient) {
    throw new Error('GEMINI_API_DISABLED');
  }

  const response = await aiClient.models.generateContent({
    model: "gemini-3.1-flash-tts-preview",
    contents: [{ parts: [{ text: `Say clearly in ${lang === 'en' ? 'American English' : 'Albanian'}: ${text}` }] }],
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: lang === 'en' ? 'Puck' : 'Kore' },
        },
      },
    },
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) {
    throw new Error('Synthesizer empty response candidate');
  }

  const audioBuffer = base64ToArrayBuffer(base64Audio);
  const roundedLength = Math.floor(audioBuffer.byteLength / 2) * 2;
  const int16Data = new Int16Array(audioBuffer.slice(0, roundedLength));

  // Wrap inside a standard RIFF/WAVE header
  const wavBuffer = createWavFile(int16Data, 24000);
  const blob = new Blob([wavBuffer], { type: 'audio/wav' });
  
  // Cache the final high fidelity offline .wav binary blob
  await db.words.update(wordId, { [dbField]: blob });
  return true;
}

