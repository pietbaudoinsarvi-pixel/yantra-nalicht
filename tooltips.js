// Rich visual hover tooltips for Yantra Nalicht Studio.
// Every control in the Main Menu and the Settings drawer resolves to a tooltip with:
//   (a) what changes in the image, in plain words,
//   (b) how it sculpts the live Nada Shesha sound (sitar, pungi, bass drone, pad), or a clear
//       note that it is visual only,
//   (c) an enlarged preview thumbnail whenever the control has one,
//   (d) the current value or state, so you can read a slider without dragging it.
// The tip follows the mouse, and also appears for keyboard focus (focus-visible), anchored to
// the focused control. Native `title` tooltips are parked while the rich tip is active, so the
// browser never shows a second tooltip on top, and they are restored when the tip closes.

import { formatStutiWhisper } from './bhairavi-stuti.js';

let vpModCache = null;
let vpModPromise = null;
function loadVisualPreviewsMod() {
  if (vpModCache) return Promise.resolve(vpModCache);
  if (!vpModPromise) {
    vpModPromise = import('./visual-previews.js').then((m) => { vpModCache = m; return m; }).catch(() => null);
  }
  return vpModPromise;
}

const VISUAL_ONLY = 'Visual only: the sound keeps playing as it is.';

const GROUP_TIPS = {
  lineStyle: {
    nalicht: {
      title: 'Afterglow (Original)',
      body: 'Luminous golden vector lines burning cleanly into deep obsidian night, each wrapped in a soft Gaussian halo.',
      sound: 'Balanced voicing: warm sitar strings, a deep sub-bass drone and a soft harmonic pad.',
    },
    'sumi-inkt': {
      title: 'Sumi-e Ink on Washi',
      body: 'Turns the night into warm handmade Japanese washi paper. Lines become tapered black brush ink with soft suminagashi water stains.',
      sound: 'Airy bamboo breath on the pungi with sparse, contemplative low bass.',
    },
    blauwdruk: {
      title: 'Architectural Blueprint',
      body: 'Prussian-blue cyanotype ground with a fine drafting grid. Lines become crisp white and cyan technical strokes with small tick marks.',
      sound: 'Clean, focused harmonic partials with crisp rhythmic clarity.',
    },
    goudgravure: {
      title: 'Gold Engraving',
      body: 'A dark etched bronze plate with fine parallel cross-hatching, metallic burr highlights and heirloom copper-gold linework.',
      sound: 'Rich bronze overtones and a warm, woody sitar body.',
    },
    'neon-laser': {
      title: 'Electric Laser',
      body: 'High-voltage cyan and magenta beams with hot white cores and charge waves travelling along every edge.',
      sound: 'Bright electric upper harmonics and extra resonant shimmer.',
    },
    sterrenstof: {
      title: 'Stardust Particles',
      body: 'Dissolves solid lines into hundreds of twinkling golden-white star motes drifting along the geometry.',
      sound: 'Delicate crystalline chimes sparkling high above the drone.',
    },
    kalligrafie: {
      title: 'Organic Fire Brush',
      body: 'Expressive calligraphic strokes with visible bristle texture that swell, taper and dance in warm amber firelight.',
      sound: 'Fiery sitar with expressive snake-charmer meend pitch glides.',
    },
    sterrentuin: {
      title: 'Starlight Flora',
      body: 'Velvety midnight-indigo depth. The lines themselves glow in jewel tones of rose, cobalt, violet and emerald, dusted with golden pollen and twinkling dew. For night blossoms and starlight rain, add Sparkling Flowers or the Starlight Garden horizon.',
      sound: 'Lush warm sitar with floating crystal dew-chime overtones.',
    },
    hexapool: {
      title: 'Hexapole Matrix',
      body: 'A pitch-black void where the form itself is quantized into pixel blocks in blazing yellow, cyan, magenta and red, around small dark pole eyes. For streamlines between the poles add the Hexapole fluid; for the telemetry hexagon add the Hexapole horizon.',
      sound: 'Glassy FM chimes with a tight polyrhythmic pulse.',
    },
    'chroma-sfeer': {
      title: 'Chromatic Op-Orb',
      body: 'High-contrast black and white op-art bands wrapped around the form, with vivid cobalt-blue and crimson-red fringes on every edge.',
      sound: 'A hypnotic binaural beating pad over a deep sub-bass.',
    },
    dhyanalinga: {
      title: 'Obsidian & Copper (Dhyanalinga)',
      body: 'Deep wet-oiled Krishna Shila black granite night with warm burnished copper strokes and subtle seven-chakra harmonic shimmer.',
      sound: 'Deepens obsidian sub-bass grounding and hushed seven-chakra copper overtones.',
    },
    'linga-bhairavi': {
      title: 'Kumkum Fire (Linga Bhairavi)',
      body: 'Candlelit sanctum obsidian illuminated by blazing crimson vermilion firelines, molten turmeric-gold cores and rising ghee-lamp sparks.',
      sound: 'Awakens fiery Bhairavi reed formants and warm temple bronze overtones.',
    },
  },
  fluidMode: {
    uit: {
      title: 'Fluid Dynamics Off',
      body: 'Turns the GPU Navier-Stokes solver off for pure, razor-sharp geometry against a calm background.',
      sound: 'Dry, focused sitar and tanpura without moving liquid filters.',
    },
    wierook: {
      title: 'Incense Wisps',
      body: 'Pale smoke tendrils rise from the lines, curl around the geometry and leave subtle marbled echoes.',
      sound: 'A gentle rising breath filter sweep with a warm, airy tail.',
    },
    'inkt-water': {
      title: 'Ink in Water (Suminagashi)',
      body: 'Crisp marbled ink rings fan outward from the yantra, split around the strokes and settle into contour patterns.',
      sound: 'Watery resonant echoes and a smooth liquid stereo chorus.',
    },
    plasma: {
      title: 'Plasma Vortices',
      body: 'Electric arcs in violet, amber and cyan swirl off the corners and shed vortex trails along the geometry.',
      sound: 'Lively swirling filter motion and a charged harmonic shimmer.',
    },
    nevel: {
      title: 'Cosmic Nebula',
      body: 'A soft, slow-drifting indigo and rose veil that wraps gently around the 3D form.',
      sound: 'A deep, spacious ambient pad bloom.',
    },
    'vloeibaar-goud': {
      title: 'Liquid Metal & Gold',
      body: 'Molten gold and amber filigree flows around the yantra with glossy reflections and sharp contour ridges.',
      sound: 'A warm molten stereo chorus with rich golden resonance.',
    },
    hexapool: {
      title: 'Hexapole Complex Field',
      body: 'Six alternating poles, W(z) = sum (-1)^k log(z - p_k), launch pixel streamlines that arc from three sources into three sinks.',
      sound: 'Crystalline intervals pulsing between the stereo poles.',
    },
    'chroma-sfeer': {
      title: 'Chromatic Moire Flow',
      body: 'Fluid wakes turn into stark black and white op-art ribbons with intense electric-blue and crimson fringes.',
      sound: 'Phase-sweeping binaural waves that follow the flow speed.',
    },
    dhyanalinga: {
      title: 'Jalaseema Mirror (Dhyanalinga)',
      body: 'Slow, deeply still dark obsidian water-mirror rings catching warm copper-gold lamp reflections and rose petals around the geometry.',
      sound: 'Calms liquid modulation into hushed, meditative water-pool reverb.',
    },
    'linga-bhairavi': {
      title: 'Kumkum Ember (Linga Bhairavi)',
      body: 'Buoyant crimson vermilion, magenta silk and molten turmeric-gold flame currents rising and curling around the form.',
      sound: 'Energizes fiery vocal-reed formant motion and warm temple resonance.',
    },
  },
  metalMode: {
    uit: {
      title: 'Metal Background Off',
      body: 'Pure night sky or the active horizon, with no reflective metal plate behind the geometry.',
      sound: 'Pure organic strings and wood, without metallic sheen.',
    },
    smederij: {
      title: 'Forged Iron',
      body: 'Dark hammered charcoal steel that catches warm bronze-gold highlights straight from the yantra lines.',
      sound: 'Adds grounded, forged-bronze sympathetic overtones.',
    },
    bismut: {
      title: 'Bismuth Spectrum',
      body: 'Stepped bismuth crystal terraces shining in iridescent teal, violet, magenta and gold.',
      sound: 'Adds prismatic, bell-like overtones shimmering above the sitar.',
    },
    chroom: {
      title: 'Liquid Chrome',
      body: 'Mirror-bright mercury ripples over deep graphite that bend the light around every glowing line.',
      sound: 'Adds sleek, silvery harmonic reflections.',
    },
    damast: {
      title: 'Damascus Bronze',
      body: 'Flowing folded-steel bands forged in warm copper and dark antique bronze.',
      sound: 'Adds layered warm bronze resonance and harmonic depth.',
    },
    titanium: {
      title: 'Anodic Titanium',
      body: 'An anodized sheen that cycles through electric cobalt, royal violet and warm gold.',
      sound: 'Adds a bright anodized shimmer to the upper partials.',
    },
    'chroma-sfeer': {
      title: '3D Chromatic Op-Orb',
      body: 'A full 3D fisheye op-art globe with undulating zebra bands, oval eye vortices, RGB fringes and stars in the dark bands.',
      sound: 'Adds hypnotic binaural beating and a deep, round resonance.',
    },
    dhyanalinga: {
      title: 'Oiled Black Granite (Dhyanalinga)',
      body: 'Polished Krishna Shila black granite with natural mineral grain and seven horizontal hammered copper reflection bands linked to the geometry.',
      sound: 'Adds grounded obsidian stone resonance and warm copper-ring harmonics.',
    },
    'linga-bhairavi': {
      title: 'Sanctum Brass & Kumkum (Bhairavi)',
      body: 'Hand-hammered burnished temple brass glowing with crimson kumkum patina and flickering warm ghee-lamp highlights.',
      sound: 'Adds resonant temple-bronze overtones and fiery upper shimmer.',
    },
  },
  metalTex: {
    geborsteld: { title: 'Brushed Steel', body: 'Fine directional satin grooves that stretch the highlights across the plate.', sound: VISUAL_ONLY },
    gehamerd: { title: 'Hammered Bronze', body: 'Dimpled forge facets that break the reflected yantra light into glittering planes.', sound: VISUAL_ONLY },
    damast: { title: 'Damascus Veins', body: 'Layered topographic wave folds, like a folded Damascus blade.', sound: VISUAL_ONLY },
    kwik: { title: 'Liquid Mercury', body: 'Smooth, glossy liquid-mirror ripples with a fluid sheen.', sound: VISUAL_ONLY },
    oxide: { title: 'Bismuth Oxide Crystal', body: 'Stepped crystal terraces with vivid iridescent color shifts.', sound: VISUAL_ONLY },
  },
  horizon: {
    preset: { title: 'Follow World Horizon', body: 'Each world loads its own signature outer horizon.', sound: 'The Horizon Strength slider sets how much temple space and air surrounds the sound.' },
    uit: { title: 'Horizon Off', body: 'Removes the outer horizon for a pure obsidian night background.', sound: 'The sound stays as it is: Horizon Strength, mute and solo set the temple atmosphere.' },
    naraka: { title: 'Naraka & Tiger Thangka', body: 'A wrathful Tibetan thangka backdrop with fiery vermilion-gold contours and living gilt veins.', sound: 'Horizon Strength sets how much temple atmosphere surrounds the sitar.' },
    vajra: { title: 'Vajra Mandala Thangka', body: 'The sacred Mahakala and Yamantaka mandala halo, breathing with a soft edge shimmer.', sound: 'Horizon Strength sets how much temple atmosphere surrounds the sitar.' },
    schilderij: { title: 'Painting of Eyes', body: 'Reveals the original painted artwork, growing out of the brightest light nodes of the yantra.', sound: 'Horizon Strength sets how much temple atmosphere surrounds the sitar.' },
    nakshatra: { title: 'Nakshatra: 27 Lunar Mansions', body: 'A star ring marking all 27 Vedic lunar mansions around the edge of the image.', sound: 'Horizon Strength sets how much temple atmosphere surrounds the sitar.' },
    tempelhorizon: { title: 'Temple Horizon', body: 'Tiered golden Mount Meru sanctuary silhouettes glowing softly along the rim.', sound: 'Horizon Strength sets how much temple atmosphere surrounds the sitar.' },
    bardo: { title: 'Bardo Thodol Rainbow Thigle', body: 'Luminous Tibetan rainbow spheres pulsing softly in the outer sky.', sound: 'Horizon Strength sets how much temple atmosphere surrounds the sitar.' },
    himalaya: { title: 'Himalaya & Lungta Flags', body: 'Snow-capped Himalayan peaks beneath fluttering five-color prayer flags.', sound: 'Horizon Strength sets how much temple atmosphere surrounds the sitar.' },
    sterrentuin: { title: 'Starlight Flora Garden', body: 'A deep midnight sky with falling golden starlight and layers of backlit night blossoms along the bottom.', sound: 'Horizon Strength sets how much temple atmosphere surrounds the sitar.' },
    hexapool: { title: 'Hexapole Telemetry Reticle', body: 'A pitch-black technical frame with ruler ticks, a thin hexagon and rings around the six poles.', sound: 'Horizon Strength sets how much temple atmosphere surrounds the sitar.' },
    dhyanalinga: { title: 'Dhyanalinga 76-ft Brick Dome', body: 'Curved terracotta fired-brick vault courses overhead, stone ring wall with glowing triangular vents and the still Jalaseema water pool below.', sound: 'Horizon Strength shapes the hushed brick-dome temple space around the sound.' },
    'linga-bhairavi': { title: 'Bhairavi Sanctum Lamp Wall', body: 'Warm candlelit sandstone blocks studded with a flickering constellation of brass ghee lamps and magenta-gold silk drapery.', sound: 'Horizon Strength sets the glowing sanctum atmosphere around the sound.' },
  },
  perif: {
    preset: { title: 'Follow World Periphery', body: 'Uses the outer sacred-geometry ring chosen for the active world.', sound: 'Periphery Strength sets the shimmer of the sympathetic taraf strings and bowls.' },
    uit: { title: 'No Periphery Ring', body: 'Hides Layer 2, so the main form floats freely in open space.', sound: 'The sound stays as it is: Periphery Strength, mute and solo set the string and bowl shimmer.' },
    itjing: { title: 'I Ching: 64 Hexagrams', body: 'Shao Yong\'s circular binary arrangement of all 64 hexagrams, turning slowly around the rim.', sound: 'Periphery Strength sets the shimmer of the sympathetic taraf strings and bowls.' },
    sriyantra: { title: 'Sri Yantra: Meru Chakra', body: 'Nine interlocking Shiva and Shakti triangles, lotus petals and the four-gated Bhupura square.', sound: 'Periphery Strength sets the shimmer of the sympathetic taraf strings and bowls.' },
    girih: { title: 'Isfahan Girih Dome', body: 'A tenfold Persian star mosaic in golden-ratio proportions.', sound: 'Periphery Strength sets the shimmer of the sympathetic taraf strings and bowls.' },
    indrasnet: { title: 'Indra\'s Net Hologram', body: 'A ring of faceted light jewels, each reflecting every other node.', sound: 'Periphery Strength sets the shimmer of the sympathetic taraf strings and bowls.' },
    alle4: { title: 'All 4 Legendary Rings', body: 'I Ching, Sri Yantra, Girih Dome and Indra\'s Net layered together around the edge.', sound: 'Periphery Strength sets the shimmer of the sympathetic taraf strings and bowls.' },
    'vastu-ring': { title: 'Vastu Purusha 9 x 9 Ring', body: 'The sacred 81-square temple floor plan, drawn as a ring around the main form.', sound: 'Periphery Strength sets the shimmer of the sympathetic taraf strings and bowls.' },
    'hoysala-ster': { title: 'Hoysala 16-Point Star', body: 'A stellate South Indian temple plinth turning with sharp architectural symmetry.', sound: 'Periphery Strength sets the shimmer of the sympathetic taraf strings and bowls.' },
    'angkor-ring': { title: 'Angkor Wat Moat & Galleries', body: 'Concentric Khmer galleries and an outer lotus moat framing the central form.', sound: 'Periphery Strength sets the shimmer of the sympathetic taraf strings and bowls.' },
    avudaiyar: { title: '7-Coiled Avudaiyar (Dhyanalinga)', body: 'Seven concentric stacked copper-bronze Kundalini serpent coils and octagonal Jalaseema water boundary framing any form.', sound: 'Periphery Strength sets the shimmer of the sympathetic taraf strings and bowls.' },
    'bhairavi-yantra': { title: 'Bhairavi Trikona Yantra', body: 'Three interlocking Shakti and Shiva triangles, twelve crimson lotus petals and the four-gated Bhupura sanctum frame.', sound: 'Periphery Strength sets the shimmer of the sympathetic taraf strings and bowls.' },
  },
  cam: {
    mandala: { title: 'Mandala (Top View)', body: 'Looks straight down from above, so the exact rotational symmetry is visible.', sound: 'Centers the stereo image with grounded, balanced bass.' },
    iso: { title: 'Isometric 3D', body: 'A balanced three-quarter view that shows the full architectural depth and relief.', sound: 'Opens the stereo width with balanced mid-high shimmer.' },
    tempel: { title: 'Temple Elevation', body: 'A frontal, eye-level view, ideal for temples, deities and Tibetan figures.', sound: 'Brings the lead sitar forward in intimate focus.' },
    kathedraal: { title: 'Cathedral Vault', body: 'Looks steeply upward into towering domes and 4D vaults.', sound: 'Opens bright, high temple reverb shimmer.' },
    schuin: { title: 'Oblique View', body: 'A dynamic tilted angle that shows depth and silhouette at once.', sound: 'Shifts the stereo balance with the tilt.' },
    reset: { title: 'Reset Camera', body: 'Glides smoothly back to this world\'s default viewpoint.', sound: 'Returns the stereo image to the world\'s own balance.' },
  },
  sound: {
    uit: {
      title: 'Sound Off',
      body: 'Fades the Nada Shesha synthesizer out cleanly in about a fifth of a second and releases the microphone.',
      sound: 'Silence. The image keeps moving as before.',
    },
    tanpura: {
      title: 'Tanpura Drone',
      body: 'A physically modelled four-string Indian tanpura in 22-shruti just intonation, with buzzing jawari bridge harmonics.',
      sound: 'Every world tunes its own tonic and raga. Thicker lines and stronger core layers make the drone heavier.',
    },
    'sacred-bowls': {
      title: 'Sacred Bowls & Kala Bells',
      body: 'Resonant Tibetan singing bowls, bronze temple bells and crystal chimes in a slow, living rhythm.',
      sound: 'While it plays, tap anywhere on the image to strike a bowl tuned to the active raga.',
    },
    chimera: {
      title: 'Chimera Harmonic Orbit',
      body: 'A four-corner harmonic pad that glides along a Lissajous orbit driven by phi, curvature and symmetry.',
      sound: 'A continuous ambient cloud that reacts smoothly to every Math slider.',
    },
    'full-nada': {
      title: 'Yantra Sitar & Drone',
      body: 'The complete yantra instrument: a sinuous sitar and snake-charmer pungi melody over a deep sub-bass drone, a harmonic pad and Kala bowls.',
      sound: 'Every figure plays its own motif, and every visual setting audibly sculpts the timbre.',
    },
    dhyanalinga: {
      title: 'Dhyanalinga Silence',
      body: 'Hushed terracotta-dome stillness: a mono-coherent 136.1 Hz Om drone, seven gently breathing copper-ring harmonics and sparse Jalaseema water bells.',
      sound: 'Designed for profound stillness; Dhyanalinga and Linga Bhairavi sliders shape its warmth.',
    },
    'bhairavi-stuti': {
      title: 'Linga Bhairavi Stuti',
      body: 'Cycles through all 33 sacred names and four concluding mantras using Sivasutra Sanskrit vowel formants, fiery Bhairavi glides, bronze temple bells and earthy drum pulses.',
      sound: 'Synchronizes with the canvas Stuti whisper and pulses the active chakra ring.',
    },
    mic: {
      title: 'Mic Cymatics',
      body: 'Listens to your voice, instrument or room (never sent to the speakers) and lets that sound breathe through line thickness and glow. The browser asks for microphone access first.',
      sound: 'Your own sound becomes the source. Nothing is synthesized.',
    },
  },
  fxRecipe: {
    'cat5-fosforspoor': { title: 'Phosphor Trail', body: 'P7 light calligraphy: every moving line flashes blue-white, then leaves a slow yellow-green afterglow trail.', sound: 'Lengthens the stereo delay and the reverb tail.' },
    'cat5-zwaartekracht': { title: 'Einstein Yantra', body: 'The central bindu gains mass and bends the surrounding light into a glowing Einstein ring.', sound: 'Pulls in a deep sub-octave gravity swell.' },
    'cat5-prisma': { title: 'Thin Film & Prism', body: 'Splits the light into rainbow fringes and coats the lines in soap-bubble interference colors.', sound: 'Adds shimmering, prismatic high harmonics.' },
    'cat5-klankkristal': { title: 'Sound Crystal', body: 'Chladni standing-wave nodal lines sculpt every line, like sand on a singing plate.', sound: 'Boosts the resonant body of the sitar and the ring of the sympathetic strings.' },
    'cat5-hyperspiegel': { title: 'Hypermirror', body: 'Circle inversion turns the image inside out, then a sixfold kaleidoscope mirrors it.', sound: 'Adds symmetric ping-pong reflections and inverted interval motion.' },
    'cat5-vloeibaargoud': { title: 'Liquid Gold', body: 'Golden caustic webs, like sunlight through water, weave focal points across the form.', sound: 'Adds a warm, liquid-gold harmonic sparkle.' },
    'cat5-spinorvlecht': { title: 'Spinor Braid 720°', body: 'SU(2) quantum torsion twists space through 720 degrees, with three golden-ratio echoes.', sound: 'Multiplies sympathetic delay taps and swirling depth.' },
    'cat5-totaalsynthese': { title: 'Purnam: Fullness', body: 'A total synthesis of several Light Forge laws at once, layered over the current world.', sound: 'Combines the delay, shimmer and swell of the recipes it contains.' },
    'hexapool-veld': { title: 'Hexapole Complex Field', body: 'Six alternating poles stream pixel light through a sixfold hexagon.', sound: 'Glassy chimes pulsing between the stereo poles.' },
    flora: { title: 'Sparkling Flowers', body: 'Glowing night blossoms, golden starlight rain and dew sparkles growing over any form, in any line style.', sound: 'Floats crystal dew-chime overtones over the sitar.' },
    'dhyana-presence': { title: 'Dhyanalinga Presence', body: 'Weaves the black granite ellipsoid, seven copper chakra rings, coiled Avudaiyar and terracotta dome stillness progressively into any world.', sound: 'Deepens 136.1 Hz grounding, hushed dome acoustics and seven-chakra copper warmth.' },
    'bhairavi-presence': { title: 'Linga Bhairavi Presence', body: 'Weaves the flame-tip obsidian Devi, three golden eyes, Shakti trikona, crimson kumkum glow and wall of brass lamps progressively into any world.', sound: 'Infuses fiery Bhairavi vocal-reed formants, radiant temple bells and rhythmic Devi vitality.' },
  },
};

