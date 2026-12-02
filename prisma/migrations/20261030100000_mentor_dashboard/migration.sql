CREATE TABLE "mentor_dashboard_credentials" (
    "mentor_id" UUID NOT NULL,
    "login_email" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "mentor_dashboard_credentials_pkey" PRIMARY KEY ("mentor_id"),
    CONSTRAINT "mentor_dashboard_credentials_mentor_id_fkey"
        FOREIGN KEY ("mentor_id") REFERENCES "mentors"("id")
        ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "mentor_dashboard_credentials_login_email_key"
    ON "mentor_dashboard_credentials"("login_email");

CREATE TABLE "live_class_mentors" (
    "live_class_id" UUID NOT NULL,
    "mentor_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "live_class_mentors_pkey" PRIMARY KEY ("live_class_id"),
    CONSTRAINT "live_class_mentors_live_class_id_fkey"
        FOREIGN KEY ("live_class_id") REFERENCES "live_classes"("id")
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "live_class_mentors_mentor_id_fkey"
        FOREIGN KEY ("mentor_id") REFERENCES "mentors"("id")
        ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "live_class_mentors_mentor_id_idx" ON "live_class_mentors"("mentor_id");

WITH unique_mentors AS (
    SELECT lower(trim("name")) AS normalized_name, (array_agg("id"))[1] AS mentor_id
    FROM "mentors"
    GROUP BY lower(trim("name"))
    HAVING COUNT(*) = 1
)
INSERT INTO "live_class_mentors" ("live_class_id", "mentor_id")
SELECT live_class."id", unique_mentors.mentor_id
FROM "live_classes" AS live_class
JOIN unique_mentors ON lower(trim(live_class."mentor_name")) = unique_mentors.normalized_name;
