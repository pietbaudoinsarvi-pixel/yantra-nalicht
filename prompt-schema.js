// Deep prompt schema & Claude API client for Yantra Nalicht Studio
// Builds the system prompt and the forced tool-use schema dynamically from the current catalogues,
// and talks to /api/prompt (Vercel) or directly to the Claude API as a local fallback.

import { CATEGORIEEN, VERSIES, PALETTEN } from './versies.js';
import { SEFIROT } from './sefirot-data.js';
import { YANTRAS } from './yantras-kern.js';
import { BEWEGINGSWETTEN } from './wasm-bridge.js';

const ANTHROPIC_DIRECT_URL = 'https://api.anthropic.com/v1/messages';
const ANTHROPIC_VERSION = '2023-06-01';

// Every id here must also be in ALLOWED_MODELS in api/prompt.js.
export const CLAUDE_MODELS = [
  { id: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5 (recommended · fast & deep)' },
  { id: 'claude-opus-5-5', label: 'Claude Opus 5.5 (deepest creativity)' },
  { id: 'claude-fable-5-2', label: 'Claude Fable 5.2 (sharpest thinking)' },
  { id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5 (ultra fast)' },
];

export const PROMPT_VOORBEELDEN = [
  {
    label: 'Starlight Flora Garden',
    tekst: 'Bloom a nocturnal Starlight Flora garden with falling golden starlight rain, sparkling flowers everywhere, soft rising incense, malleable breathing lines and a Full Nada Shesha soundscape in Raga Yaman.',
  },
  {
    label: 'Hexapole Matrix Field',
    tekst: 'Switch to the Hexapole Complex Field with pixelated CMYK complex-potential streamlines, Hexapole telemetry horizon, 12-fold symmetry, crisp laser-sharp contrast and Chimera harmonic audio.',
  },
  {
    label: 'Chromatic Op-Art Orb',
    tekst: 'Transform this into a hypnotic 3D Chromatic Op-Orb with stark black and white undulating moire ribbons, intense cobalt and crimson RGB edge fringes, Chromatic Moire fluid and Sacred Bowls.',
  },
  {
    label: 'Bismuth 4D Cathedral',
    tekst: 'Build a monumental 4D cathedral in iridescent bismuth metal with negative hyperbolic curvature, slow 4D hyperrotation, a subtle plasma flow, prism dispersion and a high cathedral perspective.',
  },
  {
    label: 'Sumi-e Zen Temple',
    tekst: 'Turn this into minimalist Japanese sumi-e ink on warm washi paper with soft rising incense, a serene temple, very slow contemplative breathing and refined grainy brush lines.',
  },
  {
    label: 'Cosmic Shiva Vortex',
    tekst: 'Create an intense cosmic Shiva Nataraja with the Kerr vortex motion law, a gravitational lens, deep P7 phosphor trails, 12-fold symmetry, electric laser lines and a custom palette of indigo, fire orange and white gold.',
  },
  {
    label: 'Liquid Gold & Caustics',
    tekst: 'Forge a lush golden lotus synthesis with liquid metal fluid dynamics, strong gold caustics, hammered damascus bronze in the background, warm depth of field and a gentle 3D orbit.',
  },
  {
    label: 'Emerald & Obsidian Alchemy',
    tekst: 'Keep the current form, but give it a completely new custom colour palette of deep obsidian, emerald green, copper and moon white, with thin-film iridescence, 3 fractal golden-ratio echoes and more sharpness.',
  },
  {
    label: 'Dhyanalinga Sanctuary',
    tekst: 'Enter the Dhyanalinga sanctuary: black granite stillness with seven gleaming copper rings, the coiled Avudaiyar, the terracotta brick dome and the calm Jalaseema mirror, very slow breathing, a pronounced Dhyanalinga presence and the Dhyanalinga seven-chakra soundscape.',
  },
  {
    label: 'Linga Bhairavi Fire & Stuti',
    tekst: 'Awaken Linga Bhairavi: the three-eyed obsidian Devi in crimson kumkum fire, rising vermilion embers, hammered sanctum brass, a wall of glowing brass ghee lamps, a pronounced Bhairavi presence with a subtle touch of Dhyanalinga stillness, and the Bhairavi Stuti chant of 33 names with temple bells.',
  },
  {
    label: 'Fractal Wormhole Tunnel',
    tekst: 'Launch into the Kaleido Morphing Wormhole fractal tunnel with sweeping stained-glass spiral ribs, crackling plasma lightning arcs, subtle glowing lotus flowers along the edges, electric cyan-magenta palette and Full Nada Shesha sitar drone.',
  },
  {
    label: 'Calmer & Deeper',
    tekst: 'Halve the tempo, lower the busyness and glow a little, and increase the 3D relief and depth of field for a calm, meditative museum image.',
  },
];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function parseHexRgb(hex) {
  if (typeof hex !== 'string') return null;
  const clean = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean) && !/^[0-9a-fA-F]{3}$/.test(clean)) return null;
  const full = clean.length === 3
    ? clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2]
    : clean;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function hexToLinearBg(hex) {
  const rgb = parseHexRgb(hex);
  if (!rgb) return null;
  return rgb.map(c => {
    const s = c / 255;
    return clamp(Math.pow(s, 2.2), 0.0004, 0.25);
  });
}

export function hexToChannelGain(hex) {
  const rgb = parseHexRgb(hex);
  if (!rgb) return null;
  return rgb.map(c => clamp(c / 255, 0.02, 1.0));
}

export function normalizeHex(hex) {
  const rgb = parseHexRgb(hex);
  if (!rgb) return null;
  return '#' + rgb.map(c => c.toString(16).padStart(2, '0')).join('');
}

export function buildCustomPalette(ep, fallbackPal) {
  if (!ep || typeof ep !== 'object') return null;
  const base = fallbackPal || PALETTEN['goud-kobalt'];
  const baseCol = hexToLinearBg(ep.achtergrond) || base.baseCol;
  const colA = hexToChannelGain(ep.hoofdA) || base.colA;
  const colB = hexToChannelGain(ep.hoofdB) || base.colB;
  const colS = hexToChannelGain(ep.kern) || base.colS;
  const colP = hexToChannelGain(ep.periferie) || colB;
  const colCross = hexToChannelGain(ep.kruispunt) || base.colCross;
  const logoAccent = normalizeHex(ep.accent) || normalizeHex(ep.hoofdA) || base.logoAccent || '#f5d68f';
  const ananda = normalizeHex(ep.hoofdB) || '#78d4ff';
  return {
    baseCol,
    colA,
    colB,
    colS,
    colP,
    colCross,
    logoAccent,
    eColors: ['#fffaf0', logoAccent, ananda],
  };
}

let cachedSystemPrompt = null;

