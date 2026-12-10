import FamilyControls
import Foundation
import ManagedSettings
import SwiftUI

@MainActor
final class ShieldModel: ObservableObject {
    // Apple's ShieldSettings.applications accepts up to 50 application tokens.
    static let maximumApps = 50

    @Published private(set) var selection = FamilyActivitySelection()
    @Published private(set) var shielded: Set<ApplicationToken> = []
    @Published private(set) var status = AuthorizationCenter.shared.authorizationStatus
    @Published private(set) var requesting = false
    @Published private(set) var needsFreshSelection = false
    @Published var message: String?

    private let store = ManagedSettingsStore(named: .init("BeforeCredits"))
    private let center = AuthorizationCenter.shared
    private let manager = FileManager.default
    private var observedApproval = false
    private var processedRevocation = false

    init() {
        do {
            let url = try selectionFile()
            if manager.fileExists(atPath: url.path) {
                selection = try JSONDecoder().decode(FamilyActivitySelection.self, from: Data(contentsOf: url))
            }
        } catch {
            message = "Your saved list could not be opened. You can choose the apps again."
        }
        syncAccess(center.authorizationStatus)
        if status != .approved && shielded.isEmpty && !selection.applicationTokens.isEmpty {
            // An off-device authorization change can invalidate an old token set while
            // this process is closed. With no active store to corroborate it, repick.
            needsFreshSelection = true
        }
    }

    private func selectionFile() throws -> URL {
        let support = try manager.url(for: .applicationSupportDirectory, in: .userDomainMask,
                                      appropriateFor: nil, create: true)
        var directory = support.appendingPathComponent("BeforeCredits", isDirectory: true)
        try manager.createDirectory(at: directory, withIntermediateDirectories: true)
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        try directory.setResourceValues(values)
        return directory.appendingPathComponent("app-selection.json")
    }

    func syncAccess(_ next: AuthorizationStatus) {
        if status != next { status = next }
        // The initial value at cold launch can be .notDetermined. It is not evidence
        // of revocation and must never clear an existing named store on that basis.
        if next == .denied || (next == .notDetermined && observedApproval) {
            if !processedRevocation {
                processedRevocation = true
                store.shield.applications = nil
                selection = FamilyActivitySelection()
                needsFreshSelection = true
                do {
                    let url = try selectionFile()
                    if manager.fileExists(atPath: url.path) { try manager.removeItem(at: url) }
                    message = "Screen Time access is off. Allow access and choose fresh apps to start again."
                } catch {
                    message = "Screen Time access is off. The saved selection could not be erased. Check access and choose fresh apps before using it again."
                }
            }
            observedApproval = false
            if !shielded.isEmpty { shielded = [] }
            return
        }
        if next == .approved {
            observedApproval = true
            processedRevocation = false
        }
        // iOS persists the named store. Reading it on launch or foreground is sufficient.
        // Writing a cached on/off flag here could override an explicit reveal.
        let currentShield = store.shield.applications ?? []
        if shielded != currentShield { shielded = currentShield }
    }

    func requestAccess() async {
        guard !requesting else { return }
        requesting = true
        defer { requesting = false }
        do {
            try await center.requestAuthorization(for: .individual)
            syncAccess(center.authorizationStatus)
            if status == .approved { message = nil }
        } catch {
            syncAccess(center.authorizationStatus)
            message = "Access was not granted. You can try again or check BeforeCredits in Screen Time settings."
        }
    }

    func problem(with proposed: FamilyActivitySelection) -> String? {
        if !proposed.categoryTokens.isEmpty || !proposed.webDomainTokens.isEmpty {
            return "Expand a category and pick individual apps. Remove selected categories and websites."
        }
        if proposed.applicationTokens.count > Self.maximumApps {
            return "Choose up to \(Self.maximumApps) individual apps."
        }
        if let identifier = Bundle.main.bundleIdentifier,
           let ownToken = Application(bundleIdentifier: identifier).token,
           proposed.applicationTokens.contains(ownToken) {
            return "Leave BeforeCredits available so you can reveal your apps."
        }
        return nil
    }

    func save(_ proposed: FamilyActivitySelection) -> Bool {
        syncAccess(center.authorizationStatus)
        guard status == .approved else { return false }
        if let error = problem(with: proposed) { message = error; return false }
        do {
            let data = try JSONEncoder().encode(proposed)
            try data.write(to: selectionFile(), options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
            selection = proposed
            needsFreshSelection = false
            message = shielded.isEmpty ? nil : "List saved. Your current shield stays on until you reveal the apps."
            return true
        } catch {
            message = "Your list could not be saved. Free some device storage and try again."
            return false
        }
    }

    func arm() {
        syncAccess(center.authorizationStatus)
        guard status == .approved, shielded.isEmpty, !needsFreshSelection else { return }
        if let error = problem(with: selection) { message = error; return }
        guard !selection.applicationTokens.isEmpty else { message = "Choose at least one app first."; return }
        store.shield.applications = selection.applicationTokens
        shielded = store.shield.applications ?? []
        message = shielded == selection.applicationTokens ? nil : "The system has not confirmed the shield. Check Screen Time access before opening a feed."
    }

    func reveal() {
        // This recovery action is always available while the named store has entries.
        store.shield.applications = nil
        shielded = store.shield.applications ?? []
        message = shielded.isEmpty ? "This shield is off. Tap Turn shield on when you are ready." : "The store still reports a shield. Try again or revoke BeforeCredits in Screen Time settings."
    }
}
