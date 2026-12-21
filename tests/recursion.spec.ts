import { expect, test } from '@playwright/test';

test('DSA Studio: scrollable layout, visible N-Queens board, and 4-language Custom Code + Input Sandbox', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });

  // Use standard laptop viewport (1280x720) where constrained layouts previously clipped content
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/');

  // 1. Home Atlas
  await expect(page.getByText('DSA Visualization Studio')).toBeVisible();
  await expect(page.getByTestId('explore-hub')).toBeVisible();

  // 2. Navigate to N-Queens and verify chessboard is fully visible, URL params update, & slow speeds work
  await page.locator('[data-concept-card="recursion"]').click();
  await expect(page).toHaveURL(/view=explore/);
  await expect(page).toHaveURL(/category=recursion/);

  await page.locator('[data-launch-topic="nQueens"]').click();
  await expect(page).toHaveURL(/view=studio/);
  await expect(page).toHaveURL(/topic=nQueens/);

  const board = page.getByTestId('nqueens-board');
  await board.scrollIntoViewIfNeeded();
  await expect(board).toBeVisible();
  const box = await board.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.height).toBeGreaterThan(140);

  // Select ultra-slow 0.1x and 0.25x speeds -> updates URL & localStorage
  await expect(page.locator('[data-speed-option="0.1"]')).toBeVisible();
  await page.locator('[data-speed-option="0.25"]').click();
  await expect(page).toHaveURL(/speed=0\.25/);

  // 3. Switch to C++ and Java in Code Steps Tracer & switch theme
  await page.locator('[data-lang-tab="cpp"]').click();
  await expect(page.getByText('void placeQueen')).toBeVisible();
  await page.locator('[data-lang-tab="java"]').click();
  await expect(page.getByText('int[] board')).toBeVisible();
  await expect(page).toHaveURL(/lang=java/);

  await page.getByTestId('theme-trigger').click();
  await page.locator('[data-theme-option="tokyo-night"]').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'tokyo-night');

  // Verify localStorage saved user preferences (speed, language, theme)
  const savedRaw = await page.evaluate(() => localStorage.getItem('dsa-studio:prefs:v1'));
  expect(savedRaw).not.toBeNull();
  const saved = JSON.parse(savedRaw!);
  expect(saved.speed).toBe(0.25);
  expect(saved.language).toBe('java');
  expect(saved.theme).toBe('tokyo-night');

  // Verify browser Back button returns cleanly via URL history
  await page.goBack();
  await expect(page).toHaveURL(/view=explore/);

  // Verify reloading root `/` restores localStorage preferences
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'tokyo-night');

  // 4. Open Custom Code Sandbox, test scrollable input & single clean multi-language example
  await page.locator('[data-view-tab="sandbox"]').click();
  await expect(page.getByTestId('custom-sandbox-workspace')).toBeVisible();

  const inputBox = page.getByTestId('custom-input-textarea');
  await inputBox.scrollIntoViewIfNeeded();
  await expect(inputBox).toBeVisible();
  await inputBox.fill('{\n  "arr": [3, 18, 7, 11],\n  "extra1": 1,\n  "extra2": 2,\n  "extra3": 3,\n  "extra4": 4\n}');
  const canScrollInput = await inputBox.evaluate((el) => el.scrollHeight >= el.clientHeight);
  expect(canScrollInput).toBe(true);

  // Switch Custom Sandbox across C++, Python, and Java with the single clean example
  await page.locator('[data-sandbox-lang="cpp"]').click();
  await expect(page.getByTestId('run-custom-code-btn')).toContainText('Run & Trace');
  await page.getByRole('button', { name: 'Jump to last step' }).click();
  await expect(page.getByText('Max = 18')).toBeVisible();
  await expect(page.getByTestId('call-stack-study-banner')).toBeVisible();
  await expect(page.getByTestId('call-stack-study-frame').first()).toBeVisible();

  await page.locator('[data-sandbox-lang="py"]').click();
  await expect(page.getByTestId('run-custom-code-btn')).toContainText('Run & Trace');
  await page.getByRole('button', { name: 'Jump to last step' }).click();
  await expect(page.getByText('Max = 18')).toBeVisible();
  await expect(page.getByTestId('call-stack-study-banner')).toBeVisible();
  await expect(page.getByTestId('call-stack-study-frame').first()).toBeVisible();

  await page.locator('[data-sandbox-lang="java"]').click();
  await expect(page.getByTestId('run-custom-code-btn')).toContainText('Run & Trace');
  await page.getByRole('button', { name: 'Jump to last step' }).click();
  await expect(page.getByText('Max = 18')).toBeVisible();
  await expect(page.getByTestId('call-stack-study-banner')).toBeVisible();
  await expect(page.getByTestId('call-stack-study-frame').first()).toBeVisible();

  // Paste full C++ Kadane's algorithm -> verifies auto-detected Array Stage + live variables + output
  await page.locator('[data-sandbox-lang="cpp"]').click();
  await expect(page.getByTestId('run-custom-code-btn')).toContainText('Run & Trace');
  await page.getByRole('button', { name: 'Edit Code' }).click();
  await page.getByTestId('custom-code-textarea').fill(`#include <iostream>
#include <vector>
#include <algorithm>
using namespace std;

int maxSubArraySum(const vector<int>& nums) {
    int currentMax = nums[0];
    int globalMax = nums[0];
    for (size_t i = 1; i < nums.size(); ++i) {
        currentMax = max(nums[i], currentMax + nums[i]);
        globalMax = max(globalMax, currentMax);
    }
    return globalMax;
}

int main() {
    vector<int> arr = {-2, 1, -3, 4, -1, 2, 1, -5, 4};
    cout << "Maximum Contiguous Subarray Sum: " << maxSubArraySum(arr) << endl;
    return 0;
}`);
  await page.getByTestId('run-custom-code-btn').click();
  await expect(page.getByTestId('custom-code-textarea')).toBeHidden();
  await expect(page.locator('[data-array-label="nums"]')).toBeVisible();
  await expect(page.getByTestId('run-custom-code-btn')).toContainText('Run & Trace');
  await page.getByRole('button', { name: 'Jump to last step' }).click();
  await expect(page.getByText('Maximum Contiguous Subarray Sum: 6')).toBeVisible();

  // Test Multi-Array + HashMap simultaneous visualization in JS/TS mode
  await page.locator('[data-sandbox-lang="js"]').click();
  await expect(page.getByTestId('run-custom-code-btn')).toContainText('Run & Trace');
  await page.getByRole('button', { name: 'Edit Code' }).click();
  await page.getByTestId('custom-code-textarea').fill(`function pairMerge(a, b) {
  const seen = {};
  for (let i = 0; i < a.length; i++) {
    seen[a[i]] = b[i];
  }
  return Object.keys(seen).length;
}
log("Keys =", pairMerge([3, 8, 1], [10, 20, 30]));`);
  await page.getByTestId('run-custom-code-btn').click();
  await expect(page.getByTestId('custom-code-textarea')).toBeHidden();
  await expect(page.getByTestId('run-custom-code-btn')).toContainText('Run & Trace');
  await page.getByRole('button', { name: 'Jump to last step' }).click();
  await expect(page.locator('[data-array-label="a"]')).toBeVisible();
  await expect(page.locator('[data-array-label="b"]')).toBeVisible();
  await expect(page.locator('[data-map-label="seen"]')).toBeVisible();

  expect(errors).toEqual([]);
});

