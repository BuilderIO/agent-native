CREATE TABLE "User" (
  "user_name" VARCHAR(100) PRIMARY KEY,
  "password" VARCHAR(100) NOT NULL
);

CREATE TABLE "Schedules" (
  "id" INTEGER PRIMARY KEY,
  "description" TEXT,
  "status" VARCHAR(50),
  "target_date" DATE,
  "user_name" VARCHAR(100) REFERENCES "User"("user_name")
);

CREATE TABLE "Schedule_history" (
  "schedule_id" INTEGER REFERENCES "Schedules"("id"),
  "description" TEXT,
  "update" TEXT,
  "time" TIMESTAMP
);
