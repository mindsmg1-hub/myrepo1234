import React, { useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Bot,
  Camera,
  CheckCircle2,
  RotateCcw,
  Send,
  Trash2,
  Upload,
} from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import type { WasteIdentificationResult } from '../types.ts';

interface SegregationCategory {
  id: string;
  name: string;
  binColor: string;
  explanation: string;
  examples: string[];
  separation: string;
  preparation: string;
  storage: string;
  recyclingProcess: string;
  mistakes: string[];
  localGuidance: string;
}

const SEGREGATION_CATEGORIES: SegregationCategory[] = [
  {
    id: 'wet',
    name: 'Wet Waste (Biodegradable)',
    binColor: 'Green Bin',
    explanation: 'Organic kitchen and garden waste that decomposes naturally into nutrient-rich compost or biogas.',
    examples: ['Fruit & vegetable peels', 'Coffee grounds & tea leaves', 'Cooked food scraps', 'Garden clippings'],
    separation: 'Keep strictly separate from plastics, foils, and glass in a ventilated bin.',
    preparation: 'Drain excess liquids before placing in the wet waste bin.',
    storage: 'Use a covered breathable bin; empty daily or compost via aerobic bin.',
    recyclingProcess: 'Aerobic windrow composting, vermicomposting, or anaerobic bio-methanation.',
    mistakes: ['Throwing plastic milk pouches or tea bags with staples into wet waste', 'Mixing sanitary waste with kitchen waste'],
    localGuidance: 'In most Indian municipalities (SWM Rules 2016), wet waste is collected daily for composting.',
  },
  {
    id: 'dry',
    name: 'Dry Waste (Clean Recyclables)',
    binColor: 'Blue Bin',
    explanation: 'Non-biodegradable, clean, dry materials suitable for sorting at Material Recovery Facilities (MRFs).',
    examples: ['Clean cardboard', 'PET bottles', 'Metal tins', 'Tetra Pak cartons'],
    separation: 'Keep 100% free of food residue, oil, and moisture.',
    preparation: 'Rinse, dry completely, and flatten boxes or bottles to save volume.',
    storage: 'Store in a dry sack or bin away from kitchen moisture.',
    recyclingProcess: 'Sorted manually or optically at MRF into baled polymers, pulp, and scrap metal.',
    mistakes: ['Putting greasy pizza boxes or wet paper in dry waste', 'Leaving liquids inside bottles'],
    localGuidance: 'Collected twice weekly or daily via dry-waste collection centres depending on municipal ward rules.',
  },
  {
    id: 'plastic',
    name: 'Plastic (Polymers #1–#7)',
    binColor: 'Blue / Dry Stream',
    explanation: 'Synthetic polymers ranging from rigid PET (#1) and HDPE (#2) to flexible MLP wrappers.',
    examples: ['Water & beverage bottles (PET)', 'Detergent jugs (HDPE)', 'Clean courier pouches (LDPE)', 'Food containers (PP)'],
    separation: 'Separate rigid bottles from multi-layered snack wrappers where local recyclers request it.',
    preparation: 'Empty, rinse with minimal greywater, dry, and keep caps loosely attached if accepted.',
    storage: 'Keep dry in reusable sacks; avoid crushing with food waste.',
    recyclingProcess: 'Shredding, washing, hot-flake extrusion into recycled pellets (rPET/rHDPE).',
    mistakes: ['Assuming all bioplastics compost in backyard bins', 'Contaminating batches with oil bottles'],
    localGuidance: 'Check local MRF acceptance for #3 PVC, #6 Polystyrene, and multi-layered packaging.',
  },
  {
    id: 'paper',
    name: 'Paper & Cardboard',
    binColor: 'Blue / Dry Stream',
    explanation: 'Cellulose-based fibre materials with high recyclability when kept clean and dry.',
    examples: ['Newspapers & notebooks', 'Corrugated shipping boxes', 'Office paper', 'Clean paperboard sleeves'],
    separation: 'Remove plastic tape, bubble mailers, and metallic spiral bindings.',
    preparation: 'Flatten corrugated cartons and stack flat to prevent tearing.',
    storage: 'Keep completely dry; damp paper degrades fibres and grows mould.',
    recyclingProcess: 'Hydropulping, de-inking, screening, and pressing into recycled kraft paper or newsprint.',
    mistakes: ['Including tissue paper, thermal receipts (BPA), or wax-coated cups'],
    localGuidance: 'Widely accepted by municipal dry waste centres and local kabadiwala networks.',
  },
  {
    id: 'glass',
    name: 'Glass',
    binColor: 'Dry / Dedicated Glass Crate',
    explanation: 'Infinitely recyclable mineral material when unbroken or colour-sorted and uncontaminated.',
    examples: ['Beverage bottles', 'Jam & pickle jars', 'Sauce bottles'],
    separation: 'Do not mix heat-resistant Pyrex, mirrors, or tube lights with container glass.',
    preparation: 'Rinse jars, remove metal lids (recycle separately), and wrap broken glass safely.',
    storage: 'Store upright in rigid crates to prevent shattering.',
    recyclingProcess: 'Crushed into cullet, magnetically cleaned, and melted in glass furnaces.',
    mistakes: ['Mixing ceramic mugs, porcelain, or CFL bulbs into container glass'],
    localGuidance: 'Wrap broken shards in thick newspaper and label clearly for collector safety.',
  },
  {
    id: 'metal',
    name: 'Metal (Ferrous & Non-Ferrous)',
    binColor: 'Blue / Metal Scrap',
    explanation: 'High-value infinitely recyclable metals including aluminium and tinplate steel.',
    examples: ['Aluminium beverage cans', 'Clean food tins', 'Clean aluminium foil balls', 'Scrap steel utensils'],
    separation: 'Separate empty pressurised aerosol cans and check local rules before disposal.',
    preparation: 'Rinse food cans cleanly; compress cans if space allows.',
    storage: 'Keep dry to minimise rust and sharp edges.',
    recyclingProcess: 'Eddy-current / magnetic sorting, smelting, and rolling into new sheet metal.',
    mistakes: ['Leaving sharp lids loose', 'Discarding paint tins with wet solvent inside'],
    localGuidance: 'High recovery rate via local scrap dealers and municipal MRFs.',
  },
  {
    id: 'ewaste',
    name: 'Electronic Waste (E-Waste)',
    binColor: 'Dedicated E-Waste Drop-off',
    explanation: 'Discarded electrical or electronic devices containing recoverable precious metals and toxic substances like lead, cadmium, and lithium.',
    examples: ['Smartphones & chargers', 'Laptops & circuit boards', 'Cables, keyboards, mice', 'Dead power banks'],
    separation: 'NEVER place batteries or electronics in wet, dry, or general municipal bins.',
    preparation: 'Back up and factory-reset personal data; tape lithium battery terminals to prevent short circuits.',
    storage: 'Store in a cool, dry box away from heat and moisture until drop-off.',
    recyclingProcess: 'Dismantling, PCB recovery, and certified smelter refining under E-Waste Management Rules.',
    mistakes: ['Throwing swollen lithium batteries in household trash (major fire hazard)'],
    localGuidance: 'Use authorised E-Waste recyclers or manufacturer take-back centres listed on the Recycling Map.',
  },
  {
    id: 'hazardous',
    name: 'Hazardous Household Waste',
    binColor: 'Red / Domestic Hazardous',
    explanation: 'Toxic, flammable, infectious, or corrosive household items requiring specialised safe disposal.',
    examples: ['Expired medicines', 'Sanitary & biomedical waste', 'CFL bulbs & thermometers', 'Pesticide & paint cans'],
    separation: 'Isolate strictly from wet and dry waste streams.',
    preparation: 'Wrap sanitary waste in newspaper marked with a red dot; keep chemicals in sealed original containers.',
    storage: 'Keep out of reach of children and away from heat sources.',
    recyclingProcess: 'Controlled high-temperature incineration or authorised hazardous containment.',
    mistakes: ['Flushing expired antibiotics down drains', 'Breaking mercury CFL bulbs indoors'],
    localGuidance: 'India SWM Rules mandate separate domestic hazardous collection bins or pharmacy take-back.',
  },
  {
    id: 'organic',
    name: 'Garden & Woody Organic Waste',
    binColor: 'Green / Compost Pit',
    explanation: 'Carbon-rich dry leaves, twigs, and coconut shells ideal as "browns" for balancing wet kitchen compost.',
    examples: ['Dry fallen leaves', 'Pruned branches', 'Coconut husks', 'Sawdust (untreated wood)'],
    separation: 'Keep free of treated/painted timber and plastic garden twine.',
    preparation: 'Shred larger branches or mix dry leaves 2:1 with wet kitchen scraps.',
    storage: 'Dry leaf-mulch bays or community leaf composters.',
    recyclingProcess: 'Leaf-mould composting or biochar pyrolysis where permitted.',
    mistakes: ['Burning dry leaves (causes severe PM2.5 air pollution)'],
    localGuidance: 'Most cities prohibit open leaf burning; use ward leaf-composting pits.',
  },
  {
    id: 'reusable',
    name: 'Reusable & Repairable Materials',
    binColor: 'Repair & Reuse Exchange',
    explanation: 'Functional or repairable goods whose highest environmental value comes from extending product life rather than shredding.',
    examples: ['Wearable textiles & shoes', 'Books & stationery', 'Repairable small appliances', 'Clean glass jars & containers'],
    separation: 'Keep clean, dry, and intact before donating or exchanging.',
    preparation: 'Wash textiles, wipe appliances, and note any minor faults clearly.',
    storage: 'Clean boxes ready for Repair & Reuse Exchange or NGO donation drives.',
    recyclingProcess: 'Direct community reuse, repair café refurbishment, or textile upcycling.',
    mistakes: ['Donating damp, mouldy, or torn non-wearable rags as clothing'],
    localGuidance: 'List items directly in the Green Connect Repair & Reuse Exchange module.',
  },
];

