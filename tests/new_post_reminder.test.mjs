import test from 'node:test';
import assert from 'node:assert/strict';
import { createReminder, issuePayload, summary, BUTTONDOWN_COMPOSE, BUTTONDOWN_DASHBOARD } from '../scripts/new_post_reminder.mjs';

const repository = 'itstorque/itstorque.com';
const runId = '123456';
const manifest = {
  before: 'a'.repeat(40),
  after: 'b'.repeat(40),
  new_posts: [
    { title: 'First', url: 'https://www.itstorque.com/blog/first' },
    { title: 'Second', url: 'https://www.itstorque.com/blog/second/index' },
  ],
};
const options = { manifest, repository, runId, token: 'test-token' };
const response = (data, status = 200) => ({ ok: status < 400, status, json: async () => data });

test('one issue per push includes all posts, assignee, compose/dashboard and manual checklist', async () => {
  const calls = [];
  const result = await createReminder({
    ...options,
    request: async (url, init) => {
      calls.push([url, init]);
      return init.method === 'POST' ? response({ html_url: 'https://github.com/issues/1' }, 201) : response([]);
    },
  });
  assert.equal(result.status, 'created');
  assert.equal(calls.length, 2);
  const payload = JSON.parse(calls[1][1].body);
  assert.deepEqual(payload.assignees, ['itstorque']);
  assert.match(payload.title, /2 new posts/);
  for (const post of manifest.new_posts) assert.ok(payload.body.includes(post.url));
  assert.ok(payload.body.includes(BUTTONDOWN_COMPOSE));
  assert.ok(payload.body.includes(BUTTONDOWN_DASHBOARD));
  assert.match(payload.body, /Review the deployed site/);
  assert.match(payload.body, /compose and write\/review/);
  assert.match(payload.body, /test email manually/);
  assert.match(payload.body, /Send to subscribers manually/);
  assert.match(payload.body, /Close this issue/);
  assert.equal(payload.body.match(/- \[ \]/g).length, 5);
  assert.ok(calls.every(([url]) => url.startsWith('https://api.github.com/repos/')));
});

for (const state of ['open', 'closed']) {
  test(`reruns reuse ${state} issues and never POST`, async () => {
    const payload = issuePayload(manifest, repository, runId);
    const calls = [];
    const result = await createReminder({
      ...options,
      request: async (url, init) => {
        calls.push([url, init]);
        return response([{ state, body: payload.body, html_url: 'https://github.com/issues/1' }]);
      },
    });
    assert.equal(result.status, 'already-exists');
    assert.equal(calls.length, 1);
    assert.match(calls[0][0], /state=all/);
    assert.equal(calls[0][1].method, undefined);
  });
}

test('idempotency paginates beyond 100 issues and ignores pull requests', async () => {
  const payload = issuePayload(manifest, repository, runId);
  const pages = [];
  const result = await createReminder({
    ...options,
    request: async url => {
      pages.push(url);
      if (new URL(url).searchParams.get('page') === '1') {
        return response(Array.from({ length: 100 }, () => ({ body: payload.marker, pull_request: {} })));
      }
      return response([{ body: payload.marker, html_url: 'https://github.com/issues/2' }]);
    },
  });
  assert.equal(result.status, 'already-exists');
  assert.equal(pages.length, 2);
  assert.match(pages[1], /page=2/);
});

test('different pushes have distinct markers while reruns have the same marker', () => {
  assert.equal(issuePayload(manifest, repository, runId).marker, issuePayload(manifest, repository, runId).marker);
  assert.notEqual(issuePayload(manifest, repository, runId).marker, issuePayload(manifest, repository, '123457').marker);
});

test('no newly public posts means no API requests and no token requirement', async () => {
  const result = await createReminder({
    ...options,
    token: undefined,
    manifest: { ...manifest, new_posts: [] },
    request: async () => assert.fail('No GitHub or Buttondown call is permitted'),
  });
  assert.deepEqual(result, { status: 'no-new-posts', count: 0 });
  assert.match(summary(result), /No newly public blog posts/);
});

test('untrusted titles are escaped and URLs cannot inject markdown or shell', async () => {
  const dangerous = 'Oops](https://evil.example)\n- [ ] @everyone <img src=x> $(touch x) `code`';
  const payload = issuePayload({
    ...manifest,
    new_posts: [{ title: dangerous, url: 'https://www.itstorque.com/blog/a(b)' }],
  }, repository, runId);
  assert.ok(!payload.body.includes('@everyone'));
  assert.ok(!payload.body.includes('<img'));
  assert.ok(!payload.body.includes('\n- [ ] @'));
  assert.ok(payload.body.includes('%28b%29'));
  assert.ok(payload.body.includes('&#64;everyone'));
  assert.match(payload.title, /^Review and send/);
  assert.throws(() => issuePayload({
    ...manifest, new_posts: [{ title: 'X', url: 'javascript:alert(1)' }],
  }, repository, runId), /HTTP/);
});

test('GitHub listing failure is explicit and prevents issue creation', async () => {
  const calls = [];
  await assert.rejects(createReminder({
    ...options,
    request: async (url, init) => {
      calls.push(init);
      return response({}, 403);
    },
  }), /listing failed \(HTTP 403\)/);
  assert.equal(calls.length, 1);
});

test('GitHub creation failure is explicit and is not automatically retried', async () => {
  let posts = 0;
  await assert.rejects(createReminder({
    ...options,
    request: async (url, init) => {
      if (!init.method) return response([]);
      posts++;
      return response({}, 422);
    },
  }), /creation failed \(HTTP 422\)/);
  assert.equal(posts, 1);
});

test('results summarize created and reused reminders without sending email', () => {
  for (const status of ['created', 'already-exists']) {
    const text = summary({ status, count: 2, url: 'https://github.com/issues/2' });
    assert.ok(text.includes('https://github.com/issues/2'));
    assert.match(text, /No subscriber email was sent/);
  }
});
