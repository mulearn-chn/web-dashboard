import { test } from "node:test";
import assert from "node:assert/strict";
import { eventDate } from "../src/lib/event-date.ts";

test("event date labels use the selected calendar date", () => {
  for (const [date, month, label] of [
    ["2026-12-23", "Dec", "23/12"],
    ["2026-02-07", "Feb", "07/02"],
    ["2024-02-29", "Feb", "29/02"],
    ["2027-01-01", "Jan", "01/01"],
  ]) {
    assert.deepEqual(eventDate(date), {
      event_sort_date: date, event_month: month, event_date_label: label,
    });
  }
});

test("invalid or absent dates cannot silently default to today", () => {
  for (const date of [null, undefined, "", "07/02", "0000-01-01", "2026-02-29", "2024-04-31", "2026-10-01T12:00Z"]) {
    assert.equal(eventDate(date), null);
  }
});