const QUIZ_QUESTIONS = [
  {
    q: 'Where should a swollen lithium-ion phone battery be placed?',
    options: ['Blue dry-waste bin', 'Dedicated authorised E-Waste drop-off with taped terminals', 'Green wet-waste bin'],
    answer: 1,
    explain: 'Lithium batteries pose severe fire risks in compactors and must go to certified e-waste handlers.',
  },
  {
    q: 'Why must dry recyclables be rinsed and dried before placing them in the Blue bin?',
    options: [
      'Food moisture contaminates paper fibres and attracts pests at the MRF',
      'To increase their weight',
      'Water helps plastics melt faster',
    ],
    answer: 0,
    explain: 'Moisture and food grease ruin batches of paper and cardboard, sending otherwise recyclable material to landfill.',
  },
  {
    q: 'Which item should NOT be placed in household container glass recycling?',
    options: ['Clean jam jar', 'Sauce bottle', 'Broken mirror or Pyrex baking dish'],
    answer: 2,
    explain: 'Mirrors and heat-resistant borosilicate glass have different melting points and coatings that ruin container glass batches.',
  },
  {
    q: 'What is the best practice for dry fallen garden leaves?',
    options: ['Burn them in a pile', 'Use them as carbon-rich brown material in composting or leaf pits', 'Seal them in plastic bags'],
    answer: 1,
    explain: 'Composting dry leaves prevents toxic PM2.5 smoke and builds soil organic matter.',
  },
];

