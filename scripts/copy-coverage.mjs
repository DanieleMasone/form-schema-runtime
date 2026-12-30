import { appendFile, cp, mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const coverageSource = new URL("../coverage/", import.meta.url);
const coverageTarget = new URL("../dist-demo/coverage/", import.meta.url);
const coverageBaseCss = new URL("base.css", coverageTarget);
const coverageSummary = new URL("coverage-summary.json", coverageSource);
const pagesSummary = new URL("coverage-summary.json", coverageTarget);
const repositoryRoot = fileURLToPath(new URL("../", import.meta.url));
const coverageBadgesTarget = new URL("../dist-demo/badges/", import.meta.url);
const coverageBadgeTarget = new URL("coverage.json", coverageBadgesTarget);
const coverageTargetPath = fileURLToPath(coverageTarget);
const coverageCanonicalBase = "https://danielemasone.github.io/form-schema-runtime/coverage/";
const coverageDescription = "Vitest code coverage report for form-schema-runtime.";
function coverageColor(percentage) {
  if (percentage >= 90) {
    return "brightgreen";
  }

  if (percentage >= 80) {
    return "green";
  }

  if (percentage >= 70) {
    return "yellowgreen";
  }

  if (percentage >= 60) {
    return "yellow";
  }

  return "red";
}

async function writeCoverageSummary() {
  const summary = JSON.parse(await readFile(coverageSummary, "utf8"));
  const portable = { total: summary.total };
  for (const [file, metrics] of Object.entries(summary)) {
    if (file === "total") continue;
    const relative = path.relative(repositoryRoot, path.resolve(repositoryRoot, file));
    if (!relative || path.isAbsolute(relative) || relative === ".." || relative.startsWith(`..${path.sep}`)) {
      throw new Error("Coverage summary contains a path outside the repository.");
    }
    portable[relative.split(path.sep).join("/")] = metrics;
  }
  await writeFile(pagesSummary, `${JSON.stringify(portable, null, 2)}\n`, "utf8");
  return summary;
}

async function writeCoverageBadge(summary) {
  const linesPercentage = summary?.total?.lines?.pct;

  if (typeof linesPercentage !== "number" || !Number.isFinite(linesPercentage) || linesPercentage < 0 || linesPercentage > 100) {
    throw new Error("Coverage summary must contain a numeric total.lines.pct between 0 and 100.");
  }

  const badge = {
    schemaVersion: 1,
    label: "coverage",
    message: `${linesPercentage}%`,
    color: coverageColor(linesPercentage)
  };

  await mkdir(coverageBadgesTarget, { recursive: true });
  await writeFile(coverageBadgeTarget, `${JSON.stringify(badge, null, 2)}\n`, "utf8");
}

async function findHtmlFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const htmlFiles = [];

  for (const entry of entries) {
    const entryPath = path.join(directory, entry.name);

    if (entry.isDirectory()) {
      htmlFiles.push(...(await findHtmlFiles(entryPath)));
    } else if (entry.name.endsWith(".html")) {
      htmlFiles.push(entryPath);
    }
  }

  return htmlFiles;
}

function canonicalUrlFor(filePath) {
  const relativePath = path.relative(coverageTargetPath, filePath).split(path.sep).join("/");
  const canonicalPath =
    relativePath === "index.html"
      ? ""
      : relativePath.endsWith("/index.html")
        ? relativePath.slice(0, -"index.html".length)
        : relativePath;

  return new URL(canonicalPath, coverageCanonicalBase).href;
}

async function addPageMetadata(filePath) {
  const canonicalUrl = canonicalUrlFor(filePath);
  const html = (await readFile(filePath, "utf8"))
    .replace("Filter:", '<label for="fileSearch">Filter:</label>')
    .replace("Press <em>n", '<label><input id="shortcuts" type="checkbox"> Enable shortcuts</label> Press <em>n')
    .replace('<table class="coverage-summary">', '<table class="coverage-summary" tabindex="0" aria-label="File coverage">')
    .replace('<pre><table class="coverage">', '<div class="source-scroll" tabindex="0" role="region" aria-label="Source coverage"><table class="coverage">')
    .replace("</table></pre>", "</table></div>");
  const metadata = [
    html.includes('name="description"') ? "" : `    <meta name="description" content="${coverageDescription}" />`,
    html.includes('rel="canonical"') ? "" : `    <link rel="canonical" href="${canonicalUrl}" />`
  ]
    .filter(Boolean)
    .join("\n");

  if (!metadata) {
    return;
  }

  if (!html.includes("</head>")) {
    throw new Error(`Coverage page is missing a closing head element: ${filePath}`);
  }

  await writeFile(filePath, html.replace("</head>", `${metadata}\n</head>`), "utf8");
}

try {
  await stat(coverageSource);
} catch {
  console.warn("Coverage report not found. Run `npm run test:coverage` before publishing Pages.");
  process.exit(0);
}

await mkdir(coverageTarget, { recursive: true });
await cp(coverageSource, coverageTarget, {
  recursive: true,
  filter: (source) => path.basename(source) !== "coverage-summary.json"
});
await stat(coverageBaseCss);
await appendFile(coverageBaseCss, await readFile(new URL("../site-docs/coverage.css", import.meta.url)));
await appendFile(new URL("sorter.js", coverageTarget), await readFile(new URL("../site-docs/coverage.js", import.meta.url)));

// Single-character navigation must be opt-in and respect reduced motion.
const shortcuts = new URL("block-navigation.js", coverageTarget);
const navigation = await readFile(shortcuts, "utf8");
const listener = "window.addEventListener('keydown', jumpToCode);";
if (!navigation.includes(listener)) throw new Error("Review Istanbul keyboard navigation before publishing.");
await writeFile(shortcuts, navigation
  .replace("behavior: 'smooth'", "behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'")
  .replace(listener, `window.addEventListener("keydown", (event) => {
    if (document.getElementById("shortcuts")?.checked && !event.ctrlKey && !event.altKey && !event.metaKey) {
      jumpToCode(event);
    }
  });`));

for (const htmlFile of await findHtmlFiles(coverageTargetPath)) {
  await addPageMetadata(htmlFile);
}

await writeCoverageBadge(await writeCoverageSummary());