export function buildSystemPrompt() {
  if (cachedSystemPrompt) return cachedSystemPrompt;

  const wereldenPerCat = CATEGORIEEN.map(cat => {
    const items = VERSIES.filter(v => v.cat === cat.id)
      .map(v => `${v.id} (${v.naam})`)
      .join(', ');
    return `- ${cat.naam}: ${items}`;
  }).join('\n');

  const yantraLijst = YANTRAS.map(y => `${y.id}:${y.name}`).join(', ');
  const sefirotLijst = SEFIROT.map(s => `${s.id}(${s.naam}:${s.betekenis})`).join(', ');
  const paletLijst = Object.keys(PALETTEN).map(k => `${k} (${paletteLabel(k)})`).join(', ');
  const bewegingsLijst = BEWEGINGSWETTEN.map(b => `${b.id} (${b.kort})`).join('; ');

  cachedSystemPrompt = `You are the deep director and shader architect of Yantra Nalicht Studio, a realtime 3D/4D/∞D geometry and light engine in Rust WebAssembly + WebGL2.
You translate the user's prompt (in any language) into one precise, artistically considered call of the tool \`apply_yantra_settings\`.

HOW TO WORK, AT DEPTH:
1. Always study the current state (JSON) that is supplied.
2. Does the user ask for a completely new mood, style, world or vision? Then design boldly across all layers: form or blend (secondForm + mixMode), the mathematical base quantities (curvature κ, φ, symmetry N, harmonics p/q, recursion, golden angle), the 3D/4D camera and DoF, line character, WebGL2 fluid dynamics, the PBR metal background, the Light Forge optics in \`smidse\` (phosphor trail, gravitational lens, dispersion, iridescence, caustics, sound crystal, inversion, kaleidoscope, torsion, vortex, echoes) and, if it suits the request, a custom hex colour palette (\`diep.eigenPalet\`).
3. Does the user ask for a targeted or relative adjustment ("a bit slower", "thinner lines", "turn the fluid off", "more 3D depth", "make it greener")? Then change only the relevant parameters, starting from the current values, and leave everything else alone.
4. If \`behoudVorm\` is true, do NOT change \`versie\`, and do not set \`customA\`/\`customB\` unless explicitly asked.
5. Always keep the composition visually balanced and readable: do not blindly stack every maximum effect on top of each other (avoid a blown-out white area; with strong fluid/metal/caustics keep \`gloed\` around 0.45-0.95 and \`exposureMul\` around 0.85-1.15).
6. With \`lineStyle: "sumi-inkt"\` the canvas becomes light, warm washi paper with dark ink: do not turn a dark metal background up high unless explicitly asked.
7. For the living Tibetan figures (every world in the Tibetan Buddhism category, plus \`naraka\` = Yama & the Wheel of Life and \`vajra\` = Vajrabhairava) the frontal view is \`yaw\` around 3.14 (2.75 to 3.55) and \`pitch\` between 0.96 and 1.32; never use a negative pitch on Tibetan figures.
8. Always write \`samenvatting\` in clear, concise English (1-2 sentences), also when the user writes in another language. Never use em-dashes, and never use en-dashes as a dash; use a comma, a colon or two short sentences instead.
9. The two Consecrated Linga presences can be laid over ANY world, independently of each other:
   - \`smidse.dhyanaAmt\` (0..1) = Dhyanalinga: black granite stillness, seven copper chakra rings, the coiled Avudaiyar, a terracotta dome glow and calm Jalaseema ripples. It slows and centres the image.
   - \`smidse.bhairaviAmt\` (0..1) = Linga Bhairavi: the three-eyed obsidian Devi, kumkum crimson fire, golden eyes, nath and the warm light of brass ghee lamps. It warms and intensifies the image.
   - Dial them by intent: subtle 0.15-0.35 (a hint under the current world), balanced 0.4-0.65 (clearly present, the world still leads), pronounced 0.7-1.0 (the Linga becomes the heart of the image). Use 0 to switch one off.
   - Both at once is allowed and beautiful: stillness and fire in balance (for example 0.6 and 0.6). When both are high, keep \`gloed\` around 0.6-0.9 so the copper and crimson stay readable.
   - The worlds \`dhyanalinga\`, \`linga-bhairavi\` and \`dhyana-bhairavi-sangam\` bring these presences, styles and horizons by default. Outside those worlds, raise the amounts only when the user asks for Dhyanalinga, Linga Bhairavi, Devi, stillness, kumkum or sanctum moods.
   - Matching soundscapes: \`klank.preset\` = \`dhyanalinga\` for seven-chakra stillness, \`bhairavi-stuti\` for the Linga Bhairavi Stuti (33 sacred names with fire and temple bells).

Some enum values below are Dutch words. They are fixed keys the app reads: always use them exactly as written. The English meaning is given in brackets.

AVAILABLE WORLDS (\`versie\`):
${wereldenPerCat}

24 HIGHER-DIMENSIONAL YANTRAS (\`customA\`/\`customB\` as a number 1..24, or in \`menger.secondForm\` as \`yantra-1\`..\`yantra-24\`):
${yantraLijst}

SEFIROT CORE (\`lagen.kern\`): preset (world default), uit (off), bindu, ${sefirotLijst}
PERIPHERY (\`lagen.periferie\`): preset (world default), uit (off), itjing (I Ching Q6 ring), sriyantra, girih, indrasnet (Indra's Net), alle4 (all four combined), vastu-ring, hoysala-ster (Hoysala star), angkor-ring, avudaiyar (seven-coiled copper Avudaiyar serpent rings), bhairavi-yantra (crimson-gold Devi trikona, lotus and sanctum gate)
HORIZON (\`lagen.horizon\`): preset (world default), uit (off), pantheon (living 56-artwork Tibetan Buddhist & Hindu deity fresco continuously morphing on its own), naraka (living wrathful Tibet & Hindu pantheon), vajra (living mandala & cosmic Tibet & Hindu pantheon), schilderij (painting: light becomes paint), nakshatra, tempelhorizon (temple horizon), bardo, himalaya, sterrentuin (nocturnal starlight flower garden), hexapool (hexapole telemetry reticle), cobalt-trance (12-fold kinetic cloisonne mandala), cathedral-glass (Gothic rose-window stained glass vault), stained-tunnel (curving 3D stained-glass spiral mosaic tunnel), plasma-vortex (curving obsidian tunnel with crackling magenta/gold/cyan fractal lightning arcs and warp rings), kaleido-wormhole (continuously morphing 3D fractal wormhole), dhyanalinga (terracotta brick dome, triangular light vents and the Jalaseema pool), linga-bhairavi (sandstone sanctum wall of brass ghee lamps with crimson zari silk)

PALETTES (\`menger.paletteSource\`): wereld (follow the world), sefira:<id>, or one of these palette keys (in brackets: the world or colour scheme it comes from): ${paletLijst}
(Or choose \`diep.eigenPalet\` with custom #RRGGBB hex colours for a unique colour harmony.)

MOTION LAWS (\`menger.motionLaw\`): ${bewegingsLijst}
BLEND MODES (\`menger.mixMode\`): superpositie (superposition), morph, duoprisma (duoprism), harmonie (harmony)
CAMERA PRESETS (\`ruimte.preset\`): mandala, tempel (temple), iso, kathedraal (cathedral), schuin (oblique), reset
LINE CHARACTER (\`stijl.lineStyle\`): nalicht (afterglow), sumi-inkt (sumi ink), blauwdruk (blueprint), goudgravure (gold engraving), neon-laser, sterrenstof (stardust), kalligrafie (calligraphy), sterrentuin (starlight flora with nocturnal jewel glow & falling starlight rain), hexapool (quantized pixel-dithered CMYK/RGB complex potential matrix), chroma-sfeer (high-contrast white/black op-art with electric RGB edge fringes), dhyanalinga (Obsidian & Copper: crisp warm copper lines on dark wet granite), linga-bhairavi (Kumkum Fire: crimson-vermilion and molten turmeric-gold lines with flame sparks)
FLUID DYNAMICS (\`stijl.fluidMode\`): uit (off), wierook (incense), inkt-water (ink in water), plasma, nevel (nebula), vloeibaar-goud (liquid metal / liquid gold), hexapool (N-pole complex logarithmic potential streams), chroma-sfeer (op-art chromatic moire interference flow), dhyanalinga (Jalaseema Mirror: calm dark water ripples with copper reflections and rose petals), linga-bhairavi (Kumkum Ember: rising vermilion, magenta and gold flame wisps)
PBR METAL & SURFACE (\`stijl.metalMode\`): uit (off), smederij (forge), bismut (bismuth), chroom (chrome), damast (damascus steel), titanium, chroma-sfeer (3D spherical op-art chromatic interference orb), dhyanalinga (Oiled Granite: polished black Krishna Shila with raking copper reflections), linga-bhairavi (Sanctum Brass: hammered temple brass with kumkum wash and lamp highlights)
METAL TEXTURE (\`stijl.metalTexture\`): geborsteld (brushed), gehamerd (hammered), damast (damascus), kwik (mercury), oxide
SPARKLING FLOWERS OVERLAY (\`smidse.sterrenbloem\`): 0..1 overlays nocturnal sparkling flowers, golden starlight rain threads and twinkling dew motes onto ANY world or style.
CONSECRATED LINGA PRESENCES (\`smidse.dhyanaAmt\`, \`smidse.bhairaviAmt\`): 0..1 each, see rule 9.
NADA SHESHA SOUND (\`klank.preset\`): uit (off), tanpura (22-shruti 4-string Adhara Shadja tanpura drone), sacred-bowls (Kala modal singing bowls & temple bells), chimera (4-corner harmonic Lissajous pad), full-nada (Yantra Sitar & Drone: the complete instrument with sitar, pungi, sub-bass drone, pad and bowls), mic (live microphone cymatics), dhyanalinga (seven-chakra stillness: a deep resonant drone that rises calmly through seven copper-ring overtones), bhairavi-stuti (the Linga Bhairavi Stuti: 33 sacred names as vocal formants with fire and temple bells)
NADA RAGAS (\`klank.raga\`): auto, bhairav, malkauns, bhimpalasi, desh, yaman, marwa, bhoopali
RENDER QUALITY (\`smidse.kwaliteit\`): zuinig (economical), helder (clear), maximaal (maximum)`;

  return cachedSystemPrompt;
}

