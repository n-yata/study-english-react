import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { QUESTIONS } from './questions.js';

const THRESHOLD = 0.7;

function normalize(text) {
  return text
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

function levenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp = new Array(n + 1);
  for (let j = 0; j <= n; j += 1) {
    dp[j] = j;
  }

  for (let i = 1; i <= m; i += 1) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j += 1) {
      const temp = dp[j];
      if (a[i - 1] === b[j - 1]) {
        dp[j] = prev;
      } else {
        dp[j] = Math.min(prev, dp[j], dp[j - 1]) + 1;
      }
      prev = temp;
    }
  }

  return dp[n];
}

function calcSimilarity(expected, input) {
  const a = normalize(expected);
  const b = normalize(input);
  const maxLen = Math.max(a.length, b.length) || 1;
  const distance = levenshtein(a, b);
  return 1 - distance / maxLen;
}

function buildCharDiff(expected, input) {
  const maxLen = Math.max(expected.length, input.length);
  const diff = [];
  for (let i = 0; i < maxLen; i += 1) {
    const e = expected[i] ?? '';
    const u = input[i] ?? '';
    diff.push({
      expectedChar: e,
      userChar: u,
      isSame: e.toLowerCase() === u.toLowerCase()
    });
  }
  return diff;
}

function formatPercent(value) {
  return `${(value * 100).toFixed(1)}%`;
}

function classifyScore(value) {
  if (Number.isNaN(value)) return 'slate';
  if (value >= 0.9) return 'green';
  if (value >= THRESHOLD) return 'amber';
  return 'slate';
}

