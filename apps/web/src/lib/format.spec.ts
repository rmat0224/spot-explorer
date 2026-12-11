import { formatDistance, formatKilometers } from "./format";

describe("formatDistance", () => {
  it("1 km 未満はメートル、それ以上はキロメートル（小数第 1 位まで）で表示する", () => {
    expect(formatDistance(850.4)).toBe("850 m");
    expect(formatDistance(1000)).toBe("1 km");
    expect(formatDistance(3216.7)).toBe("3.2 km");
  });

  it("0 m はメートルで表示する", () => {
    expect(formatDistance(0)).toBe("0 m");
  });

  it("丸めると 1,000 m になる距離（999.5 m 以上）は、キロメートルで表示する（「1,000 m」にしない）", () => {
    expect(formatDistance(999.4)).toBe("999 m");
    expect(formatDistance(999.5)).toBe("1 km");
    expect(formatDistance(999.99)).toBe("1 km");
  });
});

describe("formatKilometers", () => {
  it("半径などのキロメートルを Intl で書式化する", () => {
    expect(formatKilometers(10)).toBe("10 km");
    expect(formatKilometers(300)).toBe("300 km");
  });
});
