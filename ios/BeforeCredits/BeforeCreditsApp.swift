import Combine
import FamilyControls
import SwiftUI

@main
@MainActor
struct BeforeCreditsApp: App {
    @StateObject private var model = ShieldModel()

    var body: some Scene {
        WindowGroup { ShieldHome(model: model) }
    }
}

@MainActor
private struct ShieldHome: View {
    @ObservedObject var model: ShieldModel
    @Environment(\.scenePhase) private var scenePhase
    @State private var editing = false
    @State private var confirmReveal = false
    @State private var confirmForget = false
    @State private var draft = FamilyActivitySelection()

    private let ink = Color(red: 0.08, green: 0.10, blue: 0.08)
    private let lime = Color(red: 0.80, green: 0.93, blue: 0.48)
    private let paper = Color(red: 0.94, green: 0.92, blue: 0.84)
    private var active: Bool { !model.shielded.isEmpty }
    private var selectedCount: Int { model.selection.applicationTokens.count }
    private var allowed: Bool { model.status == .approved }
    private func countText(_ count: Int) -> String { "\(count) \(count == 1 ? "app" : "apps")" }

    private var listSummary: String {
        if model.needsFreshSelection { return "Choose apps again to refresh your Screen Time selection." }
        if selectedCount == 0 {
            return active ? "No apps saved for the next shield. Your current shield stays on." : "Choose at least one app before turning on the shield."
        }
        if active && model.shielded == model.selection.applicationTokens {
            return "Your saved list matches the current shield."
        }
        if active { return "Your next shield will cover a different list of \(countText(selectedCount)). The current shield is unchanged." }
        return "\(countText(selectedCount)) ready to shield."
    }

    private var shieldTitle: String {
        if active && !allowed { return "Check Screen Time" }
        return active ? "Shield on" : "Shield off"
    }

