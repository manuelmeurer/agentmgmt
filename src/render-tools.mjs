// `present` keeps tools without a value at the bottom regardless of direction.
export const SORTS = {
  name: {
    compare: byName,
    defaultDirection: "asc",
  },
  price: {
    compare: (a, b) => priceRank(a) - priceRank(b),
    present: tool => !!tool.price,
    defaultDirection: "asc",
  },
  stars: {
    compare: (a, b) => (a.github_stars || 0) - (b.github_stars || 0),
    present: tool => !!getGithubUrl(tool),
    defaultDirection: "desc",
  },
  opensource: {
    compare: (a, b) => !!b.opensource - !!a.opensource,
    defaultDirection: "asc",
  },
};

export function renderToolRows(tools, sortKey = "name", direction = "asc", osFilter = "all") {
  const sort = SORTS[sortKey] || SORTS.name;
  const sign = direction === "desc" ? -1 : 1;
  const comparator = (a, b) =>
    !!a.dead - !!b.dead ||
    (sort.present ? !!sort.present(b) - !!sort.present(a) : 0) ||
    sign * sort.compare(a, b) ||
    byName(a, b);
  const filteredTools = osFilter === "all"
    ? tools
    : tools.filter(tool => Array.isArray(tool.os) && tool.os.includes(osFilter));
  if (!filteredTools.length)
    return `<tr><td colspan="6" class="px-6 py-12 text-center text-neutral-500">No tools for this platform.</td></tr>`;
  return [...filteredTools].sort(comparator).map(renderRow).join("");
}

export function renderStaticToolRows(tools, emptyMessage = "No tools listed.") {
  if (!tools.length)
    return `<tr><td colspan="6" class="px-6 py-12 text-center text-neutral-500">${escapeHtml(emptyMessage)}</td></tr>`;
  return tools.map(renderRow).join("");
}

export function renderOsFilterOptions(tools, selectedValue = "all") {
  const counts = countPlatforms(tools);
  const options = [
    { value: "all", label: "All platforms", count: tools.length },
    ...OS_FILTER_PLATFORMS.map(({ value, label }) => (
      { value, label, count: counts[value] || 0 }
    )),
  ];
  return options
    .map(({ value, label, count }) => {
      const selected = value === selectedValue ? " selected" : "";
      return `<option value="${escapeAttr(value)}"${selected}>${escapeHtml(label)} (${count})</option>`;
    })
    .join("");
}

export function getPrimaryTools(tools) {
  return tools.filter(tool => tool.table !== "extra");
}

export function getExtraTools(tools) {
  return tools.filter(tool => tool.table === "extra");
}

function renderRow(tool) {
  const host = getHost(tool.url);
  const githubUrl = getGithubUrl(tool);
  const starsNumber = githubUrl
    ? `<span class="font-mono tabular-nums text-neutral-200">${formatStars(tool.github_stars || 0)}</span>`
    : `<span class="text-neutral-600">—</span>`;
  const stars = githubUrl
    ? `<a href="${escapeAttr(githubUrl)}"
          target="_blank" rel="noopener noreferrer"
          class="inline-flex items-center gap-1.5 text-neutral-400 transition hover:text-neutral-100">
        ${starsNumber}
        ${externalLinkSvg}
      </a>`
    : starsNumber;
  const badge = tool.opensource
    ? `<span class="inline-flex items-center whitespace-nowrap rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-300">Open source</span>`
    : `<span class="inline-flex items-center whitespace-nowrap rounded-full border border-neutral-700 bg-neutral-800/50 px-2.5 py-0.5 text-xs font-medium text-neutral-400">Proprietary</span>`;
  const faviconHtml = tool.icon_url
    ? `<img src="${escapeAttr(tool.icon_url)}" alt=""
             loading="lazy" width="20" height="20"
             class="h-5 w-5 flex-shrink-0 rounded bg-neutral-800/50 object-cover"
             onerror="this.style.visibility='hidden'">`
    : host === "github.com"
    ? `<div class="h-5 w-5 flex-shrink-0" aria-hidden="true"></div>`
    : `<img src="${escapeAttr(getFaviconUrl(host))}" alt=""
             loading="lazy" width="20" height="20"
             class="h-5 w-5 flex-shrink-0 rounded bg-neutral-800/50"
             onerror="this.style.visibility='hidden'">`;
  const linkFavicons = Array.isArray(tool.links) && tool.links.length
    ? `<div class="flex items-center gap-2">${[...tool.links]
        .sort(compareLinks)
        .map(renderLinkIcon)
        .join("")}</div>`
    : `<span class="text-neutral-600">—</span>`;
  const deadBadge = tool.dead
    ? `<span class="ml-2 inline-flex items-center whitespace-nowrap rounded-full border border-red-500/20 bg-red-500/10 px-2 py-0.5 text-xs font-medium text-red-300" title="Project appears to be discontinued">Dead</span>`
    : "";
  return `
    <tr class="transition hover:bg-neutral-900/40${tool.dead ? " opacity-50" : ""}">
      <td class="px-6 py-4 font-medium text-neutral-100">
        <a href="${escapeAttr(tool.url)}" target="_blank" rel="noopener noreferrer"
           class="inline-flex items-center gap-3 text-neutral-100 transition hover:text-white">
          ${faviconHtml}
          <span${tool.dead ? ` class="line-through"` : ""}>${escapeHtml(tool.name)}</span>
          ${externalLinkSvg}
        </a>${deadBadge}
      </td>
      <td class="px-6 py-4">${renderOs(tool.os)}</td>
      <td class="px-6 py-4">${linkFavicons}</td>
      <td class="px-6 py-4 text-neutral-400">${
        tool.price ? escapeHtml(tool.price) : `<span class="text-neutral-600">—</span>`
      }</td>
      <td class="px-6 py-4 text-right">${stars}</td>
      <td class="px-6 py-4 text-right">${badge}</td>
    </tr>
  `;
}

