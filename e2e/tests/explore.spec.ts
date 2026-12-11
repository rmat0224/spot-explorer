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

  // リストで選ぶと、地図がそのスポットへ移動して再検索される。並び順が変わるため、行は名前で特定する
  const name = (await listItems(page).nth(1).getByTestId("spot-name").textContent()) ?? "";
  await listItems(page).nth(1).click();
  const selected = page.getByTestId("spot-list").locator('button[aria-current="true"]');
  await expect(selected).toContainText(name);
  // 再検索の後は、選んだスポットが中心（0 m）として先頭に来て、選択状態が保たれる
  await expect(listItems(page).first()).toContainText(name);
  await expect(listItems(page).first()).toContainText("0 m");
  await expect(selected).toContainText(name);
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

test("OS がダークモードでも、ライト表示のまま文字が読める（地図のスタイルがライト用のため）", async ({ page }) => {
  const textColorOf = async (scheme: "light" | "dark") => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto("/");
    await openListIfCollapsed(page);
    const name = page.getByTestId("spot-name").first();
    await expect(name).toContainText("東京駅");
    return name.evaluate((element) => getComputedStyle(element).color);
  };

  const light = await textColorOf("light");
  const dark = await textColorOf("dark");

  // 白いパネルの上の文字が、ダークモード用の明るい色に変わらない
  expect(dark).toBe(light);
});
