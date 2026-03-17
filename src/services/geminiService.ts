import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export async function searchRealTimeIntel(query: string) {
  try {
    let retries = 0;
    const maxRetries = 1;
    
    while (retries <= maxRetries) {
      try {
        const response = await ai.models.generateContent({
          model: "gemini-3-flash-preview",
          contents: `Search for the latest real-time tactical or military news related to: "${query}". 
          Provide a factual report including the source of the news. 
          If no recent real news is found, state that clearly.
          Return the data in the specified JSON format.`,
          config: {
            tools: [{ googleSearch: {} }],
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING, description: "Short descriptive title of the event" },
                description: { type: Type.STRING, description: "Detailed description of the event" },
                text: { type: Type.STRING, description: "The raw factual news report" },
                source: { type: Type.STRING, description: "The news source name" },
                sourceUrl: { type: Type.STRING, description: "The URL to the news source" },
                severity: { type: Type.STRING, enum: ["low", "medium", "high", "critical"] },
                confidence: { type: Type.NUMBER, description: "Confidence score from 0 to 1" },
                type: { 
                  type: Type.STRING, 
                  enum: ["military", "airstrike", "artillery", "explosion", "troop_movement", "government", "protests", "security", "infrastructure", "natural", "naval", "cyber", "nuclear", "evacuation", "general"] 
                },
                summaryFa: { type: Type.STRING, description: "Tactical summary in Persian" },
                country: { type: Type.STRING, description: "Primary country affected" },
                advancement: {
                  type: Type.OBJECT,
                  properties: {
                    country: { type: Type.STRING, description: "Country name" },
                    path: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.ARRAY,
                        items: { type: Type.NUMBER },
                        description: "[lat, lng]"
                      }
                    }
                  }
                },
                locations: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      name: { type: Type.STRING },
                      lat: { type: Type.NUMBER },
                      lng: { type: Type.NUMBER }
                    },
                    required: ["name", "lat", "lng"]
                  }
                }
              },
              required: ["text", "source", "locations"]
            }
          }
        });

        return JSON.parse(response.text || "{}");
      } catch (e: any) {
        const isQuotaError = e?.status === 429 || e?.message?.includes('429') || e?.message?.includes('quota') || e?.message?.includes('RESOURCE_EXHAUSTED');
        if (isQuotaError && retries < maxRetries) {
          retries++;
          await new Promise(resolve => setTimeout(resolve, 2000));
          continue;
        }
        throw e;
      }
    }
  } catch (e) {
    console.warn("Real-time search failed (likely quota):", e);
    return null;
  }
}