// The same preview image for several related controls.
const FX_PREVIEW = {
  phosphor: ['fxRecipe', 'fosfor'],
  lens: ['fxRecipe', 'lens'],
  prism: ['fxRecipe', 'prisma'],
  crystal: ['fxRecipe', 'cymatica'],
  mirror: ['fxRecipe', 'spiegel'],
  echo: ['fxRecipe', 'echo'],
  gold: ['fxRecipe', 'vloeibaar'],
  flora: ['fxRecipe', 'flora'],
};

// Live previews that follow the current choice in a select.
const valueOf = id => document.getElementById(id)?.value || '';
const lineStylePreview = () => ['lineStyle', valueOf('sel-line-style') || 'nalicht'];
const fluidPreview = () => {
  const v = valueOf('sel-fluid-mode');
  return ['fluidMode', !v || v === 'uit' ? 'inkt-water' : v];
};
const metalPreview = () => {
  const v = valueOf('sel-metal-mode');
  return ['metalMode', !v || v === 'uit' ? 'smederij' : v];
};
const metalTexPreview = () => ['metalTex', valueOf('sel-metal-tex') || 'geborsteld'];
const perifPreview = () => ['perif', valueOf('sel-perif') || 'preset'];
const horizonPreview = () => ['horizon', valueOf('sel-horizon') || 'preset'];
const soundPreview = () => {
  const v = valueOf('sel-nada-preset');
  return ['sound', !v || v === 'uit' ? 'full-nada' : v];
};

