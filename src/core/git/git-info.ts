import { simpleGit, SimpleGit } from 'simple-git';
import { GitInfo } from '../../types/index.js';

function filterAgentSpecArtifacts(files: string[]): string[] {
  return files.filter(f => {
    const base = f.replace(/\\/g, '/').toLowerCase();
    const fileName = base.split('/').pop() || base;
    return !(
      fileName === 'agentspec-context.md' ||
      fileName === 'agentspec-context.json' ||
      fileName.endsWith('-context.md') ||
      fileName.endsWith('-context.json') ||
      fileName.endsWith('.context.md') ||
      fileName.endsWith('.context.json') ||
      fileName.startsWith('.agentspec')
    );
  });
}

export async function extractGitInfo(rootDir: string): Promise<GitInfo> {
  const git: SimpleGit = simpleGit(rootDir);

  try {
    const isRepo = await git.checkIsRepo();
    if (!isRepo) {
      return {
        isGitRepo: false,
        recentCommits: [],
        status: {
          modified: [],
          created: [],
          deleted: [],
          staged: [],
          isClean: true,
        },
      };
    }

    const branchSummary = await git.branch();
    const branch = branchSummary.current;

    const rawStatus = await git.status();
    const modified = filterAgentSpecArtifacts(rawStatus.modified);
    const created = filterAgentSpecArtifacts(rawStatus.not_added);
    const deleted = filterAgentSpecArtifacts(rawStatus.deleted);
    const staged = filterAgentSpecArtifacts(rawStatus.staged);
    const isClean = modified.length === 0 && created.length === 0 && deleted.length === 0 && staged.length === 0;

    let headCommit: GitInfo['headCommit'] = undefined;
    const recentCommits: GitInfo['recentCommits'] = [];

    try {
      const log = await git.log({ maxCount: 5 });
      if (log.latest) {
        headCommit = {
          hash: log.latest.hash,
          message: log.latest.message,
          author: log.latest.author_name,
          date: log.latest.date,
        };
      }
      for (const commit of log.all) {
        recentCommits.push({
          hash: commit.hash.substring(0, 7),
          message: commit.message,
          date: commit.date,
        });
      }
    } catch {
      // empty repo with no commits yet
    }

    return {
      isGitRepo: true,
      branch,
      headCommit,
      recentCommits,
      status: {
        modified,
        created,
        deleted,
        staged,
        isClean,
      },
    };
  } catch {
    return {
      isGitRepo: false,
      recentCommits: [],
      status: {
        modified: [],
        created: [],
        deleted: [],
        staged: [],
        isClean: true,
      },
    };
  }
}
