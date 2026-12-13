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
  static Binary(definition) {
    Binary.prototype.baseUri = definition.baseUri
    return (bin) => new Binary(bin)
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