const LAYER_LABEL = { kern: 'Core', hoofd: 'Main Form', perif: 'Periphery', horizon: 'Horizon' };
const LAYER_SOUND = {
  kern: 'The core feeds the deep sub-bass drone.',
  hoofd: 'The main form carries the lead sitar and pungi melody.',
  perif: 'The periphery feeds the sympathetic taraf strings and bowls.',
  horizon: 'The horizon sets the temple atmosphere around the sound.',
};

const ID_TIPS = {
  // ---- Main menu and corner buttons ----
  'btn-home-flora': {
    title: 'Sparkling Flowers Everywhere',
    body: 'Grows glowing night tulips, peonies and cobalt delphinium spires along the bottom of any world, with golden starlight rain and twinkling dew motes, in any line style. Click to switch on or off.',
    sound: 'Floats delicate crystal dew-chime overtones above the sitar drone.',
    preview: FX_PREVIEW.flora,
  },
  'btn-home-dhyana': {
    title: 'Dhyanalinga Presence Everywhere',
    body: 'Click to cycle off, subtle (34%), balanced (66%), or full (95%) Dhyanalinga presence across any world: black granite ellipsoid, seven copper rings, coiled Avudaiyar and terracotta dome stillness.',
    sound: 'Deepens sub-bass granite grounding, seven-chakra copper harmonics and hushed dome stillness.',
    preview: ['fxRecipe', 'dhyana-presence'],
  },
  'btn-home-bhairavi': {
    title: 'Linga Bhairavi Presence Everywhere',
    body: 'Click to cycle off, subtle (34%), balanced (66%), or full (95%) Linga Bhairavi presence across any world: flame-tip three-eyed Devi, downward Shakti trikona, crimson kumkum glow and brass lamps.',
    sound: 'Awakens fiery Bhairavi vocal formants, bronze temple bells and ecstatic Devi energy.',
    preview: ['fxRecipe', 'bhairavi-presence'],
  },
  'btn-shrine-dhyana': {
    title: 'Dhyanalinga · Seven-Chakra Stillness',
    body: 'Click to enter the Dhyanalinga sanctuary directly: 13 ft 9 in black granite ellipsoid, seven copper chakra rings, seven-coiled Kundalini Avudaiyar, Jalaseema water pool and 76-ft brick dome.',
    sound: 'Tunes the sanctuary into deep 136.1 Hz stillness and seven-chakra copper resonance.',
    stuti: formatStutiWhisper('dhyanalinga', 'dhyanalinga'),
  },
  'btn-shrine-bhairavi': {
    title: 'Linga Bhairavi · Three-Eyed Devi Fire',
    body: 'Click to enter the Linga Bhairavi sanctum directly: flame-tip obsidian Devi with three golden eyes, crimson kumkum bindu, golden nose ring, Bhairavi Trikona Yantra and constellation of brass ghee lamps.',
    sound: 'Tunes the sanctum into fierce, radiant Raga Bhairav with resonant temple bells and Stuti formants.',
    stuti: formatStutiWhisper('linga-bhairavi', 'linga-bhairavi'),
  },
  'sl-fx-dhyana': {
    title: 'Dhyanalinga Pronunciation (0% to 100%)',
    body: 'Dial Dhyanalinga subtly (15-35%) as an inner spine and seven copper rings inside any yantra, balanced (40-70%) with the coiled Avudaiyar, or pronounced (75-100%) with the full terracotta dome and Jalaseema mirror.',
    sound: 'Smoothly deepens obsidian sub-bass grounding, seven-chakra copper shimmer and hushed brick-dome warmth.',
    preview: ['fxRecipe', 'dhyana-presence'],
  },
  'sl-fx-bhairavi': {
    title: 'Linga Bhairavi Pronunciation (0% to 100%)',
    body: 'Dial Linga Bhairavi subtly (15-35%) as a fiery Shakti trikona and third-eye bindu inside any yantra, balanced (40-70%) with her three golden eyes and nose ring, or pronounced (75-100%) with the full Trishula and lamp wall.',
    sound: 'Smoothly infuses fiery Sivasutra vocal-reed formants, crimson temple bells and radiant Devi energy.',
    preview: ['fxRecipe', 'bhairavi-presence'],
  },
  'stuti-whisper': {
    title: 'Linga Bhairavi Stuti Resonance',
    body: 'Shows the active sacred name from the 33-name Linga Bhairavi Stuti resonating with the current form and settings. Click to step smoothly to the next sacred name.',
    sound: 'In Linga Bhairavi Stuti soundscape, clicking advances the live vocal-formant chant with a soft bell.',
  },
  'btn-stuti-next': {
    title: 'Next Sacred Name of the Stuti',
    body: 'Steps forward to the next sacred name of the Linga Bhairavi Stuti, pulsing the matching chakra ring on the Linga geometry.',
    sound: 'Advances the Sanskrit vowel-formant chant or chimes a subtle accent.',
  },
  'chk-stuti-whisper': {
    title: 'Whisper Stuti on Canvas',
    body: 'Shows or hides the quiet translucent Sanskrit and English Stuti resonance line above the viewer bar.',
    sound: VISUAL_ONLY,
  },
  'btn-home-resume': {
    title: 'Back to Your Form',
    body: 'Closes the main menu and returns to the form you were looking at, with all your settings intact.',
  },
  'btn-open-menu': {
    title: 'Main Menu & Visual Gallery',
    body: 'Opens the catalogue of all forms, with picture previews for line character, fluid, metal, sparkling flowers and Nada Shesha sound.',
  },
  'btn-sound-quick': {
    title: 'Nada Shesha Sound On or Off',
    body: 'One click starts the Yantra Sitar & Drone: a living sitar and snake-charmer pungi over a sub-bass drone and pad. Click again to fade it out.',
    sound: 'Every world plays its own 22-shruti motif, and every setting you change sculpts the tone live.',
    preview: ['sound', 'full-nada'],
  },
  'viewer-prev': { title: 'Previous Form', body: 'Steps back to the previous form in the full list of worlds, without opening the menu.' },
  'viewer-next': { title: 'Next Form', body: 'Steps forward to the next form in the full list of worlds, without opening the menu.' },
  'viewer-title': { title: 'Current Form', body: 'The name of the form you are looking at. Click to open the main menu and choose another one.' },
  'studio-toggle': {
    title: 'Open Studio Settings',
    body: 'Opens the settings drawer: Prompt, Layers, Math, Space, Forge and Nada Shesha sound, all with visual previews.',
  },
  'btn-switch-world': { title: 'Switch Form', body: 'Opens the main menu to choose another form. Your Forge, Space and sound settings stay as they are.' },
  'studio-close': { title: 'Close Settings', body: 'Closes the settings drawer. Everything you changed stays applied. Shortcut: Escape.' },

  // ---- Prompt tab ----
  'prompt-conn-pill': { title: 'Claude API Connection', body: 'Shows whether prompts go through the server key or your own key. Click to open the Claude API settings.' },
  'prompt-input': {
    title: 'Deep Studio Prompt',
    body: 'Describe in your own words how the whole image should change: world, math, colors, camera, fluid, metal, flowers and sound. Claude turns it into real settings. Press Enter to apply, Shift+Enter for a new line.',
  },
  'btn-prompt-run': { title: 'Apply Prompt', body: 'Sends your prompt to Claude and applies every resulting change at once. The changes are listed below as chips.' },
  'btn-prompt-undo': { title: 'Undo Last Prompt', body: 'Restores exactly the settings you had before the last prompt was applied.' },
  'btn-prompt-new': { title: 'New Prompt Conversation', body: 'Clears the prompt history, so the next prompt starts fresh. The current image stays as it is.' },
  'chk-prompt-keep': { title: 'Keep Current Form', body: 'When on, a prompt only changes mood, colors, math, camera and effects. The 3D form itself stays.' },
  'sel-prompt-model': { title: 'Claude Model', body: 'Chooses which Claude model translates your prompt. Larger models understand subtle wishes better, smaller ones answer faster.' },
  'inp-prompt-key': { title: 'Your Own Claude API Key', body: 'Optional. Paste your own key for local or personal use. It is stored only in this browser and sent only to the Claude API.' },
  'btn-prompt-key-clear': { title: 'Clear Saved Key', body: 'Removes your saved Claude API key from this browser.' },

  // ---- Layers tab ----
  'chk-lock-layers': {
    title: 'Lock Layers',
    body: 'Keeps your chosen Core, Periphery and Horizon when you switch to another world, instead of loading the new world\'s own layers.',
  },
  'sel-sefira': {
    title: 'Layer 0: Core Sefira',
    body: 'Chooses the central core: one of the ten Sefirot of the Tree of Life, Da\'at, a single Bindu point of light, or nothing.',
    sound: 'The core layer grounds the deep sub-bass drone.',
  },
  'chk-bliksem': {
    title: 'Lightning Path (Keter to Malkuth)',
    body: 'Draws the flaming sword: a zigzag of light descending through all ten Sefirot from Keter to Malkuth.',
    sound: VISUAL_ONLY,
  },
  'chk-logo': { title: 'IDENTITY Logo', body: 'Shows or hides the IDENTITY wordmark in the image.', sound: VISUAL_ONLY },
  'sel-a': {
    title: 'Underlay Yantra A',
    body: 'Lays one of the 24 higher-dimensional yantras under the main form as a free underlay.',
    sound: 'A custom yantra seeds a new melodic motif for the sitar.',
  },
  'sel-b': {
    title: 'Underlay Yantra B',
    body: 'A second yantra from the 24, combined with Yantra A in the underlay.',
    sound: 'Adds a second motif and interval layer to the melody.',
  },
  'sel-perif': {
    title: 'Layer 2: Legendary Periphery',
    body: 'Chooses the sacred-geometry ring around the main form: I Ching, Sri Yantra, Girih, Indra\'s Net, temple floor plans, all four, or none.',
    sound: 'Periphery Strength sets the shimmer of the sympathetic taraf strings and bowls.',
    preview: perifPreview,
  },
  'sel-horizon': {
    title: 'Layer 3: Outer Horizon',
    body: 'Chooses the backdrop: Tibetan thangkas, the painting, cosmic horizons, the Starlight Garden or the Hexapole reticle.',
    sound: 'Horizon Strength sets how much temple atmosphere surrounds the sitar.',
    preview: horizonPreview,
  },
  'sl-sefirot': {
    title: 'Layer 0: Core Strength',
    body: 'Brightness of the central Sefirot Tree of Life or Bindu point. 0% hides it, 160% makes it blaze.',
    sound: 'Higher values deepen and strengthen the sub-bass drone.',
  },
  'sl-yantra': {
    title: 'Layer 1: Main Form Strength',
    body: 'Brightness of the main 3D world or the custom yantra geometry.',
    sound: 'Sets how present the lead sitar and pungi melody are.',
  },
  'sl-perif': {
    title: 'Layer 2: Periphery Strength',
    body: 'Brightness of the outer legendary ring (I Ching, Sri Yantra, Girih, Indra\'s Net or temple plans).',
    sound: 'Raises the shimmer of the sympathetic taraf strings and singing bowls.',
    preview: perifPreview,
  },
  'sl-horizon': {
    title: 'Layer 3: Horizon Strength',
    body: 'Brightness of the outer thangka, Nakshatra ring, Himalaya, Starlight Garden or Hexapole reticle.',
    sound: 'Deepens the temple atmosphere around the sound.',
    preview: horizonPreview,
  },
  'sl-neural': {
    title: 'Neural SIREN Interference',
    body: 'Blends in a sinusoidal neural field that weaves iridescent interference ripples behind the geometry.',
    sound: 'Lifts the lush ambient harmonic pad.',
  },
  'sl-tempo': {
    title: 'Time & Tempo',
    body: 'Speeds the whole animation up or down, from meditative stillness (0.1×) to kinetic flow (2.5×).',
    sound: 'Scales the tanpura pluck cycle, the pungi breath rate and the bowl rhythm.',
  },
  'sl-line-width-quick': {
    title: 'Line Thickness (0.15× to 4.50×)',
    body: 'Quick control for the thickness of every line, from razor-thin filigree to bold glowing ribbons. Synced with the Forge tab.',
    sound: 'Thicker lines add sub-bass weight; thinner lines reveal crystalline sitar shimmer.',
    preview: lineStylePreview,
  },

  // ---- Math tab ----
  'btn-rst-math': { title: 'Reset Math', body: 'Sets symmetry, ratio, curvature, harmonics, recursion, golden angle and prime clock back to the world\'s own values.', sound: 'The melody returns to the world\'s own intervals and rhythm.' },
  'sl-sym-n': {
    title: 'Symmetry Order (N-Fold)',
    body: 'Overrides the rotational symmetry from 3-fold to 32-fold, for the geometry, the fluid standing waves and the pole fields. At the far left the world chooses.',
    sound: 'Changes how the melody phrases are subdivided and how dense the sympathetic harmonics are.',
  },
  'sl-phi': {
    title: 'Harmonic Ratio (φ)',
    body: 'Morphs the proportions of the form continuously through √2, the golden ratio φ (1.618), √3, 2 and e.',
    sound: 'Retunes the spacing of the overtone shimmer and the stereo spread.',
  },
  'sl-curv': {
    title: 'Space Curvature κ (H³, R³, S³)',
    body: 'Bends space: negative values curve it hyperbolically (lines flare outward), 0 is flat Euclidean space, positive values wrap it into a sphere.',
    sound: 'Negative curvature pulls darker microtonal bends; positive curvature opens radiant harmonics.',
  },
  'sl-alpha': {
    title: 'Dimensional / Spectral Decay (α)',
    body: 'How quickly higher-dimensional shells and recursive layers fade. Low keeps the deep layers bright, high leaves only the outer form.',
    sound: 'Sets how quickly the upper harmonics fade: low is bright, high is mellow.',
  },
  'sl-hp': {
    title: 'Harmonic p',
    body: 'The first number of the winding ratio p:q, which sets how many times curves wind around the center.',
    sound: 'Steers the melodic leaps of the sitar and pungi.',
  },
  'sl-hq': {
    title: 'Harmonic q',
    body: 'The second number of the winding ratio p:q, which sets how many lobes the winding curves form.',
    sound: 'Shapes the formant color and the secondary counter-melody intervals.',
  },
  'sl-rec': {
    title: 'Fractal Recursion Depth (k)',
    body: 'Adds nested, self-similar generations of the geometry, from 1 to 5 levels deep.',
    sound: 'Layers more sympathetic string echoes.',
  },
  'sl-ga': {
    title: 'Golden Angle: Phyllotaxis (ψ)',
    body: 'The divergence angle of spirals and petals, like seeds in a sunflower. 137.5° is the golden angle.',
    sound: 'Subtly shifts micro-timing and stereo phase drift.',
  },
  'sl-pclock': {
    title: 'Prime Clock Frequency (ωp)',
    body: 'Scales the prime-number clocks that drive the non-repeating motion of higher dimensions.',
    sound: 'Speeds up or slows down how the sitar phrases evolve.',
  },
  'btn-rst-mix': { title: 'Reset Mix', body: 'Removes the second form and returns palette, motion and field resonance to the world\'s own values.', sound: 'Removes the second melodic voice.' },
  'sel-mix-form': {
    title: 'Second Form (Form DNA B)',
    body: 'Blends any world or any of the 24 higher-dimensional yantras into the current form.',
    sound: 'Weaves a second harmonic counter-voice into the sitar and drone.',
  },
  'sel-mix-mode': {
    title: 'Mix Mode',
    body: 'How the two forms combine: Superposition (layered), Geodesic 3D Morph, 4D Clifford Duoprism, or Harmonic Modulation.',
    sound: 'Switches between layered voices, a gliding pitch morph, fifth and octave chords, or a formant chorus.',
  },
  'sl-mix-w': {
    title: 'Mix Ratio (A to B)',
    body: 'Crossfades between the main form A (0%) and the second form B (100%).',
    sound: 'Sets how strongly the second melodic voice sounds next to the lead.',
  },
  'sel-mix-palet': {
    title: 'Color & Light Alchemy',
    body: 'Borrows the color palette of another world or a Sefira, while keeping the current form.',
    sound: VISUAL_ONLY,
  },
  'sel-mix-motion': {
    title: 'Law of Motion',
    body: 'Borrows how another world moves: breathing, orbiting, folding or pulsing, applied to the current form.',
    sound: VISUAL_ONLY,
  },
  'sel-mix-field': {
    title: 'Field Resonance',
    body: 'Borrows the symmetry of another world\'s neural interference field behind the geometry.',
    sound: 'The borrowed symmetry also sets how the melody phrases are subdivided.',
  },
  'btn-alchemy': {
    title: 'Alchemy Mix (Random)',
    body: 'Crosses two worlds, a palette and a law of motion into a fresh hybrid form.',
    sound: 'Instantly creates a new hybrid sitar, bass and raga voice.',
  },

  // ---- Space tab ----
  'btn-hud-orbit': {
    title: 'Auto Orbit On or Off',
    body: 'Starts or stops a slow automatic 3D rotation around the form. On Tibetan figures it becomes a gentle frontal pendulum.',
    sound: VISUAL_ONLY,
  },
  'sl-orbit': {
    title: 'Automatic 3D Orbit Speed',
    body: 'How fast the camera circles the form by itself. 0% stands still.',
    sound: VISUAL_ONLY,
  },
  'sl-zoom': {
    title: 'Camera Zoom',
    body: 'Moves in close to the central filigree, or pulls back to frame the whole horizon.',
    sound: 'Zooming in brings dry, intimate sitar strings forward; zooming out opens a vast temple reverb.',
  },
  'sl-persp': {
    title: 'Perspective (Flat to Wide Angle)',
    body: 'Morphs from a flat architectural drawing (0%) to a dramatic wide-angle 3D view (100%).',
    sound: VISUAL_ONLY,
  },
  'sl-relief': {
    title: '3D Relief & Depth',
    body: 'Exaggerates or flattens the depth of the sculpture and the brightness difference between front and back.',
    sound: 'More relief gives the sound more front-to-back depth.',
  },
  'sl-dof': {
    title: 'Depth of Field (Lens Blur)',
    body: 'Softly blurs everything in front of or behind the focal plane, like a real camera lens.',
    sound: 'More blur adds reverb bloom and widens the harmonic pad.',
  },
  'sl-focus': {
    title: 'Focal Plane (Front to Back)',
    body: 'Moves the sharp focus from the nearest lines (0%) to the deepest background layers (100%). Works together with Depth of Field.',
    sound: VISUAL_ONLY,
  },
  'sl-hyperw': {
    title: '4D Hyperrotation Speed',
    body: 'Rotates 4D and higher-dimensional forms through the fourth axis W, so they fold inside out.',
    sound: 'Drives a slow, hypnotic stereo chorus and evolving phase drift.',
  },
  'sel-hplane': {
    title: 'Hyperplane',
    body: 'Chooses which pair of axes the 4D rotation turns in: XW, YW or ZW. Each one folds the form in a different direction.',
    sound: VISUAL_ONLY,
  },
  'chk-dimflow': {
    title: 'Dimension Flow',
    body: 'Cycles automatically through the XW, YW and ZW hyperplanes, so the 4D rotation keeps changing direction.',
    sound: VISUAL_ONLY,
  },
  'sl-parallax': {
    title: 'Mouse Parallax',
    body: 'How much the form tilts toward your mouse pointer, giving a subtle sense of looking around it.',
    sound: VISUAL_ONLY,
  },

  // ---- Forge tab: line ----
  'sel-line-style': {
    title: 'Drawing Style',
    body: 'Chooses how every line is drawn: golden afterglow, ink, blueprint, engraving, laser, stardust, brush, Starlight Flora, Hexapole or Op-Orb. The picture shows the current choice.',
    sound: 'Every style gives the sitar its own color, from airy bamboo to glassy FM chimes.',
    preview: lineStylePreview,
  },
  'sl-line-width': {
    title: 'Line Thickness (0.15× to 4.50×)',
    body: 'Shapes every line, from an engraved hairline (0.15×) to bold, luminous sculptural ribbons (4.50×).',
    sound: 'Thicker lines deepen the sub-bass drone and the cello-like body; thinner lines reveal crystalline sitar shimmer.',
    preview: lineStylePreview,
  },
  'sl-line-flex': {
    title: 'Thickness Flex (Taper & Breath)',
    body: 'Makes line thickness alive: lines taper toward their ends, pulse with travelling waves and get thicker in front, thinner at the back.',
    sound: 'Deepens the snake-charmer vibrato and the microtonal meend pitch bends.',
    preview: lineStylePreview,
  },
  'sl-line-grain': {
    title: 'Grain & Texture',
    body: 'Adds paper tooth, brush bristles or engraving stipple to the lines. In Hexapole Matrix it sets the pixel size.',
    sound: 'Dials in the buzz of the jawari bridge and the reedy breath of the pungi.',
    preview: lineStylePreview,
  },
  'sl-line-flow': {
    title: 'Energy Along the Line',
    body: 'Sends rhythmic pulses of light streaming continuously along every edge of the geometry.',
    sound: 'Adds a rhythmic breathing motion to the drone and the sitar.',
    preview: lineStylePreview,
  },

  // ---- Forge tab: fluid ----
  'sel-fluid-mode': {
    title: 'Fluid Flow Mode',
    body: 'Chooses the kind of fluid that flows around the 3D form: incense, ink in water, plasma, nebula, liquid gold, Hexapole field or Chromatic Moire.',
    sound: 'Every flow mode gives the sound its own liquid filter motion.',
    preview: fluidPreview,
  },
  'sl-fluid-str': {
    title: 'Flow Strength',
    body: 'How strongly the geometry stirs the fluid and prints marbled contour trails into it.',
    sound: 'Deepens the liquid stereo chorus and the swirling filter sweep.',
    preview: fluidPreview,
  },
  'sl-fluid-vort': {
    title: 'Vorticity',
    body: 'Adds rotation: small curling eddies spin off the sharp corners of the geometry.',
    sound: 'Makes the swirling turbulence in the pad quicker and livelier.',
    preview: fluidPreview,
  },
  'sl-fluid-diss': {
    title: 'Afterglow / Persistence',
    body: 'How long the marbled echo trails linger before they fade back into night. Higher is longer.',
    sound: VISUAL_ONLY,
    preview: fluidPreview,
  },
  'sl-fluid-buoy': {
    title: 'Buoyancy',
    body: 'Lets the fluid rise like incense smoke (+) or sink like heavy ink (-).',
    sound: VISUAL_ONLY,
    preview: fluidPreview,
  },
  'sl-meta-flow': {
    title: 'Meta-Geometry Flow',
    body: 'Lets the fluid move the geometry itself, so the lines softly sway and breathe with the currents.',
    sound: VISUAL_ONLY,
    preview: fluidPreview,
  },
  'sl-fluid-refr': {
    title: 'Refraction',
    body: 'Bends the background and the halo glow through the moving fluid, like looking through glass or water.',
    sound: 'Adds a gentle watery wobble to the shimmer.',
    preview: fluidPreview,
  },
  'btn-fluid-clear': { title: 'Clear Fluid', body: 'Wipes all smoke, ink and trails at once, so the fluid starts again from a clean, still state.', sound: VISUAL_ONLY },

  // ---- Forge tab: metal ----
  'sel-metal-mode': {
    title: 'Metal Preset',
    body: 'Chooses the reflective metal plate behind the geometry: forged iron, bismuth, chrome, Damascus bronze, anodic titanium or the 3D Op-Orb.',
    sound: 'Each metal adds its own sympathetic overtones to the sitar.',
    preview: metalPreview,
  },
  'sel-metal-tex': {
    title: 'Metal Texture',
    body: 'The surface pattern of the metal: brushed, hammered, Damascus veins, liquid mercury or bismuth oxide crystal.',
    sound: VISUAL_ONLY,
    preview: metalTexPreview,
  },
  'sl-metal-amt': {
    title: 'Metal Strength',
    body: 'How visible the metal plate is behind the geometry. 0% means no metal at all.',
    sound: 'More metal adds more metallic sympathetic overtones.',
    preview: metalPreview,
  },
  'sl-metal-rough': {
    title: 'Roughness',
    body: 'Low is a sharp mirror with crisp highlights; high is a soft satin sheen.',
    sound: 'A rougher surface softens the metallic ring; a mirror makes it brighter.',
    preview: metalPreview,
  },
  'sl-metal-contrast': {
    title: 'Dark / Light',
    body: 'The contrast of the metal: deep shadows and bright highlights, or an even, gentle sheen.',
    sound: VISUAL_ONLY,
    preview: metalPreview,
  },
  'sl-metal-geom': {
    title: 'Geometry Link',
    body: 'How much the metal reflects and follows the yantra lines, instead of being a plain plate behind them.',
    sound: VISUAL_ONLY,
    preview: metalPreview,
  },
  'sl-metal-span': {
    title: 'Spectrum Width',
    body: 'How many colors the iridescent metals show at once, from a single tone to a full rainbow.',
    sound: VISUAL_ONLY,
    preview: metalPreview,
  },
  'sl-metal-speed': {
    title: 'Spectrum Speed',
    body: 'How fast the iridescent colors drift across the metal. 0 holds them still.',
    sound: VISUAL_ONLY,
    preview: metalPreview,
  },
  'sl-metal-scale': {
    title: 'Texture Scale',
    body: 'Makes the grooves, dimples or veins of the metal texture larger or finer.',
    sound: VISUAL_ONLY,
    preview: metalTexPreview,
  },
  'sl-metal-phase': {
    title: 'Color & Light Angle',
    body: 'Turns the light source and the color cycle around the plate, from 0 to 360 degrees.',
    sound: VISUAL_ONLY,
    preview: metalPreview,
  },

  // ---- Forge tab: light, phosphor and optics ----
  'sl-fx-flora': {
    title: 'Sparkling Flowers & Starlight Rain',
    body: 'Sets how densely glowing night blossoms grow along the bottom, how much golden starlight rains down and how many dew motes sparkle, on any world and in any style.',
    sound: 'Raises twinkling high dew chimes as the garden blooms.',
    preview: FX_PREVIEW.flora,
  },
  'sl-fx-nalicht': {
    title: 'Afterglow: Phosphor Trail',
    body: 'Moving lines leave luminous, radar-like light trails behind them. With fluid on, the trails drift with the flow.',
    sound: 'Lengthens the stereo delay feedback and the reverb tail.',
    preview: FX_PREVIEW.phosphor,
  },
  'chk-fx-p7': {
    title: 'P7 Phosphor Color',
    body: 'Gives the afterglow the color of an old radar screen: a blue-white flash, fading into a yellow-green glow.',
    sound: VISUAL_ONLY,
    preview: FX_PREVIEW.phosphor,
  },
  'sl-fx-zwaarte': {
    title: 'Gravitational Lens (Einstein Ring)',
    body: 'Places a heavy mass in the center that bends the light around it into a glowing Einstein ring.',
    sound: 'Pulls in a deep, resonant sub-octave gravity swell.',
    preview: FX_PREVIEW.lens,
  },
  'sl-fx-disp': {
    title: 'Prism Dispersion',
    body: 'Splits the light outward into rainbow fringes, like a glass prism.',
    sound: 'Adds shimmering, prismatic high harmonics.',
    preview: FX_PREVIEW.prism,
  },
  'sl-fx-irid': {
    title: 'Thin-Film Color',
    body: 'Coats the lines in soap-bubble and oil-slick colors that shift with angle and time.',
    sound: 'Adds delicate iridescent upper partials.',
    preview: FX_PREVIEW.prism,
  },
  'sl-fx-caust': {
    title: 'Liquid Gold (Caustics)',
    body: 'Projects golden caustic webs, like sunlight through water, across the bright crossings of the geometry.',
    sound: 'Adds a warm, liquid-gold harmonic sparkle.',
    preview: FX_PREVIEW.gold,
  },

  // ---- Forge tab: form, resonance and mirroring ----
  'sl-fx-klank': {
    title: 'Sound Crystal (Chladni)',
    body: 'Prints Chladni standing-wave patterns over the image, like sand dancing on a singing plate.',
    sound: 'Boosts the resonant body of the sitar and the ring of the sympathetic strings.',
    preview: FX_PREVIEW.crystal,
  },
  'sl-fx-toon': {
    title: 'Tone (m)',
    body: 'Chooses the Chladni vibration mode: low numbers give a few broad nodal lines, high numbers a fine, intricate pattern.',
    sound: VISUAL_ONLY,
    preview: FX_PREVIEW.crystal,
  },
  'sl-fx-inv': {
    title: 'Inside Out (Circle Inversion)',
    body: 'Turns the whole image inside out across a circle: what was in the center moves to the edge, and the edge flows inward.',
    sound: 'Inverts the direction of the upper harmonic intervals.',
    preview: FX_PREVIEW.mirror,
  },
  'sl-fx-kal': {
    title: 'Kaleidoscope',
    body: 'Folds the whole image into 2 to 24 crisp mirrored wedges. At the far left it is off.',
    sound: 'Adds symmetric stereo ping-pong reflections.',
    preview: FX_PREVIEW.mirror,
  },
  'sl-fx-torsie': {
    title: 'SU(2) Torsion',
    body: 'Twists space around the center by up to 720 degrees, like Dirac\'s belt trick.',
    sound: 'Adds a slow twisting motion to the stereo image.',
    preview: FX_PREVIEW.echo,
  },
  'sl-fx-vortex': {
    title: 'Vortex Field',
    body: 'Draws the light and the background into a logarithmic spiral swirl.',
    sound: 'Deepens a swirling sub-bass rotation.',
  },
  'sl-fx-echos': {
    title: 'Fractal Echoes',
    body: 'Adds up to 6 nested, smaller copies of the form inside itself, scaled by Echo Scale.',
    sound: 'Multiplies resonant sympathetic delay taps.',
    preview: FX_PREVIEW.echo,
  },
  'sl-fx-eschaal': {
    title: 'Echo Scale',
    body: 'The size of each echo relative to the one before it. 0.62 is the golden ratio.',
    sound: VISUAL_ONLY,
    preview: FX_PREVIEW.echo,
  },
  'sl-fx-gloed': {
    title: 'Optical Glow (Bloom)',
    body: 'The soft halo of light that radiates around bright lines and crossings.',
    sound: 'Warms the overall reverb bloom.',
  },
  'sel-quality': {
    title: 'Image Quality',
    body: 'Economy saves battery, Clear is the balanced default, Maximum renders at double resolution for sharp HiDPI screens.',
    sound: VISUAL_ONLY,
  },
  'btn-fx-surprise': {
    title: 'Surprise Me',
    body: 'Jumps to a random world and gives it a random Light Forge recipe, periphery ring and horizon. A Sparkling Flowers amount you set yourself stays as it is.',
    sound: 'The new world brings its own raga and motif, and the effects reshape the timbre at once.',
  },
  'btn-fx-zero': {
    title: 'Zero Effects',
    body: 'Sets every Light Forge effect and the Sparkling Flowers back to zero, for pure, clean geometry.',
    sound: 'Returns the sound to its plain, unprocessed voicing.',
  },

  // ---- Nada tab ----
  'sel-nada-preset': {
    title: 'Soundscape',
    body: 'Chooses the Nada Shesha voice: Tanpura Drone, Sacred Bowls, Chimera, Yantra Sitar & Drone, Mic Cymatics, or Off.',
    sound: 'Starts the chosen soundscape at once.',
    preview: soundPreview,
  },
  'sel-nada-raga': {
    title: '22-Shruti Raga',
    body: 'Auto lets each world choose its own Indian raga. Or lock one of the seven just-intonation ragas: Bhairav, Malkauns, Marwa, Yaman, Bhimpalasi, Desh or Bhoopali.',
    sound: 'Sets the scale and mood of every melody and drone.',
  },
  'btn-nada-strike': {
    title: 'Strike Singing Bowl',
    body: 'Strikes a resonant bronze singing bowl tuned to the active raga. If the sound is off, it starts the Sacred Bowls first.',
    sound: 'A single bowl stroke with a long, shimmering decay.',
    preview: ['sound', 'sacred-bowls'],
  },
  'sl-nada-vol': {
    title: 'Master Volume',
    body: 'The overall loudness, through a safety limiter with smooth, click-free changes.',
    sound: 'Louder or softer, without changing the timbre.',
    preview: soundPreview,
  },
  'sl-nada-jawari': {
    title: 'Jawari Bridge Shimmer',
    body: 'Opens or closes the curved bridge of the tanpura and sitar.',
    sound: 'More shimmer gives the buzzing, singing overtones that bloom as each string rings out.',
    preview: soundPreview,
  },
  'sl-nada-reverb': {
    title: 'Temple Reverb Space',
    body: 'The size of the room around the sound, from intimate and dry to a vast stone temple hall.',
    sound: 'Low is close and dry; high is a long, sacred echo.',
    preview: soundPreview,
  },
  'sl-nada-couple': {
    title: 'Audio to Visual Coupling',
    body: 'How strongly the sound (or your microphone) breathes back into the image, through line thickness and the central bindu glow.',
    sound: 'The sound itself does not change; the image listens more or less.',
    preview: soundPreview,
  },

  // ---- Footer ----
  'btn-prev': { title: 'Previous World', body: 'Goes to the previous world in the list.' },
  'btn-next': { title: 'Next World', body: 'Goes to the next world in the list.' },
  'btn-pause': { title: 'Pause or Resume', body: 'Freezes the animation on the current frame, or lets it move again.' },
  'btn-replay': { title: 'Replay', body: 'Starts this world\'s opening animation again from the beginning and clears the light trails.' },
  'btn-save': { title: 'Save as Start World', body: 'Remembers this world and your layer settings, so it opens like this next time.' },
  'btn-reset': { title: 'Reset Everything', body: 'Returns all layers, math, Forge effects, line style, fluid and metal to this world\'s defaults.' },
  'btn-rotate': { title: 'Rotate Through All Worlds', body: 'Saves a preference so every visit opens a different world, rotating through all of them.' },
  'btn-orig': { title: 'Original Opening', body: 'Saves the original opening as your preference and opens it now.' },
};

