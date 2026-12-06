import Foundation
import FoundationModels

struct TextCase: Decodable {
  let id, task, phase, instructions, prompt: String
  let fields: [String]
  let limit: Int
}

enum TextBench {
  static func save(_ object: [String: Any], to url: URL) throws {
    let data = try JSONSerialization.data(
      withJSONObject: object, options: [.sortedKeys, .prettyPrinted])
    try data.write(to: url, options: .atomic)
  }

  @available(iOS 27, macOS 27, *)
  static func apple(_ job: TextCase, model: SystemLanguageModel) async throws -> String {
    let schema = try GenerationSchema(
      root: DynamicGenerationSchema(
        name: "Answer",
        properties: job.fields.map { .init(name: $0, schema: .init(type: String.self)) }),
      dependencies: [])
    let session = LanguageModelSession(model: model, instructions: job.instructions)
    return try await session.respond(
      to: job.prompt, schema: schema,
      options: GenerationOptions(samplingMode: .greedy, maximumResponseTokens: job.limit)
    ).content.jsonString
  }

  static func run(
    _ jobs: [TextCase], modelID: String, output: URL,
    answer: (TextCase) async throws -> String
  ) async throws {
    try FileManager.default.createDirectory(at: output, withIntermediateDirectories: true)
    for job in jobs {
      let path = output.appendingPathComponent("\(job.phase)_\(job.id)_\(job.task).json")
      if FileManager.default.fileExists(atPath: path.path) { continue }
      var record: [String: Any] = [
        "id": job.id, "task": job.task, "phase": job.phase, "model": modelID,
        "startUTC": ISO8601DateFormatter().string(from: Date()),
      ]
      let start = ProcessInfo.processInfo.systemUptime
      do { record["content"] = try await answer(job) } catch {
        record["error"] = String(describing: error)
      }
      record["seconds"] = ProcessInfo.processInfo.systemUptime - start
      try save(record, to: path)
    }
  }
}

#if os(macOS)
  @main
  struct AppleTextReader {
    static func main() async throws {
      let root = URL(fileURLWithPath: CommandLine.arguments[1], isDirectory: true)
      let jobs = try JSONDecoder().decode(
        [TextCase].self, from: Data(contentsOf: root.appendingPathComponent("text-requests.json")))
      let model = SystemLanguageModel.default
      guard model.isAvailable else { throw CocoaError(.featureUnsupported) }
      let modelID =
        model.variant == .coreAdvanced3
        ? "afm-advanced" : model.variant == .core3 ? "afm-core" : "afm-other"
      let out = root.appendingPathComponent("raw/" + modelID)
      try FileManager.default.createDirectory(at: out, withIntermediateDirectories: true)
      try TextBench.save(
        ["variant": model.variant.displayName, "context": model.contextSize],
        to: out.appendingPathComponent("text-model.json"))
      try await TextBench.run(jobs, modelID: modelID, output: out) { job in
        try await TextBench.apple(job, model: model)
      }
    }
  }
#endif
