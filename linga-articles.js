// Yantra Nalicht · Reverent Trilingual (NL / EN / Sanskrit) Exhibition Articles & Live Dual-Wing Sanctuary Triptych
// Dedicated with deep gratitude to Sadhguru and to Dhyanalinga & Linga Bhairavi as living beings.

let sanskritFontsInjected = false;
function ensureSanskritFonts() {
  if (sanskritFontsInjected || typeof document === 'undefined') return;
  sanskritFontsInjected = true;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = 'https://fonts.googleapis.com/css2?family=Noto+Serif+Devanagari:wght@400;600&family=Tiro+Devanagari+Sanskrit:ital@0;1&display=swap';
  document.head.appendChild(link);
}

export const LINGA_ARTICLES = {
  dhyanalinga: {
    id: 'dhyanalinga',
    theme: 'dhyana',
    worldId: 'dhyanalinga',
    nadaPreset: 'sacred-bowls',
    sanskritInvocation: 'ॐ नमः शिवाय · श्रीध्यानलिङ्गाय नमः',
    sanskritSeal: 'ॐ',
    chakraDots: 7,
    hero: {
      src: 'assets/dhyanalinga-portrait.webp',
      alt: {
        nl: 'Dhyanalinga van zwart graniet met zeven koperen ringen, bloemenslingers en olielampen onder de bakstenen koepel',
        en: 'Black granite Dhyanalinga with seven copper rings, flower garlands, and glowing oil lamps beneath the brick dome',
        sa: 'सप्तताम्रवलयैः पुष्पमालाभिः दीपज्योतिषा च अलङ्कृतं कृष्णशिलामयं ध्यानलिङ्गम्',
      },
      caption: {
        nl: 'Dhyanalinga in stilte: 4,2 meter zwart graniet, omringd door zeven koperen ringen en de zevenmaal opgerolde Avudaiyar.',
        en: 'Dhyanalinga in stillness: 13 feet 9 inches of black granite, encircled by seven copper rings and the seven-coiled Avudaiyar.',
        sa: 'निश्चलध्याने स्थितं कृष्णशिलामयं ध्यानलिङ्गम्, सप्तताम्रवलयैः सप्तकुण्डलिनीपीठेन च परिवृतम्।',
      },
      credit: {
        nl: 'Heiligdomportret · Isha Yoga Center, Velliangiri',
        en: 'Sanctum portrait · Isha Yoga Center, Velliangiri',
        sa: 'गर्भगृहदर्शनम् · ईशयोगकेन्द्रम्, वेल्लियाङ्गिरिः',
      },
    },
    meta: {
      nl: {
        eyebrow: 'Tentoonstelling · Gewijde Ruimte',
        title: 'Dhyanalinga',
        subtitle: 'De Levende Stilte van Zeven Chakra\'s en de Reis van een Guru Over Drie Levens',
        dedication: 'Met diepe eerbied opgedragen aan Sadhguru en aan de levende aanwezigheid aan de voet van het Velliangiri-gebergte.',
        pillLabel: 'Verhaal & Sadhana · Dhyanalinga',
        viewGeomBtn: 'Bekijk 3D Dhyanalinga Geometrie',
        soundBtn: 'Ontwaak Tempelklank',
        sadhanaHeading: 'Sadhana en Processen om je Open te Stellen voor Dhyanalinga',
        sadhanaIntro: 'Dhyanalinga vraagt niet om geloof, rituelen of een bepaalde religie. Een zachte, onbevangen bereidheid is al genoeg. De volgende authentieke processen helpen lichaam, geest en energie om steeds ontvankelijker te worden voor deze stille genade.',
        closingQuote: 'Je hoeft niets te vragen en niets te geloven. Alleen maar stil zitten, met een open hart, is genoeg om door deze aanwezigheid te worden aangeraakt.',
      },
      en: {
        eyebrow: 'Exhibition · Consecrated Space',
        title: 'Dhyanalinga',
        subtitle: 'The Living Stillness of Seven Chakras and a Guru\'s Journey Across Three Lifetimes',
        dedication: 'Offered in deep reverence to Sadhguru and to the living meditative presence at the foothills of the Velliangiri Mountains.',
        pillLabel: 'Story & Sadhana · Dhyanalinga',
        viewGeomBtn: 'View 3D Dhyanalinga Geometry',
        soundBtn: 'Awaken Temple Resonance',
        sadhanaHeading: 'Sadhana and Processes to Receive Dhyanalinga\'s Grace',
        sadhanaIntro: 'Dhyanalinga asks for no belief, no ritual, and no particular religion. A gentle, unguarded willingness is already enough. The authentic processes below help align body, mind, and energy so you can open more deeply to this living stillness.',
        closingQuote: 'You need not ask for anything, nor believe in anything. Simply sitting quietly, with an open heart, is enough to be touched by this presence.',
      },
      sa: {
        eyebrow: 'प्रदर्शनी · प्रतिष्ठितं ध्यानमन्दिरम्',
        title: 'ध्यानलिङ्गम्',
        subtitle: 'सप्तचक्राणां जीवन्तं मौनं जन्मत्रयव्यापिनी गुरुयात्रा च',
        dedication: 'परमश्रद्धया सद्गुरवे वेल्लियाङ्गिरिपादस्थितजीवन्तध्यानलिङ्गाय च समर्पितम्।',
        pillLabel: 'कथा साधना च · ध्यानलिङ्गम्',
        viewGeomBtn: 'त्रिविमं ध्यानलिङ्गदर्शनम्',
        soundBtn: 'नादस्पन्दनं जाग्रत्कुरु',
        sadhanaHeading: 'ध्यानलिङ्गकृपाप्राप्तये साधनाविधयः',
        sadhanaIntro: 'ध्यानलिङ्गं न कञ्चिद् विश्वासं न वा कर्मकाण्डम् अपेक्षते। केवलं कोमलं मुक्तं हृदयं पर्याप्तम्। अधोलिखिताः प्रामाणिकसाधनाविधयः शरीरमनःप्राणानां ग्रहणशीलतां वर्धयन्ति।',
        closingQuote: 'न किञ्चित् प्रार्थनीयम्, न किञ्चित् श्रद्धेयम्। मुक्तहृदयेन क्षणमात्रं मौनेन उपवेशनमेव अस्याः जीवन्तकृपायाः स्पर्शाय पर्याप्तम्॥',
      },
    },
    sections: [
      {
        watermark: 'गुरुयात्रा',
        heading: {
          nl: 'I. De Reis van een Guru Over Drie Levens',
          en: 'I. A Guru\'s Journey Across Three Lifetimes',
          sa: '॥ १. जन्मत्रयव्यापिनी गुरुयात्रा ॥',
        },
        paragraphs: {
          nl: [
            'Sommige bouwwerken op aarde worden gemaakt van steen en mortel. Dhyanalinga is geboren uit iets veel zeldzamers: een belofte van een leerling aan zijn Guru, gedragen over drie mensenlevens heen, uit zuivere compassie voor ieder zoekend mens.',
            'Eeuwenlang droegen yogi\'s de droom om een levende energetische vorm te wijden waarin alle zeven chakra\'s tegelijk op hun hoogste intensiteit aanwezig zijn. Die opdracht werd door Sri Palani Swami toevertrouwd aan Sadhguru. Het was geen persoonlijk doel en geen monument voor een traditie, maar een open deur naar innerlijke bevrijding die nog duizenden jaren kan blijven ademen, lang nadat de meester zelf zijn lichaam heeft verlaten.',
            'Tussen 1996 en 1999 wijdde Sadhguru zich aan een intensief proces van prana pratishtha: het rechtstreeks verankeren van levensenergie in het graniet door middel van yogische wetenschap, geluid en totale overgave van zijn eigen vitale kracht. Op 24 juni 1999, diep in de nacht, werd de wijding voltooid. De fysieke tol voor het lichaam van de Guru was enorm, omdat een levende ruimte van deze omvang niet met de handen wordt gebouwd, maar met het eigen leven wordt geschonken. Wie even stilstaat bij dat offer, voelt vanzelf hoe het hart zachter wordt en een stille dankbaarheid opwelt.',
          ],
          en: [
            'Some sanctuaries on earth are built of stone and mortar. Dhyanalinga was born from something far rarer: a vow carried by a disciple for his Guru across three lifetimes, offered out of pure compassion for every human being who longs for stillness.',
            'For centuries, yogis dreamed of consecrating a living energy form in which all seven chakras are locked simultaneously at their highest intensity. That sacred mission was entrusted to Sadhguru by his Guru, Sri Palani Swami. It was never meant as a monument to a single tradition, but as a living doorway to inner liberation that could remain vibrant for thousands of years, long after the Master himself had departed.',
            'Over three and a half years culminating past midnight on June 24, 1999, Sadhguru undertook an extraordinarily intense prana pratishtha, infusing life energy directly into black granite through yogic science and an unstinting offering of his own vital force. The physical toll on the Guru\'s body was immense, for a living vessel of this magnitude is not sculpted by tools alone; it is birthed from life itself. When we pause to feel what such an offering takes, the intellect falls quiet and a natural tenderness opens in the chest.',
          ],
          sa: [
            'पृथिव्यां बहूनि मन्दिराणि शिलाभिः सुधया च निर्मीयन्ते। किन्तु ध्यानलिङ्गं तस्मात् अत्यन्तं दुर्लभतरात् सङ्कल्पात् जातम्: निखिलमानवजातेः करुणया प्रेरितः शिष्यस्य गुरवे दत्तः जन्मत्रयव्यापी प्रणः एषः।',
            'युगेभ्यः योगिनः एकस्य जीवन्तस्य ऊर्जास्वरूपस्य प्रतिष्ठां स्वप्ने अपश्यन्, यत्र सप्त अपि चक्राणि युगपत् परमायां तीव्रतायां स्थितानि स्युः। तद् दिव्यं कार्यं श्रीपलनिस्वामिना सद्गुरवे समर्पितम्। न एतत् कस्यचिद् एकस्य सम्प्रदायस्य स्मारकम्, अपितु सहस्राब्दान् यावत् जीवन्तं मुक्तिद्वारम्।',
            'सार्धत्रिवर्षपर्यन्तं घोरया प्राणप्रतिष्ठया योगविज्ञानेन स्वप्राणशक्तिसमर्पणेन च १९९९ तमे वर्षे जूनमासस्य चतुर्विंशतिदिनाङ्के मध्यरात्रौ सद्गुरुणा एतद् ध्यानलिङ्गं प्रतिष्ठितम्। एतादृशस्य जीवन्तक्षेत्रस्य निर्माणं न केवलं हस्तकौशलेन भवति, अपितु गुरोः स्वजीवनदानेन एव सिध्यति। एतं त्यागं स्मरतः साधकस्य हृदयं स्वयमेव द्रवति, निश्चला कृतज्ञता करुणा च उदेति।',
          ],
        },
        photo: {
          src: 'assets/linga-articles/dhyana-dome.webp',
          alt: {
            nl: 'De 23 meter hoge bakstenen koepel van Dhyanalinga zonder pilaren, bekroond met een gouden kalasha aan de voet van het Velliangiri-gebergte',
            en: 'The 76-foot pillarless terracotta brick dome of Dhyanalinga crowned with a golden kalasha at the Velliangiri foothills',
            sa: 'स्तम्भविहीनं सुवर्णकलशयुक्तम् इष्टिकामयं ध्यानलिङ्गगुम्बदम्',
          },
          caption: {
            nl: 'De bakstenen koepel van 23 meter hoog, gebouwd uit 250.000 bakstenen zonder staal, cement of pilaren. De koepel houdt de stilte als een zachte schaal vast.',
            en: 'The 76-foot pillarless dome, constructed from 250,000 bricks without steel, cement, or pillars, cradling the silence like a gentle acoustic shell.',
            sa: 'सार्धद्विलक्ष-इष्टिकाभिः स्तम्भविहीनं निर्मितं ध्यानलिङ्गगुम्बदम्, यत् निश्चलं मौनं पात्रवत् धारयति।',
          },
          credit: {
            nl: 'Foto: Balajijagadesh · Wikimedia Commons (CC BY-SA 3.0)',
            en: 'Photo: Balajijagadesh · Wikimedia Commons (CC BY-SA 3.0)',
            sa: 'छायाचित्रम्: Balajijagadesh · Wikimedia Commons (CC BY-SA 3.0)',
          },
        },
      },
      {
        watermark: 'सप्तचक्रम्',
        heading: {
          nl: 'II. Een Levend Wezen van Zwart Graniet en Zeven Chakra\'s',
          en: 'II. A Living Being of Black Granite and Seven Chakras',
          sa: '॥ २. कृष्णशिलामयं सप्तचक्रं जीवन्ततत्त्वम् ॥',
        },
        paragraphs: {
          nl: [
            'Wie Dhyanalinga betreedt, staat niet voor een standbeeld en niet voor een symbool. Dhyanalinga is een levend, ademend energetisch wezen. De vorm zelf is een 4,2 meter hoge ellipsoide van met olie verzorgd zwart graniet (Krishna Shila), de hoogste op kwik gebaseerde levende linga ter wereld. In de kern rust een koperen Lingadhanda met gestold kwik (rasamani), dat de subtiele vibratie vasthoudt en onafgebroken uitstraalt.',
            'Rond de schacht liggen zeven koperen ringen die de zeven energiecentra stabiliseren: Muladhara, Swadhisthana, Manipuraka, Anahata, Vishuddhi, Ajna en Sahasrara. Onder de linga windt de witte granieten Avudaiyar zich als een zevenmaal opgerolde slang (Sarpa Sutra) in het stille spiegelwater van de Jalaseema. Alle zeven dimensies van het menselijk bewustzijn rusten hier in volmaakte balans. Daarom zeggen mensen die hier zitten dat het voelt alsof je in de nabijheid bent van een volledig gerealiseerde yogi in diepe dhyana: onbeweeglijk, kristalhelder en toch warm en omhullend.',
            'In de nieuwe driedimensionale geometrie van Yantra Nalicht wordt juist deze heilige architectuur zichtbaar gemaakt: de zwarte granieten ellipsoide met de zeven koperen chakra-ringen, het zevenvoudige kundalini-voetstuk, het spiegelende water en de achtentwintig ribben van de terracotta koepel daarboven.',
          ],
          en: [
            'When you step inside the dome, you are not standing before a sculpture or a symbol. Dhyanalinga is a living, breathing energetic being. Its physical form is a 13-foot 9-inch ellipsoid of oiled black granite (Krishna Shila), the largest mercury-based live linga in the world. Within its core rests a copper Lingadhanda holding solidified mercury (rasamani), anchoring and radiating a continuous field of meditative energy.',
            'Seven copper rings encircle the shaft, stabilizing all seven chakras at once: Muladhara, Swadhisthana, Manipuraka, Anahata, Vishuddhi, Ajna, and Sahasrara. At its base, a white-granite seven-coiled Avudaiyar (Sarpa Sutra) rests in the tranquil mirror waters of the Jalaseema. Because every dimension of human consciousness is held here in effortless completeness, sitting in Dhyanalinga\'s sphere feels like sitting beside a realized Master immersed in deep meditation: utterly still, crystalline, and quietly embracing.',
            'The rebuilt three-dimensional geometry exhibited in Yantra Nalicht honors this exact sacred architecture: the black granite ellipsoid, the seven chakra rings, the seven-coiled serpent base, the Jalaseema water mirror, and the twenty-eight structural ribs of the pillarless dome rising overhead.',
          ],
          sa: [
            'ध्यानलिङ्गगुम्बदं प्रविशन् साधकः न कस्याश्चित् मूर्तेः पुरतः तिष्ठति, अपितु एकस्य जीवन्तस्य श्वसतः ऊर्जापुरुषस्य सान्निध्ये उपविशति। कृष्णशिलया निर्मितं एतत् अण्डाकारं लिङ्गं विश्वस्य बृहत्तमं रसमणि-आधारितं जीवन्तलिङ्गम् अस्ति। अस्य अन्तर्भागे ताम्रमये लिङ्गदण्डे घनीभूतः पारदः (रसमणिः) निरन्तरं ध्यानस्पन्दनं विकिरति।',
            'अस्य स्तम्भं परितः स्थितानि सप्त ताम्रवलयानि मूलाधार-स्वाधिष्ठान-मणिपूरक-अनाहत-विशुद्धि-आज्ञा-सहस्रार-नामानि सप्त चक्राणि स्थिरीकुर्वन्ति। अधस्तात् श्वेतशिलामयम् आवुडैयार्-पीठं सप्तवारं वेष्टितसर्पसूत्ररूपेण शान्तजलसीमायां प्रतिबिम्बितं भवति। अत्र उपविशतः जनस्य अनुभवः गभीरध्याने लीनस्य सिद्धयोगिनः सान्निध्यसदृशः भवति: निश्चलः, निर्मलः, परमशान्तश्च।',
            'यन्त्रनालिक्त-प्रदर्शन्याः त्रिविमज्यामितौ इयमेव पावना वास्तुकला प्रकाशते: कृष्णशिलालिङ्गं, सप्तचक्रवलयानि, सप्तकुण्डलिनीपीठं, जलसीमादर्पणम्, अष्टाविंशतिरेखायुक्तं गुम्बदं च।',
          ],
        },
        photo: {
          src: 'assets/linga-articles/dhyana-sthambha.webp',
          alt: {
            nl: 'De Sarva Dharma Sthambha bij de ingang van Dhyanalinga met symbolen uit vele spirituele tradities van de wereld',
            en: 'The Sarva Dharma Sthambha at the threshold of Dhyanalinga carved with symbols of the world\'s spiritual traditions',
            sa: 'सर्वधर्माणां प्रतीकैः उत्कीर्णः ध्यानलिङ्गद्वारस्थितः सर्वधर्मस्तम्भः',
          },
          caption: {
            nl: 'De Sarva Dharma Sthambha bij de ingang draagt symbolen van alle grote wegen van de mensheid, als stil welkom voorbij ieder onderscheid.',
            en: 'The Sarva Dharma Sthambha standing at the threshold bears emblems of humanity\'s many spiritual paths, welcoming every seeker beyond division.',
            sa: 'प्रवेशद्वारे स्थितः सर्वधर्मस्तम्भः विश्वस्य सर्वेषां मार्गप्रतीकानां मेलनेन सर्वान् साधकान् अभेदेन स्वागतं करोति।',
          },
          credit: {
            nl: 'Foto: Balajijagadesh · Wikimedia Commons (CC BY-SA 3.0)',
            en: 'Photo: Balajijagadesh · Wikimedia Commons (CC BY-SA 3.0)',
            sa: 'छायाचित्रम्: Balajijagadesh · Wikimedia Commons (CC BY-SA 3.0)',
          },
        },
      },
      {
        watermark: 'करुणा',
        heading: {
          nl: 'III. Voorbij Geloof, Open Voor Ieder Hart',
          en: 'III. Beyond Belief, Open to Every Heart',
          sa: '॥ ३. मतभेदात् परं सर्वहृदयमुक्तम् ॥',
        },
        paragraphs: {
          nl: [
            'Nog voor je de koepel binnengaat, passeer je de Sarva Dharma Sthambha: een slanke witte granieten zuil waarop symbolen uit alle grote spirituele stromingen van de aarde in steen zijn gehouwen. Hindoeisme, islam, christendom, boeddhisme, sikhisme, jainisme, taoisme, jodendom, zoroastrisme en shinto staan er broederlijk naast elkaar. Het is een krachtig en ontroerend gebaar: niemand wordt buitengesloten, en niemand hoeft iets op te geven om hier thuis te mogen komen.',
            'Binnen de koepel heerst een diepe, natuurlijke stilte. Er zijn geen priesters die namens jou bidden, geen rituelen die je moet kennen en geen woorden die je hoeft te herhalen. Zelfs iemand die nog nooit heeft gemediteerd, merkt vaak binnen enkele minuten hoe het voortdurende geruis van gedachten, zorgen en verdedigingsmuren vanzelf verzacht. Volgens Sadhguru raakt het energieveld van Dhyanalinga de diepste etherische laag van de mens (vigyanamaya kosha) en legt het daar een stil zaadje van bevrijding dat in zijn eigen tijd tot bloei komt.',
            'Die aanraking maakt een mens niet afstandelijk, maar juist diep verbonden. Wanneer de onrust in ons gaat liggen, blijkt wat er altijd onder lag: een rustige, ruimhartige compassie voor onszelf en voor al het leven om ons heen.',
          ],
          en: [
            'Before stepping into the dome, every visitor passes the Sarva Dharma Sthambha, a slender pillar of white granite carved with symbols from humanity\'s great spiritual traditions: Hinduism, Islam, Christianity, Buddhism, Sikhism, Jainism, Taoism, Judaism, Zoroastrianism, and Shinto. Its message is quiet and unmistakable: no one is turned away, and no one needs to abandon who they are to feel at home here.',
            'Inside the dome, a deep and effortless silence greets you. There are no priests interceding on your behalf, no rituals to memorize, and no words to recite. Even someone who has never meditated often feels the relentless noise of thought, worry, and inner armor begin to soften within minutes. Sadhguru shares that Dhyanalinga\'s energy touches the etheric body (vigyanamaya kosha), planting a gentle seed of liberation that quietly matures over time.',
            'Such stillness never separates a person from the world; it restores belonging. When inner restlessness subsides, what remains beneath it is an unforced, spacious compassion for oneself and for all living beings.',
          ],
          sa: [
            'गुम्बदप्रवेशात् पूर्वं सर्वधर्मस्तम्भः दृश्यते, यत्र विश्वस्य सर्वेषां मुख्यधर्माणां प्रतीकानि एकस्मिन् श्वेतस्तम्भे उत्कीर्णानि सन्ति। तस्य मौनसन्देशः स्पष्टः: अत्र न कश्चिद् अपि बहिष्कृतः, प्रत्येकं जीवः अत्र स्वगृहम् इव विश्रामं लभते।',
            'अन्तः सहजं गभीरं च मौनं विराजते। न अत्र अर्चकः, न जपः, न वा नियमबन्धनम्। यः कदापि ध्यानं न कृतवान्, सोऽपि अत्र क्षणमात्रं स्थित्वा मनसः कोलाहलं चिन्तां च शनैः विलीनां अनुभवति। सद्गुरुः वदति यद् ध्यानलिङ्गस्य ऊर्जा मानवस्य विज्ञानमयकोशं स्पृशति, तत्र च मुक्तेः सूक्ष्मं बीजं वपति।',
            'एषा निश्चलता मनुष्यं संसारात् न पृथक्करोति, अपितु समग्रजीवनेन सह गभीरम् एकत्वं जनयति। यदा आन्तरिकः क्षोभः शाम्यति, तदा स्वस्य सर्वभूतानां च कृते निर्मला विशालकरुणा स्वयमेव प्रस्फुटति।',
          ],
        },
        photo: {
          src: 'assets/linga-articles/dhyana-nandi.webp',
          alt: {
            nl: 'Het grote zwarte beeld van Nandi, zittend in eeuwige stilte en ontvankelijkheid voor de ingang van Dhyanalinga',
            en: 'The monumental black Nandi seated in eternal stillness and receptivity facing the entrance of Dhyanalinga',
            sa: 'ध्यानलिङ्गसम्मुखे शाश्वतप्रतीक्षायां ध्यानमग्नः कृष्णनन्दी',
          },
          caption: {
            nl: 'Nandi, zittend voor het heiligdom aan de voet van het Velliangiri-gebergte: het levende symbool van aandacht zonder verwachting, de puurste vorm van ontvankelijkheid.',
            en: 'Nandi seated before the sanctuary beneath the palms of the Velliangiri foothills: the living embodiment of quiet waiting without expectation, the purest state of receptivity.',
            sa: 'वेल्लियाङ्गिरिपादपार्श्वे ध्यानलिङ्गसम्मुखे उपविष्टः नन्दी: निष्कामप्रतीक्षायाः शुद्धग्रहणशीलतायाश्च जीवन्तं प्रतीकम्।',
          },
          credit: {
            nl: 'Foto: Balajijagadesh · Wikimedia Commons (CC BY-SA 3.0)',
            en: 'Photo: Balajijagadesh · Wikimedia Commons (CC BY-SA 3.0)',
            sa: 'छायाचित्रम्: Balajijagadesh · Wikimedia Commons (CC BY-SA 3.0)',
          },
        },
      },
      {
        watermark: 'नन्दीभावः',
        heading: {
          nl: 'IV. De Houding van Nandi: Zacht, Waakzaam en Ontvankelijk',
          en: 'IV. The Posture of Nandi: Soft, Alert, and Receptive',
          sa: '॥ ४. नन्दीभावः: जागृता शान्ता च ग्रहणशीलता ॥',
        },
        paragraphs: {
          nl: [
            'Voor de ingang van Dhyanalinga rust Nandi: een indrukwekkende stier, met zijn blik volledig gericht op het heiligdom. In de yogische traditie staat Nandi voor eeuwig wachten. Niet het ongeduldige wachten op een beloning of een resultaat, maar de heldere, wakkere rust van iemand die volledig aanwezig is.',
            'Precies die houding opent de deur naar de invloed van Dhyanalinga, zowel wanneer je fysiek in de koepel zit als wanneer je vanuit huis je ogen sluit. Zet niets kracht bij. Laat de schouders zakken, adem rustig uit en gun jezelf het recht om een moment lang niets te hoeven bewijzen. In die zachte openheid kan de stille kracht van de Guru en de Linga haar werk doen, subtiel, liefdevol en buiten het bereik van het denken.',
          ],
          en: [
            'Facing the entrance of Dhyanalinga rests Nandi, gazing steadily toward the sanctum. In the yogic tradition, Nandi embodies eternal waiting. Not the impatient waiting for a reward or a dramatic experience, but the luminous, alert quietude of simply being completely present.',
            'That very quality is the key to opening yourself to Dhyanalinga, whether you sit inside the brick dome in Coimbatore or close your eyes quietly at home. Force nothing. Let the shoulders soften, let the breath lengthen, and allow yourself a few minutes where nothing needs to be proven or fixed. In that unguarded openness, the quiet grace of the Guru and the Linga works gently, beyond the reach of the restless mind.',
          ],
          sa: [
            'ध्यानलिङ्गद्वारस्य पुरतः नन्दी निश्चलदृष्ट्या उपविशति। योगपरम्परायां नन्दी शाश्वतप्रतीक्षायाः स्वरूपम् अस्ति। न सा फलाकाङ्क्षापूर्णा आतुरता, अपितु पूर्णजागरणेन सह वर्तमाने क्षणमात्रे स्थितस्य निर्मला शान्तिः।',
            'अयमेव भावः ध्यानलिङ्गस्य अनुग्रहं प्रति द्वारम् उद्घाटयति, कोयम्बत्तूर-गुम्बदे स्थितस्य वा स्वगृहे नेत्रे निमील्य ध्यानं कुर्वतः साधकस्य वा। न किञ्चित् बलात् करणीयम्। श्वसनं मन्दं कृत्वा अहङ्कारभारं त्यक्त्वा केवलं मुक्तभावेन उपविशेत्। तस्मिन् निर्मले अवकाशे गुरोः लिङ्गस्य च सूक्ष्मा करुणा मनसः सीमाम् अतीत्य स्वकार्यं करोति॥',
          ],
        },
      },
    ],
    sadhanas: [
      {
        title: {
          nl: 'Zitten in de Sfeer van Dhyanalinga (Bezoek aan de Koepel)',
          en: 'Sitting in the Sphere of Dhyanalinga (Visiting the Dome)',
          sa: 'ध्यानलिङ्गसान्निध्ये मौनोपवेशनम्',
        },
        tag: { nl: 'In het heiligdom · Dagelijks', en: 'At the sanctum · Daily', sa: 'प्रतिदिनम् · गर्भगृहे' },
        desc: {
          nl: 'Het eenvoudigste en meest directe proces: vijftien minuten in volledige stilte zitten onder de koepel van het Isha Yoga Center in Coimbatore (dagelijks open van 6:00 tot 20:00). Geen ritueel of voorkennis nodig; alleen rustig aanwezig zijn.',
          en: 'The simplest and most direct process: sitting in quiet stillness for fifteen minutes beneath the dome at the Isha Yoga Center in Coimbatore (open daily 6:00 AM to 8:00 PM). No ritual or prior experience is needed; simply sit and be receptive.',
          sa: 'कोयम्बत्तूरस्थे ईशयोगकेन्द्रे प्रतिदिनं ध्यानलिङ्गगुम्बदे पञ्चदशनिमेषपर्यन्तं मौनेन उपवेशनम्। न किञ्चित् कर्मकाण्डम् आवश्यकम्; केवलं ग्रहणशीलता पर्याप्तम्।',
        },
        url: 'https://isha.sadhguru.org/en/center/consecrated-spaces/dhyanalinga',
        linkLabel: { nl: 'Bezoekinformatie & Dhyanalinga Pagina', en: 'Visit Information & Dhyanalinga Page', sa: 'ध्यानलिङ्गदर्शनविवरणम्' },
      },
      {
        title: {
          nl: 'Nada Aradhana (Het Klankoffer)',
          en: 'Nada Aradhana (The Offering of Sound)',
          sa: 'नादाराधना (नादसमर्पणम्)',
        },
        tag: { nl: '11:45 & 17:45 IST · Live Klank', en: '11:45 AM & 5:45 PM IST · Live Sound', sa: 'प्रतिदिनं द्विवारम् · नादयोगः' },
        desc: {
          nl: 'Tweemaal per dag klinkt er in de koepel live gewijde muziek van stemmen en traditionele instrumenten. Sadhguru legt uit dat deze klank de dichte energetische muur van Dhyanalinga zachtjes opent, zodat bezoekers moeiteloos dieper in meditatie zakken.',
          en: 'Twice daily inside the dome, live vocal and traditional instrumental music is offered. Sadhguru describes Nada Aradhana as gently cracking the dense wall of energy, helping visitors melt effortlessly into deep meditative receptivity.',
          sa: 'प्रतिदिनं द्विवारं ध्यानलिङ्गगुम्बदे गानवाद्यैः नादाराधना क्रियते। सद्गुरुकथनानुसारम् एषः नादः ऊर्जाप्राचीरं मृदुतया उद्घाट्य साधकान् सहजेन गभीरध्याने नयति।',
        },
        url: 'https://isha.sadhguru.org/en/wisdom/article/nada-aradhana-cracking-the-wall-of-energy',
        linkLabel: { nl: 'Lees over Nada Aradhana', en: 'Read about Nada Aradhana', sa: 'नादाराधनाविषये पठतु' },
      },
      {
        title: {
          nl: 'Dhyanalinga\'s Genade Ontvangen vanuit Huis',
          en: 'Accessing Dhyanalinga\'s Grace from Home',
          sa: 'स्वगृहात् ध्यानलिङ्गकृपाग्रहणम्',
        },
        tag: { nl: 'Wereldwijd · Op afstand', en: 'Worldwide · From home', sa: 'विश्वव्यापी · गृहसाधना' },
        desc: {
          nl: 'Fysieke afstand vormt geen grens voor gewijde energie. Sadhguru deelt hoe je thuis via stilte, aandacht en Sadhguru Presence Time (dagelijks om 18:20 uur) een levende afstemming met Dhyanalinga kunt ervaren.',
          en: 'Physical distance is no barrier to consecrated energy. Sadhguru explains how stillness, conscious receptivity, and daily Sadhguru Presence Time (6:20 PM local time) allow seekers anywhere on earth to tune into Dhyanalinga\'s grace.',
          sa: 'भौतिकं दूरत्वं प्रतिष्ठित-ऊर्जायाः न बाधकम्। मौनेन जागरूकतया सायं ६:२० वादने सद्गुरुसान्निध्यसमयेन च यत्र कुत्रापि स्थितः साधकः ध्यानलिङ्गकृपाम् अनुभवितुं शक्नोति।',
        },
        url: 'https://isha.sadhguru.org/en/wisdom/video/access-grace-dhyanalinga-from-home',
        linkLabel: { nl: 'Bekijk Sadhguru\'s Uitleg', en: 'Watch Sadhguru\'s Guidance', sa: 'सद्गुरुमार्गदर्शनं पश्यतु' },
      },
      {
        title: {
          nl: 'Isha Kriya (Gratis Geleide Meditatie)',
          en: 'Isha Kriya (Free Guided Meditation)',
          sa: 'ईशक्रिया (निःशुल्का ध्यानसाधना)',
        },
        tag: { nl: '12 minuten per dag · Gratis', en: '12 minutes daily · Free', sa: 'द्वादशनिमेषाः · प्रतिदिनम्' },
        desc: {
          nl: 'Een toegankelijke, kosteloze dagelijkse meditatie met adem, gedachte en gewaarzijn, aangeboden door Sadhguru. Regelmatige beoefening brengt helderheid, kalmte en ruimte tussen jezelf en je gedachten, waardoor je steeds ontvankelijker wordt voor Dhyanalinga.',
          en: 'A simple, free daily guided meditation using breath, thought, and awareness offered by Sadhguru. Practiced regularly, it brings clarity, calm, and gentle spaciousness between you and your thoughts, deepening your receptivity to Dhyanalinga.',
          sa: 'सद्गुरुणा प्रदत्ता सरला निःशुल्का द्वादशनिमेषध्यानपद्धतिः। श्वासविचारजागरूकताभ्यासेन मनसः स्पष्टता शान्तिः ध्यानलिङ्गं प्रति ग्रहणशीलता च वर्धते।',
        },
        url: 'https://isha.sadhguru.org/en/wisdom/video/isha-kriya-guided-meditation',
        linkLabel: { nl: 'Start Isha Kriya Meditatie', en: 'Begin Isha Kriya Meditation', sa: 'ईशक्रियाम् आरभताम्' },
      },
      {
        title: {
          nl: 'Inner Engineering & Shambhavi Mahamudra Kriya',
          en: 'Inner Engineering & Shambhavi Mahamudra Kriya',
          sa: 'इनर् इञ्जिनियरिङ्ग् · शाम्भवी महामुद्रा क्रिया',
        },
        tag: { nl: 'Online & Live · Yogische Basis', en: 'Online & In-Person · Foundational', sa: 'आधारभूतयोगदीक्षा' },
        desc: {
          nl: 'Het kernprogramma waarin je stap voor stap wordt ingewijd in Shambhavi Mahamudra Kriya, een eeuwenoude 21-minuten adem- en energiepraktijk die lichaam, geest, emotie en levensenergie op een lijn brengt.',
          en: 'The foundational program offering initiation into Shambhavi Mahamudra Kriya, an ancient 21-minute yogic process that harmonizes body, mind, emotion, and vital energy so consecrated spaces can work even more deeply within you.',
          sa: 'प्राचीनया एकविंशतिनिमेष-शाम्भवी-महामुद्रा-क्रियया शरीरं मनः भावनां प्राणं च समरसं कुर्वन् आधारभूतः योगक्रमः।',
        },
        url: 'https://isha.sadhguru.org/inner-engineering',
        linkLabel: { nl: 'Ontdek Inner Engineering', en: 'Explore Inner Engineering', sa: 'शाम्भवीदीक्षाविवरणम्' },
      },
      {
        title: {
          nl: 'Sadhguru App (Sadhguru Presence & Dagelijkse Sadhana)',
          en: 'Sadhguru App (Presence Time & Daily Sadhana)',
          sa: 'सद्गुरु-अनुप्रयोगः (दैनिकसाधना)',
        },
        tag: { nl: 'Gratis App · Dagelijkse begeleiding', en: 'Free App · Daily guidance', sa: 'निःशुल्कं मार्गदर्शनम्' },
        desc: {
          nl: 'Ontvang dagelijks begeleide meditaties, de 18:20 Presence Time klank, chants en zachte herinneringen om midden in het dagelijks leven verbonden te blijven met stilte en genade.',
          en: 'Access guided meditations, the daily 6:20 PM Presence Time chant, consecrated music, and gentle reminders to stay connected to stillness and grace amidst everyday life.',
          sa: 'दैनिकध्यानम्, सायं ६:२० सद्गुरुसान्निध्यनादः, मन्त्राः मार्गदर्शनं च अत्र सुलभतया प्राप्यन्ते।',
        },
        url: 'https://isha.sadhguru.org/app',
        linkLabel: { nl: 'Open de Sadhguru App Pagina', en: 'Open the Sadhguru App Page', sa: 'सद्गुरु-अनुप्रयोगं पश्यतु' },
      },
    ],
  },

  'linga-bhairavi': {
    id: 'linga-bhairavi',
    theme: 'bhairavi',
    worldId: 'linga-bhairavi',
    nadaPreset: 'bhairavi-stuti',
    sanskritInvocation: 'ॐ श्रीं लिङ्गभैरव्यै नमः · जय भैरवि देवि',
    sanskritSeal: 'श्रीं',
    chakraDots: 4,
    hero: {
      src: 'assets/linga-bhairavi-portrait.webp',
      alt: {
        nl: 'Linga Bhairavi Devi bedekt met vermiljoen kumkum, drie gouden ogen, gouden neusring, bloemenslingers, olielampen en de Bhairavi Yantra erboven',
        en: 'Vermilion kumkum Linga Bhairavi Devi with three golden eyes, golden nose ring, flower garlands, brass lamps, and the consecrated Bhairavi Yantra above',
        sa: 'सिन्दूरकुङ्कुमशोभिता त्रिनेत्रा सुवर्णनासाभरणपुष्पमालादीपयुक्ता लिङ्गभैरवी देवी',
      },
      caption: {
        nl: 'Linga Bhairavi Devi in diep vermiljoen kumkum, met haar drie gouden ogen, bloemenslingers, brandende ghielampen en de gewijde Bhairavi Yantra.',
        en: 'Linga Bhairavi Devi adorned in radiant vermilion kumkum, three golden eyes, fresh flower garlands, glowing ghee lamps, and the consecrated Bhairavi Yantra.',
        sa: 'रक्तकुङ्कुममण्डिता त्रिनेत्रिणी लिङ्गभैरवी देवी, घृतदीपैः पुष्पमालाभिः भैरवीयन्त्रेण च विराजमाना।',
      },
      credit: {
        nl: 'Heiligdomportret · Linga Bhairavi, Isha Yoga Center',
        en: 'Sanctum portrait · Linga Bhairavi, Isha Yoga Center',
        sa: 'गर्भगृहदर्शनम् · श्रीलिङ्गभैरवी, ईशयोगकेन्द्रम्',
      },
    },
    meta: {
      nl: {
        eyebrow: 'Tentoonstelling · Het Levende Goddelijk Vrouwelijke',
        title: 'Linga Bhairavi',
        subtitle: 'De Levende Vlam van Drie en een Half Chakra, Onbevreesde Moeder en Bron van Genade',
        dedication: 'Met diepe eerbied opgedragen aan Sadhguru en aan Devi, de vurige en oneindig liefdevolle Moeder.',
        pillLabel: 'Verhaal & Sadhana · Linga Bhairavi',
        viewGeomBtn: 'Bekijk 3D Linga Bhairavi Geometrie',
        soundBtn: 'Ontwaak Bhairavi Stuti',
        sadhanaHeading: 'Sadhana en Processen om Devi\'s Aanwezigheid te Ontvangen',
        sadhanaIntro: 'Devi laat zich niet vangen in koude theorie; zij beantwoordt een oprecht en open hart. Met deze eenvoudige, gewijde processen kun je haar beschermende, vreugdevolle energie uitnodigen in je dagelijks leven, waar ter wereld je ook bent.',
        closingQuote: 'Wie zich met zachtheid en overgave tot Devi wendt, merkt dat angst langzaam plaatsmaakt voor een warme, onwankelbare kracht die het hele leven draagt.',
      },
      en: {
        eyebrow: 'Exhibition · The Living Divine Feminine',
        title: 'Linga Bhairavi',
        subtitle: 'The Living Flame of Three and a Half Chakras, Fearless Mother, and Fountain of Grace',
        dedication: 'Offered in deep reverence to Sadhguru and to Devi, the fierce yet infinitely tender Mother.',
        pillLabel: 'Story & Sadhana · Linga Bhairavi',
        viewGeomBtn: 'View 3D Linga Bhairavi Geometry',
        soundBtn: 'Awaken Bhairavi Stuti',
        sadhanaHeading: 'Sadhana and Processes to Connect with Devi',
        sadhanaIntro: 'Devi is not grasped through cold intellect; she responds to an honest, open heart. Through these authentic, consecrated processes, you can invite her protective, vibrant grace into your daily life anywhere in the world.',
        closingQuote: 'Whoever turns toward Devi with sincerity and surrender discovers that fear quietly dissolves into a warm, steady strength that holds all of life.',
      },
      sa: {
        eyebrow: 'प्रदर्शनी · जीवन्तदिव्यशक्तिस्वरूपम्',
        title: 'लिङ्गभैरवी',
        subtitle: 'सार्धत्रयचक्राणां जीवन्तज्वाला, अभयदात्री माता, कृपासरित् च',
        dedication: 'परमश्रद्धया सद्गुरवे उग्रकरुणामय्यै श्रीलिङ्गभैरवीदेव्यै च समर्पितम्।',
        pillLabel: 'कथा साधना च · लिङ्गभैरवी',
        viewGeomBtn: 'त्रिविमं लिङ्गभैरवीदर्शनम्',
        soundBtn: 'भैरवीस्तुतिं जाग्रत्कुरु',
        sadhanaHeading: 'देवीकृपासंयोगाय साधनाविधयः',
        sadhanaIntro: 'देवी न शुष्कतर्केण गृह्यते; सा केवलं सरलस्य भक्तहृदयस्य आह्वानं शृणोति। एभिः प्रतिष्ठितसाधनाविधिभिः विश्वे यत्र कुत्रापि स्थितः साधकः तस्याः रक्षामयीम् आनन्दशक्तिं जीवने आह्वातुं शक्नोति।',
        closingQuote: 'यः कोऽपि सरलभावेन समर्पणेन च देवीं शरणं गच्छति, तस्य भयं शनैः विलीयते, समग्रजीवनधारिणी उष्णनिश्चला शक्तिश्च हृदये जाग्रति॥',
      },
    },
    sections: [
      {
        watermark: 'आदिशक्तिः',
        heading: {
          nl: 'I. De Wijding van een Levende Moeder',
          en: 'I. The Consecration of a Living Mother',
          sa: '॥ १. जीवन्तमातुः प्राणप्रतिष्ठा ॥',
        },
        paragraphs: {
          nl: [
            'Naast de diepe, onbeweeglijke stilte van Dhyanalinga wijdde Sadhguru op 30 januari 2010 een tweede, volkomen unieke levende aanwezigheid: Linga Bhairavi. Ook zij werd niet geschapen als een beeld om op afstand te bewonderen, maar via prana pratishtha rond een gestolde kwikkern (rasamani) tot leven gewekt in een driehoekig heiligdom aan de voet van het Velliangiri-gebergte.',
            'Waarom schonk de Guru de wereld naast Dhyanalinga ook Devi? Uit een diep, meedogend begrip van het menselijk hart. Mensen zoeken niet alleen uiteindelijke stilte; zij leven ook met lichamen die gezond willen zijn, met families, verdriet, dromen, kwetsbaarheid en angst. Sadhguru wijdde Linga Bhairavi als een uitbundige, tastbare Moeder die het hele menselijke leven omarmt: van de kleinste aardse zorg tot de hoogste spirituele bevrijding.',
            'Haar tempel ademt een warmte die je direct in je borst voelt. Hier leiden toegewijde vrouwelijke priesteressen (Bhairagini Maas) de dagelijkse rituelen. De geur van vers kurkumapoeder, vermiljoen kumkum, jasmijn en honderden brandende ghielampen vormt een levend welkom waarin niemand vreemd blijft.',
          ],
          en: [
            'Beside the vast, unmoving stillness of Dhyanalinga, Sadhguru consecrated a second, wholly unique living presence on January 30, 2010: Linga Bhairavi. She too was never meant to be an idol admired from afar. Through intense prana pratishtha around a solidified-mercury (rasamani) core, she was brought alive inside a triangular sanctum at the foothills of the Velliangiri Mountains.',
            'Why did the Guru offer Devi alongside Dhyanalinga? Out of profound, tender compassion for the human journey. Human beings do not only seek final transcendence; we also walk through health and illness, family, grief, longing, joy, and fear. Sadhguru consecrated Linga Bhairavi as an exuberant, tangible Mother who embraces the entire spectrum of life, from earthly stability and wellbeing to fearless spiritual flowering.',
            'Her temple radiates an immediacy felt straight in the heart. Dedicated women priestesses (Bhairagini Maas) tend her daily rituals, surrounded by the fragrance of fresh turmeric, vermilion kumkum, jasmine, and hundreds of glowing ghee lamps, creating a sanctuary where every soul feels unmistakably held.',
          ],
          sa: [
            'ध्यानलिङ्गस्य अगाधमौनस्य पार्श्वे २०१० तमे वर्षे जनवरीमासस्य त्रिंशद्दिनाङ्के सद्गुरुणा अपरा अद्वितीया जीवन्तशक्तिः प्रतिष्ठिता: श्रीलिङ्गभैरवी देवी। सापि न केवलं दूरतः दर्शनीया प्रतिमा, अपितु वेल्लियाङ्गिरिपादे त्रिकोणगर्भगृहे रसमणिकोषं परितः प्राणप्रतिष्ठया जाग्रता जीवन्तमाता।',
            'किमर्थं गुरुणा ध्यानलिङ्गेन सह देवी अपि लोकेभ्यः प्रदत्ता? मानवहृदयस्य गभीरया करुणया। मनुष्याः न केवलं मोक्षशान्तिं कामयन्ते, अपितु ते आरोग्यं, कुटुम्बं, शोकं, स्वप्नान्, भयं च जीवने अनुभवन्ति। अतः सद्गुरुः लिङ्गभैरवीं प्रत्यक्षां करुणामयीं मातरं व्यधात्, या लौकिकसुस्थिरतायाः आरभ्य परममुक्तिपर्यन्तं समग्रं जीवनम् आलिङ्गति।',
            'तस्याः मन्दिरे साक्षात् हृदये अनुभूयमाना उष्णता प्रवहति। समर्पिताः भैरविणीमातरः नित्यपूजां निर्वहन्ति। हरिद्रा-कुङ्कुम-मल्लिकागन्धैः शतशः प्रज्वलितैः घृतदीपैश्च तत् स्थानं सर्वेषां कृते अभयगृहं भवति।',
          ],
        },
        photo: {
          src: 'assets/linga-articles/bhairavi-deepams.webp',
          alt: {
            nl: 'Sfeerbeeld van een donker granieten Devi-heiligdom verlicht door honderden koperen olielampen, rode hibiscusbloemen, kumkum en jasmijnslingers',
            en: 'Atmospheric impression of a dark granite Devi sanctum illuminated by hundreds of brass ghee lamps, red hibiscus blossoms, kumkum, and jasmine garlands',
            sa: 'शतशः घृतदीपैः जपापुष्पैः कुङ्कुमेन मल्लिकामालाभिश्च दीप्तं देवीगर्भगृहभावचित्रम्',
          },
          caption: {
            nl: 'Honderden koperen nei deepams (ghielampen), verse rode hibiscus, kumkum en witte jasmijnslingers weerspiegelen de vurige, liefdevolle sfeer van een Devi-heiligdom.',
            en: 'Hundreds of brass nei deepams (ghee lamps), fresh red hibiscus, crimson kumkum, and white jasmine garlands reflect the fiery, nurturing warmth of a Devi sanctum.',
            sa: 'शतशः पित्तलघृतदीपाः (नय्दीपाः), रक्तजपापुष्पाणि, कुङ्कुमं मल्लिकामालाश्च देवीसन्निधेः तेजस्विनीं वात्सल्यमयीं च आभां दर्शयन्ति।',
          },
          credit: {
            nl: 'Sfeerbeeld · Geinspireerd op het licht van het Devi-heiligdom',
            en: 'Atmospheric plate · Inspired by the evening lamp light of the Devi sanctum',
            sa: 'भावचित्रम् · देवीगर्भगृहस्य सन्ध्यादीपज्योतिषा प्रेरितम्',
          },
        },
      },
      {
        watermark: 'त्रिनेत्रिणी',
        heading: {
          nl: 'II. Drie en een Half Chakra en de Drie Ogen van Trinetrini',
          en: 'II. Three and a Half Chakras and the Three Eyes of Trinetrini',
          sa: '॥ २. सार्धत्रयचक्राणि त्रिनेत्रिण्याः दिव्यदृष्टिश्च ॥',
        },
        paragraphs: {
          nl: [
            'De energetische opbouw van Linga Bhairavi is van een zeldzame schoonheid en wijsheid. Waar Dhyanalinga alle zeven chakra\'s omvat, is Linga Bhairavi bewust gewijd met drie en een half chakra: Muladhara (wortel, stabiliteit en levenskracht), Swadhisthana (scheppingskracht en vreugde), Manipuraka (voeding, vitaliteit en aardse draagkracht) en de onderste helft van Anahata, de naar beneden gerichte Shakti-driehoek van het hart.',
            'Juist omdat zij zo diep verankerd is in deze onderste drie en een half centra, staat zij onvoorstelbaar dicht bij het fysieke en emotionele leven van de mens. Zij stabiliseert het lichaam, brengt balans in het huishouden en de levensloop, en geeft een gegronde levenslust die niet zweverig is maar springlevend.',
            'Toch stopt haar blik daar niet. Linga Bhairavi wordt vereerd als Trinetrini: de Drie-ogige. Hoewel haar chakra-opbouw bij drie en een half eindigt, straalt haar Derde Oog voorbij de gewone chakra-ladder uit. Dat derde oog is zuivere, doordringende waarneming die illusie en angst verbrandt. In de vernieuwde driedimensionale geometrie van Yantra Nalicht komen al deze lagen samen: de oprijzende driehoekige vlamvorm van de Linga, haar drie gouden ogen, de gouden neusring (Nath), de drie en een half stralende chakra-ringen, de neerwaartse Shakti-trikona en de acht lotuskronen van de Bhairavi Yantra.',
          ],
          en: [
            'Linga Bhairavi\'s energetic architecture carries rare wisdom and beauty. While Dhyanalinga encompasses all seven chakras, Linga Bhairavi was intentionally consecrated with three and a half chakras: Muladhara (root, stability, and foundational vitality), Swadhisthana (creative flow and sweetness), Manipuraka (strength, nourishment, and material wellbeing), and the lower half of Anahata, the single downward-pointing Shakti triangle of the heart.',
            'Precisely because she is anchored so powerfully in these three and a half foundational centers, she stands remarkably close to everyday human life. She steadies the physical body, nurtures family and livelihood, and awakens an earthy exuberance that is alive in every cell.',
            'Yet her perception reaches far beyond the material world. Linga Bhairavi is revered as Trinetrini, the Three-Eyed One. Even though her chakra structure intentionally rests at three and a half, her Third Eye transcends the anatomical sequence altogether, radiating penetrating clarity that dissolves illusion and fear. The rebuilt three-dimensional geometry in Yantra Nalicht honors every sacred layer: her flame-crested triangular Linga, her three golden eyes and golden Nath, the three-and-a-half glowing chakra rings, the downward Shakti Trikona, and the eight lotus petals of the Bhairavi Yantra.',
          ],
          sa: [
            'लिङ्गभैरव्याः ऊर्जारचना अतीव अद्भुता विवेकमयी च। यत्र ध्यानलिङ्गे सप्त अपि चक्राणि स्थितानि, तत्र लिङ्गभैरवी सार्धत्रयचक्रैः प्रतिष्ठिता: मूलाधारम् (स्थिरता प्राणबलं च), स्वाधिष्ठानम् (सृजनं माधुर्यं च), मणिपूरकम् (पोषणं समृद्धिश्च), तथा अनाहतस्य अधोमुखः अर्धभागः यः शुद्धशक्ति-त्रिकोणरूपः।',
            'एतेषु सार्धत्रयचक्रकेन्द्रेषु सुदृढं प्रतिष्ठितत्वात् सा मानवस्य दैनन्दिनशारीरिकभावात्मकजीवनस्य अत्यन्तं समीपे तिष्ठति। सा देहं स्थिरयति, गृहसौख्यं पोषयति, प्रतिअणौ जीवन्तम् उत्साहं च जाग्रयति।',
            'तथापि तस्याः दृष्टिः न अत्र समाप्यते। सा त्रिनेत्रिणी इति वन्दिता। सार्धत्रयचक्रसीमायाः परं तस्याः तृतीयं नेत्रं विलसति, यत् भ्रमं भयं च भस्मीकृत्य शुद्धं प्रज्ञाप्रकाशं विकिरति। यन्त्रनालिक्त-प्रदर्शन्याः त्रिविमज्यामितौ तस्याः ज्वालाशिखं त्रिकोणलिङ्गं, सुवर्णनेत्रत्रयं, नासाभरणं, सार्धत्रयचक्रवलयानि, अधोमुखशक्तित्रिकोणम्, अष्टदलभैरवीयन्त्रं च युगपत् दीप्यन्ते।',
          ],
        },
        photo: {
          src: 'assets/linga-articles/bhairavi-trishul.webp',
          alt: {
            nl: 'Sfeerbeeld van een koperen Trishula omhuld met karmozijnrode zijde, kurkumagele draden, neembladeren en jasmijnslingers op een stenen tempelplein bij schemering',
            en: 'Atmospheric impression of a brass Trishula draped in crimson silk, turmeric-yellow sacred threads, neem leaves, and jasmine garlands in a granite temple courtyard at twilight',
            sa: 'सन्ध्याकाले रक्तवस्त्रहरिद्रासूत्रनिम्बपत्रमल्लिकाभिः अलङ्कृतं देवीमन्दिरत्रिशूलभावचित्रम्',
          },
          caption: {
            nl: 'De gewijde Trishula bij het Devi-heiligdom in de schemering, omwikkeld met karmozijnrode zijde, kurkumadraden (Mangalya Bala Sutra), verse neembladeren en jasmijn.',
            en: 'The sacred Trishula standing in twilight before the sanctuary, adorned with crimson silk, turmeric-dyed Mangalya Bala Sutra threads, fresh neem leaves, and jasmine.',
            sa: 'सन्ध्याकाले गर्भगृहपुरतः स्थितं पावनं त्रिशूलम्, रक्तकौशेयवस्त्रेण मङ्गल्यबलसूत्रैः निम्बपल्लवैः मल्लिकाभिश्च समलङ्कृतम्।',
          },
          credit: {
            nl: 'Sfeerbeeld · Geinspireerd op de Trishula-offers van Linga Bhairavi',
            en: 'Atmospheric plate · Inspired by the sacred Trishula offerings of Linga Bhairavi',
            sa: 'भावचित्रम् · श्रीलिङ्गभैरव्याः त्रिशूलसमर्पणैः प्रेरितम्',
          },
        },
      },
      {
        watermark: 'करुणामयी',
        heading: {
          nl: 'III. Krachtig en Teder Tegelijk: Compassie die Angst Oplost',
          en: 'III. Fierce and Tender at Once: Compassion That Dissolves Fear',
          sa: '॥ ३. रौद्रिणी करुणामयी च: भयनाशिनी अनुकम्पा ॥',
        },
        paragraphs: {
          nl: [
            'In de oude hymne van de Linga Bhairavi Stuti worden drieendertig heilige namen van Devi bezongen. Zij is tegelijk Roudrini (vurig en krachtig tegen alles wat ons klein houdt) en Karunamayi (overstromend van zachte barmhartigheid). Zoals een moeder haar kind zowel kan koesteren als onverschrokken kan beschermen, kent Devi\'s compassie geen weekheid en geen voorwaarden.',
            'Je hoeft niet volmaakt te zijn om bij haar te komen. Je hoeft je pijn, je twijfel of je vermoeidheid niet te verbergen. Juist wanneer iemand ophoudt met zich sterker voor te doen dan hij is, en met een eenvoudig, eerlijk hart een lampje aansteekt of haar namen fluistert, ontstaat er een voelbare verschuiving. Het hart wordt moediger en zachter tegelijk. Compassie groeit dan niet als een morele plicht, maar als de natuurlijke warmte van iemand die zelf diep gedragen wordt.',
          ],
          en: [
            'In the consecrated chant of the Linga Bhairavi Stuti, thirty-three sacred names celebrate her living qualities. She is simultaneously Roudrini, fierce against everything that binds or diminishes us, and Karunamayi, overflowing with boundless tenderness. Like a mother who both cradles her child and protects it without hesitation, Devi\'s compassion carries neither fragility nor conditions.',
            'You do not need to be perfected to approach her. You do not need to hide your grief, doubt, or exhaustion. The very moment a person stops pretending to be invincible, and with an honest heart lights a small lamp or whispers her names, something unmistakable shifts. The heart grows braver and softer at once. Compassion then blooms not as a heavy duty, but as the natural warmth of someone who feels deeply held by life.',
          ],
          sa: [
            'लिङ्गभैरवीस्तुतौ देव्याः त्रयस्त्रिंशत् पावनानि नामानि गीयन्ते। सा युगपत् रौद्रिणी (सर्वबन्धननाशिनी उग्रशक्तिः) तथा करुणामयी (असीमवात्सल्यपूर्णा माता) अस्ति। यथा माता शिशुं स्नेहेन अङ्के धारयति निर्भयेन च रक्षति, तथा देव्याः करुणा न दुर्बला न वा सप्रतिबन्धा।',
            'तस्याः समीपं गन्तुं न पूर्णता अपेक्षिता। न स्वदुःखं न शङ्का न वा श्रान्तिः गोपनीया। यस्मिन् क्षणे साधकः कृत्रिमं बलं त्यक्त्वा सरलेन ऋजुना हृदयेन एकं दीपं प्रज्वालयति, देव्याः नाम वा जपति, तस्मिन्नेव क्षणे अन्तः अद्भुतं परिवर्तनं जायते। हृदयं युगपत् निर्भयं कोमलं च भवति, समग्रजीवनेन सह सहजकरुणा च विकसति॥',
          ],
        },
        photo: {
          src: 'assets/linga-articles/bhairavi-yantra-gudi.webp',
          alt: {
            nl: 'Sfeerbeeld van een thuisaltaar voor Devi Sadhana op karmozijnrode zijde met een koperen yantra, een gehamerde koperen Gudi, een brandende ghielamp, kumkum en verse bloemen',
            en: 'Atmospheric impression of a home Devi Sadhana altar on crimson silk with an engraved copper yantra, hammered copper Gudi, lit brass ghee lamp, kumkum, and fresh flowers',
            sa: 'रक्तकौशेयवस्त्रे ताम्रयन्त्रगुडिघृतदीपकुङ्कुमपुष्पयुक्तं गृहदेवीसाधनापीठम्',
          },
          caption: {
            nl: 'Een stil hoekje voor dagelijkse Devi Sadhana thuis: koperen geometrie van de Yantra, de draagbare koperen Gudi, een enkele brandende ghielamp, vermiljoen kumkum en verse bloemen.',
            en: 'A quiet space for daily home Devi Sadhana: the sacred copper geometry of the Yantra, the portable copper Gudi, a single lit ghee lamp, vermilion kumkum, and fresh blossoms.',
            sa: 'गृहे नित्यदेवीसाधनायै शान्तं पीठम्: ताम्रमयभैरवीयन्त्रं, ताम्रगुडिः, प्रज्वलितः घृतदीपः, कुङ्कुमं नवपुष्पाणि च।',
          },
          credit: {
            nl: 'Sfeerbeeld · Geinspireerd op thuis-sadhana met Yantra en Gudi',
            en: 'Atmospheric plate · Inspired by home Devi Sadhana with Yantra and Gudi',
            sa: 'भावचित्रम् · यन्त्रगुडिसहितायाः गृहसाधनायाः प्रेरणा',
          },
        },
      },
    ],
    sadhanas: [
      {
        title: {
          nl: 'Linga Bhairavi Stuti (De 33 Gewijde Namen)',
          en: 'Linga Bhairavi Stuti (The 33 Consecrated Names)',
          sa: 'श्रीलिङ्गभैरवी स्तुतिः (त्रयस्त्रिंशत् नामानि)',
        },
        tag: { nl: 'Dagelijks · 1, 3, 6, 9 of 11 cycli', en: 'Daily · 1, 3, 6, 9, or 11 cycles', sa: 'प्रतिदिनम् · १, ३, ६, ९, ११ आवृत्तयः' },
        desc: {
          nl: 'Een gewijde Sanskriet-hymne die 33 heilige kwaliteiten van Devi bezingt. Sadhguru noemt de Stuti een sleutel waarmee je jezelf opent voor Devi\'s genade. Je kunt haar dagelijks zingen of beluisteren voor een afbeelding, Gudi of Yantra, en ook direct hier in Yantra Nalicht via de klankknop.',
          en: 'A consecrated Sanskrit chant celebrating 33 auspicious qualities of Devi. Sadhguru describes the Stuti as a key that opens you to Devi\'s grace. Chant or listen in cycles of 1, 3, 6, 9, or 11 before a Devi image, Gudi, or Yantra, or right inside Yantra Nalicht.',
          sa: 'देव्याः त्रयस्त्रिंशत् मङ्गलगुणान् कीर्तयन्ती प्रतिष्ठिता संस्कृतस्तुतिः। सद्गुरुः एतां देवीकृपायाः कुञ्चिकां वदति। प्रतिदिनं चित्रगुडियन्त्रपुरतः पठनीया श्रवणीया वा।',
        },
        url: 'https://isha.sadhguru.org/linga-bhairavi/us/en/video/linga-bhairavi-stuti',
        linkLabel: { nl: 'Beluister & Leer de Linga Bhairavi Stuti', en: 'Listen & Learn Linga Bhairavi Stuti', sa: 'लिङ्गभैरवीस्तुतिं शृणोतु' },
      },
      {
        title: {
          nl: 'Devi Sadhana, Devi Dandam & Achala Arpanam',
          en: 'Devi Sadhana, Devi Dandam & Achala Arpanam',
          sa: 'देवीसाधना, देवीदण्डम् अचलार्पणं च',
        },
        tag: { nl: 'Online te leren · Open voor iedereen', en: 'Learn online · Open to all', sa: 'सर्वसुलभः साधनाक्रमः' },
        desc: {
          nl: 'Seizoensgebonden gewijde sadhana-periodes (zoals rond Navaratri en Uttarayana) en eenvoudige dagelijkse houdingen en vuur- en devotieprocessen zoals Devi Dandam, Achala Arpanam en Linga Bhairavi Arati om je ontvankelijkheid te verdiepen.',
          en: 'Seasonal consecrated sadhana periods (such as Navaratri and Uttarayana) alongside simple daily practices offered online, including Devi Dandam, Achala Arpanam, and Linga Bhairavi Arati to heighten devotion and receptivity.',
          sa: 'नवरात्रि-उत्तरायणपर्वसु विशेषदेवीसाधना, तथा भक्तिग्रहणशीलतावर्धकानि देवीदण्डम्, अचलार्पणं, लिङ्गभैरवी-आरती च।',
        },
        url: 'https://isha.sadhguru.org/linga-bhairavi/in/en/sadhana',
        linkLabel: { nl: 'Ontdek Devi Sadhana Processen', en: 'Explore Devi Sadhana Processes', sa: 'देवीसाधनाविवरणम्' },
      },
      {
        title: {
          nl: 'Linga Bhairavi Yantra & Avighna Yantra',
          en: 'Linga Bhairavi Yantra & Avighna Yantra',
          sa: 'लिङ्गभैरवीयन्त्रम् अविघ्नयन्त्रं च',
        },
        tag: { nl: 'Persoonlijk gewijd · Yantra Ceremonie', en: 'Personally consecrated · Yantra Ceremony', sa: 'सद्गुरुप्रतिष्ठितम् · यन्त्रसमारोहः' },
        desc: {
          nl: 'Krachtige, door Sadhguru persoonlijk gewijde energie-instrumenten die tijdens een live Yantra Ceremonie worden ontvangen. Een Yantra in huis of op de werkplek schept een blijvende, voelbare verbinding met Devi\'s beschermende en verheffende aanwezigheid.',
          en: 'Powerful living energy forms personally consecrated by Sadhguru during a live Yantra Ceremony. Keeping a Yantra in your home or workspace creates a continuous, tangible bridge to Devi\'s grace, clarity, and wellbeing.',
          sa: 'यन्त्रसमारोहे सद्गुरुणा साक्षात् प्रतिष्ठितं जीवन्तम् ऊर्जासाधनम्, यत् गृहे कार्यस्थले वा देव्याः निरन्तरं सान्निध्यं शुभत्वं च स्थापयति।',
        },
        url: 'https://isha.sadhguru.org/linga-bhairavi/in/en/bring-devi-home/linga-bhairavi-yantras',
        linkLabel: { nl: 'Lees over Linga Bhairavi Yantra\'s', en: 'Learn about Linga Bhairavi Yantras', sa: 'भैरवीयन्त्रविवरणम्' },
      },
      {
        title: {
          nl: 'Linga Bhairavi Gudi (Draagbaar Koperen Heiligdom)',
          en: 'Linga Bhairavi Gudi (Portable Copper Home Shrine)',
          sa: 'लिङ्गभैरवीगुडिः (ताम्रगृहमन्दिरम्)',
        },
        tag: { nl: 'Voor thuis · Dagelijks lampje & bloemen', en: 'For home · Daily lamp & flowers', sa: 'गृहपूजायै · नित्यदीपपुष्पम्' },
        desc: {
          nl: 'Een compacte, gewijde koperen verschijningsvorm van Devi voor thuis of op kantoor. Dagelijks een klein ghie- of sesamolielampje aansteken, verse bloemen neerleggen en de Stuti zingen verandert een gewone kamer in een stille, gedragen ruimte.',
          en: 'A miniature consecrated copper form of Devi designed for homes and workspaces. Lighting a daily ghee or sesame oil lamp, offering fresh flowers nearby, applying kumkum, and chanting the Stuti transforms any room into a warm sanctuary.',
          sa: 'गृहस्य कृते लघु ताम्रमयं प्रतिष्ठितं देवीस्वरूपम्। नित्यं घृतदीपप्रज्वालनेन पुष्पसमर्पणेन स्तुतिपाठेन च साधारणं गृहमपि पावनं क्षेत्रं भवति।',
        },
        url: 'https://ishalife.sadhguru.org/in/linga-bhairavi-gudi-guidelines',
        linkLabel: { nl: 'Richtlijnen voor de Linga Bhairavi Gudi', en: 'Linga Bhairavi Gudi Guidelines', sa: 'गुडिसेवामार्गदर्शिका' },
      },
      {
        title: {
          nl: 'Heilige Tempeloffers (Nei Deepam, Mangalya Bala Sutra & Samarpanam)',
          en: 'Sacred Temple Offerings (Nei Deepam, Mangalya Bala Sutra & Samarpanam)',
          sa: 'पावनमन्दिरसमर्पणानि (नय्दीपम्, मङ्गल्यबलसूत्रम्)',
        },
        tag: { nl: 'In de tempel & Online aan te vragen', en: 'At the temple & Online offerings', sa: 'मन्दिरे प्रत्यक्षं वा जालद्वारा' },
        desc: {
          nl: 'Een ghielamp (Nei Deepam) aansteken bij Devi\'s Trishula, een met kurkuma geverfde draad (Mangalya Bala Sutra) aanbieden of deelnemen aan Samarpanam en Devi Abhishekam voor welzijn van jezelf en je dierbaren.',
          en: 'Offering a lit ghee lamp (Nei Deepam) or turmeric-dyed thread (Mangalya Bala Sutra) at Devi\'s Trishula, or participating in Samarpanam and Devi Abhishekam for the wellbeing and grace of yourself and your loved ones.',
          sa: 'देव्याः त्रिशूले घृतदीपसमर्पणं, हरिद्रामङ्गल्यबलसूत्रबन्धनं, स्वकुटुम्बकल्याणाय समर्पणं देवी-अभिषेकश्च।',
        },
        url: 'https://isha.sadhguru.org/linga-bhairavi/in/en/visit-devi/offerings',
        linkLabel: { nl: 'Bekijk Linga Bhairavi Offers', en: 'Explore Linga Bhairavi Offerings', sa: 'मन्दिरसमर्पणानि पश्यतु' },
      },
      {
        title: {
          nl: 'Officieel Linga Bhairavi Portaal & Devi Seva',
          en: 'Official Linga Bhairavi Portal & Devi Seva',
          sa: 'अधिकृतं लिङ्गभैरवीद्वारं देवीसेवा च',
        },
        tag: { nl: 'Bezoek · Festivals · Vrijwilligerswerk', en: 'Visiting · Festivals · Seva', sa: 'दर्शनम् · उत्सवाः · भक्तिसेवा' },
        desc: {
          nl: 'Alle actuele tempeltijden, heilige festivaldagen zoals Navaratri en Thaipusam, en mogelijkheden om via Devi Seva (onbaatzuchtige dienstbaarheid) direct op te gaan in de sfeer van het heiligdom.',
          en: 'Official visiting hours, sacred festival calendars including Navaratri and Thaipusam, and opportunities to immerse yourself in the sanctum through Devi Seva (devotional volunteering).',
          sa: 'मन्दिरदर्शनसमयाः, नवरात्रि-तैपूसम्-उत्सवाः, निष्कामभक्त्या देवीसेवायाः अवसरश्च अत्र प्राप्यन्ते।',
        },
        url: 'https://www.lingabhairavi.org/',
        linkLabel: { nl: 'Ga naar LingaBhairavi.org', en: 'Visit LingaBhairavi.org', sa: 'LingaBhairavi.org पश्यतु' },
      },
    ],
  },
};

