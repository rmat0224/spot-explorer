import { expect, type Page, test } from "@playwright/test";

const resultCount = (page: Page) => page.getByTestId("result-count");
const listItems = (page: Page) => page.getByTestId("spot-list").getByRole("button");

/** スマートフォンでは、リストは「リストを開く」で表示する */
const openListIfCollapsed = async (page: Page) => {
  const opener = page.getByRole("button", { name: /リストを開く/ });
  if (await opener.isVisible()) await opener.click();
};

test("地図の中心から半径検索し、リスト・検索円・住所が連動する", async ({ page }) => {
  await page.goto("/");

  // 初期表示: 東京駅を中心に半径 10 km（シードデータの事前分析と一致する 13 件）
  await expect(resultCount(page)).toHaveText("13 件");
  await expect(page.getByTestId("map").locator("canvas")).toBeVisible();
  await expect(page.getByTestId("center-address")).toContainText("テスト住所（35.6812, 139.7671）");

  await openListIfCollapsed(page);
  await expect(listItems(page).first()).toContainText("東京駅");
  await expect(listItems(page).first()).toContainText("0 m");

  // 半径を広げると件数が増える
  await page.getByRole("button", { name: "50 km", exact: true }).click();
  await expect(resultCount(page)).toHaveText("26 件");

  // 内側の円に縮めると、前回の結果から絞り込む（API を呼ばない）
  let searchRequests = 0;
  page.on("request", (request) => {
    if (request.url().includes("/api/spots")) searchRequests++;
  });
  await page.getByRole("button", { name: "5 km", exact: true }).click();
  await expect(resultCount(page)).toHaveText("7 件");
  expect(searchRequests).toBe(0);

  // リストで選ぶと、その行が選択状態になる
  const second = listItems(page).nth(1);
  await second.click();
  await expect(second).toHaveAttribute("aria-current", "true");
});

test("範囲内にスポットがなければ、半径を広げる操作を促す", async ({ page }) => {
  await page.goto("/");
  await expect(resultCount(page)).toHaveText("13 件");

  await page.getByRole("button", { name: "1 km", exact: true }).click();
  await expect(resultCount(page)).toHaveText("1 件");

  // 地図を沖へ動かす代わりに、ブラウザの位置情報で太平洋上へ移動する
  await page.context().grantPermissions(["geolocation"]);
  await page.context().setGeolocation({ latitude: 30, longitude: 145 });
  await page.getByRole("button", { name: "現在地" }).click();

  await expect(resultCount(page)).toHaveText("0 件", { timeout: 15_000 });
  await expect(page.getByText("この範囲にスポットはありません")).toBeVisible();
  await expect(page.getByRole("button", { name: "半径を 5 km に広げる" })).toBeVisible();
});
