import { GoogleGenAI } from "@google/genai";

const fileToGenerativePart = async (file: File) => {
  const base64EncodedDataPromise = new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result.split(',')[1]);
      }
    };
    reader.readAsDataURL(file);
  });

  return {
    inlineData: {
      data: await base64EncodedDataPromise,
      mimeType: file.type,
    },
  };
};

export const transcribeAudio = async (audioFile: File): Promise<string> => {
  try {
    const apiKey = process.env.API_KEY;
    if (!apiKey) {
      throw new Error("API Key not found");
    }

    const ai = new GoogleGenAI({ apiKey });
    const audioPart = await fileToGenerativePart(audioFile);

    const prompt = `
      Please transcribe the lyrics of this audio file exactly as they are sung.
      Output only the raw lyrics text. 
      Do not include timestamps.
      Do not include labels like [Verse] or [Chorus].
      Separate lines naturally where the singer pauses or breathes.
      If the audio is in Japanese, use appropriate Kanji/Kana.
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash', // Supports audio input
      contents: {
        parts: [audioPart, { text: prompt }]
      }
    });

    return response.text || "";
  } catch (error) {
    console.error("Transcription error:", error);
    throw error;
  }
};

export const generateLrcFromAudioAndText = async (audioFile: File, lyricsText: string): Promise<string> => {
  try {
    const apiKey = process.env.API_KEY;
    if (!apiKey) {
      throw new Error("API Key not found");
    }

    const ai = new GoogleGenAI({ apiKey });
    const audioPart = await fileToGenerativePart(audioFile);

    const prompt = `
      I will provide an audio file and the lyrics text for it.
      Your task is to synchronize the lyrics with the audio and output a standard LRC format file.
      
      Here are the lyrics:
      ${lyricsText}

      Instructions:
      1. Output ONLY the LRC content.
      2. Match every line of the provided lyrics to the audio.
      3. Use the format [mm:ss.xx] for timestamps.
      4. Do not wrap the output in markdown code blocks (like \`\`\`lrc).
      5. Ensure the timestamps are accurate to the start of the line.
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: {
        parts: [audioPart, { text: prompt }]
      }
    });

    return response.text || "";
  } catch (error) {
    console.error("Auto-sync error:", error);
    throw error;
  }
};