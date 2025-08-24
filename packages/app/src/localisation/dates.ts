import type { DateType } from "react-native-ui-datepicker"

import i18n from "./index"

export interface DateFormatOptions {
  locale?: string
  dateStyle?: "full" | "long" | "medium" | "short"
  timeStyle?: "full" | "long" | "medium" | "short"
  timeZone?: string
}

function getCurrentLocale(): string {
  return i18n.language || "en-GB"
}

export function parseDate(value: DateType): Date | null {
  const dateType = typeof value

  if (dateType === "string") {
    const date = parseISODate(value as string)
    return date
  }
  if (dateType === "number") {
    return new Date(value as number)
  }
  if (dateType === "object" && value instanceof Date) {
    return value
  }
  return null
}

export function parseISODate(isoString: string): Date {
  const date = new Date(isoString)
  if (isNaN(date.getTime())) {
    throw new Error(`Invalid ISO date string: ${isoString}`)
  }
  return date
}

export function formatDate(date: Date | string, options: DateFormatOptions = {}): string {
  const dateObj = typeof date === "string" ? parseISODate(date) : date
  const { locale = getCurrentLocale(), ...intlOptions } = options

  return new Intl.DateTimeFormat(locale, intlOptions).format(dateObj)
}

export function formatDateTimeShort(date: Date | string, locale = getCurrentLocale()): string {
  return formatDate(date, { locale, dateStyle: "short", timeStyle: "short" })
}

export function formatDateShort(date: Date | string, locale = getCurrentLocale()): string {
  return formatDate(date, { locale, dateStyle: "short" })
}

export function formatDateMedium(date: Date | string, locale = getCurrentLocale()): string {
  return formatDate(date, { locale, dateStyle: "medium" })
}

export function formatDateLong(date: Date | string, locale = getCurrentLocale()): string {
  return formatDate(date, { locale, dateStyle: "long" })
}

export function formatDateFull(date: Date | string, locale = getCurrentLocale()): string {
  return formatDate(date, { locale, dateStyle: "full" })
}

export function formatDateTime(
  date: Date | string,
  locale = getCurrentLocale(),
  dateStyle: "short" | "medium" | "long" = "medium",
  timeStyle: "short" | "medium" | "long" = "short",
): string {
  return formatDate(date, { locale, dateStyle, timeStyle })
}

export function formatTime(date: Date | string, locale = getCurrentLocale()): string {
  return formatDate(date, { locale, timeStyle: "short" })
}

export function formatRelativeTime(date: Date | string, locale = getCurrentLocale()): string {
  const dateObj = typeof date === "string" ? parseISODate(date) : date
  const now = new Date()
  const diffInSeconds = Math.floor((now.getTime() - dateObj.getTime()) / 1000)

  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" })

  if (Math.abs(diffInSeconds) < 60) {
    return rtf.format(-diffInSeconds, "second")
  }

  const diffInMinutes = Math.floor(diffInSeconds / 60)
  if (Math.abs(diffInMinutes) < 60) {
    return rtf.format(-diffInMinutes, "minute")
  }

  const diffInHours = Math.floor(diffInMinutes / 60)
  if (Math.abs(diffInHours) < 24) {
    return rtf.format(-diffInHours, "hour")
  }

  const diffInDays = Math.floor(diffInHours / 24)
  if (Math.abs(diffInDays) < 30) {
    return rtf.format(-diffInDays, "day")
  }

  const diffInMonths = Math.floor(diffInDays / 30)
  if (Math.abs(diffInMonths) < 12) {
    return rtf.format(-diffInMonths, "month")
  }

  const diffInYears = Math.floor(diffInMonths / 12)
  return rtf.format(-diffInYears, "year")
}

export function toISOString(date: Date): string {
  return date.toISOString()
}

export function isValidISODate(isoString: string): boolean {
  try {
    parseISODate(isoString)
    return true
  } catch {
    return false
  }
}
