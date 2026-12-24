"use client";
import { useMemo } from "react";
import PlaybackControlsView from "@/_components/PlaybackControlsView";
import ScoreView from "@/_components/ScoreView";
import ToolbarView from "@/_components/ToolbarView";
import { useFillPractice } from "@/_domain/fills/hooks/useFillPractice";
import type { Practice } from "@/_domain/fills/types";
import { exerciseLoops } from "@/_domain/fills/utils/exerciseLoops";
import ExerciseHeaderView from "@/_domain/fills/view/ExerciseHeaderView";
import PracticeOptionsView from "@/_domain/fills/view/PracticeOptionsView";
import { useFullscreen } from "@/_hooks/useFullscreen";

export default function FillsController({ practice }: { practice: Practice }) {
  const { full, toggleFullscreen } = useFullscreen();
  const {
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
    controlsProps,
    toggleLoop,
  } = useFillPractice(practice);
  const range =
    scoreProps.selection.mode === "active" ? scoreProps.selection.range : null;
  const rows = useMemo(
    () =>
      exercises.map(({ rhythm, title, length }, row) => {
        const part = `${rhythm} → ${title}`;
        const loop = exerciseLoops(row, range);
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
        onToggleHands={toggleHands}
        onToggleRandom={toggleRandom}
      />
    ),
    [showHands, random, toggleHands, toggleRandom],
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
