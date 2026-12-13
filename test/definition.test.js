const assert = require("node:assert/strict")
const { describe, test } = require("node:test")

const GraalDefinition = require("../src/definition-graal")
const NodeDefinition = require("../src/definition-node")

describe("NodeDefinition", () => {
  const baseUri = "https://nodejs.org/dist/"
  const binary = (os, arch) => ({
    shasum: `${os}${arch}sha`,
    packageName: `node-v1.2.3-${os}-${arch}`,
    version: "v1.2.3",
    os,
    arch
  })

  test("source and binaries", () => {
    const definition = new NodeDefinition({
      baseUri,
      version: "v1.2.3",
      packageName: "node-v1.2.3",
      shasum: "srcsha",
      binaries: [binary("darwin", "arm64"), binary("linux", "x64")]
    })

    assert.equal(
      definition.toString(),
      `binary darwin-arm64 "https://nodejs.org/dist/v1.2.3/node-v1.2.3-darwin-arm64.tar.gz#darwinarm64sha"
binary linux-x64 "https://nodejs.org/dist/v1.2.3/node-v1.2.3-linux-x64.tar.gz#linuxx64sha"

install_package "node-v1.2.3" "https://nodejs.org/dist/v1.2.3/node-v1.2.3.tar.gz#srcsha"
`
    )
  })

  test("binaries from another baseUri", () => {
    const definition = new NodeDefinition({
      baseUri,
      version: "v1.2.3",
      packageName: "node-v1.2.3",
      shasum: "srcsha",
      binaries: [
        binary("linux", "x64"),
        {
          ...binary("linux", "arm64-musl"),
          baseUri: "https://unofficial-builds.nodejs.org/download/release/"
        }
      ]
    })

    assert.deepEqual(
      definition.binaries.map((b) => b.downloadUri),
      [
        "https://nodejs.org/dist/v1.2.3/node-v1.2.3-linux-x64.tar.gz#linuxx64sha",
        "https://unofficial-builds.nodejs.org/download/release/v1.2.3/node-v1.2.3-linux-arm64-musl.tar.gz#linuxarm64-muslsha"
      ]
    )
  })

  test("source only", () => {
    const definition = new NodeDefinition({
      baseUri,
      version: "v1.2.3",
      packageName: "node-v1.2.3",
      shasum: "srcsha"
    })

    assert.equal(
      definition.toString(),
      'install_package "node-v1.2.3" "https://nodejs.org/dist/v1.2.3/node-v1.2.3.tar.gz#srcsha"\n'
    )
  })

  test("binaries only", () => {
    const definition = new NodeDefinition({
      baseUri,
      version: "v1.2.3",
      binaries: [binary("linux", "x64")]
    })

    assert.equal(
      definition.toString(),
      `echo "This package only contains compiled binaries."
echo "If no binary matches your platform, source compilation will not be attempted."

binary linux-x64 "https://nodejs.org/dist/v1.2.3/node-v1.2.3-linux-x64.tar.gz#linuxx64sha"

install_package "v1.2.3" "#"
`
    )
  })

  test("neither source nor binaries", () => {
    assert.throws(
      () => new NodeDefinition({ baseUri, version: "v1.2.3" }),
      /no source or binaries/
    )
  })
})

describe("GraalDefinition", () => {
  const url = (platform) =>
    `https://github.com/oracle/graal/releases/download/vm-1.0/graalvm-ce-${platform}-amd64-1.0.tar.gz`

  test("tarball binaries by platform", () => {
    const definition = new GraalDefinition({
      name: "graal+ce",
      version: "1.0",
      binaries: [
        { url: url("linux"), sha: "a" },
        { url: url("macos"), sha: "b" },
        { url: url("darwin"), sha: "c" },
        { url: url("windows").replace(".tar.gz", ".zip"), sha: "d" }
      ]
    })

    assert.deepEqual(
      definition.binaries.map((b) => b.platform),
      ["linux-x64", "darwin-x64", "darwin-x64"]
    )
    assert.match(definition.toString(), /^binary linux-x64 ".*#a"$/m)
    assert.match(
      definition.toString(),
      /^install_package "graal\+ce-1\.0" "#" graal$/m
    )
  })
})
