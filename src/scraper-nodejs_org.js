const fetch = require("./fetch")
const IterableRegExp = require("./iterable-regexp")
const NodeDefinition = require("./definition-node")
const Scraper = require("./scraper")

module.exports = class NodejsOrgScraper extends Scraper {
  constructor({
    name = "node",
    displayName,
    baseUri,
    secondaryBaseUri,
    listing = baseUri + "index.json"
  }) {
    super({ name, displayName, listing })
    this.baseUri = baseUri
    this.secondaryBaseUri = secondaryBaseUri
  }

  build({ version }) {
    return wait(Math.random() * 7)
      .then(() =>
        Promise.all([
          fetch(this.baseUri + version + "/SHASUMS256.txt"),
          this.secondaryShasums(version)
        ])
      )
      .then(
        ([shasumData, secondaryShasumData]) =>
          new NodeDefinition({
            baseUri: this.baseUri,
            version,
            ...sourcePackageFrom(shasumData),
            binaries: [
              ...binaryPackagesFrom(shasumData),
              ...binaryPackagesFrom(secondaryShasumData)
                .filter(isMusl)
                .map((bin) => ({ ...bin, baseUri: this.secondaryBaseUri }))
            ]
          })
      )
  }

  // the secondary source may not build every version; a 404 means no binaries
  secondaryShasums(version) {
    if (!this.secondaryBaseUri) return Promise.resolve("")

    return fetch(this.secondaryBaseUri + version + "/SHASUMS256.txt").catch(
      (err) => {
        if (err.statusCode === 404) return ""
        throw err
      }
    )
  }
}

// node-build selects *-musl binaries on musl systems. Other secondary
// builds (x86, armv6l, glibc-217, etc) aren't included.
function isMusl({ os, arch }) {
  return `${os}-${arch}`.endsWith("-musl")
}

function wait(time) {
  return new Promise((resolve) => setTimeout(resolve, time * 1000))
}

function sourcePackageFrom(shasumData) {
  const regex =
    /^(\w{64}) {2}(?:\.\/)?(node-v\d+\.\d+\.\d+(?:(?:-alpha\.\d+\.\d+\.\d+)|(?:-rc\.\d+)|(?:-nightly\d{8}[0-9a-f]{10}))?)\.tar\.gz$/im
  const [, shasum, packageName] = regex.exec(shasumData) || []

  return { packageName, shasum }
}

function binaryPackagesFrom(shasumData) {
  return new IterableRegExp(
    /^(\w{64}) {2}(?:\.\/)?((?:node-(v\d+\.\d+\.\d+(?:(?:-alpha\.\d+\.\d+\.\d+)|(?:-rc\.\d+)|(?:-nightly\d{8}[0-9a-f]{10}))?))-([^.]{1,10})-([^.]+))\.tar\.gz$/gim
  )
    .allMatches(shasumData)
    .map(([, shasum, packageName, version, os, arch]) => ({
      shasum,
      packageName,
      version,
      os,
      arch
    }))
}
