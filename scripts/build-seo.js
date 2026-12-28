/**
 * Writes the game pages, sitemap.xml, robots.txt, llms.txt and 404.html, and fills the
 * <!-- seo:... --> blocks in index.html. All copy lives in seo-content.js.
 *
 * Run: npm run build:seo   (the output is committed; Vercel has no build step)
 */
const fs = require('fs');
const path = require('path');
const { SITE, GAMES } = require('./seo-content.js');

const ROOT = path.join(__dirname, '..');
const CSS_VERSION = 'seo1';
const today = new Date().toISOString().slice(0, 10);

const write = (file, text) => {
    const target = path.join(ROOT, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, text);
    console.log('wrote', file);
};
const esc = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const jsonLd = (graph) => `<script type="application/ld+json">\n${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }, null, 2).replace(/</g, '\\u003c')}\n</script>`;

const pageUrl = (game) => `${SITE.url}/games/${game.slug}`;
const thumb = (game) => `/images/covers/${game.slug}-480.webp`;

function cover(game, { lazy = true, sizes } = {}) {
    const [w, h] = require('./cover-sizes.json')[game.slug];
    const height = Math.round((480 * h) / w);
    const responsive = sizes ? ` srcset="${thumb(game)} 480w, /images/covers/${game.slug}.webp ${w}w" sizes="${sizes}"` : '';
    return `<img src="${thumb(game)}"${responsive} width="480" height="${height}" alt="${esc(game.name)} cover art"${lazy ? ' loading="lazy"' : ' fetchpriority="high"'} decoding="async">`;
}

function meta({ title, description, url, image, imageAlt }) {
    return `<meta name="description" content="${esc(description)}">
    <link rel="canonical" href="${url}">
    <meta name="robots" content="index, follow, max-image-preview:large">
    <meta name="theme-color" content="#0b0b0d">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="${esc(SITE.name)}">
    <meta property="og:title" content="${esc(title)}">
    <meta property="og:description" content="${esc(description)}">
    <meta property="og:url" content="${url}">
    <meta property="og:image" content="${SITE.url}${image}">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:image:alt" content="${esc(imageAlt)}">
    <meta name="twitter:card" content="summary_large_image">`;
}

const faqSchema = (faq, url) => ({
    '@type': 'FAQPage',
    '@id': `${url}#faq`,
    mainEntity: faq.map(([question, answer]) => ({
        '@type': 'Question',
        name: question,
        acceptedAnswer: { '@type': 'Answer', text: answer }
    }))
});

const gameSchema = (game) => ({
    '@type': ['VideoGame', 'WebApplication'],
    '@id': `${pageUrl(game)}#game`,
    name: game.name,
    description: game.summary,
    url: pageUrl(game),
    image: `${SITE.url}/images/covers/${game.slug}.webp`,
    genre: game.genre,
    gamePlatform: 'Web browser',
    applicationCategory: 'GameApplication',
    operatingSystem: 'Any',
    browserRequirements: 'Requires JavaScript and WebGL',
    playMode: 'SinglePlayer',
    inLanguage: 'en',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    isPartOf: { '@id': `${SITE.url}/#website` }
});

const websiteSchema = {
    '@type': 'WebSite',
    '@id': `${SITE.url}/#website`,
    name: SITE.name,
    url: `${SITE.url}/`,
    description: SITE.description,
    inLanguage: 'en'
};

const faqHtml = (faq, tag) => faq.map(([question, answer]) => `<div class="faq-item">
                <${tag}>${esc(question)}</${tag}>
                <p>${esc(answer)}</p>
            </div>`).join('\n            ');

const analytics = `<script>
        window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
    </script>
    <script defer src="/_vercel/insights/script.js"></script>`;

const head = `<meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">`;
const assets = `<link rel="icon" href="/favicon.svg" type="image/svg+xml">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@100..125,400..800&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="/pages.css?v=${CSS_VERSION}">`;

const disclaimer = 'The games here are independent and are not affiliated with the classic titles they are compared to.';

// ---------- game pages ----------

