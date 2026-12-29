import test from 'node:test';
import assert from 'node:assert/strict';
import { createNewsletterDraft, newsletterBody } from '../scripts/buttondown_draft.mjs';

const posts = [{ title: 'A <great> post', path: '_blog_posts/post.md', url: 'https://www.itstorque.com/blog/post/', body: '<p>Full post content.</p>' }];
const options = { posts, repository: 'itstorque/itstorque.github.io', runId: '123', token: 'test-key' };
const response = (data, status = 200) => ({ ok: status < 400, status, json: async () => data });

test('creates only a draft, with the full body and the post title', async () => {
  const calls = [];
  const url = await createNewsletterDraft({
    ...options,
    request: async (url, init) => {
      calls.push([url, init]);
      return init.method ? response({ id: 'draft-id', status: 'draft' }) : response({ results: [], next: null });
    },
  });
  assert.equal(url, 'https://buttondown.com/emails/draft-id');
  assert.equal(calls.length, 2);
  assert.ok(calls.every(([url]) => url.startsWith('https://api.buttondown.com/v1/emails')));
  assert.ok(calls.every(([, init]) => init.headers.Authorization === 'Token test-key'));
  const payload = JSON.parse(calls[1][1].body);
  assert.equal(payload.subject, posts[0].title);
  assert.equal(payload.status, 'draft');
  assert.match(payload.slug, /^github-newsletter-[a-f0-9]{24}$/);
  assert.ok(payload.body.includes(posts[0].body));
  assert.ok(payload.body.includes(posts[0].url));
  assert.match(payload.body, /^<!-- buttondown-editor-mode: plaintext -->/);
});

test('multiple posts retain their full content with escaped headings', () => {
  const body = newsletterBody([...posts, { ...posts[0], title: 'Second', body: '<p>The other full post.</p>' }]);
  assert.match(body, /A &lt;great&gt; post/);
  assert.match(body, /The other full post/);
  assert.match(body, /<hr>/);
});

test('an existing draft is recovered across pages without POSTing again', async () => {
  let slug;
  await createNewsletterDraft({
    ...options,
    request: async (url, init) => {
      if (init.method) {
        slug = JSON.parse(init.body).slug;
        return response({ id: 'draft-id', status: 'draft' });
      }
      return response({ results: [] });
    },
  });
  const calls = [];
  const result = await createNewsletterDraft({
    ...options,
    request: async (url, init) => {
      calls.push(url);
      assert.equal(init.method, undefined);
      return calls.length === 1 ? response({ results: [], next: 'https://api.buttondown.com/v1/emails?page=2' }) :
        response({ results: [{ id: 'draft-id', status: 'draft', slug }], next: null });
    },
  });
  assert.equal(result, 'https://buttondown.com/emails/draft-id');
  assert.equal(calls.length, 2);
});

test('a matching sent or scheduled email is never modified or sent', async () => {
  let slug;
  await createNewsletterDraft({
    ...options, request: async (url, init) => {
      if (!init.method) return response({ results: [] });
      slug = JSON.parse(init.body).slug;
      return response({ id: 'draft-id', status: 'draft' });
    },
  });
  for (const status of ['sent', 'scheduled', 'about_to_send']) {
    await assert.rejects(createNewsletterDraft({
      ...options, request: async (url, init) => {
        assert.equal(init.method, undefined);
        return response({ results: [{ slug, id: 'draft-id', status }] });
      },
    }), /not a draft/);
  }
});

test('missing credentials or content fails before any API request', async () => {
  const request = async () => assert.fail('No request permitted');
  await assert.rejects(createNewsletterDraft({ ...options, token: undefined, request }), /BUTTONDOWN_API_KEY/);
  await assert.rejects(createNewsletterDraft({ ...options, posts: [], request }), /at least one/);
  await assert.rejects(createNewsletterDraft({ ...options, posts: [{ ...posts[0], body: undefined }], request }), /Missing rendered/);
  assert.throws(() => newsletterBody([{ ...posts[0], url: 'javascript:alert(1)' }]), /HTTP/);
});

test('unsafe pagination cannot receive the Buttondown key', async () => {
  for (const next of ['https://evil.example/emails', 'https://api.buttondown.com/v1/subscribers',
    'https://user:password@api.buttondown.com/v1/emails', 'https://api.buttondown.com/v1/emails']) {
    let calls = 0;
    await assert.rejects(createNewsletterDraft({
      ...options, request: async () => { calls++; return response({ results: [], next }); },
    }), /unsafe or repeated/);
    assert.equal(calls, 1);
  }
});

test('API failures and invalid responses are explicit, with no POST retries', async () => {
  await assert.rejects(createNewsletterDraft({
    ...options, request: async () => response({}, 403),
  }), /listing failed \(HTTP 403\)/);
  await assert.rejects(createNewsletterDraft({
    ...options, request: async () => response({ results: 'invalid' }),
  }), /invalid email list/);
  let posts = 0;
  await assert.rejects(createNewsletterDraft({
    ...options, request: async (url, init) => {
      if (!init.method) return response({ results: [] });
      posts++;
      return response({}, 422);
    },
  }), /creation failed \(HTTP 422\)/);
  assert.equal(posts, 1);
  for (const email of [{ id: '../subscribers', status: 'draft' }, { id: 'draft-id', status: 'sent' }]) {
    await assert.rejects(createNewsletterDraft({
      ...options, request: async (url, init) => init.method ? response(email) : response({ results: [] }),
    }), /invalid draft ID|not a draft/);
  }
});
