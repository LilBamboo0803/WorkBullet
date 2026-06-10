import { pgTable, serial, timestamp, index, varchar, text, date } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"



export const healthCheck = pgTable("health_check", {
	id: serial().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
});

export const workRecords = pgTable("work_records", {
	id: varchar({ length: 36 }).default(gen_random_uuid()).primaryKey().notNull(),
	projectName: varchar("project_name", { length: 255 }).notNull(),
	workType: varchar("work_type", { length: 50 }).notNull(),
	quadrant: varchar({ length: 10 }).notNull(),
	workContent: text("work_content").notNull(),
	recordDate: date("record_date").notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index("work_records_quadrant_idx").using("btree", table.quadrant.asc().nullsLast().op("text_ops")),
	index("work_records_record_date_idx").using("btree", table.recordDate.asc().nullsLast().op("date_ops")),
	index("work_records_work_type_idx").using("btree", table.workType.asc().nullsLast().op("text_ops")),
]);