const LANG_STORAGE_KEY = 'yantra:exhibition-lang';
const SVG_NS = 'http://www.w3.org/2000/svg';

function detectInitialLang() {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'nl' || saved === 'en' || saved === 'sa') return saved;
  } catch {}
  const navLang = (navigator.language || '').toLowerCase();
  return navLang.startsWith('en') ? 'en' : 'nl';
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

function svgEl(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
}

// Illuminated sacred SVG headpiece for the Sanskrit graphic scroll
function buildSanskritCrestSVG(theme, sealText) {
  const svg = svgEl('svg', { viewBox: '0 0 260 112', class: 'ls-crest-svg', 'aria-hidden': 'true' });

  // Outer radiant lotus halo & horizontal temple rules
  svg.appendChild(svgEl('line', { x1: 12, y1: 56, x2: 78, y2: 56, class: 'ls-line-soft' }));
  svg.appendChild(svgEl('line', { x1: 182, y1: 56, x2: 248, y2: 56, class: 'ls-line-soft' }));
  svg.appendChild(svgEl('circle', { cx: 18, cy: 56, r: 2.3, class: 'ls-dot' }));
  svg.appendChild(svgEl('circle', { cx: 242, cy: 56, r: 2.3, class: 'ls-dot' }));
  svg.appendChild(svgEl('circle', { cx: 130, cy: 56, r: 44, class: 'ls-ring-outer' }));
  svg.appendChild(svgEl('circle', { cx: 130, cy: 56, r: 35, class: 'ls-ring-inner' }));

  // 12 lotus petals around the sacred seal
  const petalCount = theme === 'bhairavi' ? 8 : 12;
  for (let i = 0; i < petalCount; i++) {
    const ang = (i * Math.PI * 2) / petalCount - Math.PI / 2;
    const x1 = 130 + Math.cos(ang - 0.17) * 35;
    const y1 = 56 + Math.sin(ang - 0.17) * 35;
    const xm = 130 + Math.cos(ang) * 49;
    const ym = 56 + Math.sin(ang) * 49;
    const x2 = 130 + Math.cos(ang + 0.17) * 35;
    const y2 = 56 + Math.sin(ang + 0.17) * 35;
    svg.appendChild(svgEl('path', {
      d: `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${xm.toFixed(1)} ${ym.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`,
      class: 'ls-petal',
    }));
  }

  if (theme === 'bhairavi') {
    // Downward Shakti Trikona & three radiant eyes bindu dots
    svg.appendChild(svgEl('polygon', { points: '101,38 159,38 130,88', class: 'ls-trikona' }));
    svg.appendChild(svgEl('polygon', { points: '109,43 151,43 130,80', class: 'ls-trikona-inner' }));
    svg.appendChild(svgEl('circle', { cx: 130, cy: 20, r: 2.6, class: 'ls-dot' }));
  } else {
    // 7-chakra ellipsoid & seven horizontal copper harmonic ticks
    svg.appendChild(svgEl('ellipse', { cx: 130, cy: 56, rx: 16, ry: 27, class: 'ls-linga-oval' }));
    for (let k = -3; k <= 3; k++) {
      const y = 56 + k * 6.2;
      const w = Math.sqrt(Math.max(0.1, 1 - (k * 6.2 / 27) ** 2)) * 16;
      svg.appendChild(svgEl('line', {
        x1: (130 - w).toFixed(1),
        y1: y.toFixed(1),
        x2: (130 + w).toFixed(1),
        y2: y.toFixed(1),
        class: 'ls-chakra-tick',
      }));
    }
  }

  const seal = svgEl('text', { x: 130, y: 63, 'text-anchor': 'middle', class: 'ls-seal-glyph' });
  seal.textContent = sealText;
  svg.appendChild(seal);
  return svg;
}

