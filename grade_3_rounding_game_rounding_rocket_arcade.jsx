import React, { useEffect, useMemo, useRef, useState } from "react";

/**
 * Rounding Rocket Arcade (Grade 3)
 * Cleaner, kid-first UI:
 * - One main focus card
 * - Big buttons, minimal text
 * - Learn mode: 3 guided steps (tap digit → pick rule → pick answer)
 * - Quick mode: lots of practice, fewer distractions
 */

function clamp(n, a, b) {
  return Math.max(a, Math.min(b, n));
}

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function roundNearest(n, base) {
  const remainder = n % base;
  const half = base / 2;
  return remainder >= half ? n + (base - remainder) : n - remainder;
}

function lowerUpper(n, base) {
  const lower = Math.floor(n / base) * base;
  return { lower, upper: lower + base, half: lower + base / 2 };
}

function getPlaceMeta(n, base) {
  const s = String(n);
  const len = s.length;

  const roundingFromRight = base === 10 ? 2 : 3;
  const lookRightFromRight = base === 10 ? 1 : 2;

  const roundingIdx = clamp(len - roundingFromRight, 0, len - 1);
  const lookRightIdx = clamp(len - lookRightFromRight, 0, len - 1);

  return {
    s,
    roundingIdx,
    lookRightIdx,
    roundingDigit: Number(s[roundingIdx]),
    lookRightDigit: Number(s[lookRightIdx]),
  };
}

function makeChoices(answer, base) {
  const opts = new Set([answer]);
  opts.add(answer + base);
  opts.add(answer - base);
  // common confusion distractors
  opts.add(answer + (base === 10 ? 100 : 10));
  opts.add(answer - (base === 10 ? 100 : 10));

  const arr = Array.from(opts)
    .filter((x) => Number.isFinite(x))
    .slice(0, 6);

  while (arr.length < 4) arr.push(answer + randInt(-2, 2) * base);

  return arr
    .sort(() => Math.random() - 0.5)
    .slice(0, 4)
    .map(String);
}

function speak(text) {
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 0.95;
    u.pitch = 1.05;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  } catch {
    // ignore
  }
}

