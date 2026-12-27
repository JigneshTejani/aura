'use strict';
// ============================================================ BRAIN
// Decides what a song feels like, what you like, and what to play. No page code in here, so it can be tested alone.
const MOODS = {
  happy: { n: 'Happy', x: 0.67, y: 0.82, h: 84 },
  sad: { n: 'Sad', x: 0.16, y: 0.19, h: 256 },
  love: { n: 'Romantic', x: 0.45, y: 0.6, h: 8 },
  party: { n: 'Party', x: 0.89, y: 0.66, h: 332 },
  energy: { n: 'Workout', x: 0.82, y: 0.26, h: 36 },
  chill: { n: 'Chill', x: 0.17, y: 0.57, h: 176 },
  focus: { n: 'Focus', x: 0.47, y: 0.25, h: 290 },
  devotional: { n: 'Devotional', x: 0.31, y: 0.86, h: 62 },
};
const MK = Object.keys(MOODS);
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);

// First match wins, so specific genres sit above broad ones.
const GENRES = [
  [
    'Devotional',
    /\b(bhajans?|bhajman|aartis?|arti|chalisa|mantras?|stuti|stotram?|kirtan|shlokas?|devotional|bhakti|ganpati|ganesh|hanuman|(radhe|radha) (radhe|krishna)|hare krishna|shri krishna|mahadev|bholenath|om namah|mataji|mata ji|jai (shree|shri|ambe|mata|hanuman|ganesh)|(shree|shri) ram|ramayan|sundarkand|swaminarayan|gurbani|shabad|waheguru|naat|worship|gospel)\b|भजन|आरती|चालीसा|मंत्र|भक्ति|हनुमान|जय श्री|श्री राम|ભજન|આરતી|ચાલીસા|મંત્ર|ભક્તિ|હનુમાન|જય શ્રી|શ્રી રામ|સ્વામિનારાયણ/,
  ],
  [
    'Garba & Gujarati',
    /\b(garba|dandiya|dandia|raas|navratri|gujarati|gujrati|dayro|dakla|kinjal dave|geeta rabari|kirtidan|falguni pathak|aditya gadhvi|jignesh (kaviraj|barot)|osman mir|rakesh barot|gaman santhal)\b|ગરબ|ડાંડિયા|ગુજરાતી|નવરાત્રિ|गरब|डांडिया|गुजराती/,
  ],
  ['Lo-fi', /\b(lo-?fi|slowed|chillhop)\b|लो.?फ़?ाई|લો.?ફાઈ/],
  [
    'Instrumental',
    /\b(instrumentals?|karaoke|bgm|background music|(piano|guitar|gitar|flute|violin|sax(ophone)?|santoor|harmonium|sitar) (version|cover|theme|music))\b/,
  ],
  [
    'Ghazal & Sufi',
    /\b(ghazals?|sufi|qawwali|nusrat|rahat fateh|jagjit|ghulam ali|mehdi hassan|abida parveen|pankaj udhas)\b|ग़?ज़?ल(?![\p{L}\p{M}])|सूफ़?ी|क़?व्वाली|ગઝલ|સૂફી|કવ્વાલી/u,
  ],
  [
    'Hip-Hop',
    /\b(hip.?hop|rap|rapper|divine|naezy|emiway|raftaar|badshah|honey singh|mc stan|seedhe maut|krsna|ikka|gully boy|eminem|drake|kendrick|50 cent|2pac|tupac|travis scott|post malone|kanye)\b|kr\$na|हिप.?हॉप|(?<![\p{L}\p{M}])रैप|હિપ.?હોપ|(?<![\p{L}\p{M}])રેપ/u,
  ],
  [
    'Punjabi',
    /\b(punjabi|bhangra|sidhu|moose ?wala|diljit|dosanjh|karan aujla|ap dhillon|guru randhawa|jass manak|hardy sandhu|harrdy|b praak|ammy virk|gippy grewal|jassi gill|jaz dhami|mankirt|garry sandhu|parmish|babbu maan)\b|पंजाबी|પંજાબી/,
  ],
  [
    'EDM',
    /\b(edm|electronica?|electro|techno|trance|dubstep|deep house|house music|alan walker|marshmello|martin garrix|avicii|david guetta|tiesto|skrillex|calvin harris|kygo|chainsmokers|zedd|don diablo|nucleya|dj snake)\b/,
  ],
  [
    'Rock & Metal',
    /\b(rock music|hard rock|metal|punk|grunge|linkin park|coldplay|metallica|nirvana|ac\/?dc|guns n|imagine dragons|green day|pink floyd|led zeppelin|local train|bon jovi)\b/,
  ],
  [
    'Classical',
    /\b(classical|raga|raag|hindustani|carnatic|sitar|bansuri|santoor|beethoven|mozart|chopin|einaudi|zakir hussain|ravi shankar)\b/,
  ],
  ['Indie', /\b(indie|prateek kuhad|anuv jain|when chai met|aditya rikhari|jasleen royal|zaeden|ritviz|osho jain|folk)\b/],
  [
    'Old Bollywood',
    /\b(kishore kumar|lata mangeshkar|mangeshkar|mohd\.? rafi|mohammed rafi|mukesh|asha bhosle|r ?d burman|manna dey|hemant kumar|old hindi|old songs?|purane|evergreen|retro)\b|पुराने|पुराना|જૂના|જુના/,
  ],
  [
    'Bollywood',
    /\b(bollywood|hindi|filmi|soundtrack|arijit|pritam|shreya|ghoshal|atif aslam|neha kakkar|jubin|nautiyal|armaan malik|darshan raval|mithoon|vishal|shekhar|a ?r ?rahman|sonu nigam|kk|himesh|kumar sanu|udit narayan|alka yagnik|sunidhi|mohit chauhan|papon|amit trivedi|tanishk|sachin.?jigar|ankit tiwari)\b|बॉलीवुड|हिंदी|हिन्दी|બોલિવૂડ|હિન્દી/,
  ],
  [
    'Pop',
    /\b(pop|taylor swift|ed sheeran|justin bieber|ariana grande|dua lipa|weeknd|adele|bruno mars|shawn mendes|charlie puth|maroon 5|rihanna|billie eilish|katy perry|selena gomez|one direction|sia|bts|shakira|harry styles)\b/,
  ],
  ['R&B & Soul', /\b(r&b|rnb|soul|jazz|funk)\b/],
];
const GN = GENRES.map(g => g[0]);
const GPRIOR = {
  Devotional: { devotional: 1, chill: 0.2 },
  'Garba & Gujarati': { party: 0.65, happy: 0.55, energy: 0.25 },
  'Lo-fi': { chill: 0.85, focus: 0.7 },
  'Ghazal & Sufi': { love: 0.5, sad: 0.45, chill: 0.4 },
  'Hip-Hop': { energy: 0.65, party: 0.3 },
  Punjabi: { party: 0.5, happy: 0.45, energy: 0.3 },
  EDM: { party: 0.65, energy: 0.6 },
  'Rock & Metal': { energy: 0.65 },
  Classical: { focus: 0.75, chill: 0.5 },
  Instrumental: { focus: 0.7, chill: 0.5 },
  Indie: { chill: 0.5, love: 0.3 },
  'Old Bollywood': { love: 0.4, chill: 0.35, happy: 0.2 },
  Bollywood: { love: 0.22, happy: 0.15 },
  Pop: { happy: 0.35, party: 0.25 },
  'R&B & Soul': { chill: 0.45, love: 0.35 },
};
// Words in titles and folders: [strong, weak]
const WORDS = {
  happy: [
    /\b(happy|khushi|khushiyan|masti|badtameez|jashn|celebration|gallan goodiyaan|matargashti)\b/g,
    /\b(smile|sunshine|zindagi|yaar\w*|dosti|friends?|holiday|kudi|mauja|good life)\b/g,
  ],
  sad: [
    /\b(sad|dard|judaa?i|judaiyaan|tanha\w*|bewafa\w*|alvida|aansu|aansoo|channa mereya|hamari adhuri|adhur[ai]|broken|heartbreak|bekhayali|breakup|gham|roy[ae]|rona|tut\w*|toota)\b/g,
    /\b(alone|lonely|cry\w*|tears|goodbye|miss you|bhula\w*|agar tum saath|yaad\w*|phir bhi|khamoshi\w*)\b/g,
  ],
  love: [
    /\b(love|pyaa?r|ishq\w*|mohabb?at|romantic|romance|sanam|kesariya|raabta|valentine|prem|humsafar|saathiya|sajna|sajni)\b/g,
    /\b(dil|jaana?|jaan|tere|tera|teri|tum|tujhe|mahi|heart|kiss|perfect|hawayein|baby|premika)\b/g,
  ],
  party: [
    /\b(party|nach\w*|naach|disco|thumka|kala chashma|daa?ru|mashup|dance|club|bhangra|garba|dandiya|abhi toh)\b/g,
    /\b(dj|remix|beat|floor|shaadi|wedding|dhol|saturday|bass)\b/g,
  ],
  energy: [
    /\b(workout|gym|motivation\w*|sultan|dangal|believer|thunder|eye of the tiger|apna time|chak de|phonk|beast|warrior|champion|zinda)\b/g,
    /\b(power|fire|fight|run|jeet|trap|pump\w*|josh)\b/g,
  ],
  chill: [
    /\b(chill|lo-?fi|slowed|unplugged|acoustic|relax\w*|calm|sleep|sukoon|soothing)\b/g,
    /\b(reverb|soft|rain|baarish|night|raat\w*|moon|ocean|breeze)\b/g,
  ],
  focus: [/\b(focus|study|instrumental|piano|ambient|meditation|concentration)\b/g, /\b(flute|sitar|theme|raag|reading)\b/g],
  devotional: [
    /\b(bhajans?|aarti|arti|chalisa|mantra|hanuman|ganpati|ganesh|om namah|bhakti|swaminarayan|devotional|waheguru|mahadev)\b/g,
    /\b(krishna|shiv|ram|radhe|jai|mata|maula|khwaja|allah|kanha|shyam)\b/g,
  ],
};

