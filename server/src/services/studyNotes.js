import { Subject, Topic } from '../models/index.js';

const bucket = () => process.env.SUPABASE_STORAGE_BUCKET || process.env.SUPABASE_BUCKET || 'notes';
const supabaseConfig = () => {
  const url = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
  // These values are only read by the API. Never move them into VITE_* variables.
  const key = process.env.SUPABASE_STORAGE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_KEY;
  if (!url || !key) {
    const error = new Error('Notes storage is not configured. Set SUPABASE_URL and a server-side storage key.');
    error.status = 503;
    throw error;
  }
  return { url, key };
};

async function storageRequest(endpoint, options = {}) {
  const { url, key } = supabaseConfig();
  // New sb_secret/sb_publishable keys belong only in `apikey`; only legacy JWT keys
  // are valid bearer tokens. Sending an sb_secret value as a bearer token is rejected.
  const authHeaders = key.startsWith('eyJ') ? { Authorization: `Bearer ${key}` } : {};
  const response = await fetch(`${url}/storage/v1${endpoint}`, {
    ...options,
    headers: { apikey: key, ...authHeaders, ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers }
  });
  if (!response.ok) {
    const error = new Error(response.status === 404 ? 'The notes storage bucket could not be found.' : 'Unable to load notes from storage. Check the Supabase storage key and bucket permissions.');
    error.status = response.status === 404 ? 503 : 502;
    throw error;
  }
  return response.json();
}

async function listDirectory(prefix, storageBucket = bucket()) {
  const safePrefix = prefix.replace(/^\/+|\/+$/g, '');
  const items = [];
  for (let offset = 0; ; offset += 1000) {
    const page = await storageRequest(`/object/list/${encodeURIComponent(storageBucket)}`, {
      method: 'POST', body: JSON.stringify({ prefix: safePrefix, limit: 1000, offset, sortBy: { column: 'name', order: 'asc' } })
    });
    items.push(...page);
    if (page.length < 1000) return items;
  }
}

async function listFolder(prefix, getDirectory = listDirectory) {
  const safePrefix = prefix.replace(/^\/+|\/+$/g, '');
  const items = await getDirectory(safePrefix);
  const files = [];
  for (const item of items) {
    const path = safePrefix ? `${safePrefix}/${item.name}` : item.name;
    if (!isStorageFolder(item)) files.push({ path, name: item.name, size: item.metadata?.size || null, contentType: item.metadata?.mimetype || null });
    else if (item.name !== '.' && item.name !== '..') files.push(...await listFolder(path, getDirectory));
  }
  return files;
}

const isStorageFolder = item => Boolean(item?.name) && item.id == null && !item.metadata;
const normalize = value => String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
const semesterForFolder = value => {
  const name = normalize(value);
  if (/^mid ?sem(?:ester)?(?: 2)?$/.test(name)) return 'MIDSEM';
  if (/^end ?(?:of )?sem(?:ester)?(?: 2)?$/.test(name)) return 'ENDSEM';
  return null;
};

