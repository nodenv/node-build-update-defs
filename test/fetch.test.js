const assert = require("node:assert/strict")
const { EventEmitter } = require("node:events")
const https = require("node:https")
const { beforeEach, describe, test } = require("node:test")

const fetch = require("../src/fetch")

// Fake https.get: responds from `routes` ({ "host/path": response }) and
// records the options of each request.
function stubHttps(t, routes) {
  const requests = []

  t.mock.method(https, "get", (opts, callback) => {
    requests.push(opts)
    const {
      statusCode = 200,
      headers = {},
      body = "body"
    } = routes[opts.host + opts.path]
    const res = Object.assign(new EventEmitter(), { statusCode, headers })
    process.nextTick(() => {
      callback(res)
      res.emit("data", body)
      res.emit("end")
    })
    return new EventEmitter()
  })

  return requests
}

// Set env vars for a single test.
function env(t, vars) {
  const saved = { ...process.env }
  t.after(() => {
    process.env = saved
  })
  Object.assign(process.env, vars)
}

const API = "https://api.github.com/repos/oracle/graal/releases"

beforeEach(() => {
  delete process.env.GITHUB_TOKEN
  delete process.env.GH_TOKEN
})

describe("authorization", () => {
  test("not sent without a token", async (t) => {
    const requests = stubHttps(t, {
      "api.github.com/repos/oracle/graal/releases": {}
    })

    await fetch(API)

    assert.equal(requests[0].headers.Authorization, undefined)
  })

  test("GITHUB_TOKEN is sent to the GitHub API", async (t) => {
    env(t, { GITHUB_TOKEN: "secret" })
    const requests = stubHttps(t, {
      "api.github.com/repos/oracle/graal/releases": {}
    })

    await fetch(API)

    assert.equal(requests[0].headers.Authorization, "Bearer secret")
  })

  test("GH_TOKEN is a fallback", async (t) => {
    env(t, { GH_TOKEN: "fallback" })
    const requests = stubHttps(t, {
      "api.github.com/repos/oracle/graal/releases": {}
    })

    await fetch(API)

    assert.equal(requests[0].headers.Authorization, "Bearer fallback")
  })

  test("not sent to other hosts", async (t) => {
    env(t, { GITHUB_TOKEN: "secret" })
    const requests = stubHttps(t, { "nodejs.org/dist/index.json": {} })

    await fetch("https://nodejs.org/dist/index.json")

    assert.equal(requests[0].headers.Authorization, undefined)
  })

  test("not forwarded when a digest redirects", async (t) => {
    env(t, { GITHUB_TOKEN: "secret" })
    const requests = stubHttps(t, {
      "api.github.com/assets/1": {
        statusCode: 302,
        headers: { location: "https://objects.example.com/asset?sig=1" }
      },
      "objects.example.com/asset?sig=1": { body: "hello" }
    })

    const sha = await fetch.digest("https://api.github.com/assets/1", {
      headers: { Accept: "application/octet-stream" }
    })

    assert.equal(
      sha,
      "2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824"
    )
    assert.equal(requests[0].headers.Authorization, "Bearer secret")
    assert.equal(requests[1].host, "objects.example.com")
    assert.equal(requests[1].headers.Authorization, undefined)
    // explicit headers do follow the redirect
    assert.equal(requests[1].headers.Accept, "application/octet-stream")
  })
})
