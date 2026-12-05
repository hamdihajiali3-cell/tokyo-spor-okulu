// Read SSE incrementally, preserving split UTF-8 characters and event boundaries.
export async function streamAnswer(response, onText) {
  if (!response.ok) throw new Error('online-unavailable');
  if (!response.headers.get('content-type')?.includes('text/event-stream')) {
    const data = await response.json();
    if (data.answer) onText(data.answer);
    return;
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let pending = '';
  const consume = line => {
    if (!line.startsWith('data:')) return;
    const raw = line.slice(5).trim();
    if (!raw || raw === '[DONE]') return;
    const data = JSON.parse(raw);
    const part = data.response ?? data.choices?.[0]?.delta?.content;
    if (typeof part === 'string') onText(part);
  };
  try {
    while (true) {
      const {done,value} = await reader.read();
      pending += decoder.decode(value,{stream:!done});
      const lines = pending.split('\n');
      pending = lines.pop();
      for (const line of lines) consume(line);
      if (done) { if (pending) consume(pending); break; }
    }
  } finally { await reader.cancel().catch(()=>{}); reader.releaseLock(); }
}
