import { readFile, appendFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

export const BUTTONDOWN_COMPOSE = 'https://buttondown.com/emails/new';
export const BUTTONDOWN_DASHBOARD = 'https://buttondown.com/emails';

export function escapeText(value) {
  return String(value)
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/[\\`*_[\]{}()#!|]/g, '\\$&')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/@/g, '&#64;');
}

function linkURL(value) {
  const url = new URL(value);
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) {
    throw new Error('Post URLs must use HTTP(S) without credentials');
  }
  return url.href.replace(/[()<>]/g, char => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
}

export function issuePayload(manifest, repository, runId) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repository) || !/^\d+$/.test(runId)) {
    throw new Error('Invalid GitHub repository or workflow run ID');
  }
  if (!/^[a-f0-9]{40}$/.test(manifest.after) || !/^[a-f0-9]{40}$/.test(manifest.before)) {
    throw new Error('Manifest must contain full before/after commit SHAs');
  }
  if (!Array.isArray(manifest.new_posts)) throw new Error('Manifest new_posts must be an array');
  const marker = `<!-- new-post-reminder:${repository}:${runId} -->`;
  const posts = manifest.new_posts.map(post =>
    `- [${escapeText(post.title || 'Untitled Blog Post')}](${linkURL(post.url)})`
  );
  return {
    marker,
    title: `Review and send blog newsletter: ${posts.length} new post${posts.length === 1 ? '' : 's'} (${manifest.after.slice(0, 7)})`,
    assignees: ['itstorque'],
    body: [
      marker,
      'Newly public blog posts were detected in this push to `main`:',
      '',
      ...posts,
      '',
      `[Buttondown compose](${BUTTONDOWN_COMPOSE}) · [Buttondown dashboard](${BUTTONDOWN_DASHBOARD})`,
      '',
      '## Manual newsletter checklist',
      '- [ ] Review the deployed site and every post/link above (wait for deployment if needed).',
      '- [ ] Open Buttondown compose and write/review the newsletter draft.',
      '- [ ] Send a test email manually and check its formatting and links.',
      '- [ ] Send to subscribers manually in Buttondown when ready.',
      '- [ ] Close this issue after sending (or note why no newsletter is needed).',
      '',
      '**This workflow never sends emails and does not use Buttondown credentials.**',
      '',
      `[Push range](https://github.com/${repository}/compare/${manifest.before}...${manifest.after}) · ` +
        `[Workflow run](https://github.com/${repository}/actions/runs/${runId})`,
    ].join('\n'),
  };
}

export async function createReminder({
  manifest, repository, runId, token, apiURL = 'https://api.github.com', request = fetch,
}) {
  const payload = issuePayload(manifest, repository, runId);
  if (manifest.new_posts.length === 0) return { status: 'no-new-posts', count: 0 };
  if (!token) throw new Error('GITHUB_TOKEN is required to create a reminder issue');
  const endpoint = `${apiURL.replace(/\/$/, '')}/repos/${repository}/issues`;
  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'Content-Type': 'application/json',
  };
  // List, not search: includes closed issues and avoids search-index delays.
  for (let page = 1; ; page++) {
    const response = await request(`${endpoint}?state=all&per_page=100&page=${page}`, {
      headers, signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) throw new Error(`GitHub issue listing failed (HTTP ${response.status})`);
    const issues = await response.json();
    if (!Array.isArray(issues)) throw new Error('GitHub returned an invalid issue list');
    const existing = issues.find(issue => !issue.pull_request && issue.body?.includes(payload.marker));
    if (existing) return { status: 'already-exists', count: manifest.new_posts.length, url: existing.html_url };
    if (issues.length < 100) break;
  }
  const { marker, ...data } = payload;
  if (data.body.length > 65000) throw new Error('Reminder exceeds GitHub issue body limit');
  // No automatic POST retries: an ambiguous response must be rerun through the lookup.
  const response = await request(endpoint, {
    method: 'POST', headers, body: JSON.stringify(data), signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) throw new Error(`GitHub issue creation failed (HTTP ${response.status})`);
  const issue = await response.json();
  if (!issue.html_url) throw new Error('GitHub issue creation returned no issue URL');
  return { status: 'created', count: manifest.new_posts.length, url: issue.html_url };
}

export function summary(result) {
  const heading = '## New-post newsletter reminder\n\n';
  if (result.status === 'no-new-posts') return `${heading}No newly public blog posts in this push. No issue created.\n`;
  return `${heading}${result.status === 'created' ? 'Created' : 'Reused existing (open or closed)'} reminder ` +
    `for ${result.count} post(s): ${result.url}\n\nNo subscriber email was sent.\n`;
}

async function main() {
  const summaryPath = process.env.GITHUB_STEP_SUMMARY;
  try {
    if (process.argv.length !== 3) throw new Error('Usage: node scripts/new_post_reminder.mjs MANIFEST.json');
    const manifest = JSON.parse(await readFile(process.argv[2], 'utf8'));
    const result = await createReminder({
      manifest,
      repository: process.env.GITHUB_REPOSITORY,
      runId: process.env.GITHUB_RUN_ID,
      token: process.env.GITHUB_TOKEN,
      apiURL: process.env.GITHUB_API_URL,
    });
    if (summaryPath) await appendFile(summaryPath, summary(result));
    console.log(`New-post reminder: ${result.status} (${result.count} posts).`);
  } catch (error) {
    if (summaryPath) {
      await appendFile(summaryPath, `## New-post newsletter reminder failed\n\n${escapeText(error.message)}\n\nNo subscriber email was sent.\n`);
    }
    console.error(`New-post reminder failed: ${error.message.replace(/[\r\n]/g, ' ')}`);
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
