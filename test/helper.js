// Shared test setup. Require this before any src/scraper* module so the
// scrapers read from test/fixtures instead of the network.

const crypto = require("node:crypto")
const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")

const FIXTURES = path.join(__dirname, "fixtures")

// https://<host>/<path> is served from test/fixtures/<host>/<path>;
// a missing fixture responds like a 404 (see src/fetch.js)
function fetch(uri) {
  const { hostname, pathname } = new URL(uri)

  return fs.promises
    .readFile(path.join(FIXTURES, hostname, pathname), "utf8")
    .catch(() => {
      throw Object.assign(new Error("404: Not Found"), {
        statusCode: 404,
        statusMessage: "Not Found"
      })
    })
}

// checksum of the URL itself; stable without needing package fixtures
fetch.digest = (uri) =>
  Promise.resolve(
    uri ? crypto.createHash("sha256").update(uri).digest("hex") : ""
  )

const fetchPath = require.resolve("../src/fetch")
require.cache[fetchPath] = {
  id: fetchPath,
  filename: fetchPath,
  loaded: true,
  exports: fetch
}

const DefinitionFile = require("../src/definition-file")

// A temporary directory, removed after the test.
function tmpdir(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "update-defs-test-"))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  return dir
}

// Create empty definition files: definitions(dir, "22.11.0", ...)
function definitions(dir, ...names) {
  fs.mkdirSync(dir, { recursive: true })
  names.forEach((name) => fs.writeFileSync(path.join(dir, name), ""))
  return dir
}

// Run a scraper the way bin/nodenv-update-version-defs does, with console
// output captured instead of printed. Resolves to the captured lines.
function scrape(t, scraper, options) {
  options = {
    dryRun: false,
    overwrite: false,
    pattern: /(?:)/, // matches everything, like the CLI's RegExp("")
    ...options
  }

  const log = t.mock.method(console, "log", () => {})
  const error = t.mock.method(console, "error", () => {})
  // skip the nodejs.org scraper's random delay between requests
  t.mock.method(globalThis, "setTimeout", (fn, _ms, ...args) =>
    setImmediate(fn, ...args)
  )

  DefinitionFile.configure(options)

  const lines = (mock) =>
    mock.mock.calls.map((call) => call.arguments.join(" "))

  return scraper.scrape(options).then(() => {
    const output = { log: lines(log), error: lines(error) }
    t.mock.restoreAll()
    return output
  })
}

const read = (...segments) => fs.readFileSync(path.join(...segments), "utf8")

const expected = (name) => read(FIXTURES, "expected", name)

module.exports = { definitions, expected, read, scrape, tmpdir }