// ---------------------------------------------------------------- names
const norm = s =>
  String(s || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '');
const clean = s =>
  String(s || '')
    .replace(/_/g, ' ')
    .replace(/\s*[\(\[]?\s*\b\d{2,3}\s?kbps\b\s*[\)\]]?/gi, ' ')
    .replace(
      /\s*[-–|(\[@]*\s*\b(www\.)?[a-z0-9-]{3,}(\.(com|in|net|org|info|mobi|co|pk|cc|me|link|site|fm|se|top|xyz|guru|click|biz|live|wap))+\b\s*[\)\]]?/gi,
      ' ',
    )
    .replace(/\b(dj ?hungama|dj ?maza|pagal ?world|mr-?jatt|songs ?pk|dj ?punjab|webmusic|raag ?tune|djjohal)\b/gi, ' ')
    .replace(/\(\s*\)|\[\s*\]/g, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s\-–.|]+|[\s\-–|]+$/g, '');
function parseFilename(name) {
  const raw = name.replace(/\.[^/.]+$/, '');
  let base = raw
    .replace(/_/g, ' ')
    .replace(/^\s*\[[^\]]*\]\s*(?=\S)/, '')
    .replace(/^(?:0\d{0,2}(?=\D)\s*[._)-]*\s*|\d{1,3}\s*[._)]+\s*|\d{1,3}\s+-\s+|\d{1,3}-(?=\p{L}))(?=.*\p{L})/u, '')
    .replace(/\s*\[[^\]]*\]\s*/g, ' ');
  base = clean(base);
  let title = base,
    artist = '';
  const al = base.match(/^(.+?) - \d{1,3} - (.+)$/);
  if (al) return { title: al[2].trim(), artist: al[1].trim() };
  // "Prince - Kaun Hoon Main - INSTRUMENTAL - Piano": the last two say what kind of recording it is, not who made it
  const kind = [];
  let by = '',
    p = base
      .split(' - ')
      .map(x => x.trim())
      .filter(Boolean);
  p = p.filter((x, i) => {
    const m = i && x.match(KIND);
    if (!m) return true;
    if (!/audio|video|lyric|full/i.test(m[1])) kind.push(m[1][0].toUpperCase() + m[1].slice(1).toLowerCase());
    if (m[2]) by = m[2].trim();
    return false;
  });
  if (p.length) {
    title = p[0];
    artist = p.slice(1).join(' - ');
    if (p.length === 2 && kind.some(k => TUNE.test(k)) && !p.some(x => STARS.test(x))) {
      title = p.join(' - ');
      artist = '';
    }
    if (by) artist = by;
    const k = kind.filter(x => !title.toLowerCase().includes(x.toLowerCase()));
    if (k.length) title += ` (${k.join(', ')})`;
  }
  return { title: title || raw, artist };
}
const TUNE = /^(instrumental|piano|guitar|gitar|flute|bansuri|violin|sitar|santoor|saxophone|sax|harmonium|karaoke|bgm|theme)$/i;
const KIND =
  /^(?:(?:full|new|best|hindi|bollywood|pure|soft|official|original) )*(instrumental|piano|guitar|gitar|flute|bansuri|violin|sitar|santoor|saxophone|sax|harmonium|karaoke|bgm|theme|ringtone|unplugged|cover|remix|reprise|lo-?fi|slowed|acoustic|audio|video|lyrical|lyrics|full song)(?: (?:songs?|music|version|cover|theme|mix|track|video|audio|(?:and|&|\+) reverb))*(?: by (.+))?$/i;
const STARS =
  /^(arijit singh|atif aslam|shreya ghoshal|neha kakkar|jubin nautiyal|armaan malik|darshan raval|sonu nigam|kk|badshah|honey singh|yo yo honey singh|divine|emiway( bantai)?|raftaar|diljit dosanjh|guru randhawa|b praak|ap dhillon|sidhu moose ?wala|karan aujla|a\.? ?r\.? ?rahman|kishore kumar|lata mangeshkar|mohd\.? rafi|mohammed rafi|kinjal dave|geeta rabari|alan walker|marshmello|ed sheeran|justin bieber|taylor swift|eminem|coldplay|imagine dragons|maroon 5|bruno mars|the weeknd|dua lipa|shakira|rihanna|adele|avicii|the chainsmokers|linkin park)\b/i;
function untangle(tracks) {
  // most files are "Title - Artist", but some are the other way round
  const L = new Map(),
    R = new Map(),
    up = (m, k) => m.set(k, (m.get(k) || 0) + 1);
  for (const t of tracks)
    if (t.artist) {
      up(L, norm(t.title));
      up(R, norm(t.artist));
    }
  for (const t of tracks)
    if (t.artist) {
      const l = norm(t.title),
        r = norm(t.artist);
      if ((STARS.test(t.title) && !STARS.test(t.artist)) || (L.get(l) >= 4 && L.get(l) > 2 * (R.get(r) || 0) && !STARS.test(t.artist)))
        [t.title, t.artist] = [t.artist, t.title];
    }
}
const guessGenre = t => {
  const s = ' ' + String(t).normalize('NFC').toLowerCase().replace(/[_.]/g, ' ') + ' ';
  for (const [g, re] of GENRES) if (re.test(s)) return g;
  return '';
};
const ID3G = [
  '',
  '',
  'Country',
  'EDM',
  '',
  '',
  '',
  'Hip-Hop',
  'R&B & Soul',
  'Rock & Metal',
  '',
  '',
  '',
  'Pop',
  'R&B & Soul',
  'Hip-Hop',
  '',
  'Rock & Metal',
  'EDM',
  '',
  '',
  '',
  '',
  '',
  'Bollywood',
];
ID3G[31] = ID3G[35] = ID3G[52] = 'EDM';
ID3G[32] = 'Classical';
ID3G[33] = 'Instrumental';
ID3G[80] = 'Indie';
function tagGenre(s) {
  // the genre tag inside the file. Often junk, so only clear answers count.
  s = String(s || '').trim();
  const m = s.match(/^\(?(\d{1,3})\)?$/);
  if (m) {
    const g = ID3G[+m[1]] || '';
    return GN.includes(g) ? g : '';
  }
  const l = s.toLowerCase().replace(/^\(\d+\)/, '');
  if (/https?:|www\.|\.(com|in|net|co)\b/.test(l)) return '';
  if (/\b(house|dance|electro|edm|techno|trance|dubstep|drum)/.test(l)) return 'EDM';
  if (/\brock\b/.test(l)) return 'Rock & Metal';
  if (/\bindian\b/.test(l)) return 'Bollywood';
  return guessGenre(l);
}

// ---------------------------------------------------------------- what the ear heard
const MSD = [
  'rock',
  'pop',
  'alternative',
  'indie',
  'electronic',
  'female vocalists',
  'dance',
  '00s',
  'alternative rock',
  'jazz',
  'beautiful',
  'metal',
  'chillout',
  'male vocalists',
  'classic rock',
  'soul',
  'indie rock',
  'Mellow',
  'electronica',
  '80s',
  'folk',
  '90s',
  'chill',
  'instrumental',
  'punk',
  'oldies',
  'blues',
  'hard rock',
  'ambient',
  'acoustic',
  'experimental',
  'female vocalist',
  'guitar',
  'Hip-Hop',
  '70s',
  'party',
  'country',
  'easy listening',
  'sexy',
  'catchy',
  'funk',
  'electro',
  'heavy metal',
  'Progressive rock',
  '60s',
  'rnb',
  'indie pop',
  'sad',
  'House',
  'happy',
];
const MTT = [
  'guitar',
  'classical',
  'slow',
  'techno',
  'strings',
  'drums',
  'electronic',
  'rock',
  'fast',
  'piano',
  'ambient',
  'beat',
  'violin',
  'vocal',
  'synth',
  'female',
  'indian',
  'opera',
  'male',
  'singing',
  'vocals',
  'no vocals',
  'harpsichord',
  'loud',
  'quiet',
  'flute',
  'woman',
  'male vocal',
  'no vocal',
  'pop',
  'soft',
  'sitar',
  'solo',
  'man',
  'classic',
  'choir',
  'voice',
  'new age',
  'dance',
  'male voice',
  'female vocal',
  'beats',
  'harp',
  'cello',
  'no voice',
  'weird',
  'country',
  'metal',
  'female voice',
  'choral',
];
const DSP = ['lufs', 'beat', 'onsets', 'bright', 'major', 'tempo'];
const DIM = [...MSD.map(t => 's:' + t), ...MTT.map(t => 't:' + t), ...DSP.map(t => 'd:' + t)],
  DI = Object.fromEntries(DIM.map((d, i) => [d, i])),
  ND = DIM.length;
