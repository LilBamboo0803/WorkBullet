import { pgTable, serial, timestamp, varchar, text, date, index } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"



export const healthCheck = pgTable("health_check", {
	id: serial().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
});

export const workRecords = pgTable(
  "work_records",
  {
    id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
    project_name: varchar("project_name", { length: 255 }).notNull(),
    work_type: varchar("work_type", { length: 50 }).notNull(),
    swot_category: varchar("swot_category", { length: 10 }).notNull(),
    work_content: text("work_content").notNull(),
    record_date: date("record_date").notNull(),
    created_at: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updated_at: timestamp("updated_at", { withTimezone: true }),
  },
  (table) => [
    index("work_records_record_date_idx").on(table.record_date),
    index("work_records_swot_category_idx").on(table.swot_category),
    index("work_records_work_type_idx").on(table.work_type),
  ]
);
