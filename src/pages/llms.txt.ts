import { llmsIndex } from '../lib/agent-text';
import { getListedEntries } from '../lib/entries';

export async function GET() {
  const text = llmsIndex(await getListedEntries('writing'), await getListedEntries('projects'));
  return new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
