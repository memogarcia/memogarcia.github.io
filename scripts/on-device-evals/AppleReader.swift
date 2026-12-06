import CoreGraphics
import Foundation
import FoundationModels
import ImageIO

struct Job: Decodable {
  let id, file, task, instructions, prompt, phase: String
  let choices: [String]
  let limit: Int
}

@main
struct Reader {
  static func write(_ object: [String: Any], to file: URL) throws {
    let data = try JSONSerialization.data(
      withJSONObject: object, options: [.prettyPrinted, .sortedKeys])
    try data.write(to: file, options: .atomic)
  }

  static func schema(for job: Job) throws -> GenerationSchema {
    typealias Schema = DynamicGenerationSchema
    if job.task == "layout" {
      return try GenerationSchema(
        root: Schema(
          name: "PrintedColumn",
          properties: [
            .init(
              name: "currentHeading",
              description: "The heading for this visit’s result, or ? if unclear.",
              schema: .init(name: "Heading", anyOf: job.choices))
          ]), dependencies: [])
    }
    let row = Schema(
      name: "Row",
      properties: ["name", "value", "unit", "range"].map {
        .init(name: $0, schema: .init(type: String.self))
      })
    return try GenerationSchema(
      root: Schema(
        name: "Report",
        properties: [
          .init(name: "kind", schema: .init(name: "Kind", anyOf: ["results", "other"])),
          .init(name: "date", schema: .init(type: String.self)),
          .init(name: "rows", schema: .init(arrayOf: row)),
        ]), dependencies: [])
  }

  static func main() async throws {
    let usage = NSError(
      domain: "BriefLab", code: 64,
      userInfo: [
        NSLocalizedDescriptionKey:
          "Usage: apple-reader RUN_DIRECTORY [--layout-budget | --dense-budget | --timing]"
      ])
    guard (2...3).contains(CommandLine.arguments.count) else { throw usage }
    let root = URL(fileURLWithPath: CommandLine.arguments[1], isDirectory: true)
    let profile = CommandLine.arguments.dropFirst(2).first
    let files: (model: String, jobs: String)
    switch profile {
    case "--layout-budget": files = ("budget-model.json", "layout-budget-requests.json")
    case "--dense-budget": files = ("dense-model.json", "dense-budget-requests.json")
    case "--timing": files = ("timing-model.json", "timing-requests.json")
    case nil: files = ("model.json", "requests.json")
    default: throw usage
    }
    let model = SystemLanguageModel.default
    let modelID =
      model.variant == .coreAdvanced3
      ? "afm-advanced" : model.variant == .core3 ? "afm-core" : "afm-other"
    let out = root.appendingPathComponent("raw/" + modelID, isDirectory: true)
    try FileManager.default.createDirectory(at: out, withIntermediateDirectories: true)
    try write(
      [
        "variant": model.variant.displayName, "isCore": model.variant == .core3,
        "isAdvanced": model.variant == .coreAdvanced3,
        "availability": String(describing: model.availability),
        "vision": model.capabilities.contains(.vision), "context": model.contextSize,
        "english": model.supportsLocale(Locale(identifier: "en")),
        "japanese": model.supportsLocale(Locale(identifier: "ja")),
      ],
      to: out.appendingPathComponent(files.model))
    guard model.isAvailable, model.capabilities.contains(.vision) else { return }
    let jobs = try JSONDecoder().decode(
      [Job].self, from: Data(contentsOf: root.appendingPathComponent(files.jobs)))
    for job in jobs {
      let url = out.appendingPathComponent("\(job.phase)_\(job.id)_\(job.task).json")
      if FileManager.default.fileExists(atPath: url.path) { continue }
      guard
        let src = CGImageSourceCreateWithURL(root.appendingPathComponent(job.file) as CFURL, nil),
        let image = CGImageSourceCreateImageAtIndex(src, 0, nil)
      else { throw CocoaError(.fileReadCorruptFile) }
      let expected = try schema(for: job)
      var record: [String: Any] = [
        "id": job.id, "task": job.task, "phase": job.phase, "model": modelID,
        "startUTC": ISO8601DateFormatter().string(from: Date()),
      ]
      let start = ProcessInfo.processInfo.systemUptime
      do {
        let session = LanguageModelSession(model: model, instructions: job.instructions)
        let reply = try await session.respond(
          schema: expected,
          options:
            GenerationOptions(samplingMode: .greedy, maximumResponseTokens: job.limit)
        ) {
          Attachment(image)
          job.prompt
        }
        record["content"] = reply.content.jsonString
      } catch {
        record["error"] = String(describing: error)
      }
      record["seconds"] = ProcessInfo.processInfo.systemUptime - start
      try write(record, to: url)
      print(
        job.phase, job.id, job.task, record["seconds"]!,
        record["error"] == nil ? "response" : "error")
    }
  }
}