export const AiGreenAssistantView: React.FC = () => {
  const [messages, setMessages] = useState<{ role: 'user' | 'assistant'; text: string }[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendPrompt = async (textToSend: string) => {
    if (!textToSend.trim() || loading) return;
    const nextHistory = [...messages, { role: 'user' as const, text: textToSend.trim() }];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ reply: string }>('/api/ai/assistant', {
        method: 'POST',
        body: JSON.stringify({ message: textToSend.trim(), history: messages }),
      });
      setMessages([...nextHistory, { role: 'assistant', text: res.reply }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach AI Green Assistant.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="holo-panel rounded-2xl p-6 space-y-2">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <h1 className="text-2xl font-display font-bold text-white flex items-center gap-2.5">
            <Bot className="w-6 h-6 text-[#00F5FF]" /> AI Green Assistant
          </h1>
          <button
            type="button"
            onClick={() => {
              setMessages([]);
              setError(null);
            }}
            className="px-3 py-1.5 rounded-lg border border-cyan-500/30 text-xs text-slate-300 hover:text-white flex items-center gap-1.5"
          >
            <Trash2 className="w-3.5 h-3.5" /> Clear Conversation
          </button>
        </div>
        <p className="text-sm text-slate-400">
          Powered by server-side Google Gemini. Ask about waste segregation, campaign planning, repair/reuse options, or interpreting environmental metrics.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          'How should we set up a 3-bin waste segregation station in an Indian apartment complex?',
          'Plan a 2-hour weekend e-waste collection drive checklist for a school Green Club.',
          'How do I prepare oily plastic food containers vs clean PET bottles for recycling?',
          'What repair and reuse steps should I try before discarding an old laptop?',
        ].map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => void sendPrompt(q)}
            className="px-3 py-1.5 rounded-lg bg-[#070B14] border border-cyan-500/25 text-xs text-cyan-200 hover:border-[#00F5FF] text-left"
          >
            {q}
          </button>
        ))}
      </div>

      <div className="holo-panel rounded-2xl p-5 flex flex-col gap-4 min-h-[380px]">
        <div className="flex-1 space-y-3 max-h-[460px] overflow-y-auto pr-1">
          {messages.length === 0 ? (
            <div className="text-center py-14 text-sm text-slate-400">
              Start a conversation or select one of the suggested prompts above.
            </div>
          ) : (
            messages.map((m, idx) => (
              <div
                key={idx}
                className={`p-3.5 rounded-xl text-sm whitespace-pre-wrap leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-cyan-500/15 border border-cyan-500/35 text-white ml-8'
                    : 'bg-[#050810] border border-white/10 text-slate-200 mr-8'
                }`}
              >
                <div className="text-[11px] font-mono text-[#00F5FF] mb-1">
                  {m.role === 'user' ? 'YOU' : 'GREEN CONNECT AI'}
                </div>
                {m.text}
              </div>
            ))
          )}
          {loading && (
            <div className="p-3.5 rounded-xl bg-[#050810] border border-cyan-500/20 text-xs font-mono text-[#00F5FF]">
              Analysing query with Gemini...
            </div>
          )}
        </div>

        {error && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" /> {error}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendPrompt(input);
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a sustainability, recycling, or campaign planning question..."
            className="flex-1 rounded-xl bg-[#050810] border border-cyan-500/35 px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#00F5FF]"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="px-5 py-2.5 rounded-xl bg-[#00F5FF] text-slate-950 font-semibold text-sm flex items-center gap-1.5 disabled:opacity-50"
          >
            <Send className="w-4 h-4" /> Send
          </button>
        </form>
      </div>
    </div>
  );
};