function renderLinkIcon(link) {
  const linkHost = getHost(link);
  const linkIcon = isGitHubHost(linkHost)
    ? githubIconSvg
    : `<img src="${escapeAttr(getFaviconUrl(linkHost))}" alt=""
           loading="lazy" width="16" height="16"
           class="h-4 w-4 rounded-sm"
           onerror="this.parentElement.style.display='none'">`;
  return `<a href="${escapeAttr(link)}" target="_blank" rel="noopener noreferrer"
      class="inline-flex h-7 w-7 items-center justify-center rounded border border-neutral-800 bg-neutral-900/60 text-neutral-300 transition hover:border-neutral-700 hover:bg-neutral-800 hover:text-neutral-50"
      title="${escapeAttr(linkHost)}" aria-label="${escapeAttr(linkHost)}">
    ${linkIcon}
  </a>`;
}

function renderOs(os) {
  const supported = new Set(Array.isArray(os) ? os : []);
  return `<div class="flex items-center gap-2 text-neutral-200">${PLATFORMS
    .map(({ value, label }) => {
      const active = supported.has(value);
      const stateClass = active ? "opacity-100" : "opacity-20";
      const stateLabel = active ? label : `${label} (not supported)`;
      return `<span class="${stateClass} transition" title="${escapeAttr(stateLabel)}" aria-label="${escapeAttr(stateLabel)}">${PLATFORM_ICONS[value] || ""}</span>`;
    })
    .join("")}</div>`;
}

function countPlatforms(tools) {
  return tools.reduce((counts, tool) => {
    if (!Array.isArray(tool.os))
      return counts;
    tool.os.forEach(value => {
      counts[value] = (counts[value] || 0) + 1;
    });
    return counts;
  }, {});
}

function byName(a, b) {
  return a.name.localeCompare(b.name);
}

function priceRank(tool) {
  const index = PRICES.indexOf(tool.price);
  return index === -1 ? PRICES.length : index;
}

function formatStars(n) {
  return n < 1000 ? `~${n}` : `${n / 1000}k`;
}

function compareLinks(a, b) {
  return getHost(a).localeCompare(getHost(b)) || a.localeCompare(b);
}

function getHost(url) {
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function getFaviconUrl(host) {
  return `https://icons.duckduckgo.com/ip3/${encodeURIComponent(host)}.ico`;
}

function isGitHubHost(host) {
  return host === "github.com";
}

function getGithubUrl(tool) {
  if (!Array.isArray(tool.links))
    return null;
  return tool.links.find(link => getGithubRepo(link)) || null;
}

function getGithubRepo(link) {
  try {
    const url = new URL(link);
    const host = url.host.replace(/^www\./, "");
    const [owner, repo] = url.pathname.split("/").filter(Boolean);
    if (host !== "github.com" || !owner || !repo)
      return null;
    return `${owner}/${repo.replace(/\.git$/, "")}`;
  } catch {
    return null;
  }
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function escapeAttr(value) {
  return escapeHtml(value);
}

const externalLinkSvg = `<svg class="h-3.5 w-3.5 opacity-60" aria-hidden="true"><use href="#icon-external"/></svg>`;

const githubIconSvg = `<svg class="h-4 w-4" aria-hidden="true"><use href="#icon-github"/></svg>`;

export const PRICES = ["Free", "Freemium", "Paid"];

export const PLATFORMS = [
  { value: "web", label: "Web" },
  { value: "macos", label: "macOS" },
  { value: "windows", label: "Windows" },
  { value: "linux", label: "Linux" },
  { value: "android", label: "Android" },
  { value: "ios", label: "iOS" },
];

const OS_FILTER_PLATFORMS = [
  { value: "macos", label: "macOS" },
  { value: "windows", label: "Windows" },
  { value: "linux", label: "Linux" },
  { value: "web", label: "Web" },
  { value: "android", label: "Android" },
  { value: "ios", label: "iOS" },
];

const PLATFORM_ICONS = Object.fromEntries(
  PLATFORMS.map(({ value }) => [
    value,
    `<svg class="h-5 w-5" aria-hidden="true"><use href="#icon-${value}"/></svg>`,
  ]),
);