// Mute, solo and reset buttons on the four layer cards share one pattern.
function layerButtonTip(id) {
  const m = /^btn-(mute|solo|rst)-(kern|hoofd|perif|horizon)$/.exec(id);
  if (!m) return null;
  const [, kind, layer] = m;
  const name = LAYER_LABEL[layer];
  if (kind === 'mute') {
    return { title: `Mute ${name}`, body: `Hides the ${name.toLowerCase()} layer, without losing its settings. Click again to bring it back.`, sound: `${LAYER_SOUND[layer]} Muting it silences that part.` };
  }
  if (kind === 'solo') {
    return { title: `Solo ${name}`, body: `Shows only the ${name.toLowerCase()} layer and hides the other three, so you can judge it on its own. Click again to show all layers.`, sound: `${LAYER_SOUND[layer]} Solo leaves only that part.` };
  }
  return { title: `${name}: Follow World`, body: `Gives the ${name.toLowerCase()} layer back to the world, so it uses the world's own choice again.` };
}

const HOST_SEL = [
  '[data-preview-group][data-preview-id]', '[data-line-width]', '[data-phi]', '[data-tip-title]',
  '.v-btn', '.sp-tab', '.cat-chip', '.pr-hist-item', 'label', 'summary', 'a[href]',
  'button', 'select', 'textarea', 'input',
].join(', ');