function gamePage(game) {
    const url = pageUrl(game);
    const at = GAMES.indexOf(game);
    const more = [1, 2, 3, 4].map((step) => GAMES[(at + step) % GAMES.length]);
    const schema = jsonLd([
        websiteSchema,
        gameSchema(game),
        {
            '@type': 'BreadcrumbList',
            itemListElement: [
                { '@type': 'ListItem', position: 1, name: SITE.name, item: `${SITE.url}/` },
                { '@type': 'ListItem', position: 2, name: game.name, item: url }
            ]
        },
        faqSchema(game.faq, url)
    ]);

    return `<!DOCTYPE html>
<!-- Generated by scripts/build-seo.js. Edit scripts/seo-content.js instead. -->
<html lang="en">
<head>
    ${head}
    <title>${esc(game.title)}</title>
    ${meta({ title: game.title, description: game.description, url, image: `/images/og/${game.slug}.jpg`, imageAlt: `${game.name} cover art` })}
    ${assets}
    ${schema}
    ${analytics}
</head>
<body class="page" style="--accent: ${game.color}">
    <header class="page-header">
        <a href="/">${esc(SITE.name)}</a>
    </header>
    <main class="page-main">
        <section class="game-intro">
            <div class="game-cover">${cover(game, { lazy: false, sizes: '(max-width: 700px) 60vw, 340px' })}</div>
            <div>
                <h1>${esc(game.name)}</h1>
                <p class="game-kind">${esc(game.kind)}</p>
                <p class="lead">${esc(game.summary)}</p>
                <a class="play-link" href="/?play=${game.id}" rel="nofollow">Play ${esc(game.name)}</a>
                <p class="note">Free, with no download or account.</p>
            </div>
        </section>
        <section>
            <h2>How to play ${esc(game.name)}</h2>
            <p>${esc(game.play)}</p>
            <ul>
                ${game.points.map((point) => `<li>${esc(point)}</li>`).join('\n                ')}
            </ul>
        </section>
        <section>
            <h2>Controls</h2>
            <table>
                <thead><tr><th scope="col">Input</th><th scope="col">Action</th></tr></thead>
                <tbody>
                    ${game.controls.map(([input, action]) => `<tr><td>${esc(input)}</td><td>${esc(action)}</td></tr>`).join('\n                    ')}
                </tbody>
            </table>
        </section>
        <section>
            <h2>Questions about ${esc(game.name)}</h2>
            ${faqHtml(game.faq, 'h3')}
        </section>
        <section>
            <h2>More free games</h2>
            <ul class="more-games">
                ${more.map((other) => `<li><a href="/games/${other.slug}">${cover(other)}<span>${esc(other.name)}</span></a></li>`).join('\n                ')}
            </ul>
        </section>
    </main>
    <footer class="page-footer">
        <p><a href="/">See all ${GAMES.length} games</a></p>
        <p>${disclaimer}</p>
    </footer>
</body>
</html>
`;
}

GAMES.forEach((game) => write(`games/${game.slug}.html`, gamePage(game)));

// ---------- 404 ----------

write('404.html', `<!DOCTYPE html>
<!-- Generated by scripts/build-seo.js -->
<html lang="en">
<head>
    ${head}
    <title>Page not found | ${esc(SITE.name)}</title>
    <meta name="robots" content="noindex">
    ${assets}
</head>
<body class="page">
    <header class="page-header">
        <a href="/">${esc(SITE.name)}</a>
    </header>
    <main class="page-main">
        <h1>Page not found</h1>
        <p class="lead">There is nothing at this address. The games are all in the arcade.</p>
        <a class="play-link" href="/">Go to the arcade</a>
    </main>
</body>
</html>
`);

// ---------- homepage blocks ----------

const homeHead = `<title>${esc(SITE.title)}</title>
    ${meta({ title: SITE.title, description: SITE.description, url: `${SITE.url}/`, image: '/images/og/home.jpg', imageAlt: 'A neon-lit arcade room with ten game cabinets' })}
    ${jsonLd([
        websiteSchema,
        {
            '@type': 'ItemList',
            name: 'Free retro arcade games',
            numberOfItems: GAMES.length,
            itemListElement: GAMES.map((game, i) => ({ '@type': 'ListItem', position: i + 1, name: game.name, url: pageUrl(game) }))
        },
        faqSchema(SITE.faq, `${SITE.url}/`)
    ])}`;

const homeGuide = `<section class="arcade-guide" id="about" aria-labelledby="about-title">
        <h2 id="about-title">Free retro arcade games in your browser</h2>
        <p class="lead">${esc(SITE.intro)}</p>
        <ul class="guide-games">
            ${GAMES.map((game) => `<li>
                <a href="/games/${game.slug}" tabindex="-1" aria-hidden="true">${cover(game)}</a>
                <div>
                    <h3><a href="/games/${game.slug}">${esc(game.name)}</a></h3>
                    <p class="game-kind">${esc(game.kind)}</p>
                    <p>${esc(game.summary)}</p>
                </div>
            </li>`).join('\n            ')}
        </ul>
        <h2>Common questions</h2>
        <div class="guide-faq">
            ${faqHtml(SITE.faq, 'h3')}
        </div>
        <p class="note">${disclaimer}</p>
    </section>`;

function fill(html, name, content) {
    const open = `<!-- seo:${name} -->`;
    const close = `<!-- /seo:${name} -->`;
    const start = html.indexOf(open);
    const end = html.indexOf(close);
    if (start < 0 || end < start) throw new Error(`index.html is missing the ${open} block`);
    return `${html.slice(0, start + open.length)}\n    ${content}\n    ${html.slice(end)}`;
}

let home = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
home = fill(home, 'head', homeHead);
home = fill(home, 'guide', homeGuide);
write('index.html', home);

// ---------- crawler files ----------

write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[`${SITE.url}/`, ...GAMES.map(pageUrl)].map((url) => `  <url><loc>${url}</loc><lastmod>${today}</lastmod></url>`).join('\n')}
</urlset>
`);

write('robots.txt', `# Search engines and AI assistants are welcome.
User-agent: *
Allow: /

Sitemap: ${SITE.url}/sitemap.xml
`);

write('llms.txt', `# ${SITE.name}

> ${SITE.intro}

## Games

${GAMES.map((game) => `- [${game.name}](${pageUrl(game)}): ${game.kind}. ${game.summary}`).join('\n')}

## Common questions

${SITE.faq.map(([question, answer]) => `### ${question}\n\n${answer}`).join('\n\n')}
`);
