const https = require("https")
const { URL } = require("url")

// GitHub's API allows far more requests when authenticated
const authorization = (url) => {
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN
  return url.hostname === "api.github.com" && token
    ? { Authorization: `Bearer ${token}` }
    : {}
}

const urlToOpts = (url) => ({
  headers: {
    "User-Agent": "nodenv/node-build-update-defs",
    ...authorization(url)
  },
  host: url.hostname,
  path: url.pathname + url.search
})

module.exports = (uri) =>
  new Promise((resolve, reject) =>
    https
      .get(urlToOpts(new URL(uri)), (res) => {
        if (res.statusCode !== 200) return reject(res)

        const responseData = []

        res
          .on("error", reject)
          .on("data", (data) => responseData.push(data))
          .on("end", () => resolve(responseData.join("")))
      })
      .on("error", reject)
  )

const crypto = require("crypto")

module.exports.digest = (uri, { headers = {} } = {}, algorithm = "sha256") => {
  if (!uri) return Promise.resolve("")

  const opts = urlToOpts(new URL(uri))

  // explicit headers take precedence
  opts.headers = { ...opts.headers, ...headers }

  return new Promise((resolve, reject) =>
    https.get(opts, (res) => {
      if (res.statusCode % 300 < 100) {
        return resolve(
          // only the explicit headers follow a redirect; urlToOpts adds
          // the rest (including any authorization) for the new host
          module.exports.digest(res.headers.location, { headers }, algorithm)
        )
      } else if (res.statusCode !== 200) {
        return reject(res)
      }

      const hash = crypto.createHash(algorithm)

      res
        .on("error", reject)
        .on("data", (d) => hash.update(d))
        .on("end", () => resolve(hash.digest("hex")))
    })
  )
}
