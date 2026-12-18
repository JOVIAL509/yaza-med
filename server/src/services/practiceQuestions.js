import { createHash } from 'node:crypto';
import { OfficeParser } from 'officeparser';

// Practice files are independent of the Notes bucket.
let cached;
let pending;
const normalize = value => String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

async function request(path, options = {}) {
  const url = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
  const key = process.env.SUPABASE_STORAGE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_KEY;
  if (!url || !key) throw Object.assign(new Error('Practice storage is not configured.'), { status: 503 });
  const response = await fetch(`${url}/storage/v1${path}`, {
    ...options,
    headers: { apikey: key, ...(key.startsWith('eyJ') ? { Authorization: `Bearer ${key}` } : {}), ...(options.body ? { 'Content-Type': 'application/json' } : {}) }
  });
  if (!response.ok) throw Object.assign(new Error('Unable to load practice questions from Supabase Storage.'), { status: 502 });
  return response;
}

async function filesIn(bucket, prefix = '', depth = 0) {
  if (depth > 8) return [];
  const files = [];
  for (let offset = 0; ; offset += 1000) {
    const response = await request(`/object/list/${encodeURIComponent(bucket)}`, {
      method: 'POST', body: JSON.stringify({ prefix, limit: 1000, offset, sortBy: { column: 'name', order: 'asc' } })
    });
    const items = await response.json();
    for (const item of items) {
      if (!item.name || item.name === '.' || item.name === '..') continue;
      const path = prefix ? `${prefix}/${item.name}` : item.name;
      if (item.id == null && !item.metadata) files.push(...await filesIn(bucket, path, depth + 1));
      else if (/\.(json|pdf|docx)$/i.test(item.name)) files.push(path);
    }
    if (items.length < 1000) break;
  }
  return files;
}

// Read numbered multiple-choice questions with lettered options and an explicit
// answer per question or a numbered answer key at the end of the document.
export function parsePracticeText(text) {
  const lines = String(text).replace(/\r/g, '').split('\n').map(line => line.trim()).filter(Boolean);
  const questions = [];
  const key = new Map();
  let current = null;
  let inKey = false;
  const finish = () => { if (current) questions.push(current); current = null; };
  for (const line of lines) {
    if (/^(?:answer\s*key|answers|marking\s*(?:scheme|guide))\s*[:.-]?\s*$/i.test(line)) {
      finish(); inKey = true; continue;
    }
    if (inKey) {
      for (const match of line.matchAll(/(?:^|\s)(\d+)\s*[.)\-:]\s*([A-E])\b/gi)) key.set(Number(match[1]), match[2].toUpperCase().charCodeAt(0) - 65);
      continue;
    }
    const question = line.match(/^(?:question\s*)?(\d+)\s*[.)]\s+(.+)$/i);
    if (question) {
      finish(); current = { number: Number(question[1]), prompt: question[2], options: [], answer: null, explanation: '' }; continue;
    }
    if (!current) continue;
    const answer = line.match(/^(?:correct\s+)?answer\s*[:.\-]\s*\(?([A-E])\)?\b/i);
    if (answer) { current.answer = answer[1].toUpperCase().charCodeAt(0) - 65; continue; }
    const explanation = line.match(/^(?:explanation|reason)\s*[:.\-]\s*(.+)$/i);
    if (explanation) { current.explanation = explanation[1]; continue; }
    const option = line.match(/^\(?([A-E])[.)]\s+(.+)$/i);
    if (option) {
      const index = option[1].toUpperCase().charCodeAt(0) - 65;
      if (index === current.options.length) current.options.push(option[2]);
      continue;
    }
    if (!current.options.length) current.prompt += ` ${line}`;
    else if (current.answer === null && !current.explanation) current.options[current.options.length - 1] += ` ${line}`;
  }
  finish();
  return questions.flatMap(q => {
    const answer = q.answer ?? key.get(q.number);
    if (![4, 5].includes(q.options.length) || !Number.isInteger(answer) || answer < 0 || answer >= q.options.length) return [];
    return [{ prompt: q.prompt, options: q.options, answer, explanation: q.explanation || `Correct answer: ${String.fromCharCode(65 + answer)}. ${q.options[answer]}` }];
  });
}

async function loadQuestions(subjects, bucket) {
  const paths = await filesIn(bucket);
  const questions = [];
  for (const path of paths) {
    const folder = path.split('/').slice(0, -1).map(normalize);
    const subject = subjects.find(s => folder.includes(normalize(s.slug)) || folder.includes(normalize(s.title)));
    if (!subject) continue;
    const encoded = path.split('/').map(encodeURIComponent).join('/');
    const response = await request(`/object/${encodeURIComponent(bucket)}/${encoded}`);
    let rows;
    try {
      if (/\.json$/i.test(path)) {
        const data = await response.json();
        rows = Array.isArray(data) ? data : data?.questions;
      } else {
        const fileType = path.split('.').at(-1).toLowerCase();
        const document = await OfficeParser.parseOffice(Buffer.from(await response.arrayBuffer()), { fileType });
        const { value } = await document.to('text');
        rows = parsePracticeText(value);
      }
    } catch (error) {
      console.warn(`Could not read practice file ${path}: ${error.message}`);
      continue;
    }
    if (!Array.isArray(rows)) continue;
    rows.forEach((row, index) => {
      if (!row || typeof row.prompt !== 'string' || !row.prompt.trim() || !Array.isArray(row.options) || ![4, 5].includes(row.options.length) || row.options.some(x => typeof x !== 'string' || !x.trim()) || !Number.isInteger(row.answer) || row.answer < 0 || row.answer >= row.options.length || typeof row.explanation !== 'string' || !row.explanation.trim()) return;
      const id = createHash('sha256').update(`${bucket}/${path}/${index}`).digest('hex').slice(0, 24);
      questions.push({ _id: id, prompt: row.prompt.trim(), options: row.options, answer: row.answer, explanation: row.explanation, subject: subject._id, difficulty: ['easy', 'medium', 'hard'].includes(row.difficulty) ? row.difficulty : 'medium', type: 'mcq', source: path });
    });
  }
  return questions;
}

export async function listStoragePracticeQuestions(subjects) {
  const bucket = process.env.SUPABASE_PRACTICE_BUCKET;
  if (!bucket) return [];
  if (cached && cached.bucket === bucket && cached.until > Date.now()) return cached.questions;
  if (!pending) pending = loadQuestions(subjects, bucket).then(questions => {
    cached = { bucket, questions, until: Date.now() + 60000 };
    return questions;
  }).finally(() => { pending = null; });
  return pending;
}
