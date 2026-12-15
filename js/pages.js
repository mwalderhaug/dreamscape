// Leser bilder av en papirjournal. Siderekkefølgen beholdes, så drømmer som går over to sider henger sammen.
import { callClaude, transcribePrompt } from './ai.js';
import { cost } from './deep.js';

const PER = 4, SIDE = 2000;
async function shrink(file) {
  let img; try { img = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { throw new Error(`Klarte ikke å åpne ${file.name}. Prøv å ta bildet på nytt.`); }
  const k = Math.min(1, SIDE / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); img.close?.();
  const data = c.toDataURL('image/jpeg', 0.86).split(',')[1]; c.width = c.height = 0; return data;
}
const EXTRA = `\n\nBildene er sider i rekkefølge. Begynner første side midt i en drøm, starter du rett på teksten uten dato og uten «Drøm». Ta med alt som er skrevet, også det som er strøket over hvis det kan leses. Er en side tom eller ikke fra en journal, hopper du over den.`;
const schema = { type: 'object', additionalProperties: false, required: ['text'], properties: { text: { type: 'string' } } };
export const pagesCost = (n, model) => n * cost(4000 * 2.7, 900, model);
/** @returns teksten fra alle sidene. onPart får det som er lest så langt, så ingenting går tapt om det stopper. */
export async function readPages({ key, model, files, onPart, signal }) {
  let text = '';
  for (let i = 0; i < files.length; i += PER) {
    const part = files.slice(i, i + PER), content = []; for (const f of part) content.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: await shrink(f) } });
    content.push({ type: 'text', text: `Side ${i + 1}–${i + part.length} av ${files.length}.` });
    const j = await callClaude({ key, model, system: transcribePrompt + EXTRA, content, schema, effort: 'medium', signal }); text = (text + '\n' + String(j.text || '').trim()).trim(); onPart?.(text, i + part.length);
  }
  return text;
}
