-- AlterTable
ALTER TABLE "User" ADD COLUMN     "resetPasswordAttempts" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "resetPasswordExpiresAt" TIMESTAMP(3),
ADD COLUMN     "tokenVersion" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "verificationAttempts" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "verificationExpiresAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "TrainerRating" (
    "id" TEXT NOT NULL,
    "trainerId" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TrainerRating_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TrainerRating_trainerId_clientId_key" ON "TrainerRating"("trainerId", "clientId");

-- CreateIndex
CREATE INDEX "User_trainerId_idx" ON "User"("trainerId");

-- CreateIndex
CREATE INDEX "WorkoutPlan_clientId_scheduledDate_idx" ON "WorkoutPlan"("clientId", "scheduledDate");

-- CreateIndex
CREATE INDEX "WorkoutPlan_createdById_createdAt_idx" ON "WorkoutPlan"("createdById", "createdAt");

-- CreateIndex
CREATE INDEX "WorkoutExercise_workoutPlanId_idx" ON "WorkoutExercise"("workoutPlanId");

-- CreateIndex
CREATE INDEX "WorkoutSet_workoutExerciseId_idx" ON "WorkoutSet"("workoutExerciseId");

-- CreateIndex
CREATE INDEX "WorkoutSet_workoutSessionId_idx" ON "WorkoutSet"("workoutSessionId");

-- CreateIndex
CREATE INDEX "BiometricLog_userId_loggedAt_idx" ON "BiometricLog"("userId", "loggedAt");

-- CreateIndex
CREATE INDEX "Message_senderId_createdAt_idx" ON "Message"("senderId", "createdAt");

-- CreateIndex
CREATE INDEX "Message_receiverId_isRead_createdAt_idx" ON "Message"("receiverId", "isRead", "createdAt");

-- CreateIndex
CREATE INDEX "Message_groupId_createdAt_idx" ON "Message"("groupId", "createdAt");

-- CreateIndex
CREATE INDEX "Notification_userId_createdAt_idx" ON "Notification"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "TrainerRating" ADD CONSTRAINT "TrainerRating_trainerId_fkey" FOREIGN KEY ("trainerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrainerRating" ADD CONSTRAINT "TrainerRating_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Codes sent before this change were stored readable. They stop working.
UPDATE "User" SET "verificationCode" = NULL, "resetPasswordCode" = NULL;
