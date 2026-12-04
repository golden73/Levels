import { describe, expect, it } from "vitest";
import {
  examResultForScore,
  intLevelForExp,
  intStatForExp,
  totalIntExp,
} from "./examProgress";

describe("exam score thresholds", () => {
  it("treats a missing score as a planned exam", () => {
    expect(examResultForScore(null)).toEqual({
      grade: "planned",
      intExp: 0,
      boss: false,
    });
  });

  it("fails below 50", () => {
    expect(examResultForScore(49).grade).toBe("fail");
    expect(examResultForScore(0).intExp).toBe(0);
  });

  it("passes from 50 to 74", () => {
    expect(examResultForScore(50)).toEqual({
      grade: "pass",
      intExp: 10,
      boss: false,
    });
    expect(examResultForScore(74).grade).toBe("pass");
  });

  it("merits from 75 to 89", () => {
    expect(examResultForScore(75)).toEqual({
      grade: "merit",
      intExp: 15,
      boss: false,
    });
    expect(examResultForScore(89).grade).toBe("merit");
  });

  it("distinguishes from 90 with a boss bonus", () => {
    expect(examResultForScore(90)).toEqual({
      grade: "distinction",
      intExp: 20,
      boss: true,
    });
    expect(examResultForScore(100).boss).toBe(true);
  });

  it("clamps out-of-range scores", () => {
    expect(examResultForScore(-10).grade).toBe("fail");
    expect(examResultForScore(150).grade).toBe("distinction");
  });

  it("caps invalid scores as planned", () => {
    expect(examResultForScore(Number.NaN).grade).toBe("planned");
  });
});

describe("INT levels", () => {
  it("starts at stat 1 with no exams", () => {
    expect(totalIntExp([])).toBe(0);
    expect(intLevelForExp(0)).toBe(0);
    expect(intStatForExp(0)).toBe(1);
  });

  it("gives one INT level per pass", () => {
    const exams = [{ score: 60 }];
    expect(intStatForExp(totalIntExp(exams))).toBe(2);
  });

  it("gives two INT levels for a distinction", () => {
    const exams = [{ score: 95 }];
    expect(intStatForExp(totalIntExp(exams))).toBe(3);
  });

  it("ignores failed exams", () => {
    const exams = [{ score: 40 }, { score: 20 }];
    expect(totalIntExp(exams)).toBe(0);
    expect(intStatForExp(totalIntExp(exams))).toBe(1);
  });
});
