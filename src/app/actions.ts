'use server';

import Groq from 'groq-sdk';

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

const MODELS = [
  "llama-3.1-8b-instant",
  "llama-3.3-70b-versatile",
  "llama3-70b-8192",
  "llama3-8b-8192",
  "mixtral-8x7b-32768",
  "gemma2-9b-it"
];

export async function processPDFTextWithGroq(text: string, isTruncated = false): Promise<any> {
  let lastError = null;

  for (const model of MODELS) {
    try {
      console.log(`Attempting Groq processing with model: ${model}...`);
      const chatCompletion = await groq.chat.completions.create({
        messages: [
          {
            role: "system",
            content: `You are an automated text extraction analysis engine. Your sole purpose is to process the raw PDF text provided by the user. Do NOT ask the user to provide text. The text is provided in their message. 

Analyze the provided text.
1. Create a perfectly structured summary/context outlining exactly why the user might have extracted this text.
2. Output a deeply cleaned, formatted version of the essential text that the user can readily copy and paste.
Do NOT output conversational filler like "I'm ready to assist you" or "Here is the text". Output only the summary and the cleaned text using markdown.`
          },
          {
            role: "user",
            content: `RAW EXTACTED TEXT START\n---\n${text}\n---\nRAW EXTRACTED TEXT END`
          }
        ],
        model: model,
        temperature: 0.5,
      });

      return { 
        success: true, 
        result: chatCompletion.choices[0]?.message?.content || "No content returned.",
        modelUsed: model
      };
    } catch (error: any) {
      console.warn(`Model ${model} failed:`, error?.error?.message || error?.message || error);
      lastError = error;
    }
  }

  // If ALL models failed, we might be exceeding limits on all free tiers.
  // Truncate the text aggressively (approx 15000 characters to stay well under TPM) and retry once.
  if (!isTruncated && text.length > 15000) {
    console.log("All models failed. This is likely due to rate/token limits. Truncating text to 15,000 characters and retrying...");
    return await processPDFTextWithGroq(text.slice(0, 15000) + "\n\n...[TRUNCATED DUE TO SIZE LIMITS]...", true);
  }

  console.error("All Groq models and fallback combinations failed.", lastError);
  return { 
    success: false, 
    error: lastError?.error?.message || lastError?.message || "Failed to process text with Groq API on all fallback models." 
  };
}
