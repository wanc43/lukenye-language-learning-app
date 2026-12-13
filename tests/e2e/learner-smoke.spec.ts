import { expect, test } from '@playwright/test';

const course = {
  id: '11111111-1111-4111-8111-111111111111',
  slug: 'sample-language-course',
  title: 'Sample language course',
  description: 'A reviewed sample course used only for automated interface testing.',
  language_code: 'lky',
  level: 'beginner',
  status: 'published',
  sort_order: 1,
  published_at: '2026-12-13T00:00:00.000Z',
  created_at: '2026-12-13T00:00:00.000Z',
  updated_at: '2026-12-13T00:00:00.000Z',
};

const lesson = {
  id: '22222222-2222-4222-8222-222222222222',
  course_id: course.id,
  slug: 'first-lesson',
  title: 'First lesson',
  summary: 'A synthetic lesson for browser tests.',
  lesson_order: 1,
  estimated_minutes: 3,
  xp_reward: 10,
  content: [
    { type: 'heading', text: 'Lesson overview' },
    { type: 'paragraph', text: 'This is placeholder lesson content. Add reviewed language material here when it is ready.' },
  ],
  status: 'published',
  published_at: '2026-12-13T00:00:00.000Z',
  created_at: '2026-12-13T00:00:00.000Z',
  updated_at: '2026-12-13T00:00:00.000Z',
};

const exercise = {
  id: '33333333-3333-4333-8333-333333333333',
  lesson_id: lesson.id,
  exercise_order: 1,
  exercise_type: 'multiple_choice',
  prompt: 'Which option is selected in this sample exercise?',
  options: [
    { id: 'hello', label: 'Option A' },
    { id: 'farewell', label: 'Option B' },
  ],
  explanation: 'This explanation is placeholder guidance. Replace it with a reviewed explanation when lesson content is added.',
  points: 1,
};

test.beforeEach(async ({ page }) => {
  // All learning API calls are intercepted. No test contacts a real Supabase project.
  await page.route('**/rest/v1/learning_courses**', route =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([course]) })
  );
  await page.route('**/rest/v1/learning_lessons**', route =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([lesson]) })
  );
  await page.route('**/rest/v1/learning_exercises**', route =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([exercise]) })
  );
});

test('learning catalogue renders for signed-out visitors', async ({ page }) => {
  await page.goto('/learn');

  await expect(
    page.getByRole('heading', { name: 'Learn a little. Remember a lot.' })
  ).toBeVisible();
  await expect(page.getByText('Your lessons are open to explore.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Sign in', exact: true })).toHaveAttribute('href', '/login');
  await expect(page.getByRole('heading', { name: course.title })).toBeVisible();
});

test('learner can open a published course and lesson', async ({ page }) => {
  await page.goto('/learn');
  await page.getByRole('link', { name: 'Open course' }).click();

  await expect(page.getByRole('heading', { name: course.title })).toBeVisible();
  await expect(page.getByText('1 lesson')).toBeVisible();
  await page.getByRole('link', { name: /First lesson/ }).click();

  await expect(page.getByRole('heading', { name: lesson.title })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Lesson overview' })).toBeVisible();
  await expect(page.getByText('This is placeholder lesson content. Add reviewed language material here when it is ready.')).toBeVisible();
});

test('signed-out learner can explore an exercise but must sign in to submit', async ({ page }) => {
  await page.goto('/learn/sample-language-course/first-lesson');

  await expect(page.getByText(exercise.prompt)).toBeVisible();
  const answer = page.getByRole('button', { name: 'Option A' });
  await answer.click();
  await expect(answer).toHaveClass(/border-amber-600/);
  await expect(page.getByText('Ready to check your answers?')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Sign in to continue' })).toHaveAttribute('href', '/login');
  await expect(page.getByRole('button', { name: 'Submit answers' })).toHaveCount(0);
});

test('admin sign-in screen renders', async ({ page }) => {
  await page.goto('/login');

  await expect(page.getByRole('heading', { name: 'Bakenye Admin Portal' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Staff Sign In' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Instant Log In as Elder' })).toHaveCount(0);
});

test('protected admin route redirects unauthenticated visitors to sign-in', async ({ page }) => {
  await page.goto('/admin');

  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { name: 'Staff Sign In' })).toBeVisible();
});

test('learning catalogue fits a narrow mobile viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/learn');

  await expect(
    page.getByRole('heading', { name: 'Learn a little. Remember a lot.' })
  ).toBeVisible();
  const hasHorizontalOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth
  );
  expect(hasHorizontalOverflow).toBe(false);
});


test('authenticated learner submits an exercise and receives the server result', async ({ page }) => {
  const learner = {
    id: '55555555-5555-4555-8555-555555555555',
    aud: 'authenticated',
    role: 'authenticated',
    email: 'learner-e2e@example.test',
    app_metadata: { provider: 'email', providers: ['email'] },
    user_metadata: {},
    created_at: '2026-12-13T00:00:00.000Z',
  };
  let rpcBody: Record<string, unknown> | null = null;
  await page.addInitScript(user => {
    // Supabase Auth validates JWT structure and expiry while restoring a session.
    // Use a synthetic, unsigned JWT: every network request remains intercepted below.
    const expiresAt = Math.floor(Date.now() / 1000) + 86400;
    const payload = {
      sub: user.id,
      aud: 'authenticated',
      role: 'authenticated',
      email: user.email,
      app_metadata: user.app_metadata,
      user_metadata: user.user_metadata,
      iss: 'https://bakenye-e2e.supabase.co/auth/v1',
      iat: Math.floor(Date.now() / 1000),
      exp: expiresAt,
    };
    const base64url = (value: string) => btoa(value).replaceAll('=', '').replaceAll('+', '-').replaceAll('/', '_');
    const accessToken = `eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.${base64url(JSON.stringify(payload))}.synthetic-signature`;
    const projectRef = new URL('https://bakenye-e2e.supabase.co').hostname.split('.')[0];
    localStorage.setItem(`sb-${projectRef}-auth-token`, JSON.stringify({
      access_token: accessToken,
      token_type: 'bearer',
      expires_in: 86400,
      expires_at: expiresAt,
      refresh_token: 'synthetic-refresh-token',
      user: {
        ...user,
        confirmed_at: '2026-12-13T00:00:00.000Z',
        email_confirmed_at: '2026-12-13T00:00:00.000Z',
        last_sign_in_at: '2026-12-13T00:00:00.000Z',
        updated_at: '2026-12-13T00:00:00.000Z',
        identities: [],
        is_anonymous: false,
      },
    }));
  }, learner);
  await page.route('**/rest/v1/learning_progress**', route =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '[]' })
  );
  await page.route('**/rest/v1/rpc/submit_learning_attempt', async route => {
    rpcBody = route.request().postDataJSON() as Record<string, unknown>;
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        attempt_id: '66666666-6666-4666-8666-666666666666',
        score: 100,
        correct_count: 1,
        question_count: 1,
        passed: true,
        xp_awarded: 10,
      }),
    });
  });

  await page.goto('/learn/sample-language-course/first-lesson');
  await expect(page.getByRole('heading', { name: lesson.title })).toBeVisible();
  await page.getByRole('button', { name: 'Option A' }).click();
  await page.getByRole('button', { name: 'Submit answers' }).click();
  await expect(page.getByRole('heading', { name: 'Lesson completed' })).toBeVisible();
  await expect(page.getByText('+10 XP earned')).toBeVisible();
  expect(rpcBody).toEqual({
    p_lesson_id: lesson.id,
    p_answers: { [exercise.id]: 'hello' },
  });
});
