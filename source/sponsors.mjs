// Refresh the portfolio's public goal and acknowledgements. Run from the
// repository root with gh authenticated. Only --publish writes to GitHub.
import {execFileSync} from 'node:child_process';
import {isDeepStrictEqual} from 'node:util';

const query = `query PublicSponsors($cursor: String) {
  user(login: "joshjarm") {
    sponsorsListing { isPublic activeGoal { kind targetValue percentComplete description title } }
    sponsorshipsAsMaintainer(first: 100, after: $cursor, activeOnly: true, includePrivate: false) {
      nodes { sponsorEntity { ... on User { login } ... on Organization { login } } }
      pageInfo { hasNextPage endCursor }
    }
  }
}`;

function collect() {
  const names = new Set();
  let cursor, goal;
  do {
    const args = ['api','graphql','-f','query='+query];
    if (cursor) args.push('-f','cursor='+cursor);
    const {data,errors} = JSON.parse(execFileSync('gh', args, {encoding: 'utf8'}));
    if (errors || !data?.user) throw Error('Could not read the public listing');
    const {sponsorsListing, sponsorshipsAsMaintainer: page} = data.user;
    if (!sponsorsListing?.isPublic) return {goal:null, sponsors:[]};
    const active = sponsorsListing.activeGoal;
    // Only reflect count-based goals. Never export financial details.
    goal = active?.kind === 'TOTAL_SPONSORS_COUNT' ? {
      target: active.targetValue,
      percent: active.percentComplete,
      description: active.description,
      title: active.title
    } : null;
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

const snapshot = collect();
if (process.argv.includes('--publish')) publish(snapshot);
else process.stdout.write(JSON.stringify(snapshot,null,2)+'\n');