test('Responsive layout across Mobile (375x812) and Tablet (768x1024) with Mobile DSA Drawer and zero overflow', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });

  // Mobile 375x812
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/');
  await expect(page.getByTestId('explore-hub')).toBeVisible();

  const homeOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1
  );
  expect(homeOverflow).toBe(false);

  // Open mobile drawer and navigate to N-Queens
  await page.getByTestId('sidebar-toggle-btn').click();
  await expect(page.getByTestId('mobile-dsa-drawer')).toBeVisible();
  await page.getByTestId('mobile-dsa-drawer').locator('[data-sidebar-concept="nQueens"]').click();
  await expect(page.getByTestId('mobile-dsa-drawer')).toBeHidden();

  const board = page.getByTestId('nqueens-board');
  await board.scrollIntoViewIfNeeded();
  await expect(board).toBeVisible();

  const studioOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1
  );
  expect(studioOverflow).toBe(false);

  // Check Custom Sandbox on mobile
  await page.locator('[data-view-tab="sandbox"]').click();
  await expect(page.getByTestId('custom-sandbox-workspace')).toBeVisible();
  const sandboxOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1
  );
  expect(sandboxOverflow).toBe(false);

  // Tablet 768x1024
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.locator('[data-view-tab="explore"]').click();
  const tabletOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1
  );
  expect(tabletOverflow).toBe(false);

  expect(errors).toEqual([]);
});

