import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  date,
  primaryKey,
  unique,
  index,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  // อีเมลอาจเป็น NULL ได้สำหรับผู้ใช้ที่เข้าสู่ระบบด้วย LINE/เบอร์โทรเท่านั้น (PostgreSQL อนุญาต NULL ซ้ำใน unique ได้)
  email: text("email").unique(),
  phone: text("phone").default(""),
  // รหัสผ่านอาจเป็น NULL ได้สำหรับผู้ใช้ OAuth/OTP ล้วน (ไม่มีรหัสผ่านในระบบ)
  passwordHash: text("password_hash"),
  role: text("role").notNull().default("customer"), // customer | admin
  isActive: boolean("is_active").notNull().default(true),
  avatarUrl: text("avatar_url").default(""),
  emailVerified: boolean("email_verified").notNull().default(false),
  authProvider: text("auth_provider").notNull().default("email"), // ช่องทางหลักที่สมัครครั้งแรก: email|google|line|facebook|apple|github|otp-email|otp-phone|custom
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("users_name_idx").on(t.name), index("users_phone_idx").on(t.phone)]);

// บัญชีผู้ให้บริการภายนอกที่ผูกกับผู้ใช้ของร้าน (หนึ่งผู้ใช้มีได้หลายช่องทาง, หนึ่งบัญชีภายนอกผูกได้ผู้ใช้เดียว)
export const oauthAccounts = pgTable(
  "oauth_accounts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(), // google|line|facebook|apple|github|custom
    providerUserId: text("provider_user_id").notNull(),
    email: text("email").default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("oauth_provider_user_unique").on(t.provider, t.providerUserId),
    index("oauth_accounts_user_idx").on(t.userId),
  ]
);

// รหัส OTP / รหัสรีเซ็ตรหัสผ่าน (เก็บเฉพาะ hash ของรหัส ไม่เก็บรหัสจริง)
export const loginCodes = pgTable("login_codes", {
  id: uuid("id").primaryKey().defaultRandom(),
  channel: text("channel").notNull(), // email | phone
  destination: text("destination").notNull(), // อีเมล (ตัวเล็ก) หรือเบอร์โทรที่ normalize แล้ว
  purpose: text("purpose").notNull().default("login"), // login | reset
  codeHash: text("code_hash").notNull(),
  name: text("name").default(""), // ชื่อที่ผู้ใช้กรอกตอนขอ OTP เพื่อใช้ตั้งชื่อบัญชีใหม่ (ถ้ายังไม่มีบัญชี)
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  attempts: integer("attempts").notNull().default(0),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("login_codes_lookup_idx").on(t.channel, t.destination, t.purpose, t.createdAt)]);

export const services = pgTable("services", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  description: text("description").default(""),
  category: text("category").default("ทั่วไป"),
  price: integer("price").notNull(), // บาท
  durationMin: integer("duration_min").notNull(),
  color: text("color").default("#b45309"),
  isActive: boolean("is_active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const barbers = pgTable("barbers", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  nickname: text("nickname").default(""),
  phone: text("phone").default(""),
  specialty: text("specialty").default(""),
  bio: text("bio").default(""),
  color: text("color").default("#0f766e"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const barberServices = pgTable(
  "barber_services",
  {
    barberId: uuid("barber_id").notNull().references(() => barbers.id, { onDelete: "cascade" }),
    serviceId: uuid("service_id").notNull().references(() => services.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.barberId, t.serviceId] })]
);

export const shopSettings = pgTable("shop_settings", {
  id: integer("id").primaryKey(),
  shopName: text("shop_name").notNull().default("Mane Studio"),
  phone: text("phone").default("02-123-4567"),
  address: text("address").default(""),
  openTime: text("open_time").notNull().default("09:00"),
  closeTime: text("close_time").notNull().default("20:00"),
  slotIntervalMin: integer("slot_interval_min").notNull().default(30),
  maxBookingsPerDay: integer("max_bookings_per_day").notNull().default(40),
  advanceDays: integer("advance_days").notNull().default(30),
  closedWeekdays: integer("closed_weekdays").array().notNull().default([]), // 0=อา. ... 6=ส.
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const shopHolidays = pgTable(
  "shop_holidays",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    holidayDate: date("holiday_date", { mode: "string" }).notNull(),
    name: text("name").notNull().default("วันหยุดร้าน"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("shop_holiday_date_unique").on(t.holidayDate)]
);

export const barberDaysOff = pgTable(
  "barber_days_off",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    barberId: uuid("barber_id").notNull().references(() => barbers.id, { onDelete: "cascade" }),
    offDate: date("off_date", { mode: "string" }).notNull(),
    reason: text("reason").default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("barber_day_off_unique").on(t.barberId, t.offDate),
    index("barber_days_off_date_idx").on(t.offDate),
  ]
);

// เวลาเก็บแบบ Bangkok wall-time: bookingDate (YYYY-MM-DD) + startTime/endTime (HH:mm)
// ช่วยให้ query รายวันและการเปรียบเทียบเวลาแม่นยำ ไม่ติดปัญหา timezone ของเซิร์ฟเวอร์
export const bookings = pgTable("bookings", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: text("code").notNull().unique(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  customerName: text("customer_name").notNull(),
  customerPhone: text("customer_phone").notNull(),
  serviceId: uuid("service_id").notNull().references(() => services.id),
  barberId: uuid("barber_id").notNull().references(() => barbers.id),
  bookingDate: date("booking_date", { mode: "string" }).notNull(),
  startTime: text("start_time").notNull(),
  endTime: text("end_time").notNull(),
  priceSnapshot: integer("price_snapshot").notNull(),
  durationSnapshot: integer("duration_snapshot").notNull(),
  status: text("status").notNull().default("confirmed"), // confirmed|completed|cancelled|no_show
  notes: text("notes").default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  // Booking Engine: ค้นหาคิวของช่างในวันเดียวกันทุกครั้งที่ตรวจคิวว่าง
  index("bookings_barber_date_idx").on(t.barberId, t.bookingDate),
  // ปฏิทินรายวัน / สถิติ
  index("bookings_date_idx").on(t.bookingDate),
  index("bookings_status_idx").on(t.status),
  // ประวัติคิวของลูกค้า
  index("bookings_user_idx").on(t.userId),
]);

export const notifications = pgTable("notifications", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
  bookingId: uuid("booking_id").references(() => bookings.id, { onDelete: "cascade" }),
  type: text("type").notNull().default("booking_created"),
  title: text("title").notNull(),
  message: text("message").notNull().default(""),
  isRead: boolean("is_read").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("notifications_user_idx").on(t.userId, t.createdAt)]);