    private var shieldSummary: String {
        if active && !allowed { return "A shield is still listed for \(countText(model.shielded.count)). Check access before relying on it." }
        if active { return "Screen Time has a shield set for \(countText(model.shielded.count))." }
        return "The shield covers entire apps, including their feeds and messages."
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 22) {
                    HStack(spacing: 8) {
                        Image(systemName: "film").foregroundStyle(lime).accessibilityHidden(true)
                        Text("BeforeCredits").font(.headline)
                    }
                    VStack(alignment: .leading, spacing: 10) {
                        Label("App shield", systemImage: active ? "shield.fill" : "shield")
                            .font(.subheadline.weight(.semibold))
                        Text(shieldTitle)
                            .font(.system(.largeTitle, design: .serif).bold())
                            .accessibilityAddTraits(.isHeader)
                        Text(shieldSummary)
                    }
                    .padding(22)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(paper, in: RoundedRectangle(cornerRadius: 16))
                    .foregroundStyle(ink)

                    if !allowed {
                        VStack(alignment: .leading, spacing: 8) {
                            Text("Screen Time access").font(.headline).accessibilityAddTraits(.isHeader)
                            Text(model.status == .denied ? "Access is off. Check BeforeCredits in Settings → Screen Time → Apps with Screen Time Access." : "Allow BeforeCredits to set a shield on the apps you choose.").font(.subheadline)
                            Button(model.requesting ? "Requesting access…" : "Allow Screen Time access") {
                                Task { await model.requestAccess() }
                            }
                            .buttonStyle(.borderedProminent)
                            .disabled(model.requesting)
                            .tint(lime).foregroundStyle(ink)
                        }
                    }

                    if allowed {
                        VStack(alignment: .leading, spacing: 8) {
                            Text("Your app list").font(.headline).accessibilityAddTraits(.isHeader)
                            Text(listSummary).font(.subheadline)
                            Button(selectedCount == 0 || model.needsFreshSelection ? "Choose apps" : "Edit app list") {
                                model.beginEditing()
                                guard allowed else { return }
                                draft = model.needsFreshSelection ? FamilyActivitySelection() : model.selection
                                editing = true
                            }
                            .buttonStyle(.bordered)
                            .tint(lime)
                            .accessibilityHint("Opens the Screen Time picker. Changes apply the next time you turn on the shield.")
                            if selectedCount > 0 {
                                Button("Forget saved list…", role: .destructive) { confirmForget = true }
                                    .confirmationDialog("Remove the saved list from this device?", isPresented: $confirmForget, titleVisibility: .visible) {
                                        Button("Forget saved list", role: .destructive) { model.forgetList() }
                                        Button("Cancel", role: .cancel) {}
                                    } message: {
                                        Text(active ? "The current shield stays on until you reveal the apps. Choose apps again for your next shield." : "You will need to choose apps again before turning on the shield.")
                                    }
                            }
                        }
                    }
                    if active {
                        Button("Reveal apps…") { confirmReveal = true }
                            .buttonStyle(.borderedProminent).tint(lime).foregroundStyle(ink)
                            .accessibilityHint("Asks for confirmation before removing the current shield.")
                    } else if allowed {
                        Button("Turn shield on") { model.arm() }
                            .buttonStyle(.borderedProminent).tint(lime).foregroundStyle(ink)
                            .disabled(selectedCount == 0 || model.needsFreshSelection)
                            .accessibilityHint("Applies the shield to your saved app list.")
                    }
                    if let message = model.message {
                        Text(message).font(.callout)
                            .accessibilityLabel("Status. " + message)
                    }
                    Divider()
                    Text("Notifications, widgets and background sound can still carry spoilers. Hide previews and turn media volume down when you need silence.")
                        .font(.footnote).foregroundStyle(.secondary)
                }
                .frame(maxWidth: 480, alignment: .leading)
                .frame(maxWidth: .infinity)
                .controlSize(.large)
                .padding(24)
            }
            .background(ink.ignoresSafeArea())
            .preferredColorScheme(.dark)
            .confirmationDialog("Reveal your guarded apps?", isPresented: $confirmReveal, titleVisibility: .visible) {
                Button("Reveal apps", role: .destructive) { model.reveal() }
                Button("Keep shield on", role: .cancel) {}
            } message: {
                Text("BeforeCredits will stop shielding \(countText(model.shielded.count)) until you turn it on again. Other Screen Time limits may still apply.")
            }
            .sheet(isPresented: $editing, onDismiss: { draft = FamilyActivitySelection() }) { editor }
        }
        .onReceive(AuthorizationCenter.shared.$authorizationStatus.removeDuplicates().receive(on: RunLoop.main)) { _ in
            model.refresh()
        }
        .onChange(of: scenePhase) { phase in
            if phase == .active { model.refresh() }
        }
        .onChange(of: allowed) { hasAccess in
            if !hasAccess {
                editing = false
                confirmForget = false
                draft = FamilyActivitySelection()
            }
        }
        .onChange(of: model.shielded) { _ in
            confirmReveal = false
        }
    }

    private var editor: some View {
        NavigationStack {
            VStack(alignment: .leading, spacing: 10) {
                Text("Choose up to \(ShieldModel.maximumApps) individual apps. Leave BeforeCredits and Settings available.")
                    .font(.callout).padding(.horizontal)
                if active {
                    Text("This list applies the next time you turn on the shield.")
                        .font(.footnote).padding(.horizontal)
                }
                FamilyActivityPicker(selection: $draft)
                Text("\(draft.applicationTokens.count) of \(ShieldModel.maximumApps) apps selected")
                    .font(.subheadline.weight(.semibold)).padding(.horizontal)
                if let problem = model.problem(with: draft) {
                    Text(problem).font(.footnote).padding(.horizontal)
                }
                if let error = model.saveError { Text(error).font(.footnote).padding(.horizontal) }
            }
            .navigationTitle("Choose apps")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { editing = false }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Save list") { if model.save(draft) { editing = false } }
                        .disabled(!allowed || model.problem(with: draft) != nil)
                }
            }
        }
    }
}