/*PRIOR*/ const PMU = [
    -2.7, -2.9, -3.4, -3.2, -2.6, -2.8, -4.2, -4.7, -4.8, -2.1, -4.2, -5.2, -3.7, -4.8, -4.3, -3.9, -4.6, -4.2, -3.8, -4.5, -3.3, -4.7,
    -4.5, -2.9, -5.5, -4.2, -3.7, -5.4, -3.5, -4.2, -3.5, -4.9, -4.4, -4.9, -4.7, -5.6, -4.2, -4.3, -5.5, -5.9, -4.8, -4.5, -5.6, -4.1,
    -4.6, -5.1, -5.1, -5.2, -4.9, -5.9, -2.4, -2.7, -2.4, -3.7, -3, -3.2, -3.6, -5, -3.4, -3.2, -4.5, -3.6, -4, -4, -4, -4.2, -4.7, -4.9,
    -4.6, -4.4, -4.3, -3.2, -4.9, -5.4, -3.9, -4.6, -4.6, -4.8, -3.3, -4.7, -3.8, -5.3, -4.1, -4.9, -4.5, -5.5, -4.6, -5.1, -5.1, -4.9,
    -4.9, -4.6, -4.9, -5, -3.9, -4.8, -5, -5.9, -5.1, -5.6, -11, 0.4, 4.6, 0.3, 0, 0.2,
  ],
  PSD = [
    0.7, 0.6, 0.5, 0.8, 1.6, 0.8, 1.4, 0.5, 0.5, 1.5, 0.8, 0.8, 1, 0.7, 1, 1, 0.6, 0.8, 1.4, 0.6, 1.4, 0.6, 0.7, 1.5, 0.7, 1.6, 1.6, 0.7,
    1.4, 1.1, 1, 0.7, 0.8, 1.3, 0.8, 0.7, 1.5, 1.1, 0.7, 0.2, 1.1, 1.5, 0.6, 1, 1.1, 1.2, 0.9, 0.6, 1.3, 0.1, 1.9, 2.4, 1.3, 2.4, 1.9, 1.7,
    1.9, 1.1, 1.2, 1.8, 1.4, 2.2, 2.4, 1.6, 1.6, 1.6, 1.3, 1.5, 1.4, 1.5, 1.4, 0.6, 1.6, 0.7, 1.4, 1.4, 1.6, 1.4, 0.6, 1.3, 1.2, 1, 1.3,
    1.3, 1.7, 0.8, 1.4, 0.9, 1.7, 1.2, 1.4, 2, 1.5, 1.6, 0.6, 0.9, 1.2, 0.3, 1.2, 0.6, 4, 0.2, 0.9, 0.1, 0.2, 0.2,
  ];
// How each feeling reads in the network's answers. Every input is measured against your own library first.
const RECIPE = {
  A: {
    's:dance': 0.5,
    's:party': 0.6,
    's:House': 0.35,
    's:electro': 0.3,
    's:metal': 0.4,
    's:hard rock': 0.4,
    's:punk': 0.4,
    's:Hip-Hop': 0.3,
    's:catchy': 0.2,
    's:funk': 0.2,
    's:Mellow': -0.6,
    's:chill': -0.3,
    's:chillout': -0.25,
    's:ambient': -0.4,
    's:acoustic': -0.4,
    's:easy listening': -0.3,
    's:sad': -0.4,
    's:beautiful': -0.35,
    't:fast': 0.6,
    't:loud': 0.5,
    't:beat': 0.45,
    't:beats': 0.25,
    't:drums': 0.4,
    't:techno': 0.35,
    't:dance': 0.4,
    't:slow': -0.7,
    't:quiet': -0.6,
    't:soft': -0.6,
    't:ambient': -0.35,
    't:solo': -0.3,
    't:piano': -0.2,
    'd:lufs': 0.9,
    'd:onsets': 0.6,
    'd:beat': 0.3,
    'd:bright': 0.35,
    'd:tempo': 0.3,
  },
  V: {
    's:happy': 0.9,
    's:party': 0.6,
    's:dance': 0.4,
    's:catchy': 0.5,
    's:funk': 0.4,
    's:pop': 0.3,
    's:soul': 0.15,
    's:60s': 0.2,
    's:oldies': 0.2,
    's:House': 0.2,
    's:indie pop': 0.2,
    's:sad': -0.9,
    's:Mellow': -0.25,
    's:metal': -0.4,
    's:heavy metal': -0.3,
    's:ambient': -0.35,
    's:experimental': -0.35,
    's:Progressive rock': -0.2,
    't:dance': 0.3,
    't:pop': 0.3,
    't:fast': 0.25,
    't:country': 0.2,
    't:slow': -0.35,
    't:weird': -0.35,
    't:quiet': -0.2,
    't:ambient': -0.2,
    'd:major': 0.75,
    'd:tempo': 0.3,
    'd:beat': 0.2,
  },
  happy: {
    's:happy': 1,
    's:catchy': 0.45,
    's:pop': 0.3,
    's:party': 0.35,
    's:indie pop': 0.2,
    's:funk': 0.25,
    's:sad': -0.5,
    't:slow': -0.35,
    's:ambient': -0.25,
    's:metal': -0.3,
    't:pop': 0.25,
    't:fast': 0.2,
    'd:major': 0.6,
    'd:tempo': 0.25,
    'd:beat': 0.2,
  },
  sad: {
    's:sad': 1,
    's:Mellow': 0.4,
    's:beautiful': 0.3,
    't:slow': 0.4,
    't:soft': 0.25,
    's:acoustic': 0.2,
    's:party': -0.35,
    's:dance': -0.35,
    's:happy': -0.3,
    't:fast': -0.3,
    't:beat': -0.25,
    'd:major': -0.45,
    'd:lufs': -0.3,
    'd:onsets': -0.3,
  },
  love: {
    's:sexy': 0.45,
    's:beautiful': 0.55,
    's:soul': 0.3,
    's:rnb': 0.35,
    's:female vocalists': 0.25,
    's:male vocalists': 0.15,
    's:Mellow': 0.25,
    's:easy listening': 0.25,
    't:vocal': 0.2,
    't:soft': 0.25,
    't:singing': 0.2,
    's:metal': -0.4,
    't:techno': -0.35,
    's:instrumental': -0.3,
    't:no vocals': -0.25,
    't:loud': -0.25,
    's:experimental': -0.3,
  },
  party: {
    's:party': 0.8,
    's:dance': 0.7,
    's:House': 0.35,
    's:electro': 0.3,
    't:beat': 0.4,
    't:dance': 0.35,
    't:techno': 0.25,
    't:fast': 0.2,
    's:catchy': 0.2,
    't:slow': -0.45,
    's:sad': -0.3,
    's:acoustic': -0.35,
    's:folk': -0.25,
    'd:beat': 0.45,
    'd:lufs': 0.45,
    'd:tempo': 0.15,
  },
  energy: {
    's:metal': 0.4,
    's:hard rock': 0.4,
    's:punk': 0.3,
    's:Hip-Hop': 0.4,
    't:fast': 0.45,
    't:loud': 0.5,
    't:beat': 0.4,
    't:drums': 0.35,
    's:electro': 0.2,
    's:Mellow': -0.5,
    't:quiet': -0.45,
    't:soft': -0.45,
    's:acoustic': -0.4,
    't:slow': -0.35,
    's:beautiful': -0.3,
    'd:lufs': 0.6,
    'd:onsets': 0.45,
    'd:bright': 0.3,
  },
  chill: {
    's:chill': 0.7,
    's:chillout': 0.7,
    's:Mellow': 0.45,
    's:easy listening': 0.35,
    's:acoustic': 0.25,
    't:soft': 0.35,
    't:ambient': 0.2,
    't:slow': 0.3,
    's:metal': -0.4,
    't:loud': -0.35,
    't:fast': -0.35,
    's:punk': -0.25,
    's:hard rock': -0.3,
    'd:lufs': -0.3,
    'd:onsets': -0.35,
  },
  focus: {
    's:instrumental': 0.8,
    's:ambient': 0.4,
    't:no vocals': 0.4,
    't:no vocal': 0.35,
    't:piano': 0.2,
    't:classical': 0.25,
    's:chillout': 0.2,
    't:vocal': -0.6,
    't:singing': -0.4,
    't:vocals': -0.4,
    's:party': -0.35,
    't:loud': -0.3,
    's:female vocalists': -0.25,
  },
  devotional: {
    't:indian': 0.6,
    't:choir': 0.3,
    't:choral': 0.35,
    't:sitar': 0.2,
    't:flute': 0.2,
    's:folk': 0.25,
    's:electronic': -0.3,
    's:Hip-Hop': -0.4,
    's:metal': -0.3,
    's:dance': -0.3,
  },
};
const EARW = { happy: 0.62, sad: 0.62, love: 0.42, party: 0.7, energy: 0.7, chill: 0.68, focus: 0.66, devotional: 0.16 }; // how far to trust hearing over names
const RK = Object.keys(RECIPE),
  RV = RK.map(k => {
    const w = new Float32Array(ND);
    let s = 0;
    for (const d in RECIPE[k]) {
      if (!(d in DI)) throw Error('unknown ' + d);
      w[DI[d]] = RECIPE[k][d];
      s += RECIPE[k][d] ** 2;
    }
    return w.map(v => v / Math.sqrt(s));
  });