export const SmartWasteIdentifierView: React.FC = () => {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [base64Data, setBase64Data] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string>('image/jpeg');
  const [userNote, setUserNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<WasteIdentificationResult | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMimeType(file.type || 'image/jpeg');
    setResult(null);
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      setPreviewUrl(dataUrl);
      const commaIdx = dataUrl.indexOf(',');
      setBase64Data(commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl);
    };
    reader.readAsDataURL(file);
  };

  const handleAnalyze = async () => {
    if (!base64Data) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ result: WasteIdentificationResult }>('/api/ai/identify-waste', {
        method: 'POST',
        body: JSON.stringify({ base64Data, mimeType, userNote }),
      });
      setResult(res.result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Waste identification failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="holo-panel rounded-2xl p-6 space-y-2">
        <h1 className="text-2xl font-display font-bold text-white flex items-center gap-2.5">
          <Camera className="w-6 h-6 text-[#FF35D3]" /> Smart Waste Identifier
        </h1>
        <p className="text-sm text-slate-400">
          Upload or capture a photograph of an item. Gemini analyses likely materials, recommends segregation and preparation, and clearly states uncertainty. AI results are advisory and do not automatically verify material collection claims.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 holo-panel rounded-2xl p-5 space-y-4">
          <label className="block border-2 border-dashed border-cyan-500/35 rounded-xl p-6 text-center cursor-pointer hover:border-[#00F5FF] transition-colors">
            <Upload className="w-8 h-8 text-[#00F5FF] mx-auto mb-2" />
            <div className="text-sm font-medium text-white">Upload or Capture Waste Photo</div>
            <div className="text-xs text-slate-400 mt-1">Supports JPEG, PNG, WebP</div>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={handleFileChange}
            />
          </label>

          {previewUrl && (
            <img
              src={previewUrl}
              alt="Uploaded item preview for waste identification"
              className="w-full h-56 object-contain rounded-xl bg-[#050810] border border-white/10"
            />
          )}

          <input
            type="text"
            value={userNote}
            onChange={(e) => setUserNote(e.target.value)}
            placeholder="Optional note (e.g. 'plastic bottle with #2 symbol' or 'old charger')"
            className="w-full rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-xs text-white"
          />

          <button
            type="button"
            disabled={!base64Data || loading}
            onClick={handleAnalyze}
            className="w-full py-2.5 rounded-lg bg-[#FF35D3] text-slate-950 font-semibold text-sm disabled:opacity-50"
          >
            {loading ? 'Analysing Material...' : 'Identify Material & Segregation'}
          </button>

          {error && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
              {error}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 holo-panel rounded-2xl p-5 space-y-4">
          <h2 className="text-base font-display font-bold text-white">Identification & Segregation Output</h2>
          {!result ? (
            <div className="text-sm text-slate-400 py-14 text-center">
              Upload an image and click Identify Material to receive structured segregation guidance.
            </div>
          ) : (
            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3 rounded-lg bg-[#050810] border border-cyan-500/25">
                  <div className="text-xs text-slate-400">Primary Category</div>
                  <div className="font-semibold text-[#00F5FF] mt-0.5">{result.primaryCategory}</div>
                </div>
                <div className="p-3 rounded-lg bg-[#050810] border border-cyan-500/25">
                  <div className="text-xs text-slate-400">Recommended Stream</div>
                  <div className="font-semibold text-emerald-300 mt-0.5">{result.segregationBin}</div>
                </div>
                <div className="p-3 rounded-lg bg-[#050810] border border-cyan-500/25">
                  <div className="text-xs text-slate-400">AI Confidence</div>
                  <div className="font-mono font-semibold text-[#FF35D3] uppercase mt-0.5">
                    {result.confidenceLevel}
                  </div>
                </div>
              </div>

              <div>
                <div className="text-xs font-mono text-slate-400 mb-1">Likely Items Detected</div>
                <div className="text-slate-200">{result.likelyItems.join(' · ')}</div>
              </div>

              <div>
                <div className="text-xs font-mono text-slate-400 mb-1">Preparation Steps</div>
                <ul className="list-disc list-inside space-y-1 text-slate-300 text-xs">
                  {result.preparationSteps.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ul>
              </div>

              <div className="p-3 rounded-lg bg-[#050810] border border-white/10 text-xs space-y-1.5">
                <div className="font-semibold text-white">Recycling Guidance</div>
                <p className="text-slate-300">{result.recyclingGuidance}</p>
              </div>

              <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs space-y-1">
                <div className="font-semibold text-amber-200">Uncertainty & Local Rule Verification</div>
                <p className="text-amber-100/90">{result.uncertaintyNotes}</p>
                <p className="text-slate-300 mt-1">{result.localCheckAdvice}</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const WasteSegregationCentreView: React.FC = () => {
  const [selectedId, setSelectedId] = useState(SEGREGATION_CATEGORIES[0].id);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);

  const active = SEGREGATION_CATEGORIES.find((c) => c.id === selectedId) || SEGREGATION_CATEGORIES[0];
  const score = QUIZ_QUESTIONS.reduce(
    (acc, q, idx) => (quizAnswers[idx] === q.answer ? acc + 1 : acc),
    0
  );

  return (
    <div className="space-y-6">
      <div className="holo-panel rounded-2xl p-6 space-y-2">
        <h1 className="text-2xl font-display font-bold text-white flex items-center gap-2.5">
          <BookOpen className="w-6 h-6 text-[#00F5FF]" /> Waste Segregation Learning Centre
        </h1>
        <p className="text-sm text-slate-400">
          Comprehensive separation, preparation, storage, and recovery protocols across 10 core waste streams, plus an interactive knowledge check.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 space-y-2">
          {SEGREGATION_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedId(cat.id)}
              className={`w-full text-left px-4 py-3 rounded-xl border transition-colors ${
                cat.id === selectedId
                  ? 'bg-[#00F5FF]/15 border-[#00F5FF] text-white'
                  : 'bg-[#060A13] border-white/10 text-slate-300 hover:border-cyan-500/40'
              }`}
            >
              <div className="text-sm font-semibold">{cat.name}</div>
              <div className="text-xs font-mono text-[#00F5FF] mt-0.5">{cat.binColor}</div>
            </button>
          ))}
        </div>

        <div className="lg:col-span-8 holo-panel rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-cyan-500/20 pb-4">
            <h2 className="text-xl font-display font-bold text-white">{active.name}</h2>
            <span className="font-mono text-xs text-[#00F5FF]">{active.binColor}</span>
          </div>

          <p className="text-sm text-slate-200 leading-relaxed">{active.explanation}</p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-[#050810] border border-white/10 space-y-1.5">
              <div className="font-semibold text-[#00F5FF]">Common Examples</div>
              <ul className="list-disc list-inside text-slate-300 space-y-1">
                {active.examples.map((ex) => (
                  <li key={ex}>{ex}</li>
                ))}
              </ul>
            </div>
            <div className="p-4 rounded-xl bg-[#050810] border border-white/10 space-y-1.5">
              <div className="font-semibold text-rose-300">Common Mistakes to Avoid</div>
              <ul className="list-disc list-inside text-slate-300 space-y-1">
                {active.mistakes.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="space-y-1">
              <div className="font-semibold text-white">Correct Separation</div>
              <p className="text-slate-400">{active.separation}</p>
            </div>
            <div className="space-y-1">
              <div className="font-semibold text-white">Preparation Instructions</div>
              <p className="text-slate-400">{active.preparation}</p>
            </div>
            <div className="space-y-1">
              <div className="font-semibold text-white">Storage Guidance</div>
              <p className="text-slate-400">{active.storage}</p>
            </div>
            <div className="space-y-1">
              <div className="font-semibold text-white">Recycling Process</div>
              <p className="text-slate-400">{active.recyclingProcess}</p>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200">
            <strong>Local Disposal Guidance:</strong> {active.localGuidance}
          </div>
        </div>
      </div>

      {/* Interactive Eco Quiz */}
      <div className="holo-panel rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-display font-bold text-white">Segregation Knowledge Challenge</h2>
          {quizSubmitted && (
            <div className="flex items-center gap-3 text-xs font-mono">
              <span className="text-[#00F5FF]">
                Score: {score} / {QUIZ_QUESTIONS.length}
              </span>
              <button
                type="button"
                onClick={() => {
                  setQuizAnswers({});
                  setQuizSubmitted(false);
                }}
                className="text-slate-300 hover:text-white flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Retry
              </button>
            </div>
          )}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {QUIZ_QUESTIONS.map((q, qIdx) => (
            <div key={qIdx} className="p-4 rounded-xl bg-[#050810] border border-white/10 space-y-2.5 text-xs">
              <div className="font-semibold text-white">
                {qIdx + 1}. {q.q}
              </div>
              <div className="space-y-1.5">
                {q.options.map((opt, optIdx) => {
                  const selected = quizAnswers[qIdx] === optIdx;
                  const isRight = quizSubmitted && optIdx === q.answer;
                  const isWrongSelected = quizSubmitted && selected && optIdx !== q.answer;
                  return (
                    <button
                      key={optIdx}
                      type="button"
                      disabled={quizSubmitted}
                      onClick={() => setQuizAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))}
                      className={`w-full text-left px-3 py-2 rounded-lg border transition-colors ${
                        isRight
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                          : isWrongSelected
                          ? 'bg-rose-500/20 border-rose-400 text-rose-200'
                          : selected
                          ? 'bg-[#00F5FF]/20 border-[#00F5FF] text-white'
                          : 'bg-[#090E18] border-white/10 text-slate-300 hover:border-cyan-500/40'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
              {quizSubmitted && (
                <div className="text-[11px] text-slate-400 flex items-start gap-1.5 pt-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{q.explain}</span>
                </div>
              )}
            </div>
          ))}
        </div>
        {!quizSubmitted && (
          <button
            type="button"
            onClick={() => setQuizSubmitted(true)}
            className="px-5 py-2 rounded-lg bg-[#00F5FF] text-slate-950 font-semibold text-xs"
          >
            Check Quiz Answers
          </button>
        )}
      </div>
    </div>
  );
};
