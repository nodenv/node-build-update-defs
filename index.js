const DefinitionFile = require("./src/definition-file")
const GithubScraper = require("./src/scraper-github")
const NodejsOrgScraper = require("./src/scraper-nodejs_org")

const scrapers = {
  nodejs: new NodejsOrgScraper({
    displayName: "nodejs",
    baseUri: "https://nodejs.org/dist/",
    secondaryBaseUri: "https://unofficial-builds.nodejs.org/download/release/",
    filterReleases: NodejsOrgScraper.stableReleases
  }),

  "nodejs-pre": [
    new NodejsOrgScraper({
      displayName: "nodejs release candidate",
      baseUri: "https://nodejs.org/download/rc/"
    }),
    new NodejsOrgScraper({
      displayName: "nodejs prerelease",
      baseUri: "https://nodejs.org/dist/",
      secondaryBaseUri:
        "https://unofficial-builds.nodejs.org/download/release/",
      filterReleases: NodejsOrgScraper.prereleases
    })
  ],

  "nodejs-nightly": new NodejsOrgScraper({
    displayName: "nodejs nightly",
    baseUri: "https://nodejs.org/download/nightly/"
  }),

  graal: new GithubScraper({
    name: "graal+ce",
    org: "oracle",
    repo: "graal",
    filterReleases: (releases) =>
      releases
        .filter((r) => /^vm-/.test(r.tag_name))
        .map((r) => ({
          tag_name: r.tag_name.replace(/^vm-/, ""),
          assets: r.assets
        }))
  })
}

module.exports = function scrape(options) {
  DefinitionFile.configure(options)

  options.run
    .flatMap((name) => scrapers[name])
    .forEach((scraper) => scraper.scrape(options))
}