function confettiBurst(node) {
  if (!node) return;
  const emojis = ["✨", "🎉", "⭐", "🚀", "🪙", "🌈"];
  const rect = node.getBoundingClientRect();
  const root = document.body;

  for (let i = 0; i < 12; i++) {
    const el = document.createElement("div");
    el.textContent = pick(emojis);
    el.style.position = "fixed";
    el.style.left = rect.left + rect.width / 2 + "px";
    el.style.top = rect.top + rect.height / 2 + "px";
    el.style.transform = "translate(-50%, -50%)";
    el.style.fontSize = randInt(16, 26) + "px";
    el.style.pointerEvents = "none";
    el.style.zIndex = 9999;

    const angle = Math.random() * Math.PI * 2;
    const dist = randInt(30, 110);
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist;

    root.appendChild(el);

    el.animate(
      [
        { transform: "translate(-50%, -50%) scale(1)", opacity: 1 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(1.1)`, opacity: 0 },
      ],
      { duration: 700, easing: "cubic-bezier(.2,.9,.2,1)" }
    ).onfinish = () => el.remove();
  }
}

function Chip({ children }) {
  return (
    <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full border-2 border-black shadow-[3px_3px_0_0_#000] bg-white text-sm font-bold">
      {children}
    </span>
  );
}

function SegButton({ active, children, onClick }) {
  return (
    <button
      onClick={onClick}
      className={
        "px-3 py-2 rounded-xl border-2 border-black shadow-[3px_3px_0_0_#000] font-extrabold active:translate-x-[2px] active:translate-y-[2px] transition-transform " +
        (active ? "bg-yellow-200" : "bg-white hover:bg-gray-50")
      }
    >
      {children}
    </button>
  );
}

function BigChoice({ children, onClick, disabled, tone = "bg-cyan-200" }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={
        "w-full select-none px-4 py-5 rounded-2xl border-2 border-black shadow-[6px_6px_0_0_#000] font-black text-xl md:text-2xl active:translate-x-[2px] active:translate-y-[2px] transition-transform " +
        (disabled ? "opacity-50 cursor-not-allowed " : "hover:brightness-95 ") +
        tone
      }
    >
      {children}
    </button>
  );
}

function DigitTile({ d, kind, onClick, disabled }) {
  const tone =
    kind === "look"
      ? "bg-cyan-100"
      : kind === "round"
      ? "bg-fuchsia-100"
      : "bg-white";

  const label = kind === "look" ? "LOOK" : kind === "round" ? "ROUND" : "";

  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={
        "relative w-16 h-20 md:w-20 md:h-24 rounded-2xl border-2 border-black shadow-[5px_5px_0_0_#000] font-black text-3xl md:text-4xl " +
        (disabled ? "opacity-70 " : "active:translate-x-[2px] active:translate-y-[2px] ") +
        tone
      }
      title={label}
    >
      <div className="leading-none">{d}</div>
      {label && (
        <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full border-2 border-black bg-white text-[10px] font-extrabold shadow-[2px_2px_0_0_#000]">
          {label}
        </div>
      )}
    </button>
  );
}

function MiniLine({ n, base }) {
  const { lower, upper, half } = useMemo(() => lowerUpper(n, base), [n, base]);
  const pos = (n - lower) / (upper - lower);
  const halfPos = (half - lower) / (upper - lower);

  return (
    <div className="rounded-2xl border-2 border-black shadow-[5px_5px_0_0_#000] bg-white p-4">
      <div className="text-xs font-extrabold opacity-80 mb-2">Closest is decided at halfway.</div>
      <div className="relative h-10">
        <div className="absolute left-0 right-0 top-1/2 -translate-y-1/2 h-2 rounded-full border-2 border-black bg-gray-100" />
        <div className="absolute top-1/2 -translate-y-1/2 w-[2px] h-8 bg-black" style={{ left: `${halfPos * 100}%` }} />
        <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2" style={{ left: `${pos * 100}%` }}>
          <div className="px-2 py-1 rounded-xl border-2 border-black shadow-[3px_3px_0_0_#000] bg-yellow-200 font-extrabold text-sm">
            🚀 {n}
          </div>
        </div>
      </div>
      <div className="flex justify-between mt-2 text-xs font-extrabold">
        <span>{lower}</span>
        <span className="opacity-70">half {half}</span>
        <span>{upper}</span>
      </div>
    </div>
  );
}

export default function App() {
  const [base, setBase] = useState(10); // 10 | 100
  const [mode, setMode] = useState("learn"); // learn | quick
  const [kidMode, setKidMode] = useState(true);

  const [level, setLevel] = useState(1);
  const [n, setN] = useState(0);
  const [choices, setChoices] = useState([]);
  const [correct, setCorrect] = useState("0");

  // learn steps
  const [step, setStep] = useState(1); // 1 tap look digit, 2 choose rule, 3 answer
  const [pickedLook, setPickedLook] = useState(false);
  const [pickedRule, setPickedRule] = useState(null); // 'down'|'up'

  const [streak, setStreak] = useState(0);
  const [coins, setCoins] = useState(0);
  const [total, setTotal] = useState(0);
  const [right, setRight] = useState(0);

  // quick mode
  const [quickLeft, setQuickLeft] = useState(20);
  const [timeLeft, setTimeLeft] = useState(60);
  const timerRef = useRef(null);

  const celebrateRef = useRef(null);

  const meta = useMemo(() => getPlaceMeta(n, base), [n, base]);

  const accuracy = total === 0 ? 0 : Math.round((right / total) * 100);

  const chantText = useMemo(() => {
    return base === 10
      ? "Nearest 10: look at ones. 0–4 down, 5–9 up."
      : "Nearest 100: look at tens. 0–4 down, 5–9 up.";
  }, [base]);

  const chant = () => speak(chantText);

  function newQuestion(nextBase = base, nextLevel = level) {
    const digitsCount =
      nextBase === 10
        ? clamp(2 + Math.floor((nextLevel - 1) / 2), 2, 4)
        : clamp(3 + Math.floor((nextLevel - 1) / 2), 3, 5);

    const min = Math.pow(10, digitsCount - 1);
    const max = Math.pow(10, digitsCount) - 1;

    const num = randInt(min, max);
    const ans = roundNearest(num, nextBase);

    setN(num);
    setCorrect(String(ans));
    setChoices(makeChoices(ans, nextBase));

    setStep(mode === "learn" ? 1 : 0);
    setPickedLook(false);
    setPickedRule(null);
  }

  useEffect(() => {
    newQuestion(base, level);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    newQuestion(base, level);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base]);

  useEffect(() => {
    if (mode !== "quick") {
      if (timerRef.current) clearInterval(timerRef.current);
      timerRef.current = null;
      return;
    }

    setTimeLeft(60);
    setQuickLeft(20);
    newQuestion(base, level);

    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setTimeLeft((t) => t - 1);
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      timerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  useEffect(() => {
    if (mode !== "quick") return;
    if (timeLeft <= 0 && timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, [timeLeft, mode]);

  const isDown = meta.lookRightDigit <= 4;
  const expectedRule = isDown ? "down" : "up";

  const lookLabel = base === 10 ? "ones" : "tens";

  const { lower, upper } = useMemo(() => lowerUpper(n, base), [n, base]);

  const showQuickOver = mode === "quick" && (timeLeft <= 0 || quickLeft <= 0);

  function handleAnswer(choice) {
    if (showQuickOver) return;

    const isCorrect = String(choice) === String(correct);

    setTotal((t) => t + 1);

    if (isCorrect) {
      setRight((r) => r + 1);
      setCoins((c) => c + 2);
      setStreak((s) => {
        const next = s + 1;
        if (next % 5 === 0) setLevel((lv) => lv + 1);
        return next;
      });
      confettiBurst(celebrateRef.current);
      speak("Correct!");
    } else {
      setStreak(0);
      setCoins((c) => Math.max(0, c - 1));
      speak("Try again. Look right: 0–4 down, 5–9 up.");
    }

    if (mode === "quick") {
      setQuickLeft((k) => Math.max(0, k - 1));
      setTimeout(() => {
        if (timeLeft > 0) newQuestion(base, level);
      }, 400);
    } else {
      // learn mode auto-next after answer
      setTimeout(() => newQuestion(base, level), isCorrect ? 550 : 750);
    }
  }

  const bg =
    "min-h-screen bg-[linear-gradient(180deg,#f8fafc, #ffffff 45%, #f8fafc)]";

  return (
    <div className={bg}>
      <div className="max-w-5xl mx-auto px-4 py-6">
        {/* Top Bar */}
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            <div className="px-4 py-3 rounded-2xl border-2 border-black shadow-[6px_6px_0_0_#000] bg-white">
              <div className="font-black text-lg md:text-xl">🚀 Rounding Rocket</div>
              <div className="text-xs font-bold opacity-70">Grade 3 • calm + clean practice</div>
            </div>

            {!kidMode && (
              <div className="hidden md:flex items-center gap-2">
                <Chip>🪙 {coins}</Chip>
                <Chip>🔥 {streak}</Chip>
                <Chip>🎯 {accuracy}%</Chip>
                <Chip>🧩 L{level}</Chip>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <SegButton active={base === 10} onClick={() => setBase(10)}>
              Nearest 10
            </SegButton>
            <SegButton active={base === 100} onClick={() => setBase(100)}>
              Nearest 100
            </SegButton>

            <div className="w-2" />

            <SegButton active={mode === "learn"} onClick={() => setMode("learn")}>
              🧠 Learn
            </SegButton>
            <SegButton active={mode === "quick"} onClick={() => setMode("quick")}>
              ⚡ Quick (20)
            </SegButton>

            <button
              onClick={() => {
                chant();
              }}
              className="px-3 py-2 rounded-xl border-2 border-black shadow-[3px_3px_0_0_#000] font-extrabold bg-lime-200 active:translate-x-[2px] active:translate-y-[2px]"
              title="Read the rule"
            >
              🔊 Rule
            </button>

            <button
              onClick={() => setKidMode((k) => !k)}
              className="px-3 py-2 rounded-xl border-2 border-black shadow-[3px_3px_0_0_#000] font-extrabold bg-white hover:bg-gray-50 active:translate-x-[2px] active:translate-y-[2px]"
              title="Toggle Kid/Teacher"
            >
              {kidMode ? "👧 Kid Mode" : "🧑‍🏫 Teacher"}
            </button>
          </div>
        </div>

        {/* Sticky Rule Banner */}
        <div className="mt-5">
          <div className="rounded-2xl border-2 border-black shadow-[6px_6px_0_0_#000] bg-yellow-100 px-4 py-3 font-black text-center">
            Look right 👀 → <span className="underline">0–4 down</span> ⬇️, <span className="underline">5–9 up</span> ⬆️
          </div>
        </div>

        {/* Main Card */}
        <div className="mt-6 rounded-3xl border-2 border-black shadow-[10px_10px_0_0_#000] bg-white p-5 md:p-7">
          {/* Quick HUD */}
          {mode === "quick" && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
              <div className="rounded-2xl border-2 border-black shadow-[4px_4px_0_0_#000] bg-cyan-100 p-3 font-extrabold text-center">
                ⏱️ {Math.max(0, timeLeft)}
              </div>
              <div className="rounded-2xl border-2 border-black shadow-[4px_4px_0_0_#000] bg-fuchsia-100 p-3 font-extrabold text-center">
                📦 {Math.max(0, quickLeft)}
              </div>
              <div className="rounded-2xl border-2 border-black shadow-[4px_4px_0_0_#000] bg-lime-100 p-3 font-extrabold text-center">
                ✅ {right}
              </div>
              <div className="rounded-2xl border-2 border-black shadow-[4px_4px_0_0_#000] bg-yellow-100 p-3 font-extrabold text-center">
                🎯 {accuracy}%
              </div>
            </div>
          )}

          {/* Prompt */}
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
            <div>
              <div className="text-sm font-extrabold opacity-70">Round to nearest</div>
              <div className="text-2xl md:text-3xl font-black">{base}</div>
              {mode === "learn" && (
                <div className="mt-2 text-sm font-bold opacity-80">
                  {step === 1 && `Step 1: Tap the ${lookLabel} digit.`}
                  {step === 2 && `Step 2: Pick DOWN or UP using the rule.`}
                  {step === 3 && `Step 3: Choose the rounded answer.`}
                </div>
              )}
            </div>

            {!kidMode && (
              <div className="flex flex-wrap gap-2" ref={celebrateRef}>
                <Chip>🪙 {coins}</Chip>
                <Chip>🔥 {streak}</Chip>
                <Chip>🧩 L{level}</Chip>
              </div>
            )}
          </div>

          {/* Digits */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3" ref={celebrateRef}>
            {meta.s.split("").map((d, i) => {
              const kind = i === meta.lookRightIdx ? "look" : i === meta.roundingIdx ? "round" : "";
              const disabled = mode === "learn" ? step !== 1 : true;

              return (
                <DigitTile
                  key={i}
                  d={d}
                  kind={kind}
                  disabled={disabled && kind !== ""}
                  onClick={() => {
                    if (mode !== "learn") return;
                    if (step !== 1) return;

                    if (i === meta.lookRightIdx) {
                      setPickedLook(true);
                      setStep(2);
                      speak(`Yes! The ${lookLabel} digit is ${d}.`);
                    } else {
                      speak(`Not that one. Tap the ${lookLabel} digit.`);
                    }
                  }}
                />
              );
            })}
          </div>

          {/* Learn mode: DOWN/UP */}
          {mode === "learn" && (
            <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
              <BigChoice
                disabled={step < 2}
                tone={pickedRule === "down" ? "bg-cyan-200" : "bg-cyan-100"}
                onClick={() => {
                  if (step < 2) return;
                  setPickedRule("down");
                  if (expectedRule === "down") {
                    setStep(3);
                    speak("Correct: 0–4 means down.");
                  } else {
                    speak("Careful: 5–9 means up.");
                  }
                }}
              >
                ⬇️ 0–4 DOWN
              </BigChoice>

              <BigChoice
                disabled={step < 2}
                tone={pickedRule === "up" ? "bg-fuchsia-200" : "bg-fuchsia-100"}
                onClick={() => {
                  if (step < 2) return;
                  setPickedRule("up");
                  if (expectedRule === "up") {
                    setStep(3);
                    speak("Correct: 5–9 means up.");
                  } else {
                    speak("Careful: 0–4 means down.");
                  }
                }}
              >
                ⬆️ 5–9 UP
              </BigChoice>
            </div>
          )}

          {/* Answer choices */}
          <div className="mt-6">
            <div className="text-sm font-extrabold opacity-70 mb-2">Pick the answer</div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {choices.map((c, idx) => {
                const tones = ["bg-lime-200", "bg-yellow-200", "bg-cyan-200", "bg-fuchsia-200"];
                const disabled = mode === "learn" ? step < 3 : showQuickOver;
                return (
                  <BigChoice
                    key={c + idx}
                    disabled={disabled}
                    tone={tones[idx % tones.length]}
                    onClick={() => handleAnswer(c)}
                  >
                    {c}
                  </BigChoice>
                );
              })}
            </div>
          </div>

          {/* Mini reasoning (simple + calm) */}
          <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
            <MiniLine n={n} base={base} />

            <div className="rounded-2xl border-2 border-black shadow-[5px_5px_0_0_#000] bg-white p-4">
              <div className="text-xs font-extrabold opacity-80">Why this answer?</div>
              <div className="mt-2 text-sm font-bold">
                Look-right digit ({lookLabel}) is <span className="underline">{meta.lookRightDigit}</span>.
              </div>
              <div className="mt-1 text-sm font-extrabold">
                {isDown ? (
                  <span>
                    {meta.lookRightDigit} is 0–4 → go <span className="underline">DOWN</span> to <span className="underline">{lower}</span>
                  </span>
                ) : (
                  <span>
                    {meta.lookRightDigit} is 5–9 → go <span className="underline">UP</span> to <span className="underline">{upper}</span>
                  </span>
                )}
              </div>

              {!kidMode && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    onClick={() => {
                      setLevel((lv) => Math.max(1, lv - 1));
                      speak("Easier.");
                      newQuestion(base, Math.max(1, level - 1));
                    }}
                    className="px-3 py-2 rounded-xl border-2 border-black shadow-[3px_3px_0_0_#000] font-extrabold bg-white hover:bg-gray-50 active:translate-x-[2px] active:translate-y-[2px]"
                  >
                    🛟 Easier
                  </button>
                  <button
                    onClick={() => {
                      setLevel((lv) => lv + 1);
                      speak("Harder.");
                      newQuestion(base, level + 1);
                    }}
                    className="px-3 py-2 rounded-xl border-2 border-black shadow-[3px_3px_0_0_#000] font-extrabold bg-white hover:bg-gray-50 active:translate-x-[2px] active:translate-y-[2px]"
                  >
                    🧗 Harder
                  </button>
                  <button
                    onClick={() => {
                      setCoins(0);
                      setStreak(0);
                      setTotal(0);
                      setRight(0);
                      setLevel(1);
                      speak("Reset.");
                      newQuestion(base, 1);
                    }}
                    className="px-3 py-2 rounded-xl border-2 border-black shadow-[3px_3px_0_0_#000] font-extrabold bg-white hover:bg-gray-50 active:translate-x-[2px] active:translate-y-[2px]"
                  >
                    ♻️ Reset
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Quick mode over message */}
          {mode === "quick" && showQuickOver && (
            <div className="mt-6 rounded-2xl border-2 border-black shadow-[6px_6px_0_0_#000] bg-lime-100 p-4 font-black text-center">
              Quick round finished! 🎯 Accuracy: {accuracy}% • Coins: {coins}
            </div>
          )}
        </div>

        <div className="mt-6 text-center text-xs font-bold opacity-60">
          Kid-first design: one screen, one job — rounding confidence.
        </div>
      </div>
    </div>
  );
}