function resolvePreview(p) {
  const v = typeof p === 'function' ? p() : p;
  return Array.isArray(v) && v[0] && v[1] ? v : null;
}

// Current value or state shown on the meta line of the tip.
function metaFor(el, id) {
  if (el.matches('[aria-pressed="true"], .active')) {
    if (el.classList.contains('sp-tab')) return 'Open now';
    return 'Active now';
  }
  const ctrl = id ? document.getElementById(id) : null;
  if (!ctrl) return '';
  if (ctrl.type === 'range') {
    const out = document.getElementById(`val-${id.replace(/^sl-/, '')}`);
    const now = out?.textContent?.trim();
    return now ? `Now: ${now}` : '';
  }
  if (ctrl.tagName === 'SELECT') {
    const txt = ctrl.selectedOptions?.[0]?.textContent?.trim();
    return txt ? `Now: ${txt}` : '';
  }
  if (ctrl.type === 'checkbox') return ctrl.checked ? 'Now: on' : 'Now: off';
  return '';
}

function resolveTip(target) {
  if (!target || !(target instanceof Element)) return null;
  const el = target.closest(HOST_SEL);
  if (!el) return null;

  const group = el.getAttribute('data-preview-group');
  const pid = el.getAttribute('data-preview-id');
  let id = el.id;
  if (!id && el.tagName === 'LABEL') {
    const inner = el.querySelector('input[id], select[id], textarea[id]');
    if (inner) id = inner.id;
  }
  const withMeta = data => {
    if (!data) return null;
    const stutiKey = pid || id || el.getAttribute('data-versie') || el.getAttribute('data-cat') || '';
    const stuti = data.stuti ?? (stutiKey ? formatStutiWhisper(stutiKey, data.title || '') : '');
    return { ...data, stuti, meta: data.meta ?? metaFor(el, id) };
  };

  // 1. Direct ID match takes precedence (an element's own preview attributes win).
  const byId = id && (ID_TIPS[id] || layerButtonTip(id));
  if (byId) {
    const preview = group && pid ? [group, pid] : resolvePreview(byId.preview);
    return withMeta({ ...byId, preview });
  }

  // 2. Explicit tip attributes (set by the app for generated controls).
  if (el.hasAttribute('data-tip-title')) {
    return withMeta({
      title: el.getAttribute('data-tip-title'),
      body: el.getAttribute('data-tip-body') || '',
      sound: el.getAttribute('data-tip-sound') || '',
      preview: group && pid ? [group, pid] : null,
    });
  }

  // 3. Visual preview cards, swatches, camera tiles and recipe cards.
  if (group && pid) {
    const entry = GROUP_TIPS[group]?.[pid];
    if (entry) {
      const recipeNote = group === 'fxRecipe' && el.classList.contains('recipe-swatch')
        ? 'Loads only these effects. Your world, layers and flowers stay.'
        : undefined;
      return withMeta({ ...entry, preview: [group, pid], meta: recipeNote });
    }
    const titleText = el.querySelector('.vp-name, span')?.textContent?.trim() || el.textContent?.trim() || pid;
    const native = el.getAttribute('data-orig-title') || el.getAttribute('title') || '';
    return withMeta({ title: titleText, body: native || 'Applies this visual preset immediately.', preview: [group, pid] });
  }

  // 4. Line thickness quick pills.
  if (el.hasAttribute('data-line-width')) {
    const lw = Number(el.getAttribute('data-line-width'));
    const name = el.textContent.trim();
    const look = lw <= 0.4 ? 'an engraved hairline' : lw <= 0.8 ? 'fine, delicate lines' : lw <= 1.2 ? 'the standard line weight' : lw <= 2 ? 'bold, confident strokes' : 'wide, glowing sculptural ribbons';
    return withMeta({
      title: `${name}: ${lw.toFixed(2)}× Line Thickness`,
      body: `Sets every line to ${look} in one click. Fine-tune with the Line Thickness slider above.`,
      sound: lw >= 1.5
        ? 'Deepens the sub-bass drone and gives the strings a warm, cello-like body.'
        : 'Lightens the bass, so crisp, crystalline sitar harmonics come forward.',
      preview: lineStylePreview(),
    });
  }

  // 5. Sacred ratio pills.
  if (el.hasAttribute('data-phi')) {
    const val = el.getAttribute('data-phi');
    const name = el.textContent.trim();
    const what = {
      '√2': 'the square-root-of-two proportion of paper sizes and octagons',
      'φ': 'the golden ratio of sunflowers, shells and temple facades',
      '√3': 'the proportion of the equilateral triangle and hexagon',
      '2': 'a pure doubling, like an octave',
      'e': 'Euler\'s number, the ratio of natural growth',
    }[name] || 'this mathematical ratio';
    return withMeta({
      title: `Ratio ${name} (${val})`,
      body: `Snaps the proportions of the form to ${what}.`,
      sound: 'Retunes the spacing of the sympathetic overtones to this ratio.',
    });
  }

  // 6. World cards in the main menu.
  if (el.classList.contains('v-btn')) {
    const name = el.querySelector('strong')?.textContent?.trim() || 'Form';
    const desc = el.querySelector(':scope > span')?.textContent?.trim() || '';
    const palette = Array.from(el.querySelectorAll('.v-dots i')).map(i => i.style.background).filter(Boolean);
    const vId = el.getAttribute('data-id') || el.dataset?.versie || name;
    return {
      title: name,
      body: desc || 'Opens this 3D form.',
      sound: 'Opening this world tunes its own raga, bass drone and sitar motif.',
      stuti: formatStutiWhisper(vId, name),
      palette,
      paletteLabel: 'Palette: line color, second color, accent',
      meta: el.classList.contains('active') ? 'Showing now' : 'Click to open this world',
    };
  }

  // 7. Category chips in the main menu.
  if (el.classList.contains('cat-chip')) {
    const m = /^(.*?)\s*\((\d+)\)$/.exec(el.textContent.trim());
    const name = m ? m[1] : el.textContent.trim();
    return withMeta({
      title: name,
      body: `Shows ${m ? `all ${m[2]} forms` : 'the forms'} in this category below. Click a card to open one.`,
    });
  }

  // 8. Settings tabs.
  if (el.classList.contains('sp-tab')) {
    const tab = el.getAttribute('data-tab');
    const tabMap = {
      prompt: { title: 'Prompt', body: 'Reshape the world, math, colors, camera, fluid, flowers and sound with one sentence in your own words. Claude turns it into settings.' },
      lagen: { title: 'Layers', body: 'Mix the four layers (Core, Main Form, Periphery, Horizon) independently, with picture previews, mute and solo.', sound: 'Each layer feeds its own voice: bass, lead, sympathetic strings and room.' },
      wiskunde: { title: 'Math', body: 'Sculpt symmetry, ratio, curvature, harmonics and recursion, and crossbreed any two forms, palettes and motions.', sound: 'Every Math slider retunes the melody, intervals and rhythm.' },
      ruimte: { title: 'Space', body: 'Camera viewpoints with previews, auto-orbit, zoom, depth of field, relief and 4D hyperrotation.' },
      smidse: { title: 'Forge', body: 'Line style, line thickness, fluid, metal, Sparkling Flowers and optical effects, each with a picture preview.', sound: 'Every Forge control also colors the sitar and drone.' },
      nada: { title: 'Nada Shesha Sound', body: 'Play the yantra as a living instrument: sitar, snake-charmer pungi, sub-bass drone, singing bowls and harmonic pad.' },
    };
    if (tab && tabMap[tab]) return withMeta(tabMap[tab]);
  }

  // 9. Prompt history items and example prompts.
  if (el.classList.contains('pr-hist-item')) {
    return { title: 'Earlier Prompt', body: 'Click to put this prompt back in the prompt box, so you can apply it again or refine it.' };
  }
  if (el.closest('#prompt-examples') && el.classList.contains('sp-pill')) {
    const text = el.getAttribute('data-orig-title') || el.getAttribute('title') || '';
    return {
      title: `Example: ${el.textContent.trim()}`,
      body: text ? `Sends this prompt to Claude: "${text}"` : 'Sends this example prompt to Claude.',
      meta: 'Shift+click only fills in the prompt box',
    };
  }

  // 10. Links to the other galleries.
  if (el.tagName === 'A') {
    const href = el.getAttribute('href') || '';
    if (href.startsWith('24-yantras')) return { title: '24 Yantras Gallery', body: 'Opens the separate gallery of 24 higher-dimensional yantras.' };
    if (href.startsWith('sefirot')) return { title: 'Sefirot Gallery', body: 'Opens the separate gallery of the Tree of Life and its ten Sefirot.' };
  }

  // 11. Collapsible sections.
  if (el.tagName === 'SUMMARY') {
    return { title: el.textContent.trim(), body: 'Click to show or hide these extra settings.' };
  }

  // 12. Fallback for any control with a descriptive native title.
  const native = el.getAttribute('data-orig-title') || el.getAttribute('title');
  if (native && native.length > 6) {
    return withMeta({ title: el.textContent?.trim().slice(0, 42) || 'Control', body: native });
  }
  return null;
}

