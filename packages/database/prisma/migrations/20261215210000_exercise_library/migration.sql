-- CreateEnum
CREATE TYPE "Measure" AS ENUM ('REPS', 'TIME');

-- AlterTable
ALTER TABLE "Equipment" ADD COLUMN     "about" TEXT,
ADD COLUMN     "image" JSONB,
ADD COLUMN     "kind" TEXT,
ADD COLUMN     "slug" TEXT,
ADD COLUMN     "weights" DOUBLE PRECISION[];

-- AlterTable
ALTER TABLE "Muscle" ADD COLUMN     "about" TEXT,
ADD COLUMN     "does" TEXT,
ADD COLUMN     "latin" TEXT,
ADD COLUMN     "map" TEXT[],
ADD COLUMN     "slug" TEXT;

-- AlterTable
ALTER TABLE "Exercise" ADD COLUMN     "category" TEXT NOT NULL DEFAULT 'Strength',
ADD COLUMN     "credit" JSONB,
ADD COLUMN     "family" TEXT,
ADD COLUMN     "force" TEXT,
ADD COLUMN     "image" JSONB,
ADD COLUMN     "level" TEXT,
ADD COLUMN     "measure" "Measure" NOT NULL DEFAULT 'REPS',
ADD COLUMN     "mechanic" TEXT,
ADD COLUMN     "move" TEXT,
ADD COLUMN     "needs" TEXT[],
ADD COLUMN     "slug" TEXT,
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "video" JSONB;

-- AlterTable
ALTER TABLE "WorkoutExercise" ADD COLUMN     "equipmentId" TEXT;

-- AlterTable
ALTER TABLE "WorkoutSet" ADD COLUMN     "doneAt" TIMESTAMP(3),
ADD COLUMN     "durationSec" INTEGER,
ADD COLUMN     "expectedSeconds" INTEGER,
ADD COLUMN     "restSec" INTEGER;

-- CreateTable
CREATE TABLE "LibraryState" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "version" TEXT NOT NULL,

    CONSTRAINT "LibraryState_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Equipment_slug_key" ON "Equipment"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Muscle_slug_key" ON "Muscle"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Exercise_slug_key" ON "Exercise"("slug");

-- CreateIndex
CREATE INDEX "Exercise_family_idx" ON "Exercise"("family");

-- AddForeignKey
ALTER TABLE "WorkoutExercise" ADD CONSTRAINT "WorkoutExercise_equipmentId_fkey" FOREIGN KEY ("equipmentId") REFERENCES "Equipment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