const phi = z => 1 / (1 + Math.exp(-1.702 * z)); // normal curve, close enough
// Tag strength is stored as one byte each: 0..255 for log-odds -6..4
const packV = (a, b) => {
  const o = new Uint8Array(100),
    q = p => {
      p = clamp(p, 1e-4, 0.982);
      return clamp(Math.round((Math.log(p / (1 - p)) + 6) * 25.5), 0, 255);
    };
  for (let i = 0; i < 50; i++) {
    o[i] = q(a[i]);
    o[50 + i] = q(b[i]);
  }
  return o;
};
const b64 = u => {
    let s = '';
    for (const c of u) s += String.fromCharCode(c);
    return btoa(s);
  },
  unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

const DEF = '';
const Brain = {
  tracks: [],
  map: new Map(),
  info: {},
  ear: {},
  favs: new Set(),
  events: [],
  rev: 0,
  erev: 0,
  touch() {
    this.rev++;
    this._m = null;
    this._v = new Map();
  },
  setLibrary(t, m, info, ear, favs) {
    this.tracks = t;
    this.map = m;
    this.info = info;
    this.ear = ear;
    this.favs = new Set(favs);
    this.hear();
    this.touch();
  },
  // ---- hearing: standardise against the library, then read moods off
  hear() {
    this.erev++;
    this._sim = new Map();
    const L = this.tracks.filter(t => this.ear[t.id]?.v),
      n = L.length;
    this.n = n;
    this.ix = new Map();
    if (!n) {
      this.Z = null;
      return;
    }
    const X = new Float32Array(n * ND);
    L.forEach((t, i) => {
      const e = this.ear[t.id],
        u = e.v,
        r = i * ND;
      for (let d = 0; d < 100; d++) X[r + d] = u[d] / 25.5 - 6;
      X[r + 100] = clamp(e.l, -32, -6);
      X[r + 101] = e.t;
      X[r + 102] = e.o;
      X[r + 103] = e.r;
      X[r + 104] = e.m;
      X[r + 105] = Math.log2(clamp(e.b || 105, 60, 185) / 105);
      this.ix.set(t.id, i);
    });
    const std = (X, D, mu0, sd0, n0) => {
      const mu = new Float32Array(D),
        sd = new Float32Array(D);
      for (let d = 0; d < D; d++) {
        let s = 0,
          q = 0;
        for (let i = 0; i < n; i++) s += X[i * D + d];
        const m = s / n;
        for (let i = 0; i < n; i++) q += (X[i * D + d] - m) ** 2;
        const w = n / (n + n0);
        mu[d] = w * m + (1 - w) * mu0(d);
        sd[d] = Math.sqrt((w * q) / n + (1 - w) * sd0(d) ** 2 + w * (1 - w) * (m - mu0(d)) ** 2) + 1e-3;
      }
      for (let i = 0; i < n; i++) for (let d = 0; d < D; d++) X[i * D + d] = clamp((X[i * D + d] - mu[d]) / sd[d], -3, 3);
    };
    std(
      X,
      ND,
      d => PMU[d],
      d => PSD[d],
      25,
    );
    const R = RK.length,
      Y = new Float32Array(n * R);
    for (let i = 0; i < n; i++)
      for (let k = 0; k < R; k++) {
        let s = 0;
        const w = RV[k];
        for (let d = 0; d < ND; d++) if (w[d]) s += w[d] * X[i * ND + d];
        Y[i * R + k] = s;
      }
    std(
      Y,
      R,
      () => 0,
      () => 1.6,
      25,
    );
    this.Y = Y;
    const Z = new Float32Array(n * ND);
    for (let i = 0; i < n; i++) {
      let s = 0;
      for (let d = 0; d < ND; d++) {
        const v = X[i * ND + d] * (d < 50 ? 1 : d < 100 ? 0.8 : 1.3);
        Z[i * ND + d] = v;
        s += v * v;
      }
      s = 1 / Math.sqrt(s + 1e-6);
      for (let d = 0; d < ND; d++) Z[i * ND + d] *= s;
    }
    this.Z = Z;
  },
  heard1(id, k) {
    const i = this.ix.get(id);
    return i === undefined ? null : this.Y[i * RK.length + RK.indexOf(k)];
  },
  sims(id) {
    // how alike every analysed song sounds, -1..1
    const i = this.ix.get(id);
    if (i === undefined) return null;
    let r = this._sim.get(id);
    if (r) return r;
    const Z = this.Z,
      n = this.n;
    r = new Float32Array(n);
    const a = i * ND;
    for (let j = 0; j < n; j++) {
      let s = 0;
      const b = j * ND;
      for (let d = 0; d < ND; d++) s += Z[a + d] * Z[b + d];
      r[j] = s;
    }
    if (this._sim.size > 600) this._sim.delete(this._sim.keys().next().value);
    this._sim.set(id, r);
    return r;
  },
  earGenre(id) {
    const i = this.ix.get(id);
    if (i === undefined) return '';
    const p = t => {
        const e = this.ear[id].v[t];
        const l = e / 25.5 - 6;
        return 1 / (1 + Math.exp(-l));
      },
      s = t => p(MSD.indexOf(t)),
      m = t => p(50 + MTT.indexOf(t));
    if (s('Hip-Hop') > 0.3) return 'Hip-Hop';
    if (s('House') + s('dance') + s('electro') > 0.55) return 'EDM';
    if (s('metal') + s('hard rock') + s('heavy metal') + s('punk') > 0.6) return 'Rock & Metal';
    if (m('classical') > 0.5 && m('violin') + m('strings') + m('piano') > 0.5) return 'Classical';
    return '';
  },
  genre(t) {
    const x = this.info[t.id] || DEF;
    return x.ug || t.g0 || x.g || (t.g1 ??= this.earGenre(t.id));
  },
  sayHeard(id) {
    // a few plain words for the song page
    const i = this.ix.get(id);
    if (i === undefined) return [];
    const o = [],
      v = t => this.ear[id].v[DI[t]] / 25.5 - 6,
      A = this.heard1(id, 'A'),
      V = this.heard1(id, 'V');
    o.push(A > 0.9 ? 'Intense' : A > 0.25 ? 'Lively' : A > -0.45 ? 'Medium energy' : A > -1.1 ? 'Soft' : 'Very soft');
    if (V > 0.8) o.push('bright');
    else if (V < -0.8) o.push('low');
    const voc = Math.max(v('t:female'), v('t:female vocal'), v('s:female vocalists') + 0.4),
      mal = Math.max(v('t:male'), v('t:male vocal'), v('s:male vocalists') + 0.4),
      no = Math.max(v('t:no vocals'), v('s:instrumental'));
    if (Math.max(voc, mal) > -1.6) o.push(voc > mal ? 'female voice' : 'male voice');
    else if (no > -1.7) o.push('no voice');
    const ins = ['guitar', 'piano', 'strings', 'flute', 'sitar', 'synth'].map(k => [v('t:' + k), k]).sort((a, b) => b[0] - a[0])[0];
    if (ins[0] > -1.1) o.push(ins[1]);
    return o;
  },
  // ---- mood of a song, 0..1 per mood. Your own tag always wins.
  mood(t) {
    let v = this._v.get(t.id);
    if (v) return v;
    v = {};
    const x = this.info[t.id] || DEF,
      pr = GPRIOR[this.genre(t)] || DEF,
      i = this.ix?.get(t.id),
      R = RK.length;
    const s = (t.title + ' ' + t.artist + ' ' + (t.folder === '/' ? '' : t.folder)).toLowerCase().replace(/[_.\/]/g, ' ');
    for (const k of MK) {
      const a = (s.match(WORDS[k][0]) || '').length,
        b = (s.match(WORDS[k][1]) || '').length,
        w = Math.min(0.85, (a ? 0.6 + 0.12 * (a - 1) : 0) + (b ? 0.2 + 0.06 * (b - 1) : 0)),
        p = 1 - (1 - w) * (1 - 0.8 * (pr[k] || 0));
      if (i === undefined) v[k] = p;
      else {
        const e = 1 / (1 + Math.exp(-1.7 * (this.Y[i * R + RK.indexOf(k)] - 0.55))),
          W = EARW[k];
        v[k] = clamp((1 - W) * p + W * e + 0.3 * p * e);
      }
    }
    if (this.genre(t) === 'Devotional') for (const k of MK) if (k !== 'devotional') v[k] *= k === 'chill' ? 0.75 : 0.4; // a cheerful bhajan still does not belong in a party list
    const l = this.learned().get(t.id);
    if (l) for (const k in l) v[k] = clamp(v[k] + clamp(l[k] * 0.3, -0.6, 0.6));
    if (x.um?.length) for (const k of MK) v[k] = x.um.includes(k) ? 1 : v[k] * 0.15;
    this._v.set(t.id, v);
    return v;
  },
  topMood(t, min = 0.34) {
    const v = this.mood(t);
    let b = '',
      s = min;
    for (const k of MK)
      if (v[k] > s) {
        s = v[k];
        b = k;
      }
    return b;
  },
  learned() {
    if (this._l && this._lr === this.rev) return this._l;
    const m = new Map();
    for (const e of this.events)
      if (e.m && e.ms === 'you') {
        const o = m.get(e.id) || {};
        o[e.m] = (o[e.m] || 0) + this.value(e);
        m.set(e.id, o);
      }
    this._l = m;
    this._lr = this.rev;
    return m;
  },
  // ---- a place on the mood map. x: soft to intense, y: low to bright, k: how sure we are
  place(t) {
    const v = this.mood(t),
      x = this.info[t.id] || DEF,
      i = this.ix?.get(t.id);
    let sx = 0,
      sy = 0,
      w = 0;
    for (const k of MK) {
      const q = v[k] * v[k] * v[k];
      sx += q * MOODS[k].x;
      sy += q * MOODS[k].y;
      w += q;
    }
    let h = 2166136261;
    for (let c = 0; c < t.id.length; c++) h = Math.imul(h ^ t.id.charCodeAt(c), 16777619);
    const r1 = ((h >>> 0) % 1000) / 1000 - 0.5,
      r2 = ((Math.imul(h, 48271) >>> 0) % 1000) / 1000 - 0.5;
    let px = 0.5,
      py = 0.5,
      k = clamp(w * 3, 0, 0.6);
    if (w > 1e-4) {
      const q = clamp(w * 6);
      px = (1 - q) * 0.5 + (q * sx) / w;
      py = (1 - q) * 0.5 + (q * sy) / w;
    }
    if (i !== undefined) {
      k = 1;
      if (!x.um?.length) {
        const R = RK.length;
        px = 0.45 * px + 0.55 * (0.05 + 0.9 * phi(this.Y[i * R]));
        py = 0.45 * py + 0.55 * (0.05 + 0.9 * phi(this.Y[i * R + 1]));
      }
    }
    const j = i !== undefined ? 0.07 : 0.2;
    return { x: clamp(px + r1 * j, 0.02, 0.98), y: clamp(py + r2 * j * 1.2, 0.03, 0.97), k };
  },
  nearMood(x, y) {
    return MK.map(k => [Math.hypot(x - MOODS[k].x, (y - MOODS[k].y) * 0.8), k]).sort((a, b) => a[0] - b[0]);
  },
  // ---- listening history
  heard(e) {
    return e.s >= 30 || (e.d && e.s / e.d >= 0.5);
  },
  heardIds() {
    if (this._hr === this.rev && this._h) return this._h;
    const s = new Set();
    for (const e of this.events) if (this.heard(e)) s.add(e.id);
    this._h = s;
    this._hr = this.rev;
    return s;
  },
  value(e) {
    if (e.o === 'bounce') return 0;
    if (e.o === 'complete') return e.r ? 1.4 : 1;
    const p = e.d ? e.s / e.d : 0;
    if (e.o === 'skip') return p < 0.2 ? -1.2 : -0.8;
    return p > 0.5 ? 0.5 : 0.1;
  },
  ctx(e, c) {
    const d = new Date(e.t);
    let dh = Math.abs(d.getHours() + d.getMinutes() / 60 - c.hour);
    dh = Math.min(dh, 24 - dh);
    const m = c.mood && e.m ? (c.mood === e.m ? 1.4 : 0.3) : 0.75;
    return (0.2 + 0.8 * Math.exp((-dh * dh) / 14)) * m * Math.pow(0.5, (c.now - e.t) / (60 * 864e5));
  },
  model(c) {
    const key = [c.hour, c.mood, this.rev, this.erev].join('|');
    if (this._m?.key === key) return this._m;
    const T = new Map(),
      A = new Map(),
      G = new Map(),
      add = (M, k, v, w) => {
        if (!k) return;
        const o = M.get(k) || { s: 0, w: 0 };
        o.s += v * w;
        o.w += w;
        M.set(k, o);
      },
      last = new Map(),
      plays = new Map(),
      day = new Map(),
      skips = new Map();
    for (const e of this.events) {
      const v = this.value(e),
        w = this.ctx(e, c),
        t = this.map.get(e.id);
      if (v) add(T, e.id, v, w);
      if (t && v) {
        add(A, norm(t.artist), v, w);
        add(G, this.genre(t), v, w);
      }
      if (e.o !== 'bounce') last.set(e.id, Math.max(last.get(e.id) || 0, e.t));
      if (e.o === 'complete') plays.set(e.id, (plays.get(e.id) || 0) + 1);
      if (e.o === 'skip') skips.set(e.id, (skips.get(e.id) || 0) + 1);
      if (c.now - e.t < 864e5 && e.o !== 'bounce') day.set(e.id, (day.get(e.id) || 0) + 1);
    }
    // Sounds-like: songs that resemble what you finish in this situation rise, those resembling your skips sink.
    let Q = null;
    if (this.n) {
      const top = [...T]
        .filter(([i]) => this.ix.has(i))
        .sort((a, b) => b[1].w - a[1].w)
        .slice(0, 400);
      for (const f of this.favs) if (!T.has(f) && this.ix.has(f) && top.length < 500) top.push([f, { s: 0.35, w: 0.4 }]);
      if (top.length) {
        const n = this.n,
          s = new Float32Array(n),
          w = new Float32Array(n);
        for (const [id, o] of top) {
          const r = this.sims(id);
          for (let j = 0; j < n; j++) {
            const q = r[j] - 0.15;
            if (q > 0) {
              const k = q * q * q * 1.6;
              s[j] += k * o.s;
              w[j] += k * o.w;
            }
          }
        }
        Q = new Float32Array(n);
        for (let j = 0; j < n; j++) Q[j] = s[j] / (w[j] + 0.12);
      }
    }
    return (this._m = { key, T, A, G, Q, last, plays, day, skips });
  },
  aff(M, k, p) {
    const o = M.get(k);
    return o ? o.s / (o.w + p) : 0;
  },
  sound(id, M) {
    const i = this.ix?.get(id);
    return M.Q && i !== undefined ? M.Q[i] : 0;
  },
  score(t, c, M) {
    let s =
      2.2 * this.aff(M.T, t.id, 0.7) +
      0.8 * this.aff(M.A, norm(t.artist), 2) +
      0.7 * this.aff(M.G, this.genre(t), 3) +
      1.3 * this.sound(t.id, M);
    if (c.mood) s += 2.4 * this.mood(t)[c.mood];
    if (this.favs.has(t.id)) s += 0.45;
    const last = M.last.get(t.id);
    if (last) {
      const d = (c.now - last) / 864e5;
      s -= 1.25 * Math.exp(-d / 3.2);
      if (d < 0.125) s -= 0.9;
    } else s += 0.1;
    return s - 0.3 * (M.day.get(t.id) || 0);
  },
  why(t, c, M) {
    const p = M.plays.get(t.id) || 0,
      g = this.genre(t);
    if (this.aff(M.T, t.id, 0.7) > 0.3 && p > 1) return `You finish this ${slot(c.hour).say}`;
    if (this.favs.has(t.id)) return 'One of your favorites';
    if (this.sound(t.id, M) > 0.3) {
      let b = null,
        bs = 0.35;
      const i = this.ix.get(t.id);
      for (const [id, o] of M.T)
        if (o.s > 0.3 && id !== t.id) {
          const r = this.sims(id);
          if (r && r[i] > bs) {
            bs = r[i];
            b = id;
          }
        }
      const o = b && this.map.get(b);
      if (o) return `Sounds like ${o.title}`;
    }
    if (t.artist && this.aff(M.A, norm(t.artist), 2) > 0.25) return `You like ${t.artist}`;
    if (c.mood && this.mood(t)[c.mood] >= 0.45) return `Fits ${MOODS[c.mood].n.toLowerCase()}`;
    if (g && this.aff(M.G, g, 3) > 0.2) return `You like ${g}`;
    return M.last.has(t.id) ? g || '' : 'New to you';
  },
  // Mostly songs you already like, plus a share you have not heard that should suit you. Without that share it would go stale.
  blend(pool, c, n, seed, share = 0.3) {
    const M = this.model(c),
      un = pool.filter(t => !M.last.has(t.id)),
      kn = pool.filter(t => M.last.has(t.id)),
      k = Math.min(un.length, Math.max(Math.round(n * share), n - kn.length)),
      a = this.pick(kn, c, n - k, seed),
      b = this.pick(un, c, k, seed + 'n'),
      out = [];
    const every = b.length ? (a.length + b.length) / b.length : 1e9;
    let j = 0;
    for (let i = 0; out.length < a.length + b.length; i++) {
      const useB = b.length && j < b.length && ((i + 1) % Math.max(1, Math.round(every)) === 0 || out.length - j >= a.length);
      out.push(useB ? b[j++] : a[out.length - j]);
    }
    return out;
  },
  pick(pool, c, n, seed, scorer, noise = 0.45) {
    const M = this.model(c),
      r = rng(seed),
      sc = scorer || (t => this.score(t, c, M)),
      arr = pool.map(t => [sc(t, M) + r() * noise, t]).sort((a, b) => b[0] - a[0]),
      out = [],
      cnt = {},
      seen = new Set(),
      rest = [];
    for (const [, t] of arr) {
      const a = norm(t.artist),
        k = norm(t.title) + '|' + a;
      if (seen.has(k)) continue;
      if (a && (cnt[a] || 0) >= 4) {
        rest.push(t);
        continue;
      }
      seen.add(k);
      if (a) cnt[a] = (cnt[a] || 0) + 1;
      out.push(t);
      if (out.length >= n) break;
    }
    for (const t of rest) {
      if (out.length >= Math.min(n, pool.length)) break;
      out.push(t);
    }
    return out;
  },
  // Order songs so energy, tempo and key move gently, and the same singer is not twice in a row. The best pick stays first.
  flow(l, seed) {
    if (l.length < 3) return l;
    const f = t => {
        const e = this.ear[t.id],
          p = t.pos || this.place(t);
        return { x: p.x, y: p.y, b: e?.b || 0, k: e ? e.k : -1, a: norm(t.artist) };
      },
      F = new Map(l.map(t => [t, f(t)])),
      out = [l[0]],
      left = l.slice(1),
      r = rng(seed + 'f');
    while (left.length) {
      const a = F.get(out.at(-1));
      let bi = 0,
        bs = 1e9;
      left.forEach((t, i) => {
        const b = F.get(t);
        let d = Math.abs(a.x - b.x) * 2.2 + Math.abs(a.y - b.y) * 1.2 + i * 0.028 + r() * 0.12;
        if (a.b && b.b) {
          const q = Math.abs(Math.log2(a.b / b.b));
          d += Math.min(q, Math.abs(q - 1) + 0.1) * 1.1;
        }
        if (a.k >= 0 && b.k >= 0) d += fifths(a.k, b.k) * 0.045;
        if (a.a && a.a === b.a) d += 1.4;
        if (d < bs) {
          bs = d;
          bi = i;
        }
      });
      out.push(left.splice(bi, 1)[0]);
    }
    return out;
  },
  // Which mood you usually want at this hour. null until there is enough to go on.
  usual(hour, now) {
    const s = {};
    let n = 0,
      w = 0;
    for (const e of this.events) {
      const t = this.map.get(e.id);
      if (!t) continue;
      const v = this.value(e);
      if (!v) continue;
      const k = this.ctx(e, { hour, now, mood: '' });
      if (k < 0.35) continue;
      n++;
      w += k;
      if (e.m && e.ms === 'you') s[e.m] = (s[e.m] || 0) + Math.max(0, v) * k * 1.2;
      const mv = this.mood(t);
      for (const m of MK) if (mv[m] > 0.35) s[m] = (s[m] || 0) + v * k * mv[m];
    }
    if (n < 8) return null;
    const b = Object.entries(s).sort((a, b) => b[1] - a[1])[0];
    return b && b[1] / w > 0.12 ? b[0] : null;
  },
};
const fifths = (a, b) => {
  const f = k => {
    const maj = k & 1,
      r = k >> 1;
    return ((maj ? r : (r + 3) % 12) * 7) % 12;
  };
  let d = Math.abs(f(a) - f(b));
  return Math.min(d, 12 - d) + ((a & 1) !== (b & 1) ? 0.5 : 0);
};
function rng(seed) {
  let h = 2166136261;
  for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h += 0x6d2b79f5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function slot(h) {
  return h < 5
    ? { k: 'late', n: 'Late night', say: 'late at night' }
    : h < 12
      ? { k: 'morning', n: 'Morning', say: 'in the morning' }
      : h < 17
        ? { k: 'afternoon', n: 'Afternoon', say: 'in the afternoon' }
        : h < 21
          ? { k: 'evening', n: 'Evening', say: 'in the evening' }
          : { k: 'night', n: 'Night', say: 'at night' };
}

// ---------------------------------------------------------------- "right now I am not happy": English, Hinglish, some Hindi and Gujarati
// Two strengths of words for each mood. * means any ending. Indian-script words also match longer forms; $ means the word must end there.
const LEX = {
  sad: [
    `sad*,unhappy,upset,depress*,cry*,cried,tears,heart ?br*,broken,break ?up,broke up,hurt*,lonely,loneliness,alone,grief,griev*,funeral,died,death,passed away,miss you,miss her,miss him,miss them,miss someone,miss home,miss my*,missing you,missing her,missing him,missing someone,missing home,missing my*,homesick,hopeless,helpless,worthless,disappoint*,regret*,guilty,shouted,yelled,scolded,insulted,ignored,betray*,cheated on,reject*,failed,failure,got fired,lost my job,fight with,fought,argument,argued,divorce,bad day,bad mood,bad news,rough day,tough day,worst day,awful day,terrible,awful,horrible,miserable,pathetic,feel* low,feel* down,feel* lost,feel* empty,feel* numb,feel* bad,feel* blue,mood (?:is )?off,off mood,said no,says no,left me,leaving me,dumped,ghosted,(?:does|do|did|is|are|not|n't) (?:not )?talk*,heavy heart,heart is heavy,pointless,meaningless,no hope,gave up,giv(?:e|ing) up,lost the*,lost a,lost everything,defeat*,unloved,unwanted,left out,abandon*,heartache,sorrow*,weep*,wept,sob*,misery,suffer*,ashamed,embarrass*,demotivat*,disheart*,stuck,trapped,goodbye,far from home,nobody,nothing is going*,nothing feels*,nothing works,going wrong,went wrong,gone wrong,everything is wrong,
     dukhi,dukh,udaa?s,udaasi,(?<!si?r )dard,rona,rone,ro rah*,roya,royi,akel*,tanha*,niraa?sh,toot gay*,tut gay*,toota,dil dukh*,dil tut*,dil toot*,yaad aa*,yaad sata*,bewafa*,dhokh?a,judaa?i,gham,aansoo*,aansu,man+ na(?:hi|hin|i|thi),mood na(?:hi|hin|i|thi),mood khara?b,khara?b,bura lag*,bekaa?r,jhagd*,zaghd*,jaghd*,zagd*,daa?nt pad*,daa?nta,haar gay*,naa?raa?z,radv*,radu,raday,ekl[aoiu],eklavay*,gamtu nathi,nathi gamtu,kai gamtu nathi,haari gay*,
     chh?od d*,chh?od gay*,chh?od ke,chali gay*,chala gay*,baat nah* kar*,vaat nathi*,gu[jz]ar ga*,छोड़ द,छोड़ क,छोड़ ग,चली ग,चला ग,बात नहीं,गुज़र ग,गुजर ग,છોડી,ચાલી ગ,વાત નથી,ગુજરી ગ,
     दुखी,दुःख,दुख,नाखुश,उदास,(?<!सिर ?|सर ?)दर्द,ख़राब,खराब,बुरा,बेकार,अकेल,तन्हा,तनहा,रोना,रोने,रो रह,रोया,रोई,आँसू,आंसू,दिल टूट,टूट ग,परेशान,याद आ,याद सता,निराश,ब्रेक ?अप,सैड,डिप्रेस,मूड ऑफ,मन नहीं,मूड नहीं,मन (?:बहुत )?भारी,लड़ाई,झगड़,डांट,डाँट,धोखा,बेवफ,फेल$,हार ग,नाराज,ग़म$,गम$,जुदाई,बिछड़,निधन,मौत,
     દુઃખ,(?<!માથું ?)દુખ,ઉદાસ,દર્દ,ખરાબ,એકલ,રડ,આંસુ,દિલ તૂટ,તૂટી ગ,પરેશાન,યાદ આવ,નિરાશ,બ્રેક ?અપ,સેડ$,મૂડ ઓફ,મન નથી,મૂડ નથી,ગમતું નથી,નથી ગમતું,ઝઘડ,ઠપકો,દગો,નાપાસ,ફેલ$,હારી ગ,નારાજ,અવસાન,મૃત્યુ`,
    `low,down,lost,empty,numb,blue,gloomy,moody,hate*,ugly,useless,problem*,pareshan*,bura,emotional,nostalgi*,goodbye,farewell,sorry,mistake,confused,dull,bad`,
  ],
  chill: [
    `chill*,relax*,calm*,sleep*,nap,bed ?time,good ?night,peace*,sooth*,quiet,silence,slow,soft*,gentle,tired,exhaust*,drained,burnt out,burned out,burnout,worn out,stress*,overwhelm*,tension,tensed,anxious,anxiety,nervous,worr(?:y|ied|ying),panic*,scared,afraid,angry,anger,furious,irritat*,annoy*,frustrat*,mad at,headache,head hurts,migraine,sick,fever,unwell,rain*,monsoon,balcony,sunset,lazy,lie down,lying down,in bed,noise,noisy,scream*,crazy,traffic,rest,resting,(?:a|short|small|tea|need) break,back pain,pain,sore,dizzy,hangover,cramps,restless,disturb*,(?:too much|so much|lots? of|a lot of|heavy) work,over ?work*,ba?ho?ut ka+m,bahu ka+m,zyada ka+m,बहुत काम,ज़्यादा काम,ज्यादा काम,બહુ કામ,ઘણું કામ,unwind,wind down,long day,hectic,busy day,meditat*,yoga,
     neend,sona hai,sone ja*,so rah*,suk(?:oo|u)n,shanti,shaa?nt,aa?raam,thak*,guss[aeo],chidh*,ghabra*,dar lag*,si?r ?dard,bee?maa?r,bukhaa?r,baa?rish,barsaat,dheer?e,dheema,u+n?gh?,suvu*,suva*,thaa?ky*,thaa?k,thaa?ki,maa?thu dukh*,varsaa?d,dhimu,dhima,taav,chinta,bik lag*,
     सुकून,थक,थका,शांत,शान्त,नींद,सोना है,सोने,सो रह,आराम,रिलैक्स,धीम,धीरे,हल्का,हल्की,बारिश,बरसात,गुस्स,चिढ़,टेंशन,तनाव,स्ट्रेस,घबरा,डर ,चिंता,बेचैन,सिर ?दर्द,सर ?दर्द,बीमार,बुखार,तबीयत,तबियत,
     શાંત,થાક,ઊંઘ,ઉંઘ,સૂવું,સુવું,આરામ,રિલેક્સ,સુકૂન,ધીમ,હળવ,વરસાદ,ગુસ્સ,ચીડ,ટેન્શન,તણાવ,સ્ટ્રેસ,ચિંતા,બીક,ડર ,ગભરા,બેચેન,માથું ?દુખ,બીમાર,તાવ,તબિયત`,
    `walk*,stroll,tea,chai,chaa?,coffee,beach,breeze,stars,moon*,nature,bath,busy,pressure,light,shower,sofa,couch,blanket,cloudy,foggy,winter,cold,sardi,thand*,garden,river,hills,mountains?,village,gaa?on,ठंड,सर्दी,ઠંડી,શિયાળ,mausam,halk[aei],halvu,चाय,कॉफ़ी,कॉफी,मौसम,ચા$,કોફી,હવામાન`,
  ],
  energy: [
    `gym,work ?out*,working out,exercis*,run,running,jog*,treadmill,weights,training,push ?ups?,cardio,hiit,marathon,cricket,football,energy,energetic,energi*,pump*,motivat*,josh,power*,cycling,hik(?:e|ing),trek*,clean(?:ing)? (?:the |my )?(?:house|home|room|kitchen),cleaning,chores,wake (?:me )?up,awake,ja+gna,ja+gte,leg day,chest day,arm day,push day,abs,squats,warm* up,get going,get moving,swim*,badminton,tennis,kabaddi,race,sprint,skipping rope,zumba,boxing,karate,hustle,जाग,જાગ,boost,hype*,kasrat,daud*,safaa?i,dodv*,
     जोश,जिम,वर्क ?आउट,एक्सरसाइज,कसरत,दौड़,एनर्जी,सफाई,सफ़ाई,मैच,क्रिकेट,ट्रेनिंग,જોશ,જીમ,જિમ,વર્ક ?આઉટ,કસરત,દોડ,એનર્જી,સફાઈ,મેચ,ક્રિકેટ,ટ્રેનિંગ`,
    `strong,fast,sports?,play(?:ing)? (?:a )?match,khel*,ramva,ramvu,खेल,રમવ`,
  ],
  party: [
    `part(?:y|ies|ying),danc*,club*,dj,celebrat*,wedding*,sangeet,reception,shaa?di,baraa?t,jashn,new year,navratri,garba,dandiya,disco,bhangra,nach*,naach*,jhoom*,thumka,drinks,beer,lagan,lagna,varghod*,
     पार्टी,नाच,डांस,शादी,बारात,जश्न,नवरात्रि,गरबा,डांडिया,પાર્ટી,ગરબ,નાચ,ડાન્સ,લગ્ન,વરઘોડ,નવરાત્રિ,ડાંડિયા`,
    `friends,birthday,diwali,holi,dost*,janam ?di*,janm ?di*,जन्मदिन,दिवाली,होली,दोस्त,જન્મદિવસ,દિવાળી,હોળી,મિત્ર,દોસ્ત`,
  ],
  focus: [
    `focus*,stud(?:y|ying|ies),exams?,homework,assignment*,coding,code,programm*,concentrat*,reading,read a*,deadline*,meetings?(?! (?:my|friend|the|her|him|up|old)),debug*,developer,bugs?,thesis,essay,lecture*,class,notes,revis*,paper hai,syllabus,excel,design*,drawing,paint*,sketch*,edit*,research*,learn*,practi*,deep work,night shift,typing,presentation,project,interview,
     padh(?:ai|na|ne|o|u)*,padh rah*,pariksha,bhanv*,bhanu,vanchv*,vanchu,पढ़,परीक्षा,इम्तिहान,एग्जाम,फ़ोकस,फोकस,मीटिंग,ध्यान,ભણ,વાંચ,પરીક્ષા,ફોકસ,અભ્યાસ,મીટિંગ,ધ્યાન`,
    `work,working,office,desk,laptop,writing,emails,kaa?m,काम,ऑफिस,કામ,ઓફિસ`,
  ],
  love: [
    `in love,love songs?,romantic,romance,girlfriend,boyfriend,gf,bf,fianc*,crush,date,valentine*,anniversary,kiss*,propos(?:e|al|ing),honeymoon,candle ?lights?,thinking (?:about|of) (?:her|him|you),her smile,sweetheart,darling,special someone,cuddl*,hug*,roses?,engaged,engagement,sagai,mangetar,jaanu?,met her,met him,सगाई,સગાઈ,pyaa?r,ishq,moha+bb?at,prem,sanam,प्यार,इश्क,इश्क़,मोहब्बत,मुहब्बत,रोमांटिक,रोमैंटिक,रोमांस,लव$,प्रेम,गर्लफ्रेंड,बॉयफ्रेंड,सालगिरह,પ્રેમ,રોમેન્ટિક,રોમાન્ટિક,લવ$,ઇશ્ક,પ્યાર,ગર્લફ્રેન્ડ`,
    `love,wife,husband,patni,pati,biwi,पत्नी,पति$,बीवी,પત્ની,પતિ$`,
  ],
  happy: [
    `happy,happiness,great,khush*,maz[ae],maj[ae],majaa?,majja*,masti,fun,excit*,amazing,awesome,fantastic,wonderful,cheer*,joy*,smil*,laugh*,mast,promot(?:ed|ion),got the job,new job,passed,won,winning,selected,bonus,holidays?,vacation,trip,travel*,road ?trip,long drive,driv(?:e|ing),picnic,birthday,proud,grateful,thankful,bored?,boring,bor,kanta[ld]*,time ?pass,born,baby (?:boy|girl),pregnant,(?:a|salary) raise,salary,fresh,refreshed,positive,vibes,lucky,goa,airport,flight,gaa?di,bike,rid(?:e|ing),topped,graduat*,success*,reunion,comedy,jokes?,ice ?cream,pizza,कंटाल,गाड़ी,કંટાળ,ગાડી,badhiya,zabardast,mood saa?r[oi],ghoo?mn?e?,chh?utti,jeet gay*,pass ho*,naukri mil*,tarakki,saa?r[uo],anand,farv*,janam ?di*,janm ?di*,
     ख़ुश,खुश,मस्त,मज़ा,मजा,बढ़िया,हैप्पी,हैपी,आनंद,बोर,सफ़र,सफर,घूम,छुट्टी,जीत,पास हो,नौकरी मिल,प्रमोशन,जन्मदिन,ज़बरदस्त,ખુશ,મજા,મજ્જા,મસ્ત,આનંદ,સારું,સારુ,સારો,સારી,સરસ,હેપી,બોર,ફરવ,રજા,જીત,પાસ થ,નોકરી મળ,પ્રમોશન,જન્મદિવસ`,
    `good,nice,best,fine,okay,ok,well,better,win,weekend,friday,sunday,sunny,cook*,kitchen,car,train,dinner,lunch,breakfast,food,going to,good morning,shopping,friends,family,kids,ach+h?a,accha,safar,rasoi,khana bana*,अच्छ,खाना बना,परिवार,રસોઈ,પરિવાર`,
  ],
  devotional: [
    `devotion*,bhakti,bhajans?,aart?i,puja,pooja,pray*,mandir,temple,god,bhagwa?a?n,kirtan,spiritual,satsang,mataji,upvaa?s,vrat,somvaa?r,ekadashi,shivratri,janmashtami,mahadev,shivji,radhe,waheguru,gurudwara,namaz,dargah,church,jesus,yatra,om,mantra*,chant*,chalisa,उपवास,व्रत,महादेव,राधे,मंत्र,चालीसा,ઉપવાસ,વ્રત,મહાદેવ,રાધે,મંત્ર,ચાલીસા,भक्ति,भजन,आरती,पूजा,मंदिर,भगवान,कीर्तन,प्रार्थना,सत्संग,हनुमान,ભક્તિ,ભજન,આરતી,પૂજા,મંદિર,ભગવાન,કીર્તન,પ્રાર્થના,સત્સંગ,માતાજી,હનુમાન`,
    `krishna,shiv,hanuman,ganesh,ganpati,कृष्ण,राम$,शिव$,गणेश,કૃષ્ણ,રામ$,શિવ$,ગણેશ`,
  ],
};
const SAY = Object.entries(LEX).flatMap(([m, l]) =>
  l.map((t, i) => [
    m,
    2 - i,
    new RegExp(
      '(?<![\\p{L}\\p{M}\\p{N}])(?:' +
        t
          .split(',')
          .map(w => w.replace(/^\s+/, ''))
          .filter(Boolean)
          .map(w =>
            /[a-z]/.test(w)
              ? w.replace(/(?<!\w)\*|(?<=\w|\))\*/g, '[a-z]*') + '(?![\\p{L}\\p{N}])'
              : w.endsWith('$')
                ? w.slice(0, -1) + '(?![\\p{L}\\p{M}])'
                : w,
          )
          .join('|') +
        ')',
      'gu',
    ),
  ]),
);
const FLIP = {
  happy: 'sad',
  sad: 'happy',
  party: 'chill',
  energy: 'chill',
  chill: 'energy',
  love: 'happy',
  focus: 'chill',
  devotional: 'happy',
};
const STOP = new Set(
  `i,am,im,i'm,is,are,was,were,be,been,the,a,an,my,me,mine,we,our,you,your,he,she,it,its,this,that,these,those,and,or,but,so,to,of,in,on,at,for,with,from,have,has,had,do,does,did,just,very,really,too,much,some,now,today,tonight,right,feel,feeling,want,need,like,going,go,get,got,play,song,songs,music,please,mood,moment,time,hai,hain,hu,hoon,hun,ho,raha,rahi,rahe,main,mein,mai,mera,meri,mere,mujhe,aaj,abhi,bahut,bohot,bhi,ka,ki,ke,ko,se,kar,karna,che,chhe,chu,chhu,mane,mara,maru,mari,aaje,atyare,bahu,hu,ne,no,ni,nu,gana,gaana,gaane,geet,मैं,मुझे,है,हैं,हूँ,हूं,हो,रहा,रही,रहे,आज,अभी,बहुत,का,की,के,को,से,में,मेरा,मेरी,मेरे,और,भी,गाना,गाने,છું,છે,હું,મને,મારું,મારી,મારા,આજે,અત્યારે,બહુ,ને,ની,નો,નું,અને,માં,ગીત`.split(
    ',',
  ),
);
const toks = t =>
  String(t)
    .normalize('NFC')
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .split(/[^\p{L}\p{M}\p{N}']+/u)
    .filter(Boolean);
const phraseKey = t => {
  const a = toks(t),
    k = a.filter(w => !STOP.has(w));
  return [...new Set(k.length ? k : a)].sort().slice(0, 8).join(' ');
};
function understand(text, artists = [], taught = {}) {
  const s =
      ' ' +
      text
        .normalize('NFC')
        .toLowerCase()
        .replace(/[’‘]/g, "'")
        .replace(/[.,!?;:।]/g, ' ')
        .replace(/\s+/g, ' ')
        .replace(
          /(^| )(good|nice|best|great|ach+h?[aei]|acch[aei]|saa?r[aiu]|अच्छ[ाेी]|સાર[ાીું]+) (songs?|music|ga+n[aeo]|geet|गान[ाेो]|गीत|ગીતો?|ગાન[ાે])(?= |$)/g,
          '$1$3',
        ) +
      ' ',
    out = { mood: '', lift: false, genre: '', artist: '', fresh: false, any: false };
  out.fresh =
    /\b(new songs?|something new|kuch naya|never (heard|listened|played)|naya|naye|unheard|navu|nava)\b|कुछ नया|नए ग|नया ग|નવું|નવા ગ/.test(s);
  out.any =
    /\b(play|put on|music|songs?|baja\w*|suna\w*|vaga\w*|sambh\w*|ga+n[aeo]|geet|laga ?(?:do|o)|chala ?(?:do|o)|kuch bhi|kai pan|anything|something|cook\w*)\b|बजा|सुना|गान|ગીત|વગાડ|સંભળાવ/.test(
      s,
    );
  out.lift =
    /\b(cheer|lift (me|my)|make me (happy|smile)|feel better|better mood|mood (thik|theek|better|fresh)|want to (be|feel) happy|khush kar\w*|(become|get) happy)\b|ख़?ुश कर|मूड (?:ठीक|अच्छा|फ्रेश) कर|ખુશ કર|મૂડ (?:સારો|ઠીક|ફ્રેશ) કર/.test(
      s,
    );
  const pre = /(?:^|\s)(not|no|don'?t|dont|isn'?t|never|without|hate|nahi|nahin|nai|nathi|mat)\s(?:\S+\s){0,5}$|n't\s(?:\S+\s){0,5}$/,
    post = /^\S*\s*(?:\S+\s){0,1}(nahi|nahin|nai|nathi|na|नहीं|नही|નથી)(?:\s|$)/,
    sc = {},
    at = (m, w) => (sc[m] = (sc[m] || 0) + w);
  let but = Math.max(...['but', 'lekin', 'par', 'pan'].map(w => s.lastIndexOf(` ${w} `)), s.indexOf('लेकिन'), s.indexOf('પણ '));
  if (
    but > 0 &&
    !/\b(now|want|play|need|have|still|ab|abhi|have)\b|अब|अभी|હવે/.test(s.slice(but)) &&
    !/\b(was|were|felt|earlier|pehle|tha|thi|hato|hati)\b/.test(s.slice(0, but))
  )
    but = 0;
  for (const [m, w, re] of SAY) {
    re.lastIndex = 0;
    let x;
    while ((x = re.exec(s))) {
      const b = s.slice(0, x.index),
        a = s.slice(x.index + x[0].length),
        cut = b.split(/\b(?:but|so|play|and|lekin|par|pan)\b|लेकिन|પણ/).pop(),
        own = /nahi|nathi|नहीं|નથી/.test(x[0]),
        neg = !own && (pre.test(' ' + cut) || post.test(a)),
        k = w * (but > 0 && x.index > but ? 1.6 : 1);
      neg && !(m === 'chill' && /^(calm|relax|peace|suk|sha|rest|a+ram|शा|सुकू|आरा|શા|સુકૂ|આરા)/.test(x[0]))
        ? at(FLIP[m], k * (m === 'happy' ? 1.3 : 0.8))
        : at(m, k);
    }
  }
  const T = new Set(toks(text));
  for (const k in taught) {
    const w = k.split(' ');
    if (k && w.every(x => T.has(x)) && MOODS[taught[k]]) {
      at(taught[k], 99 + w.length);
      out.taught = true;
    }
  }
  const pri = ['sad', 'devotional', 'energy', 'party', 'chill', 'focus', 'love', 'happy'];
  out.mood = Object.keys(sc).sort((a, b) => sc[b] - sc[a] || pri.indexOf(a) - pri.indexOf(b))[0] || '';
  if (out.lift) out.mood = 'sad';
  if (
    /\b(can'?t|cannot|could(?: not|n'?t)|did(?: not|n'?t)|unable to|not able to|no) sleep|neend nah?i|neend nathi|u+n?gh? nathi|नींद नह|ઊંઘ નથી|ઉંઘ નથી|ઊંઘ આવતી નથી|ઉંઘ આવતી નથી/.test(
      s,
    )
  )
    out.mood = 'chill';
  const g = guessGenre(s);
  if (g && !(g === 'Devotional' && out.mood !== 'devotional')) out.genre = g;
  if (out.genre === 'Devotional') out.genre = '';
  for (const a of artists)
    if (a.length >= 3 && s.includes(' ' + a.toLowerCase() + ' ')) {
      out.artist = a;
      break;
    }
  if (!out.artist)
    for (const a of artists) {
      const f = a.toLowerCase().split(' ')[0];
      if (f.length >= 5 && !/^(sad|happy|party|chill|love|songs?|music)$/.test(f) && s.includes(' ' + f + ' ')) {
        out.artist = a;
        break;
      }
    }
  return out;
}
