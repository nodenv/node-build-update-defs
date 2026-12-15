const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const { test } = require("node:test")

const { definitions, expected, read, scrape, tmpdir } = require("./helper")
const NodejsOrgScraper = require("../src/scraper-nodejs_org")

const nodejs = () =>
  new NodejsOrgScraper({
    displayName: "nodejs",
    baseUri: "https://nodejs.org/dist/",
    secondaryBaseUri: "https://unofficial-builds.nodejs.org/download/release/",
    filterReleases: NodejsOrgScraper.stableReleases
  })

test("writes a definition for each release", async (t) => {
  const dest = tmpdir(t)

  const { log, error } = await scrape(t, nodejs(), {
    definitionPaths: [dest]
  })

  // releases are fetched concurrently, so they may finish in any order
  assert.deepEqual(log.sort(), [
    "0.1.14 written",
    "22.11.0 written",
    "Checking for new nodejs versions"
  ])
  assert.deepEqual(error, [])
  assert.equal(read(dest, "22.11.0"), expected("22.11.0"))
  assert.equal(read(dest, "0.1.14"), expected("0.1.14"))
})

test("skips definitions that exist in any definition path", async (t) => {
  const dest = tmpdir(t)
  const upstream = definitions(path.join(tmpdir(t), "upstream"), "22.11.0")

  const { log } = await scrape(t, nodejs(), {
    definitionPaths: [dest, upstream]
  })

  assert.ok(!log.includes("22.11.0 written"))
  assert.ok(log.includes("0.1.14 written"))
  assert.deepEqual(fs.readdirSync(dest), ["0.1.14"])
})

test("overwrite rewrites existing definitions", async (t) => {
  const dest = definitions(tmpdir(t), "22.11.0")

  const { log } = await scrape(t, nodejs(), {
    definitionPaths: [dest],
    overwrite: true
  })

  assert.ok(log.includes("22.11.0 written"))
  assert.equal(read(dest, "22.11.0"), expected("22.11.0"))
})

test("pattern limits the definitions written", async (t) => {
  const dest = tmpdir(t)

  const { log } = await scrape(t, nodejs(), {
    definitionPaths: [dest],
    pattern: /^22\./
  })

  assert.deepEqual(log, ["Checking for new nodejs versions", "22.11.0 written"])
  assert.deepEqual(fs.readdirSync(dest), ["22.11.0"])
})

test("dry run prints definitions without writing them", async (t) => {
  const dest = tmpdir(t)

  const { log } = await scrape(t, nodejs(), {
    definitionPaths: [dest],
    dryRun: true,
    pattern: /^0\./
  })

  assert.deepEqual(log, [
    "Checking for new nodejs versions",
    `------- Writing ${path.join(dest, "0.1.14")}`,
    expected("0.1.14"),
    "-------------------",
    "0.1.14 written"
  ])
  assert.deepEqual(fs.readdirSync(dest), [])
})

test("skips prereleases", async (t) => {
  const dest = tmpdir(t)

  const { log, error } = await scrape(t, nodejs(), {
    definitionPaths: [dest]
  })

  assert.ok(!log.some((line) => line.includes("alpha")))
  assert.deepEqual(error, [])
  assert.deepEqual(fs.readdirSync(dest).sort(), ["0.1.14", "22.11.0"])
})

test("prereleases filter keeps only prereleases", async (t) => {
  const dest = tmpdir(t)
  const scraper = new NodejsOrgScraper({
    displayName: "nodejs prerelease",
    baseUri: "https://nodejs.org/dist/",
    secondaryBaseUri: "https://unofficial-builds.nodejs.org/download/release/",
    filterReleases: NodejsOrgScraper.prereleases
  })

  const { log, error } = await scrape(t, scraper, { definitionPaths: [dest] })

  assert.deepEqual(log.sort(), [
    "27.0.0-alpha.0.3.0 written",
    "Checking for new nodejs prerelease versions"
  ])
  assert.deepEqual(error, [])
  assert.equal(read(dest, "27.0.0-alpha.0.3.0"), expected("27.0.0-alpha.0.3.0"))
})

test("reports a release whose checksums can't be fetched", async (t) => {
  const dest = tmpdir(t)
  const scraper = nodejs()
  scraper.fetch = () =>
    Promise.resolve('[{ "version": "v99.0.0" }, { "version": "v0.1.14" }]')

  const { log, error } = await scrape(t, scraper, { definitionPaths: [dest] })

  assert.deepEqual(error, ["99.0.0 skipped (Error: 404: Not Found)"])
  assert.ok(log.includes("0.1.14 written"))
  assert.deepEqual(fs.readdirSync(dest), ["0.1.14"])
})

test("reports a listing that can't be fetched", async (t) => {
  const dest = tmpdir(t)
  const scraper = new NodejsOrgScraper({
    displayName: "nodejs release candidate",
    baseUri: "https://nodejs.org/download/rc/"
  })

  const { log, error } = await scrape(t, scraper, { definitionPaths: [dest] })

  assert.deepEqual(log, ["Checking for new nodejs release candidate versions"])
  assert.deepEqual(error, ["Error: with distribution listing: 404: Not Found"])
  assert.deepEqual(fs.readdirSync(dest), [])
})
