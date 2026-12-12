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
    @Published private(set) var message: String?
    @Published private(set) var saveError: String?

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
        refresh()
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

    private func removeSavedList() throws {
        let url = try selectionFile()
        if manager.fileExists(atPath: url.path) { try manager.removeItem(at: url) }
    }

    func refresh() {
        // A queued publisher event can predate a foreground check or authorization
        // response. Always reconcile against the center's current value.
        let next = center.authorizationStatus
        if status != next {
            status = next
            if next == .approved { message = nil }
        }
        // The initial value at cold launch can be .notDetermined. It is not evidence
        // of revocation and must never clear an existing named store on that basis.
        if next == .denied || (next == .notDetermined && observedApproval) {
            if !processedRevocation {
                processedRevocation = true
                store.shield.applications = nil
                selection = FamilyActivitySelection()
                needsFreshSelection = true
                saveError = nil
                do {
                    try removeSavedList()
                    message = "Screen Time access is off. Allow access and choose fresh apps to start again."
                } catch {
                    message = "Screen Time access is off. The saved selection could not be erased. Check access and choose fresh apps before using it again."
                }
            }
            observedApproval = false
            // Keep the recovery action visible if the system still has entries.
            readShield()
            return
        }
        if next == .approved {
            observedApproval = true
            processedRevocation = false
        }
        if readShield() { message = nil }
    }

    @discardableResult
    private func readShield() -> Bool {
        // Read the actual named store, even after a write. Never restore a cached
        // on/off flag over a reveal or clear an active shield after a list edit.
        let currentShield = store.shield.applications ?? []
        guard shielded != currentShield else { return false }
        shielded = currentShield
        return true
    }

    func requestAccess() async {
        guard !requesting else { return }
        requesting = true
        defer { requesting = false }
        do {
            try await center.requestAuthorization(for: .individual)
            refresh()
        } catch {
            refresh()
            if status != .approved && !processedRevocation {
                message = "Access was not granted. Try again or check BeforeCredits in Screen Time settings."
            }
        }
    }

    func problem(with proposed: FamilyActivitySelection) -> String? {
        if !proposed.categoryTokens.isEmpty || !proposed.webDomainTokens.isEmpty {
            return "Expand a category and pick individual apps. Remove selected categories and websites."
        }
        if proposed.applicationTokens.isEmpty {
            return "Choose at least one app to save this list."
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

    func beginEditing() {
        refresh()
        saveError = nil
    }

    func save(_ proposed: FamilyActivitySelection) -> Bool {
        refresh()
        guard status == .approved else { return false }
        if let error = problem(with: proposed) { saveError = error; return false }
        do {
            let data = try JSONEncoder().encode(proposed)
            try data.write(to: selectionFile(), options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
            selection = proposed
            needsFreshSelection = false
            saveError = nil
            message = nil
            return true
        } catch {
            saveError = "Your list could not be saved. Free some device storage and try again."
            return false
        }
    }

    func forgetList() {
        refresh()
        guard status == .approved else { return }
        do {
            try removeSavedList()
            selection = FamilyActivitySelection()
            needsFreshSelection = false
            message = shielded.isEmpty ? "Saved list removed." : "Saved list removed. Your current shield stays on until you reveal the apps."
        } catch {
            message = "The saved list could not be removed. Try again."
        }
    }

    func arm() {
        refresh()
        guard status == .approved, shielded.isEmpty, !needsFreshSelection else { return }
        if let error = problem(with: selection) { message = error; return }
        store.shield.applications = selection.applicationTokens
        readShield()
        message = shielded == selection.applicationTokens ? nil : "The system has not confirmed the shield. Check Screen Time access before opening a feed."
    }

    func reveal() {
        // This recovery action is always available while the named store has entries.
        store.shield.applications = nil
        readShield()
        message = shielded.isEmpty ? "This shield is off." : "The store still reports a shield. Try again or revoke BeforeCredits in Screen Time settings."
    }
}