const courseSemesterKeywords = {
  biology: {
    MIDSEM: ['autonomic nervous', 'endocrine', 'pituitary', 'hormone', 'blood', 'cardiovascular', 'immunity', 'respiratory', 'gas exchange', 'cellular respiration', 'glycolysis', 'krebs cycle', 'electron transport'],
    ENDSEM: ['urinary system', 'digestive system', 'reproduction', 'reproductive system', 'testis', 'ovaries', 'gametogenesis', 'fertilization', 'implantation', 'embryonic development', 'placenta', 'pregnancy', 'lactation', 'menstrual cycle', 'human growth', 'human development']
  },
  chemistry: {
    MIDSEM: ['thermochemistry', 'born haber', 'hess law', 'thermodynamics', 'redox', 'electrochemical cell', 'electrochemistry', 'electrolysis', 'corrosion', 'chemical kinetics', 'rate law', 'reaction rate', 'alkane', 'alkyl halide', 'naming of alkenes', 'geometric isomer', 'aromatic hydrocarbon', 'sn1', 'sn2', 'e1', 'e2', 'radical chain', 'electrophilic addition'],
    ENDSEM: ['electrophilic aromatic substitution', 'friedel crafts', 'alcohol oxidation', 'alcohol dehydration', 'halogenoalkane formation', 'aldehyde oxidation', 'ketone oxidation', 'hydrogen cyanide', 'esterification', 'carboxylic acid formation', 'amine basicity', 'aqueous bromine', 'carbohydrate', 'glucose', 'fructose', 'galactose', 'polysaccharide', 'amino acid', 'protein structure', 'nucleic acid', 'dna', 'rna', 'lipid', 'enzyme', 'spectroscopy', 'chromatography', 'mri']
  },
  ict: {
    MIDSEM: ['microsoft word', 'word processor', 'spreadsheet', 'microsoft excel', 'powerpoint', 'presentation'],
    ENDSEM: ['web browser', 'email application', 'e mail', 'learning resource', 'microsoft access', 'database', 'dbms', 'stata', 'website design', 'website development']
  },
  language: {
    MIDSEM: ['effective communication', 'communication channel', 'communication barrier', 'barriers to effective communication', 'non verbal communication', 'body language', 'oral communication', 'visual communication', 'types of communication', 'levels of communication', 'sound language', 'time language', 'space language', 'effective speech', 'presentation', '7 cs principle', 'aida principle', 'pass principle', 'kiss principle'],
    ENDSEM: ['academic essay', 'essay writing', 'thesis statement', 'documentation', 'citation', 'bibliography', 'mla', 'apa', 'technical writing', 'research paper', 'business writing', 'business letter', 'business proposal', 'meeting minutes', 'formal report']
  },
  mathematics: {
    MIDSEM: ['sequence', 'arithmetic progression', 'geometric progression', 'arithmetic series', 'geometric series', 'binomial theorem', 'binomial series'],
    ENDSEM: ['statistics', 'data collection', 'sampling technique', 'data presentation', 'stem and leaf', 'box and whisker', 'histogram', 'central tendency', 'variance', 'standard deviation', 'set theory', 'venn diagram', 'probability', 'tree diagram']
  },
  physics: {
    MIDSEM: ['simple harmonic motion', 'oscillation', 'wave properties', 'interference', 'diffraction', 'optics', 'physics of sight', 'optical device', 'sound wave', 'physics of hearing', 'noise pollution'],
    ENDSEM: ['photoelectric effect', 'wave particle duality', 'atomic spectra', 'emission spectra', 'absorption spectra', 'laser', 'maser', 'atomic nucleus', 'radioactive decay', 'nuclear binding energy', 'nuclear process', 'radiation hazard', 'radiation detector', 'medical imaging', 'x ray imaging', 'ultrasound imaging', 'magnetic resonance imaging', 'radioactive tracer']
  }
};

function inferCourseSemester(subject, value, explicitSemester = null, useOutlineFirst = false) {
  const outline = courseSemesterKeywords[normalize(subject).replace(/ /g, '')];
  if (!outline) return explicitSemester;
  const text = normalize(value);
  const matches = Object.entries(outline).filter(([, keywords]) => keywords.some(keyword => text.includes(normalize(keyword))));
  const inferred = matches.length === 1 ? matches[0][0] : null;
  return useOutlineFirst ? (inferred || explicitSemester) : (explicitSemester || inferred);
}

export async function findSubjectFolder(subject, rootItems, getDirectory = listDirectory) {
  const names = new Set([normalize(subject.slug), normalize(subject.title)]);
  const aliases = {
    ict: ['information and communication technology', 'information communication technology', 'information technology', 'ict studies'],
    language: ['english', 'english language', 'language studies', 'communication skills', 'language and communication']
  };
  for (const name of aliases[normalize(subject.slug)] || []) names.add(name);
  const queue = rootItems
    .filter(isStorageFolder)
    .filter(item => item.name !== '.' && item.name !== '..')
    .map(item => item.name);
  const visited = new Set();

  while (queue.length) {
    const path = queue.shift();
    if (visited.has(path)) continue;
    visited.add(path);
    if (names.has(normalize(path.split('/').pop()))) return path;
    if (path.split('/').length >= 8) continue;
    const children = await getDirectory(path);
    for (const child of children) {
      if (isStorageFolder(child) && child.name !== '.' && child.name !== '..') {
        queue.push(`${path}/${child.name}`);
      }
    }
  }
  return null;
}

