import { createHash } from 'node:crypto';

const ENDPOINT = 'https://api.buttondown.com/v1/emails';

function html(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[character]));
}

export function newsletterBody(posts) {
  return '<!-- buttondown-editor-mode: plaintext -->\n' + posts.map(post => {
    if (typeof post.body !== 'string' || !post.body.trim()) {
      throw new Error(`Missing rendered newsletter content for ${post.path || post.title}`);
    }
    const url = new URL(post.url);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) {
      throw new Error('Newsletter post URLs must use HTTP(S) without credentials');
    }
    return [
      posts.length > 1 ? `<h2>${html(post.title || 'Untitled Blog Post')}</h2>` : '',
      post.body,
      `<p><a href="${html(url.href)}">Read this post on the website</a></p>`,
    ].filter(Boolean).join('\n');
  }).join('\n<hr>\n');
}

function draftURL(email) {
  if (email.status !== 'draft') {
    throw new Error('The matching Buttondown email is not a draft; refusing to modify or send it');
  }
  if (typeof email.id !== 'string' || !/^[a-zA-Z0-9_-]+$/.test(email.id)) {
    throw new Error('Buttondown returned an invalid draft ID');
  }
  return `https://buttondown.com/emails/${email.id}`;
}

export async function createNewsletterDraft({ posts, repository, runId, token, request = fetch }) {
  if (!token) throw new Error('BUTTONDOWN_API_KEY is required to create a prepopulated newsletter draft');
  if (!posts.length) throw new Error('A newsletter draft requires at least one post');
  const body = newsletterBody(posts);
  const slug = 'github-newsletter-' + createHash('sha256').update(`${repository}:${runId}`).digest('hex').slice(0, 24);
  const headers = {
    Authorization: `Token ${token}`,
    'Content-Type': 'application/json',
  };
  let page = ENDPOINT;
  const visited = new Set();
  while (page) {
    const url = new URL(page, ENDPOINT);
    if (url.origin !== new URL(ENDPOINT).origin ||
        url.pathname.replace(/\/$/, '') !== '/v1/emails' || url.username || url.password ||
        visited.has(url.href)) {
      throw new Error('Buttondown returned an unsafe or repeated pagination URL');
    }
    visited.add(url.href);
    const response = await request(url.href, { headers, signal: AbortSignal.timeout(30000) });
    if (!response.ok) throw new Error(`Buttondown draft listing failed (HTTP ${response.status})`);
    const data = await response.json();
    if (!Array.isArray(data.results) || (data.next != null && typeof data.next !== 'string')) {
      throw new Error('Buttondown returned an invalid email list');
    }
    const existing = data.results.find(email => email.slug === slug);
    if (existing) return draftURL(existing);
    page = data.next;
  }
  // A stable slug lets a rerun recover a draft after an ambiguous POST response.
  const response = await request(ENDPOINT, {
    method: 'POST', headers, signal: AbortSignal.timeout(30000),
    body: JSON.stringify({
      subject: posts.length === 1 ? posts[0].title || 'Untitled Blog Post' : `${posts.length} new blog posts`,
      body, slug, status: 'draft',
    }),
  });
  if (!response.ok) throw new Error(`Buttondown draft creation failed (HTTP ${response.status})`);
  return draftURL(await response.json());
}
