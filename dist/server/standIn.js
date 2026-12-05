/**
 * A stand-in for GitHub's REST API, as a fetch to pass as `fetch` (handleFeedback's options, gitHub's): enough of it for
 * a report to be filed (the repository, its branches, files, labels and issues), kept in memory and numbered from 1, or
 * failing every call with a 503. For tests, and for trying an app with `FEEDBACK_GITHUB=fake` or `fake-fail`
 * (feedbackOptionsFromEnv). Nothing reaches GitHub.
 */
export function standInGitHub(fails = false) {
    const calls = [];
    const branches = new Set(['main']);
    /** Each file kept, its path on the branch and its contents as text. */
    const files = new Map();
    const labels = new Set(['bug']);
    const issues = [];
    const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
    const doFetch = (async (input, init = {}) => {
        const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
        const method = (init.method ?? 'GET').toUpperCase();
        const body = typeof init.body === 'string' ? JSON.parse(init.body) : null;
        calls.push({ method, path: `${url.pathname}${url.search}`, body });
        if (fails)
            return json(503, { message: 'Service unavailable (the stand-in for GitHub, failing on purpose)' });
        const m = /^\/repos\/([^/]+\/[^/]+)(\/.*)?$/.exec(url.pathname);
        if (!m)
            return json(404, { message: 'Not Found' });
        const repo = m[1];
        const rest = m[2] ?? '';
        let k;
        if (rest === '' && method === 'GET')
            return json(200, { default_branch: 'main' });
        if ((k = /^\/git\/ref\/heads\/(.+)$/.exec(rest)))
            return branches.has(k[1]) ? json(200, { object: { sha: 'abc123' } }) : json(404, { message: 'Not Found' });
        if (rest === '/git/refs' && method === 'POST') {
            branches.add(String(body?.ref).replace('refs/heads/', ''));
            return json(201, {});
        }
        if ((k = /^\/contents\/(.+)$/.exec(rest)) && method === 'PUT') {
            if (!branches.has(String(body?.branch)))
                return json(404, { message: 'Branch not found' });
            if (files.has(k[1]))
                return json(422, { message: 'sha wasn’t supplied' });
            files.set(k[1], Buffer.from(String(body?.content), 'base64').toString('utf-8'));
            return json(201, {});
        }
        if ((k = /^\/labels\/(.+)$/.exec(rest)))
            return labels.has(decodeURIComponent(k[1])) ? json(200, {}) : json(404, { message: 'Not Found' });
        if (rest === '/labels' && method === 'POST') {
            labels.add(String(body?.name));
            return json(201, {});
        }
        if (rest === '/issues' && method === 'GET') {
            const want = url.searchParams.get('labels');
            return json(200, issues.filter((i) => !want || i.labels.includes(want)));
        }
        if (rest === '/issues' && method === 'POST') {
            const issue = { number: issues.length + 1, title: String(body?.title), body: String(body?.body), labels: body?.labels ?? [], created_at: new Date().toISOString() };
            issues.push(issue);
            return json(201, { number: issue.number, html_url: `https://github.com/${repo}/issues/${issue.number}` });
        }
        return json(404, { message: 'Not Found' });
    });
    return { fetch: doFetch, calls, branches, files, labels, issues };
}
