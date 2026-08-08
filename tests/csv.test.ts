import { describe, it, expect } from "vitest";
import { toCsv, parseCsv } from "../src/lib/csv";

describe("csv round trip", () => {
  it("escapes commas, quotes and newlines and parses them back", () => {
    const csv = toCsv(
      ["name", "note"],
      [
        ["Simple", "no special chars"],
        ["Comma, here", 'Quote " inside'],
        ["Multi\nline", "value"],
      ]
    );
    const rows = parseCsv(csv);
    expect(rows[0]).toEqual(["name", "note"]);
    expect(rows[1]).toEqual(["Simple", "no special chars"]);
    expect(rows[2]).toEqual(["Comma, here", 'Quote " inside']);
    expect(rows[3]).toEqual(["Multi\nline", "value"]);
  });

  it("parses a plain CSV without quoting", () => {
    const rows = parseCsv("a,b,c\n1,2,3\n");
    expect(rows).toEqual([
      ["a", "b", "c"],
      ["1", "2", "3"],
    ]);
  });
});