export async function listStudyNotes({ subject: subjectFilter, query, storageBucket = bucket(), useOutlineFirst = false } = {}) {
  const subjects = await Subject.find({ published: true }).sort({ order: 1, title: 1 }).lean();
  const wanted = normalize(subjectFilter);
  const selected = wanted ? subjects.filter(subject => normalize(subject.title) === wanted || normalize(subject.slug) === wanted) : subjects;
  // Share directory listings across subject searches within this request.
  const directories = new Map();
  const getDirectory = prefix => {
    if (!directories.has(prefix)) directories.set(prefix, listDirectory(prefix, storageBucket));
    return directories.get(prefix);
  };
  const rootItems = await getDirectory('');
  const result = [];
  for (const subject of selected) {
    const rootName = await findSubjectFolder(subject, rootItems, getDirectory);
    if (!rootName) continue;
    const files = await listFolder(rootName, getDirectory);
    const topics = await Topic.find({ subject: subject._id, published: true }).sort({ order: 1, title: 1 }).select('title slug order').lean();
    const ranked = files.map(file => {
      const relative = file.path.slice(rootName.length).replace(/^\//, '');
      const pathSegments = relative.split('/').filter(Boolean);
      const directories = pathSegments.slice(0, -1);
      const semesterFolder = directories.map(semesterForFolder).find(Boolean) || null;
      const folder = directories.find(segment => !semesterForFolder(segment)) || '';
      const topicIndex = topics.findIndex(topic => [normalize(topic.title), normalize(topic.slug)].includes(normalize(folder)) || [normalize(topic.title), normalize(topic.slug)].some(name => name && normalize(file.name).includes(name)));
      const topic = topicIndex >= 0 ? topics[topicIndex].title : (folder || 'Course materials');
      const classificationText = useOutlineFirst ? `${file.name} ${folder} ${topic}` : `${relative} ${file.name} ${topic}`;
      const semester = inferCourseSemester(subject.slug || subject.title, classificationText, semesterFolder, useOutlineFirst);
      return { ...file, subject: subject.title, subjectSlug: subject.slug, topic, semester, topicOrder: topicIndex >= 0 ? topics[topicIndex].order : Number.MAX_SAFE_INTEGER, _topicIndex: topicIndex };
    }).filter(file => !query || normalize(`${file.name} ${file.topic}`).includes(normalize(query)));
    ranked.sort((a, b) => a.topicOrder - b.topicOrder || (a._topicIndex !== -1 && b._topicIndex !== -1 ? a._topicIndex - b._topicIndex : 0) || collator.compare(a.path, b.path));
    if (ranked.length) result.push({ title: subject.title, slug: subject.slug, order: subject.order, topics: topics.map(topic => ({ title: topic.title, order: topic.order })), files: ranked.map(({ _topicIndex, ...file }) => file) });
  }
  return result;
}

export async function createStudyNoteLink(path, download = false, storageBucket = bucket()) {
  const encodedPath = path.split('/').map(encodeURIComponent).join('/');
  const payload = await storageRequest(`/object/sign/${encodeURIComponent(storageBucket)}/${encodedPath}`, {
    method: 'POST', body: JSON.stringify({ expiresIn: 60 * 60 })
  });
  const { url } = supabaseConfig();
  const signed = payload.signedURL || payload.signedUrl;
  if (!signed) throw new Error('Supabase did not return a note link.');
  const signedUrl = new URL(signed.startsWith('http') ? signed : `${url}/storage/v1${signed.startsWith('/') ? '' : '/'}${signed}`);
  if (download) signedUrl.searchParams.set('download', path.split('/').at(-1));
  return signedUrl.toString();
}
