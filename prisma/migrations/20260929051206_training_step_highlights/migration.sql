-- AlterTable
ALTER TABLE "training_steps" ADD COLUMN     "highlights" TEXT[] DEFAULT ARRAY[]::TEXT[];
