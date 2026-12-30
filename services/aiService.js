import { GoogleGenAI } from '@google/genai';

const KNOWN_DEPARTMENTS = [
  'Cardiology',
  'Neurology',
  'Pediatrics',
  'Dermatology',
  'Orthopedics',
  'General Medicine',
];

const KEYWORD_MAP = [
  {
    department: 'Cardiology',
    keywords: [
      'chest pain', 'heart', 'palpitation', 'blood pressure', 'bp', 'hypertension',
      'shortness of breath', 'buk', 'buke betha', 'hridrog', 'cardiac', 'ecg', 'cholesterol',
      'বুক', 'বুকে ব্যথা', 'হার্ট', 'রক্তচাপ', 'শ্বাসকষ্ট',
    ],
    redFlags: 'If you are experiencing severe crushing chest pain, pain radiating to your left arm or jaw, sudden cold sweats, or difficulty breathing, please call emergency services (999) or go to the nearest emergency room immediately.',
  },
  {
    department: 'Neurology',
    keywords: [
      'migraine', 'headache', 'matha betha', 'seizure', 'dizziness', 'vertigo', 'numbness',
      'tingling', 'stroke', 'memory', 'tremor', 'nerve', 'neuro', 'matha ghore',
      'মাথাব্যথা', 'মাথা ব্যথা', 'মাইগ্রেন', 'মাথা ঘোরা', 'অবশ',
    ],
    redFlags: 'Seek immediate emergency medical attention if you notice sudden facial drooping, arm weakness, slurred speech, or the worst sudden headache of your life.',
  },
  {
    department: 'Pediatrics',
    keywords: [
      'child', 'baby', 'infant', 'toddler', 'kid', 'baccha', 'shishu', 'vaccination',
      'pediatric', 'my son', 'my daughter', 'newborn',
      'বাচ্চা', 'শিশু', 'টিকা', 'ছেলে', 'মেয়ে',
    ],
    redFlags: 'Seek urgent pediatric care if a child has persistent high fever (>102°F), trouble breathing, dehydration, or unusual lethargy.',
  },
  {
    department: 'Dermatology',
    keywords: [
      'skin', 'rash', 'acne', 'eczema', 'itch', 'chulkani', 'allergy', 'hair loss',
      'dandruff', 'fungal', 'psoriasis', 'pimples', 'scab', 'derma', 'tvok',
      'ত্বক', 'চুলকানি', 'অ্যালার্জি', 'ব্রণ', 'চুল পড়া',
    ],
    redFlags: 'Seek urgent care if a rash spreads rapidly with facial/lip swelling or difficulty breathing.',
  },
  {
    department: 'Orthopedics',
    keywords: [
      'joint', 'knee', 'back pain', 'komor betha', 'bone', 'fracture', 'sprain',
      'arthritis', 'shoulder', 'neck pain', 'spine', 'hatu betha', 'muscle', 'ortho',
      'কোমর', 'হাঁটু', 'হাড়', 'জয়েন্ট', 'ঘাড় ব্যথা', 'পিঠ ব্যথা',
    ],
    redFlags: 'Seek urgent care if there is visible bone deformity, inability to bear weight, or numbness/weakness in the legs.',
  },
  {
    department: 'General Medicine',
    keywords: [
      'fever', 'jor', 'cold', 'cough', 'kashi', 'flu', 'stomach', 'pet betha', 'gastric',
      'acidity', 'diabetes', 'fatigue', 'weakness', 'sore throat', 'diarrhea', 'vomit',
    ],
    redFlags: 'Seek immediate care for persistent high fever not responding to medication, severe dehydration, or difficulty breathing.',
  },
];