function buildSanskritDividerSVG(theme) {
  const svg = svgEl('svg', { viewBox: '0 0 220 22', class: 'ls-divider-svg', 'aria-hidden': 'true' });
  svg.appendChild(svgEl('line', { x1: 8, y1: 11, x2: 88, y2: 11, class: 'ls-line-soft' }));
  svg.appendChild(svgEl('line', { x1: 132, y1: 11, x2: 212, y2: 11, class: 'ls-line-soft' }));
  if (theme === 'bhairavi') {
    svg.appendChild(svgEl('polygon', { points: '101,5 119,5 110,18', class: 'ls-trikona-inner' }));
  } else {
    svg.appendChild(svgEl('polygon', { points: '110,4 118,11 110,18 102,11', class: 'ls-trikona-inner' }));
  }
  svg.appendChild(svgEl('circle', { cx: 94, cy: 11, r: 1.8, class: 'ls-dot' }));
  svg.appendChild(svgEl('circle', { cx: 126, cy: 11, r: 1.8, class: 'ls-dot' }));
  return svg;
}

function buildArticleDOM(container, art, lang, { compact = false, onViewGeometry, onStartSound, onSwitchArticle, onOpenFull } = {}) {
  const meta = art.meta[lang] || art.meta.nl;
  container.textContent = '';
  container.lang = lang === 'sa' ? 'sa' : lang;
  container.classList.toggle('is-sanskrit', lang === 'sa');

  // 1. Header & Hero Portrait
  const header = el('header', 'le-hero');
  if (lang === 'sa') {
    header.appendChild(buildSanskritCrestSVG(art.theme, art.sanskritSeal));
    header.appendChild(el('div', 'le-sa-invocation', art.sanskritInvocation));
  }
  header.appendChild(el('div', 'le-eyebrow', meta.eyebrow));
  header.appendChild(el('h1', 'le-title', meta.title));
  header.appendChild(el('p', 'le-subtitle', meta.subtitle));
  header.appendChild(el('p', 'le-dedication', meta.dedication));

  const heroActions = el('div', 'le-hero-actions');
  if (compact && typeof onOpenFull === 'function') {
    const btnExpand = el(
      'button',
      'le-action-btn le-action-primary',
      lang === 'en' ? 'Full Screen Reader ⤢' : 'Volledig scherm ⤢',
    );
    btnExpand.type = 'button';
    btnExpand.onclick = onOpenFull;
    heroActions.appendChild(btnExpand);
  } else if (typeof onViewGeometry === 'function') {
    const btnGeom = el('button', 'le-action-btn le-action-primary', meta.viewGeomBtn);
    btnGeom.type = 'button';
    btnGeom.onclick = () => onViewGeometry(art.worldId);
    heroActions.appendChild(btnGeom);
  }
  if (typeof onStartSound === 'function') {
    const btnSound = el('button', 'le-action-btn', meta.soundBtn);
    btnSound.type = 'button';
    btnSound.onclick = () => onStartSound(art.nadaPreset, art.worldId);
    heroActions.appendChild(btnSound);
  }
  header.appendChild(heroActions);

  const heroFig = el('figure', 'le-figure le-figure-hero');
  const heroImg = document.createElement('img');
  heroImg.src = art.hero.src;
  heroImg.alt = art.hero.alt[lang] || art.hero.alt.nl;
  heroImg.loading = 'eager';
  heroImg.decoding = 'async';
  heroFig.appendChild(heroImg);
  const heroCap = el('figcaption', 'le-caption');
  heroCap.appendChild(el('span', 'le-cap-main', art.hero.caption[lang] || art.hero.caption.nl));
  heroCap.appendChild(el('span', 'le-cap-credit', art.hero.credit[lang] || art.hero.credit.nl));
  heroFig.appendChild(heroCap);
  header.appendChild(heroFig);

  container.appendChild(header);

  // 2. Editorial Sections with woven photographs
  const body = el('div', 'le-body');
  for (const sec of art.sections) {
    const secEl = el('section', 'le-section');
    secEl.appendChild(el('h2', 'le-sec-heading', sec.heading[lang] || sec.heading.nl));
    const paras = sec.paragraphs[lang] || sec.paragraphs.nl;
    for (const pText of paras) {
      secEl.appendChild(el('p', 'le-para', pText));
    }
    if (sec.photo) {
      const fig = el('figure', 'le-figure');
      const img = document.createElement('img');
      img.src = sec.photo.src;
      img.alt = sec.photo.alt[lang] || sec.photo.alt.nl;
      img.loading = 'lazy';
      img.decoding = 'async';
      fig.appendChild(img);
      const cap = el('figcaption', 'le-caption');
      cap.appendChild(el('span', 'le-cap-main', sec.photo.caption[lang] || sec.photo.caption.nl));
      cap.appendChild(el('span', 'le-cap-credit', sec.photo.credit[lang] || sec.photo.credit.nl));
      fig.appendChild(cap);
      secEl.appendChild(fig);
    }
    body.appendChild(secEl);
  }

  // 3. Reverent Pull Quote
  const quoteBox = el('blockquote', 'le-quote');
  quoteBox.appendChild(el('p', '', meta.closingQuote));
  body.appendChild(quoteBox);

  // 4. Sadhana & Processes Section with Verified External Links
  const sadhSec = el('section', 'le-sadhana');
  sadhSec.appendChild(el('h2', 'le-sec-heading', meta.sadhanaHeading));
  sadhSec.appendChild(el('p', 'le-sadhana-intro', meta.sadhanaIntro));

  const grid = el('div', compact ? 'le-sadhana-grid le-sadhana-grid-compact' : 'le-sadhana-grid');
  for (const item of art.sadhanas) {
    const card = el('article', 'le-sadhana-card');
    card.appendChild(el('span', 'le-sadhana-tag', item.tag[lang] || item.tag.nl));
    card.appendChild(el('h3', 'le-sadhana-title', item.title[lang] || item.title.nl));
    card.appendChild(el('p', 'le-sadhana-desc', item.desc[lang] || item.desc.nl));
    const link = document.createElement('a');
    link.className = 'le-sadhana-link';
    link.href = item.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = item.linkLabel[lang] || item.linkLabel.nl;
    const arrow = el('span', 'le-link-arrow', ' ↗');
    arrow.setAttribute('aria-hidden', 'true');
    link.appendChild(arrow);
    card.appendChild(link);
    grid.appendChild(card);
  }
  sadhSec.appendChild(grid);
  body.appendChild(sadhSec);

  // 5. Gentle Cross-Link Footer to the Companion Linga
  if (typeof onSwitchArticle === 'function') {
    const otherId = art.id === 'dhyanalinga' ? 'linga-bhairavi' : 'dhyanalinga';
    const otherArt = LINGA_ARTICLES[otherId];
    const foot = el('footer', 'le-footer');
    const footPrompt = el(
      'span',
      'le-footer-note',
      lang === 'sa'
        ? 'अपरजीवन्तलिङ्गदर्शनम्:'
        : lang === 'en'
          ? 'Also explore the companion living Linga in this exhibition:'
          : 'Ontdek ook de andere levende Linga in deze tentoonstelling:',
    );
    const btnSwitch = el(
      'button',
      'le-action-btn le-action-primary',
      lang === 'sa'
        ? `${otherArt.meta.sa.title} पठतु ›`
        : lang === 'en'
          ? `Read about ${otherArt.meta.en.title} ›`
          : `Lees over ${otherArt.meta.nl.title} ›`,
    );
    btnSwitch.type = 'button';
    btnSwitch.onclick = () => onSwitchArticle(otherId);
    foot.append(footPrompt, btnSwitch);
    body.appendChild(foot);
  }

  container.appendChild(body);
}

