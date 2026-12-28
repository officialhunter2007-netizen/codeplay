import { expect, test, type Page } from '@playwright/test';

async function seed(page: Page, code: string) {
  await page.addInitScript((source) => {
    localStorage.setItem('codeplay-progress-v1', JSON.stringify({
      state: { session: { challengeId: 'first-word', sceneId: 'task-more', stepIndex: 0, code: source, updatedAt: new Date().toISOString() } },
      version: 2,
    }));
    localStorage.setItem('codeplay-welcome-seen', 'true');
  }, code);
}

async function openLesson(page: Page, code: string) {
  await seed(page, code);
  await page.goto('/#lesson');
  await expect(page.locator('.cm-content')).toBeVisible();
  await expect(page.locator('.run-button')).toBeEnabled();
}

test('cin input is inline after the prompt, echoes, and completes like a real terminal', async ({ page }) => {
  await openLesson(page, `#include <iostream>
using namespace std;
int main() {
    int n;
    cout << "Choose number: ";
    cin >> n;
    cout << n * 2 << endl;
    cout << "done" << endl;
    return 0;
}`);

  await page.locator('.run-button').click();
  const terminal = page.locator('[data-testid="interactive-terminal"]');
  await expect(terminal).toHaveAttribute('data-awaiting-input', 'true');
  await expect(terminal.locator('[data-terminal-output]')).toContainText('Choose number:');
  const input = page.locator('[data-testid="program-stdin"]');
  await expect(input).toBeVisible();
  await expect(input).toHaveClass(/terminal-inline-input/);
  await expect(terminal.locator('.terminal-inline-caret')).toBeVisible();
  await expect(page.locator('.stdin-panel textarea')).toHaveCount(0);

  await input.fill('7');
  await input.press('Enter');
  await expect(terminal.locator('[data-terminal-output]')).toContainText('7');
  await expect(terminal.locator('[data-terminal-output]')).toContainText('14');
  await expect(terminal.locator('[data-terminal-output]')).toContainText('done');
  await expect(page.locator('.output-panel')).toContainText('عمل البرنامج بنجاح');
  await expect(terminal).toHaveAttribute('data-awaiting-input', 'false');
});

test('multiple cin prompts accept sequential inline inputs', async ({ page }) => {
  await openLesson(page, `#include <iostream>
using namespace std;
int main() {
    int a;
    int b;
    cout << "First: ";
    cin >> a;
    cout << "Second: ";
    cin >> b;
    cout << a + b << endl;
    cout << "done" << endl;
    return 0;
}`);

  await page.locator('.run-button').click();
  const terminal = page.locator('[data-testid="interactive-terminal"]');
  await expect(terminal.locator('[data-terminal-output]')).toContainText('First:');
  let input = page.locator('[data-testid="program-stdin"]');
  await input.fill('2');
  await input.press('Enter');
  await expect(terminal.locator('[data-terminal-output]')).toContainText('Second:');
  input = page.locator('[data-testid="program-stdin"]');
  await input.fill('3');
  await input.press('Enter');
  await expect(terminal.locator('[data-terminal-output]')).toContainText('5');
  await expect(terminal.locator('[data-terminal-output]')).toContainText('done');
  await expect(page.locator('.output-panel')).toContainText('عمل البرنامج بنجاح');
});

test('cancel stops a running program without accepting a stale success', async ({ page }) => {
  await openLesson(page, `#include <iostream>
using namespace std;
int main() {
    cout << "waiting" << endl;
    int value;
    cin >> value;
    while (true) { }
    return 0;
}`);

  await page.locator('.run-button').click();
  await expect(page.locator('[data-terminal-output]')).toContainText('waiting');
  await expect(page.locator('[data-cancel-session]')).toHaveCount(0);
  const cancelResponse = page.waitForResponse((response) => (
    response.request().method() === 'DELETE'
    && response.url().includes('/api/interactive/')
    && response.ok()
  ));
  await page.getByTestId('program-stdin').press('Control+c');
  await cancelResponse;
  await expect(page.locator('.run-button')).toBeEnabled();
  await expect(page.locator('[data-cancel-session]')).toHaveCount(0);
  await expect(page.locator('.completion-dialog')).toHaveCount(0);
  await expect(page.locator('.output-panel')).not.toContainText('عمل البرنامج بنجاح');
  await page.waitForTimeout(300);
  await expect(page.locator('.completion-dialog')).toHaveCount(0);
  await expect(page.locator('.output-panel')).not.toContainText('عمل البرنامج بنجاح');
});

test('interactive crash keeps its signal through SSE and shows only a friendly stop', async ({ page }) => {
  await openLesson(page, `#include <iostream>
using namespace std;
int main() {
    int a;
    int b;
    cin >> a >> b;
    cout << "before" << endl;
    cout << a / b << endl;
    cout << "after" << endl;
    return 0;
}`);

  await page.locator('.run-button').click();
  await page.locator('[data-testid="program-stdin"]').fill('8 0');
  await page.locator('[data-testid="program-stdin"]').press('Enter');
  await expect(page.locator('.run-button')).toBeEnabled({ timeout: 15_000 });
  await expect(page.locator('.output-panel')).toContainText('البرنامج توقف');
  await expect(page.locator('.output-panel')).toContainText('before');
  await expect(page.locator('.output-panel')).not.toContainText('after');
  await expect(page.locator('.output-panel')).not.toContainText(/SIGFPE|terminate called/);
});

test('sandbox executes deterministic random and preserves files across runs', async ({ request }) => {
  const response = await request.post('/api/sandbox/execute', {
    data: {
      code: '#include <iostream>\n#include <cstdlib>\n#include <ctime>\nint main(){srand(time(0));std::cout<<rand()%6+1<<"\\n"<<time(0)<<"\\n";}',
      testSupport: { randomValues: [13], timeValue: 12345 },
    },
  });
  expect(response.ok()).toBe(true);
  const random = await response.json();
  expect(random.ok).toBe(true);
  expect(random.stdout).toContain('2\n12345');

  const fileResponse = await request.post('/api/sandbox/execute', {
    data: {
      code: '#include <iostream>\n#include <fstream>\n#include <string>\nusing namespace std;int main(){string name;cin>>name;ofstream out("scores.txt",ios::app);out<<name<<endl;out.close();ifstream in("scores.txt");string line;while(in>>line)cout<<line<<endl;in.close();}',
      testSupport: {
        runs: [{ input: 'Sara\n' }, { input: 'Omar\n', expectedFiles: { 'scores.txt': 'Sara\nOmar\n' } }],
      },
    },
  });
  expect(fileResponse.ok()).toBe(true);
  const files = await fileResponse.json();
  expect(files.ok).toBe(true);
  expect(files.files['scores.txt']).toBe('Sara\nOmar\n');
});