function heuristicTriage(message) {
  const lower = String(message || '').toLowerCase();
  let matched = KEYWORD_MAP.find((entry) =>
    entry.keywords.some((kw) => lower.includes(kw))
  );

  if (!matched) {
    matched = KEYWORD_MAP[KEYWORD_MAP.length - 1]; // General Medicine default
  }

  return {
    recommendedDepartment: matched.department,
    urgency: lower.includes('severe') || lower.includes('chest pain') || lower.includes('faint')
      ? 'High — Prompt Consultation Advised'
      : 'Moderate — Specialist Consultation Recommended',
    summary: `Based on the symptoms you described, consulting a verified **${matched.department}** specialist is the most appropriate next step. Keep a brief log of when the symptoms started, their intensity, and any medications you are currently taking so your doctor can evaluate you thoroughly.`,
    selfCareTips: [
      'Stay well hydrated and get adequate rest while awaiting your consultation.',
      'Avoid self-medicating with prescription antibiotics or strong painkillers without clinical guidance.',
      'Note down any recent lab reports, blood pressure readings, or current prescriptions to share with your specialist.',
    ],
    redFlags: matched.redFlags,
    disclaimer:
      'AuraCare AI Health Assistant provides informational triage support only and does not constitute a medical diagnosis or replace consultation with a licensed physician.',
    source: 'clinical-triage-engine',
  };
}

/**
 * Generates structured health triage guidance using Google Gemini API (@google/genai),
 * with an intelligent clinical heuristic fallback if GEMINI_API_KEY is not configured.
 */
export async function generateHealthTriage(message, history = []) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  const modelName = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

  if (!apiKey || apiKey === 'your_gemini_api_key_here') {
    return heuristicTriage(message);
  }

  try {
    const ai = new GoogleGenAI({ apiKey });

    const systemInstruction = `You are AuraCare AI Health Assistant, an empathetic, clinical-grade telehealth triage assistant.
You understand both English and Bengali/Banglish symptom descriptions naturally.
You MUST respond with STRICT valid JSON matching this schema (no markdown code fences):
{
  "recommendedDepartment": "One of: Cardiology, Neurology, Pediatrics, Dermatology, Orthopedics, General Medicine",
  "urgency": "Low | Moderate | High — short guidance phrase",
  "summary": "Clear, empathetic 2-4 sentence initial triage guidance in the same language style as the user (English if user writes English, friendly English/Bengali mix if Banglish/Bengali).",
  "selfCareTips": ["Practical safe tip 1", "Practical safe tip 2", "Practical safe tip 3"],
  "redFlags": "Clear emergency warning signs when the patient should seek immediate ER care.",
  "disclaimer": "AuraCare AI triage insights are for informational support only and do not replace licensed clinical consultation."
}
Never diagnose definitively or prescribe prescription drugs.`;

    const recentHistory = Array.isArray(history)
      ? history
          .slice(-4)
          .map((h) => `${h.role === 'user' ? 'Patient' : 'Assistant'}: ${h.content}`)
          .join('\n')
      : '';

    const prompt = recentHistory
      ? `Conversation context:\n${recentHistory}\n\nLatest patient message: ${message}`
      : `Patient message: ${message}`;

    const candidateModels = Array.from(
      new Set([modelName, 'gemini-3.5-flash-lite', 'gemini-3-flash-preview', 'gemini-2.5-flash-lite'])
    );

    let response = null;
    let lastErr = null;
    for (const candidate of candidateModels) {
      try {
        response = await ai.models.generateContent({
          model: candidate,
          contents: prompt,
          config: {
            systemInstruction,
            temperature: 0.3,
            responseMimeType: 'application/json',
          },
        });
        if (response?.text) break;
      } catch (err) {
        lastErr = err;
      }
    }

    if (!response?.text) {
      throw lastErr || new Error('Empty response from Gemini models.');
    }

    const rawText = response.text?.trim() || '';
    const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    const parsed = JSON.parse(cleaned);

    const dept = KNOWN_DEPARTMENTS.includes(parsed.recommendedDepartment)
      ? parsed.recommendedDepartment
      : 'General Medicine';

    return {
      recommendedDepartment: dept,
      urgency: parsed.urgency || 'Moderate — Specialist Consultation Recommended',
      summary: parsed.summary || 'Please consult a licensed specialist for a thorough evaluation.',
      selfCareTips: Array.isArray(parsed.selfCareTips) ? parsed.selfCareTips.slice(0, 4) : [],
      redFlags:
        parsed.redFlags ||
        'If your symptoms worsen suddenly or you experience severe pain or trouble breathing, seek emergency care immediately.',
      disclaimer:
        parsed.disclaimer ||
        'AuraCare AI triage insights are for informational support only and do not replace licensed clinical consultation.',
      source: 'gemini-ai',
    };
  } catch (err) {
    console.warn('⚠️ [AI Service] Gemini call failed, falling back to clinical heuristic:', err.message);
    return heuristicTriage(message);
  }
}