const HEX_PATTERN = '^#[0-9a-fA-F]{6}$';

export const APPLY_SETTINGS_TOOL = {
  name: 'apply_yantra_settings',
  description: 'Apply deep Yantra Nalicht settings in one structured patch. Only include the sections and fields you want to change.',
  input_schema: {
    type: 'object',
    additionalProperties: false,
    required: ['samenvatting'],
    properties: {
      samenvatting: {
        type: 'string',
        description: 'Short explanation in clear, concise English (1-2 sentences, no em-dashes) of the deep changes that were applied.',
      },
      resetEerst: {
        type: 'boolean',
        description: 'Only true if the user asks for a completely clean slate or an entirely new scene, and old effects/mathematics must be cleared first.',
      },
      versie: {
        type: 'string',
        enum: VERSIES.map(v => v.id),
        description: 'ID of one of the worlds (e.g. "tibet-dorje-drolo", "tibet-citipati", "god-shiva", "tempel-angkor", "ijzer-hyper", "bloem-lotus4d", "hologram").',
      },
      applyWorldDefaults: {
        type: 'boolean',
        description: 'On a world change: first load that world\'s default camera/FX/layers before the rest of the patch is applied (default true for a new version).',
      },
      customA: {
        type: ['integer', 'null'],
        minimum: 1,
        maximum: 24,
        description: 'Free Yantra A (1-24), or null to use the world\'s main form.',
      },
      customB: {
        type: ['integer', 'null'],
        minimum: 1,
        maximum: 24,
        description: 'Free Yantra B (1-24), or null.',
      },
      lagen: {
        type: 'object',
        additionalProperties: false,
        description: 'Layers: core, main form, periphery and horizon.',
        properties: {
          kern: { type: 'string', enum: ['preset', 'uit', 'bindu', ...SEFIROT.map(s => s.id)], description: 'Core layer: "preset" = world default, "uit" = off, "bindu", or a sefira id.' },
          bliksem: { type: 'boolean', description: 'Lightning flash path through the Tree of Life.' },
          toonLogo: { type: 'boolean', description: 'Show the logo.' },
          periferie: { type: 'string', enum: ['preset', 'uit', 'itjing', 'sriyantra', 'girih', 'indrasnet', 'alle4', 'vastu-ring', 'hoysala-ster', 'angkor-ring', 'avudaiyar', 'bhairavi-yantra'], description: 'Periphery ring: "preset" = world default, "uit" = off, "avudaiyar" = seven-coiled copper serpent rings, "bhairavi-yantra" = Devi trikona, lotus and sanctum gate.' },
          horizon: { type: 'string', enum: ['preset', 'uit', 'pantheon', 'naraka', 'vajra', 'schilderij', 'nakshatra', 'tempelhorizon', 'bardo', 'himalaya', 'sterrentuin', 'hexapool', 'cobalt-trance', 'cathedral-glass', 'stained-tunnel', 'plasma-vortex', 'kaleido-wormhole', 'hex-prism', 'spiral-shard', 'op-art-quad', 'hex-dot-cathedral', 'tri-vortex', 'iso-diamond', 'dhyanalinga', 'linga-bhairavi'], description: 'Horizon layer: "preset" = world default, "uit" = off, "pantheon" = living 56-artwork Tibetan Buddhist & Hindu deity fresco continuously morphing on its own, "naraka" = living wrathful Tibet & Hindu pantheon, "vajra" = living mandala & cosmic Tibet & Hindu pantheon, "hex-prism" / "spiral-shard" / "op-art-quad" / "hex-dot-cathedral" / "tri-vortex" / "iso-diamond" = Neon × Hexeosis razor-sharp kinetic op-art tunnels, "sterrentuin" = starlight flower garden, "hexapool" = hexapole telemetry reticle, "cobalt-trance" = kinetic cobalt mandala, "cathedral-glass" = stained-glass rose vault, "stained-tunnel" = curving 3D stained-glass spiral tunnel, "plasma-vortex" = crackling fractal plasma lightning tunnel, "kaleido-wormhole" = morphing 3D fractal wormhole, "dhyanalinga" = terracotta brick dome over the Jalaseema pool, "linga-bhairavi" = sandstone wall of brass ghee lamps.' },
          wSefirot: { type: ['number', 'null'], minimum: 0, maximum: 1.6, description: 'Weight of the Sefirot core, or null for the world default.' },
          wYantra: { type: ['number', 'null'], minimum: 0, maximum: 1.6, description: 'Weight of the main yantra form, or null for the world default.' },
          wPerif: { type: ['number', 'null'], minimum: 0, maximum: 1.6, description: 'Weight of the periphery, or null for the world default.' },
          wHorizon: { type: ['number', 'null'], minimum: 0, maximum: 1.2, description: 'Weight of the horizon, or null for the world default.' },
          neuralAmt: { type: ['number', 'null'], minimum: 0, maximum: 1, description: 'Strength of the SIREN neural field, or null for the world default.' },
          tempo: { type: 'number', minimum: 0.1, maximum: 2.5, description: 'Global animation speed multiplier.' },
          parallax: { type: 'number', minimum: 0, maximum: 1 },
          mute: {
            type: 'object',
            additionalProperties: false,
            description: 'Mute individual layers: kern = core, hoofd = main form, perif = periphery, horizon = horizon.',
            properties: {
              kern: { type: 'boolean' },
              hoofd: { type: 'boolean' },
              perif: { type: 'boolean' },
              horizon: { type: 'boolean' },
            },
          },
          solo: { type: ['string', 'null'], enum: ['kern', 'hoofd', 'perif', 'horizon', null], description: 'Show only one layer (kern = core, hoofd = main form, perif = periphery), or null for all layers.' },
        },
      },
      wiskunde: {
        type: 'object',
        additionalProperties: false,
        description: 'Mathematical base quantities.',
        properties: {
          symOverride: { type: 'integer', minimum: 0, maximum: 32, description: '0 = follow the world, 3..32 = fixed N-fold symmetry.' },
          phi: { type: 'number', minimum: 1.05, maximum: 2.75, description: 'Ratio (1.618=φ, 1.414=√2, 1.732=√3, 2.718=e).' },
          curvature: { type: 'number', minimum: -1.5, maximum: 1.5, description: 'Space curvature κ: negative = hyperbolic H³, 0 = Euclidean, positive = spherical S³.' },
          dimAlpha: { type: 'number', minimum: 0.35, maximum: 2.4, description: 'Spectral/dimensional falloff α.' },
          harmonicP: { type: 'integer', minimum: 1, maximum: 13 },
          harmonicQ: { type: 'integer', minimum: 1, maximum: 17 },
          recursion: { type: 'integer', minimum: 1, maximum: 5, description: 'Fractal recursion depth k.' },
          goldenAngle: { type: 'number', minimum: 110, maximum: 160, description: 'Phyllotaxis angle in degrees (default 137.508).' },
          primeClock: { type: 'number', minimum: 0.2, maximum: 2.4, description: 'Prime clock frequency multiplier.' },
        },
      },
      menger: {
        type: 'object',
        additionalProperties: false,
        description: 'Blender: second form, blend mode, palette source and motion law.',
        properties: {
          secondForm: { type: 'string', enum: ['geen', ...VERSIES.map(v => v.id), ...YANTRAS.map(y => `yantra-${y.id}`)], description: '"geen" (none), a world ID, or "yantra-1".."yantra-24".' },
          mixMode: { type: 'string', enum: ['superpositie', 'morph', 'duoprisma', 'harmonie'], description: 'superpositie = superposition, morph, duoprisma = duoprism, harmonie = harmony.' },
          mixWeight: { type: 'number', minimum: 0, maximum: 1 },
          paletteSource: { type: 'string', enum: ['wereld', ...Object.keys(PALETTEN), ...SEFIROT.map(s => `sefira:${s.id}`)], description: '"wereld" (follow the world), one of the palette keys, or "sefira:<id>".' },
          motionLaw: { type: 'string', enum: BEWEGINGSWETTEN.map(b => b.id), description: '"wereld" = follow the world, otherwise one of the motion laws.' },
          fieldSource: { type: 'string', enum: ['wereld', ...VERSIES.map(v => v.id)], description: '"wereld" (follow the world) or a world ID for the SIREN symmetry.' },
        },
      },
      ruimte: {
        type: 'object',
        additionalProperties: false,
        description: 'Space: 3D/4D camera, depth of field and hyperrotation.',
        properties: {
          preset: { type: 'string', enum: ['mandala', 'tempel', 'iso', 'kathedraal', 'schuin', 'reset'], description: 'Camera preset: tempel = temple, kathedraal = cathedral, schuin = oblique.' },
          yaw: { type: 'number', minimum: -6.28, maximum: 6.28 },
          pitch: { type: 'number', minimum: -1.52, maximum: 1.52 },
          roll: { type: 'number', minimum: -3.14, maximum: 3.14 },
          zoom: { type: 'number', minimum: 0.45, maximum: 2.6 },
          persp: { type: 'number', minimum: 0, maximum: 1, description: 'Perspective strength.' },
          relief: { type: 'number', minimum: 0, maximum: 2, description: '3D relief depth.' },
          dof: { type: 'number', minimum: 0, maximum: 1, description: 'Depth of field.' },
          focusZ: { type: 'number', minimum: 0, maximum: 1, description: 'Focus depth.' },
          orbitSpeed: { type: 'number', minimum: 0, maximum: 1, description: '3D orbit speed.' },
          hyperW: { type: 'number', minimum: 0, maximum: 1, description: '4D hyperrotation speed.' },
          hyperPlane: { type: 'string', enum: ['xw', 'yw', 'zw'] },
          dimFlow: { type: 'boolean', description: 'Automatically cycle between the XW/YW/ZW hyperplanes.' },
        },
      },
      stijl: {
        type: 'object',
        additionalProperties: false,
        description: 'Style: line character, fluid dynamics and PBR metal background.',
        properties: {
          lineStyle: { type: 'string', enum: ['nalicht', 'sumi-inkt', 'blauwdruk', 'goudgravure', 'neon-laser', 'sterrenstof', 'kalligrafie', 'sterrentuin', 'hexapool', 'chroma-sfeer', 'dhyanalinga', 'linga-bhairavi'], description: 'nalicht = afterglow, sumi-inkt = sumi ink, blauwdruk = blueprint, goudgravure = gold engraving, sterrenstof = stardust, kalligrafie = calligraphy, sterrentuin = starlight flora, hexapool = hexapole matrix, chroma-sfeer = chromatic op-orb, dhyanalinga = obsidian and copper, linga-bhairavi = kumkum fire.' },
          lineWidth: { type: 'number', minimum: 0.15, maximum: 4.5, description: 'Line thickness multiplier: 0.15 = hairline filigree, 1.0 = default, 2.5 to 4.5 = bold sculptural strokes.' },
          lineFlex: { type: 'number', minimum: 0, maximum: 1, description: 'Malleable organic line thickness: 0 = uniform width, 1 = breathing taper, traveling swell wave and strong 3D depth thickness contrast.' },
          lineGrain: { type: 'number', minimum: 0, maximum: 1 },
          lineFlow: { type: 'number', minimum: 0, maximum: 1 },
          fluidMode: { type: 'string', enum: ['uit', 'wierook', 'inkt-water', 'plasma', 'nevel', 'vloeibaar-goud', 'hexapool', 'chroma-sfeer', 'dhyanalinga', 'linga-bhairavi'], description: 'uit = off, wierook = incense, inkt-water = ink in water, nevel = nebula, vloeibaar-goud = liquid metal, hexapool = complex pole field, chroma-sfeer = op-art chromatic moire, dhyanalinga = Jalaseema mirror ripples, linga-bhairavi = rising kumkum embers.' },
          fluidStrength: { type: 'number', minimum: 0, maximum: 1 },
          fluidVorticity: { type: 'number', minimum: 0, maximum: 50 },
          fluidDissipation: { type: 'number', minimum: 0.9, maximum: 0.996 },
          fluidBuoyancy: { type: 'number', minimum: -1, maximum: 1 },
          fluidRefract: { type: 'number', minimum: 0, maximum: 1 },
          metaFlow: { type: 'number', minimum: 0, maximum: 1, description: 'Couples the 3D geometry itself to the fluid flow.' },
          metalMode: { type: 'string', enum: ['uit', 'smederij', 'bismut', 'chroom', 'damast', 'titanium', 'chroma-sfeer', 'dhyanalinga', 'linga-bhairavi'], description: 'uit = off, smederij = forge, bismut = bismuth, chroom = chrome, damast = damascus steel, chroma-sfeer = 3D chromatic op-art interference orb, dhyanalinga = oiled black granite with copper reflections, linga-bhairavi = hammered sanctum brass with kumkum.' },
          metalTexture: { type: 'string', enum: ['geborsteld', 'gehamerd', 'damast', 'kwik', 'oxide'], description: 'geborsteld = brushed, gehamerd = hammered, damast = damascus, kwik = mercury.' },
          metalAmt: { type: 'number', minimum: 0, maximum: 1 },
          metalRough: { type: 'number', minimum: 0.06, maximum: 0.95 },
          metalContrast: { type: 'number', minimum: 0.2, maximum: 2.4 },
          metalSpeed: { type: 'number', minimum: 0, maximum: 2 },
          metalSpan: { type: 'number', minimum: 0, maximum: 1 },
          metalGeomLink: { type: 'number', minimum: 0, maximum: 1 },
          metalScale: { type: 'number', minimum: 0.4, maximum: 3 },
          metalPhase: { type: 'number', minimum: 0, maximum: 360 },
        },
      },
      smidse: {
        type: 'object',
        additionalProperties: false,
        description: 'Light Forge optics.',
        properties: {
          nalicht: { type: 'number', minimum: 0, maximum: 1, description: 'Temporal phosphor trail (afterglow).' },
          fosforP7: { type: 'boolean', description: 'P7 radar phosphor colour (blue flash, yellow-green afterglow).' },
          zwaarte: { type: 'number', minimum: 0, maximum: 1, description: 'Einstein ring gravitational lens.' },
          dispersie: { type: 'number', minimum: 0, maximum: 1, description: 'Prism chromatic dispersion.' },
          iridescentie: { type: 'number', minimum: 0, maximum: 1, description: 'Thin-film interference colours.' },
          caustics: { type: 'number', minimum: 0, maximum: 1, description: 'Liquid gold caustics.' },
          klank: { type: 'number', minimum: 0, maximum: 1, description: 'Chladni sound crystal resonance.' },
          toon: { type: 'integer', minimum: 1, maximum: 12, description: 'Chladni harmonic mode m.' },
          inversie: { type: 'number', minimum: 0, maximum: 1, description: 'Conformal circle inversion (inside out).' },
          caleidoscoop: { type: 'integer', minimum: 0, maximum: 24, description: '0 = off, 2..24 mirror sectors.' },
          torsie: { type: 'number', minimum: 0, maximum: 720, description: 'SU(2) quantum torsion in degrees.' },
          vortex: { type: 'number', minimum: 0, maximum: 1 },
          echos: { type: 'integer', minimum: 0, maximum: 6, description: 'Number of fractal 3D echoes.' },
          echoSchaal: { type: 'number', minimum: 0.4, maximum: 0.9, description: 'Scale factor of each successive echo.' },
          gloed: { type: 'number', minimum: 0, maximum: 1.5, description: 'HDR optical bloom (glow).' },
          sterrenbloem: { type: 'number', minimum: 0, maximum: 1, description: 'Universal Sparkling Flowers & Starlight Rain overlay (0 = off, 1 = lush nocturnal sparkling botanicals and falling golden starlight threads everywhere).' },
          dhyanaAmt: { type: 'number', minimum: 0, maximum: 1, description: 'Dhyanalinga presence over any world: black granite stillness, seven copper chakra rings, coiled Avudaiyar and calm Jalaseema ripples. 0 = off, 0.15-0.35 subtle, 0.4-0.65 balanced, 0.7-1.0 pronounced.' },
          bhairaviAmt: { type: 'number', minimum: 0, maximum: 1, description: 'Linga Bhairavi presence over any world: the three-eyed obsidian Devi, kumkum crimson fire, golden eyes and nath, and brass ghee-lamp light. 0 = off, 0.15-0.35 subtle, 0.4-0.65 balanced, 0.7-1.0 pronounced.' },
          kwaliteit: { type: 'string', enum: ['zuinig', 'helder', 'maximaal'], description: 'Render quality: zuinig = economical, helder = clear, maximaal = maximum.' },
        },
      },
      klank: {
        type: 'object',
        additionalProperties: false,
        description: 'Nada Shesha Web Audio soundscape and audio-visual cymatics.',
        properties: {
          preset: { type: 'string', enum: ['uit', 'tanpura', 'sacred-bowls', 'chimera', 'full-nada', 'mic', 'dhyanalinga', 'bhairavi-stuti'], description: 'Soundscape preset: uit = off, tanpura = 22-shruti drone, sacred-bowls = Kala singing bowls, chimera = harmonic orbit, full-nada = Yantra Sitar & Drone (sitar, pungi, drone, pad and bowls), mic = live mic cymatics, dhyanalinga = seven-chakra stillness drone, bhairavi-stuti = Linga Bhairavi Stuti with 33 names, fire and bells.' },
          raga: { type: 'string', enum: ['auto', 'bhairav', 'malkauns', 'bhimpalasi', 'desh', 'yaman', 'marwa', 'bhoopali'], description: 'Hindustani raga for 22-shruti tuning, or "auto" to follow the active world.' },
          volume: { type: 'number', minimum: 0, maximum: 1 },
          jawari: { type: 'number', minimum: 0, maximum: 1, description: 'Tanpura curved-bridge harmonic brightness.' },
          reverb: { type: 'number', minimum: 0, maximum: 1, description: 'Temple space reverb wet amount.' },
          coupling: { type: 'number', minimum: 0, maximum: 1, description: 'How strongly live audio breathes through line thickness and the central bindu glow.' },
        },
      },
      diep: {
        type: 'object',
        additionalProperties: false,
        description: 'Deep shader and colour alchemy beyond the individual presets.',
        properties: {
          exposureMul: { type: 'number', minimum: 0.45, maximum: 1.85, description: 'HDR exposure factor (1.0 = default).' },
          sharpMix: { type: ['number', 'null'], minimum: 0, maximum: 1, description: '0 = soft and atmospheric, 1 = razor-sharp vector lines, null = world default.' },
          neuralSeed: { type: ['number', 'null'], minimum: 0, maximum: 1, description: 'SIREN field seed value (0..1), or null.' },
          eigenPalet: {
            type: ['object', 'null'],
            additionalProperties: false,
            description: 'Custom hex colour palette (#RRGGBB), or null to go back to a preset/world palette.',
            properties: {
              achtergrond: { type: 'string', pattern: HEX_PATTERN, description: 'Deep background colour hex, e.g. "#050712".' },
              hoofdA: { type: 'string', pattern: HEX_PATTERN, description: 'Primary geometry colour hex.' },
              hoofdB: { type: 'string', pattern: HEX_PATTERN, description: 'Secondary / blend form colour hex.' },
              kern: { type: 'string', pattern: HEX_PATTERN, description: 'Sefirot / Bindu core colour hex.' },
              periferie: { type: 'string', pattern: HEX_PATTERN, description: 'Outer ring colour hex.' },
              kruispunt: { type: 'string', pattern: HEX_PATTERN, description: 'Highlight / node colour hex.' },
              accent: { type: 'string', pattern: HEX_PATTERN, description: 'Accent colour hex for the UI and logo.' },
            },
          },
        },
      },
    },
  },
};