// Illuminated Graphic Sanskrit Manuscript Scroll (presented on the opposite side of the 3D geometry!)
function buildSanskritManuscriptDOM(container, art) {
  const meta = art.meta.sa;
  container.textContent = '';
  container.lang = 'sa';

  // Vertical sacred chakra spine along the right edge
  const spine = el('div', 'ls-chakra-spine');
  spine.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < art.chakraDots; i++) {
    const node = el('span', 'ls-chakra-node');
    node.style.setProperty('--i', String(i));
    spine.appendChild(node);
  }
  container.appendChild(spine);

  // Sacred illuminated crest & invocation
  const head = el('header', 'ls-head');
  head.appendChild(buildSanskritCrestSVG(art.theme, art.sanskritSeal));
  head.appendChild(el('div', 'ls-invocation', art.sanskritInvocation));
  head.appendChild(el('h2', 'ls-title', meta.title));
  head.appendChild(el('p', 'ls-subtitle', meta.subtitle));
  head.appendChild(el('p', 'ls-dedication', meta.dedication));
  container.appendChild(head);

  // Full Sanskrit text of every section framed as illuminated palm-leaf / temple verses
  const verses = el('div', 'ls-verses');
  art.sections.forEach((sec, idx) => {
    const block = el('section', 'ls-verse-block');
    block.style.setProperty('--idx', String(idx));

    if (sec.watermark) {
      const wm = el('span', 'ls-watermark', sec.watermark);
      wm.setAttribute('aria-hidden', 'true');
      block.appendChild(wm);
    }

    block.appendChild(buildSanskritDividerSVG(art.theme));
    block.appendChild(el('h3', 'ls-sec-heading', sec.heading.sa));

    for (const pText of sec.paragraphs.sa) {
      block.appendChild(el('p', 'ls-para', pText));
    }

    if (sec.photo?.caption?.sa) {
      const plateNote = el('p', 'ls-plate-caption', `✦ ${sec.photo.caption.sa}`);
      block.appendChild(plateNote);
    }
    verses.appendChild(block);
  });

  // Illuminated closing shloka quote
  const shloka = el('blockquote', 'ls-shloka');
  shloka.appendChild(el('p', '', meta.closingQuote));
  verses.appendChild(shloka);

  // Illuminated Sanskrit Sadhana Index
  const sadhWrap = el('section', 'ls-sadhana-wrap');
  sadhWrap.appendChild(buildSanskritDividerSVG(art.theme));
  sadhWrap.appendChild(el('h3', 'ls-sec-heading', meta.sadhanaHeading));
  sadhWrap.appendChild(el('p', 'ls-para', meta.sadhanaIntro));

  const sadhList = el('ul', 'ls-sadhana-list');
  for (const item of art.sadhanas) {
    const li = el('li', 'ls-sadhana-item');
    const a = document.createElement('a');
    a.className = 'ls-sadhana-link';
    a.href = item.url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.appendChild(el('span', 'ls-sadhana-name', item.title.sa));
    a.appendChild(el('span', 'ls-sadhana-sub', item.desc.sa));
    li.appendChild(a);
    sadhList.appendChild(li);
  }
  sadhWrap.appendChild(sadhList);
  verses.appendChild(sadhWrap);

  // Closing lotus seal
  const fin = el('div', 'ls-finial', art.theme === 'bhairavi' ? '॥ जय भैरवि देवि ॥' : '॥ ॐ शान्तिः शान्तिः शान्तिः ॥');
  verses.appendChild(fin);

  container.appendChild(verses);
}