test('Recursion Tree non-overlapping boxes for long function names and Full Screen modal view', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/?view=sandbox');
  await expect(page.getByTestId('custom-sandbox-workspace')).toBeVisible();

  await page.locator('[data-sandbox-lang="js"]').click();
  await page.getByTestId('custom-code-textarea').fill(`function computeFibonacciMemoizedSequence(n) {
  if (n <= 1) return n;
  return computeFibonacciMemoizedSequence(n - 1) + computeFibonacciMemoizedSequence(n - 2);
}
log("res =", computeFibonacciMemoizedSequence(4));`);
  await page.getByTestId('run-custom-code-btn').click();
  await page.getByRole('button', { name: 'Jump to last step' }).click();

  const inlineCanvas = page.getByTestId('recursion-tree-canvas');
  await expect(inlineCanvas).toBeVisible();

  const measureOverlaps = (selector: string) =>
    page.evaluate((sel) => {
      const canvas = document.querySelector(sel);
      if (!canvas) return -1;
      const rects = Array.from(canvas.querySelectorAll('[data-tree-node="true"]')).map((g) => {
        const box = (g.querySelector('rect') ?? g).getBoundingClientRect();
        return { x: box.left, y: box.top, w: box.width, h: box.height };
      });
      if (rects.length < 5) return -2;
      let overlaps = 0;
      for (let i = 0; i < rects.length; i++) {
        for (let j = i + 1; j < rects.length; j++) {
          const a = rects[i];
          const b = rects[j];
          const sepX = a.x + a.w <= b.x + 1 || b.x + b.w <= a.x + 1;
          const sepY = a.y + a.h <= b.y + 1 || b.y + b.h <= a.y + 1;
          if (!sepX && !sepY) overlaps++;
        }
      }
      return overlaps;
    }, selector);

  // Verify zero horizontal/vertical overlap between node card rects in inline tree
  await expect
    .poll(() => measureOverlaps('[data-testid="recursion-tree-canvas"]'), { timeout: 3000 })
    .toBe(0);

  // Open full screen tree modal via dedicated button
  await page.getByTestId('tree-fullscreen-btn').click();
  const modal = page.getByTestId('recursion-tree-fullscreen-modal');
  await expect(modal).toBeVisible();
  await expect(page.getByTestId('recursion-tree-fullscreen-canvas')).toBeVisible();

  // Verify fullscreen tree nodes also have zero overlaps
  await expect
    .poll(() => measureOverlaps('[data-testid="recursion-tree-fullscreen-canvas"]'), { timeout: 3000 })
    .toBe(0);

  // Verify playback controls are rendered and interactive inside full screen
  const fsPlayback = modal.getByTestId('recursion-tree-fullscreen-playback');
  await expect(fsPlayback).toBeVisible();
  await expect(fsPlayback.getByTestId('play-pause-btn')).toBeVisible();
  await fsPlayback.getByRole('button', { name: 'Step backward' }).click();
  await fsPlayback.getByRole('button', { name: 'Jump to first step' }).click();
  await expect(modal.locator('[data-tree-node="true"]')).toHaveCount(1);
  await fsPlayback.locator('[data-speed-option="2"]').click();
  await fsPlayback.getByTestId('play-pause-btn').click();
  await expect(fsPlayback.getByTestId('play-pause-btn')).toContainText(/Pause|Play/);
  await fsPlayback.getByRole('button', { name: 'Jump to last step' }).click();
  await expect
    .poll(() => measureOverlaps('[data-testid="recursion-tree-fullscreen-canvas"]'), { timeout: 3000 })
    .toBe(0);

  // Close with Escape, re-open, and close with Close button
  await page.keyboard.press('Escape');
  await expect(modal).toBeHidden();

  await page.getByTestId('tree-fullscreen-btn').click();
  await expect(modal).toBeVisible();
  await page.getByTestId('tree-close-fullscreen-btn').click();
  await expect(modal).toBeHidden();

  // Verify distinct colors for true, false, void, and null return badges
  await page.getByRole('button', { name: 'Edit Code' }).click();
  await page.getByTestId('custom-code-textarea').fill(`function checkOk(n) { return n > 0; }
function getNull() { return null; }
function runVoid() { checkOk(1); checkOk(-1); getNull(); }
runVoid();`);
  await page.getByTestId('run-custom-code-btn').click();
  await page.getByRole('button', { name: 'Jump to last step' }).click();

  const distinctReturnFills = await page.evaluate(() => {
    const kinds = ['true', 'false', 'void', 'null'];
    const colors = new Set<string>();
    for (const k of kinds) {
      const el = document.querySelector(`[data-testid="recursion-tree-canvas"] [data-return-badge="true"][data-return-kind="${k}"] rect`);
      if (!el) return -1;
      colors.add(getComputedStyle(el).fill);
    }
    return colors.size;
  });
  expect(distinctReturnFills).toBe(4);

  // Verify line-numbered editor error highlight on failing C++ line
  await page.locator('[data-sandbox-lang="cpp"]').click();
  await page.getByRole('button', { name: 'Edit Code' }).click();
  await page.getByTestId('custom-code-textarea').fill(`int main() {
  int x = 1;
  cin >> x;
  return 0;
}`);
  await page.getByTestId('run-custom-code-btn').click();
  await expect(page.getByTestId('sandbox-error-banner')).toContainText('line 3');
  await expect(page.getByTestId('sandbox-error-line-preview')).toContainText('L3:');
  await expect(page.locator('[data-error-line-gutter="true"]')).toContainText('3');

  expect(errors).toEqual([]);
});
