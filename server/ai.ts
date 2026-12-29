import { GoogleGenAI } from '@google/genai';
import type { WasteIdentificationResult } from '../src/types.ts';

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export function isGeminiConfigured(): boolean {
  const apiKey = process.env.GEMINI_API_KEY;
  return Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
}

export async function runEcoAssistant(params: {
  message: string;
  history: { role: 'user' | 'assistant'; text: string }[];
  contextSummary: string;
}): Promise<string> {
  const ai = getAiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
  }

  const systemInstruction = `You are the Green Connect AI Sustainability Assistant.
Your mission is to provide accurate, practical guidance on waste segregation (India wet/dry/domestic hazardous rules and global best practices), recycling preparation, reuse/repair alternatives, community campaign planning, and understanding verified environmental data.
Rules:
1. Never invent local municipal recycling rules or claim unverified environmental statistics. When local municipal bylaws may vary, clearly state that the user should confirm acceptance rules with their local municipality or verified Green Connect partner.
2. Be concise, structured, and helpful.
3. Current verified platform context: ${params.contextSummary}`;

  const conversationInput = params.history
    .slice(-8)
    .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.text}`)
    .join('\n');

  const prompt = conversationInput
    ? `${conversationInput}\nUser: ${params.message}`
    : params.message;

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: prompt,
    system_instruction: systemInstruction,
    generation_config: { thinking_level: 'low' },
    store: false,
  });

  return interaction.output_text?.trim() || 'No response generated.';
}

export async function identifyWasteFromImage(params: {
  base64Data: string;
  mimeType: string;
  userNote?: string;
}): Promise<WasteIdentificationResult> {
  const ai = getAiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
  }

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    system_instruction: `You are an expert waste segregation and material classification analyst.
Analyze the submitted image honestly. Identify likely materials (Plastic, Paper, Glass, Metal, Organic, Textiles, Electronic Waste, Hazardous Household Waste, or Mixed Materials).
Always express uncertainty clearly if labels, resin codes, or internal components cannot be seen. Never claim guaranteed recyclability without local facility verification.`,
    input: [
      {
        type: 'image',
        mime_type: params.mimeType,
        data: params.base64Data,
      },
      {
        type: 'text',
        text: params.userNote
          ? `Identify the waste/material in this image and explain segregation & preparation. User note: ${params.userNote}`
          : 'Identify the waste/material in this image and explain segregation, preparation steps, and uncertainty.',
      },
    ],
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          primaryCategory: { type: 'string' },
          likelyItems: { type: 'array', items: { type: 'string' } },
          segregationBin: { type: 'string' },
          confidenceLevel: { type: 'string', enum: ['high', 'medium', 'low'] },
          preparationSteps: { type: 'array', items: { type: 'string' } },
          recyclingGuidance: { type: 'string' },
          uncertaintyNotes: { type: 'string' },
          localCheckAdvice: { type: 'string' },
        },
        required: [
          'primaryCategory',
          'likelyItems',
          'segregationBin',
          'confidenceLevel',
          'preparationSteps',
          'recyclingGuidance',
          'uncertaintyNotes',
          'localCheckAdvice',
        ],
      },
    },
    store: false,
  });

  const raw = interaction.output_text?.trim() || '{}';
  return JSON.parse(raw) as WasteIdentificationResult;
}

export async function runAdminCommandAssistant(params: {
  query: string;
  platformSnapshot: Record<string, unknown>;
}): Promise<string> {
  const ai = getAiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
  }

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    system_instruction: `You are the Green Connect Administrator Intelligence Assistant.
You must answer strictly from the authorized platform state snapshot provided below.
Never fabricate records, counts, or verification statuses. Distinguish verified records from pending/unverified submissions.`,
    input: `Authorized Platform Data Snapshot:\n${JSON.stringify(params.platformSnapshot, null, 2)}\n\nAdministrator Query: ${params.query}`,
    generation_config: { thinking_level: 'medium' },
    store: false,
  });

  return interaction.output_text?.trim() || 'No administrative summary generated.';
}

export async function runEcoPredictionEngine(params: {
  historicalSummary: Record<string, unknown>;
}): Promise<{
  summary: string;
  assumptions: string[];
  limitations: string[];
  recommendations: string[];
}> {
  const ai = getAiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
  }

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    system_instruction: `You are an environmental data analyst. Analyze historical platform records and provide grounded operational projections.
Never present predictions as confirmed future results. Always highlight sample size limitations when data volume is small.`,
    input: `Historical Platform Records:\n${JSON.stringify(params.historicalSummary, null, 2)}`,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          summary: { type: 'string' },
          assumptions: { type: 'array', items: { type: 'string' } },
          limitations: { type: 'array', items: { type: 'string' } },
          recommendations: { type: 'array', items: { type: 'string' } },
        },
        required: ['summary', 'assumptions', 'limitations', 'recommendations'],
      },
    },
    store: false,
  });

  const raw = interaction.output_text?.trim() || '{}';
  return JSON.parse(raw) as {
    summary: string;
    assumptions: string[];
    limitations: string[];
    recommendations: string[];
  };
}

export async function draftCampaignCopy(params: {
  title: string;
  category: string;
  city: string;
}): Promise<{ description: string; objectives: string; requiredMaterials: string[] }> {
  const ai = getAiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
  }

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    system_instruction:
      'You assist community organisers in writing clear, realistic, safe environmental campaign plans. Return concise practical guidance.',
    input: `Draft a practical campaign description, measurable objectives, and required materials list for: Title="${params.title}", Category="${params.category}", City="${params.city}".`,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          description: { type: 'string' },
          objectives: { type: 'string' },
          requiredMaterials: { type: 'array', items: { type: 'string' } },
        },
        required: ['description', 'objectives', 'requiredMaterials'],
      },
    },
    store: false,
  });

  const raw = interaction.output_text?.trim() || '{}';
  return JSON.parse(raw) as {
    description: string;
    objectives: string;
    requiredMaterials: string[];
  };
}
