// Refresh the portfolio's public goal and acknowledgements. Run from the
// repository root with gh authenticated. Only --publish writes to GitHub.
import {execFileSync} from 'node:child_process';
import {isDeepStrictEqual} from 'node:util';

const query = `query PublicSponsors($cursor: String) {
  user(login: "joshjarm") {
    sponsorshipsAsMaintainer(first: 100, after: $cursor, activeOnly: true, includePrivate: false) {
      nodes { sponsorEntity { ... on User { login } ... on Organization { login } } }
      pageInfo { hasNextPage endCursor }
    }
  }
}`;

// The Actions token can read public sponsorships but not sponsorsListing.
// Read the count goal once from the signed-out page, including progress
// from anonymous sponsors. Never infer progress from the public names.
async function publicGoal() {
  const url = 'https://github.com/sponsors/joshjarm';
  const response = await fetch(url, {
    headers: {'Accept-Language':'en'},
    signal: AbortSignal.timeout(15000),
    redirect: 'manual'
  });
  // Distinguish an unpublished listing from a public one without a goal.
  if (response.status === 404) return undefined;
  if (!response.ok) throw Error('Sponsors page returned HTTP ' + response.status);
  const html = await response.text();
  if (!html.includes('property="og:url" content="' + url + '"')) {
    throw Error('Unexpected Sponsors page');
  }
  // Only export monthly sponsor counts, never financial goals.
  const text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const progress = text.match(/(\d+(?:\.\d+)?)% towards (([\d,]+) monthly sponsors?) goal\b/);
  if (!progress) return null;
  const [, percent, title, count] = progress;
  const target = Number(count.replaceAll(',', ''));
  if (!Number.isSafeInteger(target) || target < 1 || Number(percent) > 100) return null;
  const copy = html.match(/have [\d,]+ monthly sponsors?\s*<\/span>\s*<\/label>\s*<p[^>]*>\s*<span[^>]*>([^<]*)<\/span>/);
  const description = (copy?.[1] ?? '').trim()
    .replaceAll('&#39;', "'").replaceAll('&quot;', '"')
    .replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&');
  return {target, percent:Number(percent), description, title};
}

async function collect() {
  const goal = await publicGoal();
  if (goal === undefined) return {goal:null, sponsors:[]};
  const names = new Set();
  let cursor;
  do {
    const args = ['api','graphql','-f','query='+query];
    if (cursor) args.push('-f','cursor='+cursor);
    const {data,errors} = JSON.parse(execFileSync('gh', args, {encoding: 'utf8'}));
    if (errors || !data?.user) throw Error('Could not read the public listing');
    const page = data.user.sponsorshipsAsMaintainer;
    for (const row of page.nodes) {
      const name = row?.sponsorEntity?.login;
      if (name && /^[a-z0-9-]{1,39}$/i.test(name)) names.add(name);
    }
    cursor = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null;
  } while (cursor);
  return {goal, sponsors:[...names].sort()};
}

// Keep a single JSON file on a separate branch. No site rebuild, working
// tree changes, or force pushes are needed for a refresh.
function publish(snapshot) {
  const git = (args, input) => execFileSync('git', args, {encoding:'utf8',input}).trim();
  const ref = 'refs/heads/sponsor-data';
  const parents = [];
  if (git(['ls-remote','--heads','origin',ref])) {
    git(['fetch','--quiet','--depth=1','origin',ref]);
    const prior = git(['rev-parse','FETCH_HEAD']);
    if (git(['ls-tree','--name-only',prior]) !== 'sponsors.json') throw Error('Unexpected data branch');
    const previous = JSON.parse(git(['show',prior+':sponsors.json']));
    const {checkedAt,...old} = previous;
    if (isDeepStrictEqual(old,snapshot) && Date.now()-Date.parse(checkedAt)<86400000) {
      console.log('Public listing unchanged');
      return;
    }
    parents.push('-p',prior);
  }
  const body = JSON.stringify({...snapshot,checkedAt:new Date().toISOString()},null,2)+'\n';
  const blob = git(['hash-object','-w','--stdin'],body);
  const tree = git(['mktree'],'100644 blob '+blob+'\tsponsors.json\n');
  const commit = git(['commit-tree',tree,...parents,'-m','Refresh public sponsorship progress']);
  git(['push','origin',commit+':'+ref]);
}

const snapshot = await collect();
if (process.argv.includes('--publish')) publish(snapshot);
else process.stdout.write(JSON.stringify(snapshot,null,2)+'\n');
