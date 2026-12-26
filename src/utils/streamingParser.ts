/**
 * Progressive top-level JSON field extractor for live AI streaming.
 * Scans an incomplete JSON object stream and returns every top-level
 * property whose value has finished streaming and parses as valid JSON.
 */
export function extractCompletedTopLevelFields(rawBuffer: string): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  const start = rawBuffer.indexOf('{');
  if (start === -1) return result;

  const len = rawBuffer.length;
  let i = start + 1;

  const skipWs = () => {
    while (i < len && (rawBuffer[i] === ' ' || rawBuffer[i] === '\n' || rawBuffer[i] === '\r' || rawBuffer[i] === '\t')) {
      i += 1;
    }
  };

  const readStringEnd = (from: number): number => {
    let idx = from + 1;
    while (idx < len) {
      const ch = rawBuffer[idx];
      if (ch === '\\') {
        idx += 2;
        continue;
      }
      if (ch === '"') return idx;
      idx += 1;
    }
    return -1;
  };

  while (i < len) {
    skipWs();
    if (i >= len || rawBuffer[i] === '}') break;

    if (rawBuffer[i] === ',') {
      i += 1;
      continue;
    }

    if (rawBuffer[i] !== '"') break;
    const keyEnd = readStringEnd(i);
    if (keyEnd === -1) break;

    let key: string;
    try {
      key = JSON.parse(rawBuffer.slice(i, keyEnd + 1)) as string;
    } catch {
      break;
    }

    i = keyEnd + 1;
    skipWs();
    if (i >= len || rawBuffer[i] !== ':') break;
    i += 1;
    skipWs();
    if (i >= len) break;

    const valStart = i;
    const first = rawBuffer[i];
    let valEnd = -1;

    if (first === '"') {
      valEnd = readStringEnd(i);
    } else if (first === '{' || first === '[') {
      let depth = 0;
      let inStr = false;
      for (let j = i; j < len; j += 1) {
        const ch = rawBuffer[j];
        if (inStr) {
          if (ch === '\\') {
            j += 1;
          } else if (ch === '"') {
            inStr = false;
          }
          continue;
        }
        if (ch === '"') {
          inStr = true;
        } else if (ch === '{' || ch === '[') {
          depth += 1;
        } else if (ch === '}' || ch === ']') {
          depth -= 1;
          if (depth === 0) {
            valEnd = j;
            break;
          }
        }
      }
    } else {
      // Primitive (number, boolean, null): only complete once followed by , or } or whitespace
      let j = i;
      while (j < len && rawBuffer[j] !== ',' && rawBuffer[j] !== '}' && rawBuffer[j] !== '\n' && rawBuffer[j] !== '\r' && rawBuffer[j] !== ' ' && rawBuffer[j] !== '\t') {
        j += 1;
      }
      if (j < len) {
        valEnd = j - 1;
      }
    }

    if (valEnd === -1 || valEnd < valStart) break;

    const slice = rawBuffer.slice(valStart, valEnd + 1);
    try {
      result[key] = JSON.parse(slice);
    } catch {
      break;
    }

    i = valEnd + 1;
  }

  return result;
}

export function describeStreamingStage(
  completedKeys: string[],
  kind: 'generate' | 'refine' = 'generate',
): string {
  if (completedKeys.length === 0) {
    return kind === 'refine' ? 'Analyzing theme refinement' : 'Starting AI theme synthesis';
  }
  const has = (k: string) => completedKeys.includes(k);
  if (has('customCss')) return 'Applying custom CSS overrides';
  if (has('shopProducts') || has('courseItems') || has('formaForgeSection') || has('recentPostsItems')) {
    return 'Building page sections & templates';
  }
  if (has('hero') || has('features')) return 'Writing hero & studio highlights';
  if (has('colors') || has('typography')) return 'Applying palette & typography tokens';
  return 'Synthesizing theme identity';
}
