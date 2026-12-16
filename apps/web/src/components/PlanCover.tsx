import { coverOf } from '@fitsync/shared-types';
import React from 'react';
import { mediaUrl } from '../lib/api';
import type { Plan } from '../lib/types';
import Figure from '../library/Figure';

export interface CoverExercise { image?: { url: string; small: string } | null; move?: string | null; equipment?: string | null }
export const exercisesOf = (plan: Pick<Plan, 'exercises'>): CoverExercise[] => plan.exercises.map(({ exercise }) => ({ image: exercise.image, move: exercise.move, equipment: exercise.equipment?.slug }));

/** The picture of a plan always shows one of its own exercises: its photo, else the moving figure, else only colour. */
const PlanCover: React.FC<{ exercises: CoverExercise[]; large?: boolean; className?: string }> = ({ exercises, large, className = '' }) => {
  const cover = coverOf(exercises);
  return (
    <span aria-hidden className={`plan-cover ${className}`}>
      {cover.image ? <img src={mediaUrl(large ? cover.image.url : cover.image.small)} alt="" loading="lazy" draggable={false} /> : cover.move ? <Figure still={!large} move={cover.move} equipment={cover.equipment} className="h-[92%]" /> : <span className="material-symbols-outlined !text-3xl">fitness_center</span>}
    </span>
  );
};

export default PlanCover;