function createShuffledOrder(length) {
  const arr = Array.from({ length }, (_, i) => i);
  for (let i = length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function App() {
  const [order, setOrder] = useState(() => createShuffledOrder(QUESTIONS.length));
  const [index, setIndex] = useState(0);
  const [input, setInput] = useState('');
  const [result, setResult] = useState(null);
  const [stats, setStats] = useState({
    answered: 0,
    correct: 0,
    totalSimilarity: 0
  });
  const inputRef = useRef(null);

  const currentSentence = QUESTIONS[order[index]] ?? { en: '', ja: '' };

  const overallAccuracy = useMemo(() => {
    if (stats.answered === 0) return NaN;
    return stats.correct / stats.answered;
  }, [stats]);

  const avgSimilarity = useMemo(() => {
    if (stats.answered === 0) return NaN;
    return stats.totalSimilarity / stats.answered;
  }, [stats]);

  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.focus();
    }
  }, [index]);

  const handleJudge = useCallback(() => {
    if (!input.trim()) {
      return;
    }

    const similarity = calcSimilarity(currentSentence.en, input);
    const isCorrect = similarity >= THRESHOLD;
    const diff = buildCharDiff(currentSentence.en, input);

    setResult({
      isCorrect,
      similarity,
      diff
    });

    setStats((prev) => ({
      answered: prev.answered + 1,
      correct: prev.correct + (isCorrect ? 1 : 0),
      totalSimilarity: prev.totalSimilarity + similarity
    }));
  }, [currentSentence, input]);

  const handleNext = useCallback(() => {
    setIndex((prev) => {
      const next = prev + 1;
      if (next >= QUESTIONS.length) {
        setOrder(createShuffledOrder(QUESTIONS.length));
        return 0;
      }
      return next;
    });
    setInput('');
    setResult(null);
  }, []);

  const handleKeyDown = useCallback(
    (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        if (!result) {
          handleJudge();
        } else {
          handleNext();
        }
      }
    },
    [handleJudge, handleNext, result]
  );

  const scoreClass = classifyScore(overallAccuracy);
  const scoreClassAvg = classifyScore(avgSimilarity);

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="title-group">
          <div className="app-title">
            English Typing Trainer
            <span className="badge">Beginner · 300 sentences</span>
          </div>
          <p className="subtitle">表示された英文をそのまま入力して、タイピングと文法感覚を一緒に鍛えましょう。</p>
        </div>
        <div className="score-panel">
          <div className="score-pill">
            <span className="score-label">正答率</span>
            <span
              className={[
                'score-value',
                scoreClass === 'green'
                  ? 'score-value-green'
                  : scoreClass === 'amber'
                    ? 'score-value-amber'
                    : 'score-value-slate'
              ].join(' ')}
            >
              {Number.isNaN(overallAccuracy) ? '--' : formatPercent(overallAccuracy)}
            </span>
          </div>
          <div className="score-pill">
            <span className="score-label">平均一致度</span>
            <span
              className={[
                'score-value',
                scoreClassAvg === 'green'
                  ? 'score-value-green'
                  : scoreClassAvg === 'amber'
                    ? 'score-value-amber'
                    : 'score-value-slate'
              ].join(' ')}
            >
              {Number.isNaN(avgSimilarity) ? '--' : formatPercent(avgSimilarity)}
            </span>
          </div>
        </div>
      </header>

      <main>
        <section className="question-card">
          <div className="question-header">
            <div>
              <div className="question-index">
                QUESTION {index + 1} / {QUESTIONS.length}
              </div>
              <div className="question-tag">Type the sentence exactly as you see it</div>
            </div>
          </div>

          <div className="question-text-box">
            <p className="question-text">{currentSentence.en}</p>
          </div>

          <div className="input-area">
            <div className="input-header">
              <span className="input-label">
                英文をそのまま入力してください（Enter で判定 / 2回目の Enter で次の問題）
              </span>
              <span className="threshold-label">一致度 {THRESHOLD * 100}% 以上で正解</span>
            </div>
            <textarea
              className="text-input"
              rows={2}
              placeholder="ここに英文を入力..."
              value={input}
              ref={inputRef}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
            />

            <div className="button-row">
              <button type="button" className="primary-button" onClick={handleJudge} disabled={!input.trim()}>
                判定する
                <span>↵</span>
              </button>
              <button
                type="button"
                className="ghost-button"
                onClick={handleNext}
                disabled={QUESTIONS.length === 0}
              >
                次の問題へ
                <span>→</span>
              </button>
            </div>
          </div>

          <div className="result-area">
            {result ? (
              <>
                <div className="result-summary">
                  <div className="result-title-row">
                    <div className="result-title">判定結果</div>
                    <div
                      className={[
                        'result-chip',
                        result.isCorrect ? 'result-chip-correct' : 'result-chip-wrong'
                      ].join(' ')}
                    >
                      {result.isCorrect ? 'Correct (正解)' : 'Keep trying (もう少し)'}
                    </div>
                  </div>
                  <div className="similarity-row">
                    <span className="similarity-label">この問題の一致度</span>
                    <span
                      className={[
                        'similarity-value',
                        result.similarity >= THRESHOLD ? 'similarity-good' : 'similarity-bad'
                      ].join(' ')}
                    >
                      {formatPercent(result.similarity)}
                    </span>
                  </div>
                  <p className="hint-text">日本語訳: {currentSentence.ja}</p>
                  <p className="hint-text">
                    赤く表示されている文字・位置が主な間違いです。スペースやピリオドの抜けなども採点対象になります。
                  </p>
                </div>

                <div className="diff-card">
                  <div className="diff-title">間違えた箇所を確認する</div>

                  <div className="diff-line">
                    <span className="diff-line-label">Correct</span>
                    <span className="diff-chars">
                      {result.diff.map((d, i) => {
                        if (!d.expectedChar && !d.userChar) return null;
                        let cls = 'char-ok';
                        if (d.expectedChar && !d.userChar) {
                          cls = 'char-miss';
                        } else if (!d.expectedChar && d.userChar) {
                          cls = 'char-extra';
                        } else if (!d.isSame) {
                          cls = 'char-miss';
                        }
                        const charToShow = d.expectedChar || '·';
                        return (
                          <span key={`e-${i}`} className={cls}>
                            {charToShow}
                          </span>
                        );
                      })}
                    </span>
                  </div>

                  <div className="diff-line">
                    <span className="diff-line-label">Yours</span>
                    <span className="diff-chars">
                      {result.diff.map((d, i) => {
                        if (!d.expectedChar && !d.userChar) return null;
                        let cls = 'char-ok';
                        if (d.expectedChar && !d.userChar) {
                          cls = 'char-miss';
                        } else if (!d.expectedChar && d.userChar) {
                          cls = 'char-extra';
                        } else if (!d.isSame) {
                          cls = 'char-miss';
                        }
                        const charToShow = d.userChar || '·';
                        return (
                          <span key={`u-${i}`} className={cls}>
                            {charToShow}
                          </span>
                        );
                      })}
                    </span>
                  </div>
                </div>
              </>
            ) : (
              <div className="result-placeholder">
                判定すると、このエリアに「判定結果」「一致度」「日本語訳」と間違いのハイライトが表示されます。
              </div>
            )}
          </div>

          <div className="footer-note">
            <span>Enter キーで判定 / Ctrl + Enter で改行</span>
            <span>スペル・スペース・ピリオドを丁寧に確認してみましょう。</span>
          </div>
        </section>
      </main>
    </div>
  );
}

export default App;


