/*
 * Runs under Node, inside the exported paint-grid.bat. buildPaintBat() copies this
 * function into the file as text, so everything it uses has to live inside it.
 *
 *   grid      7 rows (Sunday first) x one column per week, values 0-4
 *   settings  { start: Sunday of the first week 'YYYY-MM-DD', levels: commits per value 0-4, repo?: clone URL }
 */
function paint(grid, settings) {
    const fs = require('fs');
    const os = require('os');
    const path = require('path');
    const readline = require('readline');
    const { spawnSync } = require('child_process');

    const ONE_DAY = 24 * 60 * 60 * 1000;

    function git(args, folder) {
        const result = spawnSync('git', args, { cwd: folder, encoding: 'utf8' });
        return result.status === 0 ? result.stdout.trim() : '';
    }

    // Output is shown so that progress and sign-in prompts reach the user.
    function gitShown(args, folder, errorMessage) {
        const result = spawnSync('git', args, { cwd: folder, stdio: 'inherit' });
        if (result.status !== 0) throw new Error(errorMessage);
    }

    function ask(question) {
        const input = readline.createInterface({ input: process.stdin, output: process.stdout });
        return new Promise(resolve => input.question(question, answer => {
            input.close();
            resolve(answer.trim());
        }));
    }

    function dateText(time) {
        return new Date(time).toISOString().slice(0, 10);
    }

    // Each day is stamped at midday UTC. GitHub places contributions by their
    // UTC date, and even the busiest day (about 400 commits, 30s apart)
    // finishes well before midnight.
    function paintedDays() {
        const start = Date.parse(settings.start + 'T12:00:00Z');
        const days = [];
        for (let week = 0; week < grid[0].length; week++) {
            for (let weekday = 0; weekday < 7; weekday++) {
                const commits = settings.levels[grid[weekday][week]];
                if (commits > 0) {
                    days.push({ time: start + (week * 7 + weekday) * ONE_DAY, commits });
                }
            }
        }
        return days;
    }

    // git fast-import writes thousands of commits in under a second, where one
    // `git commit` each would take minutes. The commits are empty.
    function writeCommits(folder, days, author) {
        const branch = git(['symbolic-ref', 'HEAD'], folder);

        // In a repo that already has commits, the first new one must name the
        // current tip as its parent, or fast-import refuses to update the branch.
        let parent = git(['rev-parse', '--verify', '--quiet', branch], folder);

        let commands = '';
        for (const day of days) {
            for (let i = 0; i < day.commits; i++) {
                const seconds = day.time / 1000 + i * 30;
                const message = `paint ${dateText(day.time)} #${i + 1}\n`;
                commands +=
                    `commit ${branch}\n` +
                    `author ${author} ${seconds} +0000\n` +
                    `committer ${author} ${seconds} +0000\n` +
                    `data ${message.length}\n${message}` +
                    (parent ? `from ${parent}\n` : '') +
                    '\n';
                parent = '';  // later commits follow on from the previous one automatically
            }
        }

        const result = spawnSync('git', ['fast-import', '--quiet'], { cwd: folder, input: commands, stdio: ['pipe', 'inherit', 'inherit'] });
        if (result.status !== 0) throw new Error('git fast-import failed; see the message above.');
    }

    async function main() {
        const days = paintedDays();
        const total = days.reduce((sum, day) => sum + day.commits, 0);
        if (total === 0) {
            console.log('The design is empty, so there is nothing to paint.');
            return;
        }

        if (!git(['--version'])) {
            throw new Error('git was not found. Install it from https://git-scm.com and try again.');
        }
        const name = git(['config', 'user.name']);
        const email = git(['config', 'user.email']);
        if (!name || !email) {
            throw new Error(
                'Tell git who you are first, then run this again:\n' +
                '  git config --global user.name "Your Name"\n' +
                '  git config --global user.email you@example.com\n' +
                'The email must be one verified on your GitHub account.');
        }

        let repo = process.argv[2] || settings.repo;
        if (!repo) {
            console.log('Create an empty repo on GitHub first, then enter it below.');
            repo = await ask('Repo (e.g. you/demo-repo, or a clone URL): ');
        }
        if (!repo) throw new Error('No repo given.');
        if (/^[\w.-]+\/[\w.-]+$/.test(repo)) {
            repo = `https://github.com/${repo.replace(/\.git$/, '')}.git`;  // "you/repo" shorthand
        }

        const firstDay = dateText(days[0].time);
        const lastDay = dateText(days[days.length - 1].time);
        console.log(`\n${total} commits from ${firstDay} to ${lastDay}, by ${name} <${email}>.`);
        const answer = await ask(`Push them to ${repo}? [y/N] `);
        if (!/^y/i.test(answer)) throw new Error('Cancelled. Nothing was changed.');

        const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'grid-to-plot-'));
        try {
            console.log(`Cloning ${repo} ...`);
            gitShown(['clone', '--quiet', repo, folder], undefined, 'Clone failed. Check the repo name and that you have access to it.');

            console.log('Writing commits ...');
            writeCommits(folder, days, `${name} <${email}>`);

            console.log('Pushing ...');
            gitShown(['push', '--quiet', 'origin', 'HEAD'], folder, 'Push failed. Check you are signed in to git and can push to the repo.');

            console.log('\nDone! GitHub can take up to 24 hours to show new contributions.');
            console.log('To undo, delete the repo on GitHub.');
        } finally {
            // A leftover temp folder is harmless, so a failed delete shouldn't hide the real result.
            try { fs.rmSync(folder, { recursive: true, force: true }); } catch {}
        }
    }

    main().catch(error => {
        console.error('\n' + error.message);
        process.exitCode = 1;
    });
}


/*
 * The exported file is a batch file and a Node script at once:
 *  - cmd treats the first line as a label, runs the batch lines (which start
 *    Node on this same file) and exits before it reaches the JavaScript.
 *  - Node sees `0 < /* ...batch lines... *\/ 0;`, a harmless expression,
 *    and then runs paint() with the design built in.
 */
function buildPaintBat(grid, settings) {
    const lines = [
        '0</* :{',
        '@echo off',
        'rem Made by grid-to-plot. Double-click to run, or: paint-grid.bat your-username/your-repo',
        'where node >nul 2>nul || (echo Node.js is needed to run this. Install it from https://nodejs.org then try again. & echo. & pause & exit /b 1)',
        'node "%~f0" %*',
        'set "code=%errorlevel%"',
        'echo.',
        'pause',
        'exit /b %code%',
        ':} */0;',
        '',
        `(${paint.toString()})(${JSON.stringify(grid)}, ${JSON.stringify(settings)});`,
        '',
    ];
    // Batch files need Windows line endings throughout.
    return lines.join('\n').replace(/\r?\n/g, '\r\n');
}