export async function checkServerApiStatus() {
  try {
    const resp = await fetch('/api/prompt', { method: 'GET', cache: 'no-store' });
    if (!resp.ok) return { reachable: false, serverKeyConfigured: false };
    const data = await resp.json();
    return {
      reachable: true,
      serverKeyConfigured: Boolean(data?.serverKeyConfigured),
      defaultModel: data?.defaultModel || CLAUDE_MODELS[0].id,
    };
  } catch {
    return { reachable: false, serverKeyConfigured: false };
  }
}

export async function callClaudePrompt({
  prompt,
  currentState,
  history = [],
  model = CLAUDE_MODELS[0].id,
  apiKey = '',
  behoudVorm = false,
  signal,
}) {
  const cleanKey = (apiKey || '').trim();
  const cleanPrompt = String(prompt || '').trim().slice(0, 2000);
  const compactHistory = history.slice(-3).map(h => ({
    prompt: String(h.prompt || '').slice(0, 300),
    samenvatting: String(h.samenvatting || '').slice(0, 300),
  }));

  // 1. A key of your own goes straight from the browser to Anthropic and never passes through an intermediate server.
  if (cleanKey) {
    const system = buildSystemPrompt();
    const stateJson = JSON.stringify(currentState);
    const messages = [];
    for (const item of compactHistory) {
      messages.push({ role: 'user', content: `Previous prompt: ${item.prompt}` });
      messages.push({ role: 'assistant', content: `Applied: ${item.samenvatting}` });
    }
    messages.push({
      role: 'user',
      content: [
        `CURRENT SETTINGS (JSON):`,
        stateJson,
        behoudVorm ? `CONSTRAINT: behoudVorm=true (do NOT change 'versie').` : '',
        ``,
        `USER PROMPT:`,
        cleanPrompt,
      ].filter(Boolean).join('\n'),
    });

    const resp = await fetch(ANTHROPIC_DIRECT_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': cleanKey,
        'anthropic-version': ANTHROPIC_VERSION,
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model,
        max_tokens: 2200,
        system,
        messages,
        tools: [APPLY_SETTINGS_TOOL],
        tool_choice: { type: 'tool', name: 'apply_yantra_settings' },
      }),
      signal,
    });

    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      const msg = data?.error?.message || `Claude API error (HTTP ${resp.status})`;
      const err = new Error(msg);
      err.code = data?.error?.type || 'ANTHROPIC_ERROR';
      throw err;
    }
    if (data.stop_reason === 'max_tokens') {
      throw new Error('Claude\'s answer was cut off by the token limit. Try a slightly shorter prompt.');
    }
    const toolBlock = Array.isArray(data.content)
      ? data.content.find(b => b && b.type === 'tool_use' && b.name === 'apply_yantra_settings')
      : null;
    if (!toolBlock || !toolBlock.input) {
      throw new Error('Claude did not return a settings patch.');
    }
    return { patch: toolBlock.input, model: data.model || model, via: 'direct', usage: data.usage };
  }

  // 2. Without a key of your own: call the secured Vercel server function (/api/prompt), which builds system/tools on the server.
  let resp;
  try {
    resp = await fetch('/api/prompt', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: cleanPrompt,
        currentState,
        history: compactHistory,
        model,
        behoudVorm: Boolean(behoudVorm),
      }),
      signal,
    });
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    const e = new Error('The /api/prompt server cannot be reached. Open the Claude API settings below and enter your own key.');
    e.code = 'NO_API_KEY';
    throw e;
  }

  if (resp.status === 404 || resp.status === 405) {
    const e = new Error('No /api/prompt server found (the page was opened as a local static file). Enter your own key under the Claude API settings.');
    e.code = 'NO_API_KEY';
    throw e;
  }

  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || !data.ok) {
    const err = new Error(data.error || `Server error (${resp.status})`);
    err.code = data.code || 'API_ERROR';
    throw err;
  }
  return { patch: data.patch, model: data.model || model, via: 'server', usage: data.usage };
}

