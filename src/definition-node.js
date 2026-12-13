const Definition = require("./definition")

class Binary {
  constructor(props) {
    Object.assign(this, props)
  }

  get url() {
    return `${this.baseUri}${this.version}/${this.packageName}.tar.gz`
  }

  get downloadUri() {
    return `${this.url}#${this.shasum}`
  }

  get platform() {
    return `${this.os}-${this.arch}`
  }
}

module.exports = class NodeDefinition extends Definition {
  // binaries come from the definition's baseUri unless they say otherwise
  static Binary(definition) {
    return (bin) => new Binary({ baseUri: definition.baseUri, ...bin })
  }

  // node-build recognizes node packages by their "node-" prefix
  get installName() {
    return this.packageName || `node-${this.version}`
  }

  get url() {
    return (
      this.packageName &&
      `${this.baseUri}${this.version}/${this.packageName}.tar.gz`
    )
  }
}
