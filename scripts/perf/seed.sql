-- Fixture for the CI performance budget (Issue #67). One published post with
-- headings, prose, a list, and two highlighted code blocks, so the post route
-- exercises the same renderers as a real article.
INSERT INTO post
  (
    id,
    slug,
    title,
    summary,
    content,
    content_schema_version,
    status,
    published_at
  )
VALUES
  (
    'perf-budget-post',
    'perf-budget-post',
    'Performance budget fixture',
    'A representative post for CI budgets.',
    '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"This post stands in for a typical article. It mixes prose, a list, and code."}]},{"type":"heading","attrs":{"level":2,"id":"setup"},"content":[{"type":"text","text":"Setup"}]},{"type":"paragraph","content":[{"type":"text","text":"Install the tools, then run the build. "},{"type":"text","text":"npm ci","marks":[{"type":"code"}]},{"type":"text","text":" restores the lockfile."}]},{"type":"bulletList","content":[{"type":"listItem","content":[{"type":"paragraph","content":[{"type":"text","text":"One"}]}]},{"type":"listItem","content":[{"type":"paragraph","content":[{"type":"text","text":"Two"}]}]}]},{"type":"codeBlock","attrs":{"language":"typescript"},"content":[{"type":"text","text":"export function add(a: number, b: number): number {\n  return a + b;\n}"}]},{"type":"heading","attrs":{"level":2,"id":"notes"},"content":[{"type":"text","text":"Notes"}]},{"type":"codeBlock","attrs":{"language":"python"},"content":[{"type":"text","text":"def add(a, b):\n    return a + b"}]}]}',
    1,
    'PUBLISHED',
    1766000000000
  );

-- One full page of films, and the entry whose card is measured.
WITH RECURSIVE
  n(i) AS (
    SELECT 1
    UNION ALL
    SELECT i + 1
    FROM n
    WHERE i < 60
  )
INSERT INTO item
  (
    id,
    type,
    title,
    original_title,
    original_language,
    creator,
    year,
    status,
    score,
    recommendation
  )
SELECT
  printf('perfbudget%02d', i),
  'FILM',
  '影片 ' || i,
  'Film ' || i,
  'en',
  '导演',
  2000,
  'DONE',
  9,
  '一句推荐语。'
FROM n;
