"use client";
import { useCallback, useState, useMemo } from "react";
import { useFullscreen } from "../../../_hooks/useFullscreen";
import { useScorePlayback } from "../../../_hooks/useScorePlayback";
import PlaybackControlsView from "../../../_components/PlaybackControlsView";
import ScoreView from "../../../_components/ScoreView";
import ToolbarView from "../../../_components/ToolbarView";
import { exerciseLoops } from "../utils/exerciseLoops";
import { shuffleFills } from "../utils/shuffleFills";
import { fillHands } from "../utils/fillHands";
import ExerciseHeaderView from "../view/ExerciseHeaderView";
import PracticeOptionsView from "../view/PracticeOptionsView";
import type { Practice } from "../types";

function printScore() {
  window.print();
}
export default function FillsController({ practice }: { practice: Practice }) {
  const [level, setLevel] = useState(1);
  const { full, toggleFullscreen } = useFullscreen();
  const [score, setScore] = useState(practice);
  const [showHands, setShowHands] = useState(false);
  const [random, setRandom] = useState(false);
  const { name, bars, exercises } = score.levels[level];
  const nextRound = () => setScore(shuffleFills(score, level));
  const { scoreProps, controlsProps, resetPlayback, toggleLoop } =
    useScorePlayback(bars, practice.bpm, random ? nextRound : undefined);
  const range =
    scoreProps.selection.mode === "active" ? scoreProps.selection.range : null;
  const hands = useMemo(
    () => (showHands ? fillHands(bars, exercises) : undefined),
    [showHands, bars, exercises],
  );
  const rows = useMemo(
    () =>
      exercises.map(({ rhythm, title, length }, row) => {
        const part = `${rhythm} → ${title}`;
        const loop = exerciseLoops(row, length, range);
        return {
          part,
          heading: (
            <ExerciseHeaderView
              part={part}
              fillLength={length}
              rowActive={loop.rowActive}
              fillActive={loop.fillActive}
              onLoopRow={() => toggleLoop(loop.start, loop.end)}
              onLoopFill={() => toggleLoop(loop.fillStart, loop.end)}
            />
          ),
        };
      }),
    [exercises, range, toggleLoop],
  );
  const options = useMemo(
    () => (
      <PracticeOptionsView
        showHands={showHands}
        random={random}
        onToggleHands={() => setShowHands((value) => !value)}
        onToggleRandom={() => setRandom((value) => !value)}
      />
    ),
    [showHands, random],
  );
  const selectLevel = useCallback(
    (index: number) => {
      if (index === level) return;
      resetPlayback();
      setLevel(index);
    },
    [level, resetPlayback],
  );
  return (
    <>
      <main>
        <ToolbarView
          levels={practice.levels}
          level={level}
          full={full}
          onSelectLevel={selectLevel}
          onToggleFullscreen={toggleFullscreen}
          onPrint={printScore}
        >
          {options}
        </ToolbarView>
        <ScoreView
          title={practice.title}
          artist={practice.artist}
          bpm={practice.bpm}
          subtitle={
            <>
              4/4 <span>·</span> {name}
            </>
          }
          rows={rows}
          hands={hands}
          {...scoreProps}
        />
      </main>
      <PlaybackControlsView {...controlsProps} />
    </>
  );
}