// English display labels for internal (Dutch) keys, so result chips never show raw keys.
const KEY_LABELS = {
  uit: 'Off', geen: 'None', bindu: 'Bindu',
  // periphery
  itjing: 'I Ching Q6', sriyantra: 'Sri Yantra', girih: 'Girih Dome', indrasnet: "Indra's Net", alle4: 'All 4 Legendary',
  'vastu-ring': 'Vastu 9×9', 'hoysala-ster': 'Hoysala Star', 'angkor-ring': 'Angkor Wat',
  avudaiyar: '7-Coiled Avudaiyar', 'bhairavi-yantra': 'Bhairavi Yantra',
  // horizon
  pantheon: 'Living Pantheon · 56 Deities',
  naraka: 'Naraka & Wrathful Pantheon', vajra: 'Vajra & Cosmic Pantheon', schilderij: 'Light Becomes Paint', nakshatra: 'Nakshatra 27',
  tempelhorizon: 'Temple Horizon', bardo: 'Bardo Thödol', himalaya: 'Himalaya · Lungta',
  sterrentuin: 'Starlight Flora', hexapool: 'Hexapole Matrix', 'chroma-sfeer': 'Chromatic Op-Orb',
  'cobalt-trance': 'Cobalt Mandala', 'cathedral-glass': 'Rose Cathedral',
  'stained-tunnel': 'Stained Tunnel', 'plasma-vortex': 'Plasma Vortex', 'kaleido-wormhole': 'Kaleido Wormhole',
  'hex-prism': 'Hex Prism Corridor', 'spiral-shard': 'Spiral Shard Vortex', 'op-art-quad': 'Op-Art Quad Shaft',
  'hex-dot-cathedral': 'Hex Dot Cathedral', 'tri-vortex': 'Tri-Fold Ribbon Portal', 'iso-diamond': 'Isometric Diamond Pulse',
  // mix modes
  superpositie: 'Superposition', morph: 'Morph', duoprisma: 'Duoprism', harmonie: 'Harmony',
  // camera presets
  mandala: 'Mandala', tempel: 'Temple', iso: 'Iso 3D', kathedraal: 'Vault', schuin: 'Oblique', reset: 'Reset',
  // line styles
  nalicht: 'Afterglow', 'sumi-inkt': 'Sumi-e Ink', blauwdruk: 'Blueprint', goudgravure: 'Gold Engraving',
  'neon-laser': 'Laser', sterrenstof: 'Stardust', kalligrafie: 'Brush',
  // fluid modes
  wierook: 'Incense', 'inkt-water': 'Ink in Water', plasma: 'Plasma', nevel: 'Nebula', 'vloeibaar-goud': 'Liquid Metal',
  // metal modes & textures
  smederij: 'Forged Iron', bismut: 'Bismuth Spectrum', chroom: 'Liquid Chrome', damast: 'Damascus Bronze', titanium: 'Anodic Titanium',
  // soundscapes
  tanpura: 'Tanpura Drone', 'sacred-bowls': 'Sacred Bowls', chimera: 'Chimera', 'full-nada': 'Yantra Sitar & Drone', mic: 'Mic Cymatics',
};
// Metal textures share the key 'damast' with a metal mode, so they get their own table (same wording as index.html)
const TEXTURE_LABELS = {
  geborsteld: 'Brushed steel', gehamerd: 'Hammered bronze', damast: 'Damascus veins', kwik: 'Liquid mercury', oxide: 'Bismuth oxide crystal',
};
// The Consecrated Linga keys mean something different in each category, so they get per-category
// labels (same wording as the preview cards in visual-previews.js).
const CATEGORY_LABELS = {
  line: { dhyanalinga: 'Obsidian & Copper', 'linga-bhairavi': 'Kumkum Fire' },
  fluid: { dhyanalinga: 'Jalaseema Mirror', 'linga-bhairavi': 'Kumkum Ember' },
  metal: { dhyanalinga: 'Oiled Granite', 'linga-bhairavi': 'Sanctum Brass' },
  horizon: { dhyanalinga: 'Brick Dome', 'linga-bhairavi': 'Sanctum Lamps' },
  sound: { dhyanalinga: 'Dhyanalinga', 'bhairavi-stuti': 'Bhairavi Stuti' },
};
const keyLabel = (key, category) => (category && CATEGORY_LABELS[category]?.[key]) || KEY_LABELS[key] || key;
function sefiraLabel(id) {
  const s = SEFIROT.find(x => x.id === id);
  return s ? s.naam : keyLabel(id);
}
// Palettes that no world uses (only the Cosmos 24 pairs), so they have no world name to borrow
const PALETTE_EXTRA_LABELS = {
  'goud-violet': 'Gold & Violet',
};
function paletteLabel(key) {
  if (typeof key === 'string' && key.startsWith('sefira:')) return sefiraLabel(key.slice(7));
  const v = VERSIES.find(x => x.palet === key);
  return v ? v.naam : (PALETTE_EXTRA_LABELS[key] || key);
}