export async function extractAlertData(text: string) {
  // Simple fallback for common locations to keep app functional during quota limits
  const fallbackExtract = (t: string) => {
    const locations = [
      { name: "Tehran", lat: 35.6892, lng: 51.3890 },
      { name: "Isfahan", lat: 32.6546, lng: 51.6680 },
      { name: "Shiraz", lat: 29.5918, lng: 52.5837 },
      { name: "Tabriz", lat: 38.0962, lng: 46.2731 },
      { name: "Mashhad", lat: 36.2972, lng: 59.6067 },
      { name: "Bandar Abbas", lat: 27.1833, lng: 56.2667 },
      { name: "Kermanshah", lat: 34.3142, lng: 47.0650 },
      { name: "Natanz", lat: 33.5111, lng: 51.9111 },
      { name: "Parchin", lat: 35.5222, lng: 51.7694 }
    ];
    
    const found = locations.filter(loc => t.toLowerCase().includes(loc.name.toLowerCase()));
    if (found.length > 0) {
      let type: any = 'general';
      const tl = t.toLowerCase();
      if (tl.includes('missile') || tl.includes('drone') || tl.includes('airstrike')) type = 'airstrike';
      else if (tl.includes('explosion') || tl.includes('blast')) type = 'explosion';
      else if (tl.includes('troop') || tl.includes('convoy')) type = 'troop_movement';
      else if (tl.includes('combat') || tl.includes('military')) type = 'military';
      else if (tl.includes('ship') || tl.includes('naval') || tl.includes('maritime')) type = 'naval';
      else if (tl.includes('cyber') || tl.includes('hacking')) type = 'cyber';
      else if (tl.includes('nuclear') || tl.includes('radiation')) type = 'nuclear';
      else if (tl.includes('evacuation') || tl.includes('refugee')) type = 'evacuation';
      
      return {
        title: found[0].name + " Incident",
        description: t,
        severity: 'medium',
        confidence: 0.7,
        type,
        summaryFa: "پردازش خودکار (حالت پشتیبان)",
        locations: found
      };
    }
    return null;
  };

  try {
    let retries = 0;
    const maxRetries = 2;
    
    while (retries < maxRetries) {
      try {
        const response = await ai.models.generateContent({
          model: "gemini-3-flash-preview",
          contents: `Extract tactical alert data from this text: "${text}". 
          Identify locations mentioned and categorize the alert into one of these types:
          - military: Combat, attack, military operation
          - airstrike: Airstrike, missile, drone
          - artillery: Artillery, MLRS, rockets
          - explosion: Explosion, blast, bomb
          - troop_movement: Troop movement, military convoy
          - government: Government decisions, political statements
          - protests: Protests, social events, civil unrest
          - security: Police operations, arrests, security incidents
          - infrastructure: Damage to buildings, bridges, or infrastructure
          - natural: Fire, accident, natural crisis
          - naval: Naval operations, ship incidents, maritime conflict
          - cyber: Cyber attacks, hacking, digital infrastructure disruption
          - nuclear: Nuclear incidents, radiation, CBRN threats
          - evacuation: Mass evacuation, refugee movements
          - general: Other general news
          If the text describes territorial progress or a front line, include the 'advancement' object with the country name and a path of coordinates (at least 3 points) representing the front line or area.
          Also provide a short, tactical summary of the alert in Persian.
          Return the data in the specified JSON format.`,
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING, description: "Short descriptive title of the event" },
                description: { type: Type.STRING, description: "Detailed description of the event" },
                severity: { type: Type.STRING, enum: ["low", "medium", "high", "critical"] },
                confidence: { type: Type.NUMBER, description: "Confidence score from 0 to 1" },
                type: { 
                  type: Type.STRING, 
                  enum: ["military", "airstrike", "artillery", "explosion", "troop_movement", "government", "protests", "security", "infrastructure", "natural", "naval", "cyber", "nuclear", "evacuation", "general"] 
                },
                summaryFa: { type: Type.STRING, description: "Tactical summary in Persian" },
                country: { type: Type.STRING, description: "Primary country affected" },
                advancement: {
                  type: Type.OBJECT,
                  properties: {
                    country: { type: Type.STRING, description: "Country name" },
                    path: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.ARRAY,
                        items: { type: Type.NUMBER },
                        description: "[lat, lng]"
                      }
                    }
                  }
                },
                locations: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      name: { type: Type.STRING },
                      lat: { type: Type.NUMBER },
                      lng: { type: Type.NUMBER }
                    },
                    required: ["name", "lat", "lng"]
                  }
                }
              },
              required: ["type", "locations"]
            }
          }
        });

        return JSON.parse(response.text || "{}");
      } catch (e: any) {
        if (e?.status === 429 || e?.message?.includes('429') || e?.message?.includes('quota')) {
          retries++;
          const delay = Math.pow(2, retries) * 1000;
          await new Promise(resolve => setTimeout(resolve, delay));
          continue;
        }
        throw e;
      }
    }
    // If all retries fail, use fallback
    return fallbackExtract(text);
  } catch (e) {
    console.warn("AI Quota hit or error, using fallback extraction.");
    return fallbackExtract(text);
  }
}

export async function translateNews(news: any[]) {
  try {
    let retries = 0;
    const maxRetries = 1;

    while (retries <= maxRetries) {
      try {
        const response = await ai.models.generateContent({
          model: "gemini-3-flash-preview",
          contents: `Translate the following news titles and snippets into Persian. 
          Return the data as a JSON array of objects with 'titleFa', 'contentFa' and 'country' fields.
          News to translate: ${JSON.stringify(news.map(n => ({ title: n.title, content: n.contentSnippet })))}`,
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  titleFa: { type: Type.STRING },
                  contentFa: { type: Type.STRING },
                  country: { type: Type.STRING, description: "Country this news is primarily about" }
                },
                required: ["titleFa", "contentFa"]
              }
            }
          }
        });

        return JSON.parse(response.text || "[]");
      } catch (e: any) {
        const isQuotaError = e?.status === 429 || e?.message?.includes('429') || e?.message?.includes('quota') || e?.message?.includes('RESOURCE_EXHAUSTED');
        if (isQuotaError && retries < maxRetries) {
          retries++;
          await new Promise(resolve => setTimeout(resolve, 2000));
          continue;
        }
        throw e;
      }
    }
  } catch (e) {
    console.error("News translation failed:", e);
    return [];
  }
}

export async function generateAudioSummary(items: any[], lang: 'en' | 'fa' = 'en') {
  try {
    // 1. Generate a conversational script
    const scriptResponse = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Create a concise, professional news broadcast script summarizing these events: ${JSON.stringify(items.map(i => ({ title: i.title, description: i.description || i.text })))}. 
      The script should be in ${lang === 'fa' ? 'Persian' : 'English'}. 
      Make it sound like a tactical briefing or a news radio update. 
      Keep it under 200 words.`,
    });

    const script = scriptResponse.text;
    if (!script) throw new Error("Failed to generate script");

    // 2. Convert script to audio using Gemini TTS
    const audioResponse = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: script }] }],
      config: {
        responseModalities: ["AUDIO"],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: lang === 'fa' ? 'Kore' : 'Zephyr' },
          },
        },
      },
    });

    const base64Audio = audioResponse.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) throw new Error("Failed to generate audio");

    return {
      script,
      audioUrl: `data:audio/mp3;base64,${base64Audio}`
    };
  } catch (e) {
    console.error("Audio summary generation failed:", e);
    throw e;
  }
}
