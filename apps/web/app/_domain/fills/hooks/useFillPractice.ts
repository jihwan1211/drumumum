import { useCallback, useMemo, useState } from "react";
import { BARS_PER_EXERCISE } from "@/_domain/fills/constants";
import type { Practice } from "@/_domain/fills/types";
import { fillHands } from "@/_domain/fills/utils/fillHands";
import { shuffleFills } from "@/_domain/fills/utils/shuffleFills";
import { useScorePlayback } from "@/_hooks/useScorePlayback";

export function useFillPractice(practice: Practice) {
  const [level, setLevel] = useState(0);
  const [score, setScore] = useState(practice);
  const [random, setRandom] = useState(false);
  const [showHands, setShowHands] = useState(false);
  const { name, bars, exercises } = score.levels[level];
  const nextRound = () => setScore(shuffleFills(score, level));
  const { scoreProps, controlsProps, resetPlayback, toggleLoop } =
    useScorePlayback(bars, practice.bpm, {
      barsPerRow: BARS_PER_EXERCISE,
      resumeAll: random,
      onRound: random ? nextRound : undefined,
    });
  const { onCycleRepeat } = controlsProps;
  const mode = scoreProps.selection.mode;
  const toggleRandom = useCallback(() => {
    if (!random && mode === "off") onCycleRepeat();
    setRandom(!random);
  }, [mode, random, onCycleRepeat]);

  // Only an explicit switch to "off" cancels random rounds.
  const cycleRepeat = () => {
    if (mode === "active" || mode === "selecting") setRandom(false);
    onCycleRepeat();
  };
  const selectLevel = useCallback(
    (index: number) => {
      if (index === level) return;
      resetPlayback();
      setLevel(index);
    },
    [level, resetPlayback],
  );
  const toggleHands = useCallback(() => setShowHands((value) => !value), []);
  const hands = useMemo(
    () => (showHands ? fillHands(bars, exercises) : undefined),
    [showHands, bars, exercises],
  );
  return {
    level,
    name,
    exercises,
    hands,
    showHands,
    random,
    toggleHands,
    toggleRandom,
    selectLevel,
    scoreProps,
    controlsProps: { ...controlsProps, onCycleRepeat: cycleRepeat },
    toggleLoop,
  };
}
