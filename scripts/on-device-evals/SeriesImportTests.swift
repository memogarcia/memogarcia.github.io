import Foundation
import FoundationModels
import MagneticIntelligence
import XCTest

@testable import Brief

// Add only to the unit test target of a scratch copy of Brief. The image path list
// and challenge batches are model-visible inputs. Neither contains target answers.
final class SeriesImportTests: XCTestCase {
  private struct Page: Decodable {
    let id, phase, task, file: String
  }
  private struct Batch: Decodable {
    let id: String
    let lines: [String]
  }
  private struct Votes: Codable {
    let lines: [String]
    let keep: [Bool]?
    let error: String?
  }
  private struct Record: Encodable {
    let id, model, content: String
    let review: Votes?
  }

  private let result = URL.documentsDirectory.appending(path: "Series")
  private func setting(_ key: String) throws -> String {
    try XCTUnwrap(ProcessInfo.processInfo.environment[key], key)
  }
  private func input() throws -> URL {
    URL(fileURLWithPath: try setting("BRIEF_SERIES_ROOT"), isDirectory: true)
  }
  private func read<T: Decodable>(_ type: T.Type, at url: URL) throws -> T {
    try JSONDecoder().decode(type, from: Data(contentsOf: url))
  }
  private func save<T: Encodable>(_ value: T, at url: URL) throws {
    try FileManager.default.createDirectory(
      at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
    let encoder = JSONEncoder()
    encoder.outputFormatting = [.prettyPrinted, .sortedKeys]
    try encoder.encode(value).write(to: url, options: .atomic)
  }
  private func pages() throws -> [Page] {
    try read([Page].self, at: input().appending(path: "requests.json"))
      .filter { $0.phase == "primary" && $0.task == "transcribe" }
  }
  private func record(_ draft: ImportDraft, page: Page, engine: String, review: Votes? = nil) throws
  {
    let formatter = DateFormatter()
    formatter.locale = Locale(identifier: "en_US_POSIX")
    formatter.calendar = Calendar(identifier: .gregorian)
    formatter.dateFormat = "yyyy-MM-dd"
    let rows = draft.results.map {
      ["name": $0.name, "value": $0.value, "unit": $0.unit, "range": $0.referenceRange ?? ""]
    }
    let report: [String: Any] = [
      "kind": rows.isEmpty ? "other" : "results",
      "date": draft.reportDate.map(formatter.string) ?? "", "rows": rows,
    ]
    let content = try JSONSerialization.data(withJSONObject: report, options: [.sortedKeys])
    try save(
      Record(
        id: page.id, model: engine, content: String(decoding: content, as: UTF8.self),
        review: review),
      at: result.appending(path: "\(engine)/primary_\(page.id)_transcribe.json"))
  }

  func testAppleShortTasks() async throws {
    guard #available(iOS 27, *) else { throw XCTSkip("This comparison requires iOS 27") }
    let system = SystemLanguageModel.default
    XCTAssertTrue(system.isAvailable)
    let output = result.appending(path: "apple-text")
    let jobs = try read([TextCase].self, at: input().appending(path: "text-requests.json"))
    XCTAssertEqual(jobs.count, 25)
    try save(
      [
        "variant": system.variant.displayName,
        "availability": String(describing: system.availability),
        "host": "Brief XCTest", "os": ProcessInfo.processInfo.operatingSystemVersionString,
      ],
      at: output.appending(path: "model.json"))
    try await TextBench.run(jobs, modelID: "apple", output: output) { job in
      try await TextBench.apple(job, model: system)
    }
  }

  func testFrozenPagesWithRules() async throws {
    let cases = try pages()
    XCTAssertEqual(cases.count, 18)
    for page in cases {
      let data = try Data(contentsOf: input().appending(path: page.file))
      let source = ImportDraft(kind: .image, originalData: data, extractedText: "")
      let draft = try await ResultImportReader.read(review: { _ in nil }, source)
      try save(draft, at: result.appending(path: "drafts/\(page.id).json"))
      try record(draft, page: page, engine: "rules")
    }
  }

  func testFrozenDraftsWithReviewer() async throws {
    guard #available(iOS 27, *) else { throw XCTSkip("This comparison requires iOS 27") }
    let engine = try setting("BRIEF_SERIES_ENGINE")
    let system = SystemLanguageModel.default
    let model = (engine == "e2b" ? IntelligenceEngine.gemmaSmall : IntelligenceEngine.gemmaLarge)
      .model
    guard ["apple", "e2b", "e4b"].contains(engine) else { return XCTFail("Unknown engine") }
    var folder = URL.documentsDirectory
    if engine != "apple" {
      folder = URL(fileURLWithPath: try setting("BRIEF_GEMMA_MODELS"), isDirectory: true)
      XCTAssertTrue(OnDeviceIntelligence.ready(try XCTUnwrap(model), directory: folder))
    }
    let output = result.appending(path: engine)
    let initialVariant = system.variant.displayName
    let availability = String(describing: system.availability)
    let identity = engine == "apple" ? system.variant.displayName : try XCTUnwrap(model).fileName
    try save(
      [
        "model": identity, "systemAvailability": availability,
        "os": ProcessInfo.processInfo.operatingSystemVersionString,
      ], at: output.appending(path: "model.json"))

    func classify(_ lines: [String]) async -> Votes {
      if lines.isEmpty { return Votes(lines: lines, keep: [], error: nil) }
      do {
        let found: [Bool]?
        if engine == "apple" {
          found = try await RowReview.apple(lines)
        } else {
          found = try await RowReview.gemma(lines, model: try XCTUnwrap(model), directory: folder)
        }
        return Votes(
          lines: lines, keep: found, error: found == nil ? "Reviewer returned no decisions" : nil)
      } catch { return Votes(lines: lines, keep: nil, error: String(describing: error)) }
    }

    for page in try pages() {
      var draft = try read(ImportDraft.self, at: result.appending(path: "drafts/\(page.id).json"))
      let candidates = draft.results.filter(RowReview.needsReview).prefix(RowReview.limit).map(
        RowReview.line)
      let votes = await classify(candidates)
      try await RowReview.clean(&draft) { lines in
        XCTAssertEqual(lines, candidates)
        return votes.keep
      }
      try record(draft, page: page, engine: engine, review: votes)
    }
    for batch in try read([Batch].self, at: input().appending(path: "row-requests.json")) {
      try await save(classify(batch.lines), at: output.appending(path: "review_\(batch.id).json"))
    }
    await OnDeviceIntelligence.runtime.unload()
    if engine == "apple" {
      try save(
        [
          "model": system.variant.displayName, "initialVariant": initialVariant,
          "variantAfterAvailability": identity, "systemAvailability": availability,
          "os": ProcessInfo.processInfo.operatingSystemVersionString,
        ],
        at: output.appending(path: "model.json"))
    }
  }
}
