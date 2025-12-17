import React, { useEffect, useMemo, useRef, useState } from "react";

// Rounding Rocket Arcade (Grade 3)
// - Tablet friendly (big touch buttons)
// - Two targets: nearest 10 and nearest 100
// - Training mode (step-by-step) + Sprint mode (practice intensive)
// - Repeats the rule constantly: 0-4 round down, 5-9 round up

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
  // base = 10 or 100
  const remainder = n % base;
  const half = base / 2;
  // ties go up
  return remainder >= half ? n + (base - remainder) : n - remainder;
}

function lowerUpper(n, base) {
  const lower = Math.floor(n / base) * base;
  return { lower, upper: lower + base, half: lower + base / 2 };
}

function digitsOf(n) {
  return String(n).split("");
}

function getPlaceMeta(n, base) {
  // returns indexes for rounding digit and look-right digit inside string digits
  const s = String(n);
  const len = s.length;
  // base 10 => rounding digit is tens place (2nd from right), look-right is ones place
  // base 100 => rounding digit is hundreds place (3rd from right), look-right is tens place
  const roundingFromRight = base === 10 ? 2 : 3;
  const lookRightFromRight = base === 10 ? 1 : 2;

  const roundingIdx = len - roundingFromRight;
  const lookRightIdx = len - lookRightFromRight;

  return {
    roundingIdx: clamp(roundingIdx, 0, len - 1),
    lookRightIdx: clamp(lookRightIdx, 0, len - 1),
    roundingDigit: Number(s[clamp(roundingIdx, 0, len - 1)]),
    lookRightDigit: Number(s[clamp(lookRightIdx, 0, len - 1)]),
  };
}

