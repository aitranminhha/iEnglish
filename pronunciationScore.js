// Shared pronunciation scoring (server-authoritative).
// A TypeScript mirror lives in src/lib/pronunciationScore.ts for instant client preview —
// keep both implementations in sync.

export function normalizeText(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/[^a-z0-9'\s-]/g, ' ')
    .replace(/-/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenize(text) {
  const norm = normalizeText(text);
  if (!norm) return [];
  return norm
    .split(' ')
    .map((w) => w.replace(/^'+|'+$/g, ''))
    .filter(Boolean);
}

function levenshtein(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const cur = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
    }
    prev = cur;
  }
  return prev[b.length];
}

// Words match exactly, or with one small slip for longer words (e.g. "colour" vs "color").
function wordsMatch(target, spoken) {
  if (target === spoken) return true;
  if (target.replace(/'/g, '') === spoken.replace(/'/g, '')) return true;
  if (target.length >= 5 && spoken.length >= 4) {
    return levenshtein(target, spoken) <= 1;
  }
  return false;
}

/**
 * Align target words with spoken words using LCS (longest common subsequence).
 * Returns per-target-word correctness flags.
 */
export function alignWords(targetText, transcript) {
  const target = tokenize(targetText);
  const spoken = tokenize(transcript);
  const n = target.length;
  const m = spoken.length;
  const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i -= 1) {
    for (let j = m - 1; j >= 0; j -= 1) {
      dp[i][j] = wordsMatch(target[i], spoken[j])
        ? dp[i + 1][j + 1] + 1
        : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const flags = new Array(n).fill(false);
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (wordsMatch(target[i], spoken[j]) && dp[i][j] === dp[i + 1][j + 1] + 1) {
      flags[i] = true;
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      i += 1;
    } else {
      j += 1;
    }
  }
  return {
    words: target.map((word, idx) => ({ word, correct: flags[idx] })),
    matched: flags.filter(Boolean).length,
    total: n,
    extraWords: Math.max(0, m - flags.filter(Boolean).length),
  };
}

export function normalizeConfidence(confidence) {
  const c = Number(confidence);
  // Some devices report 0 / no confidence for final results — use a neutral default.
  if (!Number.isFinite(c) || c <= 0) return 0.75;
  return Math.min(1, c);
}

/**
 * Overall score 0-100 = round(0.75 * wordAccuracy + 0.25 * confidence * 100)
 */
export function scorePronunciation(targetText, transcript, confidence) {
  const alignment = alignWords(targetText, transcript);
  const accuracy = alignment.total > 0 ? Math.round((alignment.matched / alignment.total) * 100) : 0;
  const conf = normalizeConfidence(confidence);
  const hasSpeech = tokenize(transcript).length > 0;
  const score = hasSpeech ? Math.max(0, Math.min(100, Math.round(0.75 * accuracy + 0.25 * conf * 100))) : 0;
  return {
    accuracy,
    confidence: Number(conf.toFixed(2)),
    score,
    words: alignment.words,
    matched: alignment.matched,
    total: alignment.total,
  };
}
