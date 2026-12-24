import { describe, expect, it } from "vitest";
import {
  currencyDecimals,
  formatMoney,
  moneyToInput,
  parseMoneyInput,
} from "@/shared/money";
import { dateInputValue } from "@/shared/datetime";

describe("money", () => {
  it("parses decimal amounts into exact minor units", () => {
    expect(parseMoneyInput("12.34", "EUR")).toEqual({ amountMinor: 1234, currency: "EUR" });
    expect(parseMoneyInput("12,5", "EUR")).toEqual({ amountMinor: 1250, currency: "EUR" });
    expect(parseMoneyInput("1000", "JPY")).toEqual({ amountMinor: 1000, currency: "JPY" });
    expect(parseMoneyInput(" 0 ", "EUR")).toEqual({ amountMinor: 0, currency: "EUR" });
  });

  it("rejects impossible precision and malformed input", () => {
    expect(parseMoneyInput("12.345", "EUR")).toBeNull();
    expect(parseMoneyInput("1,234.56", "EUR")).toBeNull();
    expect(parseMoneyInput("abc", "EUR")).toBeNull();
    expect(parseMoneyInput("12", "NOPE")).toBeNull();
  });

  it("uses currency-specific decimal precision", () => {
    expect(currencyDecimals("EUR")).toBe(2);
    expect(currencyDecimals("JPY")).toBe(0);
    expect(parseMoneyInput("12.5", "JPY")).toBeNull();
  });

  it("formats and round-trips through the input representation", () => {
    const money = { amountMinor: 123456, currency: "EUR" };
    expect(moneyToInput(money)).toBe("1234.56");
    expect(parseMoneyInput(moneyToInput(money), "EUR")).toEqual(money);
    expect(formatMoney(money)).toContain("1,234.56");
  });

  it("computes a local date from an instant", () => {
    expect(dateInputValue(new Date("2026-12-24T23:30:00Z"), "Europe/Amsterdam")).toBe("2026-12-25");
  });
});