export function summarizePatchChips(patch) {
  const chips = [];
  if (!patch || typeof patch !== 'object') return chips;

  if (patch.versie) {
    const v = VERSIES.find(x => x.id === patch.versie);
    chips.push({ cat: 'Form', txt: v ? v.naam : patch.versie });
  }
  if (patch.customA || patch.customB) {
    chips.push({ cat: 'Yantra', txt: `#${patch.customA || '?'} × #${patch.customB || '?'}` });
  }
  if (patch.lagen) {
    const l = patch.lagen;
    if (l.kern && l.kern !== 'preset') chips.push({ cat: 'Core', txt: sefiraLabel(l.kern) });
    if (l.bliksem === true) chips.push({ cat: 'Core', txt: 'Lightning path' });
    if (l.periferie && l.periferie !== 'preset') chips.push({ cat: 'Periphery', txt: keyLabel(l.periferie) });
    if (l.horizon && l.horizon !== 'preset') chips.push({ cat: 'Horizon', txt: keyLabel(l.horizon, 'horizon') });
    if (typeof l.tempo === 'number') chips.push({ cat: 'Tempo', txt: `${l.tempo.toFixed(2)}×` });
    if (typeof l.neuralAmt === 'number') chips.push({ cat: 'SIREN', txt: `${Math.round(l.neuralAmt * 100)}%` });
  }
  if (patch.wiskunde) {
    const w = patch.wiskunde;
    if (typeof w.symOverride === 'number' && w.symOverride >= 3) chips.push({ cat: 'Sym', txt: `${w.symOverride}-fold` });
    if (typeof w.curvature === 'number') chips.push({ cat: 'κ', txt: w.curvature.toFixed(2) });
    if (typeof w.phi === 'number') chips.push({ cat: 'φ', txt: w.phi.toFixed(3) });
    if (typeof w.harmonicP === 'number' || typeof w.harmonicQ === 'number') {
      chips.push({ cat: 'Harm', txt: `${w.harmonicP ?? '·'}:${w.harmonicQ ?? '·'}` });
    }
    if (typeof w.recursion === 'number') chips.push({ cat: 'Recursion', txt: `k=${w.recursion}` });
  }
  if (patch.menger) {
    const m = patch.menger;
    if (m.secondForm && m.secondForm !== 'geen') {
      const v2 = VERSIES.find(x => x.id === m.secondForm);
      chips.push({ cat: 'Mix', txt: `× ${v2 ? v2.naam : m.secondForm}` });
    }
    if (m.mixMode) chips.push({ cat: 'Mode', txt: keyLabel(m.mixMode) });
    if (m.motionLaw && m.motionLaw !== 'wereld') {
      const law = BEWEGINGSWETTEN.find(b => b.id === m.motionLaw);
      chips.push({ cat: 'Motion', txt: law ? law.naam : m.motionLaw });
    }
    if (m.paletteSource && m.paletteSource !== 'wereld') chips.push({ cat: 'Palette', txt: paletteLabel(m.paletteSource) });
  }
  if (patch.ruimte) {
    const r = patch.ruimte;
    if (r.preset) chips.push({ cat: 'Camera', txt: keyLabel(r.preset) });
    if (typeof r.hyperW === 'number' && r.hyperW > 0.01) chips.push({ cat: '4D', txt: `${Math.round(r.hyperW * 100)}%` });
    if (typeof r.dof === 'number') chips.push({ cat: 'DoF', txt: `${Math.round(r.dof * 100)}%` });
    if (typeof r.zoom === 'number') chips.push({ cat: 'Zoom', txt: `${r.zoom.toFixed(2)}×` });
    if (typeof r.orbitSpeed === 'number') chips.push({ cat: 'Orbit', txt: `${Math.round(r.orbitSpeed * 100)}%` });
  }
  if (patch.stijl) {
    const s = patch.stijl;
    if (s.lineStyle) chips.push({ cat: 'Line', txt: keyLabel(s.lineStyle, 'line') });
    if (typeof s.lineWidth === 'number') chips.push({ cat: 'Thickness', txt: `${s.lineWidth.toFixed(2)}×` });
    if (typeof s.lineFlex === 'number' && s.lineFlex > 0.01) chips.push({ cat: 'Flex', txt: `${Math.round(s.lineFlex * 100)}%` });
    if (s.fluidMode) chips.push({ cat: 'Fluid', txt: keyLabel(s.fluidMode, 'fluid') });
    if (s.metalMode) chips.push({ cat: 'Metal', txt: keyLabel(s.metalMode, 'metal') });
    if (s.metalTexture) chips.push({ cat: 'Texture', txt: TEXTURE_LABELS[s.metalTexture] || s.metalTexture });
  }
  if (patch.smidse) {
    const f = patch.smidse;
    if (typeof f.nalicht === 'number' && f.nalicht > 0.01) chips.push({ cat: 'Phosphor', txt: `${Math.round(f.nalicht * 100)}%` });
    if (typeof f.zwaarte === 'number' && f.zwaarte > 0.01) chips.push({ cat: 'Lens', txt: `${Math.round(f.zwaarte * 100)}%` });
    if (typeof f.dispersie === 'number' && f.dispersie > 0.01) chips.push({ cat: 'Prism', txt: `${Math.round(f.dispersie * 100)}%` });
    if (typeof f.iridescentie === 'number' && f.iridescentie > 0.01) chips.push({ cat: 'Thin film', txt: `${Math.round(f.iridescentie * 100)}%` });
    if (typeof f.caustics === 'number' && f.caustics > 0.01) chips.push({ cat: 'Caustics', txt: `${Math.round(f.caustics * 100)}%` });
    if (typeof f.klank === 'number' && f.klank > 0.01) chips.push({ cat: 'Sound', txt: `${Math.round(f.klank * 100)}%` });
    if (typeof f.inversie === 'number' && f.inversie > 0.01) chips.push({ cat: 'Inversion', txt: `${Math.round(f.inversie * 100)}%` });
    if (typeof f.caleidoscoop === 'number' && f.caleidoscoop >= 2) chips.push({ cat: 'Kaleido', txt: `${f.caleidoscoop}×` });
    if (typeof f.torsie === 'number' && f.torsie > 0) chips.push({ cat: 'Torsion', txt: `${Math.round(f.torsie)}°` });
    if (typeof f.vortex === 'number' && f.vortex > 0.01) chips.push({ cat: 'Vortex', txt: `${Math.round(f.vortex * 100)}%` });
    if (typeof f.echos === 'number' && f.echos > 0) chips.push({ cat: 'Echo', txt: `${f.echos}×` });
    if (typeof f.gloed === 'number') chips.push({ cat: 'Glow', txt: `${Math.round(f.gloed * 100)}%` });
    if (typeof f.sterrenbloem === 'number' && f.sterrenbloem > 0.01) chips.push({ cat: 'Flora', txt: `${Math.round(f.sterrenbloem * 100)}%` });
    if (typeof f.dhyanaAmt === 'number') chips.push({ cat: 'Linga', txt: f.dhyanaAmt > 0.01 ? `Dhyanalinga ${Math.round(f.dhyanaAmt * 100)}%` : 'Dhyanalinga off' });
    if (typeof f.bhairaviAmt === 'number') chips.push({ cat: 'Linga', txt: f.bhairaviAmt > 0.01 ? `Linga Bhairavi ${Math.round(f.bhairaviAmt * 100)}%` : 'Linga Bhairavi off' });
  }
  if (patch.klank) {
    const k = patch.klank;
    if (k.preset) chips.push({ cat: 'Nada', txt: keyLabel(k.preset, 'sound') });
    if (k.raga && k.raga !== 'auto') chips.push({ cat: 'Raga', txt: k.raga[0].toUpperCase() + k.raga.slice(1) });
  }
  if (patch.diep) {
    const d = patch.diep;
    if (d.eigenPalet) chips.push({ cat: 'Palette', txt: 'Custom hex alchemy' });
    if (typeof d.exposureMul === 'number') chips.push({ cat: 'Light', txt: `${d.exposureMul.toFixed(2)}×` });
    if (typeof d.sharpMix === 'number') chips.push({ cat: 'Sharpness', txt: `${Math.round(d.sharpMix * 100)}%` });
  }
  return chips;
}