export function initRichTooltips() {
  if (typeof document === 'undefined') return null;
  const tip = document.getElementById('yantra-tip');
  if (!tip) return null;

  const imgEl = tip.querySelector('.yt-img');
  const titleEl = tip.querySelector('.yt-title');
  const bodyEl = tip.querySelector('.yt-body');
  const soundEl = tip.querySelector('.yt-sound');
  const stutiEl = tip.querySelector('.yt-stuti');
  const metaEl = tip.querySelector('.yt-meta');
  const palEl = tip.querySelector('.yt-pal');

  const PAD = 10;
  let activeTarget = null;
  let activeVia = '';         // 'pointer' or 'focus'
  let showTimer = 0;
  let lastX = 0;
  let lastY = 0;
  let lastPointerDown = 0;
  const parked = new Set();   // elements whose native title is parked in data-orig-title

  // While the rich tip is active, a native title that the app sets again (for example the
  // sound button, which updates its own title) is parked straight away.
  const titleWatch = typeof MutationObserver === 'function'
    ? new MutationObserver(records => {
      for (const r of records) {
        const n = r.target;
        if (parked.has(n) && n.hasAttribute('title')) {
          n.setAttribute('data-orig-title', n.getAttribute('title'));
          n.removeAttribute('title');
        }
      }
    })
    : null;

  function parkTitles(from) {
    for (let n = from; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
      if (n.hasAttribute('title')) {
        n.setAttribute('data-orig-title', n.getAttribute('title'));
        n.removeAttribute('title');
      }
      if (n.hasAttribute('data-orig-title') && !parked.has(n)) {
        parked.add(n);
        titleWatch?.observe(n, { attributes: true, attributeFilter: ['title'] });
      }
    }
  }

  function restoreTitles() {
    titleWatch?.disconnect();
    for (const n of parked) {
      if (n.hasAttribute('data-orig-title')) {
        if (!n.hasAttribute('title')) n.setAttribute('title', n.getAttribute('data-orig-title'));
        n.removeAttribute('data-orig-title');
      }
    }
    parked.clear();
  }

  function hide() {
    clearTimeout(showTimer);
    showTimer = 0;
    restoreTitles();
    activeTarget = null;
    activeVia = '';
    tip.classList.remove('open');
    tip.setAttribute('aria-hidden', 'true');
  }

  function place(left, top) {
    const vw = document.documentElement.clientWidth || window.innerWidth;
    const vh = window.innerHeight;
    const rect = tip.getBoundingClientRect();
    const x = Math.min(Math.max(PAD, left), Math.max(PAD, vw - rect.width - PAD));
    const y = Math.min(Math.max(PAD, top), Math.max(PAD, vh - rect.height - PAD));
    tip.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
  }

  // Next to the mouse pointer, flipping to the other side when there is no room.
  function positionAtPointer(x, y) {
    const vw = document.documentElement.clientWidth || window.innerWidth;
    const vh = window.innerHeight;
    const rect = tip.getBoundingClientRect();
    let left = x + 16;
    let top = y + 18;
    if (left + rect.width + PAD > vw) left = x - rect.width - 16;
    if (top + rect.height + PAD > vh) top = y - rect.height - 16;
    place(left, top);
  }

  // Below the focused control, or above it when there is no room below.
  function positionAtElement(el) {
    const r = el.getBoundingClientRect();
    const vh = window.innerHeight;
    const rect = tip.getBoundingClientRect();
    let top = r.bottom + 8;
    if (top + rect.height + PAD > vh) top = r.top - rect.height - 8;
    place(r.left, top);
  }

  function renderTip(data) {
    tip.classList.remove('compact');
    titleEl.textContent = data.title || '';
    bodyEl.textContent = data.body || '';
    if (data.sound) {
      soundEl.textContent = `♪ ${data.sound}`;
      soundEl.hidden = false;
    } else {
      soundEl.hidden = true;
    }
    if (stutiEl) {
      if (data.stuti) {
        stutiEl.textContent = data.stuti;
        stutiEl.hidden = false;
      } else {
        stutiEl.hidden = true;
      }
    }
    if (metaEl) {
      metaEl.textContent = data.meta || '';
      metaEl.hidden = !data.meta;
    }
    if (palEl) {
      palEl.textContent = '';
      const cols = data.palette || [];
      palEl.hidden = cols.length === 0;
      for (const c of cols) {
        const sw = document.createElement('i');
        sw.style.background = c;
        palEl.appendChild(sw);
      }
      if (cols.length && data.paletteLabel) {
        const lab = document.createElement('span');
        lab.textContent = data.paletteLabel;
        palEl.appendChild(lab);
      }
    }
    const preview = resolvePreview(data.preview);
    if (preview && imgEl) {
      if (vpModCache) {
        const url = vpModCache.getPreviewDataUrl(preview[0], preview[1], { scale: 2 });
        imgEl.hidden = !url;
        if (url) imgEl.src = url;
      } else {
        imgEl.hidden = true;
        const expectedHost = activeTarget;
        loadVisualPreviewsMod().then((m) => {
          if (!m || activeTarget !== expectedHost || !tip.classList.contains('open')) return;
          const url = m.getPreviewDataUrl(preview[0], preview[1], { scale: 2 });
          if (url) { imgEl.src = url; imgEl.hidden = false; }
        });
      }
    } else if (imgEl) {
      imgEl.hidden = true;
    }
    tip.classList.add('open');
    tip.setAttribute('aria-hidden', 'false');
    // On short windows the image goes first, so the text always fits on screen.
    // The tip is capped at the window height, so clipped content shows up as scrollHeight, not as a taller box.
    const overflows = () => tip.scrollHeight > tip.clientHeight + 1 ||
      tip.getBoundingClientRect().height > window.innerHeight - PAD * 2;
    if (overflows()) tip.classList.add('compact');
    // Still too tall without the image: the Stuti whisper gives way before any explanation is cut off.
    if (stutiEl && !stutiEl.hidden && overflows()) stutiEl.hidden = true;
  }

  function activate(host, from, via) {
    if (host === activeTarget && via === activeVia) return false;
    hide();
    const data = resolveTip(host);
    if (!data) return false;
    activeTarget = host;
    activeVia = via;
    parkTitles(from || host);
    return data;
  }

  // ---- Mouse and pen ----
  document.addEventListener('pointerover', ev => {
    if (ev.pointerType === 'touch') return;
    const host = ev.target instanceof Element ? ev.target.closest(HOST_SEL) : null;
    if (host && host === activeTarget) return;
    if (!host) { if (activeVia === 'pointer') hide(); return; }
    const data = activate(host, ev.target, 'pointer');
    if (!data) return;
    lastX = ev.clientX;
    lastY = ev.clientY;
    showTimer = setTimeout(() => {
      if (activeTarget !== host) return;
      renderTip(data);
      positionAtPointer(lastX, lastY);
    }, 180);
  }, true);

  document.addEventListener('pointermove', ev => {
    if (activeVia !== 'pointer' || ev.pointerType === 'touch') return;
    lastX = ev.clientX;
    lastY = ev.clientY;
    if (tip.classList.contains('open')) positionAtPointer(lastX, lastY);
  }, { passive: true });

  document.addEventListener('pointerdown', () => {
    lastPointerDown = performance.now();
    hide();
  }, { passive: true, capture: true });
  document.documentElement.addEventListener('pointerleave', () => { if (activeVia === 'pointer') hide(); });

  // ---- Keyboard focus ----
  document.addEventListener('focusin', ev => {
    const el = ev.target;
    if (!(el instanceof Element)) return;
    // Only for keyboard navigation: a click into a text field is also :focus-visible, so a
    // recent pointer press rules the tip out.
    if (performance.now() - lastPointerDown < 600) return;
    let keyboard = true;
    try { keyboard = el.matches(':focus-visible'); } catch { /* older browsers: keep true */ }
    if (!keyboard) return;
    const host = el.closest(HOST_SEL);
    if (!host) { hide(); return; }
    const data = activate(host, el, 'focus');
    if (!data) return;
    renderTip(data);
    positionAtElement(host);
  });

  document.addEventListener('focusout', () => {
    if (activeVia === 'focus') hide();
  });

  // Arrow keys on a focused slider: keep the "Now" line in step with the value.
  document.addEventListener('input', ev => {
    if (!activeTarget || !tip.classList.contains('open')) return;
    if (ev.target !== activeTarget && !activeTarget.contains(ev.target)) return;
    const data = resolveTip(activeTarget);
    if (data && metaEl) {
      metaEl.textContent = data.meta || '';
      metaEl.hidden = !data.meta;
    }
  });

  document.addEventListener('scroll', hide, { passive: true, capture: true });
  window.addEventListener('blur', hide);
  window.addEventListener('resize', hide);
  window.addEventListener('keydown', ev => {
    if (ev.key === 'Escape') { hide(); return; }
    // Typing in a text field: get out of the way of what you are writing.
    const t = ev.target;
    if (activeVia === 'focus' && t instanceof Element && t.matches('textarea, input[type="text"], input[type="password"], input:not([type])') && ev.key !== 'Tab' && ev.key !== 'Shift') hide();
  });

  return { hide };
}
