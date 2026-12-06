import Foundation

enum MobileText {
  static func grammar(_ fields: [String]) -> String {
    // The syntax constrains only the object structure. No case-specific answers or choices.
    func literal(_ value: String) -> String {
      String(decoding: try! JSONEncoder().encode(value), as: UTF8.self)
    }
    let pairs = fields.map { literal("\"\($0)\"") + #" ws ":" ws string"# }
    let root = #"root ::= "{" ws "# + pairs.joined(separator: #" ws "," ws "#) + #" ws "}""#
    return root + "\n" + #"""
      ws ::= [ \t\r\n]{0,8}
      string ::= "\"" ([^"\\\x00-\x1F] | "\\" (["\\/bfnrt] | "u" [0-9a-fA-F]{4}))* "\""
      """#
  }

  static func run(root: URL, modelID: String, directory: URL) async throws {
    let output = root.appending(path: "mobile/" + modelID)
    try FileManager.default.createDirectory(at: output, withIntermediateDirectories: true)
    let jobs = try JSONDecoder().decode(
      [TextCase].self, from: Data(contentsOf: root.appending(path: "text-requests.json")))
    guard ["e2b", "e4b"].contains(modelID),
      let model = DownloadableModel.suggestedModels.first(where: {
        $0.id == "gemma-4-\(modelID)-mobile-q2"
      })
    else { throw CocoaError(.featureUnsupported) }
    try TextBench.save(
      [
        "file": model.fileName, "bytes": model.size, "sha256": model.sha256,
        "os": ProcessInfo.processInfo.operatingSystemVersionString,
      ],
      to: output.appending(path: "model.json"))
    let runtime = ResidentLocalModel()
    try await TextBench.run(jobs, modelID: modelID, output: output) { job in
      let request =
        job.instructions + "\nReturn a JSON object with these string fields in order: "
        + job.fields.joined(separator: ", ") + ".\n\n" + job.prompt
      let answer = try await runtime.run(
        model, prompt: request, reservedTokens: job.limit, directory: directory,
        sampling: [.grammar(grammar(job.fields)), .greedy], errors: TextGenerationError.self
      ) { stream in
        var bytes: [UInt8] = []
        for _ in 0..<job.limit {
          guard let token = try stream.next() else { break }
          bytes.append(contentsOf: token)
          try stream.accept()
        }
        return String(decoding: bytes, as: UTF8.self)
      }
      return answer.output
    }
    await runtime.unload()
  }
}

@main
struct MobileTextCommand {
  static func main() async throws {
    guard CommandLine.arguments.count == 4 else { throw CocoaError(.fileReadInvalidFileName) }
    try await MobileText.run(
      root: URL(fileURLWithPath: CommandLine.arguments[1]),
      modelID: CommandLine.arguments[2],
      directory: URL(fileURLWithPath: CommandLine.arguments[3]))
  }
}
