const assert = require("node:assert/strict")
const path = require("node:path")
const { describe, test } = require("node:test")

const { definitions, tmpdir } = require("./helper")
const DefinitionFile = require("../src/definition-file")

describe("basename", () => {
  const basename = (name, version) =>
    new DefinitionFile({ name, version }).basename

  test("node versions are bare version numbers", () => {
    assert.equal(basename("node", "v22.11.0"), "22.11.0")
    assert.equal(basename("node", "v22.0.0-rc.1"), "22.0.0-rc.1")
  })

  test("other implementations are prefixed by name", () => {
    assert.equal(basename("chakracore", "v10.13.0"), "chakracore-10.13.0")
    assert.equal(basename("graal+ce", "19.2.1"), "graal+ce-19.2.1")
  })
})

test("matches", () => {
  const file = new DefinitionFile({ name: "node", version: "v22.11.0" })

  assert.ok(file.matches(/^22\./))
  assert.ok(!file.matches(/^20\./))
})

test("existsIn", (t) => {
  const file = new DefinitionFile({ name: "node", version: "v22.11.0" })
  const empty = tmpdir(t)
  const existing = definitions(tmpdir(t), "22.11.0")

  assert.ok(!file.existsIn([empty]))
  assert.ok(file.existsIn([empty, existing]))
  assert.ok(!file.existsIn([path.join(empty, "missing")]))
})

describe("configure", () => {
  const file = new DefinitionFile({ name: "node", version: "v22.11.0" })

  test("writes to the first definition path", (t) => {
    const dirs = [tmpdir(t), tmpdir(t)]
    DefinitionFile.configure({ definitionPaths: dirs })

    assert.equal(file.filename(), path.join(dirs[0], "22.11.0"))
  })

  test("filters existing definitions unless overwriting", (t) => {
    const dirs = [tmpdir(t), definitions(tmpdir(t), "22.11.0")]

    DefinitionFile.configure({ definitionPaths: dirs })
    assert.ok(!DefinitionFile.toWrite(file))

    DefinitionFile.configure({ definitionPaths: dirs, overwrite: true })
    assert.ok(DefinitionFile.toWrite(file))
  })

  test("filters by pattern, if given", (t) => {
    const definitionPaths = [tmpdir(t)]

    DefinitionFile.configure({ definitionPaths })
    assert.ok(DefinitionFile.matching(file))

    DefinitionFile.configure({ definitionPaths, pattern: /^20\./ })
    assert.ok(!DefinitionFile.matching(file))
  })
})