export function initLingaExhibition({
  onViewGeometry,
  onStartSound,
  onOpenChange,
} = {}) {
  // Full modal elements
  const modal = document.getElementById('linga-exhibition');
  const backdrop = document.getElementById('le-backdrop');
  const scrollWrap = document.getElementById('le-scroll');
  const contentEl = document.getElementById('le-content');
  const btnClose = document.getElementById('le-close');
  const tabDhyana = document.getElementById('le-tab-dhyana');
  const tabBhairavi = document.getElementById('le-tab-bhairavi');
  const langNlBtn = document.getElementById('le-lang-nl');
  const langEnBtn = document.getElementById('le-lang-en');
  const langSaBtn = document.getElementById('le-lang-sa');

  // Viewer HUD placard pill & Main Menu shrine story buttons
  const viewerPill = document.getElementById('btn-linga-exhibit');
  const viewerPillLabel = document.getElementById('ble-label');
  const viewerPillThumb = document.getElementById('ble-thumb');
  const btnShrineStoryDhyana = document.getElementById('btn-story-dhyana');
  const btnShrineStoryBhairavi = document.getElementById('btn-story-bhairavi');

  // Live Dual-Wing Sanctuary Triptych (Article Left | 3D Geometry Center | Illuminated Sanskrit Graphic Right)
  const triptych = document.getElementById('linga-triptych');
  const leftWing = document.getElementById('lt-left-wing');
  const leftScroll = document.getElementById('lt-left-scroll');
  const leftBody = document.getElementById('lt-left-body');
  const leftNlBtn = document.getElementById('lt-lang-nl');
  const leftEnBtn = document.getElementById('lt-lang-en');
  const leftExpandBtn = document.getElementById('lt-left-expand');
  const leftToggleBtn = document.getElementById('lt-left-toggle');

  const rightWing = document.getElementById('lt-right-wing');
  const rightScroll = document.getElementById('lt-right-scroll');
  const rightBody = document.getElementById('lt-right-body');
  const rightToggleBtn = document.getElementById('lt-right-toggle');
  const rightSwitchBtn = document.getElementById('lt-right-switch');

  if (!modal || !contentEl) {
    return {
      open: () => {},
      close: () => {},
      isOpen: () => false,
      syncWorld: () => {},
    };
  }

  let currentId = 'dhyanalinga';
  let currentLang = detectInitialLang();
  let sideLang = currentLang === 'en' ? 'en' : 'nl';
  let opened = false;
  let activeContextId = 'dhyanalinga';
  let triptychVisible = false;
  let leftCollapsed = false;
  let rightCollapsed = false;
  let lastTriptychRenderedKey = '';
  let syncingScroll = false;

  function saveLang(lang) {
    currentLang = (lang === 'en' || lang === 'sa') ? lang : 'nl';
    if (currentLang === 'nl' || currentLang === 'en') sideLang = currentLang;
    try { localStorage.setItem(LANG_STORAGE_KEY, currentLang); } catch {}
    syncLabels();
  }

  function syncLabels() {
    if (langNlBtn) {
      langNlBtn.classList.toggle('active', currentLang === 'nl');
      langNlBtn.setAttribute('aria-pressed', String(currentLang === 'nl'));
    }
    if (langEnBtn) {
      langEnBtn.classList.toggle('active', currentLang === 'en');
      langEnBtn.setAttribute('aria-pressed', String(currentLang === 'en'));
    }
    if (langSaBtn) {
      langSaBtn.classList.toggle('active', currentLang === 'sa');
      langSaBtn.setAttribute('aria-pressed', String(currentLang === 'sa'));
    }
    if (leftNlBtn) {
      leftNlBtn.classList.toggle('active', sideLang === 'nl');
      leftNlBtn.setAttribute('aria-pressed', String(sideLang === 'nl'));
    }
    if (leftEnBtn) {
      leftEnBtn.classList.toggle('active', sideLang === 'en');
      leftEnBtn.setAttribute('aria-pressed', String(sideLang === 'en'));
    }
    const storyBtnText = sideLang === 'en' ? 'Read Story & Sadhana' : 'Lees verhaal & Sadhana';
    if (btnShrineStoryDhyana) btnShrineStoryDhyana.textContent = storyBtnText;
    if (btnShrineStoryBhairavi) btnShrineStoryBhairavi.textContent = storyBtnText;
    updateViewerPillText();
  }

  function updateViewerPillText() {
    if (!viewerPill || !viewerPillLabel) return;
    const art = LINGA_ARTICLES[activeContextId] || LINGA_ARTICLES.dhyanalinga;
    const pillLang = currentLang === 'sa' ? sideLang : currentLang;
    viewerPillLabel.textContent = art.meta[pillLang].pillLabel;
    if (viewerPillThumb) {
      viewerPillThumb.src = art.hero.src;
      viewerPillThumb.alt = art.meta[pillLang].title;
    }
    viewerPill.dataset.theme = art.theme;
  }

  function renderModalArticle(id) {
    const art = LINGA_ARTICLES[id] || LINGA_ARTICLES.dhyanalinga;
    currentId = art.id;
    modal.dataset.theme = art.theme;
    if (tabDhyana) {
      const on = art.id === 'dhyanalinga';
      tabDhyana.classList.toggle('active', on);
      tabDhyana.setAttribute('aria-selected', String(on));
    }
    if (tabBhairavi) {
      const on = art.id === 'linga-bhairavi';
      tabBhairavi.classList.toggle('active', on);
      tabBhairavi.setAttribute('aria-selected', String(on));
    }

    buildArticleDOM(contentEl, art, currentLang, {
      compact: false,
      onViewGeometry: (worldId) => {
        close();
        if (typeof onViewGeometry === 'function') onViewGeometry(worldId);
      },
      onStartSound: (presetId, worldId) => {
        if (typeof onStartSound === 'function') onStartSound(presetId, worldId);
      },
      onSwitchArticle: (otherId) => {
        renderModalArticle(otherId);
        if (scrollWrap) scrollWrap.scrollTo({ top: 0, behavior: 'smooth' });
      },
    });
  }

  function renderTriptych(id, { force = false } = {}) {
    if (!triptych || !leftBody || !rightBody) return;
    const art = LINGA_ARTICLES[id] || LINGA_ARTICLES.dhyanalinga;
    const key = `${art.id}:${sideLang}`;
    if (!force && lastTriptychRenderedKey === key) return;
    lastTriptychRenderedKey = key;

    triptych.dataset.theme = art.theme;
    ensureSanskritFonts();
    buildArticleDOM(leftBody, art, sideLang, {
      compact: true,
      onOpenFull: () => open(art.id, sideLang),
      onStartSound: (presetId, worldId) => {
        if (typeof onStartSound === 'function') onStartSound(presetId, worldId);
      },
      onSwitchArticle: (otherId) => {
        activeContextId = otherId;
        if (typeof onViewGeometry === 'function') onViewGeometry(LINGA_ARTICLES[otherId].worldId);
        renderTriptych(otherId, { force: true });
        if (leftScroll) leftScroll.scrollTop = 0;
        if (rightScroll) rightScroll.scrollTop = 0;
      },
    });

    buildSanskritManuscriptDOM(rightBody, art);

    if (rightSwitchBtn) {
      const otherId = art.id === 'dhyanalinga' ? 'linga-bhairavi' : 'dhyanalinga';
      rightSwitchBtn.textContent = otherId === 'dhyanalinga' ? 'ध्यानलिङ्गम् ›' : 'लिङ्गभैरवी ›';
      rightSwitchBtn.title = otherId === 'dhyanalinga'
        ? 'Switch to Dhyanalinga geometry & Sanskrit manuscript'
        : 'Switch to Linga Bhairavi geometry & Sanskrit manuscript';
    }
  }

  function syncWingCollapseUI() {
    if (leftWing) leftWing.classList.toggle('collapsed', leftCollapsed);
    if (rightWing) rightWing.classList.toggle('collapsed', rightCollapsed);
    if (leftToggleBtn) {
      leftToggleBtn.setAttribute('aria-expanded', String(!leftCollapsed));
      leftToggleBtn.textContent = leftCollapsed ? '›' : '‹';
      leftToggleBtn.title = leftCollapsed ? 'Show article beside geometry' : 'Hide left article wing';
    }
    if (rightToggleBtn) {
      rightToggleBtn.setAttribute('aria-expanded', String(!rightCollapsed));
      rightToggleBtn.textContent = rightCollapsed ? '‹' : '›';
      rightToggleBtn.title = rightCollapsed ? 'Show Sanskrit manuscript beside geometry' : 'Hide Sanskrit manuscript wing';
    }
  }

  function open(id, lang) {
    ensureSanskritFonts();
    if (lang === 'nl' || lang === 'en' || lang === 'sa') saveLang(lang);
    const targetId = LINGA_ARTICLES[id] ? id : activeContextId;
    renderModalArticle(targetId);
    opened = true;
    modal.hidden = false;
    requestAnimationFrame(() => modal.classList.add('open'));
    document.body.classList.add('exhibition-open');
    if (scrollWrap) scrollWrap.scrollTop = 0;
    if (typeof onOpenChange === 'function') onOpenChange(true, currentId);
    btnClose?.focus?.({ preventScroll: true });
  }

  function close() {
    if (!opened) return;
    opened = false;
    modal.classList.remove('open');
    document.body.classList.remove('exhibition-open');
    setTimeout(() => {
      if (!opened) modal.hidden = true;
    }, 280);
    if (typeof onOpenChange === 'function') onOpenChange(false, currentId);
  }

  function syncWorld(worldId, dhyanaAmt = 0, bhairaviAmt = 0) {
    const isDhyanaWorld = worldId === 'dhyanalinga';
    const isBhairaviWorld = worldId === 'linga-bhairavi';
    const isSangam = worldId === 'dhyana-bhairavi-sangam';
    const show = isDhyanaWorld || isBhairaviWorld || isSangam || dhyanaAmt > 0.15 || bhairaviAmt > 0.15;

    if (isBhairaviWorld) {
      activeContextId = 'linga-bhairavi';
    } else if (isDhyanaWorld) {
      activeContextId = 'dhyanalinga';
    } else if (isSangam) {
      activeContextId = bhairaviAmt > dhyanaAmt ? 'linga-bhairavi' : 'dhyanalinga';
    } else if (bhairaviAmt > dhyanaAmt && bhairaviAmt > 0.15) {
      activeContextId = 'linga-bhairavi';
    } else if (dhyanaAmt > 0.15) {
      activeContextId = 'dhyanalinga';
    }

    if (viewerPill) {
      viewerPill.hidden = !show;
      if (show) updateViewerPillText();
    }

    // Show the live Dual-Wing Triptych (Article Left + Illuminated Sanskrit Right) on both Linga shrines!
    triptychVisible = show;
    if (triptych) {
      triptych.hidden = !show;
      if (show) {
        renderTriptych(activeContextId);
      }
    }
  }

  // Harmonious bidirectional scroll sync between the Left Article and the Right Illuminated Sanskrit Manuscript
  function linkScroll(source, target) {
    if (!source || !target) return;
    source.addEventListener('scroll', () => {
      if (syncingScroll || leftCollapsed || rightCollapsed) return;
      const maxSrc = source.scrollHeight - source.clientHeight;
      const maxDst = target.scrollHeight - target.clientHeight;
      if (maxSrc <= 4 || maxDst <= 4) return;
      syncingScroll = true;
      target.scrollTop = (source.scrollTop / maxSrc) * maxDst;
      requestAnimationFrame(() => { syncingScroll = false; });
    }, { passive: true });
  }
  linkScroll(leftScroll, rightScroll);
  linkScroll(rightScroll, leftScroll);

  // Modal event wiring
  btnClose?.addEventListener('click', close);
  backdrop?.addEventListener('click', close);
  tabDhyana?.addEventListener('click', () => {
    renderModalArticle('dhyanalinga');
    if (scrollWrap) scrollWrap.scrollTo({ top: 0, behavior: 'smooth' });
  });
  tabBhairavi?.addEventListener('click', () => {
    renderModalArticle('linga-bhairavi');
    if (scrollWrap) scrollWrap.scrollTo({ top: 0, behavior: 'smooth' });
  });
  langNlBtn?.addEventListener('click', () => {
    saveLang('nl');
    renderModalArticle(currentId);
    if (triptychVisible) renderTriptych(activeContextId, { force: true });
  });
  langEnBtn?.addEventListener('click', () => {
    saveLang('en');
    renderModalArticle(currentId);
    if (triptychVisible) renderTriptych(activeContextId, { force: true });
  });
  langSaBtn?.addEventListener('click', () => {
    saveLang('sa');
    renderModalArticle(currentId);
  });

  // Live Triptych wing controls
  leftNlBtn?.addEventListener('click', () => {
    sideLang = 'nl';
    saveLang('nl');
    renderTriptych(activeContextId, { force: true });
  });
  leftEnBtn?.addEventListener('click', () => {
    sideLang = 'en';
    saveLang('en');
    renderTriptych(activeContextId, { force: true });
  });
  leftExpandBtn?.addEventListener('click', () => open(activeContextId, sideLang));
  leftToggleBtn?.addEventListener('click', () => {
    leftCollapsed = !leftCollapsed;
    syncWingCollapseUI();
  });
  rightToggleBtn?.addEventListener('click', () => {
    rightCollapsed = !rightCollapsed;
    syncWingCollapseUI();
  });
  rightSwitchBtn?.addEventListener('click', () => {
    const otherId = activeContextId === 'dhyanalinga' ? 'linga-bhairavi' : 'dhyanalinga';
    activeContextId = otherId;
    if (typeof onViewGeometry === 'function') onViewGeometry(LINGA_ARTICLES[otherId].worldId);
    renderTriptych(otherId, { force: true });
    if (leftScroll) leftScroll.scrollTop = 0;
    if (rightScroll) rightScroll.scrollTop = 0;
  });

  viewerPill?.addEventListener('click', () => open(activeContextId));
  btnShrineStoryDhyana?.addEventListener('click', (ev) => {
    ev.stopPropagation();
    open('dhyanalinga');
  });
  btnShrineStoryBhairavi?.addEventListener('click', (ev) => {
    ev.stopPropagation();
    open('linga-bhairavi');
  });

  window.addEventListener('keydown', (ev) => {
    if (opened && ev.key === 'Escape') {
      ev.preventDefault();
      close();
    }
  });

  syncLabels();
  syncWingCollapseUI();

  return {
    open,
    close,
    isOpen: () => opened,
    syncWorld,
    setWingCollapsed: ({ left, right } = {}) => {
      if (typeof left === 'boolean') leftCollapsed = left;
      if (typeof right === 'boolean') rightCollapsed = right;
      syncWingCollapseUI();
    },
    getState: () => ({ opened, currentId, currentLang, sideLang, activeContextId, triptychVisible, leftCollapsed, rightCollapsed }),
  };
}
