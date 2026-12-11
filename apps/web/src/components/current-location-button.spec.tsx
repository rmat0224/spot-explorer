// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { CurrentLocationButton } from "./current-location-button";

describe("CurrentLocationButton", () => {
  it("ボタンを押すまで位置情報を要求せず、押したら取得した位置を渡す", async () => {
    const getCurrentPosition = vi.fn((success: PositionCallback) =>
      success({ coords: { latitude: 35.68, longitude: 139.76 } } as GeolocationPosition),
    );
    Object.defineProperty(navigator, "geolocation", { value: { getCurrentPosition }, configurable: true });
    const onLocated = vi.fn();

    render(<CurrentLocationButton onLocated={onLocated} />);
    expect(getCurrentPosition).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button"));
    await vi.waitFor(() => expect(onLocated).toHaveBeenCalledWith({ lat: 35.68, lng: 139.76 }));
    expect(getCurrentPosition).toHaveBeenCalledTimes(1);
  });
});
