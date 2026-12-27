import Foundation
import Network

/// Finds TuneHub devices advertising on the local network (Bonjour, `_tunehub._tcp`) and reports each with its TXT
/// record (`emit`), and whether iOS lets it look (Local Network access). Everything it holds is touched only on its
/// serial queue.
final class ServiceBrowser {
  // kDNSServiceErr_PolicyDenied: Local Network access is off for the app
  private static let policyDenied: DNSServiceErrorType = -65570
  private static let restartDelay: DispatchTimeInterval = .seconds(2)
  private let queue = DispatchQueue(label: "tunehub.listen-together.browser")
  private let emit: ListenTogetherEmit
  private var browser: NWBrowser?
  private var wanted = false

  init(emit: @escaping ListenTogetherEmit) {
    self.emit = emit
  }

  func start() {
    queue.async {
      self.wanted = true
      self.open()
    }
  }

  func stop() {
    queue.async {
      self.wanted = false
      self.browser?.cancel()
      self.browser = nil
    }
  }

  private func open() {
    guard wanted, browser == nil else {
      return
    }
    let created = NWBrowser(
      for: .bonjourWithTXTRecord(type: SessionServer.serviceType, domain: nil),
      using: SessionParameters.tcp()
    )
    created.browseResultsChangedHandler = { [weak self, weak created] _, changes in
      guard let self, browser === created else {
        return
      }
      report(changes)
    }
    created.stateUpdateHandler = { [weak self, weak created] state in
      guard let self, browser === created else {
        return
      }
      handle(state)
    }
    browser = created
    created.start(queue: queue)
  }

  private func handle(_ state: NWBrowser.State) {
    switch state {
    case .ready:
      emit(ListenTogetherEvent.localNetwork, ["denied": false])
    case let .waiting(.dns(code)) where code == Self.policyDenied:
      // It stays waiting, and turns ready once access is allowed in Settings
      emit(ListenTogetherEvent.localNetwork, ["denied": true])
    case .failed:
      restart()
    default:
      break
    }
  }

  // A browser fails when the network changes under it, so a new one takes over (after a moment, so a network that
  // keeps failing doesn't spin)
  private func restart() {
    browser?.cancel()
    browser = nil
    queue.asyncAfter(deadline: .now() + Self.restartDelay) { [weak self] in self?.open() }
  }

  private func report(_ changes: Set<NWBrowser.Result.Change>) {
    for change in changes {
      switch change {
      case let .added(result), let .changed(old: _, new: result, flags: _):
        found(result)
      case let .removed(result):
        if case let .service(name, _, _, _) = result.endpoint {
          emit(ListenTogetherEvent.serviceLost, ["id": name])
        }
      default:
        break
      }
    }
  }

  private func found(_ result: NWBrowser.Result) {
    guard case let .service(name, _, _, _) = result.endpoint else {
      return
    }
    var txt: [String: String] = [:]
    if case let .bonjour(record) = result.metadata {
      txt = record.dictionary
    }
    emit(ListenTogetherEvent.serviceFound, ["id": name, "txt": txt])
  }
}
