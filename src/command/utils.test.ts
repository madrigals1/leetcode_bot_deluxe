import { describe, expect, it } from "vitest";
import { LeetCodeBotError, InvalidArgumentAmountError } from "@/errors";
import { alice, bob } from "../../tests/fixtures/users";
import {
  buildCompareData,
  buildExample,
  buildProblemsPieData,
  findActivityPeriod,
  parseArgs,
} from "./utils";

describe("parseArgs", () => {
  const singleRequired = [{ name: "username" }];

  it("lowercases arguments", () => {
    expect(parseArgs("/track Alice", singleRequired)).toEqual({
      username: "alice",
    });
  });

  it("collapses multiple spaces", () => {
    expect(parseArgs("/track   alice   ", singleRequired)).toEqual({
      username: "alice",
    });
  });

  it("defaults missing optionals to empty strings", () => {
    expect(
      parseArgs("/compare", [
        { name: "username1", optional: true },
        { name: "username2", optional: true },
      ]),
    ).toEqual({ username1: "", username2: "" });
  });

  it("throws when too few arguments are given", () => {
    expect(() => parseArgs("/track", singleRequired)).toThrowError(
      InvalidArgumentAmountError,
    );
  });

  it("throws when too many arguments are given", () => {
    expect(() =>
      parseArgs("/track one two three", singleRequired),
    ).toThrowError(InvalidArgumentAmountError);
  });

  it("appends the example to the error message", () => {
    const example = "\n\nExample:\n<b>/track username</b> - Track a user";
    expect(() => parseArgs("/track", singleRequired, example)).toThrowError(
      expect.objectContaining({ message: expect.stringContaining(example) }),
    );
  });

  it("raises a LeetCodeBotError", () => {
    try {
      parseArgs("/track", singleRequired);
    } catch (error) {
      expect(error).toBeInstanceOf(LeetCodeBotError);
    }
  });
});

describe("buildExample", () => {
  it("renders arguments and strips emojis from the description", () => {
    const example = buildExample({
      name: "track",
      description: "✨ Track a LeetCode user",
      args: [{ name: "username" }],
    });
    expect(example).toBe(
      "\n\nExample:\n<b>/track username</b> - Track a LeetCode user",
    );
  });

  it("renders argument-less commands", () => {
    const example = buildExample({
      name: "start",
      description: "👋 Start",
    });
    expect(example).toBe("\n\nExample:\n<b>/start</b> - Start");
  });
});

describe("buildCompareData", () => {
  it("fills both sides from the users' stats", () => {
    const data = buildCompareData(alice, bob);

    expect(data.left.image).toBe("https://avatar.example/alice.png");
    expect(data.left.bio_fields).toEqual([
      { name: "Name", value: "Alice A" },
      { name: "Username", value: "alice" },
    ]);
    expect(data.left.compare_fields).toEqual([
      { name: "Problems Solved", value: 120 },
      { name: "Cumulative Score", value: 320.5 },
      { name: "Easy", value: 60 },
      { name: "Medium", value: 45 },
      { name: "Hard", value: 15 },
      { name: "Last 30 Days", value: 15 },
      { name: "Last 90 Days", value: 42 },
      { name: "Active Days (90D)", value: 64 },
    ]);
  });

  it("defaults missing data to zero/empty/username", () => {
    const data = buildCompareData(bob, alice);

    expect(data.left.image).toBe("");
    expect(data.left.bio_fields[0]).toEqual({ name: "Name", value: "bob" });
    expect(data.left.compare_fields).toEqual([
      { name: "Problems Solved", value: 0 },
      { name: "Cumulative Score", value: 0 },
      { name: "Easy", value: 0 },
      { name: "Medium", value: 0 },
      { name: "Hard", value: 0 },
      { name: "Last 30 Days", value: 0 },
      { name: "Last 90 Days", value: 0 },
      { name: "Active Days (90D)", value: 0 },
    ]);
  });
});

describe("findActivityPeriod", () => {
  it("resolves exact period keys and 1y alias", () => {
    expect(findActivityPeriod("1d")?.field).toBe("solved_last_day");
    expect(findActivityPeriod("30d")?.field).toBe("solved_last_30_days");
    expect(findActivityPeriod("365d")?.field).toBe("solved_last_365_days");
    expect(findActivityPeriod("1y")?.field).toBe("solved_last_365_days");
  });

  it("returns undefined for unknown periods", () => {
    expect(findActivityPeriod("2w")).toBeUndefined();
  });
});

describe("buildProblemsPieData", () => {
  it("builds difficulty slices and defaults missing stats to zero", () => {
    expect(buildProblemsPieData(alice).sliceData).toEqual([
      { sliceName: "Easy", sliceValue: 60, sliceColor: "#22c55e" },
      { sliceName: "Medium", sliceValue: 45, sliceColor: "#eab308" },
      { sliceName: "Hard", sliceValue: 15, sliceColor: "#ef4444" },
    ]);
    expect(buildProblemsPieData(bob).sliceData).toEqual([
      { sliceName: "Easy", sliceValue: 0, sliceColor: "#22c55e" },
      { sliceName: "Medium", sliceValue: 0, sliceColor: "#eab308" },
      { sliceName: "Hard", sliceValue: 0, sliceColor: "#ef4444" },
    ]);
  });
});
