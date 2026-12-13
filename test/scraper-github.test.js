const assert = require("node:assert/strict")
const fs = require("node:fs")
const { test } = require("node:test")

const { expected, read, scrape, tmpdir } = require("./helper")
const GithubScraper = require("../src/scraper-github")

// same configuration as the graal scraper in index.js
const graal = () =>
  new GithubScraper({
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

test("writes binary-only definitions for releases", async (t) => {
  const dest = tmpdir(t)

  const { log, error } = await scrape(t, graal(), { definitionPaths: [dest] })

  assert.deepEqual(log, [
    "Checking for new graal+ce versions",
    "graal+ce-19.2.1 written"
  ])
  assert.deepEqual(error, [])
  // checksums are of the asset API urls (see fetch.digest in helper.js)
  assert.equal(read(dest, "graal+ce-19.2.1"), expected("graal+ce-19.2.1"))
})

test("dry run skips computing checksums", async (t) => {
  const dest = tmpdir(t)

  const { log } = await scrape(t, graal(), {
    definitionPaths: [dest],
    dryRun: true
  })

  assert.match(log[2], /^binary darwin-x64 ".*\.tar\.gz#skipped"$/m)
  assert.deepEqual(fs.readdirSync(dest), [])
})

test("reports being throttled by the GitHub API", async (t) => {
  const dest = tmpdir(t)
  const scraper = graal()
  const reset = new Date(2026, 0, 1, 12, 30)
  scraper.listing = "https://api.github.com/throttled"
  t.mock.method(Object.getPrototypeOf(GithubScraper.prototype), "fetch", () =>
    Promise.reject(
      Object.assign(new Error(), {
        statusCode: 403,
        headers: { "x-ratelimit-reset": reset.getTime() / 1000 }
      })
    )
  )

  const { error } = await scrape(t, scraper, { definitionPaths: [dest] })

  assert.deepEqual(error, [
    `Error: with distribution listing: being throttled; wait till ${reset.toLocaleTimeString()}`
  ])
})