function makeChoices(answer, base) {
  // Craft distractors around typical mistakes
  const opts = new Set([answer]);
  opts.add(answer + base);
  opts.add(answer - base);
  // off-by-one-place errors
  opts.add(answer + (base === 10 ? 100 : 10));
  // small slip
  opts.add(answer + (base === 10 ? 10 : 100) / 2);
  opts.add(answer - (base === 10 ? 10 : 100) / 2);

  const arr = Array.from(opts)
    .filter((x) => Number.isFinite(x))
    .slice(0, 6);

  // ensure 4 options
  while (arr.length < 4) arr.push(answer + randInt(-3, 3) * base);

  // shuffle and keep 4
  return arr
    .sort(() => Math.random() - 0.5)
    .slice(0, 4)
    .map((x) => String(x));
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

const neonColors = ["bg-fuchsia-300", "bg-cyan-300", "bg-lime-300", "bg-yellow-300"];

function Badge({ children }) {
  return (
    <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full border-2 border-black shadow-[3px_3px_0_0_#000] bg-white text-sm font-semibold">
      {children}
    </span>
  );
}

function BigButton({ children, onClick, className = "", disabled = false }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={
        "w-full select-none active:translate-x-[2px] active:translate-y-[2px] transition-transform px-4 py-4 rounded-2xl border-3 border-black shadow-[6px_6px_0_0_#000] font-extrabold text-lg md:text-xl " +
        (disabled ? "opacity-50 cursor-not-allowed " : "hover:brightness-95 ") +
        className
      }
    >
      {children}
    </button>
  );
}

function DigitChip({ d, active, label, onClick }) {
  return (
    <button
      onClick={onClick}
      className={
        "relative flex flex-col items-center justify-center w-14 h-16 md:w-16 md:h-20 rounded-2xl border-2 border-black shadow-[4px_4px_0_0_#000] font-black text-2xl md:text-3xl bg-white " +
        (active ? "ring-4 ring-black " : "")
      }
    >
      <div>{d}</div>
      <div className="text-[10px] md:text-xs font-semibold opacity-70 -mt-1">{label}</div>
    </button>
  );
}

function NumberLine({ n, base }) {
  const { lower, upper, half } = useMemo(() => lowerUpper(n, base), [n, base]);
  const pos = (n - lower) / (upper - lower);
  const halfPos = (half - lower) / (upper - lower);

  return (
    <div className="w-full rounded-2xl border-2 border-black shadow-[5px_5px_0_0_#000] bg-white p-4">
      <div className="text-sm font-bold mb-2">Number line (your number is the rocket 🚀)</div>
      <div className="relative h-10">
        <div className="absolute left-0 right-0 top-1/2 -translate-y-1/2 h-2 rounded-full border-2 border-black bg-gray-100" />
        <div
          className="absolute top-1/2 -translate-y-1/2 w-[2px] h-8 bg-black"
          style={{ left: `${halfPos * 100}%` }}
          title="Halfway"
        />
        <div
          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2"
          style={{ left: `${pos * 100}%` }}
        >
          <div className="px-2 py-1 rounded-xl border-2 border-black shadow-[3px_3px_0_0_#000] bg-yellow-200 font-extrabold">
            🚀 {n}
          </div>
        </div>
      </div>
      <div className="flex items-center justify-between mt-3 text-sm font-bold">
        <span className="px-2 py-1 rounded-xl border-2 border-black shadow-[3px_3px_0_0_#000] bg-cyan-200">{lower}</span>
        <span className="text-xs opacity-70">Halfway is {half}</span>
        <span className="px-2 py-1 rounded-xl border-2 border-black shadow-[3px_3px_0_0_#000] bg-fuchsia-200">{upper}</span>
      </div>
    </div>
  );
}

function RuleBox({ base, onChant }) {
  const place = base === 10 ? "tens" : "hundreds";
  const look = base === 10 ? "ones" : "tens";

  return (
    <div className="rounded-2xl border-2 border-black shadow-[6px_6px_0_0_#000] bg-white p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="font-extrabold text-base md:text-lg">Rounding Rule (repeat it!)</div>
        <button
          onClick={onChant}
          className="px-3 py-2 rounded-xl border-2 border-black shadow-[3px_3px_0_0_#000] bg-lime-200 font-bold active:translate-x-[2px] active:translate-y-[2px]"
          title="Read aloud"
        >
          🔊 Chant
        </button>
      </div>

      <div className="mt-3 space-y-2 text-sm md:text-base">
        <div className="flex gap-2 items-start">
          <span className="text-lg">1️⃣</span>
          <div>
            Decide what you round to: <b>nearest {base}</b> (nearest {place}).
          </div>
        </div>
        <div className="flex gap-2 items-start">
          <span className="text-lg">2️⃣</span>
          <div>
            <b>Look right</b> at the <b>{look}</b> digit.
          </div>
        </div>
        <div className="flex gap-2 items-start">
          <span className="text-lg">3️⃣</span>
          <div>
            If the look-right digit is <b>0–4</b> → round <b>DOWN</b>.
          </div>
        </div>
        <div className="flex gap-2 items-start">
          <span className="text-lg">4️⃣</span>
          <div>
            If the look-right digit is <b>5–9</b> → round <b>UP</b>.
          </div>
        </div>
        <div className="mt-2 p-3 rounded-xl border-2 border-black bg-yellow-100 font-extrabold text-center">
          "Look right 👀 → 0–4 down ⬇️, 5–9 up ⬆️"
        </div>
      </div>
    </div>
  );
}

function CoachToast({ text }) {
  return (
    <div className="rounded-2xl border-2 border-black shadow-[5px_5px_0_0_#000] bg-white px-4 py-3">
      <div className="font-bold">Coach:</div>
      <div className="text-sm md:text-base">{text}</div>
    </div>
  );
}

function confettiBurst(node) {
  // tiny emoji confetti (no libs)
  if (!node) return;
  const emojis = ["✨", "🎉", "⭐", "💥", "🪙", "🚀", "🌈"];
  const rect = node.getBoundingClientRect();
  const root = document.body;

  for (let i = 0; i < 14; i++) {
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
    const dist = randInt(30, 120);
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist;

    root.appendChild(el);

    el.animate(
      [
        { transform: "translate(-50%, -50%) scale(1)", opacity: 1 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(1.1)`, opacity: 0 },
      ],
      { duration: 750, easing: "cubic-bezier(.2,.9,.2,1)" }
    ).onfinish = () => el.remove();
  }
}

export default function App() {
  const [base, setBase] = useState(10); // 10 or 100
  const [mode, setMode] = useState("training"); // training | sprint

  const [level, setLevel] = useState(1); // increases digits
  const [n, setN] = useState(0);
  const [choices, setChoices] = useState([]);
  const [correct, setCorrect] = useState("0");

  // training steps
  const [step, setStep] = useState(1);
  const [pickedLookRightIdx, setPickedLookRightIdx] = useState(null);
  const [pickedRule, setPickedRule] = useState(null); // 'down'|'up'
  const [pickedAnswer, setPickedAnswer] = useState(null);

  const [streak, setStreak] = useState(0);
  const [coins, setCoins] = useState(0);
  const [total, setTotal] = useState(0);
  const [right, setRight] = useState(0);

  // sprint
  const [sprintLeft, setSprintLeft] = useState(20);
  const [timeLeft, setTimeLeft] = useState(60);
  const timerRef = useRef(null);

  const celebrateRef = useRef(null);

  const digits = useMemo(() => digitsOf(n), [n]);
  const meta = useMemo(() => getPlaceMeta(n, base), [n, base]);

  const accuracy = total === 0 ? 0 : Math.round((right / total) * 100);

  const chant = () => {
    const phrase = base === 10
      ? "Nearest ten: look at the ones digit. Zero to four round down. Five to nine round up."
      : "Nearest hundred: look at the tens digit. Zero to four round down. Five to nine round up.";
    speak(phrase);
  };

  function newQuestion(nextBase = base, nextLevel = level) {
    const digitsCount = nextBase === 10 ? clamp(2 + Math.floor((nextLevel - 1) / 2), 2, 4) : clamp(3 + Math.floor((nextLevel - 1) / 2), 3, 5);
    const min = Math.pow(10, digitsCount - 1);
    const max = Math.pow(10, digitsCount) - 1;

    // Avoid very small for base 100 when digitsCount==3 maybe 100-999 is fine.
    const num = randInt(min, max);
    const ans = roundNearest(num, nextBase);

    setN(num);
    setCorrect(String(ans));
    setChoices(makeChoices(ans, nextBase));

    // reset interaction state
    setStep(mode === "training" ? 1 : 0);
    setPickedLookRightIdx(null);
    setPickedRule(null);
    setPickedAnswer(null);
  }

  useEffect(() => {
    newQuestion(base, level);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    // reset when base changes
    newQuestion(base, level);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base]);

  useEffect(() => {
    if (mode !== "sprint") {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    // start / restart sprint timer
    setTimeLeft(60);
    setSprintLeft(20);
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
    if (mode !== "sprint") return;
    if (timeLeft <= 0) {
      if (timerRef.current) clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, [timeLeft, mode]);

  function gradeAnswer(choice) {
    const isCorrect = String(choice) === String(correct);

    setTotal((t) => t + 1);
    if (isCorrect) {
      setRight((r) => r + 1);
      setStreak((s) => s + 1);
      setCoins((c) => c + 2);
      confettiBurst(celebrateRef.current);

      // gentle adapt: every 5 streak -> level up
      setStreak((s) => {
        const next = s + 1;
        if (next % 5 === 0) setLevel((lv) => lv + 1);
        return next;
      });

      speak("Correct! Great rounding.");
    } else {
      setStreak(0);
      setCoins((c) => Math.max(0, c - 1));
      speak("Not yet. Remember: look right. Zero to four down, five to nine up.");
    }

    if (mode === "sprint") {
      setSprintLeft((k) => k - 1);
      setTimeout(() => {
        // sprint ends
        setSprintLeft((k) => {
          const next = k - 1;
          if (next <= 0 || timeLeft <= 0) {
            return 0;
          }
          return next;
        });
        if (timeLeft > 0) newQuestion(base, level);
      }, 550);
    } else {
      // training: after final step, go next
      setTimeout(() => newQuestion(base, level), isCorrect ? 650 : 900);
    }
  }

  // training interactions
  const lookRightLabel = base === 10 ? "ones" : "tens";
  const roundingLabel = base === 10 ? "tens" : "hundreds";

  const coachText = useMemo(() => {
    if (mode === "sprint") {
      return "Sprint time! Answer fast, but the rule still applies: Look right → 0–4 down, 5–9 up.";
    }

    if (step === 1) return `Step 1: Find the ${lookRightLabel} digit. Tap it.`;
    if (step === 2) return `Step 2: The ${lookRightLabel} digit is ${meta.lookRightDigit}. Is it 0–4 (DOWN) or 5–9 (UP)? Tap the rule.`;
    if (step === 3) return `Step 3: Choose the rounded answer (nearest ${base}).`;
    return "Rounding mode: practice makes your brain do backflips.";
  }, [mode, step, lookRightLabel, meta.lookRightDigit, base]);

  const isDown = meta.lookRightDigit <= 4;
  const expectedRule = isDown ? "down" : "up";

  const explain = useMemo(() => {
    const { lower, upper, half } = lowerUpper(n, base);
    const baseWord = base === 10 ? "ten" : "hundred";
    const lookWord = base === 10 ? "ones" : "tens";

    return {
      lower,
      upper,
      half,
      line1: `We are rounding ${n} to the nearest ${baseWord}.`,
      line2: `Look at the ${lookWord} digit: it is ${meta.lookRightDigit}.`,
      line3: meta.lookRightDigit <= 4
        ? `Because ${meta.lookRightDigit} is 0–4, we round DOWN to ${lower}.`
        : `Because ${meta.lookRightDigit} is 5–9, we round UP to ${upper}.`,
    };
  }, [n, base, meta.lookRightDigit]);

  const sprintOver = mode === "sprint" && (timeLeft <= 0 || sprintLeft <= 0);

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_20%_10%,#cffafe,transparent_40%),radial-gradient(circle_at_80%_0%,#fbcfe8,transparent_35%),radial-gradient(circle_at_50%_100%,#d9f99d,transparent_45%)]">
      <div className="max-w-6xl mx-auto px-4 py-6">
        <header className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-2xl border-2 border-black shadow-[5px_5px_0_0_#000] bg-white">
              <span className="text-xl">🚀</span>
              <span className="font-extrabold text-lg">Sanvika Srinika Rounding Rocket Arcade</span>
              <span className="text-sm opacity-70 font-semibold">Grade 3</span>
            </div>
            <div className="mt-2 text-sm md:text-base font-semibold opacity-90">
              Beat the “rounding confusion monster” by practicing the rule… again… and again… and again. 🧠⚔️
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge>🪙 Coins: {coins}</Badge>
            <Badge>🔥 Streak: {streak}</Badge>
            <Badge>🎯 Accuracy: {accuracy}%</Badge>
            <Badge>🧩 Level: {level}</Badge>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mt-6">
          {/* Left: Main Game */}
          <div className="lg:col-span-2 space-y-5">
            <div className="rounded-3xl border-2 border-black shadow-[8px_8px_0_0_#000] bg-white p-4 md:p-6">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="font-extrabold text-lg">Choose your mission:</div>
                  <button
                    onClick={() => setBase(10)}
                    className={
                      "px-3 py-2 rounded-xl border-2 border-black shadow-[3px_3px_0_0_#000] font-bold active:translate-x-[2px] active:translate-y-[2px] " +
                      (base === 10 ? "bg-cyan-200" : "bg-white hover:bg-gray-50")
                    }
                  >
                    Nearest 10
                  </button>
                  <button
                    onClick={() => setBase(100)}
                    className={
                      "px-3 py-2 rounded-xl border-2 border-black shadow-[3px_3px_0_0_#000] font-bold active:translate-x-[2px] active:translate-y-[2px] " +
                      (base === 100 ? "bg-fuchsia-200" : "bg-white hover:bg-gray-50")
                    }
                  >
                    Nearest 100
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => setMode("training")}
                    className={
                      "px-3 py-2 rounded-xl border-2 border-black shadow-[3px_3px_0_0_#000] font-bold active:translate-x-[2px] active:translate-y-[2px] " +
                      (mode === "training" ? "bg-lime-200" : "bg-white hover:bg-gray-50")
                    }
                  >
                    🧠 Training
                  </button>
                  <button
                    onClick={() => setMode("sprint")}
                    className={
                      "px-3 py-2 rounded-xl border-2 border-black shadow-[3px_3px_0_0_#000] font-bold active:translate-x-[2px] active:translate-y-[2px] " +
                      (mode === "sprint" ? "bg-yellow-200" : "bg-white hover:bg-gray-50")
                    }
                  >
                    ⚡ Sprint (20)
                  </button>
                  <button
                    onClick={() => {
                      setLevel(1);
                      setCoins(0);
                      setStreak(0);
                      setTotal(0);
                      setRight(0);
                      newQuestion(base, 1);
                    }}
                    className="px-3 py-2 rounded-xl border-2 border-black shadow-[3px_3px_0_0_#000] bg-white hover:bg-gray-50 font-bold active:translate-x-[2px] active:translate-y-[2px]"
                  >
                    ♻️ Reset
                  </button>
                </div>
              </div>

              {/* Sprint HUD */}
              {mode === "sprint" && (
                <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-2">
                  <div className="rounded-2xl border-2 border-black shadow-[4px_4px_0_0_#000] bg-yellow-100 p-3 font-extrabold text-center">
                    ⏱️ Time: {Math.max(0, timeLeft)}
                  </div>
                  <div className="rounded-2xl border-2 border-black shadow-[4px_4px_0_0_#000] bg-cyan-100 p-3 font-extrabold text-center">
                    📦 Left: {Math.max(0, sprintLeft)}
                  </div>
                  <div className="rounded-2xl border-2 border-black shadow-[4px_4px_0_0_#000] bg-lime-100 p-3 font-extrabold text-center">
                    🎯 Right: {right}
                  </div>
                  <div className="rounded-2xl border-2 border-black shadow-[4px_4px_0_0_#000] bg-fuchsia-100 p-3 font-extrabold text-center">
                    🧮 Total: {total}
                  </div>
                </div>
              )}

              {/* Question Card */}
              <div className="mt-5 rounded-3xl border-2 border-black shadow-[8px_8px_0_0_#000] bg-[linear-gradient(135deg,#fff, #fff 55%, #f8fafc)] p-5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="font-extrabold text-base md:text-lg">
                    Round to nearest <span className="underline">{base}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        chant();
                      }}
                      className="px-3 py-2 rounded-xl border-2 border-black shadow-[3px_3px_0_0_#000] bg-lime-200 font-bold active:translate-x-[2px] active:translate-y-[2px]"
                    >
                      🔊 Rule
                    </button>
                    <button
                      onClick={() => newQuestion(base, level)}
                      className="px-3 py-2 rounded-xl border-2 border-black shadow-[3px_3px_0_0_#000] bg-white hover:bg-gray-50 font-bold active:translate-x-[2px] active:translate-y-[2px]"
                    >
                      🎲 New
                    </button>
                  </div>
                </div>

                <div className="mt-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                  <div className="flex items-center gap-2" ref={celebrateRef}>
                    {digits.map((d, i) => {
                      const isLook = i === meta.lookRightIdx;
                      const isRound = i === meta.roundingIdx;
                      const label = isLook ? `LOOK (${lookRightLabel})` : isRound ? `ROUND (${roundingLabel})` : "";
                      const active = (pickedLookRightIdx === i && step >= 1) || (isLook && mode === "sprint");
                      return (
                        <DigitChip
                          key={i}
                          d={d}
                          label={label}
                          active={active}
                          onClick={() => {
                            if (mode === "sprint") return;
                            if (step !== 1) return;
                            setPickedLookRightIdx(i);
                            if (i === meta.lookRightIdx) {
                              speak(`Yes! The ${lookRightLabel} digit is ${d}.`);
                              setStep(2);
                            } else {
                              speak(`Not that one. Look at the ${lookRightLabel} digit.`);
                            }
                          }}
                        />
                      );
                    })}
                  </div>

                  <div className="flex-1">
                    <NumberLine n={n} base={base} />
                  </div>
                </div>

                {/* Training Step 2: rule pick */}
                {mode === "training" && (
                  <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-3">
                    <BigButton
                      disabled={step < 2}
                      onClick={() => {
                        if (step < 2) return;
                        setPickedRule("down");
                        if (expectedRule === "down") {
                          speak("Correct: zero to four means round down.");
                          setStep(3);
                        } else {
                          speak("Careful: five to nine means round up.");
                        }
                      }}
                      className={(pickedRule === "down" ? "bg-cyan-200" : "bg-cyan-100") + ""}
                    >
                      ⬇️ 0–4 → ROUND DOWN
                    </BigButton>

                    <BigButton
                      disabled={step < 2}
                      onClick={() => {
                        if (step < 2) return;
                        setPickedRule("up");
                        if (expectedRule === "up") {
                          speak("Correct: five to nine means round up.");
                          setStep(3);
                        } else {
                          speak("Careful: zero to four means round down.");
                        }
                      }}
                      className={(pickedRule === "up" ? "bg-fuchsia-200" : "bg-fuchsia-100") + ""}
                    >
                      ⬆️ 5–9 → ROUND UP
                    </BigButton>
                  </div>
                )}

                {/* Answer choices */}
                <div className="mt-5">
                  <div className="font-extrabold mb-2">Choose the rounded answer:</div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {choices.map((c, idx) => {
                      const tint = neonColors[idx % neonColors.length];
                      const disabled = mode === "training" ? step < 3 : sprintOver;
                      return (
                        <BigButton
                          key={c + idx}
                          disabled={disabled}
                          onClick={() => {
                            if (disabled) return;
                            setPickedAnswer(c);
                            gradeAnswer(c);
                          }}
                          className={`${tint} text-black`}
                        >
                          {c}
                        </BigButton>
                      );
                    })}
                  </div>

                  {/* Explain panel */}
                  <div className="mt-4 rounded-2xl border-2 border-black shadow-[5px_5px_0_0_#000] bg-gray-50 p-4">
                    <div className="font-extrabold">Mini-explanation (always on):</div>
                    <div className="mt-2 text-sm md:text-base space-y-1">
                      <div>• {explain.line1}</div>
                      <div>• {explain.line2}</div>
                      <div>• {explain.line3}</div>
                      <div className="mt-2 font-extrabold text-center p-3 rounded-xl border-2 border-black bg-yellow-100">
                        Look right 👀 → 0–4 down ⬇️, 5–9 up ⬆️
                      </div>
                    </div>
                  </div>

                  {mode === "training" && (
                    <div className="mt-4">
                      <CoachToast text={coachText} />
                    </div>
                  )}

                  {mode === "sprint" && (
                    <div className="mt-4">
                      <CoachToast
                        text={
                          sprintOver
                            ? `Sprint over! Accuracy ${accuracy}%. Coins ${coins}. Your brain just did cardio.`
                            : coachText
                        }
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Drill Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-3xl border-2 border-black shadow-[8px_8px_0_0_#000] bg-white p-5">
                <div className="font-extrabold text-lg">🏋️ 3-minute confidence drill</div>
                <div className="mt-2 text-sm md:text-base space-y-2">
                  <div>1) Choose <b>Training</b>.</div>
                  <div>2) Do <b>10 questions</b> without rushing.</div>
                  <div>3) Every time, say the chant out loud:</div>
                  <div className="p-3 rounded-xl border-2 border-black bg-yellow-100 font-extrabold text-center">
                    “Look right 👀 → 0–4 down ⬇️, 5–9 up ⬆️”
                  </div>
                  <div>4) Then try <b>Sprint</b> once.</div>
                </div>
              </div>

              <div className="rounded-3xl border-2 border-black shadow-[8px_8px_0_0_#000] bg-white p-5">
                <div className="font-extrabold text-lg">🧙‍♂️ The "Why" in one sentence</div>
                <div className="mt-2 text-sm md:text-base">
                  Rounding picks the <b>closest</b> ten/hundred. The “halfway” line is where it switches.
                  If the look-right digit is <b>5 or more</b>, you’re past halfway, so you go <b>up</b>.
                </div>
                <div className="mt-3 text-sm font-semibold opacity-80">
                  Bonus nerd fact: this is basically “nearest neighbor” for numbers. Your brain is doing geometry on a number line.
                </div>
              </div>
            </div>
          </div>

          {/* Right: Rule + Help */}
          <div className="space-y-5">
            <RuleBox base={base} onChant={chant} />

            <div className="rounded-3xl border-2 border-black shadow-[8px_8px_0_0_#000] bg-white p-5">
              <div className="font-extrabold text-lg">🧩 Hint ladder (when stuck)</div>
              <div className="mt-2 space-y-2 text-sm md:text-base">
                <div className="p-3 rounded-xl border-2 border-black bg-gray-50">
                  <b>Hint 1:</b> Find the digit <b>right next</b> to the rounding place.
                </div>
                <div className="p-3 rounded-xl border-2 border-black bg-gray-50">
                  <b>Hint 2:</b> Ask: is that digit in <b>0–4</b> or <b>5–9</b>?
                </div>
                <div className="p-3 rounded-xl border-2 border-black bg-gray-50">
                  <b>Hint 3:</b> Compare to halfway: {base === 10 ? "5" : "50"}.
                </div>
                <div className="p-3 rounded-xl border-2 border-black bg-gray-50">
                  <b>Full:</b> {n} → {correct}
                </div>
              </div>
            </div>

            <div className="rounded-3xl border-2 border-black shadow-[8px_8px_0_0_#000] bg-white p-5">
              <div className="font-extrabold text-lg">🎮 Teacher controls</div>
              <div className="mt-2 text-sm md:text-base space-y-2">
                <button
                  onClick={() => {
                    // boost challenge
                    setLevel((lv) => lv + 1);
                    speak("Level up! Bigger numbers incoming.");
                    newQuestion(base, level + 1);
                  }}
                  className="w-full px-4 py-3 rounded-2xl border-2 border-black shadow-[5px_5px_0_0_#000] bg-white hover:bg-gray-50 font-extrabold active:translate-x-[2px] active:translate-y-[2px]"
                >
                  🧗 Make it harder
                </button>
                <button
                  onClick={() => {
                    // reduce challenge
                    setLevel((lv) => Math.max(1, lv - 1));
                    speak("Easier mode. Confidence first.");
                    newQuestion(base, Math.max(1, level - 1));
                  }}
                  className="w-full px-4 py-3 rounded-2xl border-2 border-black shadow-[5px_5px_0_0_#000] bg-white hover:bg-gray-50 font-extrabold active:translate-x-[2px] active:translate-y-[2px]"
                >
                  🛟 Make it easier
                </button>
                <div className="text-xs opacity-80">
                  Tip: keep it on Training until the student can say the rule before clicking.
                </div>
              </div>
            </div>

            <div className="rounded-3xl border-2 border-black shadow-[8px_8px_0_0_#000] bg-white p-5">
              <div className="font-extrabold text-lg">🏁 Goal for confidence</div>
              <div className="mt-2 text-sm md:text-base">
                Hit <b>80% accuracy</b> in Sprint two times in a row.
                When that happens, rounding is no longer scary — it’s just a button you press with wisdom.
              </div>
            </div>
          </div>
        </div>

        <footer className="mt-8 text-center text-xs opacity-70">
          Built for touch + repetition. The universe is weird, but rounding is not.
        </footer>
      </div>
    </div>
  );
}
