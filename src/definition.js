module.exports = class Definition {
  constructor(props) {
    Object.assign(this, props)

    if (this.noSource && !this.binaries?.length) {
      throw Error("no source or binaries")
    }

    this.binaries = (this.binaries || [])
      .map(this.constructor.Binary(this))
      .filter((b) => b)
  }

  get noSource() {
    return !(this.packageName && this.url)
  }

  get preamble() {
    return this.noSource
      ? 'echo "This package only contains compiled binaries."\n' +
          'echo "If no binary matches your platform, source compilation will not be attempted."\n'
      : ""
  }

  // Without a source package, the url is left empty: if no binary matches,
  // node-build fails with "missing package url" instead of fetching nothing.
  get install() {
    return `install_package "${this.installName}" "${
      this.noSource ? "" : this.downloadUri
    }"`
  }

  get installName() {
    return this.packageName || this.version
  }

  get postamble() {
    return ""
  }

  get downloadUri() {
    return `${this.url || ""}#${this.shasum || ""}`
  }

  get binarySet() {
    return (
      this.binaries
        .map((b) => `binary ${b.platform} "${b.downloadUri}"`)
        .join("\n") + (this.binaries.length ? "\n" : "")
    )
  }

  toString() {
    return (
      []
        .concat(this.preamble, this.binarySet, this.install, this.postamble)
        .filter((i) => i)
        .join("\n") + "\n"
    )
  }
}
